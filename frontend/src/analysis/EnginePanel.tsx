import type { AnalysisUpdate, PositionEval } from "../api";
import { lineToSan, type Replay } from "../shared/chess";
import { scoreText } from "../shared/score";
import { LIMITS, LINES, type EngineOptions, type LimitId } from "./engineOptions";
import { speedText } from "./graph";
import { LineMoves } from "./LineMoves";
import { Popover } from "./Popover";

interface Props {
  options: EngineOptions;
  onOptions: (o: EngineOptions) => void;
  /** The engine rests while the game is reviewed. */
  reviewing: boolean;
  fen: string;
  over: Replay["over"];
  update: AnalysisUpdate | null;
  error: string;
  /** The review's opinion of the position, shown while the engine has none. */
  reviewed: PositionEval | null;
  onPlay: (moves: string[]) => void;
}

const LINE_MOVES = 12;

export function EnginePanel({ options: o, onOptions, reviewing, fen, over, update, error, reviewed, onPlay }: Props) {
  const set = (part: Partial<EngineOptions>) => onOptions({ ...o, ...part });
  const live = !!update?.lines?.length;
  const known = live ? update.lines! : reviewed ? [{ rank: 1, score: reviewed.score, pv: reviewed.pv }] : [];
  const lines = [...known]
    .sort((a, b) => a.rank - b.rank)
    .map((l) => ({ ...l, pv: l.pv ?? [], sans: lineToSan(fen, (l.pv ?? []).slice(0, LINE_MOVES)) }))
    .filter((l) => l.sans.length);
  const score = known.find((l) => l.rank === 1)?.score;

  let status = "Thinking\u2026";
  let more = "";
  if (over) status = over.reason;
  else if (reviewing) status = "Busy with the review";
  else if (!o.on) {
    status = reviewed ? "From the review" : "Off";
    if (reviewed) more = `depth ${reviewed.depth}`;
  } else if (error) status = "Not available";
  else if (live) {
    status = `Depth ${update.depth}`;
    more = update.done ? "finished" : speedText(update.nps);
  }

  return (
    <section className="panel an-panel" aria-label="Engine">
      <div className="an-head">
        <strong className="an-score num">{over ? over.result.replace(/1\/2/g, "\u00bd") : score ? scoreText(score) : "\u2013"}</strong>
        {/* What does not fit goes to a second row, which is hidden. */}
        <span className="muted num an-parts an-status">
          <span>{status}</span>
          {more && <span>{more}</span>}
        </span>
        <Popover icon="settings" label="Options" name="Engine options" className="an-small">
          {() => (
            <div className="an-form">
              <label htmlFor="an-lines">Lines to show</label>
              <select id="an-lines" value={o.lines} onChange={(e) => set({ lines: Number(e.target.value) })}>
                {LINES.map((n) => <option key={n}>{n}</option>)}
              </select>
              <label htmlFor="an-limit">How long to think</label>
              <select id="an-limit" value={o.limit} onChange={(e) => set({ limit: e.target.value as LimitId })}>
                {Object.entries(LIMITS).map(([id, l]) => <option key={id} value={id}>{l.label}</option>)}
              </select>
              <label className="an-check">
                <input type="checkbox" checked={o.arrows} onChange={(e) => set({ arrows: e.target.checked })} /> Arrows on the board
              </label>
            </div>
          )}
        </Popover>
        <label className="an-check">
          <input type="checkbox" checked={o.on} onChange={(e) => set({ on: e.target.checked })} /> Engine
        </label>
      </div>
      {o.on && (
        // Only an error may take more room: it can be longer than the lines.
        <div className="an-lines" style={error ? { minHeight: o.lines * 24 } : { height: o.lines * 24 }}>
          {error ? <p className="an-error" role="alert">The engine could not analyse this position: {error}</p>
            : over ? <p className="muted">The game ends here: nothing to analyse.</p>
            : (
              <ol>
                {lines.map((l) => (
                  <li key={l.rank}>
                    <b className="num">{scoreText(l.score)}</b>
                    <LineMoves fen={fen} sans={l.sans} onPlay={(n) => onPlay(l.pv.slice(0, n))} />
                  </li>
                ))}
              </ol>
            )}
        </div>
      )}
    </section>
  );
}
