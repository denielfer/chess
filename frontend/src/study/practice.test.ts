import { describe, expect, it } from "vitest";
import { replay, START_FEN } from "../shared/chess";
import { linesOf, OPENINGS, type Line } from "./lines";
import { begin, finished, learned, parseLearned, reduce, sisterLine, toMove, type Action, type Practice } from "./practice";

const italian = OPENINGS.find((o) => o.id === "italian")!;
const start = (l: Line) => begin(l, replay(START_FEN, l.steps.map((s) => s.uci)).fens);
const act = (s: Practice, ...actions: Action[]) => actions.reduce((x, a) => reduce(x, a)!, s);
const right = (s: Practice): Action =>
  toMove(s) ? { type: "move", uci: s.line.steps[s.ply].uci } : { type: "reply", id: s.line.id, ply: s.ply };
const playTo = (s: Practice, ply: number) => {
  while (s.ply < ply) s = act(s, right(s));
  return s;
};
const [white, twoKnights] = linesOf(italian, "white");
const [black] = linesOf(italian, "black");

describe("practising a line", () => {
  it("is learned when every move is right", () => {
    for (const l of [white, black]) {
      const s = playTo(start(l), l.steps.length);
      expect([finished(s), learned(s)]).toEqual([true, true]);
    }
  });

  it("lets White begin when the learner has Black", () => {
    expect(toMove(start(white))).toBe(true);
    const s = start(black);
    expect(toMove(s)).toBe(false);
    expect(act(s, { type: "move", uci: "e2e4" })).toBe(s);
    expect(toMove(act(s, right(s)))).toBe(true);
  });

  it("refuses another move and does not count the line as learned", () => {
    let s = act(start(white), { type: "move", uci: "d2d4" });
    expect(s).toMatchObject({ ply: 0, wrong: "d2d4", slips: 1, sync: 1 });
    s = playTo(s, white.steps.length);
    expect([finished(s), learned(s), s.wrong]).toEqual([true, false, null]);
    s = act(s, { type: "restart" });
    expect(s).toMatchObject({ ply: 0, slips: 0 });
  });

  it("ignores illegal moves and late replies", () => {
    const s = start(white);
    expect(act(s, { type: "move", uci: "e2e5" })).toBe(s);
    const t = playTo(s, 1);
    expect(act(t, { type: "reply", id: t.line.id, ply: 0 })).toBe(t);
    expect(act(t, { type: "reply", id: "other", ply: 1 })).toBe(t);
  });

  it("shows the piece first and then the move", () => {
    const s = act(start(white), { type: "hint" });
    expect(s).toMatchObject({ hint: 1, slips: 1 });
    const t = act(s, { type: "hint" });
    expect(t).toMatchObject({ hint: 2, slips: 2 });
    expect(act(t, { type: "hint" })).toBe(t);
    expect(playTo(t, 1).hint).toBe(0);
  });

  it("recognises a move of another line", () => {
    const lines = linesOf(italian, "white");
    const s = playTo(start(twoKnights), 6);
    expect(sisterLine(lines, s, "f3g5")?.name).toBe("Knight Attack: 4. Ng5");
    expect(sisterLine(lines, s, "c2c3")).toBeUndefined(); // only after 3... Bc5
    expect(sisterLine(lines, s, "h2h4")).toBeUndefined();
  });
});

describe("what is remembered", () => {
  it("survives anything that is not a list of ids", () => {
    expect([...parseLearned('["a","b",3]')]).toEqual(["a", "b"]);
    for (const bad of [null, "", "{", "{}", "null"]) expect(parseLearned(bad).size).toBe(0);
  });
});
