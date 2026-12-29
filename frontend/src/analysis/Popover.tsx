import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "../shared/Icon";
import { placeTip } from "../shared/placeTip";

interface Props {
  icon: IconName;
  label: string;
  /** What the panel is about, when the label alone does not say it. */
  name: string;
  className?: string;
  children: (close: () => void) => ReactNode;
}

/**
 * A button that keeps rarely used controls in a panel over the page. The panel closes with Esc,
 * and with a click or the focus anywhere else.
 */
export function Popover({ icon, label, name, className, children }: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const box = panel.current!;
    const around = button.current!.closest(".an-panel, .an-board")!;
    const place = () => {
      const size = box.getBoundingClientRect();
      if (!size.width) return setOpen(false); // another page was opened
      const { left, top } = placeTip(button.current!.getBoundingClientRect(), size, { width: window.innerWidth, height: window.innerHeight });
      // Not beyond the right edge of what the button belongs to, if it can be helped.
      const edge = around.getBoundingClientRect().right - size.width;
      Object.assign(box.style, { left: Math.max(8, Math.min(left, edge)) + "px", top: top + "px" });
    };
    place();
    box.querySelector<HTMLElement>("select, textarea")?.focus();
    const grown = new ResizeObserver(place);
    grown.observe(box);

    const elsewhere = (e: Event) => {
      const at = e.target as Node;
      if (!box.contains(at) && !button.current!.contains(at)) setOpen(false);
    };
    const press = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // The page has a use of its own for this key.
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener("pointerdown", elsewhere, true);
    window.addEventListener("focusin", elsewhere, true);
    window.addEventListener("keydown", press, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      grown.disconnect();
      window.removeEventListener("pointerdown", elsewhere, true);
      window.removeEventListener("focusin", elsewhere, true);
      window.removeEventListener("keydown", press, true);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button} className={"with-icon " + (className ?? "")} aria-label={name} title={name}
        aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}
      >
        <Icon name={icon} /><span className="an-label">{label}</span>
      </button>
      {/* It can hold the focus itself, so that a click between the controls does not close it. */}
      {open && <div ref={panel} className="an-pop" role="dialog" aria-label={name} tabIndex={-1}>{children(close)}</div>}
    </>
  );
}
