import { useState, type ReactNode } from 'react';
import s from './PortfolioGame.module.css';

export function GameHeader({
  title,
  tableNumber,
  programName,
  roundLabel,
  disclaimer,
}: {
  title: string;
  tableNumber?: number;
  programName?: string;
  roundLabel?: string;
  disclaimer: string;
}) {
  return (
    <header className={s.header}>
      <div className={s.headerInner}>
        <p className={s.eyebrowDark}>{title}</p>
        {programName ? (
          <h1 className={s.programName}>
            {tableNumber !== undefined && <span className={s.tableTag}>Table {tableNumber}</span>}
            {programName}
          </h1>
        ) : (
          <h1 className={s.programName}>Pick your table</h1>
        )}
        {roundLabel && <p className={s.roundLabel}>{roundLabel}</p>}
      </div>
      <p className={s.disclaimer}>{disclaimer}</p>
    </header>
  );
}

/** A button that asks "are you sure?" inline instead of a browser dialog. */
export function ConfirmButton({
  label,
  question,
  yes,
  onConfirm,
  disabled,
  variant = 'primary',
}: {
  label: string;
  question: ReactNode;
  yes: string;
  onConfirm: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'quiet';
}) {
  const [asking, setAsking] = useState(false);
  const cls = variant === 'primary' ? s.btnPrimary : s.btnQuiet;
  if (!asking) {
    return (
      <button type="button" className={cls} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className={s.confirmBox} role="group" aria-label={label}>
      <p className={s.confirmQuestion}>{question}</p>
      <div className={s.confirmButtons}>
        <button
          type="button"
          className={s.btnPrimary}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {yes}
        </button>
        <button type="button" className={s.btnOutline} onClick={() => setAsking(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function NewGame({ onReset }: { onReset: () => void }) {
  return (
    <div className={s.newGame}>
      <ConfirmButton
        variant="quiet"
        label="New game"
        question="Start a new game? This clears every pick on this device."
        yes="Yes, clear it"
        onConfirm={onReset}
      />
    </div>
  );
}
