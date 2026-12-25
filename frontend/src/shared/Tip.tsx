import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { placeTip } from "./placeTip";

/** Event handlers that make an element show a tip. */
export interface TipHandlers {
  onPointerEnter: (e: PointerEvent) => void;
  onPointerLeave: () => void;
  onPointerDown: () => void;
  onFocus: (e: FocusEvent) => void;
  onBlur: () => void;
}
export type BindTip = (body: () => ReactNode, delayMs?: number) => TipHandlers;

/**
 * A tip that opens when the pointer rests on an element, or when the keyboard reaches it.
 * `hide` closes it when what it describes goes away.
 */
export function useTip(): { bind: BindTip; hide: () => void; tip: ReactNode } {
  const [open, setOpen] = useState<{ anchor: DOMRect; body: ReactNode } | null>(null);
  const timer = useRef(0);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setOpen((o) => (o ? null : o));
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const bind = useCallback<BindTip>((body, delayMs = 350) => {
    const show = (el: Element, wait: number) => {
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const content = el.isConnected && body();
        if (content) setOpen({ anchor: el.getBoundingClientRect(), body: content });
      }, wait);
    };
    return {
      onPointerEnter: (e) => { if (e.pointerType !== "touch" && !e.buttons) show(e.currentTarget, delayMs); },
      onPointerLeave: hide,
      onPointerDown: hide,
      onFocus: (e) => { if (e.currentTarget.matches(":focus-visible")) show(e.currentTarget, delayMs); },
      onBlur: hide,
    };
  }, [hide]);

  // Anything that moves the page or the game closes it.
  useEffect(() => {
    if (!open) return;
    window.addEventListener("keydown", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("keydown", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [open, hide]);

  return { bind, hide, tip: open && <Tip anchor={open.anchor}>{open.body}</Tip> };
}

function Tip({ anchor, children }: { anchor: DOMRect; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const { width, height } = box.current!.getBoundingClientRect();
    setAt(placeTip(anchor, { width, height }, { width: window.innerWidth, height: window.innerHeight }));
  }, [anchor, children]);
  return createPortal(
    <div ref={box} className="tip" role="tooltip" style={at ?? { left: 0, top: 0, visibility: "hidden" }}>{children}</div>,
    document.body,
  );
}
