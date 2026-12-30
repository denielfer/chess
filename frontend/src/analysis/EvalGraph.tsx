import { memo, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { MoveReview, PositionEval } from "../api";
import type { Color } from "../shared/chess";
import { scoreText } from "../shared/score";
import { areaPath, graphPoints, indexAt, linePath } from "./graph";

interface Props {
  positions: PositionEval[];
  moves: MoveReview[];
  /** Names of the positions: "Start", "1. e4"… */
  labels: string[];
  /** Position shown on the board, or null when it is not part of the review. */
  current: number | null;
  onGo: (index: number) => void;
  /** Draws it from the player's side instead of White's. */
  player?: Color;
}

/** Shapes, not just colours. */
const MARKERS: Record<string, string> = {
  brilliant: "M0-7.5L2-2L7.5 0L2 2L0 7.5L-2 2L-7.5 0L-2-2Z",
  mistake: "M0-5L5.5 5H-5.5Z",
  miss: "M-5-5H5V5H-5Z",
  blunder: "M0-6L6 0L0 6L-6 0Z",
};
const Marker = ({ kind }: { kind: string }) => <path className={"an-marker an-" + kind} d={MARKERS[kind]} />;
const TICKS = <span className="an-ticks muted num" aria-hidden="true"><i>100</i><i>50</i><i>0</i></span>;
const MIDDLE = <path className="an-mid" d="M0 50H100" />;

/** The frame of the graph, while its numbers are not known yet. */
export const EmptyGraph = () => (
  <figure className="an-graph" aria-hidden="true">
    <figcaption className="muted">White’s winning chances</figcaption>
    <div className="an-plot">
      {TICKS}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">{MIDDLE}</svg>
    </div>
  </figure>
);

/** The winning chances over the whole game. */
export const EvalGraph = memo(function EvalGraph({ positions: all, moves, labels, current, onGo, player }: Props) {
  const positions = useMemo(
    () => (player === "black" ? all.map((p) => ({ ...p, score: { cp: 0 - p.score.cp, mate: 0 - p.score.mate } })) : all),
    [all, player],
  );
  const whose = player ? "Your" : "White\u2019s";
  const [hover, setHover] = useState<number | null>(null);
  const pts = useMemo(() => graphPoints(positions), [positions]);
  const shown = hover ?? current;
  const p = shown === null ? undefined : pts[shown];
  const text = (i: number) =>
    `${labels[i]}, evaluation ${scoreText(positions[i].score)}, ${whose} winning chances ${Math.round(pts[i].win)}%`;

  const under = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return indexAt((e.clientX - r.left) / r.width, pts.length);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    // Left, Right, Home and End already move through the game everywhere on the page.
    const step = e.key === "PageDown" ? 10 : e.key === "PageUp" ? -10 : 0;
    if (!step) return;
    e.preventDefault();
    onGo(Math.min(pts.length - 1, Math.max(0, (current ?? 0) + step)));
  };

  return (
    <figure className="an-graph">
      <figcaption>
        <span className="muted">{whose} winning chances</span>
        {p && (
          <span className="num">
            {labels[p.index]} <b>{Math.round(p.win)}%</b> ({scoreText(positions[p.index].score)})
          </span>
        )}
      </figcaption>
      <div className="an-plot">
        {TICKS}
        <svg
          role="slider"
          tabIndex={0}
          aria-label="Evaluation graph"
          aria-valuemin={0}
          aria-valuemax={pts.length - 1}
          aria-valuenow={current ?? 0}
          aria-valuetext={current === null ? "Outside the reviewed line" : text(current)}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onGo(under(e)); }}
          onPointerMove={(e) => { const i = under(e); setHover(i); if (e.buttons & 1) onGo(i); }}
          onPointerLeave={() => setHover(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">
            <path className="an-area" d={areaPath(pts)} />
            {MIDDLE}
            <path className="an-line" d={linePath(pts)} />
          </svg>
          {current !== null && pts[current] && (
            <line className="an-now" x1={pts[current].x + "%"} x2={pts[current].x + "%"} y1="0" y2="100%" />
          )}
          {hover !== null && hover !== current && pts[hover] && (
            <line className="an-hover" x1={pts[hover].x + "%"} x2={pts[hover].x + "%"} y1="0" y2="100%" />
          )}
          {moves.map((m) => {
            const q = pts[m.ply + 1];
            if (!q || !MARKERS[m.class]) return null;
            return (
              <svg key={m.ply} x={q.x + "%"} y={q.y + "%"} overflow="visible">
                <Marker kind={m.class} />
              </svg>
            );
          })}
          {p && <circle className="an-dot" cx={p.x + "%"} cy={p.y + "%"} r="4" />}
        </svg>
      </div>
    </figure>
  );
});
