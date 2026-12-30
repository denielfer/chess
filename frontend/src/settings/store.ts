// The settings and their only way to the disk. With one way for each page, an old copy could land over a newer one.
import type { Settings } from "../api";
import { createSaver } from "./saver";

export type Save = { state: "idle" | "saving" | "saved" } | { state: "failed"; error: unknown };

export interface StoreEvents {
  /** What all the pages use from now on, saved or not. */
  onUse: (s: Settings) => void;
  onSave: (s: Save) => void;
}

export type SettingsStore = ReturnType<typeof createStore>;

export function createStore(first: Settings, write: (s: Settings) => Promise<Settings>, on: StoreEvents) {
  let newest = first;
  const saver = createSaver<Settings>(write, {
    onSaving: () => on.onSave({ state: "saving" }),
    onSaved: (saved, latest) => {
      if (!latest) return;
      newest = saved;
      on.onUse(saved);
      on.onSave({ state: "saved" });
    },
    onError: (error) => on.onSave({ state: "failed", error }),
  });
  return {
    /** With what is still waiting to be saved. */
    newest: () => newest,
    /** What comes with a delay, such as typing, reaches the other pages once it is saved. */
    change(part: Partial<Settings>, delayMs = 0) {
      newest = { ...newest, ...part };
      if (!delayMs) on.onUse(newest);
      saver.put(newest, delayMs);
    },
    again: () => saver.put(newest),
    flush: saver.flush,
    pending: saver.pending,
  };
}
