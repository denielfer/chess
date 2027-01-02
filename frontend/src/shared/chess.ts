// Chess rules helpers on top of chess.js. Moves are always UCI strings ("e2e4", "e7e8q").
import { Chess } from "chess.js";
import { placement } from "./boardModel";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export type Color = "white" | "black";

export const other = (c: Color): Color => (c === "white" ? "black" : "white");
export const turnOf = (fen: string): Color => (fen.split(" ")[1] === "b" ? "black" : "white");

function push(c: Chess, uci: string) {
  return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
}

export type EndReason =
  | "checkmate" | "stalemate" | "insufficient material" | "threefold repetition" | "fifty-move rule";

export interface Replay {
  /** fens[i] is the position before move i; the last one is the current position. */
  fens: string[];
  sans: string[];
  turn: Color;
  check: boolean;
  /** Set when the rules end the game. */
  over: { result: "1-0" | "0-1" | "1/2-1/2"; reason: EndReason } | null;
}

const CASTLES = { K: ["e1", "h1"], Q: ["e1", "a1"], k: ["e8", "h8"], q: ["e8", "a8"] } as const;

/**
 * The FEN without the castling and en passant rights that its pieces do not allow. chess.js takes
 * them at their word: a king could castle with a rook that is not there, or break the board.
 */
export function soundFen(fen: string): string {
  const f = fen.trim().split(/\s+/);
  if (f.length < 3) return fen;
  const at = placement(f[0]);
  const rights = (Object.keys(CASTLES) as (keyof typeof CASTLES)[]).filter((c) => {
    const [king, rook] = CASTLES[c];
    const color = c < "a" ? "w" : "b";
    return f[2].includes(c) && at.get(king) === color + "k" && at.get(rook) === color + "r";
  });
  f[2] = rights.join("") || "-";
  if (/^[a-h][36]$/.test(f[3] ?? "")) {
    const file = f[3][0];
    const [pawn, on, from] = f[3][1] === "3" ? ["wp", "4", "2"] : ["bp", "5", "7"];
    if (at.get(file + on) !== pawn || at.has(f[3]) || at.has(file + from)) f[3] = "-";
  }
  return f.join(" ");
}

/** Plays the moves from startFen ("" = standard). Throws if a move is illegal. */
export function replay(startFen: string, moves: string[]): Replay {
  const c = new Chess(startFen ? soundFen(startFen) : START_FEN);
  const fens = [c.fen()];
  const sans: string[] = [];
  for (const m of moves) {
    sans.push(push(c, m).san);
    fens.push(c.fen());
  }
  const turn: Color = c.turn() === "w" ? "white" : "black";
  let over: Replay["over"] = null;
  if (c.isCheckmate()) over = { result: turn === "white" ? "0-1" : "1-0", reason: "checkmate" };
  else if (c.isStalemate()) over = { result: "1/2-1/2", reason: "stalemate" };
  else if (c.isInsufficientMaterial()) over = { result: "1/2-1/2", reason: "insufficient material" };
  else if (c.isThreefoldRepetition()) over = { result: "1/2-1/2", reason: "threefold repetition" };
  else if (c.isDrawByFiftyMoves()) over = { result: "1/2-1/2", reason: "fifty-move rule" };
  return { fens, sans, turn, check: c.inCheck(), over };
}

/** The position before a move of a game; ply 0 is the first one. */
export const fenBefore = (startFen: string, moves: string[], ply: number): string => {
  const { fens } = replay(startFen, moves.slice(0, ply));
  return fens[fens.length - 1];
};

/** True when uci is legal in fen. */
export function isLegal(fen: string, uci: string): boolean {
  try {
    push(new Chess(fen), uci);
    return true;
  } catch {
    return false;
  }
}

/** Legal destinations by origin square. Castling also accepts the rook's square. */
export function legalDests(fen: string): Map<string, string[]> {
  const dests = new Map<string, string[]>();
  for (const m of new Chess(fen).moves({ verbose: true })) {
    const list = dests.get(m.from) ?? [];
    if (!list.includes(m.to)) list.push(m.to);
    if (m.isKingsideCastle()) list.push("h" + m.from[1]);
    if (m.isQueensideCastle()) list.push("a" + m.from[1]);
    dests.set(m.from, list);
  }
  return dests;
}

/** Turns a board move into UCI: king-onto-rook castling becomes e1g1 / e1c1. */
export function normaliseCastle(fen: string, from: string, to: string): string {
  const c = new Chess(fen);
  const a = c.get(from as never);
  const b = c.get(to as never);
  if (a?.type === "k" && b?.type === "r" && a.color === b.color) {
    return from + (to[0] > from[0] ? "g" : "c") + from[1];
  }
  return from + to;
}

/** The position after a legal board move; a pawn that gets to the end becomes a queen. */
export function fenAfter(fen: string, from: string, to: string): string {
  const c = new Chess(fen);
  push(c, normaliseCastle(fen, from, to) + (isPromotion(fen, from, to) ? "q" : ""));
  return c.fen();
}

export function isPromotion(fen: string, from: string, to: string): boolean {
  const p = new Chess(fen).get(from as never);
  return p?.type === "p" && (to[1] === "8" || to[1] === "1");
}

/** SAN of a line from fen; stops quietly at the first illegal move. */
export function lineToSan(fen: string, moves: string[]): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const m of moves) {
    try {
      out.push(push(c, m).san);
    } catch {
      break;
    }
  }
  return out;
}

export interface PgnInfo {
  white: string;
  black: string;
  result: string;
  startFen: string;
  moves: string[];
  date?: string;
}

/** PGN date in local time; a plain "2026-01-31" is kept as it is. */
export function pgnDate(date?: string): string {
  if (date && !date.includes("T")) return date.slice(0, 10).replace(/-/g, ".");
  const d = date ? new Date(date) : new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join(".");
}

export function toPgn(g: PgnInfo): string {
  const c = new Chess(g.startFen || START_FEN);
  for (const m of g.moves) push(c, m);
  c.setHeader("Event", "Casual game");
  c.setHeader("Site", "Chess app");
  c.setHeader("Date", pgnDate(g.date));
  c.setHeader("Round", "-");
  // A quotation mark would end the tag: chess.js neither writes nor reads an escaped one.
  c.setHeader("White", g.white.replace(/"/g, "'"));
  c.setHeader("Black", g.black.replace(/"/g, "'"));
  c.setHeader("Result", g.result);
  return c.pgn();
}

/** Reads one game. Throws with chess.js's message when the text is not valid PGN. */
export function fromPgn(text: string): PgnInfo {
  const c = new Chess();
  c.loadPgn(text);
  const h = c.getHeaders();
  return {
    white: h.White && h.White !== "?" ? h.White : "White",
    black: h.Black && h.Black !== "?" ? h.Black : "Black",
    result: ["1-0", "0-1", "1/2-1/2"].includes(h.Result) ? h.Result : "*",
    startFen: h.FEN ?? "",
    moves: c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? "")),
    date: h.Date?.replace(/\./g, "-"),
  };
}

/** Returns an error message, or null when the FEN is playable. */
export function fenProblem(fen: string): string | null {
  try {
    new Chess(fen);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
