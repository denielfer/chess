import { describe, expect, it } from "vitest";
import { legalDests, normaliseCastle, replay, toPgn } from "../shared/chess";
import { readFen, readPgn } from "./importText";

const HEAD = '[Event "Rated Blitz game"]\n[Site "https://lichess.org/AbCdEfGh"]\n[White "ann"]\n[Black "bo"]\n[Result "1-0"]\n\n';

describe("pasted games", () => {
  it.each([
    ["two comments after one move", "1. e4 { [%eval 0.17] } 1... c5 2. Bc4?! { (0.19 \u2192 -0.41) Inaccuracy. Nf3 was best. } { [%eval -0.41] } (2. Nf3 d6) 2... e6 { [%eval -0.35] } { Black resigns. } 1-0", ["e2e4", "c7c5", "f1c4", "e7e6"]],
    ["a comment after a variation", "1. e4 e5 (1... c5 2. Nf3) { The open game. } 2. Nf3 1-0", ["e2e4", "e7e5", "g1f3"]],
    ["a comment before a move", "1. { Best by test. } e4 e5 1-0", ["e2e4", "e7e5"]],
  ])("reads %s", (_, text, moves) => expect(readPgn(HEAD + text).moves).toEqual(moves));
  it("refuses a start position whose king could be taken, as it does for a pasted FEN", () => {
    expect(() => readPgn('[SetUp "1"]\n[FEN "4k3/4R3/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. Kd2 *')).toThrow(/in check/);
  });
  it("gives one of the four results", () => {
    expect(readPgn('[White "a"]\n[Result "?"]\n\n1. e4 e5').result).toBe("*");
  });
  it("writes a name with quotation marks so that it can be read again", () => {
    expect(readPgn(toPgn({ white: 'Dan "The Rook" F', black: "Bo", result: "*", startFen: "", moves: ["e2e4"] })).moves).toEqual(["e2e4"]);
  });
});

describe("pasted positions", () => {
  it.each([
    "4k3/8/8/8/8/8/8/3K3R w K - 0 1", "4k3/8/8/8/8/8/4P3/4K3 w KQkq - 0 1", "k6r/8/8/8/8/8/8/K6R w KQkq - 0 1",
    "r5k1/ppp2ppp/2n5/3p4/3P4/2N5/PPP2PPP/R5K1 w KQkq - 0 15",
  ])("offer only moves that can be played: %s", (fen) => {
    const start = readFen(fen);
    for (const [from, all] of legalDests(start)) for (const to of all) expect(() => replay(start, [normaliseCastle(start, from, to)])).not.toThrow();
  });
  it("keep their pieces when the en passant square is wrong", () => {
    expect(readFen("4k3/8/8/8/3pp3/4N3/8/4K3 b - e3 0 1").split(" ")[0]).toBe("4k3/8/8/8/3pp3/4N3/8/4K3");
  });
  it.each(["4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1", "4k3/QQQQQQQ1/8/8/8/8/PPPPPPPP/4K3 b - - 0 1"])("are refused when Stockfish refuses them: %s", (fen) => {
    expect(() => readFen(fen)).toThrow(/cannot be used/);
  });
});
