// Geometry of the arrows on the board, in squares: (0,0) is the top left corner, (8,8) the
// bottom right one.
import type { Color } from "./chess";

export type Point = [number, number];

export interface ArrowShape {
  /** The shaft: two points, or three for a knight's L. */
  shaft: Point[];
  head: [Point, Point, Point];
}

/** Gap between the centre of the starting square and the arrow, so the piece stays visible. */
const START = 0.3;
const HEAD = 0.36;

export function centre(square: string, orientation: Color): Point {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return orientation === "white" ? [file + 0.5, 7.5 - rank] : [7.5 - file, rank + 0.5];
}

const step = (from: Point, to: Point): Point => {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
};
const along = (p: Point, d: Point, by: number): Point => [p[0] + d[0] * by, p[1] + d[1] * by];

export function arrow(orig: string, dest: string, orientation: Color, headHalfWidth: number): ArrowShape {
  const a = centre(orig, orientation);
  const b = centre(dest, orientation);
  const dx = Math.abs(b[0] - a[0]);
  const dy = Math.abs(b[1] - a[1]);
  // A knight goes two squares along, then one to the side.
  const corner: Point | null = dx * dy === 2 ? (dx > dy ? [b[0], a[1]] : [a[0], b[1]]) : null;
  const out = step(a, corner ?? b);
  const into = step(corner ?? a, b);
  const neck = along(b, into, -HEAD);
  const side: Point = [-into[1], into[0]];
  return {
    shaft: [along(a, out, START), ...(corner ? [corner] : []), neck],
    head: [along(neck, side, headHalfWidth), b, along(neck, side, -headHalfWidth)],
  };
}
