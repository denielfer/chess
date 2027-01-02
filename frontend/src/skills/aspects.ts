// What each aspect of an assessment is called, what it measures, what it found and how to train it.
import type { Assessment, Game, GameSummary, SkillRating } from "../api";
import { fullMoves, kindOf, opponentOf } from "../games/list";
import { fenBefore, lineToSan, turnOf } from "../shared/chess";

export type Training = { to: "study"; mode: "convert" | "hold" | "opening"; label: string } | { to: "puzzles"; theme: string; label: string };

interface About {
  name: string;
  /** What is measured, in one sentence. */
  what: string;
  /** What to work on. */
  advice: string;
  training?: Training;
}

/** By the names of package skills. */
export const ABOUT: Record<string, About> = {
  overall: { name: "Overall", what: "All your moves once the opening book ends.", advice: "" },
  opening: {
    name: "Opening",
    what: "Your moves 4 to 12, those of the opening book included.",
    advice: "Know a few lines well, and the plan that comes after them.",
    training: { to: "study", mode: "opening", label: "Play on from an opening" },
  },
  hanging: {
    name: "Hanging pieces",
    what: "How often a move leaves material that can be taken at once.",
    advice: "Before each move, look at what your opponent could take after it.",
    training: { to: "puzzles", theme: "hangingPiece", label: "Puzzles: hanging pieces" },
  },
  punishing: {
    name: "Punishing mistakes",
    what: "Your answer right after a mistake of your opponent.",
    advice: "When a move surprises you, ask what it stopped defending.",
    training: { to: "puzzles", theme: "crushing", label: "Puzzles: winning advantage" },
  },
  positional: {
    name: "Quiet positions",
    what: "Middlegame positions with nothing to take and no check.",
    advice: "With nothing to calculate, improve your worst piece and ask what your opponent wants.",
    training: { to: "puzzles", theme: "quietMove", label: "Puzzles: quiet moves" },
  },
  pawns: {
    name: "Pawn moves",
    what: "How good your pawn moves are. It does not judge the pawn structure as a whole.",
    advice: "A pawn never goes back: before you push one, look at the squares it stops guarding.",
  },
  king: {
    name: "King under fire",
    what: "Positions where at least two enemy pieces, with a queen on the board, aim at your king.",
    advice: "Trade the attackers, above all the queen, and do not open lines to your king.",
    training: { to: "puzzles", theme: "defensiveMove", label: "Puzzles: defence" },
  },
  converting: {
    name: "Converting an advantage",
    what: "Positions where you are clearly better: a winning chance of 70% or more.",
    advice: "Ahead, stop your opponent's ideas first and trade pieces, not pawns.",
    training: { to: "study", mode: "convert", label: "Convert positions" },
  },
  holding: {
    name: "Holding a worse position",
    what: "Positions where you are worse but still in the game: a winning chance of 10 to 40%.",
    advice: "Behind, set a problem with every move and keep the pieces that can give you play.",
    training: { to: "study", mode: "hold", label: "Hold positions" },
  },
  endgame: {
    name: "Endgame",
    what: "No queens and at most six other pieces on the board, or two pieces in all.",
    advice: "Bring your king to the centre and make a passed pawn before anything else.",
    training: { to: "puzzles", theme: "endgame", label: "Puzzles: endgame" },
  },
};

export const nameOf = (aspect: string): string => ABOUT[aspect]?.name ?? aspect;

const many = (n: number, one: string, more = one + "s") => `${n} ${n === 1 ? one : more}`;

/** What happened in the games, as a count; "" when the aspect has nothing to count. */
export function factOf(r: SkillRating): string {
  if (!r.chances) return "";
  switch (r.aspect) {
    case "hanging": return `${many(r.chances, "time")} in ${many(r.games, "game")}.`;
    case "punishing": return `${r.kept} of ${many(r.chances, "mistake")} punished.`;
    case "converting": return `${r.kept} of ${many(r.chances, "winning game")} won.`;
    case "holding": return `${r.kept} of ${many(r.chances, "lost game")} saved.`;
  }
  return "";
}

/** How the moves of an aspect compare with the usual ones of the player's own level. */
export function costText(r: SkillRating): string {
  const points = Math.abs(r.cost).toFixed(1);
  if (Math.abs(r.cost) < 0.5) return "About what is usual at your level.";
  return r.cost > 0
    ? `In each game with such moves, they cost you ${points} points of winning chance more than usual at your level.`
    : `In each game with such moves, they cost you ${points} points of winning chance less than usual at your level.`;
}

