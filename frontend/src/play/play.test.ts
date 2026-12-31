import { describe, expect, it } from "vitest";
import type { Preset, Score } from "../api";
import { replay, START_FEN } from "../shared/chess";
import { clockText, flagged, lowTimeMs, newClock, press, remaining, run, stop } from "./clock";
import {
  acceptsDraw, cleanStart, endSound, endText, engineToMove, cannotMate, initialState, localEndText, moveRequest, movesOf, outcomeOf, pickColor, reducer,
  replyDelay, startProblem, takeBackTo, toRecord, type Action, type Config, type Game, type PlayState, type Reason,
} from "./game";
import { material, moveRows } from "./view";
import { mannerOf, tallyOf } from "./opponents";
import {
  DEFAULT_SETUP, draftOf, friendOf, NAME_MAX, NEW_DRAFT, parseSetup, presetOf, strengthText, timeControlOf, timeLabel, timeText, toNumber,
} from "./setup";

const preset: Preset = {
  id: "bot", name: "Bot", description: "", builtIn: true,
  strength: { mode: "elo", elo: 1500, skill: 0, blunderPct: 0 }, limit: { moveTimeMs: 0, depth: 0, nodes: 0 },
};
const level: Score = { cp: 10, mate: 0 };
const config = (c: Partial<Config> = {}): Config => ({
  preset, playerColor: "white", timeControl: { initialMs: 60_000, incrementMs: 2_000 }, startFen: "", ...c,
});
const run_ = (s: PlayState, ...actions: Action[]) => actions.reduce(reducer, s);
const start = (c?: Partial<Config>) => reducer(initialState, { type: "start", config: config(c) });
const me = (uci: string, now = 0): Action => ({ type: "playerMove", uci, now });
const bot = (s: PlayState, uci: string, now = 0, score = level): PlayState =>
  reducer(s, { type: "engineMove", token: s.token, uci, score, now });
const game = (s: PlayState): Game => s.game!;

/** 1.e4 at 5 s, e5 at 9 s, 2.Nf3 at 19 s (10 s spent), Nc6 at 22 s (3 s spent). */
function opening(): PlayState {
  let s = reducer(start(), me("e2e4", 5_000));
  s = bot(s, "e7e5", 9_000);
  s = reducer(s, me("g1f3", 19_000));
  return bot(s, "b8c6", 22_000);
}

describe("clock", () => {
  const base = newClock(60_000, 2_000)!;
  it("does not exist without a time control", () => expect(newClock(0, 5)).toBeNull());
  it("counts from timestamps and adds the increment", () => {
    const c = press(run(base, "white", 1_000), "white", 11_000, { startNext: true, grace: false });
    expect(c.left).toEqual({ white: 52_000, black: 60_000 });
    expect(remaining(c, "black", 14_000)).toBe(57_000);
    expect(remaining(c, "white", 14_000)).toBe(52_000);
  });
  it("charges nothing for a premove, but does for a real move", () => {
    const c = run(base, "white", 1_000);
    expect(press(c, "white", 1_060, { startNext: true, grace: true }).left.white).toBe(62_000);
    expect(press(c, "white", 1_060, { startNext: true, grace: false }).left.white).toBe(61_940);
    expect(press(c, "white", 1_500, { startNext: true, grace: true }).left.white).toBe(61_500);
  });
  it("stops, resumes and flags", () => {
    const c = stop(run(base, "white", 0), 10_000);
    expect(remaining(c, "white", 99_000)).toBe(50_000);
    const again = run(c, "white", 100_000);
    expect(flagged(again, 149_999)).toBeNull();
    expect(flagged(again, 150_000)).toBe("white");
    expect(remaining(again, "white", 999_000)).toBe(0);
  });
  it("shows tenths under 20 seconds", () => {
    expect(clockText(300_000)).toBe("5:00");
    expect(clockText(20_000)).toBe("0:20");
    expect(clockText(19_990)).toBe("0:19.9");
    expect(clockText(5_049)).toBe("0:05.0");
    expect(clockText(0)).toBe("0:00.0");
    expect(clockText(5_405_000)).toBe("1:30:05");
  });
  it("knows when time is low", () => {
    expect([lowTimeMs(60_000), lowTimeMs(600_000), lowTimeMs(15_000)]).toEqual([10_000, 20_000, 5_000]);
  });
});

