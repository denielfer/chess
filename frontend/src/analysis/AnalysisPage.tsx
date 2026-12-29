import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorText, library, type Game, type GameReview, type Settings } from "../api";
import { Board, type Mark } from "../shared/Board";
import { other, toPgn, type Color } from "../shared/chess";
import { EvalBar } from "../shared/EvalBar";
import { Icon } from "../shared/Icon";
import { moveSounds, playStep } from "../shared/sound";
import { useTip } from "../shared/Tip";
import { useLive } from "../shared/useLive";
import "./analysis.css";
import { classOf, outdated } from "./classes";
import { classIcon } from "./classIcons";
import { ClassTip } from "./ClassTip";
import { storyOf } from "./explain";
import { EnginePanel, LIMITS, type EngineOptions } from "./EnginePanel";
import { fits } from "./graph";
import { readImport } from "./importText";
import { MoveList } from "./MoveList";
import { ReviewPanel, SPEEDS, type SpeedId } from "./ReviewPanel";
import {
  addLine, departure, gameLine, lineFrom, mainLine, moveLabel, movesOf, newTree, outcome, pathTo, promote, remove, ROOT, sibling,
  treeFrom, undoMove, variationStart,
  type Tree,
} from "./tree";
import { useReview, type ReviewJob } from "./useReview";

export interface AnalysisPageProps { settings: Settings; active: boolean; target: Game | null }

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
  /** ids are the nodes of the reviewed line, root first. */
  review: { data: GameReview; ids: number[] } | null;
}

interface Job { req: ReviewJob; ids: number[]; game: Game | null }
interface Notice { text: string; undo?: Doc; bad?: boolean }

const emptyDoc = (): Doc => ({
  tree: newTree(), current: ROOT, white: "White", black: "Black", result: "*", reason: "", loaded: [], game: null, review: null,
});

function docFromGame(g: Game): Doc {
  const moves = g.moves ?? [];
  const tree = treeFrom(g.startFen, moves);
  return {
    tree, current: ROOT, white: g.white || "White", black: g.black || "Black", result: g.result || "*", reason: g.reason,
    date: g.playedAt || undefined, loaded: moves, game: g.id ? g : null,
    review: fits(g.review, moves.length) ? { data: g.review, ids: mainLine(tree) } : null,
  };
}

