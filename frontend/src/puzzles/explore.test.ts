import { describe, expect, it } from "vitest";
import type { Puzzle } from "../api";
import { replay } from "../shared/chess";
import { askWhy, backTo, exploreStatus, playFrom, question, reduceExplore, type Explore, type ExploreAction } from "./explore";
import { mayExplore, reduce, start, triedIn, tryToExplain, type Action, type PuzzleState } from "./puzzle";
import { explain, standing, standOf, storyOfEnd } from "./why";

// White's queen can take a pawn that a rook defends.
const TAKES = "3r2k1/5ppp/8/3p4/8/8/5PPP/3Q2K1 w - - 0 20";
// White to move; a rook on the back rank would mate.
const BACK_RANK = "3r2k1/5ppp/8/8/8/8/R4PPP/6K1 w - - 0 30";

describe("why not", () => {
  it("names the piece that is lost and stops where it is lost", () => {
    const s = explain(TAKES, "d1d5", { cp: -900, mate: 0 }, ["d8d5", "g2g3", "g7g6", "g1g2"], "white", "a1a1");
    expect(s).toMatchObject({ moves: ["d8d5"], fine: false, standing: "Black is winning (−9.00)" });
    expect(s.text).toBe("After 20…Rxd5 you lose a queen, and you only get a pawn for it.");
  });

  it("does not take an exchange that goes on for a loss", () => {
    // Without the two quiet moves after it, nobody knows whether the queen comes back.
    const s = explain(TAKES, "d1d5", { cp: 0, mate: 0 }, ["d8d5"], "white", "a1a1");
    expect(s.text).toBe("After 20…Rxd5 the game is about even.");
  });

  it("shows a checkmate to its end", () => {
    const s = explain(BACK_RANK, "a2a7", { cp: 0, mate: -1 }, ["d8d1"], "white", "a1a1");
    expect(s).toMatchObject({ moves: ["d8d1"], text: "Black answers 30…Rd1#: checkmate.", fine: false });
  });

  it("says that a move is no mistake when it is none", () => {
    const pv = ["g7g6", "g2g3", "g8g7", "g1g2", "h7h6", "h2h3", "h6h5"];
    const won = explain(BACK_RANK, "h2h3", { cp: 600, mate: 0 }, pv, "white", "a1a1");
    expect(won).toMatchObject({ fine: true, moves: ["g7g6"] });
    expect(won.text).toContain("still winning");
    expect(explain(BACK_RANK, "h2h3", { cp: 0, mate: 4 }, pv, "white", "a1a1").text).toContain("checkmate too, in 4 moves");
  });

  it("shows more once the puzzle is over", () => {
    const pv = ["g7g6", "g2g3", "g8g7", "g1g2", "h7h6", "h3h4", "h6h5"];
    expect(explain(BACK_RANK, "h2h3", { cp: 0, mate: 0 }, pv, "white", null).moves).toEqual(pv.slice(0, 6));
  });

  it("never shows the move the puzzle wants while it is being solved", () => {
    const pv = ["d8d5", "g2g3", "g7g6", "g1g2"];
    const quiet = ["g7g6", "g2g3", "d5d4", "d1d4", "d8d4", "g1g2", "g8g7"];
    const score = { cp: -900, mate: 0 };
    expect(explain(TAKES, "h2h3", score, quiet, "white", "g2g3").moves).toEqual(["g7g6"]);
    expect(explain(TAKES, "h2h3", score, quiet, "white", null).moves).toEqual(quiet.slice(0, 5));
    expect(explain(TAKES, "d1d5", score, pv, "white", "g2g3").moves).toEqual(["d8d5"]);
  });

  it("does not say that nothing is lost when something is, or was before", () => {
    const calm = ["g7g6", "g2g3", "g8g7", "g1g2"];
    const text = (fen: string, pv: string[]) => explain(fen, "h2h3", { cp: -500, mate: 0 }, pv, "white", null).text;
    expect(text(BACK_RANK, calm)).toContain("Nothing is lost at once");
    // The engine's line ends right after the capture: too early to say that the rook is lost.
    expect(text(BACK_RANK, ["d8d2", "g2g3", "d2a2"])).not.toContain("Nothing is lost");
    expect(text(BACK_RANK.replace("R4PPP", "5PPP"), calm)).toContain("already had more material");
  });

  it("speaks of the lost piece when the checkmate is far away", () => {
    const s = explain(TAKES, "d1d5", { cp: 0, mate: -9 }, ["d8d5", "g2g3", "g7g6", "g1g2"], "white", null);
    expect(s).toMatchObject({ moves: ["d8d5"], text: "After 20…Rxd5 you lose a queen, and you only get a pawn for it. Black can then force checkmate." });
  });

  it("numbers the answer to a move by Black", () => {
    const fen = BACK_RANK.replace(" w ", " b ");
    expect(explain(fen, "h7h6", { cp: 0, mate: 0 }, ["h2h3"], "black", "a1a1").text).toBe("After 31.h3 the game is about even.");
  });

  it("needs no engine when the move ends the game", () => {
    const stalemate = storyOfEnd("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1", "f1f7");
    expect(stalemate).toMatchObject({ moves: [], fine: false, text: "Qf7 ends the game at once: a draw by stalemate." });
    expect(storyOfEnd(BACK_RANK, "h2h3")).toBeNull();
  });

  it("sees the score from the solver's side", () => {
    const score = { cp: 500, mate: 0 };
    expect([standOf(score, "white"), standOf(score, "black")]).toEqual(["winning", "losing"]);
    expect(standing(score, "black")).toBe("White is winning (+5.00)");
    expect(standing({ cp: 10, mate: 0 }, "black")).toBe("About even (+0.10)");
  });
});

