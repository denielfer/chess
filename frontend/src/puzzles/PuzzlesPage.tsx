import { useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import type { Game, PuzzleStats, Settings } from "../api";
import { Board, type Mark } from "../shared/Board";
import { lineToSan, other, replay, turnOf } from "../shared/chess";
import { Icon, type IconName } from "../shared/Icon";
import { plainKey } from "../shared/keys";
import { pieceImage } from "../shared/pieces";
import { moveSounds, play, playStep, stepSounds, type SoundPrefs } from "../shared/sound";
import { useLateClicks } from "../shared/useLateClicks";
import { Filters } from "./Filters";
import { parseChoice, type Choice } from "./filter";
import { askWhy, backTo, exploreStatus, playFrom, type Explore, type ExploreAction } from "./explore";
import { asGame, expectedMove, judged, mayExplore, triedIn, tryToExplain, type Action, type PuzzleState, type Try } from "./puzzle";
import { Progress } from "./Progress";
import { moveLabels, sentence, signed, statusOf, type Status, type Tone } from "./text";
import { themeName } from "./themes";
import { useExplore } from "./useExplore";
import { usePuzzles } from "./usePuzzles";
import { verdictImage } from "./verdict";
import "./puzzles.css";

export interface PuzzlesPageProps {
  settings: Settings;
  active: boolean;
  /** A theme that another page asks to train. */
  request: { theme: string } | null;
  onAnalyse: (g: Game) => void;
}

const STORE = "chess.puzzles.filter";

function storedChoice(): Choice {
  try {
    return parseChoice(localStorage.getItem(STORE));
  } catch {
    return parseChoice(null);
  }
}

/** Takes the focus off what was clicked before, so that Enter and H belong to the puzzle. */
const letGo = () => (document.activeElement as HTMLElement | null)?.blur();

export function PuzzlesPage({ settings, active, request, onAnalyse }: PuzzlesPageProps) {
  const [choice, setChoice] = useState(() => ({ ...storedChoice(), ...request }));
  /** Where the last puzzle was asked for: a problem with it is told there. */
  const [asked, setAsked] = useState<"filters" | "next">("next");
  const pz = usePuzzles(active, choice);
  const { state, dispatch, loading } = pz;
  const game = useMemo(() => state && replay(state.puzzle.fen, state.line), [state?.puzzle, state?.line]);

  const show = (c: Choice) => {
    setChoice(c);
    setAsked("filters");
    void pz.load(c);
  };
  const choose = (c: Choice) => {
    try {
      localStorage.setItem(STORE, JSON.stringify(c));
    } catch {
      // The choice still works for this session.
    }
    show(c);
  };
  const first = useRef(request); // the page was made for it, and loads it by itself
  useEffect(() => {
    if (request && request !== first.current) show({ ...choice, ...request }); // only for now: the choice kept is the player's
    first.current = null;
  }, [request]);
  const next = () => {
    if (loading) return;
    setAsked("next");
    void pz.load(choice);
  };

  /** While the next puzzle is on its way, a late hint must not fail the one left behind. */
  const act = (a: Action) => { if (!loading || a.type === "view") dispatch(a); };

  const ex = useExplore(active, state);
  const { explore } = ex;
  /** The line on the board: the puzzle's, or the one beside it. */
  const shown = explore && ex.game ? { game: ex.game, line: explore.line, view: explore.view }
    : state && game ? { game, line: state.line, view: state.view } : null;
  const status = explore && ex.game ? exploreStatus(explore, ex.game, ex.depth, ex.failure) : null;
  const open = !!state && !loading && mayExplore(state);
  const why = (t: Try | null) => {
    if (state && open && t) ex.dispatch({ type: "open", state: askWhy(state.key, state.solver, triedIn(state, t), t.uci) });
  };
  const playOn = () => {
    if (state && open && shown) ex.dispatch({ type: "open", state: playFrom(state.key, state.solver, shown.game, shown.view) });
  };

  useSounds(state, game?.sans, settings);
  useExploreSounds(explore, ex.game?.sans, settings);
  useKeys(active, state, act, next, explore, ex.dispatch);

  const hint = state?.phase === "solve" && !explore ? state.hint : 0;
  const hinted = hint && state ? expectedMove(state) : "";
  const marks = useMemo<Mark[]>(() => {
    // In the answer to a tried move, the opponent's move that has just been played.
    if (explore) {
      const last = explore.line[explore.view - 1];
      const theirs = explore.mode === "why" && explore.view > 0 && explore.view % 2 === 0;
      return theirs ? [{ orig: last.slice(0, 2), dest: last.slice(2, 4), brush: "red" }] : [];
    }
    if (!hinted) return [];
    const orig = hinted.slice(0, 2);
    return [hint === 2 ? { orig, dest: hinted.slice(2, 4), brush: "green" } : { orig, brush: "green" }];
  }, [hinted, hint, explore]);
  const badge = useMemo(() => {
    const mark = explore ? (explore.mode === "why" && explore.view === 1 ? { square: explore.line[0].slice(2, 4), right: false } : null)
      : state && judged(state);
    return mark && { square: mark.square, image: verdictImage(mark.right), title: mark.right ? "Right" : "Not the move" };
  }, [state, explore]);

  return (
    <div className="layout pz-layout">
      <div className="pz-board" role="group" aria-label="Puzzle board" onPointerDownCapture={letGo}>
        {state && shown ? (
          <Board
            fen={shown.game.fens[shown.view]}
            lastMove={shown.line[shown.view - 1]}
            orientation={state.solver}
            movable={!loading && (explore ? explore.mode === "play" : state.phase === "solve") ? state.solver : null}
            premoves={false}
            autoQueen={false}
            coordinates={settings.showCoordinates}
            showLegal={settings.showLegalMoves}
            theme={settings.boardTheme}
            marks={marks}
            badge={badge}
            syncKey={state.sync * 1000 + (explore ? explore.sync + 1 : 0)}
            onMove={(uci) => (explore ? ex.dispatch({ type: "move", uci }) : dispatch({ type: "move", uci }))}
          />
        ) : (
          <div className="pz-empty" />
        )}
      </div>

      <div className="pz-side">
        <section className="panel pz-main" aria-label="Puzzle" onMouseDown={(e) => { e.preventDefault(); letGo(); }}>
          <Verdict state={state} aside={status} error={pz.loadError} busy={loading} theme={settings.boardTheme} rating={pz.stats?.rating} change={pz.change} />
          <Actions state={state} paused={!!explore} dispatch={act} stuck={!state && !!pz.loadError} onNext={next} onAnalyse={() => state && onAnalyse(asGame(state))} />
          <Aside
            explore={explore}
            open={open}
            tried={state && tryToExplain(state)}
            onWhy={why}
            onPlay={playOn}
            onBack={() => ex.dispatch({ type: "back" })}
            onClose={() => ex.dispatch({ type: "close" })}
          />
          <Note state={state} aside={status?.note} problem={state && asked === "next" ? pz.loadError : ""} />
          {explore && ex.game ? (
            <Moves
              title={explore.mode === "why" ? "Why not" : "Your variation"}
              fen={explore.start}
              sans={ex.game.sans}
              view={explore.view}
              onView={(ply) => ex.dispatch({ type: "view", ply })}
            />
          ) : (
            <Moves
              title={state?.phase === "done" ? "Solution" : "Moves"}
              fen={state?.puzzle.fen ?? ""}
              sans={game?.sans ?? []}
              view={state?.view ?? 0}
              onView={state?.phase === "done" ? (ply) => dispatch({ type: "view", ply }) : undefined}
              tried={state?.phase === "done" ? state.tries.map((t) => ({ ...t, san: lineToSan(triedIn(state, t), [t.uci])[0] ?? t.uci })) : undefined}
              onTried={why}
            />
          )}
        </section>
        <Progress stats={pz.stats} session={pz.session} unsaved={pz.unsaved} onSave={pz.saveAgain} />
        <Filters choice={choice} themes={pz.themes} failure={state && asked === "filters" ? pz.loadError : ""} onChange={choose} />
      </div>
    </div>
  );
}

const ICONS: Partial<Record<Tone, IconName>> = {
  right: "check", solved: "check", wrong: "cross", failed: "cross", hint: "bulb", show: "forward",
};

interface VerdictProps {
  state: PuzzleState | null;
  /** What to say instead while the puzzle waits. */
  aside: Status | null;
  error: string;
  busy: boolean;
  theme: string;
  rating: PuzzleStats["rating"] | undefined;
  change: number | null;
}

/** What is going on, at a glance, and the rating beside it. It never changes its height. */
function Verdict({ state, aside, error, busy, theme, rating, change }: VerdictProps) {
  const { tone, title, detail }: Status = aside ?? (state ? statusOf(state)
    : error ? { tone: "failed", title: "No puzzle could be loaded", detail: sentence(error) }
    : { tone: "show", title: "Loading a puzzle…", detail: "" });
  const icon = ICONS[tone];
  const mover = state && (tone === "watch" ? other(state.solver) : state.solver);
  return (
    <div className="pz-verdict" data-tone={tone} aria-busy={busy}>
      {icon ? <span className="pz-tile"><Icon name={icon} /></span> : (
        <span className={"pz-tile pz-king theme-" + theme}><img src={pieceImage(mover === "black" ? "bk" : "wk")} alt="" draggable={false} /></span>
      )}
      <div className="pz-words" role="status">
        {/* New elements each time, so that a repeated message is announced again. */}
        <p key={`t${state?.key}-${state?.sync}`} className="pz-title">{title}</p>
        <p key={`d${state?.key}-${state?.sync}`}>{detail}</p>
      </div>
      <p className="pz-rating num">
        <span className="muted">Your rating</span>
        <strong>{rating ?? "–"}</strong>{" "}
        <span role="status">{change !== null && <b className={change < 0 ? "pz-down" : change > 0 ? "pz-up" : "muted"}>{signed(change)}</b>}</span>
      </p>
    </div>
  );
}

interface Part { state: PuzzleState | null; dispatch: Dispatch<Action> }

/** Three places that stay put: at the end the first two change their meaning, and the third one is always the next puzzle. */
function Actions({ state, paused, dispatch, stuck, onNext, onAnalyse }: Part & { paused: boolean; stuck: boolean; onNext: () => void; onAnalyse: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const done = state?.phase === "done";
  const warned = state && !done && state.result === null ? "pz-note" : undefined;

  // The focus goes on to the next puzzle, not to what has just taken the place of "Hint" or "Show solution".
  useEffect(() => {
    if (done && row.current!.contains(document.activeElement)) next.current!.focus();
  }, [done]);

  /** The solution plays itself to its end, and there "Hint" and "Show solution" become something else. */
  const lateClick = useLateClicks(done);

  // aria-disabled instead of disabled: a disabled button would drop the keyboard focus.
  return (
    <div className="pz-actions" ref={row} onClickCapture={(e) => { if (done && !next.current!.contains(e.target as Node)) lateClick(e); }}>
      {done ? (
        <button title="Look at this puzzle with the engine" onClick={onAnalyse}>Analyse</button>
      ) : (
        <button
          aria-disabled={!state || paused || state.phase === "show" || state.hint === 2}
          aria-describedby={warned}
          title={state?.hint ? "Show where the piece goes (H)" : "Show which piece to move (H)"}
          onClick={() => { if (!paused) dispatch({ type: "hint" }); }}
        >
          {state?.hint ? "Show move" : "Hint"}
        </button>
      )}
      <button
        aria-disabled={!state || paused || state.phase === "show"}
        aria-describedby={warned}
        title={done ? "Play it again. The first result stays." : undefined}
        onClick={() => { if (!paused) dispatch({ type: done ? "retry" : "solution" }); }}
      >
        {done ? "Try again" : "Show solution"}
      </button>
      <button
        ref={next}
        className={done || stuck ? "primary" : undefined}
        title={done ? "Next puzzle (Enter)" : warned && "Leave this one. It does not count."}
        onClick={onNext}
      >
        {stuck ? "Load again" : "Next puzzle"}
      </button>
    </div>
  );
}

interface AsideProps {
  explore: Explore | null;
  /** The puzzle's result is settled, so the engine may help. */
  open: boolean;
  tried: Try | null;
  onWhy: (t: Try | null) => void;
  onPlay: () => void;
  onBack: () => void;
  onClose: () => void;
}

/** Two more places that stay put, for what happens beside the puzzle. */
function Aside({ explore, open, tried, onWhy, onPlay, onBack, onClose }: AsideProps) {
  const playing = explore?.mode === "play";
  const canTakeBack = !!explore && backTo(explore) !== null;
  return (
    <div className="pz-aside">
      <button
        aria-disabled={!explore && (!open || !tried)}
        title={explore ? "Leave this and go on with the puzzle (Esc)" : open && !tried ? "There is no wrong move here to explain" : "See what is wrong with the move you tried. After a wrong move."}
        // The second click of a double click would undo the first one.
        onClick={(e) => { if (e.detail < 2) explore ? onClose() : onWhy(tried); }}
      >
        {explore ? "Back to puzzle" : "Why not?"}
      </button>
      {playing ? (
        <button aria-disabled={!canTakeBack} title="Take back your last move (Backspace)" onClick={onBack}>Take back</button>
      ) : (
        <button
          aria-disabled={!open}
          title={open ? "Play on from the position on the board, against Stockfish at depth 24" : "Play against Stockfish from here, once the puzzle has been solved or failed"}
          onClick={onPlay}
        >
          Play from here
        </button>
      )}
    </div>
  );
}

/** What counts as failed; at the end, what the puzzle was about. */
function Note({ state, aside, problem }: { state: PuzzleState | null; aside: string | undefined; problem: string }) {
  const { rating, themes } = state?.puzzle ?? { rating: 0, themes: [] };
  return (
    <div className="pz-note">
      {problem ? <p className="pz-problem" role="alert">{sentence(problem)}</p>
        : aside !== undefined ? <p>{aside}</p>
        : state?.phase === "done" ? (
          <p>
            <span className="muted">Puzzle rating</span> <span className="num pz-rated">{rating}</span>{" "}
            {themes.length > 0 && <><span className="muted">Themes</span> {themes.map(themeName).join(", ")}</>}
          </p>
        ) : (
          <p id="pz-note" className="muted">
            {state?.practice ? "This time it does not count." : "A hint, the solution or a wrong move counts as failed."}
          </p>
        )}
    </div>
  );
}

interface MovesProps {
  title: string;
  /** Position the moves start from. */
  fen: string;
  sans: string[];
  view: number;
  /** Without it the moves are only shown. */
  onView?: (ply: number) => void;
  /** The refused moves, each shown after the move that was wanted. */
  tried?: (Try & { san: string })[];
  onTried?: (t: Try) => void;
}

/** The moves so far; at the end, the solution to look through. */
function Moves({ title, fen, sans, view, onView, tried = [], onTried }: MovesProps) {
  const list = useRef<HTMLOListElement>(null);

  // A long line scrolls inside its own box.
  useEffect(() => {
    const box = list.current!;
    const item = box.querySelector<HTMLElement>("[aria-current]");
    box.scrollTop = item ? item.offsetTop + item.offsetHeight - box.clientHeight : 0;
  }, [view, sans.length]);

  const step = (label: string, icon: IconName, to: number, off: boolean) => (
    <button className="icon-button" aria-label={label} title={label} aria-disabled={off} onClick={() => onView?.(to)}><Icon name={icon} /></button>
  );
  return (
    <section className="pz-moves" aria-label={title}>
      <header>
        <h3>{title}</h3>
        {onView && (
          <>
            {step("Previous move (Left)", "previous", view - 1, view === 0)}
            {step("Next move (Right)", "next", view + 1, view === sans.length)}
          </>
        )}
      </header>
      <ol ref={list}>
        {moveLabels(fen, sans).map((m) => (
          <li key={m.ply}>
            {m.number && <span className="muted num">{m.number}</span>}
            {onView
              ? <button aria-current={view === m.ply ? "step" : undefined} onClick={() => onView(m.ply)}>{m.san}</button>
              : <span className="pz-played" aria-current={view === m.ply ? "step" : undefined}>{m.san}</span>}
            {tried.filter((t) => t.ply === m.ply - 1).map((t) => (
              <button key={t.uci} className="pz-tried" title={`Why not ${t.san}?`} onClick={() => onTried?.(t)}>{t.san}?</button>
            ))}
          </li>
        ))}
      </ol>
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

function useExploreSounds(explore: Explore | null, sans: string[] | undefined, prefs: SoundPrefs) {
  const heard = useRef<{ start: string; mode: string; view: number } | null>(null);
  useEffect(() => {
    if (!explore || !sans) {
      heard.current = null;
      return;
    }
    const { start, mode, view, solver } = explore;
    const old = heard.current?.start === start && heard.current.mode === mode ? heard.current.view : mode === "why" ? 0 : view;
    heard.current = { start, mode, view };
    if (view === old + 1) play(moveSounds(sans[view - 1]), prefs, (turnOf(start) === solver) === (view % 2 === 0));
    else if (view !== old) playStep(stepSounds(sans, old, view), prefs);
    // The settings only matter at the moment of a sound.
  }, [explore, sans]);
}

/** The keys promised in shared/Shortcuts.tsx. */
function useKeys(active: boolean, state: PuzzleState | null, dispatch: Dispatch<Action>, onNext: () => void, explore: Explore | null, aside: Dispatch<ExploreAction>) {
  useEffect(() => {
    if (!active || !state) return;
    const press = (e: KeyboardEvent) => {
      if (!plainKey(e)) return;
      const done = state.phase === "done";
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (explore) {
        // Everything else belongs to the puzzle, which waits.
        if (step) aside({ type: "view", ply: explore.view + step });
        else if (e.repeat) return;
        else if (e.key === "Backspace" && explore.mode === "play") aside({ type: "back" });
        else if (e.key === "Escape") aside({ type: "close" });
        else return;
      } else if (step && done) dispatch({ type: "view", ply: state.view + step });
      else if (e.repeat) return;
      else if (e.key.toLowerCase() === "h" && !done) dispatch({ type: "hint" });
      // On a button, Enter presses the button.
      else if (e.key === "Enter" && done && !(e.target instanceof Element && e.target.closest("button, a"))) onNext();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
}
