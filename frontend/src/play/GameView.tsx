import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode } from "react";
import type { Settings } from "../api";
import { Board } from "../shared/Board";
import { EvalBar } from "../shared/EvalBar";
import { Icon, type IconName } from "../shared/Icon";
import { plainKey } from "../shared/keys";
import { play } from "../shared/sound";
import { useLive } from "../shared/useLive";
import { useOpening } from "../shared/useOpening";
import { other, type Color } from "../shared/chess";
import { AfterGame } from "./AfterGame";
import { clockText, lowTimeMs, remaining, type Clock } from "./clock";
import { Confirm } from "./Confirm";
import { endText, engineToMove, localEndText, movesOf, outcomeOf, takeBackTo, type Action, type Game, type Outcome } from "./game";
import { mannerOf } from "./opponents";
import { Problem } from "./Problem";
import { timeLabel } from "./setup";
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
  notice?: ReactNode;
}

const SIDE: Record<Color, string> = { white: "White", black: "Black" };

export function GameView({ game, syncKey, settings, active, dispatch, onAnalyse, onRematch, onToggleEval, notice }: Props) {
  const [flipped, setFlipped] = useState(false);
  const { config, pos, end, view, engineError } = game;
  const me = config.playerColor;
  const moves = useMemo(() => movesOf(game), [game.plies]);
  const shown = view ?? moves.length;
  const { local } = config;
  // After the last move the board stays with the one who made it.
  const near = !local?.turnBoard ? me : pos.over ? other(pos.turn) : pos.turn;
  const bottom = flipped ? other(near) : near;
  const taken = useMemo(() => material(pos.fens, moves, shown), [pos, moves, shown]);
  const thinking = engineToMove(game);
  const opening = useOpening(config.startFen, moves);

  // Rests while the opponent thinks, so that it never takes processor time from them.
  const over = shown === moves.length ? pos.over : null;
  const { update } = useLive({
    enabled: settings.showEvalBar && active && !thinking && !over,
    startFen: config.startFen, moves: moves.slice(0, shown), multiPv: 1, depth: 22, moveTimeMs: 1000,
  });
  const look = (ply: number) => dispatch({ type: "look", ply });
  const flip = () => setFlipped((f) => !f);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (!plainKey(e)) return;
      const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: moves.length }[e.key];
      if (to !== undefined) look(to);
      else if (e.key.toLowerCase() === "f") flip();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, shown, moves.length, dispatch]);

  const bar = (color: Color) => {
    const name = color === me ? settings.playerName.trim() || "You" : config.preset.name;
    return (
      <div className="play-bar">
        <span className={"play-dot " + color} role="img" aria-label={SIDE[color]} title={SIDE[color]} />
        <span className="play-name" title={color === me ? name : [name, mannerOf(config.preset)].filter(Boolean).join(": ")}>{name}</span>
        <Taken material={taken} color={color} />
        <span className="play-turn">
          {!end && pos.turn === color && (local || color === me ? "to move" : thinking ? "thinking…" : "paused")}
        </span>
        {game.clock && <ClockFace clock={game.clock} color={color} />}
      </div>
    );
  };
  const step = (icon: IconName, name: string, key: string, ply: number, off: boolean) => (
    <button type="button" className={"play-" + icon} aria-label={name} title={`${name} (${key})`} aria-disabled={off} onClick={() => look(ply)}>
      <Icon name={icon} />
    </button>
  );

  return (
    <div className="play-game">
      <div className="play-table">
        {bar(other(bottom))}
        {settings.showEvalBar && (
          <EvalBar score={update?.lines?.[0]?.score ?? null} result={over?.result} orientation={bottom} />
        )}
        <Board
          fen={pos.fens[shown]}
          orientation={bottom}
          movable={end || view !== null ? null : local ? "both" : me}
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
        {bar(bottom)}
      </div>

      <section className="panel play-side" aria-label="Game">
        <Status game={game} thinking={thinking} opening={opening} />
        <MoveList game={game} shown={shown} active={active} crowded={!!engineError || !!notice} onLook={look} />
        {engineError && (
          <Problem text={engineError} retry="Try again" onRetry={() => dispatch({ type: "retry", now: performance.now() })} />
        )}
        {notice}
        <div className="play-nav" data-back={view === null ? undefined : ""}>
          {step("first", "First position", "Home", 0, shown === 0)}
          {step("previous", "Previous move", "\u2190", shown - 1, shown === 0)}
          {step("next", "Next move", "\u2192", shown + 1, view === null)}
          {step("last", "Latest position", "End", moves.length, view === null)}
          <button type="button" aria-label="Flip the board" title="Flip the board (F)" onClick={flip}><Icon name="flip" /></button>
          <button
            type="button" className="play-eval" aria-pressed={settings.showEvalBar}
            title="Show who stands better, beside the board" onClick={onToggleEval}
          >
            <Icon name="bar" /><span>Eval bar</span>
          </button>
        </div>
        {end ? (
          <AfterGame className="play-actions play-buttons">
            <button type="button" className="primary with-icon" onClick={onRematch}><Icon name="again" />Rematch, colours swapped</button>
            <button type="button" className="with-icon" disabled={!onAnalyse} onClick={onAnalyse}><Icon name="analysis" />Analyse</button>
            <button type="button" className="with-icon" onClick={() => dispatch({ type: "close" })}><Icon name="plus" />New game</button>
          </AfterGame>
        ) : (
          <Confirm className="play-actions" about={local && String(moves.length)}>
            {(ask) => (
              <>
                <button
                  type="button" className="with-icon" aria-disabled={takeBackTo(game) < 0}
                  onClick={() => dispatch({ type: "takeBack", now: performance.now() })}
                >
                  <Icon name="undo" />Take back
                </button>
                <button
                  type="button" className="with-icon"
                  onClick={() => {
                    const draw = () => dispatch({ type: "offerDraw", now: performance.now() });
                    if (local) ask({ text: "Do both players agree to a draw?", yes: "Agree", no: "Keep playing", onYes: draw });
                    else draw();
                  }}
                >
                  <Icon name="equals" />{local ? "Agree a draw" : "Offer draw"}
                </button>
                <button
                  type="button" className="with-icon"
                  onClick={() => ask({
                    text: local ? `Does ${SIDE[pos.turn]} resign?` : "Resign this game?", yes: "Resign", no: "Keep playing",
                    onYes: () => dispatch({ type: "resign", now: performance.now() }),
                  })}
                >
                  <Icon name="flag" />Resign
                </button>
                <button
                  type="button" className="with-icon"
                  onClick={() => ask({
                    text: "Leave this game? It will not be saved.", yes: "Leave", no: "Keep playing",
                    onYes: () => dispatch({ type: "close" }),
                  })}
                >
                  <Icon name="plus" />New game
                </button>
              </>
            )}
          </Confirm>
        )}
      </section>
    </div>
  );
}

