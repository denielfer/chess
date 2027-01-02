// What happens beside the puzzle, which waits meanwhile: the answer to a move that was tried, or
// a game against the engine from the position on the board. A pure reducer, like the puzzle's.
import { isLegal, other, replay, turnOf, type Color, type Replay } from "../shared/chess";
import type { ScoreLike } from "../shared/score";
import { sentence, type Status } from "./text";
import { standing, type Story } from "./why";

export interface Explore {
  /** The puzzle it belongs to. */
  key: number;
  mode: "why" | "play";
  solver: Color;
  /** Position it starts from. */
  start: string;
  /** In "why" the tried move, and its answer once that is known. */
  line: string[];
  /** Position being looked at, in moves from the start. */
  view: number;
  /** The engine's score of the position after each move, where there is one. */
  scores: (ScoreLike | null)[];
  story: Story | null;
  /** The answer is still being played out on the board. */
  follow: boolean;
  /** Changes when the board must be put back. */
  sync: number;
}

export type ExploreAction =
  | { type: "open"; state: Explore }
  | { type: "close" }
  /** What the engine found about the tried move. */
  | { type: "story"; line: string[]; story: Story }
  /** Time for the next move of the answer. */
  | { type: "follow"; line: string[]; view: number }
  | { type: "move"; uci: string }
  /** The engine's move. Ignored unless it answers the moves on the board. */
  | { type: "reply"; line: string[]; uci: string; score: ScoreLike }
  | { type: "back" }
  | { type: "view"; ply: number };

const base = { scores: [], story: null, sync: 0 };

export const askWhy = (key: number, solver: Color, start: string, tried: string): Explore =>
  ({ ...base, key, solver, mode: "why", start, line: [tried], view: 1, follow: true });

/** From a finished game it goes back to the solver's last turn, or there would be nothing to play. */
export function playFrom(key: number, solver: Color, { fens, over }: Replay, view: number): Explore {
  let at = view;
  if (over && view === fens.length - 1) {
    do at--; while (at > 0 && turnOf(fens[at]) !== solver);
    at = Math.max(0, at);
  }
  return { ...base, key, solver, mode: "play", start: fens[at], line: [], view: 0, follow: false };
}

const turnAt = (s: Explore, ply: number): Color => (ply % 2 ? other(turnOf(s.start)) : turnOf(s.start));

/** Where "Take back" goes: before the solver's latest move up to the one on the board. Null when there is none. */
export function backTo(s: Explore): number | null {
  if (s.mode !== "play") return null;
  for (let ply = s.view - 1; ply >= 0; ply--) if (turnAt(s, ply) === s.solver) return ply;
  return null;
}

export function reduceExplore(s: Explore | null, a: ExploreAction): Explore | null {
  if (a.type === "open") return a.state;
  if (!s || a.type === "close") return null;
  switch (a.type) {
    case "story":
      if (s.mode !== "why" || s.story || a.line !== s.line) return s;
      return { ...s, story: a.story, line: [...s.line, ...a.story.moves] };
    case "follow":
      if (!s.follow || a.line !== s.line || a.view !== s.view || s.view >= s.line.length) return s;
      return { ...s, view: s.view + 1 };
    case "move": {
      if (s.mode !== "play" || turnAt(s, s.view) !== s.solver) return s;
      const before = s.line.slice(0, s.view);
      const { fens } = replay(s.start, before);
      if (!isLegal(fens[s.view], a.uci)) return s;
      // A move made further back starts another variation; the old one goes.
      return { ...s, line: [...before, a.uci], scores: [...s.scores.slice(0, s.view), null], view: s.view + 1 };
    }
    case "reply": {
      if (s.mode !== "play" || a.line !== s.line) return s;
      const end = s.line.length;
      // Who is looking at an earlier position stays there.
      return { ...s, line: [...s.line, a.uci], scores: [...s.scores, a.score], view: s.view === end ? end + 1 : s.view };
    }
    case "back": {
      const ply = backTo(s);
      if (ply === null) return s;
      return { ...s, line: s.line.slice(0, ply), scores: s.scores.slice(0, ply), view: ply, sync: s.sync + 1 };
    }
    case "view":
      return { ...s, follow: false, view: Math.max(0, Math.min(s.line.length, a.ply)) };
  }
}

/** What the engine is asked about: the moves from the start, or null when it has nothing to do. */
export function question(s: Explore | null, game: Replay | null): string[] | null {
  if (!s || !game || game.over) return null;
  return (s.mode === "why" ? !s.story : game.turn !== s.solver) ? s.line : null;
}

/** The message and, under the buttons, what more there is to say. `thinking` is the depth reached. */
export function exploreStatus(s: Explore, game: Replay, thinking: number, failure: string): Status & { note: string } {
  const depth = thinking ? `Stockfish is at depth ${thinking} of 24.` : "Stockfish looks up to depth 24.";
  if (s.mode === "why") {
    const title = `Why not ${game.sans[0]}?`;
    if (failure) return { tone: "failed", title, detail: "The engine could not answer.", note: sentence(failure) };
    if (!s.story) return { tone: "show", title, detail: "Looking for the answer…", note: depth };
    return { tone: s.story.fine ? "hint" : "wrong", title, detail: s.story.standing + ".", note: s.story.text };
  }
  const known = s.scores.slice(0, s.view).filter(Boolean);
  const score = known[known.length - 1];
  const note = score ? `${standing(score, s.solver)}.` : "Play any move you like. Step back to try another one.";
  if (game.over) {
    const { result, reason } = game.over;
    const won = result === (s.solver === "white" ? "1-0" : "0-1");
    const title = result === "1/2-1/2" ? "Draw" : won ? "You win" : "Stockfish wins";
    return { tone: won ? "solved" : result === "1/2-1/2" ? "show" : "failed", title, detail: `By ${reason}.`, note: "Take back a move to try another variation." };
  }
  if (failure) return { tone: "failed", title: "No answer", detail: "Take back your move to ask again.", note: sentence(failure) };
  if (game.turn !== s.solver) return { tone: "show", title: "Stockfish is thinking", detail: "You play on from this position.", note: depth };
  return { tone: "turn", title: "Your move", detail: "Against Stockfish at depth 24.", note };
}
