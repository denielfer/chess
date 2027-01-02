// Training of the middlegame: which position to play, what to look for and how it went.
import type { Game, GameReview } from "../api";
import type { End } from "../play/game";
import { fits } from "../analysis/graph";
import { fenBefore, other, replay, START_FEN, turnOf, type Color } from "../shared/chess";
import { whiteWin } from "../shared/score";
import { findLine, lineIds, OPENINGS, type Line } from "./lines";
import { POSITIONS, type Position } from "./positions";

/** Ahead, behind, or from the end of an opening line. */
export const MODES = ["convert", "hold", "opening"] as const;
/** Or a position of the player's own games, which has no list here. */
export type Mode = (typeof MODES)[number] | "own";

export interface Task {
  /** Stable, for what is remembered between sessions. */
  id: string;
  mode: Mode;
  /** The side of the learner. */
  side: Color;
  fen: string;
  title: string;
  /** What the position is, in a sentence. */
  about: string;
  /** What to look for while playing. */
  advice: string[];
}

/** What the side with the better position has more of. */
export type Edge = "piece" | "minors" | "exchange" | "pawn" | "pawns" | "queen" | "pieces" | "activity";

export type Letter = "p" | "n" | "b" | "r" | "q";
const WORTH: Record<Letter, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const LETTERS: Letter[] = ["q", "r", "b", "n", "p"];
const worthOf = (d: Record<Letter, number>) => LETTERS.reduce((sum, l) => sum + d[l] * WORTH[l], 0);

/** How many pieces of each kind this side has more than the other. */
export function surplus(fen: string, side: Color): Record<Letter, number> {
  const out: Record<Letter, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  for (const c of fen.split(" ")[0]) {
    const l = c.toLowerCase();
    if (l in out) out[l as Letter] += (c === l) === (side === "black") ? 1 : -1;
  }
  return out;
}

export function edgeOf(fen: string, side: Color): Edge {
  const d = surplus(fen, side);
  const minor = d.n + d.b;
  const points = worthOf(d);
  if (d.q === 0 && d.r === -1 && minor === 2) return "minors";
  if (points <= 0) return "activity";
  if (d.q === 1) return "queen";
  if (d.q === -1 && d.r >= 0 && minor >= 0) return "pieces";
  if (d.q !== 0) return "activity";
  if (d.r === 1 && minor === -1) return "exchange";
  if (d.r === 0 && minor === 0) return d.p === 1 ? "pawn" : "pawns";
  return d.r >= 0 && minor >= 0 ? "piece" : "activity";
}

/** Kinds of piece and how many of each. */
type Extra = [Letter, number][];

export interface Balance {
  /** Points this side is ahead; negative when it is behind. */
  lead: number;
  /** What each side has that the other has not, most valuable first. */
  mine: Extra;
  theirs: Extra;
  text: string;
}

