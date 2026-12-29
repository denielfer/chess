// What the page says about the state of a puzzle.
import { Chess } from "chess.js";
import { lineToSan, other, replay, type Color } from "../shared/chess";
import { expectedMove, otherMate, position, type PuzzleState, type Spoiler } from "./puzzle";

export const sideName = (c: Color) => (c === "white" ? "White" : "Black");
const PIECES: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const FOUND: Record<Spoiler, string> = {
  wrong: "Found after a wrong move",
  hint: "Found with a hint",
  solution: "That was the solution",
};

/** How the message looks: whose turn it is, how a move was, how the puzzle ended. */
export type Tone = "watch" | "turn" | "right" | "wrong" | "hint" | "show" | "solved" | "failed";
/** A line break in the detail is meant. */
export interface Status { tone: Tone; title: string; detail: string }

export function statusOf(s: PuzzleState): Status {
  const settled = s.practice ? "" : "The puzzle counts as failed.";
  const san = (uci: string) => lineToSan(position(s), [uci])[0];
  switch (s.phase) {
    case "intro":
      return { tone: "watch", title: `Watch ${sideName(other(s.solver))}'s move`, detail: `You play ${sideName(s.solver)}.` };
    case "show":
      return { tone: "show", title: "Playing the solution", detail: settled };
    case "reply":
      return { tone: "right", title: "Right", detail: "Keep going." };
    case "solve": {
      if (s.wrong) return { tone: "wrong", title: `${san(s.wrong)} is not the move`, detail: `Try another move.\n${settled}` };
      if (s.hint === 2) return { tone: "hint", title: `The move is ${san(expectedMove(s))}`, detail: settled };
      if (s.hint) {
        const from = expectedMove(s).slice(0, 2);
        const piece = new Chess(position(s)).get(from as never);
        return { tone: "hint", title: `Move the ${PIECES[piece?.type ?? "p"]} on ${from}`, detail: settled };
      }
      return s.line.length > 1
        ? { tone: "right", title: "Right", detail: "Keep going." }
        : { tone: "turn", title: "Your turn", detail: `Find the best move for ${sideName(s.solver)}.` };
    }
    case "done": {
      if (s.spoiled) return { tone: "failed", title: FOUND[s.spoiled], detail: settled || "The first result stays." };
      const detail = s.practice ? "The first result stays."
        : otherMate(s) ? `The listed checkmate was ${replay(s.puzzle.fen, s.puzzle.moves).sans[s.line.length - 1]}, but yours counts too.`
        : "At the first try.";
      return { tone: "solved", title: "Solved", detail };
    }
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

/** The backend's messages have no full stop. */
export const sentence = (s: string): string => (/[.?!…]$/.test(s) ? s : s + ".");
