// Numbers behind the review: the graph, the counts and the jumps between mistakes.
import type { GameReview, MoveReview, PositionEval } from "../api";
import { other, type Color } from "../shared/chess";
import { whiteWin } from "../shared/score";
import { isBad } from "./classes";

export interface Point {
  /** Position number: 0 is before the first move. */
  index: number;
  /** 0..100 across. */
  x: number;
  /** 0 = White wins (top), 100 = Black wins. */
  y: number;
  /** White's winning chances, 0..100. */
  win: number;
}

export function graphPoints(positions: Pick<PositionEval, "score">[]): Point[] {
  const last = Math.max(1, positions.length - 1);
  return positions.map((p, index) => {
    const win = whiteWin(p.score);
    return { index, x: (index / last) * 100, y: 100 - win, win };
  });
}

const n2 = (v: number) => String(Math.round(v * 100) / 100);

export const linePath = (pts: Point[]): string =>
  pts.map((p, i) => `${i ? "L" : "M"}${n2(p.x)} ${n2(p.y)}`).join("");

/** The line closed along the bottom: White's share. */
export const areaPath = (pts: Point[]): string =>
  pts.length ? `${linePath(pts)}L${n2(pts[pts.length - 1].x)} 100L${n2(pts[0].x)} 100Z` : "";

/** Position under the pointer; fraction is 0..1 across the graph. */
export const indexAt = (fraction: number, count: number): number =>
  Math.min(count - 1, Math.max(0, Math.round(fraction * (count - 1))));

/** How many moves of each class each side played. */
export function countClasses(moves: Pick<MoveReview, "ply" | "class">[], first: Color): Record<Color, Record<string, number>> {
  const out: Record<Color, Record<string, number>> = { white: {}, black: {} };
  for (const m of moves) {
    const side = out[m.ply % 2 ? other(first) : first];
    side[m.class] = (side[m.class] ?? 0) + 1;
  }
  return out;
}

/** Position number after the side's next move of a class, seen from position `at`; starts over at the end. */
export function nextOf(moves: Pick<MoveReview, "ply" | "class">[], first: Color, side: Color, cls: string, at: number): number | null {
  const all = moves.filter((m) => m.class === cls && (m.ply % 2 ? other(first) : first) === side).map((m) => m.ply + 1);
  return all.find((i) => i > at) ?? all[0] ?? null;
}

/** Position number after the next (or previous) bad move, seen from position `at`; or null. */
export function nextBad(moves: Pick<MoveReview, "ply" | "class">[], at: number, step: 1 | -1): number | null {
  const bad = moves.filter((m) => isBad(m.class)).map((m) => m.ply + 1);
  return (step > 0 ? bad.find((i) => i > at) : bad.reverse().find((i) => i < at)) ?? null;
}

/** A side's accuracy in whole percent; null for a side that has not moved, which has none. */
export function accuracyOf(r: GameReview, first: Color, side: Color): number | null {
  const moved = (r.moves?.length ?? 0) > (side === first ? 0 : 1);
  return moved ? Math.round(side === "white" ? r.whiteAccuracy : r.blackAccuracy) : null;
}

/** True when the review covers exactly this many moves. */
export const fits = (r: GameReview | null | undefined, moveCount: number): r is GameReview =>
  !!r && moveCount > 0 && r.moves?.length === moveCount && r.positions?.length === moveCount + 1;

export function speedText(nps: number): string {
  if (nps >= 1e6) return (nps / 1e6).toFixed(1) + " Mn/s";
  if (nps >= 1e3) return Math.round(nps / 1e3) + " kn/s";
  return Math.round(nps) + " n/s";
}
