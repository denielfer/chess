// The parts of a game that touch the outside: engine, timers, sound and storage.
import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { errorText, library, type Game as GameRecord } from "../api";
import { other } from "../shared/chess";
import { moveSounds, play, playStep, stepSounds, type SoundPrefs } from "../shared/sound";
import { askForMove } from "./askForMove";
import { flagged, lowTimeMs, remaining } from "./clock";
import { endSound, engineColor, engineToMove, moveRequest, replyDelay, type Action, type Game, type PlayState } from "./game";

/** Backend messages start in lower case; here they stand alone. */
export const sentence = (e: unknown): string => {
  const t = errorText(e);
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Asks the engine for a move whenever it is its turn. Returns whether the game of another page has the engine. */
export function useEngineMoves({ token, game }: PlayState, dispatch: Dispatch<Action>): boolean {
  const waits = !!game && engineToMove(game);
  const [queued, setQueued] = useState(false);

  useEffect(() => {
    if (!waits || !game) return;
    let timer = 0;
    setQueued(true);
    const giveUp = askForMove(
      (now) => {
        setQueued(false);
        return moveRequest(game, now);
      },
      (reply, tookMs) => {
        const left = game.clock && remaining(game.clock, engineColor(game), performance.now());
        timer = window.setTimeout(
          () => dispatch({ type: "engineMove", token, uci: reply.move, score: reply.score, now: performance.now() }),
          replyDelay(tookMs, left),
        );
      },
      (e) => dispatch({ type: "engineError", token, message: sentence(e), now: performance.now() }),
    );
    return () => {
      clearTimeout(timer);
      giveUp();
    };
    // token stands for every change of `game` that matters here.
  }, [waits, token, dispatch]);
  return waits && queued;
}

/** Ends the game when the running clock reaches zero, and warns once when the player's is low, or each one's between two people. */
export function useClockEvents(game: Game | null, dispatch: Dispatch<Action>, prefs: SoundPrefs): void {
  const clock = game?.clock ?? null;
  const me = game?.config.playerColor;
  const local = !!game?.config.local;
  const id = game?.id;
  const warned = useRef(new Set<string>());
  const sound = useRef(prefs);
  sound.current = prefs;

  useEffect(() => {
    if (!clock?.running) return;
    const running = clock.running;
    const once = `${id} ${running}`;
    let timer = 0;
    const check = () => {
      const now = performance.now();
      if (flagged(clock, now)) {
        dispatch({ type: "flag", now });
        return;
      }
      const left = remaining(clock, running, now);
      const toLow = left - lowTimeMs(clock.initialMs);
      const warn = (local || running === me) && !warned.current.has(once);
      if (warn && toLow <= 0) {
        warned.current.add(once);
        play("low", sound.current);
      }
      // Timers may fire a little early, so look again rather than trust them.
      timer = window.setTimeout(check, (warn && toLow > 0 ? toLow : left) + 1);
    };
    check();
    return () => clearTimeout(timer);
  }, [clock, me, local, id, dispatch]);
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
