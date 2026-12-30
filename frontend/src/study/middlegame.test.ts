import { describe, expect, it } from "vitest";
import type { GameReview, MoveReview } from "../api";
import { startProblem } from "../play/game";
import { isLegal, other, replay, turnOf } from "../shared/chess";
import {
  balanceOf, edgeOf, endPasses, ENOUGH, MODES, nextTask, openingPool, ownMoves, parseProgress, pass, reportOf, see, surplus, taskAfter, taskIds, taskOf,
  type Progress, type Task,
} from "./middlegame";
import { POSITIONS } from "./positions";

const none: Progress = { opponent: "", done: [], seen: [] };
const task = (id: string, mode: Task["mode"] = "convert", side: Task["side"] = "white"): Task =>
  ({ id, mode, side, fen: "", title: "", about: "", advice: [] });

describe("the positions", () => {
  it("are enough, playable and different", () => {
    expect(POSITIONS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(POSITIONS.map((p) => p.id)).size).toBe(POSITIONS.length);
    expect(new Set(POSITIONS.map((p) => p.fen)).size).toBe(POSITIONS.length);
    for (const p of POSITIONS) {
      expect(startProblem(p.fen), p.id).toBeNull();
      expect(replay(p.fen, []).check, p.id).toBe(false);
    }
  });

  it("give both colours the better side", () => {
    const white = POSITIONS.filter((p) => p.strong === "white").length;
    expect(Math.min(white, POSITIONS.length - white)).toBeGreaterThanOrEqual(POSITIONS.length / 3);
  });

  it("make tasks that can be told apart, each with its advice", () => {
    const ids = MODES.flatMap(taskIds);
    expect(new Set(ids).size).toBe(ids.length);
    const all = ids.map(taskOf);
    expect(all.map((t) => t.id)).toEqual(ids);
    for (const t of all) {
      expect(t.title && t.about, t.id).toBeTruthy();
      expect(t.advice.every(Boolean) && new Set(t.advice).size === 3, t.id).toBe(true);
      expect(startProblem(t.fen), t.id).toBeNull();
    }
    const [c, h] = (["convert", "hold"] as const).map((mode) => all.filter((t) => t.mode === mode));
    c.forEach((t, i) => expect([h[i].fen, h[i].side]).toEqual([t.fen, other(t.side)]));
  });
});

describe("what the better side has", () => {
  const board = (white: string, black: string) => `4k3/${black}/8/8/8/8/${white}/4K3 w - - 0 20`;
  it("is counted for either colour", () => {
    expect(surplus(board("RPP5", "bnp5"), "white")).toEqual({ p: 1, n: -1, b: -1, r: 1, q: 0 });
    expect(surplus(board("RPP5", "bnp5"), "black")).toEqual({ p: -1, n: 1, b: 1, r: -1, q: 0 });
  });
  it.each([
    ["PP6", "p7", "pawn"], ["PPP5", "p7", "pawns"], ["BP6", "np6", "activity"], ["BPP5", "np6", "pawn"], ["RBBP4", "qp6", "pieces"], ["RP6", "nppp4", "activity"], ["RP6", "np6", "exchange"],
    ["N7", "pp6", "piece"], ["RP6", "pppp4", "piece"], ["BNP5", "rpp5", "minors"], ["QP6", "rnp5", "queen"], ["R7", "bn6", "activity"],
  ])("%s against %s: %s", (white, black, edge) => {
    expect(edgeOf(board(white, black), "white")).toBe(edge);
  });
  it.each([
    ["PP6", "pp6", 0, "Material is level."],
    ["NPP5", "8", 5, "You have a knight and two pawns more."],
    ["QRB5", "qrbb4", -3, "Your opponent has a bishop more."],
    ["RP6", "bnp5", -1, "You have a rook for a bishop and a knight."],
    ["RBN5", "qp6", 1, "You have a rook, a bishop and a knight for a queen and a pawn."],
  ])("%s against %s is told as %d: %s", (white, black, lead, text) => {
    expect(balanceOf(board(white, black), "white")).toMatchObject({ lead, text });
    const theirs = balanceOf(board(white, black), "black");
    expect(theirs.lead + lead).toBe(0);
    expect(theirs.theirs).toEqual(balanceOf(board(white, black), "white").mine);
  });
});

