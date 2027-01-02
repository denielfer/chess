import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { type Game as GameRecord, type Preset, type Settings } from "../api";
import { classOf } from "../analysis/classes";
import { EvalGraph } from "../analysis/EvalGraph";
import { AfterGame } from "../play/AfterGame";
import { endText, engineToMove, initialState, movesOf, reducer, takeBackTo, toRecord } from "../play/game";
import { useEngineMoves, useGameSounds } from "../play/hooks";
import { Board, type Mark } from "../shared/Board";
import { lineToSan } from "../shared/chess";
import { Icon } from "../shared/Icon";
import { inField, plainKey } from "../shared/keys";
import { play } from "../shared/sound";
import { Head } from "./Head";
import { assemble, DEEP, useLiveCheck, type Check } from "./liveCheck";
import { Material } from "./Material";
import { endPasses, ENOUGH, ownMoves, reportOf, type Mode, type Task } from "./middlegame";
import { Moves } from "./Moves";
import { numbered } from "./numbered";
import { sideName } from "./practice";
import { Room } from "./Room";
import { TrainingResult } from "./TrainingResult";
import { TrainingStatus } from "./TrainingStatus";
import { useHintRequest, useHintSearch } from "./useHint";
import { stepTo, useKeys } from "./useKeys";
import { useMoveBadge } from "./useMoveBadge";

export const MODE_NAME: Record<Mode, string> = { convert: "Convert", hold: "Hold", opening: "From the opening", own: "From your game" };

interface Props {
  task: Task;
  opponent: Preset;
  settings: Settings;
  active: boolean;
  backLabel: string;
  onBack: () => void;
  /** Without it there is no other position. */
  onNext?: () => void;
  onPassed: (id: string) => void;
  onAnalyse: (g: GameRecord) => void;
}

