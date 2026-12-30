import { useEffect, useRef } from "react";
import { classOf, stands } from "../analysis/classes";
import { moveLabels } from "../puzzles/text";
import { turnOf } from "../shared/chess";

interface Props {
  startFen: string;
  sans: string[];
  /** Number of moves shown on the board. */
  view: number;
  /** Without it the moves are plain text. */
  onGo?: (ply: number) => void;
  /** The kind of each move, where it is known. */
  kinds?: (string | undefined)[];
  /** The moves one after the other instead of a row for each number, unless the window is tall. */
  wrap?: boolean;
}

export function Moves({ startFen, sans, view, onGo, kinds, wrap }: Props) {
  const box = useRef<HTMLOListElement>(null);

  // A long game scrolls inside the list, never the page. The text over it may take some of its height.
  useEffect(() => {
    const list = box.current!;
    const sized = new ResizeObserver(() => {
      if (list.scrollHeight <= list.clientHeight) return;
      const item = list.querySelector("[aria-current]")?.getBoundingClientRect(), all = list.getBoundingClientRect();
      list.scrollTop = item ? list.scrollTop + item.top - all.top - (all.height - item.height) / 2 : 0;
    });
    sized.observe(list); // which calls it the first time
    return () => sized.disconnect();
  }, [view, sans.length]);

  return (
    <ol className={wrap ? "sy-moves sy-wrap" : "sy-moves"} ref={box}>
      {moveLabels(startFen, sans).map((m) => (
        <li key={m.ply} className={(m.ply % 2 === 1) === (turnOf(startFen) === "white") ? "sy-white" : "sy-black"}>
          {m.number && <span className="muted num">{m.number}</span>}
          {onGo ? <button aria-current={view === m.ply ? "step" : undefined} onClick={() => onGo(m.ply)}>{m.san}<Kind id={kinds?.[m.ply - 1]} /></button> : <span className="sy-played" aria-current={view === m.ply ? "step" : undefined}>{m.san}</span>}
        </li>
      ))}
    </ol>
  );
}

/** The mark of a move worth one, such as ?? or !. */
function Kind({ id }: { id?: string }) {
  const kind = stands(id) ? classOf(id) : undefined;
  return kind ? <span className={"an-" + kind.id} title={kind.label}>{kind.mark}</span> : null;
}