const act = (s: Explore, ...actions: ExploreAction[]) => actions.reduce((x, a) => reduceExplore(x, a)!, s);
const score = { cp: 20, mate: 0 };
const reply = (s: Explore, uci: string) => act(s, { type: "reply", line: s.line, uci, score });
const move = (s: Explore, uci: string) => act(s, { type: "move", uci });
const game = (s: Explore) => replay(s.start, s.line);

describe("the answer on the board", () => {
  const story = { moves: ["d8d5", "g2g3"], text: "", standing: "", fine: false };

  it("plays itself until the user looks around", () => {
    let s = askWhy(1, "white", TAKES, "d1d5");
    expect(question(s, game(s))).toEqual(["d1d5"]);
    s = act(s, { type: "story", line: s.line, story });
    expect(s).toMatchObject({ line: ["d1d5", "d8d5", "g2g3"], view: 1 });
    expect(question(s, game(s))).toBeNull();
    s = act(s, { type: "follow", line: s.line, view: 1 });
    expect(s.view).toBe(2);
    s = act(s, { type: "view", ply: 0 });
    expect(act(s, { type: "follow", line: s.line, view: 0 })).toBe(s);
  });

  it("drops an answer that comes too late", () => {
    const s = askWhy(1, "white", TAKES, "d1d5");
    expect(act(s, { type: "story", line: ["d1d5"], story })).toBe(s);
  });
});

