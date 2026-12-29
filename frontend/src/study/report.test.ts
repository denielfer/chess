import { describe, expect, it } from "vitest";
import type { PositionEval } from "../api";
import type { Color } from "../shared/chess";
import { linesOf, OPENINGS } from "./lines";
import { assemble, type Check } from "./liveCheck";
import { taskIds, reportOf, taskOf } from "./middlegame";

describe.each(["threefold repetition", "fifty-move rule"] as const)("a won position drawn by the %s", (reason) => {
  // As in the app: White repeats with a move that the engine, which sees one position at a time, likes best.
  const task = taskIds("convert").map(taskOf).find((t) => t.id === "convert/0ZuWF")!;
  const moves = ["h8h7", "g4e2", "h7h8", "e2g4", "h8h7", "g4e2", "h7h8", "e2g4"];
  const at = (best: string): PositionEval => ({ score: { cp: 320, mate: 0 }, best, pv: [], depth: 24 });
  const checks = moves.map((move, ply): Check => ({
    move: { ply, move, class: "best", winLoss: 0, accuracy: 100 }, before: at(move), after: at(moves[ply + 1] ?? "h8h7"),
  }));
  const end = { result: "1/2-1/2", reason } as const;
  const review = assemble(checks, task.fen, end);

  it("names the move that ended it", () => {
    expect(review.moves![7].class).toBe("blunder"); // what the graph marks
    // It was []: "None of your moves gave away much."
    expect(reportOf(task, task.fen, moves, end, review)!.turns.map((t) => t.ply)).toEqual([7]);
  });
});

describe("a borrowed comment", () => {
  const why = (opening: string, side: Color, line: string, ply: number) =>
    linesOf(OPENINGS.find((o) => o.id === opening)!, side).find((l) => l.name === line)!.steps[ply - 1].why;
  it.each([
    ["kings-gambit", "black", "Decline it: 2... Bc5", 5, "Do not take on e5"],
    ["kings-gambit", "white", "Kieseritzky Gambit: 3... g5", 8, "Do not let White"],
    ["london", "black", "Pressure on b2: ...c5 and ...Qb6", 13, "Careful now"],
  ] as const)("%s, %s: %s, ply %i is not advice for the other side", (opening, side, line, ply, words) => {
    expect(why(opening, side, line, ply)).not.toContain(words);
  });
});
