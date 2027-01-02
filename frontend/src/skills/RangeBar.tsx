import type { SkillRating } from "../api";
import { nameOf } from "./aspects";

export interface Scale { from: number; to: number; ticks: number[] }

/** One scale for all the aspects, so that the bars can be compared: it holds every range, in steps of 200. */
export function scaleOf(list: SkillRating[]): Scale {
  const rated = list.filter((r) => r.state === "rated");
  if (!rated.length) return { from: 800, to: 2000, ticks: [] };
  const from = Math.floor(Math.min(...rated.map((r) => r.low)) / 200) * 200;
  const to = Math.max(Math.ceil(Math.max(...rated.map((r) => r.high)) / 200) * 200, from + 400);
  const step = to - from > 1600 ? 400 : 200;
  const ticks: number[] = [];
  for (let t = from + step; t < to; t += step) ticks.push(t);
  return { from, to, ticks };
}

const at = (elo: number, s: Scale) => `${(100 * (Math.min(Math.max(elo, s.from), s.to) - s.from)) / (s.to - s.from)}%`;

/** The numbers of the scale, once for all the bars under it. */
export const Axis = ({ scale }: { scale: Scale }) => (
  <div className="sk-axis" aria-hidden="true">
    <span>{scale.ticks.map((t) => <i key={t} className="num" style={{ left: at(t, scale) }}>{t}</i>)}</span>
  </div>
);

/** The estimate as a dot on the range that probably holds it. The line is the player's overall level. */
export function RangeBar({ r, scale, level }: { r: SkillRating; scale: Scale; level: number | null }) {
  const rated = r.state === "rated";
  return (
    <span
      className="sk-bar"
      role="img"
      aria-label={rated ? `${nameOf(r.aspect)}: ${r.elo}, probably between ${r.low} and ${r.high}` : `${nameOf(r.aspect)}: no rating`}
      title={rated ? `${r.elo}, probably between ${r.low} and ${r.high}` : undefined}
    >
      {scale.ticks.map((t) => <i key={t} className="sk-tick" style={{ left: at(t, scale) }} />)}
      {level !== null && <i className="sk-level" style={{ left: at(level, scale) }} />}
      {rated && <i className="sk-range" style={{ left: at(r.low, scale), right: `calc(100% - ${at(r.high, scale)})` }} />}
      {rated && <i className="sk-dot" style={{ left: at(r.elo, scale) }} />}
    </span>
  );
}
