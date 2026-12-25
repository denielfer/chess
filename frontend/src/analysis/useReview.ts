import { useEffect, useRef, useState } from "react";
import { engine, errorText, onReview, type GameReview } from "../api";
import { inOrder } from "../shared/queue";

export interface ReviewJob {
  id: string;
  startFen: string;
  moves: string[];
  moveTimeMs: number;
  depth: number;
}

/**
 * Runs one review at a time. Changing or clearing the job cancels the running one, and
 * events of any other review are ignored.
 */
export function useReview(job: ReviewJob | null, onDone: (job: ReviewJob, r: GameReview | null, error: string) => void) {
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!job) return;
    let live = true;
    let started = false;
    setProgress({ done: 0, total: job.moves.length + 1 });
    const finish = (r: GameReview | null, error: string) => {
      if (!live) return;
      live = false;
      done.current(job, r, error);
    };
    const off = onReview((u) => {
      if (!live || u.id !== job.id) return;
      if (!u.finished) setProgress({ done: u.done, total: u.total });
      else if (u.cancelled) finish(null, "");
      else if (u.error || !u.review) finish(null, u.error || "The review ended without a result.");
      else finish(u.review, "");
    });
    inOrder(() => {
      if (!live) return;
      started = true;
      return engine.StartReview(job).catch((e) => finish(null, errorText(e)));
    });
    return () => {
      const running = live;
      live = false;
      off();
      if (running) inOrder(() => (started ? engine.CancelReview() : undefined));
    };
  }, [job]);

  return progress;
}
