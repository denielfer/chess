import { useEffect, useMemo, useRef, useState } from "react";
import type { PuzzleStats, Settings } from "../api";
import { Board, type Mark } from "../shared/Board";
import { replay } from "../shared/chess";
import { moveSounds, play, playStep, stepSounds, type SoundPrefs } from "../shared/sound";
import { Filters } from "./Filters";
import { parseChoice, type Choice } from "./filter";
import { expectedMove, otherMate, type Action, type PuzzleState } from "./puzzle";
import { moveLabels, signed, statusText } from "./text";
import { themeName } from "./themes";
import { usePuzzles } from "./usePuzzles";
import "./puzzles.css";

export interface PuzzlesPageProps { settings: Settings; active: boolean }

const STORE = "chess.puzzles.filter";

function storedChoice(): Choice {
  try {
    return parseChoice(localStorage.getItem(STORE));
  } catch {
    return parseChoice(null);
  }
}

export function PuzzlesPage({ settings, active }: PuzzlesPageProps) {
  const [choice, setChoice] = useState(storedChoice);
  const pz = usePuzzles(active, choice);
  const { state, dispatch, loading } = pz;
  const game = useMemo(() => state && replay(state.puzzle.fen, state.line), [state?.puzzle, state?.line]);

  const choose = (c: Choice) => {
    setChoice(c);
    try {
      localStorage.setItem(STORE, JSON.stringify(c));
    } catch {
      // The choice still works for this session.
    }
    void pz.load(c);
  };

  useSounds(state, game?.sans, settings);
  useArrowKeys(active && state?.phase === "done", state?.view ?? 0, dispatch);

  const hint = state?.phase === "solve" ? state.hint : 0;
  const hinted = hint && state ? expectedMove(state) : "";
  const marks = useMemo<Mark[]>(() => {
    if (!hinted) return [];
    const orig = hinted.slice(0, 2);
    return [hint === 2 ? { orig, dest: hinted.slice(2, 4), brush: "green" } : { orig, brush: "green" }];
  }, [hinted, hint]);

  const status = loading || !state ? (pz.loadError ? "" : "Loading a puzzle…") : statusText(state);

  return (
    <div className="layout pz-layout">
      <div className="pz-board" role="group" aria-label="Puzzle board">
        {state && game ? (
          <Board
            fen={game.fens[state.view]}
            lastMove={state.line[state.view - 1]}
            orientation={state.solver}
            movable={state.phase === "solve" && !loading ? state.solver : null}
            premoves={false}
            autoQueen={false}
            coordinates={settings.showCoordinates}
            showLegal={settings.showLegalMoves}
            theme={settings.boardTheme}
            marks={marks}
            syncKey={state.sync}
            onMove={(uci) => dispatch({ type: "move", uci })}
          />
        ) : (
          <div className="pz-empty" />
        )}
      </div>

      <div className="pz-side">
        <section className="panel pz-main" aria-label="Puzzle">
          <p className="pz-status" role="status">
            {/* A new element each time, so that a repeated message is announced again. */}
            <span key={state ? `${state.key}-${state.sync}` : 0}>{status}</span>
          </p>
          {pz.loadError && (
            <div role="alert" className="pz-error">
              <p>Could not load a puzzle: {pz.loadError}</p>
              <button onClick={() => pz.load(choice)}>Load again</button>
            </div>
          )}
          {state && <Actions state={state} dispatch={dispatch} onNext={() => pz.load(choice)} />}
          {state?.phase === "done" && game && <Finished state={state} sans={game.sans} dispatch={dispatch} />}
        </section>
        <Progress stats={pz.stats} change={pz.change} />
        {pz.unsaved && (
          <div role="alert" className="panel pz-error">
            <p>The result was not saved: {pz.unsaved}</p>
            <button onClick={pz.saveAgain}>Save again</button>
          </div>
        )}
        <Filters choice={choice} themes={pz.themes} onChange={choose} />
      </div>
    </div>
  );
}

interface Part { state: PuzzleState; dispatch: (a: Action) => void }

