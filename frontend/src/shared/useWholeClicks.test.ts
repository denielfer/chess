import { expect, it, vi } from "vitest";
import { useWholeClicks } from "./useWholeClicks";

const ref = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock("react", () => ({ useRef: () => ref }));

/** True when the click is kept from the page. */
function dropped(place: string, detail: number): boolean {
  const e = { detail, preventDefault: vi.fn(), stopPropagation: vi.fn() };
  useWholeClicks(place)(e as never);
  return e.preventDefault.mock.calls.length > 0 && e.stopPropagation.mock.calls.length > 0;
}

it("drops the rest of a double click once something else stands there", () => {
  expect(dropped("list", 1)).toBe(false);
  expect(dropped("game", 2)).toBe(true);
  expect(dropped("game", 3)).toBe(true);
  expect(dropped("game", 1)).toBe(false);
});

it("leaves quick clicks on the same button and the keyboard alone", () => {
  expect(dropped("game", 1)).toBe(false);
  expect(dropped("game", 2)).toBe(false);
  expect(dropped("list", 0)).toBe(false); // Enter or Space
  expect(dropped("list", 2)).toBe(false);
});
