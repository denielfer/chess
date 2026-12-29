import { useMemo } from "react";
import type { Color } from "../shared/chess";
import { pieceImage, type PieceCode } from "../shared/pieces";
import { signed } from "../puzzles/text";
import { balanceOf, type Letter } from "./middlegame";

/** Who has more material on the board, from the learner's side: the points and the pieces that make the difference. */
export function Material({ fen, side, theme }: { fen: string; side: Color; theme: string }) {
  const { lead, mine, theirs, text } = useMemo(() => balanceOf(fen, side), [fen, side]);
  const [own, other] = side === "white" ? "wb" : "bw";
  const pieces = (list: [Letter, number][], color: string) => list.map(([l, n]) => (
    <span key={l} className={"sy-extra theme-" + theme}>
      <img src={pieceImage((color + l) as PieceCode)} alt="" />
      {n > 1 && <b>{n}</b>}
    </span>
  ));
  return (
    <span className="sy-material" title={text}>
      <span className="muted">Material</span>
      <strong className="num">{lead ? signed(lead) : "level"}</strong>
      <span className="sy-extras" role="img" aria-label={text}>
        {pieces(mine, own)}
        {mine.length > 0 && theirs.length > 0 && <i className="muted">for</i>}
        {pieces(theirs, other)}
      </span>
    </span>
  );
}
