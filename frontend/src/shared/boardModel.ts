// The board without its looks: squares, pieces with an identity, and premoves.
import type { Color } from "./chess";
import type { PieceCode } from "./pieces";

export interface Piece {
  /** Stays the same while the piece moves, so that it can slide instead of jumping. */
  id: number;
  code: PieceCode;
  square: string;
}

export const colorOf = (code: PieceCode): Color => (code[0] === "w" ? "white" : "black");

/** File and rank, 0..7. */
export const coords = (square: string): [number, number] => [square.charCodeAt(0) - 97, Number(square[1]) - 1];
const name = (file: number, rank: number) => String.fromCharCode(97 + file) + (rank + 1);
const inside = (file: number, rank: number) => file >= 0 && file < 8 && rank >= 0 && rank < 8;

/** Column and row on the screen, 0..7 from the top left corner. */
export function cell(square: string, orientation: Color): [number, number] {
  const [file, rank] = coords(square);
  return orientation === "white" ? [file, 7 - rank] : [7 - file, rank];
}

/** The square at a point given as fractions of the board's width and height, or null outside. */
export function squareAt(x: number, y: number, orientation: Color): string | null {
  const column = Math.floor(x * 8);
  const row = Math.floor(y * 8);
  if (!inside(column, row)) return null;
  return orientation === "white" ? name(column, 7 - row) : name(7 - column, row);
}

/** Reads the first field of a FEN. */
export function placement(fen: string): Map<string, PieceCode> {
  const out = new Map<string, PieceCode>();
  fen.split(" ")[0].split("/").forEach((row, i) => {
    let file = 0;
    for (const c of row) {
      if (c >= "1" && c <= "8") file += Number(c);
      else out.set(name(file++, 7 - i), ((c === c.toUpperCase() ? "w" : "b") + c.toLowerCase()) as PieceCode);
    }
  });
  return out;
}

const distance = (a: string, b: string) => {
  const [af, ar] = coords(a);
  const [bf, br] = coords(b);
  return Math.hypot(af - bf, ar - br);
};

/**
 * Carries the identities over to a new position: pieces that did not move keep theirs, the
 * others take the nearest one that left, and a promoted pawn stays the same piece.
 * The result is ordered by id, so the elements on the page never change order.
 */
export function track(before: Piece[], now: Map<string, PieceCode>): Piece[] {
  const out: Piece[] = [];
  const left: Piece[] = [];
  const arrived = new Map(now);
  for (const p of before) {
    if (arrived.get(p.square) === p.code) {
      out.push(p);
      arrived.delete(p.square);
    } else left.push(p);
  }
  const claim = (square: string, code: PieceCode, fits: (p: Piece) => boolean) => {
    let best = -1;
    left.forEach((p, i) => {
      if (fits(p) && (best < 0 || distance(p.square, square) < distance(left[best].square, square))) best = i;
    });
    if (best < 0) return false;
    out.push({ id: left.splice(best, 1)[0].id, code, square });
    arrived.delete(square);
    return true;
  };
  for (const [square, code] of [...arrived]) claim(square, code, (p) => p.code === code);
  for (const [square, code] of [...arrived]) {
    claim(square, code, (p) =>
      p.code[0] === code[0] && (p.code[1] === "p" || code[1] === "p") && distance(p.square, square) < 1.5);
  }
  let id = Math.max(0, ...before.map((p) => p.id));
  for (const [square, code] of arrived) out.push({ id: ++id, code, square });
  return out.sort((a, b) => a.id - b.id);
}

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

/**
 * Squares a piece could go to after some move of the opponent. Other pieces do not block:
 * they may be gone by then. Whether the move is legal is decided when its turn comes.
 */
export function premoveTargets(pieces: Map<string, PieceCode>, from: string): string[] {
  const code = pieces.get(from);
  if (!code) return [];
  const [file, rank] = coords(from);
  const out: string[] = [];
  const add = (f: number, r: number) => { if (inside(f, r)) out.push(name(f, r)); };
  const rays = (steps: number[][]) => steps.forEach(([df, dr]) => { for (let i = 1; i < 8; i++) add(file + df * i, rank + dr * i); });
  switch (code[1]) {
    case "p": {
      const up = code[0] === "w" ? 1 : -1;
      add(file, rank + up);
      if (rank === (up === 1 ? 1 : 6)) add(file, rank + 2 * up);
      add(file - 1, rank + up);
      add(file + 1, rank + up);
      break;
    }
    case "n": KNIGHT.forEach(([df, dr]) => add(file + df, rank + dr)); break;
    case "b": rays(DIAGONAL); break;
    case "r": rays(STRAIGHT); break;
    case "q": rays([...STRAIGHT, ...DIAGONAL]); break;
    case "k": {
      [...STRAIGHT, ...DIAGONAL].forEach(([df, dr]) => add(file + df, rank + dr));
      // Castling, by moving two squares or onto the rook.
      if (file === 4 && rank === (code[0] === "w" ? 0 : 7)) {
        const rook = (code[0] + "r") as PieceCode;
        if (pieces.get(name(7, rank)) === rook) { add(6, rank); add(7, rank); }
        if (pieces.get(name(0, rank)) === rook) { add(2, rank); add(0, rank); }
      }
    }
  }
  return out;
}
