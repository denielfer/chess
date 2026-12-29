import { describe, expect, it } from "vitest";
import type { GameReview, PositionEval } from "../api";
import { replay } from "../shared/chess";
import { assemble, checkFrom, keyOf, nextCheck, windowOf, type Check, type Stage } from "./liveCheck";

const fen = "4k1n1/pppp4/8/8/8/8/PPPPP3/4K1N1 b - - 0 20";
const moves = ["g8f6", "g1f3", "f6g8", "f3g1"];
const { fens } = replay(fen, moves);
const at = (cp: number, best = ""): PositionEval => ({ score: { cp, mate: 0 }, best, pv: [], depth: 20 });
const check = (move: string, before: number, after: number, winLoss = 0): Check =>
  ({ move: { ply: 1, move, class: "good", winLoss, accuracy: 100 }, before: at(before, "e2e4"), after: at(after) });

describe("checking one move", () => {
  it("looks at it together with the one before", () => {
    expect(windowOf(fens, moves, 0)).toEqual({ startFen: fens[0], moves: ["g8f6"] });
    expect(windowOf(fens, moves, 3)).toEqual({ startFen: fens[2], moves: ["f6g8", "f3g1"] });
    for (let i = 0; i < moves.length; i++) {
      const w = windowOf(fens, moves, i);
      expect(replay(w.startFen, w.moves).fens.pop()).toBe(fens[i + 1]);
    }
  });

  it("takes the last move of the review", () => {
    const m = (move: string, ply: number) => ({ ply, move, class: "best", winLoss: 0, accuracy: 100 });
    const r: GameReview = { positions: [at(1), at(2), at(3)], moves: [m("f6g8", 0), m("f3g1", 1)], whiteAccuracy: 0, blackAccuracy: 0, opening: "" };
    expect(checkFrom(r)).toEqual({ move: r.moves![1], before: at(2), after: at(3) });
    expect(checkFrom({ ...r, moves: [m("f6g8", 0)], positions: [at(1), at(2)] })).toMatchObject({ before: at(1), after: at(2) });
    expect(checkFrom({ ...r, moves: [] })).toBeNull();
    expect(checkFrom({ ...r, positions: null })).toBeNull();
  });

  it("looks quickly at every move, the learner's latest first, and then deeply from the newest back", () => {
    // Black moves first here, so plies 0 and 2 are Black's.
    const stages: Stage[] = [0, 0, 0, 0];
    const order: string[] = [];
    for (let next = nextCheck(stages, fens, "black"); next; next = nextCheck(stages, fens, "black")) {
      order.push(next.ply + (next.deep ? " deep" : ""));
      stages[next.ply] = next.deep ? 2 : 1;
    }
    expect(order).toEqual(["2", "0", "3", "1", "3 deep", "2 deep", "1 deep", "0 deep"]);
    expect(nextCheck([2, 2, 1, 0], fens, "black")).toEqual({ ply: 3, deep: false });
    expect(nextCheck([], [], "white")).toBeNull();
    // Without the deep looks, while the opponent thinks.
    expect(nextCheck([2, 1, 0, 1], fens, "black", false)).toEqual({ ply: 2, deep: false });
    expect(nextCheck([2, 1, 1, 1], fens, "black", false)).toBeNull();
  });

  it("tells the same move apart after other moves", () => {
    expect(keyOf(fen, moves, 1)).toBe(keyOf(fen, moves.slice(0, 2), 1));
    expect(keyOf(fen, ["a7a6", "g1f3"], 1)).not.toBe(keyOf(fen, moves, 1));
    expect(keyOf(fens[1], ["g1f3"], 0)).not.toBe(keyOf(fen, ["g1f3"], 0));
  });
});

describe("putting the checks together", () => {
  const list = [check(moves[0], 10, 20), check(moves[1], 21, 30), check(moves[2], 31, 300)];

  it("numbers the moves and has one position more", () => {
    const r = assemble(list, fen, null);
    expect(r.moves!.map((m) => [m.ply, m.move])).toEqual([[0, "g8f6"], [1, "g1f3"], [2, "f6g8"]]);
    expect(r.positions!.map((p) => p.score.cp)).toEqual([10, 21, 31, 300]);
  });

  it("blames the move that repeats the position or runs out the fifty moves", () => {
    // Black is better before the last move, which is Black's.
    const better = [...list.slice(0, 2), check(moves[2], -300, -300)];
    for (const reason of ["threefold repetition", "fifty-move rule"] as const) {
      const r = assemble(better, fen, { result: "1/2-1/2", reason });
      expect(r.moves![2]).toMatchObject({ class: "blunder" });
      expect(r.moves![2].winLoss).toBeCloseTo(25, 0);
      expect(r.positions![3].score).toEqual({ cp: 0, mate: 0 });
    }
    const saved = assemble([...list.slice(0, 2), check(moves[2], 300, 300)], fen, { result: "1/2-1/2", reason: "threefold repetition" });
    expect(saved.moves![2]).toMatchObject({ class: "good", winLoss: 0 });
    expect(assemble(better, fen, { result: "1/2-1/2", reason: "stalemate" }).positions![3].score.cp).toBe(-300);
  });
});
