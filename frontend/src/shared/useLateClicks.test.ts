import { expect, it, vi } from "vitest";
import { useLateClicks } from "./useLateClicks";

vi.mock("react", () => ({ useRef: (current: unknown) => ({ current }), useLayoutEffect: (run: () => void) => run() }));

/** True when a click so long after the buttons came is kept from them. */
function dropped(after: number, detail = 1): boolean {
  vi.spyOn(performance, "now").mockReturnValue(1000);
  const e = { detail, timeStamp: 1000 + after, preventDefault: vi.fn(), stopPropagation: vi.fn() };
  useLateClicks()(e as never);
  return e.preventDefault.mock.calls.length > 0 && e.stopPropagation.mock.calls.length > 0;
}

it("drops a click that was meant for what stood there before", () => {
  expect(dropped(-20)).toBe(true); // the click was waiting for its turn when they came
  expect(dropped(0)).toBe(true);
  expect(dropped(350)).toBe(true);
  expect(dropped(700)).toBe(false);
});

it("leaves the keyboard alone", () => {
  expect(dropped(10, 0)).toBe(false);
});