const MARK: Record<Outcome, IconName> = { won: "check", drawn: "equals", lost: "cross" };

/** Three lines that are always there, one for each thing it tells. */
function Status({ game, thinking, opening }: { game: Game; thinking: boolean; opening: string }) {
  const { end, view, engineError, notice, pos, config, plies } = game;
  const { local } = config;
  const outcome = end && (local && end.result !== "1/2-1/2" ? "won" : outcomeOf(end.result, config.playerColor));
  const over = end && (local ? localEndText(end) : endText(end, config.playerColor, config.preset.name));
  const count = Math.ceil(plies.length / 2);
  const detail =
    over ? over.detail
    : view !== null ? notice || "Looking back. The game goes on."
    : engineError && game.clock ? "The clock is paused."
    : notice || (pos.check ? "Check." : local ? `Two players, ${timeLabel(config.timeControl)}.` : `You play ${SIDE[config.playerColor]}, ${timeLabel(config.timeControl)}.`);
  return (
    <div className="play-status" role="status" data-outcome={outcome ?? undefined}>
      <h2>
        {outcome && <span className="play-mark"><Icon name={MARK[outcome]} /></span>}
        {over ? over.title
        : engineError ? "The engine did not move"
        : thinking ? <><span className="play-who">{config.preset.name}</span> is thinking</>
        : local ? `${SIDE[pos.turn]} to move`
        : "Your move"}
        {over && <span className="play-count num">{count} {count === 1 ? "move" : "moves"}</span>}
      </h2>
      <p title={detail}>{detail}</p>
      <p title={opening}>{opening}</p>
    </div>
  );
}

interface MoveListProps {
  game: Game;
  shown: number;
  /** On the screen. A hidden list cannot scroll. */
  active: boolean;
  /** Something below takes a part of its room. */
  crowded: boolean;
  onLook: (ply: number) => void;
}

function MoveList({ game, shown, active, crowded, onLook }: MoveListProps) {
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
  }, [shown, rows, active, crowded]);

  const cell = (m: { san: string; ply: number } | null, missing: string) =>
    m ? (
      <button
        type="button" aria-current={m.ply === shown ? "true" : undefined} tabIndex={m.ply === (shown || 1) ? 0 : -1}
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
