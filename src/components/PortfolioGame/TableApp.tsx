// Table view: join, then rounds 1–3. One device per table; state in sessionStorage.
import { useEffect, useState } from 'react';
import configJson from './portfolio-game-config.json';
import { findProgram, type GameConfig } from './scoring.ts';
import { clearState, initialState, loadState, saveState, type Health, type TableState } from './state.ts';
import { GameHeader, NewGame } from './ui.tsx';
import Join from './Join.tsx';
import Round1 from './Round1.tsx';
import Round2 from './Round2.tsx';
import Round3 from './Round3.tsx';
import s from './PortfolioGame.module.css';

const config = configJson as unknown as GameConfig;

const ROUND_LABELS = {
  1: 'Round 1 of 3 · Build the book',
  2: 'Round 2 of 3 · Mid-year check-up',
  3: 'Round 3 of 3 · Year-end',
} as const;

/** ?table=<program id> picks the program when nothing is saved yet. */
function withTableParam(state: TableState): TableState {
  if (state.programId) return state;
  const id = new URLSearchParams(window.location.search).get('table');
  return id && findProgram(config, id) ? { ...state, programId: id } : state;
}

export default function TableApp() {
  // null until mounted: sessionStorage isn't available during the static build.
  const [state, setState] = useState<TableState | null>(null);

  useEffect(() => {
    setState(withTableParam(loadState(config)));
  }, []);

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state?.round, state?.programId]);

  if (!state) {
    return (
      <div className={s.app}>
        <GameHeader title={config.title} disclaimer={config.disclaimer} />
        <p className={s.loading}>Loading…</p>
      </div>
    );
  }

  const update = (patch: Partial<TableState>) => setState((prev) => (prev ? { ...prev, ...patch } : prev));
  const reset = () => {
    clearState();
    setState(withTableParam(initialState));
  };

  const programIndex = config.programs.findIndex((p) => p.id === state.programId);
  const program = programIndex >= 0 ? config.programs[programIndex] : null;

  if (!program) {
    return (
      <div className={s.app}>
        <GameHeader title={config.title} disclaimer={config.disclaimer} />
        <Join config={config} onJoin={(id) => update({ programId: id })} />
      </div>
    );
  }

  return (
    <div className={s.app}>
      <GameHeader
        title={config.title}
        tableNumber={programIndex + 1}
        programName={program.name}
        roundLabel={ROUND_LABELS[state.round]}
        disclaimer={config.disclaimer}
      />

      {state.round === 1 && (
        <Round1
          config={config}
          program={program}
          quoted={state.quoted}
          stance={state.stance}
          onToggle={(id, quote) =>
            setState((prev) => {
              if (!prev) return prev;
              const rest = prev.quoted.filter((q) => q !== id);
              return { ...prev, quoted: quote ? [...rest, id] : rest };
            })
          }
          onStance={(stance) => update({ stance })}
          onLock={() => update({ round: 2 })}
        />
      )}

      {state.round === 2 && state.stance && (
        <Round2
          config={config}
          program={program}
          quoted={state.quoted}
          stance={state.stance}
          health={state.health}
          cause={state.cause}
          action={state.action}
          onHealth={(tile, h: Health | null) =>
            setState((prev) => {
              if (!prev) return prev;
              const health = { ...prev.health };
              if (h) health[tile] = h;
              else delete health[tile];
              return { ...prev, health };
            })
          }
          onCause={(cause) => update({ cause })}
          onAction={(action) => update({ action })}
          onLock={() => update({ round: 3 })}
        />
      )}

      {state.round === 3 && state.stance && state.cause && state.action && (
        <Round3
          config={config}
          program={program}
          quoted={state.quoted}
          stance={state.stance}
          cause={state.cause}
          action={state.action}
        />
      )}

      <NewGame onReset={reset} />
    </div>
  );
}
