import { describe, expect, it } from "vitest";
import type { Puzzle } from "../api";
import { DEFAULT_CHOICE, parseChoice, rangeProblem, toFilter } from "./filter";
import { replay } from "../shared/chess";
import { asGame, judged, otherMate, reduce, start, type Action, type PuzzleState } from "./puzzle";
import { moveLabels, sentence, signed, statusOf } from "./text";
import { themeName, themeOptions } from "./themes";

// 1... Kh8, then two rook moves by the solver, the last one mate.
const TWO_MOVES: Puzzle = {
  id: "two", fen: "6k1/8/8/8/8/8/R7/1R4K1 b - - 0 10",
  moves: ["g8h8", "a2a7", "h8g8", "b1b8"], rating: 900, themes: ["mateIn2"],
};
// After 1... Kh8 both Rb8# and Rc8# would do; only Rb8# is listed.
const TWO_MATES: Puzzle = {
  id: "mates", fen: "6k1/R7/8/8/8/8/8/1RR3K1 b - - 0 1", moves: ["g8h8", "b1b8"], rating: 500, themes: [],
};
// From the Lichess set: the answer g2g1n is a knight fork, not a queen.
const KNIGHT: Puzzle = {
  id: "0D1rh", fen: "8/8/6q1/8/8/3KNQ2/6pk/8 w - - 4 67",
  moves: ["d3e2", "g2g1n", "e2f2", "g1f3"], rating: 954, themes: ["underPromotion"],
};

const act = (s: PuzzleState, ...actions: Action[]) => actions.reduce((x, a) => reduce(x, a)!, s);
const tick = (s: PuzzleState) => act(s, { type: "tick", key: s.key, ply: s.line.length });
const move = (s: PuzzleState, uci: string) => act(s, { type: "move", uci });
/** Loaded, with the opponent's first move played. */
const ready = (p: Puzzle) => tick(start(p, 1));

describe("solving", () => {
  it("starts before the opponent's move, seen from the solver's side", () => {
    const s = start(TWO_MOVES, 1);
    expect(s).toMatchObject({ solver: "white", phase: "intro", line: [], result: null });
    expect(ready(TWO_MOVES)).toMatchObject({ phase: "solve", line: ["g8h8"], view: 1 });
  });

  it("solves with the right moves", () => {
    let s = move(ready(TWO_MOVES), "a2a7");
    expect(s).toMatchObject({ phase: "reply", result: null });
    s = tick(s);
    expect(s).toMatchObject({ phase: "solve", line: ["g8h8", "a2a7", "h8g8"] });
    s = move(s, "b1b8");
    expect(s).toMatchObject({ phase: "done", result: true, spoiled: null, view: 4 });
    expect(statusOf(s)).toEqual({ tone: "solved", title: "Solved", detail: "At the first try." });
  });

  it("refuses a wrong move, puts the board back and fails the puzzle once", () => {
    const before = ready(TWO_MOVES);
    let s = move(before, "a2a3");
    expect(s).toMatchObject({ phase: "solve", line: before.line, wrong: "a2a3", result: false, spoiled: "wrong" });
    expect(statusOf(s)).toEqual({ tone: "wrong", title: "Ra3 is not the move", detail: "Try another move.\nThe puzzle counts as failed." });
    expect(s.sync).not.toBe(before.sync);
    s = move(s, "a2a4");
    s = move(tick(move(s, "a2a7")), "b1b8");
    expect(s).toMatchObject({ phase: "done", result: false });
    expect(statusOf(s)).toEqual({ tone: "failed", title: "Found after a wrong move", detail: "The puzzle counts as failed." });
  });

  it("accepts another checkmate on the last move", () => {
    const s = move(ready(TWO_MATES), "c1c8");
    expect(s).toMatchObject({ phase: "done", result: true, line: ["g8h8", "c1c8"] });
    expect(otherMate(s)).toBe(true);
    expect(statusOf(s)).toMatchObject({ tone: "solved", detail: "The listed checkmate was Rb8#, but yours counts too." });
    expect(otherMate(move(ready(TWO_MATES), "b1b8"))).toBe(false);
  });

  it("does not accept another check that is not mate", () => {
    const s = move(tick(move(ready(TWO_MOVES), "a2a7")), "a7a8");
    expect(s.result).toBe(false);
  });

  it("needs the right promotion piece", () => {
    expect(move(ready(KNIGHT), "g2g1q")).toMatchObject({ phase: "solve", result: false });
    expect(move(ready(KNIGHT), "g2g1n")).toMatchObject({ phase: "reply", result: null });
  });

  it("ignores moves out of turn, illegal moves and late timers", () => {
    const intro = start(TWO_MOVES, 2);
    expect(move(intro, "a2a7")).toBe(intro);
    const s = ready(TWO_MOVES);
    expect(move(s, "a2b3")).toBe(s);
    expect(act(s, { type: "tick", key: 1, ply: 1 })).toBe(s);
    expect(act(intro, { type: "tick", key: 1, ply: 0 })).toBe(intro);
    expect(act(intro, { type: "tick", key: 2, ply: 1 })).toBe(intro);
  });

  it("says whose move it is and how the last one was", () => {
    const tone = (s: PuzzleState) => statusOf(s).tone;
    const s = start(TWO_MOVES, 1);
    expect(statusOf(s)).toEqual({ tone: "watch", title: "Watch Black's move", detail: "You play White." });
    expect(statusOf(tick(s))).toEqual({ tone: "turn", title: "Your turn", detail: "Find the best move for White." });
    const answered = move(tick(s), "a2a7");
    expect([answered, tick(answered)].map(tone)).toEqual(["right", "right"]);
    expect(tone(act(s, { type: "solution" }))).toBe("show");
  });

  it("marks the square of the move just judged", () => {
    const s = ready(TWO_MOVES);
    expect(judged(s)).toBeNull();
    expect(judged(move(s, "a2a3"))).toEqual({ square: "a3", right: false });
    const answered = move(s, "a2a7");
    expect(judged(answered)).toEqual({ square: "a7", right: true });
    expect(judged(tick(answered))).toBeNull(); // the opponent has answered
    const done = move(tick(answered), "b1b8");
    expect(judged(done)).toEqual({ square: "b8", right: true });
    expect(judged(act(done, { type: "view", ply: 2 }))).toBeNull();
    let shown = act(s, { type: "solution" });
    while (shown.phase === "show") shown = tick(shown);
    expect(judged(shown)).toBeNull();
  });

  it("refuses puzzles that cannot be played", () => {
    expect(() => start({ ...TWO_MOVES, moves: null }, 1)).toThrow();
    expect(() => start({ ...TWO_MOVES, moves: ["g8h8", "a2b3"] }, 1)).toThrow();
  });
});

