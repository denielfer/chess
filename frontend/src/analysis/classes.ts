// The kinds of move a review tells apart, best first. The marks are the usual ones of chess
// annotation; the look and the criteria (internal/engine/classify.go) are our own.
export interface MoveClass {
  id: string;
  label: string;
  /** Short mark for the board and the move list; "" for ordinary moves. */
  mark: string;
  /** What it means, as a sentence. */
  about: string;
  /** When the review gives it: the limits in internal/engine/classify.go, in words. */
  rule: string;
  bad?: boolean;
}

export const CLASSES: MoveClass[] = [
  { id: "brilliant", label: "Brilliant", mark: "!!", about: "A sacrifice that works.", rule: "Gives up material worth two pawns or more, does not get it straight back, and is as good as the best move." },
  { id: "great", label: "Great", mark: "!", about: "The only move that keeps the position.", rule: "Every other move is at least 10 points of winning chances worse." },
  { id: "best", label: "Best", mark: "\u2713", about: "The engine\u2019s choice.", rule: "The same move the engine would play." },
  { id: "excellent", label: "Excellent", mark: "", about: "As good as the best move.", rule: "Loses less than 2 points of winning chances." },
  { id: "good", label: "Good", mark: "", about: "Sound, though not the best.", rule: "Loses 2 to 5 points of winning chances." },
  { id: "book", label: "Book", mark: "B", about: "A known opening move.", rule: "Follows a line of the opening book." },
  { id: "forced", label: "Forced", mark: "\u25a1", about: "The only legal move.", rule: "There was nothing else to play." },
  { id: "inaccuracy", label: "Inaccuracy", mark: "?!", about: "Gives away a little.", bad: true, rule: "Loses 5 to 10 points of winning chances." },
  { id: "mistake", label: "Mistake", mark: "?", about: "Gives away a lot.", bad: true, rule: "Loses 10 to 15 points of winning chances." },
  { id: "miss", label: "Missed chance", mark: "\u00d7", about: "Lets the opponent off after their mistake.", bad: true, rule: "Loses 10 points or more right after the opponent did, but does not fall behind." },
  { id: "blunder", label: "Blunder", mark: "??", about: "Changes the course of the game.", bad: true, rule: "Loses 15 points of winning chances or more." },
];

const byId = new Map(CLASSES.map((c) => [c.id, c]));
export const classOf = (id: string | undefined): MoveClass | undefined => byId.get(id ?? "");
export const isBad = (id: string | undefined): boolean => !!classOf(id)?.bad;
/** True for a review made before the app told these kinds apart: nearly every game has one of them. */
export const outdated = (moves: { class: string }[]): boolean =>
  !moves.some((m) => ["brilliant", "great", "excellent", "book", "forced", "miss"].includes(m.class));
/** Worth a coloured mark in the move list. */
export const stands = (id: string | undefined): boolean => isBad(id) || id === "brilliant" || id === "great";
