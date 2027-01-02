import { Fragment, useEffect, useRef } from "react";
import { Icon } from "./Icon";

/** Keys joined by "+" are pressed together; the others are alternatives. */
const GROUPS: [string, [string[], string][]][] = [
  ["Everywhere", [
    [["Ctrl+1", "Ctrl+7"], "Go to a page, from Play to Settings"],
    [["?"], "Show or hide this list"],
  ]],
  ["Game, analysis and study", [
    [["\u2190", "\u2192"], "Previous or next move"],
    [["Home", "End"], "First or last position"],
    [["F"], "Flip the board (game and analysis)"],
  ]],
  ["Analysis", [
    [["\u2191", "\u2193"], "Change to another line"],
    [["Esc"], "Back to the game"],
    [["Backspace", "Ctrl+Z"], "Undo a move you added"],
  ]],
  ["Puzzles", [
    [["H"], "Hint, then the move"],
    [["Enter"], "Next puzzle, once this one is over"],
    [["\u2190", "\u2192"], "Look through the solution, or the line beside it"],
    [["Backspace"], "Take back a move, in Play from here"],
    [["Esc"], "Back to the puzzle"],
  ]],
  ["Middlegame training", [
    [["H"], "Hint"],
    [["Backspace", "Ctrl+Z"], "Take back your last move"],
  ]],
  ["Board", [
    [["Right click"], "Mark a square"],
    [["Right drag"], "Draw an arrow: green, with Shift red, with Alt blue"],
  ]],
];

/** The keys of the app, over the page. */
export function Shortcuts({ open, onClose }: { open: boolean; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={box}
      className="keys"
      aria-labelledby="keys-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === box.current) onClose(); }}
      onKeyDown={(e) => {
        e.stopPropagation(); // the page behind has keys of its own
        if (e.key === "?") { e.preventDefault(); onClose(); }
      }}
    >
      <div className="keys-box">
        <header>
          <h2 id="keys-title">Keyboard and mouse</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}><Icon name="cross" /></button>
        </header>
        <div className="keys-groups">
          {GROUPS.map(([title, rows]) => (
            <section key={title}>
              <h3>{title}</h3>
              <dl>
                {rows.map(([keys, what]) => (
                  <Fragment key={what}>
                    <dt>
                      {keys.map((k, i) => (
                        <Fragment key={k}>
                          {i > 0 && <span className="muted">{k === "Ctrl+7" ? "to" : "or"}</span>}
                          {k.split("+").map((part) => <kbd key={part}>{part}</kbd>)}
                        </Fragment>
                      ))}
                    </dt>
                    <dd>{what}</dd>
                  </Fragment>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
