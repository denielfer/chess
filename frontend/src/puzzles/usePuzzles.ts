// Loading puzzles, recording results and the timers around the reducer.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { errorText, library, type PuzzleStats } from "../api";
import { toFilter, type Choice } from "./filter";
import { reduce, start, type Phase } from "./puzzle";

const DELAY: Partial<Record<Phase, number>> = { intro: 500, reply: 350, show: 700 };
const START_RATING = 1500; // only used if the stats cannot be read

interface Result { key: number; id: string; solved: boolean }
/** A puzzle of this session, for the strip of results. */
export interface Past { key: number; rating: number; solved: boolean }

export function usePuzzles(active: boolean, choice: Choice) {
  const [state, dispatch] = useReducer(reduce, null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [stats, setStats] = useState<PuzzleStats | null>(null);
  const [change, setChange] = useState<{ key: number; by: number } | null>(null);
  const [unsaved, setUnsaved] = useState("");
  const [themes, setThemes] = useState<string[]>([]);
  const [session, setSession] = useState<Past[]>([]);

  const lastStats = useRef<PuzzleStats | null>(null);
  const request = useRef(0); // number of the newest load; replies to older ones are dropped
  const recorded = useRef(0); // key of the last puzzle sent to RecordPuzzle
  const recording = useRef<Promise<void>>(Promise.resolve()); // never rejects
  const waiting = useRef<Result[]>([]); // not saved yet, the oldest first
  const started = useRef(false);

  const applyStats = (s: PuzzleStats) => {
    lastStats.current = s;
    setStats(s);
  };

  const load = useCallback(async (c: Choice) => {
    const key = ++request.current;
    setLoading(true);
    setLoadError("");
    try {
      await recording.current; // so that the next puzzle is chosen with the new rating
      if (!lastStats.current) await library.PuzzleStats().then(applyStats, () => {});
      if (key !== request.current) return;
      const puzzle = await library.NextPuzzle(toFilter(c, lastStats.current?.rating ?? START_RATING));
      if (key !== request.current) return;
      dispatch({ type: "load", state: start(puzzle, key) });
    } catch (e) {
      if (key === request.current) setLoadError(errorText(e));
    } finally {
      if (key === request.current) setLoading(false);
    }
  }, []);

  // The refs keep StrictMode's second run from fetching or recording again.
  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    void load(choice);
    library.PuzzleThemes().then((t) => setThemes(t ?? []), () => {});
  }, [active, choice, load]);

  /** Saves every result that waits, also those that could not be saved before. */
  const record = useCallback(() => {
    setUnsaved("");
    recording.current = recording.current.then(async () => {
      let problem = "";
      for (const r of [...waiting.current]) {
        try {
          const before = lastStats.current;
          const after = await library.RecordPuzzle(r.id, r.solved);
          waiting.current = waiting.current.filter((w) => w !== r);
          applyStats(after);
          if (before) setChange({ key: r.key, by: after.rating - before.rating });
        } catch (e) {
          problem = errorText(e);
        }
      }
      setUnsaved(problem);
    });
  }, []);

  const key = state?.key ?? 0;
  const id = state?.puzzle.id ?? "";
  const rating = state?.puzzle.rating ?? 0;
  const result = state?.result ?? null;
  useEffect(() => {
    if (result === null || recorded.current === key) return;
    recorded.current = key;
    waiting.current.push({ key, id, solved: result });
    record();
    setSession((s) => [...s, { key, rating, solved: result }]);
  }, [key, id, rating, result, record]);

  // Automatic moves. They wait while the page is hidden or another puzzle is on its way.
  const ply = state?.line.length ?? 0;
  const delay = state && DELAY[state.phase];
  useEffect(() => {
    if (!delay || !active || loading) return;
    const t = setTimeout(() => dispatch({ type: "tick", key, ply }), delay);
    return () => clearTimeout(t);
  }, [delay, key, ply, active, loading]);

  return {
    state, dispatch, load, loading, loadError, stats, themes, session,
    /** Rating change made by the puzzle on screen. */
    change: change && change.key === key ? change.by : null,
    unsaved,
    saveAgain: record,
  };
}