describe("playing on", () => {
  const begin = () => playFrom(1, "white", replay(TAKES, []), 0);

  it("takes turns with the engine", () => {
    let s = begin();
    expect(question(s, game(s))).toBeNull();
    s = move(s, "g2g3");
    expect(question(s, game(s))).toEqual(["g2g3"]);
    expect(move(s, "g1g2")).toBe(s);
    s = reply(s, "g7g6");
    expect(s).toMatchObject({ line: ["g2g3", "g7g6"], view: 2, scores: [null, score] });
    expect(question(s, game(s))).toBeNull();
  });

  it("ignores illegal moves and replies to a position that is gone", () => {
    const s = begin();
    expect(move(s, "g2g5")).toBe(s);
    const moved = move(s, "g2g3");
    const back = act(moved, { type: "back" });
    expect(back).toMatchObject({ line: [], view: 0 });
    expect(act(back, { type: "reply", line: moved.line, uci: "g7g6", score })).toBe(back);
  });

  it("takes back the move and its answer", () => {
    const s = reply(move(reply(move(begin(), "g2g3"), "g7g6"), "h2h3"), "h7h6");
    const back = act(s, { type: "back" });
    expect(back).toMatchObject({ line: ["g2g3", "g7g6"], view: 2, scores: [null, score] });
    const first = act(back, { type: "back" });
    expect(first.line).toEqual([]);
    expect(act(first, { type: "back" })).toBe(first);
  });

  it("starts another variation from an earlier position", () => {
    const s = reply(move(reply(move(begin(), "g2g3"), "g7g6"), "h2h3"), "h7h6");
    const other = move(act(s, { type: "view", ply: 2 }), "h2h4");
    expect(other).toMatchObject({ line: ["g2g3", "g7g6", "h2h4"], view: 3 });
    expect(other.scores).toHaveLength(3);
  });

  it("leaves the board alone while an earlier position is looked at", () => {
    const s = act(move(begin(), "g2g3"), { type: "view", ply: 0 });
    expect(reply(s, "g7g6")).toMatchObject({ line: ["g2g3", "g7g6"], view: 0 });
  });

  it("lets the engine begin when it is its turn", () => {
    const s = playFrom(1, "black", replay(TAKES, []), 0);
    expect(question(s, game(s))).toEqual([]);
    expect(backTo(reply(s, "g2g3"))).toBeNull();
  });

  it("goes back to the solver's turn from a finished game", () => {
    const mated = replay(BACK_RANK, ["a2a7", "d8d1"]);
    expect(mated.over?.reason).toBe("checkmate");
    expect(playFrom(1, "white", mated, 2).start).toBe(mated.fens[0]);
    expect(playFrom(1, "black", mated, 2).start).toBe(mated.fens[1]);
    expect(playFrom(1, "white", mated, 1).start).toBe(mated.fens[1]);
  });

  it("says how it goes", () => {
    const title = (s: Explore) => exploreStatus(s, game(s), 12, "").title;
    const s = begin();
    expect(title(s)).toBe("Your move");
    expect(title(move(s, "g2g3"))).toBe("Stockfish is thinking");
    expect(exploreStatus(move(s, "g2g3"), game(move(s, "g2g3")), 12, "").note).toContain("depth 12");
    const mate = move(playFrom(1, "black", replay(BACK_RANK.replace(" w ", " b "), []), 0), "d8d1");
    expect(title(mate)).toBe("You win");
  });
});

describe("the moves that were tried", () => {
  const PUZZLE: Puzzle = {
    id: "two", fen: "6k1/8/8/8/8/8/R7/1R4K1 b - - 0 10",
    moves: ["g8h8", "a2a7", "h8g8", "b1b8"], rating: 900, themes: [],
  };
  const play = (s: PuzzleState, ...actions: Action[]) => actions.reduce((x, a) => reduce(x, a)!, s);
  const tick = (s: PuzzleState) => play(s, { type: "tick", key: s.key, ply: s.line.length });
  const on = (s: PuzzleState, uci: string) => play(s, { type: "move", uci });

  it("are kept without repeats, also by a retry", () => {
    let s = tick(start(PUZZLE, 1));
    expect(mayExplore(s)).toBe(false);
    expect(tryToExplain(s)).toBeNull();
    s = on(on(on(s, "a2a3"), "a2a4"), "a2a3");
    expect(mayExplore(s)).toBe(true);
    expect(s.tries).toEqual([{ ply: 1, uci: "a2a3" }, { ply: 1, uci: "a2a4" }]);
    expect(tryToExplain(s)).toEqual({ ply: 1, uci: "a2a3" });
    s = tick(on(s, "a2a7"));
    expect(tryToExplain(s)).toBeNull(); // none in this position
    s = on(on(s, "b1b2"), "b1b8");
    expect(tryToExplain(s)).toEqual({ ply: 3, uci: "b1b2" });
    expect(triedIn(s, s.tries[2])).toBe(replay(PUZZLE.fen, PUZZLE.moves!.slice(0, 3)).fens[3]);
    expect(tryToExplain(play(s, { type: "view", ply: 1 }))).toEqual({ ply: 1, uci: "a2a4" });
    expect(play(s, { type: "retry" }).tries).toHaveLength(3);
  });
});
