// Checks every move of a training game while it goes on, so that the kind of a move is known
// right after it is played and the whole check is ready when the game stops.
import { useEffect, useRef, useState } from "react";
import { errorText, type GameReview, type MoveReview, type PositionEval } from "../api";
import { useReview, type ReviewJob } from "../analysis/useReview";
import type { End } from "../play/game";
import { turnOf, type Color } from "../shared/chess";
import { whiteWin } from "../shared/score";

/** What is known about one move: the positions around it and its kind. */
export interface Check {
  move: MoveReview;
  before: PositionEval;
  after: PositionEval;
}

/** A first look, so that the mark of a move does not keep the player waiting. */
const QUICK = { depth: 0, moveTimeMs: 250 };
/** The look that counts, also for a hint. Without a time limit, or a stuck engine would not be replaced. */
export const DEEP = { depth: 24, moveTimeMs: 0 };

/** Names a move by all that led to it, so that a move taken back and played again is known at once. */
export const keyOf = (startFen: string, moves: string[], ply: number): string => [startFen, ...moves.slice(0, ply + 1)].join(" ");

/** The move together with the one before it: a missed chance is only one after a slip. */
export function windowOf(fens: string[], moves: string[], ply: number): Pick<ReviewJob, "startFen" | "moves"> {
  const from = Math.max(0, ply - 1);
  return { startFen: fens[from], moves: moves.slice(from, ply + 1) };
}

/** The last move of a review of one or two moves; null when something is missing. */
export function checkFrom(r: GameReview): Check | null {
  const move = r.moves?.[r.moves.length - 1];
  const [before, after] = r.positions?.slice(-2) ?? [];
  return move && before && after ? { move, before, after } : null;
}

/**
 * The review of the whole game. A single move does not show that a position came up for the
 * third time, or that fifty moves went by, so for such an end the last move is judged here.
 */
export function assemble(checks: Check[], startFen: string, end: End | null): GameReview {
  const last = checks[checks.length - 1];
  const positions = [...checks.map((c) => c.before), last.after];
  const moves = checks.map((c, ply) => ({ ...c.move, ply }));
  if (end?.reason === "threefold repetition" || end?.reason === "fifty-move rule") {
    const white = (turnOf(startFen) === "white") === (moves.length % 2 === 1);
    const win = whiteWin(last.before.score);
    const winLoss = Math.max(0, (white ? win : 100 - win) - 50);
    const kind = winLoss >= 15 ? "blunder" : winLoss >= 10 ? "mistake" : winLoss >= 5 ? "inaccuracy" : last.move.class;
    moves[moves.length - 1] = { ...moves[moves.length - 1], winLoss, class: kind };
    positions[positions.length - 1] = { ...last.after, score: { cp: 0, mate: 0 } };
  }
  return { positions, moves, whiteAccuracy: 0, blackAccuracy: 0, opening: "" };
}

/** What is known of a move so far: nothing, a first look or the deep one. */
export type Stage = 0 | 1 | 2;

/**
 * What to check next, or null. Every move gets a quick look first, starting with the learner's
 * latest, whose mark they are waiting for. Then the deep looks, from the newest move back: what
 * the engine finds about a position also serves the moves next to it. Those can be left out.
 */
export function nextCheck(stages: Stage[], fens: string[], side: Color, withDeep = true): { ply: number; deep: boolean } | null {
  for (let i = stages.length - 1; i >= 0; i--) if (!stages[i] && turnOf(fens[i]) === side) return { ply: i, deep: false };
  const quick = stages.lastIndexOf(0);
  if (quick >= 0) return { ply: quick, deep: false };
  const deep = withDeep ? stages.lastIndexOf(1) : -1;
  return deep >= 0 ? { ply: deep, deep: true } : null;
}

interface Known { check: Check; stage: Stage }
interface Running { req: ReviewJob; key: string; deep: boolean }
let jobs = 0;

/**
 * The checks of the moves, undefined while there is none, and how many of them are deep. One
 * search at a time. The deep ones rest while the opponent thinks, or they would weaken it.
 */
export function useLiveCheck(on: boolean, opponentThinks: boolean, fens: string[], moves: string[], side: Color) {
  const known = useRef(new Map<string, Known>());
  const [job, setJob] = useState<Running | null>(null);
  /** The moves at which a check failed; the next move tries again. */
  const [failed, setFailed] = useState<{ at: string[]; why: string } | null>(null);
  const failure = failed?.at === moves ? failed.why : "";
  const keys = moves.map((_, ply) => keyOf(fens[0], moves, ply));
  const found = keys.map((k) => known.current.get(k));
  const stages = found.map((k) => k?.stage ?? 0);
  const next = nextCheck(stages, fens, side, !opponentThinks);
  // A deep look makes way for a new move and for the opponent, and ends when its move was taken back.
  const free = !job || (job.deep && (!next?.deep || !keys.includes(job.key)));

  useEffect(() => {
    if (!on) setJob(null);
    else if (free && next && !failure) {
      setJob({
        req: { id: `training-${Date.now().toString(36)}-${++jobs}`, ...windowOf(fens, moves, next.ply), ...(next.deep ? DEEP : QUICK) },
        key: keys[next.ply],
        deep: next.deep,
      });
    } else if (free && job) setJob(null);
  }, [on, free, job, next?.ply, next?.deep, moves, failure]);

  useReview(job?.req ?? null, (req, data, error) => {
    if (job?.req !== req) return;
    const check = data && checkFrom(data);
    if (check) known.current.set(job.key, { check, stage: job.deep ? 2 : 1 });
    else setFailed({ at: moves, why: errorText(error || "The check was interrupted.") });
    setJob(null);
  });

  return { checks: found.map((k) => k?.check), deep: stages.filter((s) => s === 2).length, failure, retry: () => setFailed(null) };
}
