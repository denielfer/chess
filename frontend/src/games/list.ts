// The game list without the screen: how a row reads, filters, order and totals.
import type { Game, GameSummary } from "../api";
import type { PgnInfo } from "../shared/chess";

export type Kind = "won" | "lost" | "draw" | "unfinished" | "imported";
export type ResultFilter = "all" | Kind;
/** "" as the opponent means all of them. */
export interface Filter { text: string; opponent: string; result: ResultFilter }

export type SortKey = "date" | "moves" | "accuracy";
/** down: the newest, the longest or the most accurate game first. */
export interface Sort { key: SortKey; down: boolean }

/** The game from the player's side. Imported games have no player. */
export function kindOf(g: Pick<GameSummary, "playerColor" | "result">): Kind {
  if (g.playerColor !== "white" && g.playerColor !== "black") return "imported";
  if (g.result === "1/2-1/2") return "draw";
  if (g.result === "1-0") return g.playerColor === "white" ? "won" : "lost";
  if (g.result === "0-1") return g.playerColor === "black" ? "won" : "lost";
  return "unfinished";
}

export function resultText(g: Pick<GameSummary, "playerColor" | "result">): string {
  const kind = kindOf(g);
  if (kind !== "imported") return { won: "Won", lost: "Lost", draw: "Draw", unfinished: "Unfinished" }[kind];
  return { "1-0": "White won", "0-1": "Black won", "1/2-1/2": "Draw" }[g.result] ?? "No result";
}

/** The other player of a game of one's own; "" for an imported game. */
export const opponentOf = (g: Pick<GameSummary, "playerColor" | "white" | "black">): string =>
  g.playerColor === "white" ? g.black : g.playerColor === "black" ? g.white : "";

/** Every opponent once, by name, with numbers in their own order. */
export const opponentsOf = (games: GameSummary[]): string[] =>
  [...new Set(games.map(opponentOf))].filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

/** The player's accuracy or, in an imported game, White's and Black's; null for a side that has not moved. Empty before a review. */
export function accuraciesOf(g: GameSummary): (number | null)[] {
  if (!g.reviewed) return [];
  const [white, black] = [g.whiteAccuracy, g.blackAccuracy].map((a) => (a < 0 ? null : a));
  if (g.playerColor === "white") return [white];
  return g.playerColor === "black" ? [black] : [white, black];
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every word must appear in the names or the reason; accents and case do not matter. */
export function filterGames(games: GameSummary[], { text, opponent, result }: Filter): GameSummary[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length && !opponent && result === "all") return games;
  return games.filter((g) => {
    if (result !== "all" && kindOf(g) !== result) return false;
    if (opponent && opponentOf(g) !== opponent) return false;
    if (!words.length) return true;
    const hay = plain(`${g.white} ${g.black} ${g.reason}`);
    return words.every((w) => hay.includes(w));
  });
}

/** What a click on a heading asks for: another column starts from the top, the same one turns round. */
export const nextSort = (now: Sort, key: SortKey): Sort => ({ key, down: now.key === key ? !now.down : true });

/** Expects the newest game first, and keeps that order between equals. Games without an accuracy come last in both directions. */
export function sortGames(games: GameSummary[], { key, down }: Sort): GameSummary[] {
  if (key === "date") return down ? games : [...games].reverse();
  const value = (g: GameSummary) => (key === "moves" ? g.moveCount : accuraciesOf(g).find((a): a is number => a !== null));
  return [...games].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined);
    return down ? y - x : x - y;
  });
}

export function totals(games: GameSummary[]): Record<Kind, number> {
  const t: Record<Kind, number> = { won: 0, lost: 0, draw: 0, unfinished: 0, imported: 0 };
  for (const g of games) t[kindOf(g)]++;
  return t;
}

export const fullMoves = (plies: number): number => Math.ceil(plies / 2);

/** Date in the user's locale; "" when missing. */
export function dateText(iso: string, format: Intl.DateTimeFormat): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) || d.getUTCFullYear() <= 1 ? "" : format.format(d);
}

/** A game to store from a pasted PGN. Uses the PGN's date when it is complete. */
export function importedGame(p: PgnInfo, pgn: string, now: Date): Game {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(p.date ?? "") ? new Date(p.date + "T12:00:00Z") : now;
  return {
    id: "",
    white: p.white,
    black: p.black,
    playerColor: "",
    presetId: "",
    result: ["1-0", "0-1", "1/2-1/2"].includes(p.result) ? p.result : "*",
    reason: "",
    playedAt: (Number.isNaN(d.getTime()) ? now : d).toISOString(),
    timeControl: { initialMs: 0, incrementMs: 0 },
    startFen: p.startFen,
    moves: p.moves,
    pgn: pgn.trim(),
    review: null,
  };
}
