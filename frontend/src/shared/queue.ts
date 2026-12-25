// Calls that start or stop engine work must reach the backend in order: a late "stop"
// would otherwise kill the search that was started after it.
let tail: Promise<unknown> = Promise.resolve();

/** Runs f after the earlier calls (waiting at most two seconds for them). */
export function inOrder(f: () => Promise<unknown> | void): void {
  tail = tail.then(() => {
    const done = Promise.resolve(f()).catch(() => undefined);
    return Promise.race([done, new Promise((r) => setTimeout(r, 2000))]);
  });
}
