// A hint in a training game: the engine's top move at the depth of the checks.
import { useEffect, useState } from "react";
import { errorText } from "../api";
import { useLive } from "../shared/useLive";
import { DEEP } from "./liveCheck";

/** From this depth on, a hint shows the best move so far while the engine looks deeper. */
const FIRST_HINT = 18;

interface Asked {
  /** The moves of the position it was asked for: it ends with the next move. */
  at: string[];
  /** The move once it is found. */
  move: string;
  /** Why there is none. */
  error: string;
}

/**
 * What the player asked for. It stands apart from the search because the checks of the moves,
 * which make way for the search, may already know the answer.
 */
export function useHintRequest(moves: string[], possible: boolean) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const current = possible && asked?.at === moves ? asked : null;
  return {
    asked: current,
    /** The player waits for it. */
    seeking: !!current && !current.move && !current.error,
    canAsk: possible && (!current || !!current.error),
    ask: () => setAsked({ at: moves, move: "", error: "" }),
    settle: (move: string, error: string) => setAsked({ at: moves, move, error }),
  };
}

interface Search {
  active: boolean;
  startFen: string;
  moves: string[];
  /** The top move, when a check has found it already. */
  known: string;
}

/** Looks for the hint asked for. Returns the move to show so far, and the depth reached. */
export function useHintSearch({ asked, seeking, settle }: ReturnType<typeof useHintRequest>, { active, startFen, moves, known }: Search) {
  const { update, error } = useLive({ enabled: active && seeking && !known, startFen, moves, multiPv: 1, ...DEEP });
  const top = update && (update.done || update.depth >= FIRST_HINT) ? update.lines?.[0]?.pv?.[0] ?? "" : "";
  const move = known || (update?.done ? top : "");
  const failure = error ? errorText(error) : update?.done ? "The engine found no move." : "";
  // The first answer stays.
  useEffect(() => {
    if (seeking && (move || failure)) settle(move, move ? "" : failure);
  }, [seeking, move, failure]);
  return { move: asked?.move || top, depth: update?.depth ?? 0 };
}
