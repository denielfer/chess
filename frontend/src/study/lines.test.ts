import { describe, expect, it } from "vitest";
import { START_FEN, turnOf, replay, type Color } from "../shared/chess";
import { findLine, lineIds, linesOf, OPENINGS, sidesOf, tokens } from "./lines";
import { STARTS } from "./starts";

const SIDES: Color[] = ["white", "black"];
const all = OPENINGS.flatMap((o) => SIDES.flatMap((side) => linesOf(o, side).map((line) => ({ o, side, line }))));

describe("reading a line", () => {
  it("takes each comment with the move before it", () => {
    expect(tokens("e4 {Takes the\n   centre.} e5 Nf3 {Develops.}")).toEqual([
      { san: "e4", why: "Takes the centre." }, { san: "e5", why: "" }, { san: "Nf3", why: "Develops." },
    ]);
  });

  it("borrows the comment of another line for the same moves", () => {
    const text = { about: "", plan: "" };
    const o = {
      id: "x", name: "X", start: "", idea: "",
      white: [{ ...text, name: "A", moves: "e4 {First.} e5 {Reply.}" }, { ...text, name: "B", moves: "e4 e5 Nf3" }],
      black: [{ ...text, name: "C", moves: "e4 e5 {For Black.}" }],
    };
    expect(linesOf(o, "white")[1].steps.map((s) => s.why)).toEqual(["First.", "Reply.", ""]);
    expect(linesOf(o, "black")[0].steps.map((s) => s.why)).toEqual(["First.", "For Black."]);
  });
});

describe("the openings", () => {
  it("have a main line and alternatives for both sides", () => {
    for (const o of OPENINGS) for (const side of SIDES) expect(o[side].length, `${o.id} ${side}`).toBeGreaterThanOrEqual(3);
  });

  it("have ids of their own", () => {
    expect(new Set(all.map((x) => x.line.id)).size).toBe(all.length);
    expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
  });

  it("give the same ids without playing a move", () => {
    for (const o of OPENINGS) expect(lineIds(o)).toEqual(sidesOf(o).flatMap((side) => linesOf(o, side)).map((l) => l.id));
  });

  it("find a line by its id", () => {
    const { o, line } = all[all.length - 1];
    expect(findLine(line.id)).toEqual({ opening: o, line });
  });

  it("start from the position shown in the list", () => {
    expect(Object.keys(STARTS).sort()).toEqual(OPENINGS.map((o) => o.id).sort());
    for (const o of OPENINGS) {
      const sans = o.start.split(" ").filter((t) => !t.endsWith("."));
      const { steps } = linesOf({ ...o, white: [{ name: "", about: "", plan: "", moves: sans.join(" ") }] }, "white")[0];
      const { fens } = replay(START_FEN, steps.map((s) => s.uci));
      expect(STARTS[o.id], o.id).toEqual([fens[sans.length].split(" ")[0], steps[sans.length - 1].uci]);
    }
  });

  it.each(all.map((x) => [x.line.id, x] as const))("%s explains every move of the learner", (_, { side, line }) => {
    const { fens } = replay(START_FEN, line.steps.map((s) => s.uci));
    const silent = line.steps.filter((s, i) => turnOf(fens[i]) === side && !s.why).map((s) => s.san);
    expect(silent).toEqual([]);
    expect(line.about && line.plan).toBeTruthy();
    expect(line.steps.length).toBeGreaterThanOrEqual(12);
  });

  it.each(OPENINGS.map((o) => [o.id, o] as const))("%s writes its moves in plain SAN", (_, o) => {
    for (const side of SIDES) {
      linesOf(o, side).forEach((l, i) => expect(l.steps.map((s) => s.san)).toEqual(tokens(o[side][i].moves).map((t) => t.san)));
    }
  });
});
