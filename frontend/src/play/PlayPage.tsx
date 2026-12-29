import { useCallback, useEffect, useReducer } from "react";
import { type Game, type Settings } from "../api";
import { other } from "../shared/chess";
import { useWholeClicks } from "../shared/useWholeClicks";
import { engineToMove, initialState, reducer, toRecord, type Config } from "./game";
import { GameView } from "./GameView";
import { useClockEvents, useEngineMoves, useGameSounds, useSaver } from "./hooks";
import { Problem } from "./Problem";
import { SetupView } from "./SetupView";
import "./play.css";

/** Whose move it is in a game that goes on, or null when there is none. */
export type LiveGame = "mine" | "theirs" | null;

export interface PlayPageProps {
  settings: Settings;
  active: boolean;
  onAnalyse: (g: Game) => void;
  onSettings: (part: Partial<Settings>) => void;
  onLive: (live: LiveGame) => void;
}

export function PlayPage({ settings, active, onAnalyse, onSettings, onLive }: PlayPageProps) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { game } = state;
  const { jobs, save, retry } = useSaver();
  const start = useCallback((config: Config) => dispatch({ type: "start", config }), []);

  useEngineMoves(state, dispatch);
  useClockEvents(game, dispatch, settings);
  useGameSounds(game, settings);

  const live = !game || game.end ? null : engineToMove(game) ? "theirs" : "mine";
  useEffect(() => onLive(live), [live, onLive]);

  const finished = !!game?.end && game.plies.length > 0;
  useEffect(() => {
    if (finished && game) save(game.id, toRecord(game, settings.playerName, new Date()));
  }, [finished, game?.id, save]);

  const failed = jobs.filter((j) => j.status === "failed");
  const notice = failed.length > 0 && (
    <Problem
      text={
        (failed.length === 1 ? "The game could not be saved: " : `${failed.length} games could not be saved: `) +
        failed[0].error.replace("The game could not be saved: ", "") // which most of the messages begin with
      }
      retry="Try saving again" onRetry={retry}
    />
  );

  const toggleEval = () => onSettings({ showEvalBar: !settings.showEvalBar });

  const job = jobs.find((j) => j.gameId === game?.id);
  /** Where one screen has "New game" or "Resign", the other has "Play against". */
  const wholeClick = useWholeClicks(game?.id);
  return (
    <div className="play-page" onClickCapture={wholeClick}>
      {/* Stays mounted, so that it is all there at once after a game. */}
      <SetupView
        active={active && !game}
        saved={jobs.filter((j) => j.status === "saved").length}
        theme={settings.boardTheme}
        notice={notice}
        onStart={start}
      />
      {game && (
        <GameView
          key={game.id}
          game={game}
          syncKey={state.syncKey}
          settings={settings}
          active={active}
          dispatch={dispatch}
          onAnalyse={job && job.status !== "saving" ? () => onAnalyse(job.record) : undefined}
          onRematch={() => start({ ...game.config, playerColor: other(game.config.playerColor) })}
          onToggleEval={toggleEval}
          notice={notice}
        />
      )}
    </div>
  );
}
