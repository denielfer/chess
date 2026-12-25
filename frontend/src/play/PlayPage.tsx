import { useCallback, useEffect, useReducer } from "react";
import { library, type Game, type Settings } from "../api";
import { other } from "../shared/chess";
import { initialState, reducer, toRecord, type Config } from "./game";
import { GameView } from "./GameView";
import { useClockEvents, useEngineMoves, useGameSounds, useSaver } from "./hooks";
import { SetupView } from "./SetupView";
import "./play.css";

export interface PlayPageProps { settings: Settings; active: boolean; onAnalyse: (g: Game) => void; onSettings: (s: Settings) => void }

export function PlayPage({ settings, active, onAnalyse, onSettings }: PlayPageProps) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { game } = state;
  const { jobs, save, retry } = useSaver();
  const start = useCallback((config: Config) => dispatch({ type: "start", config }), []);

  useEngineMoves(state, dispatch);
  useClockEvents(game, dispatch, settings);
  useGameSounds(game, settings);

  const finished = !!game?.end && game.plies.length > 0;
  useEffect(() => {
    if (finished && game) save(game.id, toRecord(game, settings.playerName, new Date()));
  }, [finished, game?.id, save]);

  const failed = jobs.filter((j) => j.status === "failed");
  const notice = failed.length > 0 && (
    <div className="play-error play-unsaved" role="alert">
      <span>
        {failed.length === 1 ? "The game could not be saved" : `${failed.length} games could not be saved`}: {failed[0].error}
      </span>
      <button type="button" onClick={retry}>Try saving again</button>
    </div>
  );

  const toggleEval = () => {
    const next = { ...settings, showEvalBar: !settings.showEvalBar };
    onSettings(next); // at once; if saving fails it still holds until the app closes
    library.SaveSettings(next).then(onSettings, () => undefined);
  };

  if (!game) return <SetupView onStart={start} notice={notice} />;
  const job = jobs.find((j) => j.gameId === game.id);
  return (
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
  );
}
