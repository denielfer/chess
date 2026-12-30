import { useEffect } from "react";

/** The position an arrow key, Home or End leads to; undefined for any other key. */
export const stepTo = (key: string, at: number, last: number): number | undefined =>
  ({ ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last })[key];

/** Hands every key of the window to the page. `press` says whether it had a use for it. */
export function useKeys(on: boolean, press: (e: KeyboardEvent) => boolean) {
  useEffect(() => {
    if (!on) return;
    const listen = (e: KeyboardEvent) => { if (press(e)) e.preventDefault(); };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  });
}
