// Playing a line from memory, as a pure reducer. The page draws the state and runs the timer.
import { isLegal, turnOf, type Color } from "../shared/chess";
import type { Line } from "./lines";

export interface Practice {
  line: Line;
  /** Position before each move; the last one is the end of the line. */
  fens: string[];
  /** Moves played so far. */
  ply: number;
  /** 1 = the piece is shown, 2 = the move is shown. */
  hint: 0 | 1 | 2;
  /** The refused move, as UCI. */
  wrong: string | null;
  /** Wrong moves and hints. Without any, the line counts as learned. */
  slips: number;
  /** Changes when the board must be put back. */
  sync: number;
}

export type Action =
  | { type: "load"; state: Practice }
  | { type: "move"; uci: string }
  /** The other side's move. Ignored unless line and ply still match. */
  | { type: "reply"; id: string; ply: number }
  | { type: "hint" }
  | { type: "restart" };

export const begin = (line: Line, fens: string[]): Practice => ({ line, fens, ply: 0, hint: 0, wrong: null, slips: 0, sync: 0 });

export const finished = (s: Practice): boolean => s.ply === s.line.steps.length;
/** True when the learner has to move. */
export const toMove = (s: Practice): boolean => !finished(s) && turnOf(s.fens[s.ply]) === s.line.side;
export const learned = (s: Practice): boolean => finished(s) && s.slips === 0;

export function reduce(s: Practice | null, a: Action): Practice | null {
  if (a.type === "load") return a.state;
  if (!s) return s;
  switch (a.type) {
    case "move":
      if (!toMove(s)) return s;
      if (a.uci === s.line.steps[s.ply].uci) return { ...s, ply: s.ply + 1, hint: 0, wrong: null };
      if (!isLegal(s.fens[s.ply], a.uci)) return s;
      return { ...s, wrong: a.uci, slips: s.slips + 1, sync: s.sync + 1 };
    case "reply":
      if (a.id !== s.line.id || a.ply !== s.ply || finished(s) || toMove(s)) return s;
      return { ...s, ply: s.ply + 1 };
    case "hint":
      if (!toMove(s) || s.hint === 2) return s;
      return { ...s, hint: s.hint === 0 ? 1 : 2, wrong: null, slips: s.slips + 1 };
    case "restart":
      return { ...begin(s.line, s.fens), sync: s.sync + 1 };
  }
}

/** Another line of the same side that goes on with this move after the same moves. */
export function sisterLine(lines: Line[], s: Practice, uci: string): Line | undefined {
  const same = (l: Line) => s.line.steps.slice(0, s.ply).every((step, i) => l.steps[i]?.uci === step.uci);
  return lines.find((l) => l.id !== s.line.id && l.steps[s.ply]?.uci === uci && same(l));
}

const STORE = "chess.study.learned";

export function parseLearned(text: string | null): Set<string> {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function readLearned(): Set<string> {
  try {
    return parseLearned(localStorage.getItem(STORE));
  } catch {
    return new Set();
  }
}

export function saveLearned(ids: Set<string>): void {
  try {
    localStorage.setItem(STORE, JSON.stringify([...ids]));
  } catch {
    // It still holds until the app closes.
  }
}

export const sideName = (c: Color): string => (c === "white" ? "White" : "Black");
