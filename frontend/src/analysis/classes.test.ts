import { describe, expect, it } from "vitest";
import { classIcon, classSvg } from "./classIcons";
import { CLASSES, classOf, isBad, outdated, stands } from "./classes";

describe("move classes", () => {
  it("has one entry for each kind the review can give", () => {
    expect(CLASSES.map((c) => c.id).sort()).toEqual(
      ["best", "blunder", "book", "brilliant", "excellent", "forced", "good", "great", "inaccuracy", "miss", "mistake"].sort());
  });
  it("draws a different icon for each kind", () => {
    const all = CLASSES.map((c) => classSvg(c.id));
    expect(new Set(all).size).toBe(CLASSES.length);
    all.forEach((svg) => expect(svg).toMatch(/^<svg (?!.*(NaN|undefined)).*<\/svg>$/));
    expect(classSvg("nonsense")).toBe("");
    expect(classIcon("best")).toBe(classIcon("best"));
  });
  it("uses the usual annotation marks", () => {
    expect(["brilliant", "great", "inaccuracy", "mistake", "blunder"].map((c) => classOf(c)!.mark)).toEqual(["!!", "!", "?!", "?", "??"]);
  });
  it("recognises a review from before these kinds existed", () => {
    const of = (...all: string[]) => outdated(all.map((c) => ({ class: c })));
    expect([of("best", "good", "blunder"), of("book", "best"), of("best", "excellent")]).toEqual([true, false, false]);
  });
  it("knows what to point out, and copes with unknown names", () => {
    expect([isBad("miss"), isBad("great"), stands("great"), stands("good"), stands(undefined)]).toEqual([true, false, true, false, false]);
    expect(classOf("nonsense")).toBeUndefined();
  });
});
