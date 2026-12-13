import type { ReactNode } from 'react';
import { computeBook, midYear, type GameConfig, type Program } from './scoring.ts';
import { letter, money, pct } from './format.ts';
import type { Health } from './state.ts';
import { ConfirmButton } from './ui.tsx';
import s from './PortfolioGame.module.css';

interface Props {
  config: GameConfig;
  program: Program;
  quoted: string[];
  stance: string;
  health: Record<string, Health>;
  cause: string | null;
  action: string | null;
  onHealth: (tile: string, h: Health | null) => void;
  onCause: (cause: string) => void;
  onAction: (action: string) => void;
  onLock: () => void;
}

const HEALTH: { key: Health; label: string }[] = [
  { key: 'green', label: 'On pace' },
  { key: 'amber', label: 'Watch' },
  { key: 'red', label: 'Off track' },
];

export default function Round2(props: Props) {
  const { config, program, quoted, stance, health, cause, action } = props;
  const book = computeBook(config, program, quoted, stance);
  const m = midYear(config, program, book);
  const ev = program.event;

  const tiles: { key: string; name: string; question: string; value: string; detail?: ReactNode }[] = [
    {
      key: 'plan',
      name: 'Bound premium vs plan',
      question: 'Are we on pace?',
      value: pct(m.premiumVsPlan),
      detail: `${money(book.premium)} of ${money(config.plan)} plan`,
    },
    {
      key: 'capacity',
      name: 'Capacity used',
      question: 'Will we run out of room?',
      value: pct(m.capacityUsed),
      detail: (
        <>
          {money(book.premium)} of {money(config.capacity)}
          {m.projectedCapacity !== null && (
            <strong className={s.tileFlag}>Projected at year-end: {pct(m.projectedCapacity)}</strong>
          )}
        </>
      ),
    },
    {
      key: 'quote',
      name: 'Quote rate',
      question: 'Are we quoting what comes in?',
      value: pct(m.quoteRate),
      detail: `${book.quoted.length} quoted of ${m.submissions} submissions`,
    },
    {
      key: 'bind',
      name: 'Bind rate',
      question: 'Are we winning what we quote?',
      value: pct(m.bindRate),
      detail: (
        <>
          {book.bound.length} bound of {book.quoted.length} quoted
          {ev.tiles.bindRateDelta !== undefined && (
            <strong className={s.tileFlag}>Last 60 days: {pct(m.bindRateLast60)}</strong>
          )}
        </>
      ),
    },
    {
      key: 'loss',
      name: 'Loss ratio, developing',
      question: 'Are we picking good risks?',
      value: pct(m.lossRatioDeveloping),
      detail: 'Losses reported so far ÷ bound premium',
    },
    {
      key: 'incidents',
      name: 'Incidents',
      question: 'Early warning',
      value: String(m.incidents),
      detail: 'Reported incidents this year',
    },
  ];

  return (
    <section className={s.section}>
      <p className={s.lead}>
        Your book after six months: {book.bound.length} of {book.quoted.length} quoted accounts bound,
        for {money(book.premium)} of premium.
      </p>

      <ul className={s.tileGrid}>
        {tiles.map((t) => (
          <li key={t.key} className={s.tile}>
            <p className={s.tileQuestion}>“{t.question}”</p>
            <h3 className={s.tileName}>{t.name}</h3>
            <p className={s.tileValue}>{t.value}</p>
            {t.detail && <p className={s.tileDetail}>{t.detail}</p>}
            <div className={s.healthRow} role="group" aria-label={`Health call for ${t.name} (optional)`}>
              {HEALTH.map((h) => (
                <button
                  key={h.key}
                  type="button"
                  className={`${s.healthBtn} ${health[t.key] === h.key ? s[`health_${h.key}`] : ''}`}
                  aria-pressed={health[t.key] === h.key}
                  onClick={() => props.onHealth(t.key, health[t.key] === h.key ? null : h.key)}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className={s.hint}>Health calls are optional and just for your table’s discussion. They aren’t scored.</p>

      <div className={s.reasonsRow}>
        <div className={s.reasons}>
          <h3 className={s.reasonsTitle}>Declined by theme</h3>
          <dl className={s.reasonsList}>
            <div><dt>Appetite</dt><dd>{m.declinedAppetite}</dd></div>
            <div><dt>File quality</dt><dd>{m.declinedFile}</dd></div>
          </dl>
        </div>
        <div className={s.reasons}>
          <h3 className={s.reasonsTitle}>Lost by theme</h3>
          <dl className={s.reasonsList}>
            <div><dt>Price &amp; competitive</dt><dd>{m.lostPrice}</dd></div>
          </dl>
        </div>
      </div>

      <div className={s.eventCard}>
        <p className={s.eyebrowDark}>Event</p>
        <h2 className={s.eventTitle}>{ev.title}</h2>
        <p className={s.eventSymptom}>{ev.symptom}</p>
      </div>

      <fieldset className={s.fieldset}>
        <legend className={s.legend}>Likely cause</legend>
        <div className={s.optionList}>
          {ev.causeOptions.map((key, i) => (
            <label key={key} className={`${s.choice} ${cause === key ? s.choiceOn : ''}`}>
              <input type="radio" name="cause" value={key} checked={cause === key} onChange={() => props.onCause(key)} />
              <span className={s.optionMark}>{letter(i)}</span>
              <span>{config.causes[key]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={s.fieldset}>
        <legend className={s.legend}>Corrective action</legend>
        <div className={s.optionList}>
          {Object.entries(config.actions).map(([key, label], i) => (
            <label key={key} className={`${s.choice} ${action === key ? s.choiceOn : ''}`}>
              <input type="radio" name="action" value={key} checked={action === key} onChange={() => props.onAction(key)} />
              <span className={s.optionMark}>{i + 1}</span>
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={s.actionsRow}>
        {(!cause || !action) && <p className={s.hint}>Pick a likely cause and a corrective action to lock in.</p>}
        <ConfirmButton
          label="Lock in Round 2"
          disabled={!cause || !action}
          question="Lock in your cause and action and see the year-end result?"
          yes="Yes, lock in"
          onConfirm={props.onLock}
        />
      </div>
    </section>
  );
}
