// Turns the texts of the openings into moves the board can play.
import { Chess } from "chess.js";
import { other, type Color } from "../shared/chess";
import { CARO_KANN } from "./caro-kann";
import { D4 } from "./d4";
import { E4 } from "./e4";
import { FRENCH } from "./french";
import { KINGS_INDIAN } from "./kings-indian";
import { NIMZO_INDIAN } from "./nimzo-indian";
import { PIRC } from "./pirc";
import { SICILIAN } from "./sicilian";
import type { LineText, OpeningText } from "./types";

export const OPENINGS: OpeningText[] = [...E4, ...D4, SICILIAN, FRENCH, CARO_KANN, PIRC, KINGS_INDIAN, NIMZO_INDIAN];

export interface Step {
  uci: string;
  san: string;
  /** Why the move is played; "" when there is nothing to say. */
  why: string;
}

export interface Line {
  /** Stable, for what is remembered between sessions. */
  id: string;
  side: Color;
  name: string;
  about: string;
  plan: string;
  steps: Step[];
}

/** The side that chooses the opening. */
export const sideOf = (o: OpeningText): Color => (o.defence ? "black" : "white");
/** Both sides, the one that chooses the opening first. */
export const sidesOf = (o: OpeningText): Color[] => [sideOf(o), other(sideOf(o))];

interface Token { san: string; why: string }

/** Splits "e4 {Why.} e5" into moves and comments. */
export function tokens(text: string): Token[] {
  const out: Token[] = [];
  for (const [, comment, san] of text.matchAll(/\{([^}]*)\}|(\S+)/g)) {
    if (san) out.push({ san, why: "" });
    else if (out.length) out[out.length - 1].why = comment.trim().replace(/\s+/g, " ");
  }
  return out;
}

const pathOf = (list: Token[], i: number) => list.slice(0, i + 1).map((t) => t.san).join(" ");

/** The comments of these lines, by the moves that lead to them. The first one written wins. */
function comments(lines: LineText[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const l of lines) {
    const list = tokens(l.moves);
    list.forEach((t, i) => {
      const path = pathOf(list, i);
      if (t.why && !out.has(path)) out.set(path, t.why);
    });
  }
  return out;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const idOf = (o: OpeningText, side: Color, l: LineText) => `${o.id}/${side}/${slug(l.name)}`;

/** The ids of the lines of both sides. They come from the texts alone, so that a list costs nothing. */
export const lineIds = (o: OpeningText): string[] => sidesOf(o).flatMap((side) => o[side].map((l) => idOf(o, side, l)));

/** The lines of one side, main line first. Plays every move, and throws if one cannot be played. */
export function linesOf(o: OpeningText, side: Color): Line[] {
  const own = comments(o[side]);
  const theirs = comments(o[other(side)]);
  return o[side].map((l) => {
    const c = new Chess();
    const list = tokens(l.moves);
    const steps = list.map((t, i): Step => {
      const m = c.move(t.san);
      const path = pathOf(list, i);
      return { uci: m.from + m.to + (m.promotion ?? ""), san: m.san, why: t.why || own.get(path) || theirs.get(path) || "" };
    });
    return { id: idOf(o, side, l), side, name: l.name, about: l.about, plan: l.plan, steps };
  });
}

/** The line with this id, and the opening it belongs to. */
export function findLine(id: string): { opening: OpeningText; line: Line } {
  const [name, side] = id.split("/") as [string, Color];
  const opening = OPENINGS.find((o) => o.id === name)!;
  return { opening, line: linesOf(opening, side).find((l) => l.id === id)! };
}
