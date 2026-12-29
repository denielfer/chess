import { useEffect, useState } from "react";
import { engine, errorText, onAnalysis, type AnalysisUpdate } from "../api";
import { inOrder } from "./queue";

let counter = 0;
const newSession = () => `analysis-${Date.now().toString(36)}-${++counter}`;

export interface LiveInput {
  enabled: boolean;
  startFen: string;
  moves: string[];
  multiPv: number;
  depth: number;
  moveTimeMs: number;
}

/** Live analysis of one position. The update returned always belongs to the current input. */
export function useLive(p: LiveInput): { update: AnalysisUpdate | null; error: string } {
  const key = [p.startFen, p.moves.join(" "), p.multiPv, p.depth, p.moveTimeMs].join("|");
  const [state, setState] = useState<{ key: string; update: AnalysisUpdate | null; error: string }>();

  useEffect(() => {
    if (!p.enabled) return;
    const sessionId = newSession();
    let live = true;
    let started = false;
    const off = onAnalysis((u) => {
      if (live && u.sessionId === sessionId) setState({ key, update: u, error: u.error });
    });
    const timer = setTimeout(() => {
      inOrder(() => {
        if (!live) return;
        started = true;
        const { startFen, moves, multiPv, depth, moveTimeMs } = p;
        return engine.StartAnalysis({ sessionId, startFen, moves, multiPv, depth, moveTimeMs }).catch((e) => {
          if (live) setState({ key, update: null, error: errorText(e) });
        });
      });
    }, 80);
    return () => {
      live = false;
      clearTimeout(timer);
      off();
      setState((s) => (s?.error ? undefined : s)); // the next attempt starts clean
      inOrder(() => (started ? engine.StopAnalysis() : undefined));
    };
  }, [p.enabled, key]);

  return p.enabled && state?.key === key ? state : { update: null, error: "" };
}
