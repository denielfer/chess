import type { AnalysisUpdate, Score } from "../api";
import { lineToSan, type Replay } from "../shared/chess";
import { scoreText } from "../shared/score";
import { speedText } from "./graph";
import { LineMoves } from "./LineMoves";

export const LIMITS = {
  endless: { label: "Until stopped", depth: 0, moveTimeMs: 0 },
  d24: { label: "Depth 24", depth: 24, moveTimeMs: 0 },
  d32: { label: "Depth 32", depth: 32, moveTimeMs: 0 },
  s5: { label: "5 seconds", depth: 0, moveTimeMs: 5000 },
};
export type LimitId = keyof typeof LIMITS;

export interface EngineOptions { on: boolean; lines: number; limit: LimitId; arrows: boolean }

interface Props {
  options: EngineOptions;
  onOptions: (o: EngineOptions) => void;
  /** The engine rests while the game is reviewed. */
  reviewing: { done: number; total: number } | null;
  onStopReview: () => void;
  fen: string;
  over: Replay["over"];
  update: AnalysisUpdate | null;
  error: string;
  /** The review's opinion, shown while the engine has none. */
  reviewed: { score: Score; depth: number } | null;
  onPlay: (moves: string[]) => void;
}

const LINE_MOVES = 12;

export function EnginePanel({ options: o, onOptions, reviewing, onStopReview, fen, over, update, error, reviewed, onPlay }: Props) {
  const set = (part: Partial<EngineOptions>) => onOptions({ ...o, ...part });
  const lines = [...(update?.lines ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .map((l) => ({ ...l, pv: l.pv ?? [], sans: lineToSan(fen, (l.pv ?? []).slice(0, LINE_MOVES)) }))
    .filter((l) => l.sans.length);
  const score = lines[0]?.score ?? reviewed?.score;

  let status = "";
  if (over) status = over.reason;
  else if (reviewing) status = "";
  else if (!o.on) status = reviewed ? `From the review, depth ${reviewed.depth}` : "Engine is off";
  else if (error) status = "";
  else if (lines.length) status = `Depth ${update!.depth}${update!.done ? ", finished" : `, ${speedText(update!.nps)}`}`;
  else status = "Thinking\u2026";

  return (
    <section className="panel an-panel" aria-label="Engine">
      <div className="an-head">
        <strong className="an-score num">{over ? over.result.replace(/1\/2/g, "\u00bd") : score ? scoreText(score) : "\u2013"}</strong>
        <span className="muted num an-status">{status}</span>
        <label className="an-check">
          <input type="checkbox" checked={o.on} onChange={(e) => set({ on: e.target.checked })} /> Engine
        </label>
      </div>
      {reviewing && (
        <div className="row an-running">
          <span>Reviewing the game</span>
          <progress aria-label="Review progress" value={reviewing.done} max={reviewing.total || 1} />
          <span className="num muted">{reviewing.done} of {reviewing.total}</span>
          <button onClick={onStopReview}>Stop</button>
        </div>
      )}
      {error && <p className="an-error" role="alert">The engine could not analyse this position: {error}</p>}
      {o.on && !over && !reviewing && !error && (
        <ol className="an-lines" style={{ minHeight: o.lines * 26 }}>
          {lines.map((l) => (
            <li key={l.rank}>
              <b className="num">{scoreText(l.score)}</b>
              <span className="an-line-moves">
                <LineMoves fen={fen} sans={l.sans} onPlay={(n) => onPlay(l.pv.slice(0, n))} />
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="row an-options">
        <label>
          Lines{" "}
          <select value={o.lines} onChange={(e) => set({ lines: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <select aria-label="How long to think" value={o.limit} onChange={(e) => set({ limit: e.target.value as LimitId })}>
          {Object.entries(LIMITS).map(([id, l]) => <option key={id} value={id}>{l.label}</option>)}
        </select>
        <label className="an-check">
          <input type="checkbox" checked={o.arrows} onChange={(e) => set({ arrows: e.target.checked })} /> Arrows
        </label>
      </div>
    </section>
  );
}
