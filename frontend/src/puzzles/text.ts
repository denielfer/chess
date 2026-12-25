// What the page says about the state of a puzzle.
import { lineToSan, type Color } from "../shared/chess";
import { Chess } from "chess.js";
import { expectedMove, position, type PuzzleState } from "./puzzle";

const side = (c: Color) => (c === "white" ? "White" : "Black");
const PIECES: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const WHY = {
  wrong: "It counts as failed because of the wrong move.",
  hint: "It counts as failed because of the hint.",
  solution: "It counts as failed because you asked for the solution.",
};

export function statusText(s: PuzzleState): string {
  const opponent = side(s.solver === "white" ? "black" : "white");
  const settled = s.practice ? "" : " The puzzle counts as failed.";
  switch (s.phase) {
    case "intro":
      return `Watch ${opponent}'s move.`;
    case "show":
      return "Playing the solution…";
    case "reply":
      return "Right. Keep going.";
    case "solve": {
      if (s.wrong) return `${s.wrong} is not the move. Try another one.${settled}`;
      if (s.hint) {
        const fen = position(s);
        const uci = expectedMove(s);
        if (s.hint === 2) return `The move is ${lineToSan(fen, [uci])[0]}.${settled}`;
        const piece = new Chess(fen).get(uci.slice(0, 2) as never);
        return `Move the ${PIECES[piece?.type ?? "p"]} on ${uci.slice(0, 2)}.${settled}`;
      }
      return s.line.length > 1 ? "Right. Keep going." : `Your turn. Find the best move for ${side(s.solver)}.`;
    }
    case "done":
      if (s.spoiled === "solution") return `That was the solution.${s.practice ? "" : " The puzzle counts as failed."}`;
      if (s.practice) return "Solved. The first result stays.";
      return s.spoiled ? `You found it. ${WHY[s.spoiled]}` : "Solved.";
  }
}

export interface MoveLabel {
  /** Position after this move, as PuzzleState.view. */
  ply: number;
  /** "12." or "12…", or "" when the number is already on the line. */
  number: string;
  san: string;
}

export function moveLabels(fen: string, sans: string[]): MoveLabel[] {
  const [, turn, , , , full] = fen.split(" ");
  const first = turn === "b" ? 1 : 0;
  return sans.map((san, i) => {
    const half = i + first;
    const n = (Number(full) || 1) + Math.floor(half / 2);
    return { ply: i + 1, number: half % 2 === 0 ? `${n}.` : i === 0 ? `${n}…` : "", san };
  });
}

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
