import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorText, library, type Game, type GameReview, type Settings } from "../api";
import { Board, type Mark } from "../shared/Board";
import { other, toPgn, turnOf, type Color } from "../shared/chess";
import { EvalBar } from "../shared/EvalBar";
import { Icon } from "../shared/Icon";
import { inField, plainKey } from "../shared/keys";
import { moveSounds, playStep } from "../shared/sound";
import { useTip } from "../shared/Tip";
import { useLive } from "../shared/useLive";
import { useOpening } from "../shared/useOpening";
import "./analysis.css";
import { classOf, outdated } from "./classes";
import { classIcon } from "./classIcons";
import { ClassTip } from "./ClassTip";
import { LIMITS, readEngine, saveEngine } from "./engineOptions";
import { EnginePanel } from "./EnginePanel";
import { storyOf } from "./explain";
import { accuracyOf, fits } from "./graph";
import { ImportForm } from "./ImportForm";
import { readImport } from "./importText";
import { MoveList } from "./MoveList";
import { Popover } from "./Popover";
import { ReviewPanel, SPEEDS, type SpeedId } from "./ReviewPanel";
import {
  addLine, departure, gameLine, lineFrom, mainLine, moveLabel, movesOf, newTree, outcome, pathTo, promote, remove, ROOT, sibling,
  treeFrom, undoMove, variationStart,
  type Tree,
} from "./tree";
import { useReview, type ReviewJob } from "./useReview";

/** A game to open and, when a move of it is meant, how many are played by then. */
export interface Target { game: Game; played?: number }
export interface AnalysisPageProps { settings: Settings; active: boolean; target: Target | null }

interface Doc {
  tree: Tree;
  current: number;
  white: string;
  black: string;
  result: string;
  reason: string;
  date?: string;
  /** Moves as loaded; the result only holds while the main line is still this. */
  loaded: string[];
  /** The stored game, when it came from storage. */
  game: Game | null;
  /** The text of an imported game, or "". */
  pgn: string;
  /** ids are the nodes of the reviewed line, root first. */
  review: { data: GameReview; ids: number[] } | null;
}

interface Job { req: ReviewJob; ids: number[]; game: Game | null }
/** What just happened. A bad notice stays until it is closed. */
interface Notice { text: string; undo?: () => void; bad?: boolean }

const emptyDoc = (): Doc => ({
  tree: newTree(), current: ROOT, white: "White", black: "Black", result: "*", reason: "", loaded: [], game: null, pgn: "", review: null,
});

function docFromGame(g: Game): Doc {
  const moves = g.moves ?? [];
  const tree = treeFrom(g.startFen, moves);
  return {
    tree, current: ROOT, white: g.white || "White", black: g.black || "Black", result: g.result || "*", reason: g.reason,
    date: g.playedAt || undefined, loaded: moves, game: g.id ? g : null, pgn: g.id && !g.playerColor ? g.pgn : "",
    review: fits(g.review, moves.length) ? { data: g.review, ids: mainLine(tree) } : null,
  };
}

const sameMoves = (a: string[], b: string[]) => a.length === b.length && a.every((m, i) => m === b[i]);
let jobs = 0;

/** The moves a review covers. A finished game ends where it ended: moves tried after it are not part of it. */
const reviewedLine = (d: Doc) => (d.result === "*" ? mainLine(d.tree) : gameLine(d.tree, d.loaded.length));

function jobFor(d: Doc, speed: SpeedId): Job {
  const { moveTimeMs, depth } = SPEEDS[speed];
  const ids = reviewedLine(d);
  return {
    req: {
      id: `review-${Date.now().toString(36)}-${++jobs}`,
      startFen: d.tree.startFen, moves: movesOf(d.tree, ids), moveTimeMs, depth,
    },
    ids,
    game: d.game,
  };
}

const AUTO = "chess.review.auto";
const readAuto = () => {
  try {
    return localStorage.getItem(AUTO) !== "off";
  } catch {
    return true;
  }
};

