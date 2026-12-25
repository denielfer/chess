interface Size { width: number; height: number }
interface Box extends Size { left: number; top: number }

const GAP = 8;

/** Under the element, or above it when there is no room; always inside the window. */
export function placeTip(anchor: Box, tip: Size, view: Size): { left: number; top: number } {
  const middle = anchor.left + anchor.width / 2 - tip.width / 2;
  const left = Math.max(GAP, Math.min(middle, view.width - tip.width - GAP));
  const below = anchor.top + anchor.height + GAP;
  const above = anchor.top - tip.height - GAP;
  const top = below + tip.height + GAP <= view.height || above < GAP ? below : above;
  return { left, top: Math.max(GAP, Math.min(top, view.height - tip.height - GAP)) };
}
