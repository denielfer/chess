import { useEffect, useRef, useState, type ReactNode } from "react";
import { useWholeClicks } from "../shared/useWholeClicks";

export interface Question { text: string; yes: string; no: string; onYes: () => void }

interface Props {
  className: string;
  /** What the buttons are about. When it changes, a question about the one before goes away. */
  about?: string;
  /** The buttons. Those that cannot be undone call `ask` first. */
  children: (ask: (q: Question) => void) => ReactNode;
}

/** A group of buttons that can ask for confirmation. The question takes their place, so that nothing else moves. */
export function Confirm({ className, about, children }: Props) {
  const [question, setQuestion] = useState<Question | null>(null);
  const opener = useRef<Element | null>(null);
  const safe = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (question) safe.current?.focus();
    else if (opener.current instanceof HTMLElement) opener.current.focus();
  }, [question]);
  useEffect(() => {
    opener.current = null; // the focus is on what the user chose instead
    setQuestion(null);
  }, [about]);

  const ask = (q: Question) => {
    opener.current = document.activeElement;
    setQuestion(q);
  };
  const close = () => setQuestion(null);
  const wholeClick = useWholeClicks(question);

  return (
    <div className={"play-confirm " + className} onClickCapture={wholeClick}>
      <div className="play-buttons" data-asking={question ? "" : undefined}>{children(ask)}</div>
      {question && (
        <div
          className="play-question" role="group" aria-label={question.text}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <span>{question.text}</span>
          <button
            type="button" className="danger"
            onClick={() => {
              close();
              question.onYes();
            }}
          >
            {question.yes}
          </button>
          <button ref={safe} type="button" onClick={close}>{question.no}</button>
        </div>
      )}
    </div>
  );
}
