import { useState } from 'react';
import type { GameConfig } from './scoring.ts';
import s from './PortfolioGame.module.css';

/** Five programs; config order = Tables 1–5. */
export default function Join({ config, onJoin }: { config: GameConfig; onJoin: (id: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const index = config.programs.findIndex((p) => p.id === picked);
  const program = index >= 0 ? config.programs[index] : null;

  return (
    <section className={s.section}>
      <p className={s.lead}>Pick the program on your table card. You can’t change it once the game starts.</p>
      <ul className={s.joinList}>
        {config.programs.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              className={`${s.joinButton} ${picked === p.id ? s.joinButtonOn : ''}`}
              aria-pressed={picked === p.id}
              onClick={() => setPicked(p.id)}
            >
              <span className={s.joinTable}>Table {i + 1}</span>
              <span className={s.joinName}>{p.name}</span>
              <span className={s.joinCats}>{p.categories}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={s.actionsRow}>
        <button
          type="button"
          className={s.btnPrimary}
          disabled={!program}
          onClick={() => program && onJoin(program.id)}
        >
          {program ? `Start as Table ${index + 1}: ${program.name}` : 'Pick a table to start'}
        </button>
      </div>
    </section>
  );
}