const NAME: Record<Letter, string> = { q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const MANY = ["", "", "two", "three", "four", "five", "six", "seven", "eight"];

/** "a rook and two pawns" */
function inWords(extra: Extra): string {
  const parts = extra.map(([l, n]) => (n === 1 ? `a ${NAME[l]}` : `${MANY[n] ?? n} ${NAME[l]}s`));
  const last = parts.pop() ?? "";
  return parts.length ? `${parts.join(", ")} and ${last}` : last;
}

/** The material on the board, from this side. */
export function balanceOf(fen: string, side: Color): Balance {
  const d = surplus(fen, side);
  const mine = LETTERS.filter((l) => d[l] > 0).map((l): [Letter, number] => [l, d[l]]);
  const theirs = LETTERS.filter((l) => d[l] < 0).map((l): [Letter, number] => [l, -d[l]]);
  const text = mine.length && theirs.length ? `You have ${inWords(mine)} for ${inWords(theirs)}.`
    : mine.length ? `You have ${inWords(mine)} more.`
      : theirs.length ? `Your opponent has ${inWords(theirs)} more.`
        : "Material is level.";
  return { lead: worthOf(d), mine, theirs, text };
}

const EDGE: Record<Edge, { title: string; ahead: string; behind: string; convert: string; hold: string }> = {
  pawn: {
    title: "Extra pawn",
    ahead: "You have an extra pawn.",
    behind: "Your opponent has an extra pawn.",
    convert: "Trade pieces, not pawns: each trade makes your extra pawn count for more.",
    hold: "Trade pawns, not pieces. With few pawns left, one more is often not enough to win.",
  },
  pawns: {
    title: "Extra pawns",
    ahead: "You have two or more extra pawns.",
    behind: "Your opponent has two or more extra pawns.",
    convert: "Trade pieces, above all the queens. An endgame with that many extra pawns is usually won.",
    hold: "Keep the queens on and look for play against their king. The endgame is on your opponent's side.",
  },
  exchange: {
    title: "Rook against a minor piece",
    ahead: "You have a rook against a bishop or knight.",
    behind: "Your opponent has a rook against your bishop or knight.",
    convert: "Open a file for the rook. A rook behind closed pawns is worth no more than a knight.",
    hold: "Keep the files closed and look for a square in the centre, defended by a pawn, for your minor piece.",
  },
  piece: {
    title: "Extra piece",
    ahead: "You have an extra piece.",
    behind: "Your opponent has an extra piece.",
    convert: "Bring the extra piece to where the fight is. While it stands aside, you do not have it.",
    hold: "Look for something in return: extra pawns, their weak king or faster development. A lead in development must be used at once.",
  },
  minors: {
    title: "Two pieces against a rook",
    ahead: "You have two minor pieces against a rook.",
    behind: "Your opponent has two minor pieces against your rook.",
    convert: "Point both pieces at the same target. Together they attack it more often than a rook can defend it.",
    hold: "Open files and get your rook behind their pawns, before the two pieces work together.",
  },
  queen: {
    title: "Queen against other pieces",
    ahead: "You have the queen, against other pieces.",
    behind: "Your opponent has the queen, against other pieces of yours.",
    convert: "A queen is at its best against loose pieces and an open king. Look for double attacks.",
    hold: "Keep your pieces defending each other. A queen alone cannot break through a tight position.",
  },
  pieces: {
    title: "Several pieces against the queen",
    ahead: "You have several pieces against the queen.",
    behind: "You have the queen, against several pieces.",
    convert: "Keep your pieces defending each other, then point them all at one target. The queen cannot defend it alone.",
    hold: "Look for checks and double attacks while the pieces are still loose.",
  },
  activity: {
    title: "Better position",
    ahead: "Material is not the point here: your position is better.",
    behind: "Material is not the point here: your opponent's position is better.",
    convert: "Ask why you are better: safer king, better pieces or weak pawns to attack. Such an edge can fade, so use it.",
    hold: "Find your worst piece and improve it, or trade your opponent's best one.",
  },
};

const CONVERT = [
  "Before each move, ask what your opponent wants. Stop it first if it costs you nothing.",
  "Do not hurry. With a safe position, improve your worst piece before you attack.",
];
const HOLD = [
  "Set a problem with every move: a threat, an open line to the king, a choice that is not easy.",
  "Do not wait to lose slowly, and do not give up more material without a real threat in return.",
];
const OPENING = [
  "Finish development and connect your rooks before you start anything.",
  "Look at the pawns: play on the side where yours point or have more room.",
];

export function convertTask(p: Position): Task {
  const e = EDGE[edgeOf(p.fen, p.strong)];
  return { id: `convert/${p.id}`, mode: "convert", side: p.strong, fen: p.fen, title: e.title, about: e.ahead, advice: [e.convert, ...CONVERT] };
}

export function holdTask(p: Position): Task {
  const e = EDGE[edgeOf(p.fen, p.strong)];
  return { id: `hold/${p.id}`, mode: "hold", side: other(p.strong), fen: p.fen, title: e.title, about: e.behind, advice: [e.hold, ...HOLD] };
}

export function openingTask(opening: string, line: Line): Task {
  const { fens } = replay(START_FEN, line.steps.map((s) => s.uci));
  return {
    id: `opening/${line.id}`, mode: "opening", side: line.side, fen: fens[fens.length - 1],
    title: opening, about: line.name, advice: [line.plan, ...OPENING],
  };
}

const lineOf = (task: string) => task.slice("opening/".length);

/** A position of a game of one's own, to do better than in the game. */
export function ownTask(g: Game, ply: number, title: string, advice: string): Task {
  const fen = fenBefore(g.startFen, g.moves ?? [], ply);
  return {
    id: `own/${g.id}/${ply}`, mode: "own", side: turnOf(fen), fen, title,
    about: `Move ${Math.floor(ply / 2) + 1} of your game against ${turnOf(fen) === "white" ? g.black : g.white}. ${balanceOf(fen, turnOf(fen)).text}`,
    advice: [advice, "The move you played here gave something away. Find a better one before you look at the hint."],
  };
}

/** Every position of a kind of training. Only ids: playing all the openings to their end takes a while. */
export function taskIds(mode: Mode): string[] {
  if (mode === "own") return [];
  if (mode === "opening") return OPENINGS.flatMap(lineIds).map((id) => `opening/${id}`);
  return POSITIONS.map((p) => `${mode}/${p.id}`);
}

/** The position with one of those ids. */
export function taskOf(id: string): Task {
  const [mode, key] = id.split("/");
  if (mode === "opening") {
    const { opening, line } = findLine(lineOf(id));
    return openingTask(opening.name, line);
  }
  const position = POSITIONS.find((p) => p.id === key)!;
  return mode === "convert" ? convertTask(position) : holdTask(position);
}

/** What the player has done, by task id. Seen goes from oldest to newest. */
export interface Progress { opponent: string; done: string[]; seen: string[] }

/** The lines already learned and not passed here; without any, every line will do. */
export function openingPool(tasks: string[], learned: Set<string>, p: Progress): string[] {
  const known = tasks.filter((id) => learned.has(lineOf(id)) && !p.done.includes(id));
  return known.length ? known : tasks;
}

/** A position not seen yet, else the one seen longest ago among those not passed, else among all. */
export function nextTask(tasks: string[], p: Progress, random: () => number = Math.random): string {
  const fresh = tasks.filter((id) => !p.seen.includes(id));
  if (fresh.length) return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
  const open = tasks.filter((id) => !p.done.includes(id));
  return [...(open.length ? open : tasks)].sort((a, b) => p.seen.indexOf(a) - p.seen.indexOf(b))[0];
}

/** What follows `current`, which must not come back at once, not even as the only line learned. */
export function taskAfter(current: string | undefined, mode: Mode, tasks: string[], learned: Set<string>, p: Progress, random?: () => number): string {
  const others = tasks.filter((id) => id !== current);
  return nextTask(mode === "opening" ? openingPool(others, learned, p) : others, p, random);
}

export const see = (p: Progress, id: string): Progress => ({ ...p, seen: [...p.seen.filter((x) => x !== id), id] });
export const pass = (p: Progress, id: string): Progress => (p.done.includes(id) ? p : { ...p, done: [...p.done, id] });

/** Moves of the learner before a position that is not over can count. */
export const ENOUGH = 15;
/** Points of winning chances: as much as the smallest slip the review names. */
export const SLIP = 5;
/** Winning chances from which a side is clearly ahead: about a pawn. */
const AHEAD = 60;

export const ownMoves = (fen: string, side: Color, plies: number): number =>
  Math.floor((plies + (turnOf(fen) === side ? 1 : 0)) / 2);

const forSide = (white: number, side: Color) => (side === "white" ? white : 100 - white);

export interface TurningPoint {
  /** Number of moves played before it. */
  ply: number;
  played: string;
  better: string;
  loss: number;
}

export interface Report {
  passed: boolean;
  /** Stopped too early to count. */
  early: boolean;
  title: string;
  detail: string;
  /** The learner's winning chances, 0..100. */
  before: number;
  after: number;
  /** The learner's worst moves, in the order they were played. */
  turns: TurningPoint[];
  /** Slips of the opponent, and how many of them were let go. */
  gifts: number;
  missed: number;
}

/** What the learner got out of a finished game: 100, 50 or 0. */
const pointsOf = (end: End, side: Color): number =>
  end.result === "1/2-1/2" ? 50 : (end.result === "1-0") === (side === "white") ? 100 : 0;
const pointsPass = (mode: Mode, points: number) => (mode === "convert" ? points === 100 : points >= 50);

/** Whether the end of the game alone passes the position. The engine has no say in that. */
export const endPasses = ({ mode, side }: Task, end: End | null): boolean => !!end && pointsPass(mode, pointsOf(end, side));

/** What the game shows, or null when the review is not of this game. */
export function reportOf(task: Task, startFen: string, moves: string[], end: End | null, review: GameReview | null): Report | null {
  if (!fits(review, moves.length)) return null;
  const { side, mode } = task;
  const win = (i: number) => forSide(whiteWin(review.positions![i].score), side);
  const before = win(0);
  const score = end && pointsOf(end, side);
  const after = score ?? win(moves.length);
  const mine = (ply: number) => (ply % 2 === 0) === (turnOf(startFen) === side);

  // The engine changes its mind now and then: its own choice is never a slip. But it looks at one position
  // at a time and does not see that a move repeats it for the third time or runs out the fifty moves.
  const unseen = end?.reason === "threefold repetition" || end?.reason === "fifty-move rule" ? moves.length - 1 : -1;
  const slip = (ply: number) =>
    review.moves![ply].winLoss >= SLIP && (ply === unseen || review.positions![ply].best !== review.moves![ply].move);

  const turns = review.moves!
    .filter((m) => mine(m.ply) && slip(m.ply))
    .sort((a, b) => b.winLoss - a.winLoss)
    .slice(0, 3)
    .sort((a, b) => a.ply - b.ply)
    .map((m) => ({ ply: m.ply, played: m.move, better: review.positions![m.ply].best, loss: Math.round(m.winLoss) }))
    .map((t) => (t.better === t.played ? { ...t, better: "" } : t));
  // Only those that the learner had the time to answer.
  const gifts = review.moves!.filter((m) => !mine(m.ply) && slip(m.ply) && m.ply + 1 < moves.length);
  const missed = gifts.filter((g) => slip(g.ply + 1)).length;

  const early = !end && ownMoves(startFen, side, moves.length) < ENOUGH;
  const passed = !early && (score === null ? after >= before - SLIP : pointsPass(mode, score));
  return { passed, early, ...verdict(mode, score, passed, early, after, turns.length > 0), before, after, turns, gifts: gifts.length, missed };
}

function verdict(mode: Mode, score: number | null, passed: boolean, early: boolean, after: number, slipped: boolean): { title: string; detail: string } {
  if (early) return { title: "Stopped early", detail: `A position counts once you have played ${ENOUGH} moves or finished the game.` };
  if (score === 100) return { title: "You won", detail: mode === "hold" ? "More than the position promised." : "That is the whole job done." };
  if (score === 50) {
    return mode === "convert" ? { title: "Draw", detail: "The advantage got away." }
      : { title: "Draw", detail: mode === "hold" ? "Half a point from a worse position: well held." : mode === "own" ? "You did not lose it this time." : "You came out of the opening without trouble." };
  }
  if (score === 0) return { title: "You lost", detail: slipped ? "Look at the moves below and play on from one of them." : "No single move lost it: the position went down little by little." };
  if (mode === "convert") {
    if (passed) return { title: "Advantage kept", detail: "You are about as far ahead as when you started, or further." };
    return after >= AHEAD ? { title: "Advantage smaller", detail: "You are still ahead, but by less than when you started." }
      : { title: "Advantage lost", detail: "You are no longer clearly ahead." };
  }
  if (mode === "hold") {
    if (after >= AHEAD) return { title: "Turned around", detail: "More than held: now you are the one who is ahead." };
    return passed ? { title: "Held", detail: "Your position is about as good as when you started, or better." }
      : { title: "It got worse", detail: "Your position is worse than when you started." };
  }
  if (mode === "own") {
    return passed ? { title: "Better this time", detail: "Your position is about as good as when you started, or better." }
      : { title: "The position slipped", detail: "Your position is worse than when you started." };
  }
  return passed ? { title: "Good start to the middlegame", detail: "Your position is about as good as when the opening ended, or better." }
    : { title: "The position slipped", detail: "Your position is worse than when the opening ended." };
}

const STORE = "chess.study.middlegame";

export function parseProgress(text: string | null): Progress {
  let v: Partial<Record<keyof Progress, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(text ?? "");
    if (parsed && typeof parsed === "object") v = parsed;
  } catch {
    // Nothing remembered, or not ours.
  }
  const list = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => typeof i === "string"))] : []);
  return { opponent: typeof v.opponent === "string" ? v.opponent : "", done: list(v.done), seen: list(v.seen) };
}

export function readProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(STORE));
  } catch {
    return parseProgress(null);
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(p));
  } catch {
    // It still holds until the app closes.
  }
}
