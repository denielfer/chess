import { turnOf } from "../shared/chess";

/** A move with its number, as "12. Nf3" or "12… Nf6". */
export const numbered = (fen: string, san: string) => `${fen.split(" ")[5]}${turnOf(fen) === "white" ? "." : "…"} ${san}`;
