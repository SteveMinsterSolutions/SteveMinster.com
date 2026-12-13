// Run: npm run test:portfolio-game
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TIMER_MS, freshTimer, initialHostState, parseScore, pauseTimer, rankPrograms, startTimer, timeLeft,
} from './hostState.ts';

const ids = ['sports', 'outdoor', 'entertainment', 'marine', 'dealers'];

test('fresh state: blank scores, answer key hidden, 9:00 paused', () => {
  const s = initialHostState(ids);
  assert.equal(s.revealed, false);
  assert.deepEqual(Object.values(s.scores), [null, null, null, null, null]);
  assert.deepEqual(s.timer, { remainingMs: DEFAULT_TIMER_MS, running: false, endsAt: null });
  assert.equal(DEFAULT_TIMER_MS, 540_000);
});

test('timer counts against its end time, so a refresh mid-round keeps going', () => {
  const t0 = 1_000_000;
  const running = startTimer(freshTimer(), t0);
  assert.equal(timeLeft(running, t0 + 60_000), 480_000);
  // Same saved object read back after a "refresh" 2 minutes in:
  const reloaded = JSON.parse(JSON.stringify(running));
  assert.equal(timeLeft(reloaded, t0 + 120_000), 420_000);
  const paused = pauseTimer(running, t0 + 120_000);
  assert.deepEqual(paused, { remainingMs: 420_000, running: false, endsAt: null });
  assert.equal(timeLeft(paused, t0 + 999_999), 420_000); // paused doesn't move
  const resumed = startTimer(paused, t0 + 200_000);
  assert.equal(timeLeft(resumed, t0 + 210_000), 410_000);
  assert.equal(timeLeft(resumed, t0 + 10_000_000), 0); // floors at zero
  const done = pauseTimer(resumed, t0 + 10_000_000);
  assert.equal(startTimer(done, t0 + 10_000_001), done); // can't start at 0:00
});

test('scores parse from what Steve might type', () => {
  assert.equal(parseScore('525'), 525);
  assert.equal(parseScore('-239'), -239);
  assert.equal(parseScore('−239'), -239); // Unicode minus, as the table view shows it
  assert.equal(parseScore('$1,377K'), 1377);
  assert.equal(parseScore(' 496.4 '), 496);
  assert.equal(parseScore(''), null);
  assert.equal(parseScore('abc'), null);
  assert.ok(Object.is(parseScore('-0'), 0));
});

test('scoreboard: high to low, blanks last in table order', () => {
  const scores = { sports: 525, outdoor: null, entertainment: 417, marine: 508, dealers: -239 };
  assert.deepEqual(rankPrograms(ids, scores), ['sports', 'marine', 'entertainment', 'dealers', 'outdoor']);
  assert.deepEqual(rankPrograms(ids, initialHostState(ids).scores), ids);
  const tie = { sports: 400, outdoor: 500, entertainment: 500, marine: null, dealers: null };
  assert.deepEqual(rankPrograms(ids, tie), ['outdoor', 'entertainment', 'sports', 'marine', 'dealers']);
});
