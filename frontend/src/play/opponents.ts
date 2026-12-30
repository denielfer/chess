// What the list of opponents says about each one, without any UI.
import type { GameSummary, Preset } from "../api";
import { outcomeOf } from "./game";

/** The stored descriptions of these are about the engine's rating. */
const MANNER: Record<string, string> = {
  casual: "Sensible moves, with a slip now and then.",
  "club-1400": "An average club player, mistakes included.",
  "club-1700": "Punishes simple mistakes.",
  "expert-2000": "Solid, with few easy chances.",
  "master-2300": "Strong in every phase of the game.",
  "grandmaster-2700": "Hardly ever wrong, and uses all your slips.",
  "elite-3100": "Beyond any human player.",
};

/** How an opponent plays, in a line. "" when its maker did not say. */
export const mannerOf = (p: Preset): string => (p.builtIn && MANNER[p.id]) || p.description;

export interface Tally { won: number; drawn: number; lost: number }

/** The player's results against each opponent, by the opponent's id. */
export function tallyOf(games: Pick<GameSummary, "presetId" | "playerColor" | "result">[]): Map<string, Tally> {
  const all = new Map<string, Tally>();
  for (const g of games) {
    const outcome = outcomeOf(g.result, g.playerColor);
    if (!g.presetId || !outcome) continue;
    const t = all.get(g.presetId) ?? { won: 0, drawn: 0, lost: 0 };
    t[outcome]++;
    all.set(g.presetId, t);
  }
  return all;
}
