import { describe, expect, it } from "vitest";
import {
  addLine, lineFrom, mainLine, moveLabel, movesOf, outcome, pathTo, promote, remove, ROOT, sibling, treeFrom, variationStart,
} from "./tree";

const base = () => treeFrom("", ["e2e4", "e7e5", "g1f3"]); // ids 1, 2, 3
const main = (t: ReturnType<typeof base>) => movesOf(t, mainLine(t));

describe("analysis tree", () => {
  it("builds a line and labels it", () => {
    const t = base();
    expect(mainLine(t)).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2, 3].map((n) => moveLabel(t, n))).toEqual(["Start", "1. e4", "1\u2026 e5", "2. Nf3"]);
    expect(t.startFen).toBe("");
  });
  it("numbers moves from a custom position with black to move", () => {
    const t = treeFrom("4k3/8/8/8/8/8/8/4K3 b - - 3 40", ["e8e7", "e1e2"]);
    expect(moveLabel(t, 1)).toBe("40\u2026 Ke7");
    expect(moveLabel(t, 2)).toBe("41. Ke2");
  });
  it("reuses moves already there", () => {
    const t = base();
    const r = addLine(t, ROOT, ["e2e4", "e7e5"]);
    expect(r.tree).toBe(t);
    expect(r.id).toBe(2);
  });
  it("keeps the original line and adds a variation", () => {
    const t = base();
    const r = addLine(t, 1, ["c7c5", "g1f3"]);
    expect(main(r.tree)).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(movesOf(r.tree, pathTo(r.tree, r.id))).toEqual(["e2e4", "c7c5", "g1f3"]);
    expect(variationStart(r.tree, r.id)).toBe(4);
    expect(variationStart(r.tree, 3)).toBeNull();
    expect(sibling(r.tree, 2, 1)).toBe(4);
    expect(sibling(r.tree, 4, 1)).toBeNull();
    expect(t.nodes[1].children).toEqual([2]); // the old tree is untouched
  });
  it("branches in the middle of a line that starts on known moves", () => {
    const r = addLine(base(), ROOT, ["e2e4", "e7e5", "f1c4"]);
    expect(r.tree.nodes[2].children).toEqual([3, r.id]);
  });
  it("promotes a nested variation all the way up", () => {
    const a = addLine(base(), 1, ["c7c5", "g1f3"]);
    const b = addLine(a.tree, 4, ["b1c3"]);
    const t = promote(b.tree, b.id);
    expect(main(t)).toEqual(["e2e4", "c7c5", "b1c3"]);
    expect(variationStart(t, 2)).toBe(2);
    expect(variationStart(t, 5)).toBe(5);
  });
  it("removes a variation with everything in it", () => {
    const a = addLine(base(), 1, ["c7c5", "g1f3"]);
    const b = addLine(a.tree, 4, ["b1c3"]);
    const t = remove(b.tree, 4);
    expect(Object.keys(t.nodes)).toEqual(["0", "1", "2", "3"]);
    expect(main(t)).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(remove(t, ROOT)).toBe(t);
    // Ids are never used twice.
    expect(addLine(t, 3, ["b8c6"]).id).toBe(b.id + 1);
  });
  it("follows a variation to its end", () => {
    const a = addLine(base(), 1, ["c7c5", "g1f3"]);
    expect(lineFrom(a.tree, 4)).toEqual([4, 5]);
  });
  it("refuses illegal moves", () => {
    expect(() => addLine(base(), 3, ["e2e4"])).toThrow();
  });
  it("sees mate and repetition", () => {
    const mate = treeFrom("", ["f2f3", "e7e5", "g2g4", "d8h4"]);
    expect(outcome(mate, 4)).toEqual({ result: "0-1", reason: "checkmate" });
    expect(outcome(mate, 3)).toBeNull();
    const loop = ["g1f3", "g8f6", "f3g1", "f6g8"];
    const rep = treeFrom("", [...loop, ...loop]);
    expect(outcome(rep, 8)?.reason).toBe("threefold repetition");
    expect(outcome(rep, 7)).toBeNull();
  });
});
