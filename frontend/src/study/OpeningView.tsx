import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Settings } from "../api";
import { Board, type Mark } from "../shared/Board";
import { lineToSan, replay, START_FEN } from "../shared/chess";
import { moveSounds, play, playStep, stepSounds } from "../shared/sound";
import { linesOf, sideOf, sidesOf, type Line } from "./lines";
import { Moves } from "./Moves";
import { begin, finished, learned as isLearned, reduce, sideName, sisterLine, toMove, type Practice } from "./practice";
import type { OpeningText } from "./types";

interface Props {
  opening: OpeningText;
  /** Name of the line to start on, of the side that chooses the opening; the main one without it. */
  firstLine?: string;
  settings: Settings;
  active: boolean;
  learned: Set<string>;
  onLearned: (id: string) => void;
  onBack: () => void;
  /** Plays on against the engine from the end of the line. Undefined while there is no opponent. */
  onPlayOn?: (line: Line) => void;
}

/** How long the other side waits before it answers, in ms. */
const REPLY = 450;

export function OpeningView({ opening, firstLine, settings, active, learned, onLearned, onBack, onPlayOn }: Props) {
  const sides = useMemo(() => ({ white: linesOf(opening, "white"), black: linesOf(opening, "black") }), [opening]);
  const [line, setLine] = useState<Line>(() => sides[sideOf(opening)].find((l) => l.name === firstLine) ?? sides[sideOf(opening)][0]);
  const [ply, setPly] = useState(0);
  const [practice, dispatch] = useReducer(reduce, null);
  const [practising, setPractising] = useState(false);
  const { fens, sans } = useMemo(() => replay(START_FEN, line.steps.map((s) => s.uci)), [line]);

  const drill = practising ? practice : null;
  const view = drill ? drill.ply : ply;
  const total = line.steps.length;
  const lines = sides[line.side];

  const choose = (l: Line) => {
    setLine(l);
    setPly(0);
    setPractising(false);
  };
  const go = (to: number) => {
    const next = Math.max(0, Math.min(total, to));
    if (next === ply) return;
    playStep(stepSounds(sans, ply, next), settings);
    setPly(next);
  };
  const start = () => {
    dispatch({ type: "load", state: begin(line, fens) });
    setPractising(true);
  };
  const read = (at: number) => {
    setPractising(false);
    setPly(at);
  };

  // The other side answers by itself, only while the page is on screen.
  useEffect(() => {
    if (!drill || !active || finished(drill) || toMove(drill)) return;
    const { line: { id }, ply: at } = drill;
    const t = setTimeout(() => dispatch({ type: "reply", id, ply: at }), REPLY);
    return () => clearTimeout(t);
  }, [drill, active]);

  useEffect(() => {
    if (drill && isLearned(drill)) onLearned(drill.line.id);
  }, [drill]);

  usePracticeSounds(drill, sans, settings);
  useKeys(active && !practising, ply, total, go);

  const marks = useMemo<Mark[]>(() => {
    if (!drill?.hint) return [];
    const uci = drill.line.steps[drill.ply].uci;
    const orig = uci.slice(0, 2);
    return [drill.hint === 2 ? { orig, dest: uci.slice(2, 4), brush: "green" } : { orig, brush: "green" }];
  }, [drill]);

  return (
    <div className="layout sy-layout">
      <div className="sy-board" role="group" aria-label="Study board">
        <Board
          fen={fens[view]}
          lastMove={line.steps[view - 1]?.uci}
          orientation={line.side}
          movable={drill && toMove(drill) ? line.side : null}
          autoQueen={settings.autoQueen}
          coordinates={settings.showCoordinates}
          showLegal={settings.showLegalMoves}
          theme={settings.boardTheme}
          marks={marks}
          syncKey={drill?.sync}
          onMove={(uci) => dispatch({ type: "move", uci })}
        />
      </div>

      <div className="sy-side">
        <header className="sy-head">
          <button onClick={onBack}>All openings</button>
          <h2>{opening.name}</h2>
        </header>

        <section className="panel sy-lesson" aria-label="Lesson">
          <h3>{line.name}</h3>
          {drill ? (
            <Drill state={drill} lines={lines} onHint={() => dispatch({ type: "hint" })} onRestart={() => dispatch({ type: "restart" })} onRead={read} onPlayOn={onPlayOn && (() => onPlayOn(line))} />
          ) : (
            <>
              <div className="sy-text" role="status">
                {ply === 0 ? <p>{line.about}</p> : <Why line={line} ply={ply} />}
                {ply === total && <p><strong>What now?</strong> {line.plan}</p>}
              </div>
              <Moves startFen={START_FEN} sans={sans} view={ply} onGo={go} />
              <div className="row">
                <button aria-disabled={ply === 0} onClick={() => go(ply - 1)}>Previous move</button>
                <button className={ply < total ? "primary" : undefined} aria-disabled={ply === total} onClick={() => go(ply + 1)}>Next move</button>
                <button className={ply === total ? "primary" : undefined} onClick={start}>Practise</button>
                {ply === total && onPlayOn && <button onClick={() => onPlayOn(line)}>Play on from here</button>}
              </div>
            </>
          )}
        </section>

        <section className="panel sy-lines" aria-label="Lines">
          <div className="sy-sides" role="group" aria-label="Side">
            {sidesOf(opening).map((c, i) => (
              <button key={c} aria-pressed={line.side === c} onClick={() => { if (line.side !== c) choose(sides[c][0]); }}>
                {`${i ? "Play against it" : "Play it"} with ${sideName(c)}`}
              </button>
            ))}
          </div>
          {lines.map((l, i) => (
            <div key={l.id} className="sy-group">
              {i < 2 && <h4 className="muted">{i === 0 ? "Main line" : "Alternatives"}</h4>}
              <button className="sy-line" aria-current={l.id === line.id || undefined} onClick={() => choose(l)}>
                <span>{l.name}</span>
                {learned.has(l.id) && <span className="sy-learned">Learned</span>}
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

/** The last move and why it was played. */
function Why({ line, ply }: { line: Line; ply: number }) {
  const { san, why } = line.steps[ply - 1];
  const number = `${Math.ceil(ply / 2)}${ply % 2 ? "." : "…"}`;
  return <p><strong className="num">{number} {san}</strong> {why}</p>;
}

interface DrillProps { state: Practice; lines: Line[]; onHint: () => void; onRestart: () => void; onRead: (ply: number) => void; onPlayOn?: () => void }

function Drill({ state, lines, onHint, onRestart, onRead, onPlayOn }: DrillProps) {
  const { line, ply, hint, wrong, slips } = state;
  const done = finished(state);
  const mine = toMove(state);
  const own = lastOwn(state);
  return (
    <>
      <div className="sy-text" role="status">
        {/* A new element each time, so that a repeated message is announced again. */}
        <p key={state.sync}>{message(state, lines)}</p>
        {!wrong && own > 0 && <Why line={line} ply={own} />}
        {done && <p><strong>What now?</strong> {line.plan}</p>}
      </div>
      <Moves rows startFen={START_FEN} sans={line.steps.slice(0, ply).map((s) => s.san)} view={ply} />
      <div className="row">
        {!done && (
          <button aria-disabled={!mine || hint === 2} onClick={onHint}>{hint === 0 ? "Hint" : "Show the move"}</button>
        )}
        <button className={done && slips ? "primary" : undefined} onClick={onRestart}>Start again</button>
        {done && onPlayOn && <button className={slips ? undefined : "primary"} onClick={onPlayOn}>Play on from here</button>}
        <button onClick={() => onRead(ply)}>Back to the lesson</button>
      </div>
    </>
  );
}

/** How many moves had been played after the learner's latest one; 0 before the first. */
function lastOwn({ line, ply }: Practice): number {
  const first = line.side === "white" ? 1 : 0;
  return ply % 2 === first ? ply : ply - 1;
}

function message(s: Practice, lines: Line[]): string {
  if (finished(s)) {
    if (!s.slips) return "The whole line, without help. It is marked as learned.";
    return `End of the line, with ${s.slips} ${s.slips === 1 ? "wrong move or hint" : "wrong moves or hints"}. Play it without any to mark it as learned.`;
  }
  if (s.wrong) {
    const san = lineToSan(s.fens[s.ply], [s.wrong])[0];
    const sister = sisterLine(lines, s, s.wrong);
    return sister ? `${san} belongs to another line, “${sister.name}”. Find the move of this one.` : `${san} is not the move of this line. Try another one.`;
  }
  const { san } = s.line.steps[s.ply];
  if (s.hint === 2) return `The move is ${san}.`;
  if (s.hint === 1) return "It is the marked piece.";
  if (!toMove(s)) return s.ply ? "Right." : `${sideName(s.line.side === "white" ? "black" : "white")} begins.`;
  return s.ply < 2 ? `Play the line from memory. You have ${sideName(s.line.side)}.` : "Your move.";
}

function usePracticeSounds(s: Practice | null, sans: string[], settings: Settings) {
  const heard = useRef<Practice | null>(null);
  useEffect(() => {
    const before = heard.current;
    heard.current = s;
    if (!s || !before || s.line !== before.line) return;
    if (s.wrong && s.sync !== before.sync) play("wrong", settings);
    else if (s.ply === before.ply + 1) {
      const names = moveSounds(sans[before.ply]);
      play(isLearned(s) ? [names[0], "solved"] : names, settings, !toMove(before));
    }
    // The settings only matter at the moment of a sound.
  }, [s]);
}

function useKeys(on: boolean, ply: number, total: number, go: (ply: number) => void) {
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      const to = { ArrowLeft: ply - 1, ArrowRight: ply + 1, Home: 0, End: total }[e.key];
      if (to === undefined || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable]")) return;
      e.preventDefault();
      go(to);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
}
