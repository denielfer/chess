import { Fragment } from "react";
import { turnOf } from "../shared/chess";

interface Props {
  /** Position the line starts from. */
  fen: string;
  sans: string[];
  /** Asks to play the first `count` moves of the line. */
  onPlay: (count: number) => void;
}

/** A line in SAN; each move plays the line up to there. */
export function LineMoves({ fen, sans, onPlay }: Props) {
  let no = Number(fen.split(" ")[5]);
  let white = turnOf(fen) === "white";
  return (
    <>
      {sans.map((san, i) => {
        const number = white ? `${no}.` : i === 0 ? `${no}\u2026` : "";
        if (!white) no++;
        white = !white;
        return (
          <Fragment key={i}>
            {number && <span className="an-no">{number}</span>}
            <button className="an-move" onClick={() => onPlay(i + 1)}>{san}</button>{" "}
          </Fragment>
        );
      })}
    </>
  );
}
