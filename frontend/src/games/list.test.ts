import { describe, expect, it } from "vitest";
import type { GameSummary } from "../api";
import {
  accuraciesOf, dateText, filterGames, fullMoves, importedGame, kindOf, nextSort, opponentsOf, resultText, sortGames, totals,
  type Filter, type SortKey,
} from "./list";

const g = (over: Partial<GameSummary>): GameSummary => ({
  id: "1", white: "José", black: "Club player", playerColor: "white", result: "1-0", reason: "checkmate",
  playedAt: "2026-12-24T10:00:00Z", presetId: "", moveCount: 41, customStart: false, reviewed: false, whiteAccuracy: 0, blackAccuracy: 0, ...over,
});
const games = [
  g({ id: "a" }),
  g({ id: "b", playerColor: "black", white: "Beginner", black: "José", reason: "time" }),
  g({ id: "c", result: "1/2-1/2", reason: "stalemate" }),
  g({ id: "d", result: "*", reason: "" }),
  g({ id: "e", playerColor: "", white: "Kasparov", black: "Topalov", reason: "" }),
];
const ids = (l: GameSummary[]) => l.map((x) => x.id).join("");
const only = (f: Partial<Filter>) => filterGames(games, { text: "", opponent: "", result: "all", ...f });

describe("game list", () => {
  it("reads results from the player's side", () => {
    expect(games.map(kindOf)).toEqual(["won", "lost", "draw", "unfinished", "imported"]);
    expect(games.map(resultText)).toEqual(["Won", "Lost", "Draw", "Unfinished", "White won"]);
  });
  it("filters by text and result", () => {
    expect(only({})).toBe(games);
    expect(ids(only({ text: "jose" }))).toBe("abcd");
    expect(ids(only({ text: "JOSÉ  time" }))).toBe("b");
    expect(ids(only({ text: "jose", result: "draw" }))).toBe("c");
    expect(ids(only({ result: "imported" }))).toBe("e");
    expect(only({ text: "nobody" })).toEqual([]);
  });
  it("filters by opponent, which gives the record against one", () => {
    expect(ids(only({ opponent: "Club player" }))).toBe("acd");
    expect(ids(only({ opponent: "Beginner", result: "lost" }))).toBe("b");
    expect(only({ opponent: "Topalov" })).toEqual([]); // an imported game has no opponent
    expect(totals(only({ opponent: "Club player" }))).toMatchObject({ won: 1, draw: 1, lost: 0 });
  });
  it("lists every opponent once, numbers in their order", () => {
    const against = (black: string) => g({ black });
    expect(opponentsOf([...games, against("Club 1700"), against("Club 900"), against("Club 1700")]))
      .toEqual(["Beginner", "Club 900", "Club 1700", "Club player"]);
    expect(opponentsOf([])).toEqual([]);
  });
  it("shows the player's accuracy, and both of an imported game", () => {
    const reviewed = { reviewed: true, whiteAccuracy: 91, blackAccuracy: 76 };
    expect(accuraciesOf(g(reviewed))).toEqual([91]);
    expect(accuraciesOf(g({ ...reviewed, playerColor: "black" }))).toEqual([76]);
    expect(accuraciesOf(g({ ...reviewed, playerColor: "" }))).toEqual([91, 76]);
    expect(accuraciesOf(g({}))).toEqual([]);
    expect(accuraciesOf(g({ reviewed: true }))).toEqual([0]);
  });
  it("has no accuracy for a side that has not moved", () => {
    const oneMove = { reviewed: true, moveCount: 1, whiteAccuracy: 91, blackAccuracy: -1 };
    expect(accuraciesOf(g({ ...oneMove, playerColor: "" }))).toEqual([91, null]);
    expect(accuraciesOf(g({ ...oneMove, playerColor: "black" }))).toEqual([null]);
    const list = [g({ ...oneMove, id: "a", playerColor: "black" }), g({ id: "b", reviewed: true, whiteAccuracy: 3 })];
    for (const down of [true, false]) expect(ids(sortGames(list, { key: "accuracy", down }))).toBe("ba");
    // Of an imported game that Black began, there is only Black's.
    const blackOnly = g({ id: "c", playerColor: "", reviewed: true, moveCount: 1, whiteAccuracy: -1, blackAccuracy: 50 });
    expect(ids(sortGames([g({ id: "d" }), ...list, blackOnly], { key: "accuracy", down: true }))).toBe("cbda");
  });
  it("sorts, with equal games newest first and those without a review last", () => {
    const list = [
      g({ id: "a", moveCount: 30, reviewed: true, whiteAccuracy: 80 }),
      g({ id: "b", moveCount: 50 }),
      g({ id: "c", moveCount: 30, reviewed: true, whiteAccuracy: 95 }),
      g({ id: "d", moveCount: 10, reviewed: true, playerColor: "black", whiteAccuracy: 99, blackAccuracy: 60 }),
    ];
    const by = (key: SortKey, down: boolean) => ids(sortGames(list, { key, down }));
    expect([by("date", true), by("date", false)]).toEqual(["abcd", "dcba"]);
    expect([by("moves", true), by("moves", false)]).toEqual(["bacd", "dacb"]);
    expect([by("accuracy", true), by("accuracy", false)]).toEqual(["cadb", "dacb"]);
    expect(ids(list)).toBe("abcd"); // left as it was
  });
  it("turns a column round, and starts another one from the top", () => {
    const first = nextSort({ key: "date", down: true }, "moves");
    expect(first).toEqual({ key: "moves", down: true });
    expect(nextSort(first, "moves")).toEqual({ key: "moves", down: false });
    expect(nextSort({ key: "moves", down: false }, "date")).toEqual({ key: "date", down: true });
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
