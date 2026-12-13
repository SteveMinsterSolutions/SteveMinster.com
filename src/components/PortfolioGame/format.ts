import { roundK } from './scoring.ts';

/** Whole $K, e.g. "$1,377K" or "−$150K". */
export function money(n: number): string {
  const r = roundK(n);
  const abs = Math.abs(r).toLocaleString('en-US');
  return r < 0 ? `−$${abs}K` : `$${abs}K`;
}

/** Like money() but with an explicit + on positives, for score adjustments. */
export function signedMoney(n: number): string {
  const r = roundK(n);
  return r > 0 ? `+${money(r)}` : money(r);
}

/** A fraction as a whole percent; null shows "—". */
export function pct(r: number | null): string {
  return r === null ? '—' : `${Math.round(r * 100)}%`;
}

export const letter = (i: number): string => 'ABCDEFGH'[i] ?? String(i + 1);
