// What the user chose for the live engine, remembered until they change it.

export const LIMITS = {
  endless: { label: "Until stopped", depth: 0, moveTimeMs: 0 },
  d24: { label: "Depth 24", depth: 24, moveTimeMs: 0 },
  d32: { label: "Depth 32", depth: 32, moveTimeMs: 0 },
  s5: { label: "5 seconds", depth: 0, moveTimeMs: 5000 },
};
export type LimitId = keyof typeof LIMITS;
/** How many lines the engine can show. */
export const LINES = [1, 2, 3, 4, 5];

export interface EngineOptions { on: boolean; lines: number; limit: LimitId; arrows: boolean }

export const DEFAULT_ENGINE: EngineOptions = { on: true, lines: 3, limit: "d24", arrows: true };

/** Reads remembered options; anything missing or odd falls back to the default. */
export function parseEngine(raw: string | null): EngineOptions {
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "");
    if (parsed && typeof parsed === "object") v = parsed as Record<string, unknown>;
  } catch {
    // Nothing remembered, or not ours.
  }
  const d = DEFAULT_ENGINE;
  const flag = (x: unknown, fallback: boolean) => (typeof x === "boolean" ? x : fallback);
  return {
    on: flag(v.on, d.on),
    lines: LINES.find((n) => n === v.lines) ?? d.lines,
    limit: (Object.keys(LIMITS) as LimitId[]).find((id) => id === v.limit) ?? d.limit,
    arrows: flag(v.arrows, d.arrows),
  };
}

const KEY = "chess.analysis.engine";

export function readEngine(): EngineOptions {
  try {
    return parseEngine(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_ENGINE;
  }
}

export function saveEngine(o: EngineOptions): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch { /* it still holds until the app closes */ }
}
