import { useEffect, useRef, useState } from "react";

interface Props {
  label: string;
  question: string;
  yes: string;
  no?: string;
  disabled?: boolean;
  onYes: () => void;
}

/** A button that asks for confirmation in its own place. */
export function Confirm({ label, question, yes, no = "Cancel", disabled, onYes }: Props) {
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);

  useEffect(() => {
    if (asking) safe.current?.focus();
    else if (wasAsking.current) opener.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  if (!asking) {
    return (
      <button ref={opener} type="button" disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div
      className="play-confirm row"
      role="group"
      aria-label={question}
      onKeyDown={(e) => {
        if (e.key === "Escape") setAsking(false);
      }}
    >
      <span>{question}</span>
      <button type="button" className="danger" onClick={() => { setAsking(false); onYes(); }}>
        {yes}
      </button>
      <button ref={safe} type="button" onClick={() => setAsking(false)}>
        {no}
      </button>
    </div>
  );
}
