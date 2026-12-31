// Rules of a game against the engine or a friend on the same computer, as a pure reducer. Timestamps come in with the actions.
import type { Game as GameRecord, MoveRequest, Preset, Score, TimeControl } from "../api";
import { colorOf, coords, placement } from "../shared/boardModel";
import { fenProblem, isLegal, other, replay, START_FEN, toPgn, turnOf, type Color, type EndReason, type Replay } from "../shared/chess";
import type { SoundName } from "../shared/synth";
import { flagged, newClock, press, remaining, run, stop, type Clock, type Left } from "./clock";

export type Result = "1-0" | "0-1" | "1/2-1/2";
export type Reason = EndReason | "resignation" | "time" | "time against insufficient material" | "agreement";
export interface End { result: Result; reason: Reason }
/** A result as one of the two sides sees it. */
export type Outcome = "won" | "drawn" | "lost";

export interface Config {
  preset: Preset;
  playerColor: Color;
  timeControl: TimeControl;
  /** "" = standard start. */
  startFen: string;
  /** Set when two people play on this computer. `preset` then only has the friend's name. */
  local?: { /** The side to move is always at the bottom. */ turnBoard: boolean };
}

export interface Ply {
  uci: string;
  /** Clocks just after this move, so a takeback can restore them. */
  left: Left | null;
  /** The engine's opinion, on its own moves. */
  score: Score | null;
}

export interface Game {
  id: number;
  config: Config;
  plies: Ply[];
  /** Always the replay of plies. */
  pos: Replay;
  clock: Clock | null;
  end: End | null;
  /** Set when the engine failed to answer; the clock is paused meanwhile. */
  engineError: string;
  notice: string;
  /** Number of moves shown when looking back; null = the live position. */
  view: number | null;
}

export interface PlayState {
  /** Changes whenever the position to think about changes; an engine reply must carry the current one. */
  token: number;
  /** Changes when the board has to be redrawn and premoves dropped. */
  syncKey: number;
  game: Game | null;
}

export type Action =
  | { type: "start"; config: Config }
  | { type: "close" }
  | { type: "playerMove"; uci: string; now: number }
  | { type: "engineMove"; token: number; uci: string; score: Score; now: number }
  | { type: "engineError"; token: number; message: string; now: number }
  | { type: "retry"; now: number }
  | { type: "flag"; now: number }
  | { type: "resign"; now: number }
  | { type: "offerDraw"; now: number }
  | { type: "takeBack"; now: number }
  | { type: "look"; ply: number };

export const initialState: PlayState = { token: 0, syncKey: 0, game: null };

export const movesOf = (g: Game): string[] => g.plies.map((p) => p.uci);
export const engineColor = (g: Game): Color => other(g.config.playerColor);
export const engineToMove = (g: Game): boolean => !g.config.local && !g.end && !g.engineError && g.pos.turn === engineColor(g);

/** Clocks stand still until each side has made a move. */
const clockRuns = (plies: number) => plies >= 2;

export function reducer(s: PlayState, a: Action): PlayState {
  if (a.type === "start") {
    const { timeControl: tc, startFen } = a.config;
    return {
      token: s.token + 1,
      syncKey: s.syncKey + 1,
      game: {
        id: s.token + 1,
        config: a.config,
        plies: [],
        pos: replay(startFen, []),
        clock: newClock(tc.initialMs, tc.incrementMs),
        end: null,
        engineError: "",
        notice: "",
        view: null,
      },
    };
  }
  const g = s.game;
  if (!g) return s;
  /** A new situation: replies to the old one no longer count. */
  const next = (game: Game | null, sync = false): PlayState => ({
    token: s.token + 1,
    syncKey: s.syncKey + (sync ? 1 : 0),
    game,
  });

  if (a.type === "close") return next(null, true);
  if (a.type === "look") {
    const ply = Math.max(0, Math.min(g.plies.length, a.ply));
    return { ...s, game: { ...g, view: ply === g.plies.length ? null : ply } };
  }

  if (g.end) return a.type === "playerMove" ? { ...s, syncKey: s.syncKey + 1 } : s;

  // Whatever arrives after the time ran out, the flag fell first.
  const late = flagged(g.clock, a.now);
  if (late) return next(finish(g, timeOut(g, late), a.now));

  switch (a.type) {
    case "playerMove":
      if (g.view !== null || (!g.config.local && g.pos.turn !== g.config.playerColor) || !isLegal(liveFen(g), a.uci)) {
        return { ...s, syncKey: s.syncKey + 1 };
      }
      return next(play(g, a.uci, null, a.now));
    case "engineMove":
      if (a.token !== s.token || !engineToMove(g)) return s;
      if (!isLegal(liveFen(g), a.uci)) return next(fail(g, "The engine gave a move that is not legal here.", a.now));
      return next(play(g, a.uci, a.score, a.now));
    case "engineError":
      if (a.token !== s.token || !engineToMove(g)) return s;
      return next(fail(g, a.message, a.now));
    case "retry":
      if (!g.engineError) return s;
      return next({
        ...g,
        engineError: "",
        clock: g.clock && run(g.clock, clockRuns(g.plies.length) ? g.pos.turn : null, a.now),
      });
    case "resign":
      // Between two people, the one whose turn it is.
      return next(finish(g, { result: winFor(g.config.local ? other(g.pos.turn) : engineColor(g)), reason: "resignation" }, a.now));
    case "offerDraw":
      // Two people have agreed before this comes.
      if (g.config.local || acceptsDraw(g)) return next(finish(g, { result: "1/2-1/2", reason: "agreement" }, a.now));
      return { ...s, game: { ...g, notice: "Your draw offer was declined." } };
    case "takeBack": {
      const n = takeBackTo(g);
      if (n < 0) return s;
      const plies = g.plies.slice(0, n);
      const pos = replay(g.config.startFen, plies.map((p) => p.uci));
      let clock = g.clock;
      if (clock) {
        const left = plies[n - 1]?.left ?? { white: clock.initialMs, black: clock.initialMs };
        clock = { ...clock, left, running: clockRuns(n) ? pos.turn : null, since: a.now };
      }
      return next({ ...g, plies, pos, clock, engineError: "", notice: "", view: null }, true);
    }
    default:
      return s; // "flag" before the time is really up
  }
}

