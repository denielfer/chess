import { describe, expect, it } from "vitest";
import { cell, placement, premoveTargets, squareAt, track, type Piece } from "./boardModel";
import { legalDests, replay, START_FEN } from "./chess";
import { pieceSvg, type PieceCode } from "./pieces";

const at = (pieces: Piece[], square: string) => pieces.find((p) => p.square === square);
const follow = (startFen: string, moves: string[]) =>
  replay(startFen, moves).fens.reduce<Piece[][]>((all, fen) => [...all, track(all[all.length - 1] ?? [], placement(fen))], []);

describe("squares", () => {
  it("reads a position", () => {
    const p = placement(START_FEN);
    expect(p.size).toBe(32);
    expect([p.get("a1"), p.get("e1"), p.get("d8"), p.get("h7"), p.get("e4")]).toEqual(["wr", "wk", "bq", "bp", undefined]);
  });
  it("finds every square again, from both sides", () => {
    for (const side of ["white", "black"] as const) {
      for (const square of ["a1", "h8", "c6", "e4"]) {
        const [x, y] = cell(square, side);
        expect(squareAt((x + 0.5) / 8, (y + 0.5) / 8, side)).toBe(square);
      }
    }
    expect(squareAt(0.01, 0.99, "white")).toBe("a1");
    expect(squareAt(0.01, 0.99, "black")).toBe("h8");
    for (const [x, y] of [[-0.01, 0.5], [1, 0.5], [0.5, 1.2]]) expect(squareAt(x, y, "white")).toBeNull();
  });
});

describe("track", () => {
  it("keeps the identity of a piece that moves, captures and is taken back", () => {
    const [start, , , taken] = follow("", ["e2e4", "d7d5", "e4d5"]);
    const pawn = at(start, "e2")!.id;
    expect(at(taken, "d5")!.id).toBe(pawn);
    expect(taken).toHaveLength(31);
    const back = track(taken, placement(START_FEN));
    expect(at(back, "e2")!.id).toBe(pawn);
    expect(back).toHaveLength(32);
  });
  it("moves king and rook when castling", () => {
    const [a, b] = follow("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", ["e1g1"]);
    expect(at(b, "g1")!.id).toBe(at(a, "e1")!.id);
    expect(at(b, "f1")!.id).toBe(at(a, "h1")!.id);
    expect(at(b, "a1")!.id).toBe(at(a, "a1")!.id);
  });
  it("turns the pawn itself into the new piece, also when capturing", () => {
    for (const move of ["a7a8q", "a7b8n"]) {
      const [a, b] = follow("1r5k/P7/8/8/8/8/8/K7 w - - 0 1", [move]);
      expect(at(b, move.slice(2, 4))!.id).toBe(at(a, "a7")!.id);
    }
  });
  it("never repeats an id, keeps the order and always matches the position", () => {
    const moves = ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5c6", "d7c6", "e1g1", "d8d4", "f3d4", "e5d4"];
    const all = follow("", moves);
    replay("", moves).fens.forEach((fen, i) => {
      const ids = all[i].map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort((x, y) => x - y)).toEqual(ids);
      expect(new Map(all[i].map((p) => [p.square, p.code]))).toEqual(placement(fen));
      expect(track(all[i], placement(fen))).toEqual(all[i]);
    });
  });
});

describe("premoveTargets", () => {
  const targets = (fen: string, from: string) => premoveTargets(placement(fen), from).sort();
  it("covers every move that can become legal", () => {
    for (const fen of [
      START_FEN, "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1",
      "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 0 1", "4k3/P6p/8/3pP3/8/8/8/4K3 w - d6 0 2",
    ]) {
      for (const [from, to] of legalDests(fen)) expect(targets(fen, from)).toEqual(expect.arrayContaining(to));
    }
  });
  it("sees through pieces and stays on the board", () => {
    expect(targets(START_FEN, "a1")).toHaveLength(14);
    expect(targets(START_FEN, "b1")).toEqual(["a3", "c3", "d2"]);
    expect(targets(START_FEN, "h7")).toEqual(["g6", "h5", "h6"]);
    expect(targets(START_FEN, "e4")).toEqual([]);
  });
  it("only castles with a rook in the corner", () => {
    expect(targets("4k3/8/8/8/8/8/8/4K2R w K - 0 1", "e1")).toEqual(["d1", "d2", "e2", "f1", "f2", "g1", "h1"]);
  });
});

it("draws all twelve pieces", () => {
  const all = [..."wb"].flatMap((c) => [..."pnbrqk"].map((k) => pieceSvg((c + k) as PieceCode)));
  expect(new Set(all).size).toBe(12);
  all.forEach((svg) => expect(svg).not.toMatch(/NaN|undefined/));
});
