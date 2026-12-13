import { round1Summary, type Card, type GameConfig, type Program } from './scoring.ts';
import { money } from './format.ts';
import { ConfirmButton } from './ui.tsx';
import s from './PortfolioGame.module.css';

interface Props {
  config: GameConfig;
  program: Program;
  quoted: string[];
  stance: string | null;
  onToggle: (cardId: string, quote: boolean) => void;
  onStance: (stance: string) => void;
  onLock: () => void;
}

export default function Round1({ config, program, quoted, stance, onToggle, onStance, onLock }: Props) {
  const summary = round1Summary(config, program, quoted, stance);
  const quotedSet = new Set(quoted);

  return (
    <>
      <section className={s.section}>
        <p className={s.lead}>
          Quote the accounts you want and decline the rest. Read the notes. Then pick one pricing
          stance for the whole book.
        </p>

        <fieldset className={s.fieldset}>
          <legend className={s.legend}>Pricing stance</legend>
          <div className={s.stanceRow}>
            {Object.entries(config.stances).map(([key, st]) => (
              <label key={key} className={`${s.choice} ${stance === key ? s.choiceOn : ''}`}>
                <input
                  type="radio"
                  name="stance"
                  value={key}
                  checked={stance === key}
                  onChange={() => onStance(key)}
                />
                <span>{st.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <ul className={s.cardGrid}>
          {program.cards.map((card) => (
            <AccountCard
              key={card.id}
              card={card}
              quoted={quotedSet.has(card.id)}
              onToggle={(q) => onToggle(card.id, q)}
            />
          ))}
        </ul>

        <div className={s.actionsRow}>
          {!stance && <p className={s.hint}>Pick a pricing stance before you lock in.</p>}
          <ConfirmButton
            label="Lock in Round 1"
            disabled={!stance}
            question={`Lock in ${summary.quotedCount} quoted ${summary.quotedCount === 1 ? 'account' : 'accounts'} at ${stance ? config.stances[stance].label : ''}? You can’t change them after this.`}
            yes="Yes, lock in"
            onConfirm={onLock}
          />
        </div>
      </section>

      <aside className={s.livePanel} aria-label="Book so far" aria-live="polite">
        <div className={s.liveInner}>
          <div className={s.liveStat}>
            <span className={s.liveLabel}>Cards quoted</span>
            <span className={s.liveValue}>
              {summary.quotedCount}
              <span className={s.liveOf}> / {program.cards.length}</span>
            </span>
          </div>
          <div className={s.liveStat}>
            <span className={s.liveLabel}>Premium if every quote binds</span>
            <span className={`${s.liveValue} ${summary.overCapacity ? s.liveOver : ''}`}>
              {stance ? money(summary.premiumIfAllBind) : '—'}
            </span>
          </div>
          <div className={s.liveStat}>
            <span className={s.liveLabel}>Capacity</span>
            <span className={s.liveValue}>{money(summary.capacity)}</span>
          </div>
        </div>
        {stance && summary.overCapacity && (
          <p className={s.liveWarning} role="status">
            Over capacity by {money(summary.premiumIfAllBind - summary.capacity)} if every quote binds.
          </p>
        )}
      </aside>
    </>
  );
}

function AccountCard({ card, quoted, onToggle }: { card: Card; quoted: boolean; onToggle: (q: boolean) => void }) {
  // Never render card.hardStop here: spotting the hard stop is the test (README section 2).
  return (
    <li className={`${s.account} ${quoted ? s.accountQuoted : ''}`}>
      <div className={s.accountHead}>
        <h3 className={s.accountName}>{card.name}</h3>
        <span className={s.accountId}>{card.id}</span>
      </div>
      <p className={s.accountCategory}>{card.category}</p>
      <dl className={s.stats}>
        <div>
          <dt>Premium</dt>
          <dd className={s.statBig}>{money(card.premium)}</dd>
        </div>
        <div>
          <dt>Severity</dt>
          <dd>
            <span className={s.dots} aria-hidden="true">
              {'●'.repeat(card.severity)}
              <span className={s.dotsOff}>{'●'.repeat(5 - card.severity)}</span>
            </span>{' '}
            {card.severity}/5
          </dd>
        </div>
        <div>
          <dt>Loss control</dt>
          <dd>{card.lossControl}</dd>
        </div>
        <div>
          <dt>Competition</dt>
          <dd className={s.capitalize}>{card.competition}</dd>
        </div>
      </dl>
      {card.note && <p className={s.note}>{card.note}</p>}
      <div className={s.toggle} role="group" aria-label={`Quote or decline ${card.name}`}>
        <button
          type="button"
          className={`${s.toggleBtn} ${!quoted ? s.toggleDecline : ''}`}
          aria-pressed={!quoted}
          onClick={() => onToggle(false)}
        >
          Decline
        </button>
        <button
          type="button"
          className={`${s.toggleBtn} ${quoted ? s.toggleQuote : ''}`}
          aria-pressed={quoted}
          onClick={() => onToggle(true)}
        >
          Quote
        </button>
      </div>
    </li>
  );
}
