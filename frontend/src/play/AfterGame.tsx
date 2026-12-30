import type { ReactNode } from "react";
import { useLateClicks } from "../shared/useLateClicks";

interface Props {
  className: string;
  /** Changes when something in it moves by itself. */
  place?: unknown;
  children: ReactNode;
}

/** What there is to press after a game, which can end by itself just as the user clicks on what stood in its place. */
export function AfterGame({ className, place, children }: Props) {
  return <div className={className} onClickCapture={useLateClicks(place)}>{children}</div>;
}
