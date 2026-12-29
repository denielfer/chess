import { useRef, type MouseEvent } from "react";

/**
 * For onClickCapture: keeps the rest of a double click from what took the place of the button it began on.
 * `place` is whatever changes when other buttons come to stand there.
 */
export function useWholeClicks(place: unknown): (e: MouseEvent) => void {
  const began = useRef(place);
  return (e) => {
    if (e.detail < 2) began.current = place;
    else if (began.current !== place) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
}
