// Reads what the user pastes: one PGN game or a FEN position. Errors are written for people.
import { Chess } from "chess.js";
import { fenProblem, fromPgn, START_FEN, type PgnInfo } from "../shared/chess";

const looksLikeFen = (t: string) => /^\s*[1-8pnbrqkPNBRQK]+(\/[1-8pnbrqkPNBRQK]+){7}(\s|$)/.test(t);

/** Reads a FEN; also refuses positions the engine cannot handle. Throws with a readable message. */
export function readFen(text: string): string {
  const given = text.trim().replace(/\s+/g, " ");
  // The board alone is enough: assume White to move.
  const fen = given.includes(" ") ? given : given + " w - - 0 1";
  const problem = fenProblem(fen);
  if (problem) throw new Error("This position cannot be used. " + problem.replace(/^Invalid FEN:\s*/i, "Problem: "));
  const c = new Chess(fen);
  const f = c.fen().split(" ");
  for (const side of ["white", "black"] as const) {
    const count = f[0].replace(side === "white" ? /[^A-Z]/g : /[^a-z]/g, "").length;
    if (count > 16) throw new Error(`This position cannot be used. Problem: ${side} has more than 16 pieces.`);
  }
  const flipped = [f[0], f[1] === "w" ? "b" : "w", "-", "-", "0", "1"].join(" ");
  if (new Chess(flipped).inCheck()) {
    throw new Error("This position cannot be used. Problem: the side that just moved is in check.");
  }
  return c.fen();
}

/** Reads one game with at least one move. Throws with a readable message. */
export function readPgn(text: string): PgnInfo {
  const pgn = text.replace(/^\uFEFF/, "").trim();
  if (!pgn) throw new Error("Paste a game first.");
  if ((pgn.match(/^\s*\[Event\s/gm) ?? []).length > 1) {
    throw new Error("There is more than one game here. Paste one game at a time.");
  }
  let g: PgnInfo;
  try {
    g = fromPgn(pgn);
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    const move = /Invalid move in PGN:\s*(.+)/i.exec(m);
    if (move && /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|[O0]-[O0])/.test(move[1])) throw new Error(`This game cannot be read: the move ${move[1]} is not possible there.`);
    throw new Error("This does not look like a PGN game. It should have moves such as 1. e4 e5 2. Nf3.");
  }
  if (!g.moves.length) throw new Error("No moves were found in this text.");
  return { ...g, startFen: g.startFen === START_FEN ? "" : g.startFen };
}

/** A game, or a bare position when the text is a FEN. */
export function readImport(text: string): PgnInfo {
  if (!text.trim()) throw new Error("Paste a PGN game or a FEN position first.");
  if (looksLikeFen(text)) {
    return { white: "White", black: "Black", result: "*", startFen: readFen(text), moves: [] };
  }
  return readPgn(text);
}
