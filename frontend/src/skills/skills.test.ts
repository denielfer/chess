import { describe, expect, it } from "vitest";
import type { Assessment, Game, SkillRating } from "../api";
import { ownTask, reportOf, taskIds } from "../study/middlegame";
import { ABOUT, changeOf, costliest, costText, discussionText, factOf, gameText, ratingText } from "./aspects";
import { scaleOf } from "./RangeBar";

const r = (over: Partial<SkillRating>): SkillRating => ({
  aspect: "endgame", state: "rated", elo: 1400, low: 1300, high: 1500, moves: 100, games: 10, cost: 0, chances: 0, kept: 0, examples: [], ...over,
});
const a = (over: Partial<Assessment>): Assessment => ({
  id: "1", madeAt: "2027-01-01T10:00:00Z", gameIds: ["g"], won: 1, drawn: 0, lost: 2, aspects: [r({ aspect: "overall" })], weakest: [], ...over,
});
const game = {
  id: "g", white: "Ana", black: "Club 1400", playerColor: "white", result: "0-1", startFen: "", moves: ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"],
} as Game;

describe("texts", () => {
  it("names every aspect of the backend", () => {
    for (const aspect of ["overall", "opening", "hanging", "punishing", "positional", "pawns", "king", "converting", "holding", "endgame"]) {
      expect(ABOUT[aspect].what).not.toBe("");
    }
  });
  it("counts in the right number", () => {
    expect(factOf(r({ aspect: "converting", chances: 1, kept: 0 }))).toBe("0 of 1 winning game won.");
    expect(factOf(r({ aspect: "hanging", chances: 3, games: 2 }))).toBe("3 times in 2 games.");
    expect(factOf(r({ aspect: "converting" }))).toBe("");
  });
  it("says what an aspect costs", () => {
    expect(costText(r({ cost: 3.24 }))).toMatch(/cost you 3\.2 points .* more/);
    expect(costText(r({ cost: -2 }))).toMatch(/cost you 2\.0 points .* less/);
    expect(costText(r({ cost: 0.2 }))).toMatch(/usual/);
  });
  it("shows no number without a rating", () => {
    expect(ratingText(r({ state: "few", elo: 0 }))).toBe("Few data");
    expect(ratingText(r({ state: "unrated", elo: 0 }))).toBe("Not rated");
  });
  it("describes a game from the player's side", () => {
    expect(gameText(game, 7)).toBe("Against Club 1400, lost in 4 moves");
  });
});

describe("changes", () => {
  it("does not call noise a change", () => {
    expect(changeOf(r({ elo: 1450, low: 1350, high: 1550 }), r({ elo: 1400 }))).toBe(0);
    expect(changeOf(r({ elo: 1550, low: 1450, high: 1650 }), r({ elo: 1400 }))).toBe(150);
    expect(changeOf(r({}), r({ state: "few" }))).toBeNull();
    expect(changeOf(r({}), undefined)).toBeNull();
  });
  it("hints at what costs most in all the games together", () => {
    const list = a({ aspects: [r({ aspect: "overall", cost: 9 }), r({ aspect: "king", cost: 4, games: 2 }), r({ aspect: "pawns", cost: 2, games: 10 })] });
    expect(costliest(list)?.aspect).toBe("pawns");
    expect(costliest(a({}))).toBeUndefined();
  });
});

describe("the scale of the bars", () => {
  it("holds every range", () => {
    const s = scaleOf([r({ low: 790, high: 1210 }), r({ low: 1500, high: 1890 }), r({ state: "few", low: 0, high: 0 })]);
    expect(s.from).toBeLessThanOrEqual(790);
    expect(s.to).toBeGreaterThanOrEqual(1890);
    expect(s.ticks.every((t) => t > s.from && t < s.to)).toBe(true);
  });
  it("is never empty", () => {
    const s = scaleOf([r({ low: 1400, high: 1400 })]);
    expect(s.to - s.from).toBeGreaterThan(0);
    expect(scaleOf([]).to).toBeGreaterThan(scaleOf([]).from);
  });
});

describe("the text for a discussion", () => {
  const text = discussionText(a({
    aspects: [r({ aspect: "overall" }), r({ aspect: "hanging", examples: [{ gameId: "g", ply: 4, move: "d1h5", best: "g1f3", before: 55, after: 40 }, { gameId: "gone", ply: 1, move: "e7e5", best: "", before: 50, after: 30 }] })],
    weakest: ["hanging"],
  }), new Map([["g", game]]));
  it("has ratings, weak spots and positions", () => {
    expect(text).toContain("Hanging pieces: 1400 (1300 to 1500)");
    expect(text).toContain("below the rest of my play: Hanging pieces");
    expect(text).toContain("white (me) played Qh5, the engine prefers Nf3. Winning chance 55% to 40%.");
  });
  it("leaves out games that are gone", () => expect(text.match(/^- Hanging pieces: [^1]/gm)).toHaveLength(1));
});

describe("a position of one's own game", () => {
  const task = ownTask(game, 4, "Hanging pieces", "Look first.");
  it("starts before the move, on the player's side", () => {
    expect(task).toMatchObject({ mode: "own", side: "white", id: "own/g/4" });
    expect(task.fen).toContain(" w ");
    expect(task.about).toContain("Move 3 of your game against Club 1400");
  });
  it("is not in the lists of Study", () => expect(taskIds("own")).toEqual([]));
  it("passes when the position did not get worse", () => {
    const moves = Array.from({ length: 30 }, () => "e2e4");
    const review = {
      positions: Array.from({ length: 31 }, () => ({ score: { cp: 0, mate: 0 }, best: "e2e4", pv: [], depth: 1 })),
      moves: moves.map((move, ply) => ({ ply, move, class: "best", winLoss: 0, accuracy: 100 })),
    } as never;
    expect(reportOf(task, task.fen, moves, null, review)).toMatchObject({ passed: true, title: "Better this time" });
  });
});
