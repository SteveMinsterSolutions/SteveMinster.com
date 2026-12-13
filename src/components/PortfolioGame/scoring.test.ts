// Run: node --test src/components/PortfolioGame/scoring.test.ts
// Acceptance criterion 3 (README section 4): the shipped config must reproduce these five scores.
// If one fails, report it. Never edit the config to make a test pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  bestAction, computeBook, findProgram, midYear, ratio, round1Summary, roundK, yearEnd,
  type Card, type GameConfig, type Program,
} from './scoring.ts';

const config: GameConfig = JSON.parse(
  readFileSync(new URL('./portfolio-game-config.json', import.meta.url), 'utf8'),
);

const program = (id: string): Program => {
  const p = findProgram(config, id);
  if (!p) throw new Error(`program ${id} is not in the config`);
  return p;
};

/** "Quality": every non-hard-stop card except severity ≥ 4 with loss control C. */
const quality = (p: Program): string[] =>
  p.cards
    .filter((c: Card) => c.hardStop === null && !(c.severity >= 4 && c.lossControl === 'C'))
    .map((c) => c.id);

const all = (p: Program): string[] => p.cards.map((c) => c.id);

function play(id: string, quoted: (p: Program) => string[], stance: string, cause?: string, action?: string) {
  const p = program(id);
  const book = computeBook(config, p, quoted(p), stance);
  return yearEnd(config, p, book, cause ?? p.event.cause, action ?? bestAction(p.event));
}

// ─── Criterion 3 ────────────────────────────────────────────────────────────

// Unrounded totals: 525.49, 496.10, 417.32, 507.62, -239.32. Sports sits 0.01 below 525.5, so a small config edit can flip it to 526.
const expected: [string, string, () => ReturnType<typeof play>, number][] = [
  ['Sports', 'quality + sharp + right call', () => play('sports', quality, 'sharp'), 525],
  ['Outdoor Rec', 'quality + sharp + right call', () => play('outdoor', quality, 'sharp'), 496],
  ['Entertainment', 'quality + sharp + right call', () => play('entertainment', quality, 'sharp'), 417],
  ['Marine', 'quality + standard + right call', () => play('marine', quality, 'standard'), 508],
  ['Specialty Dealers', 'all 12 + sharp + cause price + action raise',
    () => play('dealers', all, 'sharp', 'price', 'raise'), -239],
];

for (const [table, strategy, run, score] of expected) {
  test(`${table}: ${strategy} → ${score}`, () => {
    const r = run();
    assert.equal(r.finalScore, score, `${table} total was ${r.total.toFixed(2)}`);
  });
}

// ─── Rules the scores lean on ───────────────────────────────────────────────

test('right call: every event has a single best action with impact 0, and its cause is an option', () => {
  for (const p of config.programs) {
    assert.equal(p.event.impact[bestAction(p.event)], 0, p.id);
    assert.ok(p.event.causeOptions.includes(p.event.cause), p.id);
    assert.equal(p.event.causeOptions.length, 4, p.id);
    for (const c of p.event.causeOptions) assert.ok(config.causes[c], `${p.id} cause ${c}`);
    for (const a of Object.keys(p.event.impact)) assert.ok(config.actions[a], `${p.id} action ${a}`);
  }
});

test('hard stops always bind, even at a firm stance', () => {
  const p = program('sports');
  const book = computeBook(config, p, ['SP-11', 'SP-12', 'SP-06'], 'firm');
  assert.deepEqual(book.bound.map((c) => c.id), ['SP-11', 'SP-12']);
  assert.deepEqual(book.lost.map((c) => c.id), ['SP-06']); // high competition loses at firm
});

test('losses use premium before the stance adjustment', () => {
  const p = program('sports');
  const sharp = computeBook(config, p, ['SP-02'], 'sharp');
  const standard = computeBook(config, p, ['SP-02'], 'standard');
  assert.equal(sharp.losses, standard.losses);
  assert.ok(Math.abs(sharp.premium - 126) < 1e-9);
});

test('Specialty Dealers breakdown: hard stops and capacity breach both hit', () => {
  const r = play('dealers', all, 'sharp', 'price', 'raise');
  assert.equal(r.hardStops.length, 2);
  assert.ok(r.capacityBreach);
  assert.equal(r.diagnosisCorrect, false);
  assert.equal(r.actionImpact, -100);
});

test('zero cards quoted gives a zero book and "—" ratios', () => {
  const p = program('outdoor');
  const book = computeBook(config, p, [], 'standard');
  const r = yearEnd(config, p, book, null, null);
  assert.equal(r.finalScore, 0);
  const m = midYear(config, p, book);
  assert.equal(m.bindRate, null);
  assert.equal(m.lossRatioDeveloping, null);
  assert.equal(m.submissions, 24); // 12 + extraSubmissions
  assert.equal(m.declinedAppetite, 24); // 12 declined + 12 delta
});

test('mid-year tiles follow the README formulas', () => {
  const p = program('sports');
  const book = computeBook(config, p, quality(p), 'sharp');
  const m = midYear(config, p, book);
  assert.equal(m.bindRate, 1);
  assert.ok(Math.abs((m.bindRateLast60 ?? -1) - 0.8) < 1e-9);
  assert.equal(m.incidents, 2); // SP-08 is the only bound severity ≥ 4
  assert.equal(m.lostPrice, 6); // 0 lost + delta 6
  assert.ok(Math.abs((m.premiumVsPlan ?? 0) - 1377 / 1500) < 1e-9);

  const en = program('entertainment');
  const enBook = computeBook(config, en, quality(en), 'sharp');
  const enM = midYear(config, en, enBook);
  assert.ok(
    Math.abs((enM.lossRatioDeveloping ?? 0) - (enBook.losses * 0.6 + 250) / enBook.premium) < 1e-9,
  );

  const ma = midYear(config, program('marine'), computeBook(config, program('marine'), [], 'standard'));
  assert.equal(ma.projectedCapacity, 1.2);
});

test('round 1 summary and helpers', () => {
  const p = program('marine');
  const s = round1Summary(config, p, all(p), 'firm');
  assert.equal(s.quotedCount, 12);
  assert.ok(s.overCapacity);
  assert.equal(ratio(1, 0), null);
  assert.equal(roundK(-238.5), -239);
  assert.equal(roundK(238.5), 239);
  assert.ok(Object.is(roundK(-0.2), 0));
});