describe("choosing a position", () => {
  const list = ["a", "b", "c"];
  it("takes a new one first", () => {
    expect(nextTask(list, { ...none, seen: ["a", "c"] }, () => 0.99)).toBe("b");
    expect(nextTask(list, none, () => 0.99)).toBe("c");
    expect(nextTask(list, none, () => 1)).toBe("c");
  });
  it("then the one seen longest ago that has not been passed, then any", () => {
    expect(nextTask(list, { ...none, seen: ["b", "a", "c"], done: ["b"] })).toBe("a");
    expect(nextTask(list, { ...none, seen: ["b", "a", "c"], done: ["a", "b", "c"] })).toBe("b");
  });
  it("prefers the openings already learned", () => {
    const lines = ["opening/x/white/one", "opening/x/white/two"];
    expect(openingPool(lines, new Set(["x/white/two"]), none)).toEqual([lines[1]]);
    expect(openingPool(lines, new Set(["x/white/two"]), { ...none, done: [lines[1]] })).toBe(lines);
    expect(openingPool(lines, new Set(), none)).toBe(lines);
  });
  it("does not give the same position twice in a row, not even the only one learned", () => {
    const lines = ["one", "two", "three"].map((l) => `opening/x/white/${l}`);
    const p = see(none, lines[1]);
    expect(taskAfter(undefined, "opening", lines, new Set(["x/white/two"]), p)).toBe(lines[1]);
    expect(taskAfter(lines[1], "opening", lines, new Set(["x/white/two"]), p, () => 0)).toBe(lines[0]);
    expect(taskAfter(lines[1], "opening", lines, new Set(["x/white/two", "x/white/three"]), p)).toBe(lines[2]);
    expect(taskAfter("a", "convert", list, new Set(), see(none, "a"), () => 0)).toBe("b");
  });
  it("remembers without repeating", () => {
    expect(see(see(see(none, "a"), "b"), "a").seen).toEqual(["b", "a"]);
    expect(pass(pass(none, "a"), "a").done).toEqual(["a"]);
  });
  it("survives anything stored that is not its own", () => {
    expect(parseProgress('{"opponent":"casual","done":["a","a",1],"seen":null}')).toEqual({ opponent: "casual", done: ["a"], seen: [] });
    for (const bad of [null, "", "{", "[]", "null", "3", '{"opponent":4}']) expect(parseProgress(bad)).toEqual(none);
  });
});

