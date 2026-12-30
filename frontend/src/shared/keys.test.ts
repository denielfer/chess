import { afterEach, expect, it, vi } from "vitest";
import { pressOnce } from "./keys";

/** Stands in for an element of the page, which is inside of a `tag`. */
class Inside {
  constructor(private tag: string) {}
  closest(query: string) { return query === this.tag ? this : null; }
}
afterEach(() => vi.unstubAllGlobals());

it("lets Enter held down press a button only once", () => {
  vi.stubGlobal("Element", Inside);
  const stopped = (key: string, repeat: boolean, tag = "button") => {
    const preventDefault = vi.fn();
    pressOnce({ key, repeat, target: new Inside(tag) as never, preventDefault });
    return preventDefault.mock.calls.length > 0;
  };
  expect([stopped("Enter", false), stopped("Enter", true)]).toEqual([false, true]);
  expect(stopped("Enter", true, "textarea")).toBe(false); // new lines
  expect(stopped("ArrowRight", true)).toBe(false);
});
