// The parts of a game that touch the outside: engine, timers, sound and storage.
import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { engine, errorText, library, type Game as GameRecord } from "../api";
import { other } from "../shared/chess";
import { moveSounds, play, playStep, stepSounds, type SoundPrefs } from "../shared/sound";
import { flagged, lowTimeMs, remaining } from "./clock";
import { endSound, engineColor, engineToMove, moveRequest, replyDelay, type Action, type Game, type PlayState } from "./game";

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Backend messages start in lower case; here they stand alone. */
export const sentence = (e: unknown): string => {
  const t = errorText(e);
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Settled when nobody is asking for a move: two pages may have a game, and a new request ends the running one. */
let engineFree: Promise<void> = Promise.resolve();

/** Asks the engine for a move whenever it is its turn. */
export function useEngineMoves({ token, game }: PlayState, dispatch: Dispatch<Action>): void {
  const waits = !!game && engineToMove(game);

  useEffect(() => {
    if (!waits || !game) return;
    let live = true;
    let asking = false;
    let timer = 0;
    const turn = engineFree;
    let release = () => {};
    engineFree = new Promise((done) => { release = done; });

    const ask = async () => {
      // Neither another game's request nor a cancel still on its way may meet the new one.
      await turn;
      for (let attempt = 1; live; attempt++) {
        const asked = performance.now();
        asking = true;
        const reply = await engine.BestMove(moveRequest(game, asked));
        asking = false;
        if (!live) return;
        if (reply.cancelled) {
          // Not cancelled by us, or this effect would be over: ask again.
          if (attempt < 3) continue;
          throw new Error("The engine was interrupted before it could answer.");
        }
        release();
        const now = performance.now();
        const left = game.clock && remaining(game.clock, engineColor(game), now);
        timer = window.setTimeout(
          () => dispatch({ type: "engineMove", token, uci: reply.move, score: reply.score, now: performance.now() }),
          replyDelay(now - asked, left),
        );
        return;
      }
    };
    ask().catch((e) => {
      asking = false;
      release();
      if (live) dispatch({ type: "engineError", token, message: sentence(e), now: performance.now() });
    });

    return () => {
      live = false;
      clearTimeout(timer);
      if (asking) void Promise.race([engine.CancelMove().catch(() => {}), sleep(1000)]).then(release);
      else void turn.then(release);
    };
    // token stands for every change of `game` that matters here.
  }, [waits, token, dispatch]);
}

/** Ends the game when the running clock reaches zero, and warns once when the player's is low. */
export function useClockEvents(game: Game | null, dispatch: Dispatch<Action>, prefs: SoundPrefs): void {
  const clock = game?.clock ?? null;
  const me = game?.config.playerColor;
  const id = game?.id;
  const warned = useRef<number>();
  const sound = useRef(prefs);
  sound.current = prefs;

  useEffect(() => {
    if (!clock?.running) return;
    const running = clock.running;
    let timer = 0;
    const check = () => {
      const now = performance.now();
      if (flagged(clock, now)) {
        dispatch({ type: "flag", now });
        return;
      }
      const left = remaining(clock, running, now);
      const toLow = left - lowTimeMs(clock.initialMs);
      const warn = running === me && warned.current !== id;
      if (warn && toLow <= 0) {
        warned.current = id;
        play("low", sound.current);
      }
      // Timers may fire a little early, so look again rather than trust them.
      timer = window.setTimeout(check, (warn && toLow > 0 ? toLow : left) + 1);
    };
    check();
    return () => clearTimeout(timer);
  }, [clock, me, id, dispatch]);
}

export function useGameSounds(game: Game | null, prefs: SoundPrefs): void {
  const plies = game?.plies.length ?? 0;
  const now = { id: game?.id ?? 0, plies, ended: !!game?.end, shown: game?.view ?? plies };
  const seen = useRef(now);

  useEffect(() => {
    const before = seen.current;
    seen.current = now;
    if (!game) return;
    if (before.id !== now.id) return play("start", prefs);
    const { sans, turn } = game.pos;
    const tune = now.ended && !before.ended ? endSound(game) : null;
    if (plies > before.plies) {
      // The tune takes the place of the check when the game ends.
      const names = moveSounds(sans[plies - 1]);
      play(tune ? [names[0], tune] : names, prefs, other(turn) !== game.config.playerColor);
    } else if (tune) play(tune, prefs);
    else if (plies < before.plies) play("tick", prefs);
    else if (now.shown !== before.shown) playStep(stepSounds(sans, before.shown, now.shown), prefs);
    // The settings only matter at the moment of a sound.
  }, [now.id, plies, now.ended, now.shown]);
}

export interface SaveJob {
  gameId: number;
  record: GameRecord;
  status: "saving" | "saved" | "failed";
  error: string;
}

/** Saves each finished game once. Failed ones are kept until a retry works. */
export function useSaver() {
  const [jobs, setJobs] = useState<SaveJob[]>([]);
  const started = useRef(new Set<number>());

  const send = useCallback((gameId: number, record: GameRecord) => {
    const put = (job: SaveJob) =>
      setJobs((all) => [...all.filter((j) => j.gameId !== gameId), job]);
    put({ gameId, record, status: "saving", error: "" });
    library.SaveGame(record).then(
      (saved) => put({ gameId, record: saved, status: "saved", error: "" }),
      (e) => put({ gameId, record, status: "failed", error: sentence(e) }),
    );
  }, []);

  const save = useCallback((gameId: number, record: GameRecord) => {
    if (started.current.has(gameId)) return;
    started.current.add(gameId);
    send(gameId, record);
  }, [send]);

  const retry = () => jobs.filter((j) => j.status === "failed").forEach((j) => send(j.gameId, j.record));
  return { jobs, save, retry };
}
