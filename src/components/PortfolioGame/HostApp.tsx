// Facilitator view for the projector: round timer, scoreboard, answer key, QR code.
// No sync with the tables: Steve types in the score each table reads out.
import { useEffect, useState, type KeyboardEvent } from 'react';
import configJson from './portfolio-game-config.json';
import { bestAction, type GameConfig } from './scoring.ts';
import { letter, money } from './format.ts';
import {
  clearHostState, freshTimer, initialHostState, loadHostState, parseScore, pauseTimer, rankPrograms,
  saveHostState, startTimer, timeLeft, DEFAULT_TIMER_MS, type HostState,
} from './hostState.ts';
import { ConfirmButton, GameHeader } from './ui.tsx';
// QR SVGs are bundled as text and shown as data: URIs, so nothing loads after the page
// does (offline, criterion 1). As separate files, the table codes behind the toggle would
// only be fetched when it opens.
import qrMainSvg from './qr/portfolio-game-qr.svg?raw';
import qrSportsSvg from './qr/portfolio-game-qr-sports.svg?raw';
import qrOutdoorSvg from './qr/portfolio-game-qr-outdoor.svg?raw';
import qrEntertainmentSvg from './qr/portfolio-game-qr-entertainment.svg?raw';
import qrMarineSvg from './qr/portfolio-game-qr-marine.svg?raw';
import qrDealersSvg from './qr/portfolio-game-qr-dealers.svg?raw';
import s from './PortfolioGame.module.css';
import h from './Host.module.css';

const config = configJson as unknown as GameConfig;
const programIds = config.programs.map((p) => p.id);
const TABLE_URL = 'www.steveminster.com/sandbox/portfolio-game';
const svgDataUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const qrMain = svgDataUri(qrMainSvg);
const TABLE_QR: Record<string, string> = {
  sports: svgDataUri(qrSportsSvg),
  outdoor: svgDataUri(qrOutdoorSvg),
  entertainment: svgDataUri(qrEntertainmentSvg),
  marine: svgDataUri(qrMarineSvg),
  dealers: svgDataUri(qrDealersSvg),
};

