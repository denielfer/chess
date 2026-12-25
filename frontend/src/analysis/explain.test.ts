import { describe, expect, it } from "vitest";
import type { GameReview } from "../api";
import { START_FEN } from "../shared/chess";
import { placeTip } from "../shared/placeTip";
import { chanceText, storyOf } from "./explain";

const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const pos = (cp: number, best: string) => ({ score: { cp, mate: 0 }, best, pv: [], depth: 1 });
const mv = (ply: number, move: string) => ({ ply, move, class: "good", winLoss: 0, accuracy: 100 });
const review: GameReview = {
  positions: [pos(0, "g1f3"), pos(0, "e7e5"), pos(300, "d2d4")],
  moves: [mv(0, "e2e4"), mv(1, "a7a6")], whiteAccuracy: 1, blackAccuracy: 1, opening: "",
};

describe("storyOf", () => {
  it("tells the chances of whoever moved, and the better move", () => {
    expect(storyOf(review, 0, START_FEN)).toEqual({ side: "white", before: 50, after: 50, better: "Nf3" });
    const black = storyOf(review, 1, AFTER_E4)!;
    expect(black.better).toBe("e5");
    expect(black.before).toBe(50);
    expect(black.after).toBeLessThan(30);
  });
  it("names no better move when the best one was played", () => {
    const same = { ...review, moves: [mv(0, "g1f3"), mv(1, "a7a6")] };
    expect(storyOf(same, 0, START_FEN)!.better).toBeNull();
  });
  it("copes with a ply outside the review", () => {
    expect(storyOf(review, 2, START_FEN)).toBeNull();
  });
  it("writes the change", () => {
    expect(chanceText({ side: "white", before: 88, after: 71, better: null })).toBe("White\u2019s winning chances 88% \u2192 71%");
    expect(chanceText({ side: "black", before: 52, after: 52, better: null })).toBe("Black\u2019s winning chances stay at 52%");
  });
});

describe("placeTip", () => {
  const view = { width: 800, height: 600 };
  const tip = { width: 200, height: 100 };
  const at = (left: number, top: number) => placeTip({ left, top, width: 40, height: 20 }, tip, view);
  it("goes under the element, or above when there is no room", () => {
    expect(at(300, 100)).toEqual({ left: 220, top: 128 });
    expect(at(300, 550)).toEqual({ left: 220, top: 442 });
  });
  it("stays inside the window", () => {
    expect(at(0, 100).left).toBe(8);
    expect(at(790, 100).left).toBe(592);
    const tall = placeTip({ left: 0, top: 50, width: 10, height: 10 }, { width: 100, height: 590 }, view);
    expect(tall.top).toBe(8);
  });
});