const liveFen = (g: Game) => g.pos.fens[g.pos.fens.length - 1];
const winFor = (c: Color): Result => (c === "white" ? "1-0" : "0-1");

/** null without a result ("*") or without a side (""), as in imported games. */
export function outcomeOf(result: string, side: string): Outcome | null {
  if (side !== "white" && side !== "black") return null;
  if (result === "1/2-1/2") return "drawn";
  return result === winFor(side) ? "won" : result === winFor(other(side)) ? "lost" : null;
}

function play(g: Game, uci: string, score: Score | null, now: number): Game {
  const mover = g.pos.turn;
  const count = g.plies.length + 1;
  const clock =
    g.clock && press(g.clock, mover, now, { startNext: clockRuns(count), grace: !g.config.local && mover === g.config.playerColor });
  const plies = [...g.plies, { uci, left: clock && clock.left, score }];
  const pos = replay(g.config.startFen, plies.map((p) => p.uci));
  // The opponent's move brings a player who was looking back to the live position.
  const moved: Game = { ...g, plies, pos, clock, notice: "", view: null };
  return pos.over ? finish(moved, pos.over, now) : moved;
}

const finish = (g: Game, end: End, now: number): Game => ({
  ...g,
  end,
  clock: g.clock && stop(g.clock, now),
  engineError: "",
  notice: "",
});

const fail = (g: Game, message: string, now: number): Game => ({
  ...g,
  engineError: message || "The engine did not answer.",
  clock: g.clock && stop(g.clock, now),
});

function timeOut(g: Game, loser: Color): End {
  return cannotMate(liveFen(g), other(loser))
    ? { result: "1/2-1/2", reason: "time against insufficient material" }
    : { result: winFor(other(loser)), reason: "time" };
}

/**
 * True when no series of legal moves lets this side give mate: it has a bare king, a knight against
 * queens only, or bishops of one colour against a side without a pawn, a knight or a bishop of the other.
 */
export function cannotMate(fen: string, color: Color): boolean {
  const all = [...placement(fen)].filter(([, code]) => code[1] !== "k");
  const mine = all.filter(([, code]) => colorOf(code) === color);
  const theirs = all.filter(([, code]) => colorOf(code) !== color);
  if (!mine.length) return true;
  if (mine.length === 1 && mine[0][1][1] === "n") return theirs.every(([, code]) => code[1] === "q");
  const shades = new Set(all.filter(([, code]) => code[1] === "b").map(([square]) => (coords(square)[0] + coords(square)[1]) % 2));
  return mine.every(([, code]) => code[1] === "b") && !theirs.some(([, code]) => "pn".includes(code[1])) && shades.size === 1;
}

/** The engine agrees to a draw after ply 40 when it last saw a level game. */
export function acceptsDraw(g: Game): boolean {
  if (g.plies.length < 40) return false;
  const last = [...g.plies].reverse().find((p) => p.score)?.score;
  return !!last && last.mate === 0 && Math.abs(last.cp) <= 50;
}

