// Scores come from the backend always from White's point of view.
export interface ScoreLike { cp: number; mate: number }

const MATE_CP = 32000;

export function scoreText(s: ScoreLike): string {
  if (s.mate) return (s.mate > 0 ? "+" : "\u2212") + "M" + Math.abs(s.mate);
  if (Math.abs(s.cp) >= MATE_CP) return "#";
  const v = Math.abs(s.cp) / 100;
  return (s.cp > 0 ? "+" : s.cp < 0 ? "\u2212" : "") + v.toFixed(v >= 10 ? 1 : 2);
}

/** White's winning chances, 0..100 (Lichess's formula). */
export function whiteWin(s: ScoreLike): number {
  if (s.mate) return s.mate > 0 ? 100 : 0;
  if (Math.abs(s.cp) >= MATE_CP) return s.cp > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * s.cp)) - 1);
}

/** Short form for the evaluation bar: "+0.3", "\u221212", "M4". */
export function shortScore(s: ScoreLike): string {
  if (s.mate) return "M" + Math.abs(s.mate);
  if (Math.abs(s.cp) >= MATE_CP) return "#";
  const v = Math.abs(s.cp) / 100;
  const digits = v.toFixed(v < 9.95 ? 1 : 0);
  return (digits === "0.0" ? "" : s.cp > 0 ? "+" : "\u2212") + digits;
}