const sameMoves = (a: string[], b: string[]) => a.length === b.length && a.every((m, i) => m === b[i]);
const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.matches('textarea, select, input:not([type="checkbox"])'));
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
  const [options, setOptions] = useState<EngineOptions>({ on: true, lines: 3, limit: "d24", arrows: true });
  const [job, setJob] = useState<Job | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [importing, setImporting] = useState(false);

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
    setImporting(false);
    setDoc(d);
    setOrientation(side);
  };

  useEffect(() => {
    if (!target) return;
    try {
      open(docFromGame(target), target.playerColor === "black" ? "black" : "white");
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

  /** A review only makes sense while all of its moves exist. */
  const reviewFor = (d: Doc, t: Tree) => (d.review?.ids.every((id) => t.nodes[id]) ? d.review : null);
  const deleteBranch = () => {
    if (!away) return;
    // Inside a variation of the user's own line, delete only that one.
    const first = branch !== null && branch > away.first ? branch : away.first;
    const after = remove(tree, first);
    setNotice({ text: "Moves deleted.", undo: doc });
    setDoc({ ...doc, tree: after, current: tree.nodes[first].parent, review: reviewFor(doc, after) });
  };
  const undo = useCallback(() => setDoc((d) => {
    const r = undoMove(d.tree, d.current, d.loaded.length);
    return { ...d, tree: r.tree, current: r.id, review: reviewFor(d, r.tree) };
  }), []);

  const latest = useRef({ tree, current, away });
  latest.current = { tree, current, away };
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const undoKey = e.key === "Backspace" || (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey));
      if (undoKey && !e.defaultPrevented && !isField(e.target)) {
        e.preventDefault();
        undo();
        return;
      }
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || isField(e.target)) return;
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
      (e) => setReviewError("The review is done, but it could not be saved: " + errorText(e)),
    );
  });
  const startReview = (speed: SpeedId) => {
    setReviewError("");
    setJob(jobFor(doc, speed));
  };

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
  const pgn = () =>
    toPgn({
      white: doc.white, black: doc.black, startFen: tree.startFen, moves: mainMoves, date: doc.date,
      result: intact ? doc.result : outcome(tree, main[main.length - 1])?.result ?? "*",
    });

  const importText = (text: string) => {
    const g = readImport(text);
    const t = treeFrom(g.startFen, g.moves);
    open({ ...emptyDoc(), tree: t, white: g.white, black: g.black, result: g.result, date: g.date, loaded: g.moves }, "white");
  };
  const reset = () => {
    open(emptyDoc(), "white");
    if (doc.tree.nextId > 1 || doc.tree.startFen) setNotice({ text: "Board reset.", undo: doc });
  };

  const name = (c: Color) => (
    <div className="an-name">
      <i className={"an-side-dot " + c} />
      <span>{doc[c]}</span>
      {c === orientation && intact && doc.result !== "*" && (
        <span className="muted an-result">{doc.result.replace(/1\/2/g, "\u00bd")}{doc.reason && ", " + doc.reason}</span>
      )}
    </div>
  );
  const line = lineFrom(tree, current);
  const nav = (label: string, icon: "first" | "previous" | "next" | "last", to: number, off: boolean) => (
    <button className="an-icon" aria-label={label} title={label} disabled={off} onClick={() => go(to)}>
      <Icon name={icon} />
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
            <EvalBar score={score ?? null} result={over?.result} orientation={orientation} />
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
          <div className="an-nav">
            {nav("First position (Home)", "first", ROOT, current === ROOT)}
            {nav("Previous move (Left)", "previous", node.parent, current === ROOT)}
            {nav("Next move (Right)", "next", line[1], line.length < 2)}
            {nav("Last position (End)", "last", line[line.length - 1], line.length < 2)}
            <button
              className="an-icon" aria-label="Undo move (Backspace)" title="Undo a move you added (Backspace)"
              disabled={current <= loaded} onClick={undo}
            >
              <Icon name="undo" />
            </button>
            <button className="an-icon" aria-label="Flip board" title="Flip board" onClick={() => setOrientation(other)}>
              <Icon name="flip" />
            </button>
            {away && (
              <button className="primary an-back" title="Back to where you left the game (Esc)" onClick={() => go(away.from)}>
                {loaded ? "Back to game" : "Back to main line"}
              </button>
            )}
          </div>
        </div>

        <div className="an-side">
          {importing && <ImportForm onImport={importText} onCancel={() => setImporting(false)} />}
          <EnginePanel
            options={options}
            onOptions={setOptions}
            reviewing={job ? progress : null}
            onStopReview={() => setJob(null)}
            fen={node.fen}
            over={over}
            update={live.update}
            error={live.error}
            reviewed={reviewed}
            onPlay={(m) => play(current, m)}
          />
          <section className="panel an-panel an-moves-panel" aria-label="Game">
            <MoveList tree={tree} current={current} classes={classes} onGo={go} tipFor={tipFor} />
            {away ? (
              <div className="row an-variation">
                <span className="an-branch">
                  Your own line, {away.from === ROOT ? "from the start" : "after " + moveLabel(tree, away.from)}
                </span>
                {branch !== null && (
                  <button onClick={() => setDoc((d) => ({ ...d, tree: promote(d.tree, d.current) }))}>Make main line</button>
                )}
                <button className="danger" onClick={deleteBranch}>Delete</button>
              </div>
            ) : loaded > 0 && (
              <p className="muted an-tip">Move any piece to try your own line. The game stays as it was.</p>
            )}
            <div className="row an-tools">
              <button aria-expanded={importing} onClick={() => setImporting(!importing)}>Import</button>
              <button onClick={() => copy("PGN", pgn)}>Copy PGN</button>
              <button onClick={() => copy("FEN", () => node.fen)}>Copy FEN</button>
              <button onClick={reset}>Reset</button>
            </div>
            <div role="status" className={"an-notice" + (notice?.bad ? " an-error" : "")}>
              {notice?.text}
              {notice?.undo && (
                <button onClick={() => { setJob(null); setDoc(notice.undo!); setNotice(null); }}>Undo</button>
              )}
            </div>
          </section>
          <ReviewPanel
            tree={tree}
            current={current}
            review={doc.review}
            running={!!job}
            error={reviewError}
            canReview={mainMoves.length > 0}
            names={doc}
            onStart={startReview}
            auto={auto}
            bindTip={bindTip}
            onAuto={changeAuto}
            onGo={go}
            onPlay={play}
          />
        </div>
      </div>
    </div>
  );
}

function ImportForm({ onImport, onCancel }: { onImport: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="panel an-panel an-import"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onImport(text);
        } catch (err) {
          setError(errorText(err));
        }
      }}
      onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
    >
      <label htmlFor="an-import-text">Paste a PGN game or a FEN position</label>
      <textarea
        id="an-import-text"
        rows={5}
        autoFocus
        spellCheck={false}
        value={text}
        aria-invalid={!!error}
        onChange={(e) => { setText(e.target.value); setError(""); }}
      />
      {error && <p className="an-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="primary">Load</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
