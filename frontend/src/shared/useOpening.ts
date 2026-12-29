import { useEffect, useState } from "react";
import { engine } from "../api";

/** Longer than any line of the opening book. */
const PLIES = 40;

/** The name of the opening these moves went through, "" while it has none. */
export function useOpening(startFen: string, moves: string[]): string {
  const [name, setName] = useState("");
  const first = moves.slice(0, PLIES).join(" ");
  useEffect(() => {
    let live = true;
    engine.Opening(startFen, first ? first.split(" ") : []).then((n) => { if (live) setName(n); }, () => undefined);
    return () => { live = false; };
  }, [startFen, first]);
  return name;
}
