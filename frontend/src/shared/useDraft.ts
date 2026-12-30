import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";

/**
 * The text of a form that can go away before it was used. `draft` keeps it for the next time, when it comes back
 * selected: whatever is pasted then replaces it.
 */
export function useDraft(draft: MutableRefObject<string>) {
  const [text, setText] = useState(draft.current);
  const area = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => area.current!.select(), []);
  const change = (t: string) => {
    draft.current = t;
    setText(t);
  };
  return { area, text, change };
}
