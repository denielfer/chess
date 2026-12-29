import { describe, expect, it } from "vitest";
import { OPENINGS, sideOf } from "./lines";
import { byUse, CARLSEN, MASTERS } from "./popular";

describe("how much each opening is played", () => {
  it("is known for every opening, and only for those", () => {
    expect(Object.keys(MASTERS.games).sort()).toEqual(OPENINGS.map((o) => o.id).sort());
    expect(Object.values(MASTERS.games).reduce((a, b) => a + b)).toBeLessThan(MASTERS.total);
  });

  it("puts the most played first", () => {
    const ids = byUse(OPENINGS).map((o) => o.id);
    expect(ids).toHaveLength(OPENINGS.length);
    expect(ids.slice(0, 3)).toEqual(["sicilian", "queens-gambit", "ruy-lopez"]);
  });
});

describe("Carlsen's ten", () => {
  const games = CARLSEN.openings.map((o) => o.white + o.black);

  it("have the most played first", () => {
    expect(games).toHaveLength(10);
    expect(games).toEqual([...games].sort((a, b) => b - a));
    expect(games.reduce((a, b) => a + b)).toBeLessThan(CARLSEN.total);
  });

  it("point to lessons that exist", () => {
    for (const { name, opening, line } of CARLSEN.openings) {
      const found = OPENINGS.find((o) => o.id === opening);
      expect(found, name).toBeDefined();
      if (line) expect(found![sideOf(found!)].map((l) => l.name), name).toContain(line);
    }
  });
});