function Actions({ state, dispatch, onNext }: Part & { onNext: () => void }) {
  const done = state.phase === "done";
  const showing = state.phase === "show";
  const warn = !done && state.result === null;
  // aria-disabled instead of disabled: a disabled button would drop the keyboard focus.
  // "Show solution" and "Try again" share a place, so the focus survives the end of the puzzle.
  return (
    <>
      <div className="row">
        {!done && (
          <button aria-disabled={showing || state.hint === 2} aria-describedby={warn ? "pz-warn" : undefined} onClick={() => dispatch({ type: "hint" })}>
            {state.hint === 0 ? "Hint" : "Show the move"}
          </button>
        )}
        <button
          key="second"
          aria-disabled={showing}
          aria-describedby={warn ? "pz-warn" : undefined}
          onClick={() => dispatch({ type: done ? "retry" : "solution" })}
        >
          {done ? "Try again" : "Show solution"}
        </button>
        <button key="next" className={done ? "primary" : undefined} onClick={onNext}>Next puzzle</button>
      </div>
      {warn && <p id="pz-warn" className="muted pz-small">A hint, the solution or a wrong move makes the puzzle count as failed.</p>}
    </>
  );
}

function Finished({ state, sans, dispatch }: Part & { sans: string[] }) {
  const { puzzle, view, line } = state;
  const go = (ply: number) => dispatch({ type: "view", ply });
  const listed = useMemo(() => replay(puzzle.fen, puzzle.moves).sans, [puzzle]);
  const last = listed[listed.length - 1];
  return (
    <div className="pz-finished">
      <h3>Solution</h3>
      <ol className="pz-moves">
        {moveLabels(puzzle.fen, sans).map((m) => (
          <li key={m.ply}>
            {m.number && <span className="muted num">{m.number}</span>}
            <button aria-current={view === m.ply ? "step" : undefined} onClick={() => go(m.ply)}>{m.san}</button>
          </li>
        ))}
      </ol>
      {otherMate(state) && <p className="muted pz-small">Your move is checkmate too. The listed one was {last}.</p>}
      <div className="row">
        <button aria-disabled={view === 0} onClick={() => go(view - 1)}>Previous move</button>
        <button aria-disabled={view === line.length} onClick={() => go(view + 1)}>Next move</button>
      </div>
      <p className="pz-small">
        <span className="muted">Puzzle rating</span> <span className="num">{puzzle.rating}</span>
        {puzzle.themes.length > 0 && (
          <>
            <br />
            <span className="muted">Themes</span> {puzzle.themes.map(themeName).join(", ")}
          </>
        )}
      </p>
    </div>
  );
}

function Progress({ stats, change }: { stats: PuzzleStats | null; change: number | null }) {
  const cell = (label: string, value: number | undefined) => (
    <div><dt>{label}</dt><dd className="num">{value ?? "–"}</dd></div>
  );
  return (
    <section className="panel pz-stats" aria-label="Your progress">
      <p className="pz-rating">
        <span className="muted">Your rating</span>
        <strong className="num">{stats?.rating ?? "–"}</strong>
        <span role="status" className="num">
          {change !== null && <span className={change < 0 ? "pz-down" : "pz-up"}>{signed(change)}</span>}
        </span>
      </p>
      <dl>
        {cell("Solved", stats?.solved)}
        {cell("Failed", stats?.failed)}
        {cell("Streak", stats?.streak)}
        {cell("Best streak", stats?.bestStreak)}
      </dl>
    </section>
  );
}

function useSounds(state: PuzzleState | null, sans: string[] | undefined, prefs: SoundPrefs) {
  const heard = useRef({ key: 0, ply: 0, sync: 0, view: 0 });
  useEffect(() => {
    if (!state || !sans) return;
    const { key, sync, view } = state;
    const ply = state.line.length;
    const before = heard.current;
    heard.current = { key, ply, sync, view };
    if (key !== before.key) return;
    if (state.wrong && sync !== before.sync) return play("wrong", prefs);
    if (ply > before.ply) {
      const names = moveSounds(sans[ply - 1]);
      // The puzzle's first move is the opponent's.
      play(state.phase === "done" && !state.spoiled ? [names[0], "solved"] : names, prefs, ply % 2 === 1);
    } else if (ply === before.ply && view !== before.view) playStep(stepSounds(sans, before.view, view), prefs);
    // The settings only matter at the moment of a sound.
  }, [state, sans]);
}

function useArrowKeys(on: boolean, view: number, dispatch: (a: Action) => void) {
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!step || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable]")) return;
      e.preventDefault();
      dispatch({ type: "view", ply: view + step });
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [on, view, dispatch]);
}
