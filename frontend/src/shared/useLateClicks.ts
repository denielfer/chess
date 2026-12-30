import { useLayoutEffect, useRef, type MouseEvent } from "react";

/** How long a click can still be on its way to what the user saw before, in ms. */
const LATE = 500;

/**
 * For onClickCapture around buttons that come by themselves and take the place of others: drops a click that was
 * meant for those. `place` is whatever changes when they do so again. The keyboard is left alone, because the focus
 * does not pass from the old ones to the new.
 */
export function useLateClicks(place?: unknown): (e: MouseEvent) => void {
  const came = useRef(0);
  useLayoutEffect(() => { came.current = performance.now(); }, [place]);
  return (e) => {
    if (e.detail === 0 || e.timeStamp - came.current > LATE) return;
    e.preventDefault();
    e.stopPropagation();
  };
}
