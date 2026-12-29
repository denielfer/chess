// What the user asked for (kept in localStorage) and how it becomes a PuzzleFilter.
import type { PuzzleFilter } from "../api";

export const DIFFICULTIES = [
  ["mine", "Around my rating"],
  ["easier", "Easier"],
  ["harder", "Harder"],
  ["custom", "Choose ratings"],
] as const;
export type Difficulty = (typeof DIFFICULTIES)[number][0];

export interface Choice {
  difficulty: Difficulty;
  min: number;
  max: number;
  theme: string;
}

export const LOWEST = 400;
export const HIGHEST = 3000;
export const DEFAULT_CHOICE: Choice = { difficulty: "mine", min: 1200, max: 1600, theme: "" };

/** Says what is wrong with a range, or null when it is fine. */
export function rangeProblem(min: number, max: number): string | null {
  const ok = (n: number) => Number.isInteger(n) && n >= LOWEST && n <= HIGHEST;
  if (!ok(min) || !ok(max)) return `Ratings go from ${LOWEST} to ${HIGHEST}.`;
  if (min > max) return "The lowest rating must not be above the highest.";
  return null;
}

/** Reads the stored text; anything unusable falls back to the default. */
export function parseChoice(text: string | null): Choice {
  try {
    const v = JSON.parse(text ?? "");
    const difficulty = DIFFICULTIES.some(([d]) => d === v.difficulty) ? v.difficulty : DEFAULT_CHOICE.difficulty;
    const range = rangeProblem(v.min, v.max) ? DEFAULT_CHOICE : v;
    const theme = typeof v.theme === "string" ? v.theme : "";
    return { difficulty, min: range.min, max: range.max, theme };
  } catch {
    return DEFAULT_CHOICE;
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function toFilter(c: Choice, rating: number): PuzzleFilter {
  // Only a range of one's own is strict. A rare theme may have nothing in the others, but close to them.
  const range = (lo: number, hi: number) => ({ minRating: lo, maxRating: hi, theme: c.theme, widen: c.difficulty !== "custom" });
  switch (c.difficulty) {
    case "mine":
      return range(0, 0);
    // The clamps keep a usable range for ratings at either end of the scale.
    case "easier":
      return range(clamp(rating - 500, LOWEST, HIGHEST - 350), clamp(rating - 150, LOWEST + 200, HIGHEST));
    case "harder":
      return range(clamp(rating + 150, LOWEST, HIGHEST - 400), clamp(rating + 500, LOWEST + 350, HIGHEST));
    case "custom":
      return range(c.min, c.max);
  }
}
