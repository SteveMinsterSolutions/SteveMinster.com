// Facilitator view state, kept in sessionStorage so a projector-laptop refresh keeps the
// scoreboard, the reveal and the timer. sessionStorage is per tab: a new tab starts fresh,
// with the answer key hidden.

export const HOST_STORAGE_KEY = 'portfolio-game:host:v1';
export const DEFAULT_TIMER_MS = 9 * 60 * 1000;

export interface TimerState {
  /** Time left when the timer was last paused or reset. */
  remainingMs: number;
  running: boolean;
  /** Epoch ms when a running timer hits zero; null when paused. */
  endsAt: number | null;
}

export interface HostState {
  v: 1;
  /** Final score per program id; null = not entered yet. */
  scores: Record<string, number | null>;
  revealed: boolean;
  timer: TimerState;
}

export const freshTimer = (): TimerState => ({ remainingMs: DEFAULT_TIMER_MS, running: false, endsAt: null });

export function initialHostState(programIds: string[]): HostState {
  return {
    v: 1,
    scores: Object.fromEntries(programIds.map((id) => [id, null])),
    revealed: false,
    timer: freshTimer(),
  };
}

/** Time left right now; a running timer is measured against its end time, so it survives a refresh. */
export function timeLeft(t: TimerState, now: number): number {
  if (t.running && t.endsAt !== null) return Math.max(0, t.endsAt - now);
  return Math.max(0, t.remainingMs);
}

export function startTimer(t: TimerState, now: number): TimerState {
  const left = timeLeft(t, now);
  if (left <= 0) return t;
  return { remainingMs: left, running: true, endsAt: now + left };
}

export function pauseTimer(t: TimerState, now: number): TimerState {
  return { remainingMs: timeLeft(t, now), running: false, endsAt: null };
}

export function loadHostState(programIds: string[]): HostState {
  const fresh = initialHostState(programIds);
  let raw: unknown;
  try {
    raw = JSON.parse(sessionStorage.getItem(HOST_STORAGE_KEY) ?? 'null');
  } catch {
    return fresh;
  }
  if (!raw || typeof raw !== 'object' || (raw as HostState).v !== 1) return fresh;
  const s = raw as HostState;

  const scores = { ...fresh.scores };
  for (const id of programIds) {
    const v = s.scores?.[id];
    scores[id] = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null;
  }
  const t = s.timer;
  const timer: TimerState =
    t && typeof t.remainingMs === 'number' && Number.isFinite(t.remainingMs)
      ? {
          remainingMs: Math.max(0, t.remainingMs),
          running: t.running === true && typeof t.endsAt === 'number',
          endsAt: t.running === true && typeof t.endsAt === 'number' ? t.endsAt : null,
        }
      : freshTimer();

  return { v: 1, scores, revealed: s.revealed === true, timer };
}

export function saveHostState(state: HostState): void {
  try {
    sessionStorage.setItem(HOST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: the view still works, it just won't survive a refresh */
  }
}

export function clearHostState(): void {
  try {
    sessionStorage.removeItem(HOST_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Accepts "525", "-239", "−239" (Unicode minus), "$525K". Returns null for blank or junk. */
export function parseScore(text: string): number | null {
  const cleaned = text.replace(/[\s$,kK]/g, '').replace(/[−–]/g, '-');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Math.round(Number(cleaned));
  return n === 0 ? 0 : n;
}

/** Entered scores high to low, then blanks in table order. */
export function rankPrograms(ids: string[], scores: Record<string, number | null>): string[] {
  const order = new Map(ids.map((id, i) => [id, i]));
  return [...ids].sort((a, b) => {
    const sa = scores[a];
    const sb = scores[b];
    if (sa === null && sb === null) return order.get(a)! - order.get(b)!;
    if (sa === null) return 1;
    if (sb === null) return -1;
    return sb - sa || order.get(a)! - order.get(b)!;
  });
}
