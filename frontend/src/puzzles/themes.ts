// Readable names for the Lichess theme tags.
const NAMES: Record<string, string> = {
  anastasiaMate: "Anastasia's mate",
  attackingF2F7: "Attack on f2 or f7",
  balestraMate: "Balestra's mate",
  blindSwineMate: "Blind swine mate",
  bodenMate: "Boden's mate",
  crushing: "Winning advantage",
  long: "Long puzzle",
  mate: "Checkmate",
  master: "From a master's game",
  masterVsMaster: "Master against master",
  morphysMate: "Morphy's mate",
  oneMove: "One-move puzzle",
  pillsburysMate: "Pillsbury's mate",
  queenRookEndgame: "Queen and rook endgame",
  short: "Short puzzle",
  superGM: "From a top grandmaster's game",
  swallowstailMate: "Swallow's tail mate",
  underPromotion: "Underpromotion",
  veryLong: "Very long puzzle",
  vukovicMate: "Vuković's mate",
  xRayAttack: "X-ray attack",
};

/** mateIn2 -> "Mate in 2", hangingPiece -> "Hanging piece". */
export function themeName(tag: string): string {
  if (Object.prototype.hasOwnProperty.call(NAMES, tag)) return NAMES[tag];
  const words = tag.replace(/([a-z])([A-Z0-9])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const themeOptions = (tags: string[]): { tag: string; name: string }[] =>
  [...new Set(tags)].map((tag) => ({ tag, name: themeName(tag) })).sort((a, b) => a.name.localeCompare(b.name));
