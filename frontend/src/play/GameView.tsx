import { useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import type { Settings } from "../api";
import { Board } from "../shared/Board";
import { EvalBar } from "../shared/EvalBar";
import { Icon } from "../shared/Icon";
import { play } from "../shared/sound";
import { useLive } from "../shared/useLive";
import { other, type Color } from "../shared/chess";
import { clockText, lowTimeMs, remaining, type Clock } from "./clock";
import { Confirm } from "./Confirm";
import { endText, engineToMove, movesOf, takeBackTo, type Action, type Game } from "./game";
import { material, moveRows, type Material, type PieceLetter } from "./view";

interface Props {
  game: Game;
  syncKey: number;
  settings: Settings;
  active: boolean;
  dispatch: Dispatch<Action>;
  /** Undefined while there is nothing to analyse yet. */
  onAnalyse?: () => void;
  onRematch: () => void;
  onToggleEval: () => void;
  notice?: React.ReactNode;
}

export function GameView({ game, syncKey, settings, active, dispatch, onAnalyse, onRematch, onToggleEval, notice }: Props) {
  const [flipped, setFlipped] = useState(false);
  const { config, pos, end, view } = game;
  const me = config.playerColor;
  const moves = useMemo(() => movesOf(game), [game.plies]);
  const shown = view ?? moves.length;
  const bottom = flipped ? other(me) : me;
  const taken = useMemo(() => material(pos.fens, moves, shown), [pos, moves, shown]);
  const thinking = engineToMove(game);

  // Rests while the opponent thinks, so that it never takes processor time from them.
  const over = shown === moves.length ? pos.over : null;
  const { update } = useLive({
    enabled: settings.showEvalBar && active && !thinking && !over,
    startFen: config.startFen, moves: moves.slice(0, shown), multiPv: 1, depth: 22, moveTimeMs: 1000,
  });
  const look = (ply: number) => dispatch({ type: "look", ply });

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]")) return;
      const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: moves.length }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      dispatch({ type: "look", ply: to });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, shown, moves.length, dispatch]);

  const bar = (color: Color) => (
    <div className="play-bar">
      <span className="play-name" title={color === me ? undefined : config.preset.description || undefined}>
        {color === me ? settings.playerName.trim() || "You" : config.preset.name}
      </span>
      <Taken material={taken} color={color} />
      <span className="play-turn">
        {!end && pos.turn === color && (color === me ? "to move" : thinking ? "thinking…" : "paused")}
      </span>
      {game.clock && <ClockFace clock={game.clock} color={color} />}
    </div>
  );

  return (
    <div className="play-game" data-eval={settings.showEvalBar || undefined}>
      <div className="play-table">
        {bar(other(bottom))}
        <div className="play-board">
          {settings.showEvalBar && (
            <EvalBar score={update?.lines?.[0]?.score ?? null} result={over?.result} orientation={bottom} />
          )}
          <Board
            fen={pos.fens[shown]}
            orientation={bottom}
            movable={end || view !== null ? null : me}
            lastMove={moves[shown - 1]}
            premoves={settings.premoves}
            autoQueen={settings.autoQueen}
            coordinates={settings.showCoordinates}
            showLegal={settings.showLegalMoves}
            theme={settings.boardTheme}
            syncKey={syncKey}
            onMove={(uci) => dispatch({ type: "playerMove", uci, now: performance.now() })}
            onPremove={() => play("tick", settings)}
          />
        </div>
        {bar(bottom)}
      </div>

      <section className="panel play-side" aria-label="Game">
        <Status game={game} thinking={thinking} dispatch={dispatch} />
        <MoveList game={game} shown={shown} onLook={look} />
        <div className="play-nav">
          <button type="button" aria-label="First position" disabled={shown === 0} onClick={() => look(0)}><Icon name="first" /></button>
          <button type="button" aria-label="Previous move" disabled={shown === 0} onClick={() => look(shown - 1)}><Icon name="previous" /></button>
          <button type="button" aria-label="Next move" disabled={view === null} onClick={() => look(shown + 1)}><Icon name="next" /></button>
          <button type="button" aria-label="Latest position" disabled={view === null} onClick={() => look(moves.length)}><Icon name="last" /></button>
          <button type="button" className="play-flip" aria-label="Flip board" title="Flip board" onClick={() => setFlipped(!flipped)}>
            <Icon name="flip" />
          </button>
          <button
            type="button" className="play-eval" aria-pressed={settings.showEvalBar}
            title="Show who stands better, beside the board" onClick={onToggleEval}
          >
            Eval bar
          </button>
        </div>
        {notice}
        {end ? (
          <div className="play-actions">
            <button type="button" className="primary" onClick={onRematch}>Rematch, colours swapped</button>
            <button type="button" disabled={!onAnalyse} onClick={onAnalyse}>Analyse</button>
            <button type="button" onClick={() => dispatch({ type: "close" })}>New game</button>
          </div>
        ) : (
          <div className="play-actions">
            <button
              type="button" className="play-takeback" disabled={takeBackTo(game) < 0}
              onClick={() => dispatch({ type: "takeBack", now: performance.now() })}
            >
              <Icon name="undo" /> Take back
            </button>
            <button type="button" onClick={() => dispatch({ type: "offerDraw", now: performance.now() })}>Offer draw</button>
            <Confirm
              label="Resign" question="Resign this game?" yes="Resign" no="Keep playing"
              onYes={() => dispatch({ type: "resign", now: performance.now() })}
            />
            <Confirm
              label="New game" question="Leave this game? It will not be saved." yes="Leave" no="Keep playing"
              onYes={() => dispatch({ type: "close" })}
            />
          </div>
        )}
      </section>
    </div>
  );
}

