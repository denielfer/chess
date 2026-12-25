// The only door to the backend: services, types and events.
import { Events } from "@wailsio/runtime";
import * as engine from "../bindings/chess/internal/engine/service";
import * as library from "../bindings/chess/internal/library/service";
import type { AnalysisUpdate, ReviewProgress } from "../bindings/chess/internal/model/models";

export { engine, library };
export type * from "../bindings/chess/internal/model/models";

/** Both return the function that stops listening. */
export const onAnalysis = (f: (u: AnalysisUpdate) => void): (() => void) =>
  Events.On("analysis", (e) => f(e.data));
export const onReview = (f: (u: ReviewProgress) => void): (() => void) =>
  Events.On("review", (e) => f(e.data));

/** Backend messages follow Go style (lowercase start); show them as sentences. */
export const errorText = (e: unknown): string => {
  const s = e instanceof Error ? e.message : String(e);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
