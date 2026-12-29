// One request for a move at a time: two pages may have a game, and the engine ends a running
// request when a new one arrives.
import { engine, type MoveReply, type MoveRequest } from "../api";

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Settled when nobody is asking for a move. */
let engineFree: Promise<void> = Promise.resolve();

/**
 * Asks for a move after the earlier requests. `request` is called when the turn comes, with the
 * time. The function returned gives up: nothing is reported after it.
 */
export function askForMove(
  request: (now: number) => MoveRequest,
  onReply: (reply: MoveReply, tookMs: number) => void,
  onError: (e: unknown) => void,
): () => void {
  let live = true;
  let asking = false;
  const turn = engineFree;
  let release = () => {};
  engineFree = new Promise((done) => { release = done; });

  const ask = async () => {
    // Neither another game's request nor a cancel still on its way may meet the new one.
    await turn;
    for (let attempt = 1; live; attempt++) {
      const asked = performance.now();
      asking = true;
      const reply = await engine.BestMove(request(asked));
      asking = false;
      if (!live) return;
      if (reply.cancelled) {
        // Not cancelled by us: ask again.
        if (attempt < 3) continue;
        throw new Error("The engine was interrupted before it could answer.");
      }
      release();
      onReply(reply, performance.now() - asked);
      return;
    }
  };
  ask().catch((e) => {
    asking = false;
    release();
    if (live) onError(e);
  });

  return () => {
    live = false;
    if (asking) void Promise.race([engine.CancelMove().catch(() => {}), sleep(1000)]).then(release);
    else void turn.then(release);
  };
}
