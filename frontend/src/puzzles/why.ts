// Why a move that was tried does not work, in words. Everything said here is counted from the
// engine's line with the rules of chess; where there is nothing to count, it does not guess.
import { Chess, type Move } from "chess.js";
import { other, replay, type Color } from "../shared/chess";
import { scoreText, whiteWin, type ScoreLike } from "../shared/score";
import { moveLabels, sideName } from "./text";

export interface Story {
  /** The answer to the tried move, as far as it makes the point. */
  moves: string[];
  text: string;
  /** How the solver stands after it. */
  standing: string;
  /** The tried move is not a mistake, only not the one the puzzle wants. */
  fine: boolean;
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const NAME: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };
const COUNT = ["", "a", "two", "three", "four", "five", "six", "seven", "eight"];

/** Plies within which a loss still belongs to the tried move. */
const HORIZON = 12;
/** Plies of the answer to show when there is no single point to make. */
const LOOK = 6;
/** A longer checkmate says less than the piece that is lost on the way. */
const SHORT_MATE = 5;

type Stand = "winning" | "better" | "even" | "worse" | "losing";

/** How a side stands, from the score: 75% is about three pawns, 60% about one. */
export function standOf(score: ScoreLike, side: Color): Stand {
  const white = whiteWin(score);
  const chance = side === "white" ? white : 100 - white;
  return chance >= 75 ? "winning" : chance >= 60 ? "better" : chance > 40 ? "even" : chance > 25 ? "worse" : "losing";
}

/** "You are winning (+5.20)". The number is White's, as everywhere in the app. */
export function standing(score: ScoreLike, side: Color): string {
  const words: Record<Stand, string> = {
    winning: "You are winning", better: "You are better", even: "About even",
    worse: `${sideName(other(side))} is better`, losing: `${sideName(other(side))} is winning`,
  };
  return `${words[standOf(score, side)]} (${scoreText(score)})`;
}

/** The moves of a line, as far as they are legal. */
function played(fen: string, moves: string[]): Move[] {
  const c = new Chess(fen);
  const out: Move[] = [];
  for (const m of moves) {
    try {
      out.push(c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }));
    } catch {
      break;
    }
  }
  return out;
}

const noisy = (m: Move): boolean => !!(m.captured || m.promotion);

/** What a side gains by a move, in pawns. */
const gain = (m: Move): number => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);

/**
 * How many plies of the answer it takes until the solver is down on the deal for good; 0 if that
 * does not happen. Material is only counted when the next two plies take nothing, so that an
 * exchange that is not over does not look like a loss.
 */
export function lossAt(steps: Move[], mover: string): number {
  let lead = 0;
  let found = 0;
  steps.slice(0, HORIZON + 1).forEach((m, i) => {
    lead += m.color === mover ? gain(m) : -gain(m);
    const [a, b] = [steps[i + 1], steps[i + 2]];
    if (i === 0 || !a || !b || noisy(a) || noisy(b)) return;
    if (lead >= 0) found = 0;
    else found ||= i;
  });
  return found;
}

/** Whether the solver falls behind on the deal at any time, even if only for a move. */
function dips(steps: Move[], mover: string): boolean {
  let lead = 0;
  return steps.slice(0, HORIZON + 1).some((m) => (lead += m.color === mover ? gain(m) : -gain(m)) < 0);
}

/** How many pawns' worth of pieces a side is ahead on the board. */
function ahead(c: Chess, side: Color): number {
  return c.board().flat().reduce((n, p) => n + (p ? (VALUE[p.type] ?? 0) * (p.color === side[0] ? 1 : -1) : 0), 0);
}