export function AnalysisPage({ settings, active, target }: AnalysisPageProps) {
  const [doc, setDoc] = useState<Doc>(emptyDoc);
  const [orientation, setOrientation] = useState<Color>("white");
  const [options, setOptions] = useState(readEngine);
  const [job, setJob] = useState<Job | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  /** Counts the games put on the board: the evaluation bar must not keep the score of the one before. */
  const [opened, setOpened] = useState(0);

  const { tree, current } = doc;
  const node = tree.nodes[current];

  const [auto, setAuto] = useState(readAuto);
  const changeAuto = (on: boolean) => {
    setAuto(on);
    try {
      localStorage.setItem(AUTO, on ? "on" : "off");
    } catch { /* it still holds until the app closes */ }
  };

  /** Replaces everything on the board. A game without an up-to-date review gets one at once. */
  const open = (d: Doc, side: Color) => {
    const wanted = auto && d.loaded.length > 0 && (!d.review || outdated(d.review.data.moves ?? []));
    setJob(wanted ? jobFor(d, "quick") : null);
    setReviewError("");
    setNotice(null);
    setOpened((n) => n + 1);
    setDoc(d);
    setOrientation(side);
  };

  useEffect(() => {
    if (!target) return;
    try {
      const { game, played = 0 } = target;
      const d = docFromGame(game);
      open(played > 0 && played <= d.loaded.length ? { ...d, current: played } : d, game.playerColor === "black" ? "black" : "white");
    } catch (e) {
      setNotice({ text: "This game could not be opened: " + errorText(e), bad: true });
    }
  }, [target]);

  useEffect(() => {
    if (!notice || notice.bad) return;
    const t = setTimeout(() => setNotice(null), notice.undo ? 10000 : 2500);
    return () => clearTimeout(t);
  }, [notice]);

  // Moving around and changing the tree.
  const go = useCallback((id: number) => setDoc((d) => ({ ...d, current: id })), []);
  const play = useCallback((from: number, moves: string[]) => {
    setNotice(null); // its Undo would take these moves away too
    setDoc((d) => {
      const r = addLine(d.tree, from, moves);
      return { ...d, tree: r.tree, current: r.id };
    });
  }, []);
  const path = useMemo(() => pathTo(tree, current), [tree, current]);
  const moves = useMemo(() => movesOf(tree, path), [tree, path]);
  const loaded = doc.loaded.length;
  const main = useMemo(
    () => reviewedLine(doc), [tree, loaded, doc.result],
  );
  const over = useMemo(() => outcome(tree, current), [tree, current]);
  const branch = variationStart(tree, current);
  const away = useMemo(() => departure(tree, current, loaded), [tree, current, loaded]);
  const opening = useOpening(tree.startFen, moves);

  /** A review only makes sense while all of its moves exist. */
  const reviewFor = (d: Doc, t: Tree) => (d.review?.ids.every((id) => t.nodes[id]) ? d.review : null);
  /** Changes the tree with a way back, which leaves a review alone that is running or has ended meanwhile. */
  const change = (text: string, after: Tree, at: number) => {
    setNotice({ text, undo: () => setDoc((d) => ({ ...d, tree, current, review: d.review ?? doc.review })) });
    setDoc({ ...doc, tree: after, current: at, review: reviewFor(doc, after) });
  };
  const deleteBranch = () => {
    if (!away) return;
    // Inside a variation of the user's own line, delete only that one.
    const first = branch !== null && branch > away.first ? branch : away.first;
    change("Moves deleted.", remove(tree, first), tree.nodes[first].parent);
  };
  const undo = useCallback(() => setDoc((d) => {
    const r = undoMove(d.tree, d.current, d.loaded.length);
    return { ...d, tree: r.tree, current: r.id, review: reviewFor(d, r.tree) };
  }), []);

  const latest = useRef({ tree, current, away, open, game: doc.game });
  latest.current = { tree, current, away, open, game: doc.game };
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest(".an-pop")) return; // meant for the panel, not for the board behind it
      const undoKey = e.key === "Backspace" || (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey));
      if (undoKey && !e.defaultPrevented && !inField(e.target)) {
        e.preventDefault();
        undo();
        return;
      }
      if (!plainKey(e)) return;
      if (e.key.toLowerCase() === "f" && !e.repeat) {
        e.preventDefault();
        setOrientation(other);
        return;
      }
      const { tree: t, current: at } = latest.current;
      const line = lineFrom(t, at);
      const to: number | null | undefined = {
        ArrowLeft: at === ROOT ? ROOT : t.nodes[at].parent,
        ArrowRight: line[1] ?? at,
        Home: ROOT,
        End: line[line.length - 1],
        ArrowUp: sibling(t, at, -1),
        ArrowDown: sibling(t, at, 1),
        Escape: latest.current.away?.from,
      }[e.key];
      if (to === null || to === undefined) return;
      e.preventDefault();
      go(to);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go, undo]);

  // Moving forward sounds like the move; any other way of getting around is a light tick.
  const heard = useRef({ loaded: doc.loaded, current });
  useEffect(() => {
    const before = heard.current;
    heard.current = { loaded: doc.loaded, current };
    if (!active || before.loaded !== doc.loaded || before.current === current) return;
    playStep(node.parent === before.current ? moveSounds(node.san) : ["tick"], settings);
  }, [doc.loaded, current]);

  // Live engine.
  const limit = LIMITS[options.limit];
  const live = useLive({
    enabled: options.on && active && !job && !over,
    startFen: tree.startFen, moves, multiPv: options.lines, depth: limit.depth, moveTimeMs: limit.moveTimeMs,
  });

  // Review.
  const progress = useReview(job?.req ?? null, (req, data, error) => {
    if (!job || job.req !== req) return;
    setJob(null);
    if (error) setReviewError("The review stopped: " + error);
    // Stopping it here never gets this far.
    else if (!data) setReviewError("The review stopped, because Study was checking your moves. Start it again.");
    if (!data) return;
    if (!fits(data, req.moves.length)) {
      setReviewError("The review does not match the game.");
      return;
    }
    const { ids, game } = job;
    setDoc((d) => (ids.every((id) => d.tree.nodes[id]) ? { ...d, review: { data, ids } } : d));
    if (!game) return;
    if (!sameMoves(req.moves, game.moves ?? [])) {
      setNotice({ text: "Not saved: the main line is no longer the stored game.", bad: true });
      return;
    }
    library.SaveGame({ ...game, review: data }).then(
      (saved) => setDoc((d) => (d.game?.id === saved.id ? { ...d, game: saved } : d)),
      (e) => { if (latest.current.game?.id === game.id) setReviewError("The review is done, but it could not be saved: " + errorText(e)); },
    );
  });
  const startReview = (speed: SpeedId) => {
    setReviewError("");
    setJob(jobFor(doc, speed));
  };
  useEffect(() => {
    if (!job || job.ids.every((id) => tree.nodes[id])) return;
    setJob(null);
    setReviewError("The review stopped, because some of its moves were deleted.");
  }, [job, tree]);

  const classes = useMemo(() => {
    const out: Record<number, string> = {};
    doc.review?.data.moves?.forEach((m, i) => { out[doc.review!.ids[i + 1]] = m.class; });
    return out;
  }, [doc.review]);

  // Explanations of reviewed moves.
  const { bind: bindTip, hide: hideTip, tip } = useTip();
  const { review } = doc;
  const tipFor = useCallback((id: number, delayMs?: number) => bindTip(() => {
    const ply = (review?.ids.indexOf(id) ?? -1) - 1;
    const of = classOf(review?.data.moves?.[ply]?.class);
    if (!review || !of) return null;
    const story = storyOf(review.data, ply, tree.nodes[review.ids[ply]].fen);
    return <ClassTip kind={of} move={moveLabel(tree, id)} story={story} opening={review.data.opening} />;
  }, delayMs), [bindTip, review, tree]);
  useEffect(hideTip, [current, active, review, hideTip]);

  const kind = classOf(classes[current]);
  const badge = useMemo(
    () => (kind && node.uci ? { square: node.uci.slice(2, 4), image: classIcon(kind.id), title: kind.label, tip: tipFor(current, 150) } : null),
    [kind, node.uci, tipFor, current],
  );

  // What is known about this position: the live engine first, then the review.
  const index = doc.review ? doc.review.ids.indexOf(current) : -1;
  const reviewed = doc.review?.data.positions?.[index] ?? null;
  const best = live.update?.lines?.find((l) => l.rank === 1);
  const score = best?.score ?? reviewed?.score;

  const marks = useMemo<Mark[]>(() => {
    if (!options.arrows) return [];
    return [...(live.update?.lines ?? [])]
      .filter((l) => l.pv?.length)
      .sort((a, b) => b.rank - a.rank) // the best one on top
      .map((l) => ({
        orig: l.pv![0].slice(0, 2),
        dest: l.pv![0].slice(2, 4),
        brush: l.rank === 1 ? "best" : "other",
      }));
  }, [live.update, options.arrows]);

  const mainMoves = useMemo(() => movesOf(tree, main), [tree, main]);
  const intact = sameMoves(mainMoves, doc.loaded);

  const copy = async (what: string, text: () => string) => {
    try {
      await navigator.clipboard.writeText(text());
      setNotice({ text: what + " copied." });
    } catch (e) {
      setNotice({ text: `${what} could not be copied: ${errorText(e)}`, bad: true });
    }
  };
  /** An imported game keeps its own headers and comments while its moves are untouched. */
  const pgn = () =>
    (intact && doc.pgn) || toPgn({
      white: doc.white, black: doc.black, startFen: tree.startFen, moves: mainMoves, date: doc.date,
      result: intact ? doc.result : outcome(tree, main[main.length - 1])?.result ?? "*",
    });

  const importDraft = useRef("");
  const importGame = (text: string) => {
    const g = readImport(text);
    const t = treeFrom(g.startFen, g.moves);
    const pgn = g.moves.length ? text.trim() : ""; // a position is no game
    open({ ...emptyDoc(), tree: t, white: g.white, black: g.black, result: g.result, date: g.date, loaded: g.moves, pgn }, "white");
  };
  const reset = () => {
    const empty = doc.tree.nextId === 1 && !doc.tree.startFen;
    open(emptyDoc(), "white");
    // The second click of a double click clears nothing, and leaves the Undo of the first alone.
    setNotice(empty ? notice : { text: "Board reset.", undo: () => latest.current.open(doc, orientation) });
  };

  const name = (c: Color) => {
    const accuracy = review && accuracyOf(review.data, turnOf(tree.nodes[review.ids[0]].fen), c);
    return (
      <div className="an-name">
        <i className={"an-side-dot " + c} />
        <span title={doc[c]}>{doc[c]}</span>
        {accuracy !== null && <span className="muted num an-share">accuracy {accuracy}%</span>}
        {c === orientation && intact && doc.result !== "*" && (
          <span className="muted an-result">{doc.result.replace(/1\/2/g, "\u00bd")}{doc.reason && ", " + doc.reason}</span>
        )}
      </div>
    );
  };
  const line = lineFrom(tree, current);
  const nav = (label: string, icon: "first" | "previous" | "next" | "last" | "undo" | "flip", off: boolean, onClick: () => void) => (
    <button aria-label={label} title={label} disabled={off} onClick={onClick}><Icon name={icon} /></button>
  );
  const tool = (icon: "copy" | "again", label: string, title: string, onClick: () => void, short?: string) => (
    <button className="with-icon an-small" aria-label={label} title={title} onClick={onClick}>
      <Icon name={icon} /><span className="an-label">{label}</span>{short && <span className="an-short">{short}</span>}
    </button>
  );

  return (
    <div className="an-page">
      {tip}
      <h2 className="an-hidden">Analysis</h2>
      <div className="layout an-layout">
        <div className="an-board">
          {name(other(orientation))}
          <div className="an-board-row">
            <EvalBar key={opened} score={score ?? null} result={over?.result} orientation={orientation} />
            <Board
              fen={node.fen}
              orientation={orientation}
              movable="both"
              lastMove={node.uci || undefined}
              autoQueen={settings.autoQueen}
              coordinates={settings.showCoordinates}
              showLegal={settings.showLegalMoves}
              theme={settings.boardTheme}
              marks={marks}
              badge={badge}
              onMove={(uci) => play(current, [uci])}
            />
          </div>
          {name(orientation)}
          <div className="an-bar">
            <div className="an-nav">
              {nav("First position (Home)", "first", current === ROOT, () => go(ROOT))}
              {nav("Previous move (Left)", "previous", current === ROOT, () => go(node.parent))}
              {nav("Next move (Right)", "next", line.length < 2, () => go(line[1]))}
              {nav("Last position (End)", "last", line.length < 2, () => go(line[line.length - 1]))}
              {nav("Undo a move you added (Backspace)", "undo", current <= loaded, undo)}
              {nav("Flip the board (F)", "flip", false, () => setOrientation(other))}
            </div>
            <div className="an-tools">
              <Popover icon="bring" label="Import" name="Import a game or a position" className="an-small">
                {(close) => <ImportForm draft={importDraft} onImport={(text) => { importGame(text); close(); }} onCancel={close} />}
              </Popover>
              {tool("copy", "Copy PGN", "Copy the main line as PGN", () => copy("PGN", pgn), "PGN")}
              {tool("copy", "Copy FEN", "Copy this position as FEN", () => copy("FEN", () => node.fen), "FEN")}
              {tool("again", "Reset", "Clear the board for a new game", reset)}
            </div>
          </div>
          {/* The buttons change places: the second click of a double click is not meant for the one that has just come. */}
          <div className="an-foot" onClickCapture={(e) => { if (e.detail > 1) e.stopPropagation(); }}>
            <div role="status" className={"an-notice" + (notice?.bad ? " an-error" : "")}>{notice?.text}</div>
            {notice ? (
              <>
                {notice.undo && <button className="an-small" onClick={() => { setNotice(null); notice.undo!(); }}>Undo</button>}
                {notice.bad && <button className="icon-button" aria-label="Close this message" onClick={() => setNotice(null)}><Icon name="cross" /></button>}
              </>
            ) : away ? (
              <>
                <span className="an-parts">
                  <span>Your own line</span><span>, {away.from === ROOT ? "from the start" : "after " + moveLabel(tree, away.from)}</span>
                </span>
                {branch !== null && (
                  <button className="an-small" onClick={() => change("This is the main line now.", promote(tree, current), current)}>Make main line</button>
                )}
                <button className="an-small danger" onClick={deleteBranch}>Delete</button>
                <button className="an-small primary" title="Back to where you left the game (Esc)" onClick={() => go(away.from)}>
                  {loaded ? "Back to game" : "Back to main line"}
                </button>
              </>
            ) : branch !== null ? ( // the game itself, once another line is the main one
              <>
                <span className="an-parts">The game is a side line now.</span>
                <button className="an-small" onClick={() => change("This is the main line now.", promote(tree, current), current)}>Make main line</button>
              </>
            ) : loaded > 0 && (
              <span className="muted an-parts">
                <span>Move any piece to try your own line.</span><span>&nbsp;The game stays as it was.</span>
              </span>
            )}
          </div>
        </div>

        <div className="an-side">
          <EnginePanel
            options={options}
            onOptions={(o) => { setOptions(o); saveEngine(o); }}
            reviewing={!!job}
            fen={node.fen}
            over={over}
            update={live.update}
            error={live.error}
            reviewed={reviewed}
            onPlay={(m) => play(current, m)}
          />
          <section className="panel an-panel an-game" aria-label="Game">
            <p className="an-opening" title={opening || undefined}>
              {opening || !tree.startFen ? <><span className="muted">Opening</span> {opening || "\u2013"}</> : <span className="muted">From a set-up position</span>}
            </p>
            <MoveList tree={tree} current={current} classes={classes} onGo={go} tipFor={tipFor} />
          </section>
          <ReviewPanel
            tree={tree}
            current={current}
            review={review}
            progress={job && progress}
            error={reviewError}
            canReview={mainMoves.length > 0}
            names={doc}
            auto={auto}
            onAuto={changeAuto}
            onStart={startReview}
            onStop={() => setJob(null)}
            bindTip={bindTip}
            onGo={go}
            onPlay={play}
          />
        </div>
      </div>
    </div>
  );
}
