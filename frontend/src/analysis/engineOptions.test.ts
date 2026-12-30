import { describe, expect, it } from "vitest";
import { DEFAULT_ENGINE, parseEngine, type EngineOptions } from "./engineOptions";

describe("remembered engine options", () => {
  it("come back as they were saved", () => {
    const o: EngineOptions = { on: false, lines: 5, limit: "endless", arrows: false };
    expect(parseEngine(JSON.stringify(o))).toEqual(o);
  });
  it("start with the defaults, also when what is stored is not ours", () => {
    for (const raw of [null, "", "{", "null", "7", '"d24"', "[]", "[true, 3]"]) expect(parseEngine(raw)).toEqual(DEFAULT_ENGINE);
  });
  it("replace only what is damaged", () => {
    const read = (v: object) => parseEngine(JSON.stringify(v));
    expect(read({ on: "yes", lines: 2, limit: "d32", arrows: false })).toEqual({ on: true, lines: 2, limit: "d32", arrows: false });
    expect(read({ lines: 5, extra: 1 })).toEqual({ ...DEFAULT_ENGINE, lines: 5 });
    for (const lines of [0, 6, -1, 2.5, "3", null, 1e9]) expect(read({ lines }).lines).toBe(3);
    // Names every object has must not pass for a limit.
    for (const limit of ["", "d25", "toString", "constructor", 24, null, {}]) expect(read({ limit }).limit).toBe("d24");
  });
});
