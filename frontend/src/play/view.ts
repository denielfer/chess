// What the game screen shows, worked out from the moves.
import { turnOf, type Color } from "../shared/chess";

export interface MoveRow {
  no: number;
  /** ply = number of moves played once this one is on the board. */
  white: { san: string; ply: number } | null;
  black: { san: string; ply: number } | null;
}

export function moveRows(startFen: string, sans: string[]): MoveRow[] {
  const rows: MoveRow[] = [];
  let no = Number(startFen.split(" ")[5]) || 1;
  let turn = turnOf(startFen);
  sans.forEach((san, i) => {
    const cell = { san, ply: i + 1 };
    if (turn === "white") rows.push({ no, white: cell, black: null });
    else {
      const last = rows[rows.length - 1];
      if (last) last.black = cell;
      else rows.push({ no, white: null, black: cell });
      no++;
    }
    turn = turn === "white" ? "black" : "white";
  });
  return rows;
}

export type PieceLetter = "p" | "n" | "b" | "r" | "q";
const VALUE: Record<PieceLetter, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const ORDER = "pnbrq";

function pieceAt(fen: string, square: string): string {
  const row = fen.split(" ")[0].split("/")[8 - Number(square[1])];
  let file = square.charCodeAt(0) - 97;
  for (const ch of row) {
    const gap = Number(ch);
    if (gap) {
      if (file < gap) return "";
      file -= gap;
    } else if (file-- === 0) return ch;
  }
  return "";
}

export interface Material {
  /** Pieces each side has taken, pawns first. */
  taken: Record<Color, PieceLetter[]>;
  /** Points White is ahead on the board (negative: behind). */
  lead: number;
}

/** Material after the first `count` moves. */
export function material(fens: string[], moves: string[], count: number): Material {
  const taken: Material["taken"] = { white: [], black: [] };
  for (let i = 0; i < count; i++) {
    const from = pieceAt(fens[i], moves[i].slice(0, 2));
    const victim = pieceAt(fens[i], moves[i].slice(2, 4));
    const enPassant = !victim && from.toLowerCase() === "p" && moves[i][0] !== moves[i][2];
    if (victim || enPassant) taken[turnOf(fens[i])].push((victim.toLowerCase() || "p") as PieceLetter);
  }
  for (const list of [taken.white, taken.black]) list.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  let lead = 0;
  for (const ch of fens[count].split(" ")[0]) {
    const v = VALUE[ch.toLowerCase() as PieceLetter] ?? 0;
    lead += ch === ch.toLowerCase() ? -v : v;
  }
  return { taken, lead };
}