function Status({ game, thinking, dispatch }: { game: Game; thinking: boolean; dispatch: Dispatch<Action> }) {
  const { end, view, engineError, notice, pos, config } = game;
  if (engineError) {
    return (
      <div className="play-status" role="alert">
        <h2>The engine did not move</h2>
        <p className="play-error">{engineError}</p>
        <div className="row">
          <button type="button" className="primary" onClick={() => dispatch({ type: "retry", now: performance.now() })}>
            Retry
          </button>
          {game.clock && <span className="muted">The clock is paused.</span>}
        </div>
      </div>
    );
  }
  const over = end && endText(end, config.playerColor, config.preset.name);
  const title = over ? over.title : thinking ? `${config.preset.name} is thinking` : "Your move";
  const detail = over
    ? over.detail
    : view !== null
      ? "You are looking back. The game goes on."
      : notice || (pos.check ? "Check." : "");
  return (
    <div className="play-status" role="status">
      <h2>{title}</h2>
      <p className="muted">{detail}</p>
    </div>
  );
}

function MoveList({ game, shown, onLook }: { game: Game; shown: number; onLook: (ply: number) => void }) {
  const rows = useMemo(() => moveRows(game.pos.fens[0], game.pos.sans), [game.pos]);
  const box = useRef<HTMLDivElement>(null);

  // Scroll the list only, never the page.
  useEffect(() => {
    const list = box.current;
    if (!list) return;
    const current = list.querySelector<HTMLElement>("[aria-current]");
    if (!current) list.scrollTop = 0;
    else if (current.offsetTop < list.scrollTop) list.scrollTop = current.offsetTop;
    else if (current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = current.offsetTop + current.offsetHeight - list.clientHeight;
    }
  }, [shown, rows]);

  const cell = (m: { san: string; ply: number } | null, missing: string) =>
    m ? (
      <button
        type="button" aria-current={m.ply === shown ? "true" : undefined} tabIndex={m.ply === shown ? 0 : -1}
        onClick={() => onLook(m.ply)}
      >
        {m.san}
      </button>
    ) : (
      <span className="muted">{missing}</span>
    );
  return (
    <div ref={box} className="play-moves" role="group" aria-label="Moves">
      {rows.length === 0 && <p className="muted">No moves yet.</p>}
      {rows.map((r) => (
        <div key={r.no} className="play-move-row">
          <span className="muted num">{r.no}.</span>
          {cell(r.white, "…")}
          {cell(r.black, "")}
        </div>
      ))}
    </div>
  );
}

const PIECES: Record<PieceLetter, [string, string]> = {
  p: ["♟", "pawn"], n: ["♞", "knight"], b: ["♝", "bishop"], r: ["♜", "rook"], q: ["♛", "queen"],
};

/** What a side has captured, and its lead in points. */
function Taken({ material, color }: { material: Material; color: Color }) {
  const list = material.taken[color];
  const lead = color === "white" ? material.lead : -material.lead;
  if (!list.length && lead <= 0) return <span className="play-taken" />;
  const counts = (Object.keys(PIECES) as PieceLetter[])
    .map((p) => [p, list.filter((x) => x === p).length] as const)
    .filter(([, n]) => n > 0);
  const words = counts.map(([p, n]) => `${n} ${PIECES[p][1]}${n > 1 ? "s" : ""}`).join(", ");
  const label = [words && `Captured ${words}`, lead > 0 && `${lead} points ahead`].filter(Boolean).join("; ");
  return (
    <span className="play-taken" role="img" aria-label={label} title={label}>
      {/* U+FE0E keeps the pawn from turning into an emoji. */}
      {counts.map(([p, n]) => <span key={p} className="play-taken-set">{(PIECES[p][0] + "\uFE0E").repeat(n)}</span>)}
      {lead > 0 && <span className="num">+{lead}</span>}
    </span>
  );
}

function ClockFace({ clock, color }: { clock: Clock; color: Color }) {
  const [, tick] = useState(0);
  const running = clock.running === color;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(timer);
  }, [running]);
  const left = remaining(clock, color, performance.now());
  return (
    <span
      className="play-clock num" role="timer" aria-label={color === "white" ? "White's clock" : "Black's clock"}
      data-running={running || undefined} data-low={left < lowTimeMs(clock.initialMs) || undefined}
    >
      {clockText(left)}
    </span>
  );
}
