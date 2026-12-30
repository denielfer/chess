import { Fragment, memo, useEffect, useRef, type ReactNode } from "react";
import { classOf, stands } from "./classes";
import { classIcon } from "./classIcons";
import { turnOf } from "../shared/chess";
import type { TipHandlers } from "../shared/Tip";
import { lineFrom, moveNo, ROOT, type Tree } from "./tree";

interface Props {
  tree: Tree;
  current: number;
  /** Review class by node id. */
  classes: Record<number, string>;
  onGo: (id: number) => void;
  /** Handlers that explain a reviewed move while the pointer rests on it. */
  tipFor: (id: number) => TipHandlers;
}

/** The main line in two columns, variations in indented blocks under the move they replace. */
export const MoveList = memo(function MoveList({ tree, current, classes, onGo, tipFor }: Props) {
  const box = useRef<HTMLDivElement>(null);

  // Keep the current move in sight without ever scrolling the page itself.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const show = () => {
      const on = el.querySelector<HTMLElement>("[aria-current]");
      if (!on) {
        el.scrollTop = 0;
        return;
      }
      const top = on.offsetTop;
      const bottom = top + on.offsetHeight;
      const above = top < el.scrollTop;
      if (!above && bottom <= el.scrollTop + el.clientHeight) return;
      const to = above ? top - 40 : bottom + 40 - el.clientHeight;
      // Where it can be, the first row in sight is a whole one.
      const rows = [...el.querySelectorAll<HTMLElement>(".an-main > .an-no")].map((n) => n.offsetTop - 2);
      el.scrollTop = rows.find((y) => y >= to && y < top) ?? to;
    };
    show();
    // The list gets shorter when a review begins.
    const resized = new ResizeObserver(show);
    resized.observe(el);
    return () => resized.disconnect();
  }, [current, tree]);

  const first = tree.nodes[ROOT].children[0];
  const move = (id: number) => {
    const cls = classes[id];
    return (
      <button
        key={id}
        className={"an-move" + (stands(cls) ? " an-" + cls : "")}
        aria-current={id === current ? "step" : undefined}
        // One tab stop: the arrow keys do the rest.
        tabIndex={id === current || (current === ROOT && id === first) ? 0 : -1}
        {...(cls ? tipFor(id) : undefined)}
        onClick={() => onGo(id)}
      >
        {tree.nodes[id].san}
        {stands(cls) && <img className="an-mark" src={classIcon(cls)} alt={classOf(cls)!.mark} />}
        {cls === "best" && <span className="an-dot-best" aria-label="best move" />}
      </button>
    );
  };

  /** A variation as running text; its own variations go in brackets. */
  const inline = (start: number): ReactNode[] => {
    const out: ReactNode[] = [];
    let number = true;
    for (const id of lineFrom(tree, start)) {
      const { no, color } = moveNo(tree, id);
      const white = color === "white";
      out.push(
        <span className="an-pair" key={id}>
          {(white || number) && <span className="an-no">{no + (white ? "." : "\u2026")}</span>}
          {move(id)}
        </span>,
        " ",
      );
      number = false;
      if (id !== start) {
        for (const alt of alternatives(id)) {
          out.push(<span className="an-nested" key={"v" + alt}>({inline(alt)})</span>, " ");
          number = true;
        }
      }
    }
    return out;
  };

  const alternatives = (id: number) => {
    const all = tree.nodes[tree.nodes[id].parent].children;
    return all[0] === id ? all.slice(1) : [];
  };

  if (first === undefined) {
    return (
      <div className="an-moves muted" ref={box}>
        {tree.startFen && (turnOf(tree.startFen) === "white" ? "White to move. " : "Black to move. ")}
        Play a move on the board, or import a game.
      </div>
    );
  }

  const gap = (k: string) => <span key={k} className="an-gap">{"\u2026"}</span>;
  let open = false; // the row still needs Black's move
  return (
    <div className="an-moves" ref={box} role="group" aria-label="Moves">
      <div className="an-main">
        {lineFrom(tree, first).map((id) => {
          const { no, color } = moveNo(tree, id);
          const alts = alternatives(id);
          const white = color === "white";
          const newRow = white || !open;
          open = white && !alts.length;
          return (
            <Fragment key={id}>
              {newRow && <span className="an-no">{no}.</span>}
              {newRow && !white && gap("a")}
              {move(id)}
              {white && alts.length > 0 && gap("b")}
              {alts.length > 0 && (
                <div className="an-vars">
                  {alts.map((a) => <div key={a}>{inline(a)}</div>)}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
});
