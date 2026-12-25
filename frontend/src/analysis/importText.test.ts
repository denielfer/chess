import { describe, expect, it } from "vitest";
import { readImport, readPgn } from "./importText";

describe("import", () => {
  it("reads a PGN", () => {
    const g = readImport('\uFEFF[Event "x"]\n[White "Ann"]\n[Black "Bo"]\n[Result "1-0"]\n\n1. e4 {best} e5 (1... c5 2. Nf3) 2. Nf3 1-0');
    expect(g).toMatchObject({ white: "Ann", black: "Bo", result: "1-0", startFen: "", moves: ["e2e4", "e7e5", "g1f3"] });
  });
  it("reads moves without headers", () => {
    expect(readImport("1. d4 d5").moves).toEqual(["d2d4", "d7d5"]);
  });
  it("reads a FEN, also a short one", () => {
    expect(readImport(" 4k3/8/8/8/8/8/4P3/4K3 b - - 0 1 ").startFen).toBe("4k3/8/8/8/8/8/4P3/4K3 b - - 0 1");
    expect(readImport("4k3/8/8/8/8/8/4P3/4K3").startFen).toContain(" w ");
  });
  it("explains what is wrong", () => {
    expect(() => readImport("  ")).toThrow(/Paste a PGN/);
    expect(() => readImport("1. e4 e5 2. Qh8")).toThrow(/Qh8 is not possible/);
    expect(() => readImport("hello there")).toThrow(/does not look like|No moves/);
    expect(() => readImport("8/8/8/8/8/8/8/8 w - - 0 1")).toThrow(/cannot be used/);
    expect(() => readImport("4k3/4R3/8/8/8/8/8/4K3 w - - 0 1")).toThrow(/in check/);
    expect(() => readPgn('[Event "a"]\n\n1. e4 *\n\n[Event "b"]\n\n1. d4 *')).toThrow(/one game at a time/);
  });
});
