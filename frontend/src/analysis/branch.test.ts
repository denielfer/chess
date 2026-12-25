import { describe, expect, it } from "vitest";
import { addLine, departure, gameLine, mainLine, promote, ROOT, treeFrom, undoMove } from "./tree";

const GAME = ["e2e4", "e7e5", "g1f3", "b8c6"];
const loaded = GAME.length;

describe("leaving a game and coming back", () => {
  it("knows where a branch left the game, however deep it goes", () => {
    const a = addLine(treeFrom("", GAME), 2, ["f1c4", "g8f6"]);
    const b = addLine(a.tree, 5, ["f8c5"]); // a variation inside the branch
    expect(departure(b.tree, a.id, loaded)).toEqual({ first: 5, from: 2 });
    expect(departure(b.tree, b.id, loaded)).toEqual({ first: 5, from: 2 });
    expect(departure(b.tree, 3, loaded)).toBeNull();
    expect(gameLine(b.tree, loaded)).toEqual([0, 1, 2, 3, 4]);
  });
  it("treats moves after the end as a branch, not as the game", () => {
    const { tree, id } = addLine(treeFrom("", GAME), 4, ["f1b5", "a7a6"]);
    expect(departure(tree, id, loaded)).toEqual({ first: 5, from: 4 });
    expect(mainLine(tree)).toHaveLength(7);
    expect(gameLine(tree, loaded)).toEqual([0, 1, 2, 3, 4]);
  });
  it("uses the main line when no game is loaded", () => {
    const free = addLine(treeFrom("", []), ROOT, ["e2e4", "e7e5"]);
    expect(departure(free.tree, free.id, 0)).toBeNull();
    const v = addLine(free.tree, 1, ["c7c5", "g1f3"]);
    expect(departure(v.tree, v.id, 0)).toEqual({ first: 3, from: 1 });
    expect(gameLine(v.tree, 0)).toEqual([0, 1, 2]);
  });
  it("reaches the main line from a variation inside a variation", () => {
    const base = addLine(treeFrom("", []), ROOT, GAME);
    const v = addLine(base.tree, 2, ["f1c4", "g8f6"]);
    const inner = addLine(v.tree, 5, ["f8c5"]);
    expect(departure(inner.tree, inner.id, 0)).toEqual({ first: 5, from: 2 });
  });
  it("follows the new main line after a promotion", () => {
    const { tree, id } = addLine(treeFrom("", GAME), 2, ["f1c4"]);
    expect(gameLine(promote(tree, id), loaded)).toEqual([0, 1, 2, 5]);
  });
});

describe("undoMove", () => {
  it("drops the last move of a branch and never touches the game", () => {
    const { tree, id } = addLine(treeFrom("", GAME), 2, ["f1c4", "g8f6"]);
    const once = undoMove(tree, id, loaded);
    expect(once.id).toBe(5);
    expect(once.tree.nodes[6]).toBeUndefined();
    const twice = undoMove(once.tree, once.id, loaded);
    expect(twice.id).toBe(2);
    expect(twice.tree.nodes[2].children).toEqual([3]);
    expect(undoMove(twice.tree, twice.id, loaded)).toEqual(twice);
  });
  it("only steps back when other moves follow", () => {
    const { tree } = addLine(treeFrom("", GAME), 2, ["f1c4", "g8f6"]);
    expect(undoMove(tree, 5, loaded)).toEqual({ tree, id: 2 });
  });
});
