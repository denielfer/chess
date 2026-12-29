/** True when the keys belong to what the user is typing in or choosing from. */
export const inField = (t: EventTarget | null): boolean =>
  t instanceof Element && !!t.closest('input:not([type="checkbox"]), textarea, select, [contenteditable]');

/** A key on its own, without Ctrl, Alt, Shift or the Windows key, that nobody has used yet. */
export const plainKey = (e: KeyboardEvent): boolean =>
  !e.defaultPrevented && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !inField(e.target);
