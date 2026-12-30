import type { ReactNode } from "react";

interface Props {
  /** The longest text of a lesson. Without it there is room for four lines. */
  most?: ReactNode;
  /** An element with role="status" for what is said, and the moves. */
  children: ReactNode;
}

/**
 * What is said, over the list of moves. The room is what `most` needs and three rows of moves, whatever is said
 * at the moment. A longer text takes its place from the list, so that the buttons under both never move.
 */
export function Room({ most, children }: Props) {
  const kept = <div className="sy-text sy-kept" aria-hidden="true">{most}</div>;
  return (
    <div className="sy-room">
      {kept}
      <div className="sy-shown">
        {/* Once more: the moves begin under it, also while there is less to say. */}
        {kept}
        {children}
      </div>
    </div>
  );
}
