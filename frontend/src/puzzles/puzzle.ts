// The rules of solving one puzzle, as a pure reducer. The page only draws the state and
// runs the timers. A puzzle follows the Lichess format: moves[0] is the opponent's.
import type { Game, Puzzle } from "../api";
import { isLegal, other, replay, turnOf, type Color } from "../shared/chess";

export type Phase =
  | "intro" // the opponent's first move is about to be played
  | "solve" // the user is to move
  | "reply" // the opponent is about to answer
  | "show" // the solution is being played out
  | "done";
export type Spoiler = "wrong" | "hint" | "solution";

/** A refused move, and how many moves were on the board when it was tried. */
export interface Try { ply: number; uci: string }

export interface PuzzleState {
  /** Identifies this load, so late timers and replies can be told apart. */
  key: number;
  puzzle: { id: string; fen: string; moves: string[]; rating: number; themes: string[] };
  solver: Color;
  phase: Phase;
  /** Moves on the board so far. May end in a checkmate that is not in puzzle.moves. */
  line: string[];
  /** Why this attempt no longer counts as solved. */
  spoiled: Spoiler | null;
  /** What to record for the rating. Set once per puzzle and never changed, not even by a retry. */
  result: boolean | null;
  /** A repeat of a puzzle whose result is already settled. */
  practice: boolean;
  /** 1 = the piece is shown, 2 = the move is shown. */
  hint: 0 | 1 | 2;
  /** The refused move. */
  wrong: string | null;
  /** All the refused moves, without repeats. A retry keeps them. */
  tries: Try[];
  /** Changes when the board must be put back. */
  sync: number;
  /** Position being looked at, in moves from the start. */
  view: number;
}

export type Action =
  | { type: "load"; state: PuzzleState }
  /** Time for the next automatic move. Ignored unless key and ply still match. */
  | { type: "tick"; key: number; ply: number }
  | { type: "move"; uci: string }
  | { type: "hint" }
  | { type: "solution" }
  | { type: "retry" }
  | { type: "view"; ply: number };

/** Throws when the puzzle cannot be played. */
export function start(p: Puzzle, key: number): PuzzleState {
  const moves = p.moves ?? [];
  if (moves.length < 2) throw new Error("The puzzle has no solution.");
  replay(p.fen, moves);
  return {
    key,
    puzzle: { id: p.id, fen: p.fen, moves, rating: p.rating, themes: p.themes ?? [] },
    solver: other(turnOf(p.fen)),
    phase: "intro",
    line: [],
    spoiled: null,
    result: null,
    practice: false,
    hint: 0,
    wrong: null,
    tries: [],
    sync: 0,
    view: 0,
  };
}

export const expectedMove = (s: PuzzleState): string => s.puzzle.moves[s.line.length];

/** The position after the moves played so far. */
export const position = (s: PuzzleState): string => replay(s.puzzle.fen, s.line).fens[s.line.length];

/** True when the user finished with a checkmate other than the listed one. */
export const otherMate = (s: PuzzleState): boolean =>
  s.phase === "done" && s.line[s.line.length - 1] !== s.puzzle.moves[s.line.length - 1];

/** The square of the move just judged, for the mark on the board, or null when there is none to show. */
export function judged(s: PuzzleState): { square: string; right: boolean } | null {
  if (s.wrong) return { square: s.wrong.slice(2, 4), right: false };
  const answered = s.phase === "reply" || (s.phase === "done" && s.spoiled !== "solution" && s.view === s.line.length);
  return answered ? { square: s.line[s.line.length - 1].slice(2, 4), right: true } : null;
}

/** The position in which a move was tried. */
export const triedIn = (s: PuzzleState, t: Try): string => replay(s.puzzle.fen, s.puzzle.moves.slice(0, t.ply)).fens[t.ply];

/** The refused move to explain: the latest one in this position, or at the end the latest before the position on the board. */
export function tryToExplain(s: PuzzleState): Try | null {
  const last = (list: Try[]): Try | null => list[list.length - 1] ?? null;
  if (s.phase !== "done") return s.wrong ? { ply: s.line.length, uci: s.wrong } : last(s.tries.filter((t) => t.ply === s.line.length));
  return last(s.tries.filter((t) => t.ply <= s.view)) ?? last(s.tries);
}

/** Help from the engine would solve the puzzle, so it waits until the result is settled. */
export const mayExplore = (s: PuzzleState): boolean => s.phase === "done" || (s.phase === "solve" && s.result !== null);

/** The puzzle with its listed moves, as a game to analyse from the solver's side. */
export const asGame = ({ puzzle, solver }: PuzzleState): Game => ({
  id: "", white: "White", black: "Black", playerColor: solver, presetId: "", result: "*", reason: "", playedAt: "",
  timeControl: { initialMs: 0, incrementMs: 0 }, startFen: puzzle.fen, moves: puzzle.moves, pgn: "", review: null,
});

function advance(s: PuzzleState, uci: string): PuzzleState {
  const line = [...s.line, uci];
  const next = { ...s, line, view: line.length, hint: 0 as const, wrong: null };
  if (line.length >= s.puzzle.moves.length) {
    return { ...next, phase: "done", result: s.result ?? s.spoiled === null };
  }
  if (s.phase === "show") return next;
  return { ...next, phase: line.length % 2 ? "solve" : "reply" };
}

const spoil = (s: PuzzleState, why: Spoiler) => ({ spoiled: s.spoiled ?? why, result: s.result ?? false });

export function reduce(s: PuzzleState | null, a: Action): PuzzleState | null {
  if (a.type === "load") return a.state;
  if (!s) return s;
  switch (a.type) {
    case "tick":
      if (a.key !== s.key || a.ply !== s.line.length || s.phase === "solve" || s.phase === "done") return s;
      return advance(s, expectedMove(s));
    case "move": {
      if (s.phase !== "solve") return s;
      if (a.uci === expectedMove(s)) return advance(s, a.uci);
      if (!isLegal(position(s), a.uci)) return s;
      const r = replay(s.puzzle.fen, [...s.line, a.uci]);
      const last = s.line.length === s.puzzle.moves.length - 1;
      if (last && r.over?.reason === "checkmate") return advance(s, a.uci);
      const ply = s.line.length;
      const known = s.tries.some((t) => t.ply === ply && t.uci === a.uci);
      return { ...s, ...spoil(s, "wrong"), wrong: a.uci, tries: known ? s.tries : [...s.tries, { ply, uci: a.uci }], sync: s.sync + 1 };
    }
    case "hint":
      if (s.phase !== "solve" || s.hint === 2) return s;
      return { ...s, ...spoil(s, "hint"), hint: s.hint === 0 ? 1 : 2, wrong: null };
    case "solution":
      if (s.phase === "show" || s.phase === "done") return s;
      return { ...s, result: s.result ?? false, spoiled: "solution", phase: "show", hint: 0, wrong: null };
    case "retry":
      if (s.phase !== "done") return s;
      return { ...s, phase: "intro", line: [], view: 0, spoiled: null, practice: true, sync: s.sync + 1 };
    case "view":
      if (s.phase !== "done") return s;
      return { ...s, view: Math.max(0, Math.min(s.line.length, a.ply)) };
  }
}
