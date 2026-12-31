import { describe, expect, it } from "vitest";
import { fenAfter, fromPgn, isLegal, isPromotion, legalDests, lineToSan, normaliseCastle, pgnDate, replay, START_FEN, toPgn } from "./chess";
import { scoreText, whiteWin } from "./score";

const CASTLE = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";

describe("chess helpers", () => {
  it("replays and detects checkmate", () => {
    const r = replay("", ["f2f3", "e7e5", "g2g4", "d8h4"]);
    expect(r.sans).toEqual(["f3", "e5", "g4", "Qh4#"]);
    expect(r.fens).toHaveLength(5);
    expect(r.over).toEqual({ result: "0-1", reason: "checkmate" });
  });
  it("detects threefold repetition", () => {
    const loop = ["g1f3", "g8f6", "f3g1", "f6g8"];
    expect(replay("", [...loop, ...loop]).over?.reason).toBe("threefold repetition");
  });
  it("detects stalemate", () => {
    expect(replay("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1", ["f1f7"]).over?.reason).toBe("stalemate");
  });
  it("accepts castling onto the rook", () => {
    expect(legalDests(CASTLE).get("e1")).toEqual(expect.arrayContaining(["g1", "h1", "c1", "a1"]));
    expect(normaliseCastle(CASTLE, "e1", "h1")).toBe("e1g1");
    expect(normaliseCastle(CASTLE, "e1", "a1")).toBe("e1c1");
    expect(normaliseCastle(CASTLE, "e1", "f1")).toBe("e1f1");
  });
  it("knows promotions and legality", () => {
    expect(isPromotion("8/P6k/8/8/8/8/8/K7 w - - 0 1", "a7", "a8")).toBe(true);
    expect(isLegal(START_FEN, "e2e4")).toBe(true);
    expect(isLegal(START_FEN, "e2e5")).toBe(false);
  });
  it("foresees the very position that a move leads to", () => {
    // A conditional premove is played when the two are the same text.
    for (const fen of [
      START_FEN, CASTLE, "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 3 7",
      "4k3/8/8/8/2pP4/8/8/4K3 b - d3 0 1", "4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1", "1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1",
    ]) {
      for (const [from, all] of legalDests(fen)) {
        for (const to of all) {
          const uci = normaliseCastle(fen, from, to) + (isPromotion(fen, from, to) ? "q" : "");
          expect(fenAfter(fen, from, to)).toBe(replay(fen, [uci]).fens[1]);
        }
      }
    }
  });
  it("round-trips PGN, also from a custom position", () => {
    for (const [startFen, moves] of [["", ["e2e4", "e7e5", "g1f3"]], ["8/P6k/8/8/8/8/8/K7 w - - 0 1", ["a7a8n"]]] as const) {
      const back = fromPgn(toPgn({ white: "Me", black: "Bot", result: "*", startFen, moves: [...moves] }));
      expect(back.moves).toEqual(moves);
      expect(back.startFen).toBe(startFen);
      expect(back.white).toBe("Me");
    }
  });
  it("dates games by the local day", () => {
    const late = new Date(2026, 11, 24, 23, 30);
    expect(pgnDate(late.toISOString())).toBe("2026.12.24");
    expect(pgnDate("1858-10-21")).toBe("1858.10.21");
  });
  it("writes a line in SAN up to the first illegal move", () => {
    expect(lineToSan(START_FEN, ["e2e4", "e7e5", "e4e5"])).toEqual(["e4", "e5"]);
  });
});

describe("scores", () => {
  it("formats", () => {
    expect(scoreText({ cp: 34, mate: 0 })).toBe("+0.34");
    expect(scoreText({ cp: 0, mate: -3 })).toBe("\u2212M3");
    expect(scoreText({ cp: 0, mate: 0 })).toBe("0.00");
  });
  it("maps to winning chances", () => {
    expect(whiteWin({ cp: 0, mate: 0 })).toBe(50);
    expect(whiteWin({ cp: 0, mate: 2 })).toBe(100);
    expect(whiteWin({ cp: -32000, mate: 0 })).toBe(0);
  });
});
