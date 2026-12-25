import { describe, expect, it } from "vitest";
import type { GameSummary } from "../api";
import { dateText, filterGames, fullMoves, importedGame, kindOf, resultText, totals } from "./list";

const g = (over: Partial<GameSummary>): GameSummary => ({
  id: "1", white: "José", black: "Club player", playerColor: "white", result: "1-0", reason: "checkmate",
  playedAt: "2026-12-24T10:00:00Z", moveCount: 41, reviewed: false, ...over,
});
const games = [
  g({ id: "a" }),
  g({ id: "b", playerColor: "black", white: "Beginner", black: "José", reason: "time" }),
  g({ id: "c", result: "1/2-1/2", reason: "stalemate" }),
  g({ id: "d", result: "*", reason: "" }),
  g({ id: "e", playerColor: "", white: "Kasparov", black: "Topalov", reason: "" }),
];
const ids = (l: GameSummary[]) => l.map((x) => x.id).join("");

describe("game list", () => {
  it("reads results from the player's side", () => {
    expect(games.map(kindOf)).toEqual(["won", "lost", "draw", "unfinished", "imported"]);
    expect(games.map(resultText)).toEqual(["Won", "Lost", "Draw", "Unfinished", "White won"]);
  });
  it("filters by text and result", () => {
    expect(filterGames(games, "", "all")).toBe(games);
    expect(ids(filterGames(games, "jose", "all"))).toBe("abcd");
    expect(ids(filterGames(games, "JOSÉ  time", "all"))).toBe("b");
    expect(ids(filterGames(games, "jose", "draw"))).toBe("c");
    expect(ids(filterGames(games, "", "imported"))).toBe("e");
    expect(filterGames(games, "nobody", "all")).toEqual([]);
  });
  it("adds up", () => {
    expect(totals(games)).toEqual({ won: 1, lost: 1, draw: 1, unfinished: 1, imported: 1 });
    expect([0, 1, 41, 42].map(fullMoves)).toEqual([0, 1, 21, 21]);
  });
  it("shows no date rather than a wrong one", () => {
    const f = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
    expect(dateText("2026-12-24T10:00:00Z", f)).toBe("24 Dec 2026");
    expect(dateText("", f)).toBe("");
    expect(dateText("0001-01-01T00:00:00Z", f)).toBe("");
  });
  it("prepares an imported game", () => {
    const now = new Date("2026-12-24T10:00:00Z");
    const p = { white: "A", black: "B", result: "?", startFen: "", moves: ["e2e4"], date: "1999-01-20" };
    expect(importedGame(p, " 1. e4 ", now)).toMatchObject({
      id: "", playerColor: "", presetId: "", result: "*", playedAt: "1999-01-20T12:00:00.000Z", pgn: "1. e4",
    });
    expect(importedGame({ ...p, date: "1999-??-??" }, "", now).playedAt).toBe(now.toISOString());
    expect(importedGame({ ...p, date: "1999-13-45" }, "", now).playedAt).toBe(now.toISOString());
  });
});
