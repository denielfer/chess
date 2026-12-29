import { useEffect, useRef } from "react";

/** Backspace or Ctrl+Z takes back; the arrows, Home and End look around. */
export function useTrainingKeys(active: boolean, shown: number, total: number, onLook: (ply: number) => void, onTakeBack: () => void) {
  const act = useRef({ onLook, onTakeBack });
  act.current = { onLook, onTakeBack };

  useEffect(() => {
    if (!active) return;
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable]"))) return;
      if (e.key === "Backspace" || (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        act.current.onTakeBack();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: total }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      act.current.onLook(to);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [active, shown, total]);
}
