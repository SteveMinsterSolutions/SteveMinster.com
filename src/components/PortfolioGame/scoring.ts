// Pure scoring for the Portfolio Game. No React, no DOM, no storage.
// Every rule and number comes from portfolio-game-config.json (README section 2).
// Run the tests: node --test src/components/PortfolioGame/scoring.test.ts

export type Severity = 1 | 2 | 3 | 4 | 5;
export type LossControl = 'A' | 'B' | 'C';
export type Competition = 'low' | 'medium' | 'high';

export interface Card {
  id: string;
  name: string;
  category: string;
  premium: number;
  severity: Severity;
  lossControl: LossControl;
  competition: Competition;
  note: string;
  hardStop: string | null;
}

export interface EventTiles {
  extraSubmissions?: number;
  bindRateDelta?: number;
  projectedCapacityPct?: number;
  addedIncurred?: number;
  incidentsDelta?: number;
  declinedAppetiteDelta?: number;
  declinedFileDelta?: number;
  lostPriceDelta?: number;
}

export interface GameEvent {
  title: string;
  symptom: string;
  tiles: EventTiles;
  cause: string;
  causeOptions: string[];
  impact: Record<string, number>;
  lesson: string;
}

export interface Program {
  id: string;
  name: string;
  categories: string;
  illustrative?: boolean;
  cards: Card[];
  event: GameEvent;
}

export interface Stance {
  label: string;
  price: number;
  wins: Competition[];
}

export interface GameConfig {
  version: number;
  title: string;
  disclaimer: string;
  units: string;
  capacity: number;
  plan: number;
  expenseRatio: number;
  penalties: { hardStopBound: number; capacityBreach: number };
  diagnosisBonus: number;
  lossRatioBySeverity: Record<string, number>;
  lossControlMultiplier: Record<string, number>;
  midYearLossDevelopment: number;
  stances: Record<string, Stance>;
  causes: Record<string, string>;
  actions: Record<string, string>;
  programs: Program[];
}

/** a ÷ b, or null when b is 0 (the UI shows "—"). */
export function ratio(a: number, b: number): number | null {
  return b === 0 ? null : a / b;
}

export function findProgram(config: GameConfig, programId: string): Program | undefined {
  return config.programs.find((p) => p.id === programId);
}

function stanceOf(config: GameConfig, stanceKey: string): Stance {
  const stance = config.stances[stanceKey];
  if (!stance) throw new Error(`Unknown stance: ${stanceKey}`);
  return stance;
}

function quotedCards(program: Program, quotedIds: readonly string[]): Card[] {
  const set = new Set(quotedIds);
  return program.cards.filter((c) => set.has(c.id));
}

/** Binding rule: a quoted card binds if it has a hard stop, or its competition is in the stance's wins. */
export function binds(card: Card, stance: Stance): boolean {
  return card.hardStop !== null || stance.wins.includes(card.competition);
}

/** Full-year expected loss for one card. Uses premium before the stance adjustment. */
export function cardLoss(config: GameConfig, card: Card): number {
  return (
    card.premium *
    config.lossRatioBySeverity[String(card.severity)] *
    config.lossControlMultiplier[card.lossControl]
  );
}

// ─── Round 1 ────────────────────────────────────────────────────────────────

export interface Round1Summary {
  quotedCount: number;
  /** Σ premium × stance price over every quoted card, as if all bind. */
  premiumIfAllBind: number;
  capacity: number;
  overCapacity: boolean;
}

export function round1Summary(
  config: GameConfig,
  program: Program,
  quotedIds: readonly string[],
  stanceKey: string | null,
): Round1Summary {
  const quoted = quotedCards(program, quotedIds);
  const price = stanceKey ? stanceOf(config, stanceKey).price : 1;
  const premiumIfAllBind = quoted.reduce((s, c) => s + c.premium * price, 0);
  return {
    quotedCount: quoted.length,
    premiumIfAllBind,
    capacity: config.capacity,
    overCapacity: premiumIfAllBind > config.capacity,
  };
}

// ─── The bound book ─────────────────────────────────────────────────────────

export interface Book {
  quoted: Card[];
  bound: Card[];
  /** Quoted but not bound. */
  lost: Card[];
  declined: Card[];
  premium: number;
  /** Full-year losses, no development factor. */
  losses: number;
  hardStopsBound: Card[];
}

export function computeBook(
  config: GameConfig,
  program: Program,
  quotedIds: readonly string[],
  stanceKey: string,
): Book {
  const stance = stanceOf(config, stanceKey);
  const quoted = quotedCards(program, quotedIds);
  const quotedSet = new Set(quoted.map((c) => c.id));
  const bound = quoted.filter((c) => binds(c, stance));
  const lost = quoted.filter((c) => !binds(c, stance));
  const declined = program.cards.filter((c) => !quotedSet.has(c.id));
  return {
    quoted,
    bound,
    lost,
    declined,
    premium: bound.reduce((s, c) => s + c.premium * stance.price, 0),
    losses: bound.reduce((s, c) => s + cardLoss(config, c), 0),
    hardStopsBound: bound.filter((c) => c.hardStop !== null),
  };
}

