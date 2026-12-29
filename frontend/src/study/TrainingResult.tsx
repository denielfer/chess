import type { ReactNode } from "react";
import { lineToSan } from "../shared/chess";
import { DEEP } from "./liveCheck";
import type { Report, TurningPoint } from "./middlegame";
import { numbered } from "./numbered";

const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

interface Props {
  report: Report;
  counts: boolean;
  takenBack: number;
  hints: number;
  /** How many moves the engine has looked at deeply. */
  deep: number;
  fens: string[];
  shown: number;
  onLook: (ply: number) => void;
  onPlay: (ply: number) => void;
  /** Stands between the verdict and the slips. */
  children: ReactNode;
}

/** How the game went and the moves that turned it. */
export function TrainingResult({ report: r, counts, takenBack, hints, deep, fens, shown, onLook, onPlay, children }: Props) {
  const total = fens.length - 1;
  const san = (t: TurningPoint, uci: string) => lineToSan(fens[t.ply], [uci])[0];
  return (
    <div className="sy-result">
      <div className="sy-text" role="status">
        <p><strong className={r.passed ? "sy-good" : undefined}>{r.title}.</strong> {r.detail}</p>
        <p className="num">Your winning chances: {Math.round(r.before)}% at the start, {Math.round(r.after)}% at the end.</p>
        {r.gifts > 0 && (
          <p>
            Your opponent slipped {r.gifts === 1 ? "once" : `${r.gifts} times`}
            {r.missed ? `, and you let ${r.missed === r.gifts ? (r.gifts === 1 ? "it" : "all of them") : `${r.missed} of them`} go.` : ", and you made use of it."}
          </p>
        )}
        <p className="muted num">{deep < total ? `Looking deeper: ${deep} of ${total} moves…` : `Checked up to depth ${DEEP.depth}.`}</p>
        {takenBack > 0 && <p className="muted">You took a move back {takenBack === 1 ? "once" : `${takenBack} times`}. Moves taken back are not in this check.</p>}
        {hints > 0 && <p className="muted">You asked for {hints === 1 ? "one hint" : `${hints} hints`}.</p>}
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
                  <strong className="num">{numbered(fens[t.ply], san(t, t.played))}</strong> gave away {points(t.loss)}. Better: <strong>{san(t, t.better)}</strong>
                </button>
                <button onClick={() => onPlay(t.ply)}>Play from here</button>
              </li>
            ))}
          </ul>
        </>
      ) : <p>None of your moves gave away much.</p>}
    </div>
  );
}