export const ratingText = (r: SkillRating): string =>
  r.state === "rated" ? `${r.elo}` : r.state === "few" ? "Few data" : "Not rated";

export const ratingOf = (a: Assessment, aspect: string): SkillRating | undefined => a.aspects?.find((r) => r.aspect === aspect);

/** The change since an older assessment, or null when one of them has no rating. Less than half of the
 *  uncertainty is no change worth naming. */
export function changeOf(now: SkillRating, before: SkillRating | undefined): number | null {
  if (now.state !== "rated" || before?.state !== "rated") return null;
  const by = now.elo - before.elo;
  return Math.abs(by) * 2 < now.high - now.low ? 0 : by;
}

/** Whether any aspect could be compared with the rest of the game. */
export const compared = (a: Assessment): boolean => !!a.aspects?.some((r) => r.aspect !== "overall" && r.state === "rated");

/** The aspect that costs most among those that are not clear weaknesses; only a hint. */
export function costliest(a: Assessment): SkillRating | undefined {
  return a.aspects
    ?.filter((r) => r.aspect !== "overall" && r.state === "rated" && r.cost >= 0.5 && !a.weakest?.includes(r.aspect))
    .sort((x, y) => y.cost * y.games - x.cost * x.games)[0];
}

/** Everything of an assessment as text, to paste in a conversation. Games are optional: only those at hand. */
export function discussionText(a: Assessment, games: Map<string, Game>): string {
  const lines = [
    `Chess assessment of my last ${many(a.gameIds?.length ?? 0, "game")}, made on ${a.madeAt.slice(0, 10)}.`,
    `Result: ${a.won} won, ${a.drawn} drawn, ${a.lost} lost.`,
    "",
    "How to read it: each aspect of my play has an estimated rating on the Lichess rapid scale and the range that holds it in 80% of the cases.",
    "Cost is the winning chance (0 to 100) given away, in each game with such moves, beyond what is usual at my overall level; negative is better than usual.",
    "My games are mostly against a weakened engine and without a clock, and the players I am compared with had one. Small differences between aspects mean nothing: look at the ranges.",
    "",
    ...(a.aspects ?? []).map((r) => {
      const rating = r.state === "rated" ? `${r.elo} (${r.low} to ${r.high})` : ratingText(r);
      return [`- ${nameOf(r.aspect)}: ${rating}, ${many(r.moves, "move")} in ${many(r.games, "game")}${r.state === "few" ? "" : `, cost ${r.cost.toFixed(1)}`}.`, factOf(r), ABOUT[r.aspect]?.what].filter(Boolean).join(" ");
    }),
    "",
    a.weakest?.length
      ? `Clearly below the rest of my play: ${a.weakest.map(nameOf).join(", ")}.`
      : compared(a) ? "No aspect is clearly below the rest of my play." : "There is not enough to compare the aspects with each other.",
  ];
  const seen = new Set<string>();
  const moves: string[] = [];
  for (const r of a.aspects ?? []) {
    for (const e of r.examples ?? []) {
      const g = games.get(e.gameId);
      const key = `${e.gameId}/${e.ply}`;
      if (!g || r.aspect === "overall" || seen.has(key)) continue;
      seen.add(key);
      const fen = fenBefore(g.startFen, g.moves ?? [], e.ply);
      const [played, best] = [e.move, e.best].map((m) => (m ? lineToSan(fen, [m])[0] : ""));
      moves.push(`- ${nameOf(r.aspect)}: ${fen}, ${turnOf(fen)} (me) played ${played}${best && best !== played ? `, the engine prefers ${best}` : ""}. Winning chance ${Math.round(e.before)}% to ${Math.round(e.after)}%.`);
    }
  }
  if (moves.length) lines.push("", "Moves that cost the most (position as FEN):", ...moves);
  lines.push("", "Help me understand what these results say about how I play and what to train first. Check any concrete line with an engine before you trust it.");
  return lines.join("\n");
}

/** "Against Club 1400, lost in 32 moves" */
export function gameText(g: Pick<GameSummary, "playerColor" | "white" | "black" | "result">, plies: number): string {
  const kind = kindOf(g);
  return `Against ${opponentOf(g) || "nobody"}, ${kind === "draw" ? "drawn" : kind} in ${many(fullMoves(plies), "move")}`;
}