describe("how it went", () => {
  // Black to move first, as in most positions; knights go back and forth.
  const fen = "4k1n1/pppp4/8/8/8/8/PPPPP3/4K1N1 b - - 0 20";
  const shuffle = (plies: number) => Array.from({ length: plies }, (_, i) => ["g8f6", "g1f3", "f6g8", "f3g1"][i % 4]);
  /** win: White's evaluation in centipawns before each move and at the end. */
  const review = (moves: string[], cp: (i: number) => number, slips: Record<number, number> = {}): GameReview => ({
    positions: Array.from({ length: moves.length + 1 }, (_, i) => ({ score: { cp: cp(i), mate: 0 }, best: slips[i] ? "e2e4" : moves[i] ?? "", pv: [], depth: 20 })),
    moves: moves.map((move, ply): MoveReview => ({ ply, move, class: "good", winLoss: slips[ply] ?? 0, accuracy: 100 })),
    whiteAccuracy: 0, blackAccuracy: 0, opening: "",
  });
  const long = shuffle(ENOUGH * 2);
  const convert = task("x");
  const hold = task("x", "hold", "black");

  it("needs no review when the game was finished", () => {
    const end = (result: "1-0" | "0-1" | "1/2-1/2") => ({ result, reason: "checkmate" }) as const;
    expect([end("1-0"), end("1/2-1/2"), end("0-1"), null].map((e) => endPasses(convert, e))).toEqual([true, false, false, false]);
    expect([end("0-1"), end("1/2-1/2"), end("1-0"), null].map((e) => endPasses(hold, e))).toEqual([true, true, false, false]);
  });
  it("counts the learner's own moves", () => {
    expect([ownMoves(fen, "white", 3), ownMoves(fen, "black", 3)]).toEqual([1, 2]);
    expect(isLegal(fen, long[0]) && turnOf(fen)).toBe("black");
  });

  it("passes when the advantage is still there, from either side", () => {
    expect(reportOf(convert, fen, long, null, review(long, () => 250))).toMatchObject({ passed: true, early: false, title: "Advantage kept" });
    expect(reportOf(convert, fen, long, null, review(long, (i) => 250 - i * 5))).toMatchObject({ passed: false, title: "Advantage lost" });
    expect(reportOf(convert, fen, long, null, review(long, (i) => (i ? 180 : 300)))).toMatchObject({ passed: false, title: "Advantage smaller" });
    expect(reportOf(hold, fen, long, null, review(long, (i) => 250 - i * 5))).toMatchObject({ passed: true, title: "Held" });
    expect(reportOf(hold, fen, long, null, review(long, (i) => 250 + i * 10))).toMatchObject({ passed: false, title: "It got worse" });
  });

  it("says so when a worse position has become the better one", () => {
    expect(reportOf(hold, fen, long, null, review(long, (i) => (i ? -200 : 250)))).toMatchObject({ passed: true, title: "Turned around" });
  });

  it("leaves out a slip that ended the game or could not be answered", () => {
    const short = shuffle(3); // Black, White, Black
    expect(reportOf(convert, fen, short, null, review(short, () => 250, { 0: 9, 2: 9 }))!.gifts).toBe(1);
  });

  it("does not count a position that was left early", () => {
    const short = shuffle(4);
    expect(reportOf(convert, fen, short, null, review(short, () => 250))).toMatchObject({ passed: false, early: true });
  });

  it("lets the result decide when the game ended", () => {
    const short = shuffle(4);
    const with_ = (t: Task, result: "1-0" | "0-1" | "1/2-1/2") =>
      reportOf(t, fen, short, { result, reason: "checkmate" }, review(short, () => 250))!;
    expect([with_(convert, "1-0"), with_(convert, "1/2-1/2"), with_(convert, "0-1")].map((r) => [r.passed, r.after])).toEqual([[true, 100], [false, 50], [false, 0]]);
    expect([with_(hold, "1-0"), with_(hold, "1/2-1/2"), with_(hold, "0-1")].map((r) => [r.passed, r.after])).toEqual([[false, 0], [true, 50], [true, 100]]);
    expect(with_(task("x", "opening"), "1/2-1/2").passed).toBe(true);
  });

  it("shows the three worst moves of the learner in order, and what the opponent gave", () => {
    // Odd plies are White's.
    const r = reportOf(convert, fen, long, null, review(long, () => 250, { 1: 6, 3: 4, 5: 20, 7: 9, 9: 11, 2: 12, 4: 30, 12: 8 }))!;
    expect(r.turns.map((t) => [t.ply, t.loss])).toEqual([[5, 20], [7, 9], [9, 11]]);
    expect(r.turns[0]).toMatchObject({ played: long[5], better: "e2e4" });
    expect([r.gifts, r.missed]).toEqual([3, 1]); // 2, 4 and 12; only 5 follows with a slip
  });

  it("never calls the engine's own choice a slip", () => {
    const r = review(long, () => 250, { 1: 20, 2: 20, 3: 20 });
    for (const i of [1, 3]) r.positions![i].best = long[i];
    expect(reportOf(convert, fen, long, null, r)).toMatchObject({ turns: [], gifts: 1, missed: 0 });
  });

  it("refuses the review of another game", () => {
    expect(reportOf(convert, fen, long, null, review(shuffle(4), () => 0))).toBeNull();
    expect(reportOf(convert, fen, long, null, null)).toBeNull();
  });
});