/** "a rook and two pawns" */
function list(pieces: string[]): string {
  const parts = ["q", "r", "b", "n", "p"].flatMap((p) => {
    const n = pieces.filter((x) => x === p).length;
    return n ? [`${COUNT[n] ?? n} ${NAME[p]}${n > 1 ? "s" : ""}`] : [];
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0] ?? "";
}

/** What changes hands in these moves, without the like for like. */
function deal(steps: Move[], solver: Color): string {
  const mover = solver[0];
  const lost = steps.filter((m) => m.captured && m.color !== mover).map((m) => m.captured as string);
  const got: string[] = [];
  for (const m of steps) {
    if (!m.captured || m.color !== mover) continue;
    const same = lost.indexOf(m.captured);
    if (same >= 0) lost.splice(same, 1);
    else got.push(m.captured);
  }
  const made = (own: boolean) => list(steps.filter((m) => m.promotion && (m.color === mover) === own).map((m) => m.promotion as string));
  const parts = [
    lost.length ? `you lose ${list(lost)}` : "",
    made(false) ? `${sideName(other(solver))} promotes to ${made(false)}` : "",
  ].filter(Boolean);
  const back = [got.length ? `get ${list(got)}` : "", made(true) ? `promote to ${made(true)}` : ""].filter(Boolean);
  return parts.join(" and ") + (back.length ? `, and you only ${back.join(" and ")} for it` : "");
}

/** How the rules ended the game with the tried move, for which no engine is needed; null if they did not. */
export function storyOfEnd(fen: string, tried: string): Story | null {
  const { over, sans } = replay(fen, [tried]);
  if (!over) return null;
  const mate = over.reason === "checkmate";
  return {
    moves: [],
    text: mate ? `${sans[0]} is checkmate too, but the puzzle wants another move.` : `${sans[0]} ends the game at once: a draw by ${over.reason}.`,
    standing: mate ? "You win" : "Draw",
    fine: mate,
  };
}

/**
 * fen is the position in which the move was tried, score and pv the engine's view of the one after it.
 * While the puzzle is still being solved, `hidden` is the move it wants: no more is shown than the
 * point needs, and never that move.
 */
export function explain(fen: string, tried: string, score: ScoreLike, pv: string[], solver: Color, hidden: string | null): Story {
  const steps = played(fen, [tried, ...pv]);
  const legal = pv.slice(0, Math.max(0, steps.length - 1));
  const secret = hidden === null ? -1 : legal.findIndex((m, i) => i % 2 === 1 && m === hidden);
  const answers = secret < 0 ? legal : legal.slice(0, secret);
  const rival = sideName(other(solver));
  const labels = moveLabels(fen, steps.map((m) => m.san));
  const first = labels[1] ? labels[1].number || labels[0].number.replace(".", "…") : "";
  const answer = labels[1] ? first + labels[1].san : "";
  const stand = standOf(score, solver);
  const base = { standing: standing(score, solver), fine: stand === "winning" || stand === "better" };
  const some = answers.slice(0, hidden === null ? LOOK : 1);
  const loss = lossAt(steps, solver[0]);
  const n = Math.abs(score.mate);

  if (n) {
    if ((score.mate > 0) === (solver === "white")) {
      return { ...base, moves: some, text: `This leads to checkmate too, in ${n} ${n === 1 ? "move" : "moves"}, but the puzzle wants another move.` };
    }
    const text = n === 1 ? `${rival} answers ${answer}: checkmate.` : `${rival} plays ${answer} and forces checkmate in ${n} moves.`;
    if (n <= SHORT_MATE) return { ...base, moves: answers.slice(0, 2 * n - 1), text };
    if (!loss) return { ...base, moves: some, text };
  }

  if (loss) {
    const what = deal(steps.slice(0, loss + 1), solver);
    const still = n ? ` ${rival} can then force checkmate.` : base.fine ? " You still stand well, but the puzzle wants something better." : "";
    return { ...base, moves: answers.slice(0, loss), text: `After ${answer} ${what}.${still}` };
  }

  const short = -ahead(new Chess(fen), solver);
  const won = steps.slice(0, HORIZON + 1).reduce((sum, m) => sum + (m.color === solver[0] ? gain(m) : -gain(m)), 0);
  const how = short >= 2 && won < short ? `${rival} already had more material, and this move does not win it back.`
    : dips(steps, solver[0]) ? "The line on the board shows how it goes on."
    : "Nothing is lost at once; the line on the board shows how it goes on.";
  const texts: Record<Stand, string> = {
    winning: "This is not a bad move: you are still winning. The puzzle wants something better.",
    better: `After ${answer} you keep an edge, but no more than that.`,
    even: `After ${answer} the game is about even.`,
    worse: `After ${answer} ${rival} is better. ${how}`,
    losing: `After ${answer} ${rival} is winning. ${how}`,
  };
  return { ...base, moves: some, text: texts[stand] };
}
