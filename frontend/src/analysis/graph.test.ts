import { describe, expect, it } from "vitest";
import { accuracyOf, areaPath, countClasses, fits, graphPoints, indexAt, linePath, nextBad, nextOf, speedText } from "./graph";

const at = (cp: number, mate = 0) => ({ score: { cp, mate } });
const mv = (ply: number, cls: string) => ({ ply, class: cls });

describe("evaluation graph", () => {
  it("places equal, winning, mate and finished positions", () => {
    const p = graphPoints([at(0), at(0, 4), at(0, -1), at(32000), at(-32000)]);
    expect(p.map((q) => q.x)).toEqual([0, 25, 50, 75, 100]);
    expect(p.map((q) => q.y)).toEqual([50, 0, 100, 0, 100]);
    expect(graphPoints([at(300)])[0].win).toBeGreaterThan(70);
  });
  it("copes with one position and with none", () => {
    expect(graphPoints([at(0)])[0].x).toBe(0);
    expect(areaPath([])).toBe("");
  });
  it("draws the line and closes the area at the bottom", () => {
    const p = graphPoints([at(0), at(0, 1)]);
    expect(linePath(p)).toBe("M0 50L100 0");
    expect(areaPath(p)).toBe("M0 50L100 0L100 100L0 100Z");
  });
  it("finds the position under the pointer", () => {
    expect([-0.2, 0, 0.49, 0.51, 1.3].map((f) => indexAt(f, 3))).toEqual([0, 0, 1, 1, 2]);
  });
});

describe("review numbers", () => {
  const moves = [mv(0, "best"), mv(1, "blunder"), mv(2, "inaccuracy"), mv(3, "good"), mv(4, "mistake")];
  it("counts by side, also when Black starts", () => {
    expect(countClasses(moves, "white")).toEqual({
      white: { best: 1, inaccuracy: 1, mistake: 1 },
      black: { blunder: 1, good: 1 },
    });
    expect(countClasses(moves, "black").white.blunder).toBe(1);
  });
  it("goes round the moves of one class and side", () => {
    const m = [mv(0, "great"), mv(1, "great"), mv(2, "great")];
    expect([0, 1, 3].map((at) => nextOf(m, "white", "white", "great", at))).toEqual([1, 3, 1]);
    expect(nextOf(m, "white", "black", "great", 0)).toBe(2);
    expect(nextOf(m, "white", "black", "blunder", 0)).toBeNull();
  });
  it("jumps between mistakes", () => {
    expect(nextBad(moves, 0, 1)).toBe(2);
    expect(nextBad(moves, 2, 1)).toBe(3);
    expect(nextBad(moves, 5, 1)).toBeNull();
    expect(nextBad(moves, 5, -1)).toBe(3);
    expect(nextBad(moves, 2, -1)).toBeNull();
  });
  it("rejects a review of another length", () => {
    const pos = { score: { cp: 0, mate: 0 }, best: "", pv: null, depth: 1 };
    const r = { positions: [pos, pos], moves: [{ ply: 0, move: "e2e4", class: "best", winLoss: 0, accuracy: 100 }], whiteAccuracy: 1, blackAccuracy: 1, opening: "" };
    expect(fits(r, 1)).toBe(true);
    expect(fits(r, 2)).toBe(false);
    expect(fits(null, 0)).toBe(false);
    expect(fits({ ...r, moves: null }, 1)).toBe(false);
  });
  it("has no accuracy for a side that has not moved", () => {
    const move = { ply: 0, move: "e2e4", class: "best", winLoss: 0, accuracy: 100 };
    const r = { positions: [], moves: [move], whiteAccuracy: 87.6, blackAccuracy: 100, opening: "" };
    expect([accuracyOf(r, "white", "white"), accuracyOf(r, "white", "black")]).toEqual([88, null]);
    expect([accuracyOf(r, "black", "white"), accuracyOf(r, "black", "black")]).toEqual([null, 100]);
    expect(accuracyOf({ ...r, moves: [move, { ...move, ply: 1 }] }, "white", "black")).toBe(100);
    expect(accuracyOf({ ...r, moves: null }, "white", "white")).toBeNull();
  });
  it("writes the speed", () => {
    expect([11_234_000, 850_400, 12].map(speedText)).toEqual(["11.2 Mn/s", "850 kn/s", "12 n/s"]);
  });
});