describe("hint and solution", () => {
  const hint: Action = { type: "hint" };

  it("shows the piece, then the move, and fails the puzzle", () => {
    let s = act(ready(TWO_MATES), hint);
    expect(s).toMatchObject({ hint: 1, result: false, spoiled: "hint" });
    expect(statusOf(s)).toEqual({ tone: "hint", title: "Move the rook on b1", detail: "The puzzle counts as failed." });
    s = act(s, hint);
    expect(statusOf(s).title).toBe("The move is Rb8#");
    expect(act(s, hint)).toBe(s);
    s = move(s, "b1b8");
    expect(s).toMatchObject({ phase: "done", result: false, hint: 0 });
    expect(statusOf(s)).toMatchObject({ tone: "failed", title: "Found with a hint" });
  });

  it("forgets the hint after the move, but not the failure", () => {
    const s = move(act(ready(TWO_MOVES), hint), "a2a7");
    expect(s).toMatchObject({ hint: 0, spoiled: "hint", result: false });
  });

  it("plays the solution out from any point", () => {
    for (const from of [start(TWO_MOVES, 1), ready(TWO_MOVES), move(ready(TWO_MOVES), "a2a7")]) {
      let s = act(from, { type: "solution" });
      expect(s).toMatchObject({ phase: "show", result: false });
      expect(move(s, "a2a7")).toBe(s);
      while (s.phase === "show") s = tick(s);
      expect(s).toMatchObject({ phase: "done", line: TWO_MOVES.moves, result: false });
    }
  });

  it("does nothing once the puzzle is finished", () => {
    const s = move(ready(TWO_MATES), "b1b8");
    expect(act(s, hint, { type: "solution" })).toBe(s);
  });
});

describe("the recorded result", () => {
  it("is settled once: a retry changes nothing", () => {
    const failed = move(move(ready(TWO_MATES), "a7a1"), "b1b8");
    let s = act(failed, { type: "retry" });
    expect(s).toMatchObject({ phase: "intro", line: [], result: false, practice: true, spoiled: null, key: failed.key });
    s = move(tick(s), "b1b8");
    expect(s).toMatchObject({ phase: "done", result: false });
    expect(statusOf(s)).toEqual({ tone: "solved", title: "Solved", detail: "The first result stays." });

    const solved = act(move(ready(TWO_MATES), "b1b8"), { type: "retry" });
    expect(move(tick(solved), "a7a1").result).toBe(true);
  });
});