function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export default function HostApp() {
  // null until mounted: sessionStorage isn't available during the static build.
  const [state, setState] = useState<HostState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [showTableQr, setShowTableQr] = useState(false);

  useEffect(() => {
    setState(loadHostState(programIds));
  }, []);

  useEffect(() => {
    if (state) saveHostState(state);
  }, [state]);

  const running = state?.timer.running ?? false;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running]);

  // A running timer that reaches zero stops itself, so the saved state is clean.
  useEffect(() => {
    if (state?.timer.running && timeLeft(state.timer, now) === 0) {
      setState((prev) => (prev ? { ...prev, timer: pauseTimer(prev.timer, Date.now()) } : prev));
    }
  }, [now, state]);

  if (!state) {
    return (
      <div className={s.app}>
        <GameHeader title={config.title} heading="Facilitator view" wide disclaimer={config.disclaimer} />
        <p className={s.loading}>Loading…</p>
      </div>
    );
  }

  const left = timeLeft(state.timer, now);
  const done = left === 0;
  const setTimer = (fn: (t: HostState['timer'], at: number) => HostState['timer']) => {
    const at = Date.now();
    setNow(at);
    setState((prev) => (prev ? { ...prev, timer: fn(prev.timer, at) } : prev));
  };

  const ranked = rankPrograms(programIds, state.scores);
  const entered = programIds.map((id) => state.scores[id]).filter((v): v is number => v !== null);
  const top = entered.length ? Math.max(...entered) : null;

  return (
    <div className={s.app}>
      <GameHeader title={config.title} heading="Facilitator view" wide disclaimer={config.disclaimer} />

      <main className={h.host}>
        <div className={h.top}>
          <section className={`${h.timer} ${done ? h.timerDone : ''}`} aria-label="Round timer">
            <p className={h.timerLabel}>
              {done ? 'Time’s up' : state.timer.running ? 'Round timer · running' : 'Round timer · paused'}
            </p>
            <p className={h.timerDigits} role="timer" aria-live="off">
              {clock(left)}
            </p>
            <div className={h.timerControls}>
              {state.timer.running ? (
                <button type="button" className={h.timerBtn} onClick={() => setTimer(pauseTimer)}>
                  Pause
                </button>
              ) : (
                <button type="button" className={h.timerBtn} disabled={done} onClick={() => setTimer(startTimer)}>
                  {left < DEFAULT_TIMER_MS && !done ? 'Resume' : 'Start'}
                </button>
              )}
              <button type="button" className={h.timerBtnOutline} onClick={() => setTimer(() => freshTimer())}>
                Reset to {clock(DEFAULT_TIMER_MS)}
              </button>
            </div>
          </section>

          <section className={h.qr} aria-label="Join the game">
            <p className={h.qrLabel}>Scan to play</p>
            <img className={h.qrImage} src={qrMain} alt={`QR code for ${TABLE_URL}`} />
            <p className={h.qrUrl}>
              www.steveminster.com<wbr />/sandbox/portfolio-game
            </p>
          </section>
        </div>

        <section className={h.panel} aria-labelledby="scoreboard-title">
          <h2 id="scoreboard-title" className={h.panelTitle}>Scoreboard</h2>
          <p className={h.panelHint}>Type each table’s final score ({config.units}); press Enter or click away to sort.</p>
          <ol className={h.board}>
            {ranked.map((id) => {
              const index = programIds.indexOf(id);
              const program = config.programs[index];
              const score = state.scores[id];
              const leader = score !== null && score === top;
              return (
                <li key={id} className={`${h.boardRow} ${leader ? h.boardLeader : ''}`}>
                  <span className={h.boardTable}>Table {index + 1}</span>
                  <span className={h.boardName}>{program.name}</span>
                  {leader && <span className={h.leaderTag}>Leader</span>}
                  <ScoreInput
                    label={`Final score for Table ${index + 1}, ${program.name}`}
                    value={score}
                    onCommit={(v) => setState((prev) => (prev ? { ...prev, scores: { ...prev.scores, [id]: v } } : prev))}
                  />
                </li>
              );
            })}
          </ol>
        </section>

        <section className={h.panel} aria-labelledby="key-title">
          <div className={h.panelHead}>
            <h2 id="key-title" className={h.panelTitle}>Answer key</h2>
            {state.revealed ? (
              <button type="button" className={s.btnOutline} onClick={() => setState({ ...state, revealed: false })}>
                Hide
              </button>
            ) : (
              <button type="button" className={s.btnPrimary} onClick={() => setState({ ...state, revealed: true })}>
                Reveal
              </button>
            )}
          </div>
          {state.revealed ? (
            <ul className={h.keyGrid}>
              {config.programs.map((p, i) => {
                const ev = p.event;
                const best = bestAction(ev);
                return (
                  <li key={p.id} className={h.keyCard}>
                    <p className={h.boardTable}>Table {i + 1} · {p.name}</p>
                    <h3 className={h.keyTitle}>{ev.title}</h3>
                    <dl className={h.keyList}>
                      <div>
                        <dt>Correct cause</dt>
                        <dd>{letter(ev.causeOptions.indexOf(ev.cause))}. {config.causes[ev.cause]}</dd>
                      </div>
                      <div>
                        <dt>Best action</dt>
                        <dd>{Object.keys(config.actions).indexOf(best) + 1}. {config.actions[best]}</dd>
                      </div>
                    </dl>
                    <p className={h.keyLesson}>{ev.lesson}</p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={h.panelHint}>Hidden. Press Reveal after the tables lock in Round 2.</p>
          )}
        </section>

        <section className={h.panel}>
          <button type="button" className={s.btnQuiet} aria-expanded={showTableQr} onClick={() => setShowTableQr((v) => !v)}>
            {showTableQr ? 'Hide table QR codes' : 'Table QR codes'}
          </button>
          {showTableQr && (
            <ul className={h.tableQrGrid}>
              {config.programs.map((p, i) =>
                TABLE_QR[p.id] ? (
                  <li key={p.id} className={h.tableQr}>
                    <img src={TABLE_QR[p.id]} alt={`QR code for Table ${i + 1}, ${p.name}`} />
                    <span className={h.boardTable}>Table {i + 1}</span>
                    <span className={h.tableQrName}>{p.name}</span>
                    <span className={h.tableQrUrl}>?table={p.id}</span>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </section>

        <div className={h.reset}>
          <ConfirmButton
            variant="quiet"
            label="Reset facilitator view"
            question="Reset everything? This clears the scoreboard, hides the answer key and resets the timer."
            yes="Yes, reset"
            onConfirm={() => {
              clearHostState();
              setState(initialHostState(programIds));
            }}
          />
        </div>
      </main>
    </div>
  );
}

/** Keeps a draft while typing; commits on Enter or blur, so rows don't jump mid-entry. */
function ScoreInput({ label, value, onCommit }: { label: string; value: number | null; onCommit: (v: number | null) => void }) {
  const [draft, setDraft] = useState(value === null ? '' : String(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(value === null ? '' : String(value));
  }, [value]);

  const commit = () => {
    if (draft.trim() === '') {
      setInvalid(false);
      onCommit(null);
      return;
    }
    const parsed = parseScore(draft);
    if (parsed === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onCommit(parsed);
  };

  return (
    <span className={h.scoreWrap}>
      <input
        className={`${h.scoreInput} ${invalid ? h.scoreInvalid : ''}`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid}
        placeholder="—"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter') commit();
        }}
      />
      {value !== null && !invalid && <span className={h.scoreShown}>{money(value)}</span>}
      {invalid && <span className={h.scoreError}>Whole number, e.g. 525 or −239</span>}
    </span>
  );
}
