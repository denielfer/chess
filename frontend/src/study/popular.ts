// How much each opening is played. The counts were made once, in December 2026, by the
// position each game reached, so another move order counts for the same opening.

/** Games since 2016 in the Lichess masters database, by the id of the opening. */
export const MASTERS = {
  total: 1077347,
  games: {
    sicilian: 215717,
    // Declined 71,858, Slav and Semi-Slav 45,498, Accepted 11,084.
    "queens-gambit": 128440,
    "ruy-lopez": 75616,
    english: 51345,
    french: 49429,
    "caro-kann": 48782,
    catalan: 39389,
    "kings-indian": 38608,
    "nimzo-indian": 34260,
    italian: 31767,
    london: 29065,
    pirc: 27593,
    reti: 17798,
    scotch: 9002,
    vienna: 3426,
    "kings-gambit": 1164,
  } as Record<string, number>,
};

/** The most played first. */
export const byUse = <T extends { id: string }>(openings: T[]): T[] =>
  [...openings].sort((a, b) => (MASTERS.games[b.id] ?? 0) - (MASTERS.games[a.id] ?? 0));

export interface CarlsenOpening {
  name: string;
  white: number;
  black: number;
  /** The lesson: an opening's id and, when only one line fits, the name of that line, of the side that chooses the opening. */
  opening: string;
  line?: string;
}

/** Magnus Carlsen's ten, most played first, from the games collected by PGN Mentor. */
export const CARLSEN: { total: number; openings: CarlsenOpening[] } = {
  total: 7817,
  openings: [
    { name: "Sicilian Defence", white: 687, black: 697, opening: "sicilian" },
    { name: "Ruy Lopez", white: 369, black: 372, opening: "ruy-lopez" },
    { name: "Queen's Gambit Declined", white: 338, black: 286, opening: "queens-gambit", line: "Against 2... e6: Exchange Variation" },
    { name: "English Opening", white: 356, black: 263, opening: "english" },
    { name: "Pirc and Modern Defence", white: 99, black: 210, opening: "pirc" },
    { name: "Slav and Semi-Slav", white: 157, black: 146, opening: "queens-gambit", line: "Against the Slav: 2... c6" },
    { name: "London System", white: 180, black: 101, opening: "london" },
    { name: "Italian Game", white: 108, black: 171, opening: "italian" },
    { name: "Nimzo-Indian Defence", white: 135, black: 125, opening: "nimzo-indian" },
    { name: "French Defence", white: 141, black: 117, opening: "french" },
  ],
};

const share = new Intl.NumberFormat("en", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const percent = (n: number): string => share.format(n);