describe("game", () => {
  it("does not charge the first move of each side", () => {
    const s = bot(reducer(start(), me("e2e4", 50_000)), "e7e5", 80_000);
    expect(game(s).clock).toMatchObject({ left: { white: 60_000, black: 60_000 }, running: "white", since: 80_000 });
  });
  it("runs both clocks with increment after that", () => {
    expect(game(opening()).clock!.left).toEqual({ white: 52_000, black: 59_000 });
  });
  it("refuses illegal and out-of-turn moves and asks the board to redraw", () => {
    const s = start();
    const illegal = reducer(s, me("e2e5"));
    expect(movesOf(game(illegal))).toEqual([]);
    expect(illegal.syncKey).toBe(s.syncKey + 1);
    expect(illegal.token).toBe(s.token);
    const waiting = reducer(s, me("e2e4"));
    expect(movesOf(game(reducer(waiting, me("e7e5"))))).toEqual(["e2e4"]);
  });

  it("takes back both moves and restores the clocks", () => {
    const s = reducer(opening(), { type: "takeBack", now: 40_000 });
    expect(movesOf(game(s))).toEqual(["e2e4", "e7e5"]);
    expect(game(s).clock).toMatchObject({ left: { white: 60_000, black: 60_000 }, running: "white", since: 40_000 });
  });
  it("takes back one move while the engine is thinking, and drops its late reply", () => {
    const thinking = reducer(opening(), me("f1b5", 30_000));
    const s = reducer(thinking, { type: "takeBack", now: 31_000 });
    expect(movesOf(game(s))).toHaveLength(4);
    expect(game(s).clock).toMatchObject({ left: { white: 52_000, black: 59_000 }, running: "white" });
    expect(s.syncKey).toBe(thinking.syncKey + 1);
    const late = reducer(s, { type: "engineMove", token: thinking.token, uci: "a7a6", score: level, now: 31_100 });
    expect(late).toBe(s);
  });
  it("takes back to the very start with full, stopped clocks", () => {
    const s = run_(opening(), { type: "takeBack", now: 23_000 }, { type: "takeBack", now: 24_000 });
    expect(game(s).clock).toMatchObject({ left: { white: 60_000, black: 60_000 }, running: null });
    expect(takeBackTo(game(s))).toBe(-1);
  });
  it("has nothing to take back when only the engine has moved", () => {
    const s = bot(start({ playerColor: "black" }), "e2e4");
    expect(takeBackTo(game(s))).toBe(-1);
    expect(reducer(s, { type: "takeBack", now: 0 })).toBe(s);
  });

  it("ignores late replies after a new game, resignation or closing", () => {
    const old = reducer(start(), me("e2e4"));
    const reply: Action = { type: "engineMove", token: old.token, uci: "e7e5", score: level, now: 1 };
    for (const after of [
      reducer(old, { type: "resign", now: 0 }),
      reducer(old, { type: "start", config: config({ playerColor: "black" }) }),
      reducer(old, { type: "close" }),
    ]) {
      expect(reducer(after, reply)).toBe(after);
      expect(reducer(after, { type: "engineError", token: old.token, message: "x", now: 1 })).toBe(after);
    }
  });

  it("pauses the clock when the engine fails and goes on after a retry", () => {
    const thinking = reducer(opening(), me("f1b5", 30_000));
    const failed = reducer(thinking, { type: "engineError", token: thinking.token, message: "crashed", now: 34_000 });
    expect(game(failed).engineError).toBe("crashed");
    expect(engineToMove(game(failed))).toBe(false);
    expect(game(failed).clock).toMatchObject({ running: null, left: { black: 55_000 } });
    const again = reducer(failed, { type: "retry", now: 500_000 });
    expect(again.token).not.toBe(thinking.token);
    expect(engineToMove(game(again))).toBe(true);
    expect(game(again).clock).toMatchObject({ running: "black", since: 500_000, left: { black: 55_000 } });
  });
  it("treats an illegal engine move as a failure", () => {
    const s = bot(reducer(start(), me("e2e4")), "e2e4");
    expect(game(s).engineError).not.toBe("");
    expect(movesOf(game(s))).toEqual(["e2e4"]);
  });

  it("ends when the flag falls, not before", () => {
    const s = opening();
    expect(reducer(s, { type: "flag", now: 73_999 })).toBe(s);
    const over = reducer(s, { type: "flag", now: 74_000 });
    expect(game(over).end).toEqual({ result: "0-1", reason: "time" });
    expect(game(over).clock).toMatchObject({ running: null, left: { white: 0 } });
  });
  it("gives a move that comes after the flag no chance", () => {
    const over = reducer(opening(), me("f1b5", 80_000));
    expect(game(over).end?.reason).toBe("time");
    expect(movesOf(game(over))).toHaveLength(4);
  });
  it("is a draw on time against insufficient material", () => {
    let s = start({ startFen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1" });
    s = bot(reducer(s, me("e1d1", 0)), "e8d8", 0);
    expect(game(reducer(s, { type: "flag", now: 60_000 })).end).toEqual({
      result: "1/2-1/2", reason: "time against insufficient material",
    });
    expect(cannotMate(START_FEN, "white")).toBe(false);
    // Black's pieces against White's, and whether Black could still win.
    for (const [fen, never] of [
      ["4k3/8/5b2/8/8/8/R7/4K3 w - - 0 1", true], ["4k3/8/5n2/8/8/8/Q7/4K3 w - - 0 1", true],
      ["4k3/8/5n2/8/8/8/R7/4K3 w - - 0 1", false], ["4k3/8/5b2/8/8/8/P7/4K3 w - - 0 1", false],
      ["4k3/8/4bb2/8/8/8/R7/4K3 w - - 0 1", false], ["4k3/7p/8/8/8/8/Q7/4K3 w - - 0 1", false],
    ] as const) expect(cannotMate(fen, "black"), fen).toBe(never);
  });

  it("ends by checkmate, threefold repetition and resignation", () => {
    let s = reducer(start(), me("f2f3"));
    s = reducer(bot(s, "e7e5"), me("g2g4"));
    s = bot(s, "d8h4");
    expect(game(s).end).toEqual({ result: "0-1", reason: "checkmate" });
    expect(game(s).clock!.running).toBeNull();
    s = start();
    for (let i = 0; i < 2; i++) {
      s = bot(reducer(s, me("g1f3")), "g8f6");
      s = bot(reducer(s, me("f3g1")), "f6g8");
    }
    expect(game(s).end?.reason).toBe("threefold repetition");
    expect(game(reducer(start({ playerColor: "black" }), { type: "resign", now: 0 })).end).toEqual({
      result: "1-0", reason: "resignation",
    });
  });

  it("accepts a draw only late in a level game", () => {
    const early = reducer(opening(), { type: "offerDraw", now: 22_000 });
    expect(game(early).end).toBeNull();
    expect(game(early).notice).toBe("Your draw offer was declined.");
    expect(early.token).toBe(opening().token);
    const g = game(opening());
    const long = (n: number, score: Score): Game => ({
      ...g, plies: Array.from({ length: n }, (_, i) => ({ uci: "", left: null, score: i % 2 ? score : null })),
    });
    expect(acceptsDraw(long(39, level))).toBe(false);
    expect(acceptsDraw(long(40, level))).toBe(true);
    expect(acceptsDraw(long(41, { cp: -50, mate: 0 }))).toBe(true);
    expect(acceptsDraw(long(40, { cp: 51, mate: 0 }))).toBe(false);
    expect(acceptsDraw(long(40, { cp: 0, mate: 5 }))).toBe(false);
  });

  it("looks back without touching the game, and returns when the engine moves", () => {
    const thinking = reducer(opening(), me("f1b5", 30_000));
    const back = reducer(thinking, { type: "look", ply: 1 });
    expect(game(back).view).toBe(1);
    expect(back.token).toBe(thinking.token);
    expect(game(bot(back, "a7a6", 31_000)).view).toBeNull();
    expect(game(reducer(back, { type: "look", ply: 99 })).view).toBeNull();
    expect(game(reducer(back, { type: "look", ply: -3 })).view).toBe(0);
  });

  it("asks the engine with the clocks as they are", () => {
    const s = reducer(opening(), me("f1b5", 30_000));
    expect(moveRequest(game(s), 31_000)).toMatchObject({ whiteMs: 46_000, blackMs: 58_000, incrementMs: 2_000 });
    expect(moveRequest(game(start({ timeControl: { initialMs: 0, incrementMs: 0 } })), 5)).toMatchObject({
      whiteMs: 0, blackMs: 0, moves: [],
    });
  });
  it("holds replies back briefly, less on a low clock", () => {
    expect(replyDelay(0, null)).toBe(250);
    expect(replyDelay(200, 60_000)).toBe(50);
    expect(replyDelay(900, null)).toBe(0);
    expect(replyDelay(0, 2_000)).toBe(50);
  });
  it("picks a random colour from the given source", () => {
    expect(pickColor("random", () => 0.2)).toBe("white");
    expect(pickColor("random", () => 0.8)).toBe("black");
    expect(pickColor("black", () => 0.2)).toBe("black");
  });

  it("explains the end in words", () => {
    expect(endText({ result: "0-1", reason: "checkmate" }, "white", "Bot")).toEqual({ title: "You lost", detail: "By checkmate." });
    expect(endText({ result: "0-1", reason: "time" }, "black", "Bot")).toEqual({ title: "You won", detail: "Time ran out for Bot." });
    expect(endText({ result: "0-1", reason: "time" }, "white", "Bot").detail).toBe("You ran out of time.");
    expect(endText({ result: "0-1", reason: "resignation" }, "white", "Bot").detail).toBe("You resigned.");
    expect(endText({ result: "1/2-1/2", reason: "agreement" }, "white", "Bot")).toEqual({ title: "Draw", detail: "By agreement." });
  });
  it("explains every draw in one short line", () => {
    const draws: Reason[] = [
      "stalemate", "agreement", "insufficient material", "threefold repetition", "fifty-move rule", "time against insufficient material",
    ];
    for (const reason of draws) expect(endText({ result: "1/2-1/2", reason }, "white", "Bot").detail).toMatch(/^[A-Z].{8,40}\.$/);
  });
  it("sees a result from one side", () => {
    expect([outcomeOf("1-0", "white"), outcomeOf("1-0", "black"), outcomeOf("0-1", "black")]).toEqual(["won", "lost", "won"]);
    expect(outcomeOf("1/2-1/2", "black")).toBe("drawn");
    expect([outcomeOf("*", "white"), outcomeOf("1-0", ""), outcomeOf("1/2-1/2", "")]).toEqual([null, null, null]);
  });
  it("makes the record to save", () => {
    const s = reducer(opening(), { type: "resign", now: 23_000 });
    const r = toRecord(game(s), " Ana ", new Date(2026, 0, 5, 23, 30));
    expect(r).toMatchObject({
      id: "", white: "Ana", black: "Bot", playerColor: "white", presetId: "bot", result: "0-1", reason: "resignation",
      moves: ["e2e4", "e7e5", "g1f3", "b8c6"], timeControl: { initialMs: 60_000, incrementMs: 2_000 },
    });
    expect(r.pgn).toContain('[Date "2026.01.05"]');
    expect(r.pgn).toMatch(/1\. e4 e5 2\. Nf3 Nc6 0-1/);
  });
  it("checks custom starting positions", () => {
    expect(startProblem(START_FEN)).toBeNull();
    expect(startProblem("")).not.toBeNull();
    expect(startProblem("hello")).not.toBeNull();
    expect(startProblem("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).toMatch(/already over/);
    expect(startProblem("4k3/8/8/8/8/8/4R3/4K3 w - - 0 1")).toMatch(/in check/);
    expect(cleanStart(START_FEN)).toBe("");
  });
});

describe("two people on this computer", () => {
  const two = (c?: Partial<Config>) => start({ preset: friendOf(" Bia "), local: { turnBoard: false }, ...c });
  /** 1.e4 at 5 s, e5 at 9 s, 2.Nf3 at 19 s (10 s spent), Nc6 at 22 s (3 s spent). */
  const played = (c?: Partial<Config>) => run_(two(c), me("e2e4", 5_000), me("e7e5", 9_000), me("g1f3", 19_000), me("b8c6", 22_000));

  it("lets both sides move, and never waits for the engine", () => {
    for (const playerColor of ["white", "black"] as const) {
      const s = played({ playerColor });
      expect(movesOf(game(s))).toEqual(["e2e4", "e7e5", "g1f3", "b8c6"]);
      expect(engineToMove(game(s))).toBe(false);
      expect(engineToMove(game(reducer(s, me("f1b5", 23_000))))).toBe(false);
      expect(game(s).clock!.left).toEqual({ white: 52_000, black: 59_000 });
    }
    expect(movesOf(game(reducer(two(), me("e7e5"))))).toEqual([]);
  });
  it("charges a fast answer for its time: there are no premoves", () => {
    const s = run_(played(), me("f1b5", 22_050));
    expect(game(s).clock!.left.white).toBe(53_950);
  });
  it("takes back one move at a time, with its clock", () => {
    const s = reducer(played(), { type: "takeBack", now: 40_000 });
    expect(movesOf(game(s))).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(game(s).clock).toMatchObject({ left: { white: 52_000, black: 60_000 }, running: "black", since: 40_000 });
    expect(takeBackTo(game(two()))).toBe(-1);
  });
  it("resigns for the side to move, whoever has which colour", () => {
    for (const playerColor of ["white", "black"] as const) {
      const s = played({ playerColor });
      expect(game(reducer(s, { type: "resign", now: 23_000 })).end).toEqual({ result: "0-1", reason: "resignation" });
      expect(game(run_(s, me("f1b5", 23_000), { type: "resign", now: 24_000 })).end).toEqual({ result: "1-0", reason: "resignation" });
    }
  });
  it("is a draw as soon as both agree, and is lost on time by either", () => {
    expect(game(reducer(played(), { type: "offerDraw", now: 23_000 })).end).toEqual({ result: "1/2-1/2", reason: "agreement" });
    expect(game(reducer(played(), { type: "flag", now: 74_000 })).end).toEqual({ result: "0-1", reason: "time" });
    expect(game(run_(played(), me("f1b5", 23_000), { type: "flag", now: 82_000 })).end).toEqual({ result: "1-0", reason: "time" });
  });
  it("names the colours at the end, and cheers any winner", () => {
    expect(localEndText({ result: "1-0", reason: "checkmate" })).toEqual({ title: "White won", detail: "By checkmate." });
    expect(localEndText({ result: "0-1", reason: "time" })).toEqual({ title: "Black won", detail: "White ran out of time." });
    expect(localEndText({ result: "1-0", reason: "resignation" }).detail).toBe("Black resigned.");
    expect(localEndText({ result: "1/2-1/2", reason: "agreement" })).toEqual({ title: "Draw", detail: "By agreement." });
    expect(endSound(game(reducer(played(), { type: "resign", now: 23_000 })))).toBe("win");
  });
  it("is saved like a game against an opponent of that name", () => {
    const r = toRecord(game(reducer(played({ playerColor: "black" }), { type: "resign", now: 23_000 })), "Ana", new Date());
    expect(r).toMatchObject({ white: "Bia", black: "Ana", playerColor: "black", presetId: "friend", result: "0-1" });
    expect(tallyOf([r]).get("friend")).toEqual({ won: 1, drawn: 0, lost: 0 });
    expect(friendOf("  ").name).toBe("Friend");
  });
});

describe("view", () => {
  it("numbers moves, also when Black starts", () => {
    expect(moveRows(START_FEN, ["e4", "e5", "Nf3"])).toEqual([
      { no: 1, white: { san: "e4", ply: 1 }, black: { san: "e5", ply: 2 } },
      { no: 2, white: { san: "Nf3", ply: 3 }, black: null },
    ]);
    expect(moveRows("4k3/8/8/8/8/8/4P3/4K3 b - - 0 7", ["Kd8", "e4"])).toEqual([
      { no: 7, white: null, black: { san: "Kd8", ply: 1 } },
      { no: 8, white: { san: "e4", ply: 2 }, black: null },
    ]);
  });
  it("counts captures, en passant included", () => {
    const moves = ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6", "d8d6"];
    const { fens } = replay("", moves);
    expect(material(fens, moves, 4)).toEqual({ taken: { white: [], black: [] }, lead: 0 });
    expect(material(fens, moves, 5)).toEqual({ taken: { white: ["p"], black: [] }, lead: 1 });
    expect(material(fens, moves, 6)).toEqual({ taken: { white: ["p"], black: ["p"] }, lead: 0 });
  });
  it("does not take castling for a capture", () => {
    const moves = ["e1g1"];
    const { fens } = replay("4k3/8/8/8/8/8/8/4K2R w K - 0 1", moves);
    expect(material(fens, moves, 1)).toEqual({ taken: { white: [], black: [] }, lead: 5 });
  });
});

describe("opponents", () => {
  const played = (presetId: string, playerColor: string, result: string) => ({ presetId, playerColor, result });
  it("counts what the player did against each one", () => {
    const all = tallyOf([
      played("bot", "white", "1-0"), played("bot", "black", "1-0"), played("bot", "black", "0-1"), played("bot", "white", "1/2-1/2"),
      played("other", "black", "1/2-1/2"),
    ]);
    expect(all.get("bot")).toEqual({ won: 2, drawn: 1, lost: 1 });
    expect(all.get("other")).toEqual({ won: 0, drawn: 1, lost: 0 });
    expect(all.get("nobody")).toBeUndefined();
  });
  it("leaves out imported and unfinished games", () => {
    expect(tallyOf([played("", "", "1-0"), played("", "white", "1-0"), played("bot", "", "0-1"), played("bot", "white", "*")]).size).toBe(0);
  });
  it("says how an opponent plays, not how the engine is set", () => {
    const club = { ...preset, id: "club-1400", description: "Stockfish limited to about 1400 Elo." };
    expect(mannerOf(club)).not.toMatch(/Stockfish|Elo/);
    expect(mannerOf({ ...club, builtIn: false })).toBe(club.description);
    expect(mannerOf({ ...preset, description: "Kind." })).toBe("Kind.");
  });
});

describe("setup", () => {
  it("survives bad remembered data", () => {
    for (const raw of [null, "", "{", "null", "[]", "7", '{"color":"red","time":"9+9","fen":5,"customStart":"yes"}']) {
      expect(parseSetup(raw)).toEqual(DEFAULT_SETUP);
    }
    const mine = { ...DEFAULT_SETUP, color: "random" as const, time: "custom", minutes: "7", presetId: "x" };
    expect(parseSetup(JSON.stringify(mine))).toEqual(mine);
  });
  it("reads numbers strictly", () => {
    expect([toNumber("2,5"), toNumber(" 3 "), toNumber(".5")]).toEqual([2.5, 3, 0.5]);
    for (const t of ["", "-1", "1e3", "2x"]) expect(toNumber(t)).toBeNaN();
  });
  it("builds time controls", () => {
    const custom = (minutes: string, increment: string) =>
      timeControlOf({ ...DEFAULT_SETUP, time: "custom", minutes, increment });
    expect(timeControlOf({ ...DEFAULT_SETUP, time: "3+2" })).toEqual({
      ok: true, value: { initialMs: 180_000, incrementMs: 2_000 },
    });
    expect(custom("2.5", "3")).toEqual({ ok: true, value: { initialMs: 150_000, incrementMs: 3_000 } });
    for (const [m, i] of [["0", "5"], ["x", "0"], ["5", ""], ["999", "0"]]) expect(custom(m, i).ok).toBe(false);
  });
  it("puts time controls into words", () => {
    const words = (min: number, sec: number) => timeText({ initialMs: min * 60_000, incrementMs: sec * 1000 });
    expect(words(0, 0)).toBe("Take as long as you like.");
    expect(words(1, 0)).toBe("1 minute each.");
    expect(words(15, 10)).toBe("15 minutes each, 10 seconds added per move.");
    expect(words(0.5, 1)).toBe("30 seconds each, 1 second added per move.");
    expect([timeLabel({ initialMs: 150_000, incrementMs: 3_000 }), timeLabel({ initialMs: 0, incrementMs: 0 })]).toEqual(["2.5+3", "no clock"]);
  });
  it("keeps the name of a copy within what can be saved", () => {
    const copy = draftOf({ ...preset, name: "x".repeat(NAME_MAX) }, true);
    expect(copy.name).toHaveLength(NAME_MAX);
    expect(copy.name).toMatch(/ \(copy\)$/);
  });
  it("turns presets into drafts and back", () => {
    const copy = draftOf(preset, true);
    expect(copy).toMatchObject({ id: "", name: "Bot (copy)", elo: 1500 });
    expect(presetOf(draftOf(preset, false))).toMatchObject({ ok: true, value: { id: "bot", builtIn: false } });
    expect(presetOf({ ...NEW_DRAFT, name: "A", seconds: "0,3", depth: "", nodes: "5000" })).toMatchObject({
      ok: true, value: { limit: { moveTimeMs: 300, depth: 0, nodes: 5000 } },
    });
    expect(presetOf(NEW_DRAFT).ok).toBe(false);
    expect(presetOf({ ...NEW_DRAFT, name: "A", depth: "2.5" }).ok).toBe(false);
  });
  it("describes strength", () => {
    expect(strengthText({ mode: "skill", elo: 0, skill: 3, blunderPct: 10 }, { moveTimeMs: 500, depth: 4, nodes: 0 }))
      .toBe("Skill 3 of 20, 10% weak moves, 0.5 s per move, depth 4");
  });
});

describe("endSound", () => {
  const game = (result: string | null, playerColor: string) => ({ end: result && { result }, config: { playerColor } }) as unknown as Game;
  it("is what the player feels, whichever side they had", () => {
    expect(endSound(game("1-0", "white"))).toBe("win");
    expect(endSound(game("1-0", "black"))).toBe("loss");
    expect(endSound(game("0-1", "black"))).toBe("win");
    expect(endSound(game("1/2-1/2", "white"))).toBe("draw");
    expect(endSound(game(null, "white"))).toBeNull();
  });
});
