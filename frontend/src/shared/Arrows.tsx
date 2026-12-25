import { arrow, centre, type Point } from "./arrowShape";
import type { Color } from "./chess";

export interface Mark {
  orig: string;
  /** Without it, the square itself is ringed. */
  dest?: string;
  /** "best" and "other" for engine moves; green, red, blue and yellow for the rest. */
  brush?: string;
}

const COLORS: Record<string, string> = {
  best: "#1f6fd6", other: "#1f6fd6", green: "#2f9147", red: "#cf4236", blue: "#1f6fd6", yellow: "#dd9a12",
};
const d = (points: Point[]) => "M" + points.map((p) => p.map((n) => n.toFixed(3)).join(" ")).join("L");

const keyOf = (m: Mark) => `${m.orig}${m.dest ?? ""}${m.brush ?? ""}`;

/** Arrows and rings over the pieces. Later marks are drawn on top. */
export function Arrows({ marks: all, orientation }: { marks: Mark[]; orientation: Color }) {
  if (!all.length) return null;
  const marks = [...new Map(all.map((m) => [keyOf(m), m])).values()];
  return (
    <svg className="arrows" viewBox="0 0 8 8" aria-hidden="true">
      {marks.map((m) => {
        const { orig, dest, brush = "green" } = m;
        const color = COLORS[brush] ?? COLORS.green;
        const key = keyOf(m);
        if (!dest) {
          const [cx, cy] = centre(orig, orientation);
          return <circle key={key} className="arrow" cx={cx} cy={cy} r={0.45} fill="none" stroke={color} strokeWidth={0.07} opacity={0.9} />;
        }
        const thin = brush === "other";
        const width = thin ? 0.12 : 0.18;
        const { shaft, head } = arrow(orig, dest, orientation, thin ? 0.19 : 0.26);
        // The opacity is on the group, so the parts do not darken each other where they overlap.
        const part = (stroke: string, grow: number) => (
          <>
            <path d={d(shaft)} fill="none" stroke={stroke} strokeWidth={width + grow} strokeLinecap="round" strokeLinejoin="round" />
            <path d={d(head) + "Z"} fill={stroke} stroke={stroke} strokeWidth={0.05 + grow} strokeLinejoin="round" />
          </>
        );
        return (
          <g key={key} className="arrow" opacity={thin ? 0.5 : 0.88}>
            {part("#0b1a2b", 0.045)}
            {part(color, 0)}
          </g>
        );
      })}
    </svg>
  );
}