// ─── Round 2: mid-year tiles ────────────────────────────────────────────────

export interface MidYear {
  /** bound premium ÷ plan */
  premiumVsPlan: number | null;
  /** bound premium ÷ capacity */
  capacityUsed: number | null;
  /** event.tiles.projectedCapacityPct as a fraction, when the event sets it */
  projectedCapacity: number | null;
  submissions: number;
  /** quoted ÷ submissions */
  quoteRate: number | null;
  /** bound ÷ quoted */
  bindRate: number | null;
  /** bind rate with bindRateDelta (points) applied, floored at 0; null when no delta or no bind rate */
  bindRateLast60: number | null;
  /** (losses × development + addedIncurred) ÷ bound premium */
  lossRatioDeveloping: number | null;
  incidents: number;
  declinedAppetite: number;
  declinedFile: number;
  lostPrice: number;
}

export function midYear(config: GameConfig, program: Program, book: Book): MidYear {
  const t = program.event.tiles;
  const submissions = program.cards.length + (t.extraSubmissions ?? 0);
  const bindRate = ratio(book.bound.length, book.quoted.length);
  const bindRateLast60 =
    t.bindRateDelta === undefined || bindRate === null
      ? null
      : Math.max(0, bindRate + t.bindRateDelta / 100);
  const developedLosses = book.losses * config.midYearLossDevelopment + (t.addedIncurred ?? 0);
  return {
    premiumVsPlan: ratio(book.premium, config.plan),
    capacityUsed: ratio(book.premium, config.capacity),
    projectedCapacity: t.projectedCapacityPct === undefined ? null : t.projectedCapacityPct / 100,
    submissions,
    quoteRate: ratio(book.quoted.length, submissions),
    bindRate,
    bindRateLast60,
    lossRatioDeveloping: ratio(developedLosses, book.premium),
    incidents: 2 * book.bound.filter((c) => c.severity >= 4).length + (t.incidentsDelta ?? 0),
    declinedAppetite: book.declined.length + (t.declinedAppetiteDelta ?? 0),
    declinedFile: t.declinedFileDelta ?? 0,
    lostPrice: book.lost.length + (t.lostPriceDelta ?? 0),
  };
}

// ─── Round 3: year-end scorecard ────────────────────────────────────────────

/** The action with the highest impact (0 in the shipped config). First one wins a tie. */
export function bestAction(event: GameEvent): string {
  let best = '';
  let bestValue = -Infinity;
  for (const [key, value] of Object.entries(event.impact)) {
    if (value > bestValue) {
      best = key;
      bestValue = value;
    }
  }
  return best;
}

export interface YearEnd {
  premium: number;
  losses: number;
  expenses: number;
  underwritingResult: number;
  hardStops: { card: Card; penalty: number }[];
  hardStopPenalty: number;
  capacityBreach: boolean;
  capacityPenalty: number;
  actionImpact: number;
  diagnosisCorrect: boolean;
  diagnosisBonus: number;
  /** Unrounded total. */
  total: number;
  /** Total rounded to a whole $K. */
  finalScore: number;
}

export function yearEnd(
  config: GameConfig,
  program: Program,
  book: Book,
  causeKey: string | null,
  actionKey: string | null,
): YearEnd {
  const ev = program.event;
  const expenses = config.expenseRatio * book.premium;
  // addedIncurred is NOT added: the mid-year claim is part of the full-year losses already.
  const underwritingResult = book.premium - book.losses - expenses;
  const hardStops = book.hardStopsBound.map((card) => ({ card, penalty: config.penalties.hardStopBound }));
  const hardStopPenalty = hardStops.length * config.penalties.hardStopBound;
  const capacityBreach = book.premium > config.capacity;
  const capacityPenalty = capacityBreach ? config.penalties.capacityBreach : 0;
  const actionImpact = actionKey ? (ev.impact[actionKey] ?? 0) : 0;
  const diagnosisCorrect = causeKey === ev.cause;
  const diagnosisBonus = diagnosisCorrect ? config.diagnosisBonus : 0;
  const total =
    underwritingResult + hardStopPenalty + capacityPenalty + actionImpact + diagnosisBonus;
  return {
    premium: book.premium,
    losses: book.losses,
    expenses,
    underwritingResult,
    hardStops,
    hardStopPenalty,
    capacityBreach,
    capacityPenalty,
    actionImpact,
    diagnosisCorrect,
    diagnosisBonus,
    total,
    finalScore: roundK(total),
  };
}

/** Round half away from zero, so −238.5 and 238.5 round symmetrically. Avoids −0. */
export function roundK(n: number): number {
  const r = Math.sign(n) * Math.round(Math.abs(n));
  return r === 0 ? 0 : r;
}
