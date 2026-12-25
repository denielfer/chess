// Saves the newest value, one call at a time, so that an older save can never land last.
export interface SaverEvents<T> {
  onSaving: () => void;
  /** latest is false when a newer value is already waiting to be saved. */
  onSaved: (saved: T, latest: boolean) => void;
  onError: (e: unknown) => void;
}

export function createSaver<T>(save: (v: T) => Promise<T>, on: SaverEvents<T>) {
  let next: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;

  /** Saves what is waiting, without the delay. */
  async function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (busy || !next) return;
    const { value } = next;
    next = null;
    busy = true;
    on.onSaving();
    try {
      const saved = await save(value);
      on.onSaved(saved, !next);
    } catch (e) {
      if (!next) on.onError(e);
    } finally {
      busy = false;
    }
    if (next && timer === undefined) void flush();
  }

  return {
    put(value: T, delayMs = 0) {
      next = { value };
      clearTimeout(timer);
      timer = undefined;
      if (delayMs) timer = setTimeout(flush, delayMs);
      else void flush();
    },
    flush,
    pending: () => busy || next !== null,
  };
}
