// What a reviewed move did, in numbers, for its explanation.
import type { GameReview } from "../api";
import { lineToSan, turnOf, type Color } from "../shared/chess";
import { whiteWin } from "../shared/score";

export interface MoveStory {
  side: Color;
  /** The mover's winning chances before and after, in whole points. */
  before: number;
  after: number;
  /** The best move, when another one was played. */
  better: string | null;
}

/** ply 0 is the first move; fen is the position before it. */
export function storyOf(review: GameReview, ply: number, fen: string): MoveStory | null {
  const from = review.positions?.[ply];
  const to = review.positions?.[ply + 1];
  const move = review.moves?.[ply];
  if (!from || !to || !move) return null;
  const side = turnOf(fen);
  const chance = (p: typeof from) => {
    const white = whiteWin(p.score);
    return Math.round(side === "white" ? white : 100 - white);
  };
  const better = from.best && from.best !== move.move ? lineToSan(fen, [from.best])[0] ?? null : null;
  return { side, before: chance(from), after: chance(to), better };
}

export const chanceText = ({ side, before, after }: MoveStory): string => {
  const whose = side === "white" ? "White\u2019s" : "Black\u2019s";
  return `${whose} winning chances ${before === after ? `stay at ${after}%` : `${before}% \u2192 ${after}%`}`;
};
