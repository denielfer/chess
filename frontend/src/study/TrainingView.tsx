import { useCallback, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import { type Game as GameRecord, type Preset, type Settings } from "../api";
import { classOf } from "../analysis/classes";
import { classIcon } from "../analysis/classIcons";
import { ClassTip } from "../analysis/ClassTip";
import { EvalGraph } from "../analysis/EvalGraph";
import { storyOf } from "../analysis/explain";
import { endText, engineToMove, initialState, movesOf, reducer, takeBackTo, toRecord } from "../play/game";
import { useEngineMoves, useGameSounds } from "../play/hooks";
import { Board, type Mark } from "../shared/Board";
import { colorOf, placement } from "../shared/boardModel";
import { lineToSan, turnOf } from "../shared/chess";
import { Icon } from "../shared/Icon";
import { play } from "../shared/sound";
import { useTip } from "../shared/Tip";
import { useLive } from "../shared/useLive";
import { assemble, DEEP, useLiveCheck, type Check } from "./liveCheck";
import { ENOUGH, ownMoves, reportOf, type Mode, type Report, type Task, type TurningPoint } from "./middlegame";
import { Moves } from "./Moves";
import { sideName } from "./practice";

export const MODE_NAME: Record<Mode, string> = { convert: "Convert", hold: "Hold", opening: "From the opening" };
/** From this depth on, a hint shows the best move so far while the engine looks deeper. */
const FIRST_HINT = 18;
const GOAL: Record<Mode, string> = {
  convert: `Win, or be as far ahead after ${ENOUGH} moves as you are now.`,
  hold: `Draw or win, or be no worse after ${ENOUGH} moves than you are now.`,
  opening: `Do not lose, or be no worse after ${ENOUGH} moves than you are now.`,
};

interface Props {
  task: Task;
  opponent: Preset;
  settings: Settings;
  active: boolean;
  backLabel: string;
  onBack: () => void;
  onNext: () => void;
  onPassed: (id: string) => void;
  onAnalyse: (g: GameRecord) => void;
}

/** One position played against the engine, then what the engine thinks of it. */
export function TrainingView({ task, opponent, settings, active, backLabel, onBack, onNext, onPassed, onAnalyse }: Props) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [stopped, setStopped] = useState(false);
  const [takenBack, setTakenBack] = useState(0);
  const [hints, setHints] = useState(0);
  /** The moves of the position a hint was asked for, and the move once it is found; it ends with the next move. */
  const [asked, setAsked] = useState<{ at: string[]; move: string } | null>(null);
  const { game, syncKey } = state;
  const me = task.side;

  const start = (startFen: string) => {
    setStopped(false);
    setTakenBack(0);
    setHints(0);
    setAsked(null);
    dispatch({ type: "start", config: { preset: opponent, playerColor: me, timeControl: { initialMs: 0, incrementMs: 0 }, startFen } });
  };
  useEffect(() => start(task.fen), []);

  // Not from a hidden page: a game in Play would wait for this move with its clock running.
  useEngineMoves(stopped || !active ? { ...state, game: null } : state, dispatch);
  useGameSounds(game, settings);

  const moves = useMemo(() => (game ? movesOf(game) : []), [game?.plies]);
  const over = !!game && (stopped || !!game.end) && moves.length > 0;
  // The player waits for a hint, so the checks make way for it.
  const seeking = !over && asked?.at === moves && !asked.move;
  const { checks, deep, failure, retry } = useLiveCheck(active && !seeking, game?.pos.fens ?? [], moves, me);
  const ready = checks.filter(Boolean).length;
  const complete = over && ready === checks.length;
  const review = useMemo(
    () => (complete && game ? assemble(checks as Check[], game.config.startFen, game.end) : null),
    [complete, moves, deep],
  );
  const report = useMemo(() => (review && game ? reportOf(task, game.config.startFen, moves, game.end, review) : null), [review]);
  /** A game that began in the middle does not count for the position. */
  const counts = game?.config.startFen === task.fen;
  const passed = !!report?.passed;
  // The deeper look may still change the report, but not take this back.
  useEffect(() => {
    if (!passed) return;
    if (counts) onPassed(task.id);
    if (stopped) play("solved", settings);
  }, [passed]);

  const total = moves.length;
  const shown = game?.view ?? total;
  const look = (ply: number) => dispatch({ type: "look", ply });
  const canTakeBack = !!game && !over && takeBackTo(game) >= 0;
  const takeBack = () => {
    if (!canTakeBack) return;
    setTakenBack((n) => n + 1);
    dispatch({ type: "takeBack", now: performance.now() });
  };
  useEffect(() => {
    if (!active) return;
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable]"))) return;
      if (e.key === "Backspace" || (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        takeBack();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: total }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      look(to);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [active, shown, total, canTakeBack]);

  const canHint = !!game && !over && game.view === null && game.pos.turn === me;
  const hinting = canHint && asked?.at === moves;
  const hint = (hinting && asked?.move) || "";
  // The check of the last move has often found it already; the first answer stays.
  const last = checks[moves.length - 1]?.after;
  const known = last && last.depth >= DEEP.depth ? last.best : "";
  const { update: found, error: hintError } = useLive({
    enabled: active && hinting && !hint && !known, startFen: game?.config.startFen ?? "", moves, multiPv: 1, ...DEEP,
  });
  const top = found && (found.done || found.depth >= FIRST_HINT) ? found.lines?.[0]?.pv?.[0] ?? "" : "";
  const answer = known || (found?.done ? top : "");
  useEffect(() => {
    if (hinting && !hint && answer) setAsked({ at: moves, move: answer });
  }, [hinting, hint, answer, moves]);
  const askHint = () => {
    if (!canHint || hinting) return;
    setHints((n) => n + 1);
    setAsked({ at: moves, move: "" });
  };

  /** After the game: the engine's choice instead of the move on the board, when it was another one. */
  const seen = report && shown > 0 ? checks[shown - 1] : undefined;
  const better = seen?.before.best && seen.before.best !== moves[shown - 1] ? seen.before.best : "";
  const arrow = better || hint || top;
  const marks = useMemo<Mark[]>(
    () => (arrow ? [{ orig: arrow.slice(0, 2), dest: arrow.slice(2, 4), brush: "green" }] : []),
    [arrow],
  );

  // The kind of a move, on the piece that made it. During the game that is the learner's latest
  // move, also after the answer to it; when looking around, the move on the board.
  const { bind, hide, tip } = useTip();
  const latest = !over && game?.view === null && total > 0 && game.pos.turn === me ? total - 2 : shown - 1;
  const checked = checks[latest];
  const tipOf = useCallback((ply: number, check: Check) => bind(() => {
    const kind = classOf(check.move.class);
    if (!game || !kind) return null;
    const fen = game.pos.fens[ply];
    const story = storyOf({ positions: [check.before, check.after], moves: [check.move], whiteAccuracy: 0, blackAccuracy: 0, opening: "" }, 0, fen);
    return <ClassTip kind={kind} move={numbered(fen, game.pos.sans[ply])} story={story} />;
  }, 150), [bind, game?.pos]);
  useEffect(hide, [latest, checked, active, hide]);
  const badge = useMemo(() => {
    const kind = classOf(checked?.move.class);
    if (!game || !checked || !kind) return null;
    const square = moves[latest].slice(2, 4);
    const piece = placement(game.pos.fens[shown]).get(square);
    if (!piece || colorOf(piece) !== turnOf(game.pos.fens[latest])) return null; // taken since
    return { square, image: classIcon(kind.id), title: kind.label, tip: tipOf(latest, checked) };
  }, [checked, latest, shown, moves, tipOf]);

  if (!game) return null;
  const { pos, config, view } = game;
  const own = ownMoves(config.startFen, me, total);
  const fresh = total === 0 && counts;
  const actions = (
    <div className={over ? "row" : "sy-actions"}>
      {!over && (
        <button className="sy-back" aria-disabled={!canTakeBack} title="Take back your last move (Backspace)" onClick={takeBack}>
          <Icon name="undo" /> Take back
        </button>
      )}
      {!over && <button aria-disabled={!canHint || hinting} title="Show the engine's top move" onClick={askHint}>Hint</button>}
      {!over && (
        <button className={own >= ENOUGH ? "sy-stop primary" : "sy-stop"} aria-disabled={own === 0} onClick={() => { if (own) setStopped(true); }}>Stop and check</button>
      )}
      {over && <button className="primary" onClick={onNext}>Next position</button>}
      {failure && <button onClick={retry}>Check again</button>}
      <button aria-disabled={fresh} onClick={() => { if (!fresh) start(task.fen); }}>Start again</button>
      {!over && <button onClick={onNext}>Another position</button>}
      {report && <button onClick={() => onAnalyse(toRecord(game, settings.playerName, new Date()))}>Analyse</button>}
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
        <header className="sy-head">
          <button onClick={onBack}>{backLabel}</button>
          <h2>{MODE_NAME[task.mode]}</h2>
        </header>

        <section className="panel sy-lesson" aria-label="Position">
          <div>
            <h3>{task.title}</h3>
            <p className="muted sy-goal">{task.about}{task.about.endsWith(".") ? "" : "."} You play {sideName(me)} against {config.preset.name}.</p>
          </div>
          {!over && (
            <div className="sy-text" role="status">
              {game.engineError ? (
                <>
                  <p>The engine did not move: {game.engineError}</p>
                  <div className="row"><button className="primary" onClick={() => dispatch({ type: "retry", now: performance.now() })}>Try again</button></div>
                </>
              ) : (
                <>
                  <p><strong>{view !== null ? "You are looking back." : engineToMove(game) ? `${config.preset.name} is thinking.` : "Your move."}</strong> {pos.check && view === null && "Check."}{hinting && (
                    <>
                      {" "}Hint: {(hint || top) && <strong>{lineToSan(pos.fens[total], [hint || top])[0]}</strong>}
                      {!hint && (hintError || (found?.done ? !top && "none." : `${top ? "," : "looking,"} depth ${found?.depth ?? 0}…`))}
                    </>
                  )}</p>
                  <p>{own < ENOUGH ? `Goal: ${GOAL[task.mode]}` : `You have played ${own} moves. Stop and check them, or play on to the end.`}</p>
                  {failure && <p>Your moves are not being checked. {failure}</p>}
                </>
              )}
            </div>
          )}
          {over && !report && (
            <div className="sy-text" role="status">
              <p><strong>{game.end ? endText(game.end, me, config.preset.name).title : "Stopped."}</strong></p>
              {failure ? <p>The game could not be checked. {failure}</p> : (
                <>
                  <p>Checking your moves…</p>
                  <progress max={checks.length} value={ready} aria-label="Moves checked" />
                </>
              )}
            </div>
          )}
          {report && (
            <Result report={report} counts={counts} takenBack={takenBack} hints={hints} deep={deep} fens={pos.fens} shown={shown} onLook={look} onPlay={(ply) => start(pos.fens[ply])}>
              <div className="sy-review">
                <p role="status">
                  {seen ? (
                    <>
                      <strong className="num">{numbered(pos.fens[shown - 1], pos.sans[shown - 1])}</strong>{" "}
                      <span className={"an-" + seen.move.class}>{classOf(seen.move.class)?.label}</span>
                      {better && <>. Top engine move: <strong>{lineToSan(pos.fens[shown - 1], [better])[0]}</strong></>}
                    </>
                  ) : "The position at the start."}
                </p>
                <div className="row">
                  <button aria-disabled={shown === 0} onClick={() => look(shown - 1)}>Previous move</button>
                  <button aria-disabled={shown === total} onClick={() => look(shown + 1)}>Next move</button>
                </div>
              </div>
            </Result>
          )}
          {report && actions}
          {report && review && (
            <EvalGraph positions={review.positions!} moves={review.moves!} labels={labelsOf(pos.fens, pos.sans)} current={shown} onGo={look} player={me} />
          )}
          <Moves rows startFen={pos.fens[0]} sans={pos.sans} view={shown} onGo={look} kinds={checks.map((c) => c?.move.class)} />
          {!report && actions}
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

const numbered = (fen: string, san: string) => `${fen.split(" ")[5]}${turnOf(fen) === "white" ? "." : "…"} ${san}`;
const labelsOf = (fens: string[], sans: string[]) => ["Start", ...sans.map((san, i) => numbered(fens[i], san))];
const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

interface ResultProps {
  report: Report;
  counts: boolean;
  takenBack: number;
  hints: number;
  /** How many moves the engine has looked at deeply. */
  deep: number;
  fens: string[];
  shown: number;
  onLook: (ply: number) => void;
  onPlay: (ply: number) => void;
  /** Stands between the verdict and the slips. */
  children: ReactNode;
}

function Result({ report: r, counts, takenBack, hints, deep, fens, shown, onLook, onPlay, children }: ResultProps) {
  const total = fens.length - 1;
  const san = (t: TurningPoint, uci: string) => lineToSan(fens[t.ply], [uci])[0];
  return (
    <div className="sy-result">
      <div className="sy-text" role="status">
        <p><strong className={r.passed ? "sy-good" : undefined}>{r.title}.</strong> {r.detail}</p>
        <p className="num">Your winning chances: {Math.round(r.before)}% at the start, {Math.round(r.after)}% at the end.</p>
        {r.gifts > 0 && (
          <p>
            Your opponent slipped {r.gifts === 1 ? "once" : `${r.gifts} times`}
            {r.missed ? `, and you let ${r.missed === r.gifts ? (r.gifts === 1 ? "it" : "all of them") : `${r.missed} of them`} go.` : ", and you made use of it."}
          </p>
        )}
        <p className="muted num">{deep < total ? `Looking deeper: ${deep} of ${total} moves…` : `Checked up to depth ${DEEP.depth}.`}</p>
        {takenBack > 0 && <p className="muted">You took a move back {takenBack === 1 ? "once" : `${takenBack} times`}. Moves taken back are not in this check.</p>}
        {hints > 0 && <p className="muted">You asked for {hints === 1 ? "one hint" : `${hints} hints`}.</p>}
        {r.passed && !counts && <p className="muted">You began in the middle, so this position does not count as passed yet.</p>}
      </div>
      {children}
      {r.turns.length ? (
        <>
          <h4>Where it turned</h4>
          <ul className="sy-turns">
            {r.turns.map((t) => (
              <li key={t.ply}>
                <button className="sy-turn" aria-current={shown === t.ply + 1 || undefined} onClick={() => onLook(t.ply + 1)}>
                  <strong className="num">{numbered(fens[t.ply], san(t, t.played))}</strong> gave away {points(t.loss)}. Better: <strong>{san(t, t.better)}</strong>
                </button>
                <button onClick={() => onPlay(t.ply)}>Play from here</button>
              </li>
            ))}
          </ul>
        </>
      ) : <p>None of your moves gave away much.</p>}
    </div>
  );
}