/** How many moves stay after a takeback (up to the player's last move, or just the last one between two people); -1 = nothing to take back. */
export function takeBackTo(g: Game): number {
  if (g.end) return -1;
  if (g.config.local) return g.plies.length - 1;
  for (let i = g.plies.length - 1; i >= 0; i--) {
    if (turnOf(g.pos.fens[i]) === g.config.playerColor) return i;
  }
  return -1;
}

export function moveRequest(g: Game, now: number): MoveRequest {
  const ms = (c: Color) => (g.clock ? Math.max(1, Math.round(remaining(g.clock, c, now))) : 0);
  return {
    startFen: g.config.startFen,
    moves: movesOf(g),
    preset: g.config.preset,
    whiteMs: ms("white"),
    blackMs: ms("black"),
    incrementMs: g.clock?.incrementMs ?? 0,
  };
}

/** How much longer to hold back a reply so that moves are readable; next to nothing on a low clock. */
export function replyDelay(thoughtMs: number, engineLeftMs: number | null): number {
  const least = engineLeftMs === null ? 250 : Math.min(250, engineLeftMs / 40);
  return Math.max(0, least - thoughtMs);
}

export function pickColor(choice: Color | "random", random: () => number = Math.random): Color {
  if (choice !== "random") return choice;
  return random() < 0.5 ? "white" : "black";
}

/** What stops a game from starting at this FEN, or null. */
export function startProblem(fen: string): string | null {
  const text = fen.trim();
  if (!text) return "Paste a position in FEN, or use the normal starting position.";
  const problem = fenProblem(text);
  if (problem) return problem;
  const pos = replay(text, []);
  if (pos.over) return `The game is already over in this position (${pos.over.reason}).`;
  const f = pos.fens[0].split(" ");
  const flipped = [f[0], f[1] === "w" ? "b" : "w", f[2], "-", f[4], f[5]].join(" ");
  if (replay(flipped, []).check) return "The side that has just moved is in check, so this position is not possible.";
  return null;
}

/** The complete FEN to play from; "" for the standard start. */
export function cleanStart(fen: string): string {
  const full = replay(fen.trim(), []).fens[0];
  return full === START_FEN ? "" : full;
}

/** Each has to fit in one line under the title. */
const HOW: Record<Exclude<Reason, "time" | "resignation">, string> = {
  checkmate: "By checkmate.",
  stalemate: "By stalemate.",
  agreement: "By agreement.",
  "insufficient material": "Neither side can checkmate.",
  "threefold repetition": "The position came up three times.",
  "fifty-move rule": "No capture or pawn move in fifty moves.",
  "time against insufficient material": "Time ran out, but no mate was possible.",
};

export function endText(end: End, playerColor: Color, opponent: string): { title: string; detail: string } {
  const won = end.result === winFor(playerColor);
  const title = end.result === "1/2-1/2" ? "Draw" : won ? "You won" : "You lost";
  if (end.reason === "time") return { title, detail: won ? `Time ran out for ${opponent}.` : "You ran out of time." };
  if (end.reason === "resignation") return { title, detail: won ? `${opponent} resigned.` : "You resigned." };
  return { title, detail: HOW[end.reason] };
}

/** The same between two people, where nobody is "you". */
export function localEndText(end: End): { title: string; detail: string } {
  if (end.result === "1/2-1/2") return endText(end, "white", "");
  const [winner, loser] = end.result === "1-0" ? ["White", "Black"] : ["Black", "White"];
  const detail =
    end.reason === "time" ? `${loser} ran out of time.`
    : end.reason === "resignation" ? `${loser} resigned.`
    : endText(end, "white", "").detail;
  return { title: `${winner} won`, detail };
}

/** The tune at the end of a game, as the player hears it. Between two people there is always a winner to cheer. */
export function endSound({ end, config }: Game): SoundName | null {
  if (!end) return null;
  if (end.result === "1/2-1/2") return "draw";
  return config.local || end.result === winFor(config.playerColor) ? "win" : "loss";
}

/** The finished game as the library stores it. */
export function toRecord(g: Game, playerName: string, at: Date): GameRecord {
  const { preset, playerColor, timeControl, startFen } = g.config;
  const me = playerName.trim() || "You";
  const [white, black] = playerColor === "white" ? [me, preset.name] : [preset.name, me];
  const result = g.end?.result ?? "*";
  const moves = movesOf(g);
  const two = (n: number) => String(n).padStart(2, "0");
  const date = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return {
    id: "",
    white,
    black,
    playerColor,
    presetId: preset.id,
    result,
    reason: g.end?.reason ?? "",
    playedAt: at.toISOString(),
    timeControl,
    startFen,
    moves,
    pgn: toPgn({ white, black, result, startFen, moves, date }),
    review: null,
  };
}