/** One position played against the engine, then what the engine thinks of it. */
export function TrainingView({ task, opponent, settings, active, backLabel, onBack, onNext, onPassed, onAnalyse }: Props) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [stopped, setStopped] = useState(false);
  const [takenBack, setTakenBack] = useState(0);
  const [hints, setHints] = useState(0);
  const { game, syncKey } = state;
  const me = task.side;

  const start = (startFen: string) => {
    setStopped(false);
    setTakenBack(0);
    setHints(0);
    dispatch({ type: "start", config: { preset: opponent, playerColor: me, timeControl: { initialMs: 0, incrementMs: 0 }, startFen } });
  };
  useEffect(() => start(task.fen), []);

  // Not from a hidden page: a game in Play would wait for this move with its clock running.
  const queued = useEngineMoves(stopped || !active ? { ...state, game: null } : state, dispatch);
  useGameSounds(game, settings);

  const moves = useMemo(() => (game ? movesOf(game) : []), [game?.plies]);
  const over = !!game && (stopped || !!game.end) && moves.length > 0;
  const hint = useHintRequest(moves, !!game && !over && game.view === null && game.pos.turn === me);
  // The player waits for a hint, so the checks make way for it.
  const { checks, deep, failure, retry } = useLiveCheck(active && !hint.seeking, !!game && !over && engineToMove(game), game?.pos.fens ?? [], moves, me);
  const last = checks[moves.length - 1]?.after;
  const found = useHintSearch(hint, {
    active, startFen: game?.config.startFen ?? "", moves, known: last && last.depth >= DEEP.depth ? last.best : "",
  });
  const ready = checks.filter(Boolean).length;
  const complete = over && ready === checks.length;
  const review = useMemo(
    () => (complete && game ? assemble(checks as Check[], game.config.startFen, game.end) : null),
    [complete, moves, deep],
  );
  const report = useMemo(() => (review && game ? reportOf(task, game.config.startFen, moves, game.end, review) : null), [review]);
  /** A game that began in the middle does not count for the position. */
  const counts = game?.config.startFen === task.fen;
  const passed = endPasses(task, game?.end ?? null) || !!report?.passed;
  /** The report knows more than the check of one move: that it ended the game in a draw. */
  const kinds = moves.map((_, ply) => review?.moves?.[ply]?.class ?? checks[ply]?.move.class);
  // The deeper look may still change the report, but neither take this back nor say it twice.
  const told = useRef(false);
  useEffect(() => {
    if (!over) told.current = false;
    if (!passed || told.current) return;
    told.current = true;
    if (counts) onPassed(task.id);
    if (stopped) play("solved", settings);
  }, [passed, over]);

  const total = moves.length;
  const shown = game?.view ?? total;
  const look = (ply: number) => dispatch({ type: "look", ply });
  const canTakeBack = !!game && !over && takeBackTo(game) >= 0;
  const takeBack = () => {
    if (!canTakeBack) return;
    setTakenBack((n) => n + 1);
    dispatch({ type: "takeBack", now: performance.now() });
  };

  const askHint = () => {
    if (!hint.canAsk) return;
    if (!hint.asked) setHints((n) => n + 1); // not when the last attempt failed
    hint.ask();
  };

  useKeys(active, (e) => {
    const key = e.key.toLowerCase();
    const to = stepTo(e.key, shown, total);
    if (e.defaultPrevented || inField(e.target)) return false;
    if (key === "backspace" || (key === "z" && (e.ctrlKey || e.metaKey))) {
      if (!e.repeat) takeBack(); // held down, it would take back the whole game
    } else if (!plainKey(e)) return false;
    else if (key === "h") askHint();
    else if (to !== undefined) look(to);
    else return false;
    return true;
  });

  /** After the game: the engine's choice instead of the move on the board, when it was another one. */
  const seen = report && shown > 0 ? checks[shown - 1] : undefined;
  const better = seen?.before.best && seen.before.best !== moves[shown - 1] ? seen.before.best : "";
  const arrow = better || found.move;
  const marks = useMemo<Mark[]>(
    () => (arrow ? [{ orig: arrow.slice(0, 2), dest: arrow.slice(2, 4), brush: "green" }] : []),
    [arrow],
  );

  const { badge, tip } = useMoveBadge(game, moves, checks, kinds, over, active);

  if (!game) return null;
  const { pos, config, view } = game;
  const own = ownMoves(config.startFen, me, total);
  const fresh = total === 0 && counts;
  const again = (
    <button className="with-icon" aria-disabled={fresh} onClick={() => { if (!fresh) start(task.fen); }}><Icon name="again" />Start again</button>
  );
  const list = <Moves startFen={pos.fens[0]} sans={pos.sans} view={shown} onGo={look} kinds={kinds} />;
  const checkAgain = failure && <button className="with-icon" onClick={retry}><Icon name="again" />Check again</button>;
  /** What gives the report its height. */
  const place = report ? `${report.title} ${report.gifts > 0} ${report.turns.map((t) => t.ply)}` : "";
  const actions = over ? (
    <AfterGame className="row" place={place + !!failure}>
      {onNext && <button className="with-icon primary" onClick={onNext}><Icon name="forward" />Next position</button>}
      {checkAgain}
      {again}
      {report && <button className="with-icon" onClick={() => onAnalyse(toRecord(game, settings.playerName, new Date()))}><Icon name="analysis" />Analyse</button>}
    </AfterGame>
  ) : (
    <div className="sy-actions sy-game">
      <button className="with-icon" aria-disabled={!canTakeBack} title="Take back your last move (Backspace)" onClick={takeBack}><Icon name="undo" />Take back</button>
      <button className="with-icon" aria-disabled={!hint.canAsk} title="Show the engine's top move (H)" onClick={askHint}><Icon name="bulb" />Hint</button>
      <button className={own >= ENOUGH ? "with-icon primary" : "with-icon"} aria-disabled={own === 0} onClick={() => { if (own) setStopped(true); }}><Icon name="check" />Stop and check</button>
      {again}
      {onNext && <button className="with-icon" onClick={onNext}><Icon name="forward" />Another position</button>}
    </div>
  );

  return (
    <div className="layout sy-layout">
      {tip}
      <div className="sy-board" role="group" aria-label="Training board">
        <Board
          fen={pos.fens[shown]}
          lastMove={moves[shown - 1]}
          orientation={me}
          movable={over || view !== null ? null : me}
          premoves={settings.premoves}
          autoQueen={settings.autoQueen}
          coordinates={settings.showCoordinates}
          showLegal={settings.showLegalMoves}
          theme={settings.boardTheme}
          marks={marks}
          badge={badge}
          syncKey={syncKey}
          onMove={(uci) => dispatch({ type: "playerMove", uci, now: performance.now() })}
          onPremove={() => play("tick", settings)}
        />
      </div>

      <div className="sy-side">
        <Head back={backLabel} title={MODE_NAME[task.mode]} onBack={onBack} />

        <section className="panel sy-lesson" aria-label="Position">
          <div>
            <h3>{task.title}</h3>
            <p className="muted sy-about-task">{task.about}{task.about.endsWith(".") ? "" : "."} You play {sideName(me)} against {config.preset.name}.</p>
          </div>
          <div className="sy-score">
            <Material fen={pos.fens[shown]} side={me} theme={settings.boardTheme} />
            <span className="muted num" title={`Moves you have played. From ${ENOUGH} on, the position counts.`}>
              {own}{own < ENOUGH && !over && ` of ${ENOUGH}`}<span className="sy-word"> {own === 1 && over ? "move" : "moves"}</span>
            </span>
          </div>
          {!report && (
            <Room>
              {over ? (
                <div className="sy-text" role="status">
                  <p><strong>{game.end ? endText(game.end, me, config.preset.name).title : "Stopped."}</strong></p>
                  {failure ? <p>The game could not be checked. {failure}</p> : (
                    <>
                      <p>Checking your moves…</p>
                      <progress max={checks.length} value={ready} aria-label="Moves checked" />
                    </>
                  )}
                </div>
              ) : (
                <TrainingStatus
                  game={game}
                  mode={task.mode}
                  own={own}
                  queued={queued}
                  hint={hint.asked && { ...found, error: hint.asked.error, done: !!hint.asked.move }}
                  failure={failure}
                  onRetry={() => dispatch({ type: "retry", now: performance.now() })}
                />
              )}
              {list}
            </Room>
          )}
          {report && (
            <TrainingResult report={report} place={place} counts={counts} takenBack={takenBack} hints={hints} deep={deep} failure={failure} fens={pos.fens} shown={shown} onLook={look} onPlay={(ply) => start(pos.fens[ply])}>
              <div className="sy-review">
                <button aria-label="Previous move" title={"Previous move (\u2190)"} aria-disabled={shown === 0} onClick={() => look(shown - 1)}><Icon name="previous" /></button>
                <button aria-label="Next move" title={"Next move (\u2192)"} aria-disabled={shown === total} onClick={() => look(shown + 1)}><Icon name="next" /></button>
                <p role="status">
                  {seen ? (
                    <>
                      <strong className="num">{numbered(pos.fens[shown - 1], pos.sans[shown - 1])}</strong>{" "}
                      <span className={"an-" + kinds[shown - 1]}>{classOf(kinds[shown - 1])?.label}</span>
                      {better && <>. Top engine move: <strong>{lineToSan(pos.fens[shown - 1], [better])[0]}</strong></>}
                    </>
                  ) : "The position at the start."}
                </p>
              </div>
            </TrainingResult>
          )}
          {report && actions}
          {report && review && (
            <EvalGraph positions={review.positions!} moves={review.moves!} labels={labelsOf(pos.fens, pos.sans)} current={shown} onGo={look} player={me} />
          )}
          {report ? list : actions}
        </section>

        {!over && (
          <section className="panel sy-advice" aria-label="What to look for">
            <h3>What to look for</h3>
            <ul>{task.advice.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>
        )}
      </div>
    </div>
  );
}

const labelsOf = (fens: string[], sans: string[]) => ["Start", ...sans.map((san, i) => numbered(fens[i], san))];
