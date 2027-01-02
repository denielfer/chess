// The engine and the timer around the explore reducer.
import { useEffect, useMemo, useReducer } from "react";
import { replay } from "../shared/chess";
import { useLive } from "../shared/useLive";
import { DEEP } from "../study/liveCheck";
import { question, reduceExplore } from "./explore";
import { expectedMove, type PuzzleState } from "./puzzle";
import { explain, storyOfEnd } from "./why";

/** Between the moves of an answer that plays itself. */
const STEP = 900;
/** An explanation does not need the full depth, and a few positions take half a minute to get there. */
const WHY = { ...DEEP, moveTimeMs: 5000 };
const NONE: string[] = [];

/** It searches where the analysis does, not where the opponents do, so that a game on the Play page goes on undisturbed. */
export function useExplore(active: boolean, puzzle: PuzzleState | null) {
  const [stored, dispatch] = useReducer(reduceExplore, null);
  // The next puzzle ends it.
  const explore = stored && stored.key === puzzle?.key ? stored : null;
  const game = useMemo(() => explore && replay(explore.start, explore.line), [explore?.start, explore?.line]);
  const asked = question(explore, game);
  const { update, error } = useLive({ enabled: active && !!asked, startFen: explore?.start ?? "", moves: asked ?? NONE, multiPv: 1, ...(explore?.mode === "why" ? WHY : DEEP) });
  const top = update?.done ? update.lines?.[0] : undefined;
  const pv = top?.pv?.length ? top.pv : null;
  const hidden = puzzle && puzzle.phase !== "done" ? expectedMove(puzzle) : null;

  useEffect(() => {
    if (!explore || explore.mode !== "why" || explore.story) return;
    const { line, start, solver } = explore;
    const story = storyOfEnd(start, line[0]) ?? (asked && top && pv ? explain(start, line[0], top.score, pv, solver, hidden) : null);
    if (story) dispatch({ type: "story", line, story });
  }, [explore, asked, top, pv, hidden]);

  useEffect(() => {
    if (explore?.mode === "play" && asked && top && pv) dispatch({ type: "reply", line: asked, uci: pv[0], score: top.score });
  }, [explore?.mode, asked, top, pv]);

  const waits = active && explore?.mode === "why" && explore.follow && explore.view < explore.line.length;
  useEffect(() => {
    if (!waits || !explore) return;
    const { line, view } = explore;
    const t = setTimeout(() => dispatch({ type: "follow", line, view }), STEP);
    return () => clearTimeout(t);
  }, [waits, explore?.line, explore?.view]);

  return {
    explore, game, dispatch,
    depth: asked ? update?.depth ?? 0 : 0,
    failure: !asked ? "" : error || (update?.done && !pv ? "The engine found no move." : ""),
  };
}
