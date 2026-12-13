// One table's game, kept in sessionStorage so a refresh mid-round keeps the picks.
// No shared state across devices (README section 1).
import { findProgram, type GameConfig } from './scoring.ts';

export type Health = 'green' | 'amber' | 'red';
export type Round = 1 | 2 | 3;

export interface TableState {
  v: 1;
  programId: string | null;
  round: Round;
  quoted: string[];
  stance: string | null;
  /** Optional health call per tile key; discussion only, not scored. */
  health: Record<string, Health>;
  cause: string | null;
  action: string | null;
}

export const STORAGE_KEY = 'portfolio-game:table:v1';

export const initialState: TableState = {
  v: 1,
  programId: null,
  round: 1,
  quoted: [],
  stance: null,
  health: {},
  cause: null,
  action: null,
};

/** Reads saved state and drops anything the config no longer recognises. */
export function loadState(config: GameConfig): TableState {
  let raw: unknown;
  try {
    raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return initialState;
  }
  if (!raw || typeof raw !== 'object' || (raw as TableState).v !== 1) return initialState;
  const s = raw as TableState;
  const program = s.programId ? findProgram(config, s.programId) : undefined;
  if (!program) return initialState;

  const ids = new Set(program.cards.map((c) => c.id));
  const quoted = Array.isArray(s.quoted) ? s.quoted.filter((id) => ids.has(id)) : [];
  const stance = s.stance && config.stances[s.stance] ? s.stance : null;
  const cause = s.cause && program.event.causeOptions.includes(s.cause) ? s.cause : null;
  const action = s.action && config.actions[s.action] ? s.action : null;
  const health: Record<string, Health> = {};
  if (s.health && typeof s.health === 'object') {
    for (const [k, v] of Object.entries(s.health)) {
      if (v === 'green' || v === 'amber' || v === 'red') health[k] = v;
    }
  }
  let round: Round = s.round === 2 || s.round === 3 ? s.round : 1;
  if (round >= 2 && !stance) round = 1;
  if (round === 3 && (!cause || !action)) round = 2;

  return { v: 1, programId: program.id, round, quoted, stance, health, cause, action };
}

export function saveState(state: TableState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or storage full: the game still runs, it just won't survive a refresh.
  }
}

export function clearState(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
