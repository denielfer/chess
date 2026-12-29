// Reads what the user pastes: one PGN game or a FEN position. Errors are written for people.
import { Chess } from "chess.js";
import { fenProblem, fromPgn, replay, soundFen, START_FEN, type PgnInfo } from "../shared/chess";

const looksLikeFen = (t: string) => /^\s*[1-8pnbrqkPNBRQK]+(\/[1-8pnbrqkPNBRQK]+){7}(\s|$)/.test(t);
const count = (pieces: string, letter: string) => pieces.split(letter).length - 1;

/** Reads a FEN; also refuses positions the engine cannot handle. Throws with a readable message. */
export function readFen(text: string): string {
  const given = text.trim().replace(/\s+/g, " ");
  // The board alone is enough: assume White to move.
  const fen = given.includes(" ") ? given : given + " w - - 0 1";
  const problem = fenProblem(fen);
  if (problem) throw new Error("This position cannot be used. " + problem.replace(/^Invalid FEN:\s*/i, "Problem: "));
  const c = new Chess(soundFen(fen));
  const f = c.fen().split(" ");
  for (const side of ["white", "black"] as const) {
    const own = f[0].replace(side === "white" ? /[^A-Z]/g : /[^a-z]/g, "").toUpperCase();
    if (own.length > 16) throw new Error(`This position cannot be used. Problem: ${side} has more than 16 pieces.`);
    const pawns = count(own, "P");
    if (pawns > 8) throw new Error(`This position cannot be used. Problem: ${side} has more than 8 pawns.`);
    const extra = (letter: string, atFirst: number) => Math.max(0, count(own, letter) - atFirst);
    if (extra("Q", 1) + extra("R", 2) + extra("B", 2) + extra("N", 2) > 8 - pawns) {
      throw new Error(`This position cannot be used. Problem: ${side} has more pieces than its pawns could have become.`);
    }
  }
  const flipped = [f[0], f[1] === "w" ? "b" : "w", "-", "-", "0", "1"].join(" ");
  if (new Chess(flipped).inCheck()) {
    throw new Error("This position cannot be used. Problem: the side that just moved is in check.");
  }
  return c.fen();
}

/**
 * The PGN without its comments, variations and annotations, of which nothing is kept anyway.
 * chess.js refuses valid ones, such as two comments in a row.
 */
export function bareMoves(pgn: string): string {
  let depth = 0;
  let out = "";
  for (const [t] of pgn.matchAll(/^\s*\[\s*\w+\s*"(?:[^"\\\n]|\\.)*"\s*\]|\{[^}]*\}?|;[^\n]*|\$\d+|[()]|[^{;$()\n]+|[\s\S]/gm)) {
    if (/^\s*\[/.test(t) && !depth) out += t;
    else if (t === "(") depth++;
    else if (t === ")") depth = Math.max(0, depth - 1);
    else if (!depth) out += /^[{;$]/.test(t) ? " " : t;
  }
  return out;
}

/** Reads one game with at least one move. Throws with a readable message. */
export function readPgn(text: string): PgnInfo {
  const pgn = text.replace(/^\uFEFF/, "").replace(/\u00a0/g, " ").trim();
  if (!pgn) throw new Error("Paste a game first.");
  if ((pgn.match(/^\s*\[Event\s/gm) ?? []).length > 1) {
    throw new Error("There is more than one game here. Paste one game at a time.");
  }
  let g: PgnInfo;
  try {
    g = fromPgn(bareMoves(pgn));
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    const move = /Invalid move in PGN:\s*(.+)/i.exec(m);
    if (move && /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|[O0]-[O0])/.test(move[1])) throw new Error(`This game cannot be read: the move ${move[1]} is not possible there.`);
    throw new Error("This does not look like a PGN game. It should have moves such as 1. e4 e5 2. Nf3.");
  }
  if (!g.moves.length) throw new Error("No moves were found in this text.");
  if (!g.startFen || g.startFen === START_FEN) return { ...g, startFen: "" };
  // As strict as with a pasted position, or a move on the board could fail later.
  const startFen = readFen(g.startFen);
  try {
    replay(startFen, g.moves);
  } catch {
    throw new Error("This game cannot be read: it castles in a way that only Chess960 allows.");
  }
  return { ...g, startFen };
}

/** A game, or a bare position when the text is a FEN. */
export function readImport(text: string): PgnInfo {
  if (!text.trim()) throw new Error("Paste a PGN game or a FEN position first.");
  if (looksLikeFen(text)) {
    return { white: "White", black: "Black", result: "*", startFen: readFen(text), moves: [] };
  }
  return readPgn(text);
}
