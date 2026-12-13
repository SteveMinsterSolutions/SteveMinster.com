import { bestAction, computeBook, roundK, yearEnd, type GameConfig, type Program } from './scoring.ts';
import { letter, money, signedMoney } from './format.ts';
import s from './PortfolioGame.module.css';

interface Props {
  config: GameConfig;
  program: Program;
  quoted: string[];
  stance: string;
  cause: string;
  action: string;
}

export default function Round3({ config, program, quoted, stance, cause, action }: Props) {
  const book = computeBook(config, program, quoted, stance);
  const r = yearEnd(config, program, book, cause, action);
  const ev = program.event;
  const best = bestAction(ev);
  const actionKeys = Object.keys(config.actions);
  const causeLetter = (k: string) => letter(ev.causeOptions.indexOf(k));
  const actionNumber = (k: string) => actionKeys.indexOf(k) + 1;

  // Each line shows whole $K; the final score rounds the exact total. Say so if they differ.
  const shownSum =
    roundK(r.premium) - roundK(r.losses) - roundK(r.expenses) +
    roundK(r.hardStopPenalty) + roundK(r.capacityPenalty) + roundK(r.actionImpact) + roundK(r.diagnosisBonus);
  const roundingNote = shownSum !== r.finalScore;

  return (
    <section className={s.section}>
      <p className={s.lead}>Year-end. Here’s how your book finished.</p>

      <table className={s.scorecard}>
        <caption className={s.legend}>Scorecard ({config.units})</caption>
        <tbody>
          <tr>
            <th scope="row">Premium</th>
            <td>{money(r.premium)}</td>
          </tr>
          <tr>
            <th scope="row">− Losses <span className={s.rowNote}>full year</span></th>
            <td>{money(-r.losses)}</td>
          </tr>
          <tr>
            <th scope="row">− Expenses <span className={s.rowNote}>{Math.round(config.expenseRatio * 100)}% of premium</span></th>
            <td>{money(-r.expenses)}</td>
          </tr>
          <tr className={s.subtotal}>
            <th scope="row">= Underwriting result</th>
            <td>{money(r.underwritingResult)}</td>
          </tr>
          <tr>
            <th scope="row">
              Hard stops bound ({r.hardStops.length})
              {r.hardStops.length > 0 && (
                <ul className={s.hardStopList}>
                  {r.hardStops.map(({ card }) => (
                    <li key={card.id}>
                      <strong>{card.name}</strong>: {card.hardStop}
                    </li>
                  ))}
                </ul>
              )}
            </th>
            <td>{signedMoney(r.hardStopPenalty)}</td>
          </tr>
          <tr>
            <th scope="row">
              Capacity breach{' '}
              <span className={s.rowNote}>{r.capacityBreach ? `over ${money(config.capacity)}` : 'within capacity'}</span>
            </th>
            <td>{signedMoney(r.capacityPenalty)}</td>
          </tr>
          <tr>
            <th scope="row">
              Mid-year action <span className={s.rowNote}>{actionNumber(action)}. {config.actions[action]}</span>
            </th>
            <td>{signedMoney(r.actionImpact)}</td>
          </tr>
          <tr>
            <th scope="row">
              Diagnosis <span className={s.rowNote}>{r.diagnosisCorrect ? 'correct' : 'not the cause'}</span>
            </th>
            <td>{signedMoney(r.diagnosisBonus)}</td>
          </tr>
        </tbody>
      </table>

      <div className={s.finalScore}>
        <p className={s.eyebrowDark}>Final score</p>
        <p className={s.finalValue}>{money(r.finalScore)}</p>
        {roundingNote && <p className={s.finalNote}>Lines are rounded to whole $K; the total uses exact figures.</p>}
      </div>

      <div className={s.lesson}>
        <h2 className={s.lessonTitle}>{ev.title}</h2>
        <p className={s.lessonText}>{ev.lesson}</p>
        <dl className={s.answerList}>
          <div>
            <dt>Correct cause</dt>
            <dd>
              {causeLetter(ev.cause)}. {config.causes[ev.cause]}
              {cause !== ev.cause && (
                <span className={s.yourPick}> You picked {causeLetter(cause)}. {config.causes[cause]}</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Best action</dt>
            <dd>
              {actionNumber(best)}. {config.actions[best]}
              {action !== best && (
                <span className={s.yourPick}> You picked {actionNumber(action)}. {config.actions[action]}</span>
              )}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
