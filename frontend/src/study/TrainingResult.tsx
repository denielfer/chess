import type { ReactNode } from "react";
import { AfterGame } from "../play/AfterGame";
import { lineToSan } from "../shared/chess";
import { Icon } from "../shared/Icon";
import { DEEP } from "./liveCheck";
import type { Report, TurningPoint } from "./middlegame";
import { numbered } from "./numbered";

const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

interface Props {
  report: Report;
  /** Changes when the deeper look moves what is in the report. */
  place: string;
  counts: boolean;
  takenBack: number;
  hints: number;
  /** How many moves the engine has looked at deeply. */
  deep: number;
  /** Why the deeper look stopped, or "". */
  failure: string;
  fens: string[];
  shown: number;
  onLook: (ply: number) => void;
  onPlay: (ply: number) => void;
  /** Stands between the verdict and the slips. */
  children: ReactNode;
}

/** How the game went and the moves that turned it. */
export function TrainingResult({ report: r, place, counts, takenBack, hints, deep, failure, fens, shown, onLook, onPlay, children }: Props) {
  const total = fens.length - 1;
  const san = (t: TurningPoint, uci: string) => lineToSan(fens[t.ply], [uci])[0];
  return (
    <AfterGame className="sy-result" place={place}>
      <div className="sy-text" role="status">
        <p><strong className={r.passed ? "sy-good" : undefined}>{r.title}.</strong> {r.detail}</p>
        <p className="num">Your winning chances: {Math.round(r.before)}% at the start, {Math.round(r.after)}% at the end.</p>
        {r.gifts > 0 && (
          <p>
            Your opponent slipped {r.gifts === 1 ? "once" : `${r.gifts} times`}
            {r.missed ? `, and you let ${r.missed === r.gifts ? (r.gifts === 1 ? "it" : "all of them") : `${r.missed} of them`} go.` : ", and you made use of it."}
          </p>
        )}
        <p className="muted num">{failure ? `The deeper look stopped at ${deep} of ${total} moves. ${failure}` : deep < total ? `Looking deeper: ${deep} of ${total} moves…` : `Checked up to depth ${DEEP.depth}.`}</p>
        {takenBack + hints > 0 && (
          <p className="muted">
            {hints > 0 && `You asked for ${hints === 1 ? "one hint" : `${hints} hints`}. `}
            {takenBack > 0 && `You took a move back ${takenBack === 1 ? "once" : `${takenBack} times`}. Moves taken back are not in this check.`}
          </p>
        )}
        {r.passed && !counts && <p className="muted">You began in the middle, so this position does not count as passed yet.</p>}
      </div>
      {children}
      {r.turns.length ? (
        <>
          <h4>Where it turned</h4>
          <ul className="sy-turns">
            {r.turns.map((t) => (
              <li key={t.ply}>
                <button className="sy-turn" aria-current={shown === t.ply + 1 || undefined} onClick={() => onLook(t.ply + 1)}>
                  <strong className="num">{numbered(fens[t.ply], san(t, t.played))}</strong> gave away {points(t.loss)}. {t.better ? <>Better: <strong>{san(t, t.better)}</strong></> : "It ended the game in a draw."}
                </button>
                <button className="with-icon" onClick={() => onPlay(t.ply)}><Icon name="forward" />Play from here</button>
              </li>
            ))}
          </ul>
        </>
      ) : <p>None of your moves gave away much.</p>}
    </AfterGame>
  );
}
