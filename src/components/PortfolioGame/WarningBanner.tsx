// The steveminster-bluefields-web skill's warning banner, exact text.
// README section 6: bottom of each page only, Outfit/Arial instead of Monument.
// Rendered at build time with no client directive, so it ships no JS.
import s from './PortfolioGame.module.css';

export default function WarningBanner() {
  return (
    <div className={s.warningBanner} role="alert" aria-live="polite">
      <span className={s.warningLabel}>WARNING:</span>
      <span className={s.warningBody}>
        The items on this page are demonstration-only wireframes and are <strong>not</strong>{' '}
        connected to any Bluefields Specialty Insurance systems or data. This page operates
        entirely outside of any proprietary systems. No information used in these examples is
        stored in any database belonging to Bluefields Specialty Insurance or Minster Solutions.
      </span>
    </div>
  );
}
