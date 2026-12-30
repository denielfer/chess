import { memo } from "react";
import { DARK } from "./Board";
import { cell, placement } from "./boardModel";
import type { Color } from "./chess";
import { pieceShapes } from "./pieces";

interface Props {
  fen: string;
  orientation?: Color;
  /** UCI of the move that led here, to highlight it. */
  lastMove?: string;
  theme: string;
  /** What the picture shows, for those who cannot see it. Without it the picture is decoration. */
  label?: string;
}

/** The pieces of a position as one picture, so that a page can show many positions at once. */
export function positionImage(fen: string, orientation: Color, lastMove = ""): string {
  const at = (square: string) => { const [x, y] = cell(square, orientation); return `x="${x * 100}" y="${y * 100}"`; };
  const pieces = [...placement(fen)];
  const marks = [lastMove.slice(0, 2), lastMove.slice(2, 4)].filter(Boolean)
    .map((s) => `<rect ${at(s)} width="100" height="100" fill="rgb(190 200 40 / .55)"/>`);
  const shapes = [...new Set(pieces.map(([, code]) => code))].map((code) => `<g id="${code}">${pieceShapes(code)}</g>`);
  return "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><defs>${shapes.join("")}</defs>${marks.join("")}` +
    pieces.map(([square, code]) => `<use href="#${code}" ${at(square)}/>`).join("") + "</svg>",
  );
}

/** A small picture of a position. It fills the width of its container. */
export const MiniBoard = memo(function MiniBoard({ fen, orientation = "white", lastMove, theme, label }: Props) {
  return (
    <span className={"mini theme-" + theme}>
      <svg className="squares" viewBox="0 0 8 8" aria-hidden="true"><path d={DARK} /></svg>
      <img src={positionImage(fen, orientation, lastMove)} alt={label ?? ""} draggable={false} />
    </span>
  );
});