describe("as a game to analyse", () => {
  it("has the start and the listed moves, seen from the solver's side", () => {
    const s = move(ready(TWO_MATES), "c1c8");
    const g = asGame(s);
    expect(g).toMatchObject({ id: "", white: "White", black: "Black", playerColor: "white", result: "*", startFen: TWO_MATES.fen, review: null });
    expect(replay(g.startFen, g.moves!).sans).toEqual(["Kh8", "Rb8#"]);
    expect(asGame(ready(KNIGHT)).playerColor).toBe("black");
  });
});

describe("stepping through", () => {
  it("only works when finished and stays inside the line", () => {
    const s = ready(TWO_MATES);
    expect(act(s, { type: "view", ply: 0 })).toBe(s);
    const done = move(s, "b1b8");
    expect(act(done, { type: "view", ply: -1 }).view).toBe(0);
    expect(act(done, { type: "view", ply: 9 }).view).toBe(2);
  });
  it("numbers the moves", () => {
    const text = (fen: string, sans: string[]) => moveLabels(fen, sans).map((m) => m.number + m.san).join(" ");
    expect(text(TWO_MOVES.fen, ["Kh8", "Ra7", "Kg8", "Rb8#"])).toBe("10…Kh8 11.Ra7 Kg8 12.Rb8#");
    expect(text(KNIGHT.fen, ["Ke2", "g1=N+", "Kf2"])).toBe("67.Ke2 g1=N+ 68.Kf2");
  });
  it("ends a message of the backend with a full stop, once", () => {
    expect(["Access is denied", "Try again."].map(sentence)).toEqual(["Access is denied.", "Try again."]);
  });
  it("signs the rating change", () => {
    expect([12, -8, 0].map(signed)).toEqual(["+12", "−8", "±0"]);
  });
});

describe("themes", () => {
  it.each([
    ["mateIn2", "Mate in 2"], ["hangingPiece", "Hanging piece"], ["fork", "Fork"], ["enPassant", "En passant"],
    ["xRayAttack", "X-ray attack"], ["attackingF2F7", "Attack on f2 or f7"], ["backRankMate", "Back rank mate"],
    ["bishopEndgame", "Bishop endgame"], ["constructor", "Constructor"],
  ])("%s is %s", (tag, name) => expect(themeName(tag)).toBe(name));

  it("sorts by name and drops repeats", () => {
    expect(themeOptions(["pin", "mate", "pin"]).map((t) => t.name)).toEqual(["Checkmate", "Pin"]);
  });
});

describe("filter", () => {
  it("survives bad stored data", () => {
    for (const bad of [null, "", "{", "null", "3", "[]", '{"difficulty":"x","min":"a","theme":4}', '{"min":2000,"max":1000}']) {
      expect(parseChoice(bad)).toEqual(DEFAULT_CHOICE);
    }
    const good = { difficulty: "custom" as const, min: 800, max: 1000, theme: "fork" };
    expect(parseChoice(JSON.stringify(good))).toEqual(good);
  });
  it("checks custom ranges", () => {
    expect(rangeProblem(1000, 1000)).toBeNull();
    expect(rangeProblem(1200, 1000)).toContain("lowest");
    expect(rangeProblem(NaN, 1000)).not.toBeNull();
    expect(rangeProblem(0, 1000)).not.toBeNull();
  });
  it("turns the difficulty into ratings", () => {
    const f = (difficulty: "mine" | "easier" | "harder" | "custom", rating: number) =>
      toFilter({ difficulty, min: 700, max: 800, theme: "pin" }, rating);
    expect(f("mine", 1500)).toEqual({ minRating: 0, maxRating: 0, theme: "pin", widen: true });
    expect(f("easier", 1500)).toMatchObject({ minRating: 1000, maxRating: 1350, widen: true });
    expect(f("harder", 1500)).toMatchObject({ minRating: 1650, maxRating: 2000 });
    expect(f("custom", 1500)).toMatchObject({ minRating: 700, maxRating: 800, widen: false });
    for (const r of [100, 400, 2900, 3500]) {
      for (const d of ["easier", "harder"] as const) {
        const { minRating, maxRating } = f(d, r);
        expect(maxRating - minRating).toBeGreaterThanOrEqual(200);
        expect(minRating).toBeGreaterThanOrEqual(400);
        expect(maxRating).toBeLessThanOrEqual(3000);
      }
    }
  });
});
