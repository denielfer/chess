import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Settings } from "../api";
import { Board, type Mark } from "../shared/Board";
import { lineToSan, replay, START_FEN } from "../shared/chess";
import { Icon } from "../shared/Icon";
import { plainKey } from "../shared/keys";
import { moveSounds, play, playStep, stepSounds } from "../shared/sound";
import { Head } from "./Head";
import { linesOf, sideOf, sidesOf, type Line } from "./lines";
import { Moves } from "./Moves";
import { begin, finished, learned as isLearned, reduce, sideName, sisterLine, toMove, type Practice } from "./practice";
import type { OpeningText } from "./types";
import { stepTo, useKeys } from "./useKeys";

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
  useKeys(active, (e) => {
    if (!plainKey(e)) return false;
    if (drill) {
      if (e.key.toLowerCase() !== "h") return false;
      dispatch({ type: "hint" });
      return true;
    }
    const to = stepTo(e.key, ply, total);
    if (to !== undefined) go(to);
    return to !== undefined;
  });

  const marks = useMemo<Mark[]>(() => {
    if (!drill?.hint) return [];
    const uci = drill.line.steps[drill.ply].uci;
    const orig = uci.slice(0, 2);
    return [drill.hint === 2 ? { orig, dest: uci.slice(2, 4), brush: "green" } : { orig, brush: "green" }];
  }, [drill]);

  const done = view === total;

  // In a low window the text scrolls. What comes next is read from its start.
  const told = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { told.current!.scrollTop = 0; }, [line, ply, drill]);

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
        <Head back="All openings" title={opening.name} onBack={onBack} />

        <section className="panel sy-lesson" aria-label="Lesson">
          <h3>{line.name}</h3>
          <div className="sy-text sy-told">
            <div role="status" ref={told}>{drill ? <DrillText state={drill} lines={lines} /> : <Told line={line} ply={ply} />}</div>
            {/* Unseen. The end of a line has the most to say, and its room is kept from the start. */}
            <div aria-hidden="true"><Told line={line} ply={total} /></div>
          </div>
          {drill ? <Moves startFen={START_FEN} sans={sans.slice(0, view)} view={view} />
            : <Moves wrap startFen={START_FEN} sans={sans} view={ply} onGo={go} />}
          {/* The same four places in the lesson and in the practice. The keys keep the focus on the way between the two. */}
          <div className="sy-actions">
            {drill ? (
              <>
                <button key="hint" className="with-icon" aria-disabled={!toMove(drill) || drill.hint === 2} title="The piece, then the move (H)" onClick={() => dispatch({ type: "hint" })}>
                  <Icon name="bulb" />{drill.hint === 0 ? "Hint" : "Show the move"}
                </button>
                <button key="again" className={done && drill.slips ? "with-icon primary" : "with-icon"} onClick={() => dispatch({ type: "restart" })}><Icon name="again" />Start again</button>
                <button key="mode" className="with-icon" onClick={() => read(drill.ply)}><Icon name="study" />Back to the lesson</button>
              </>
            ) : (
              <>
                <button key="previous" className="with-icon" title={"Previous move (\u2190)"} aria-disabled={ply === 0} onClick={() => go(ply - 1)}><Icon name="previous" />Previous move</button>
                <button key="next" className={done ? "with-icon" : "with-icon primary"} title={"Next move (\u2192)"} aria-disabled={done} onClick={() => go(ply + 1)}>Next move<Icon name="next" /></button>
                <button key="mode" className={done ? "with-icon primary" : "with-icon"} onClick={start}><Icon name="play" />Practise</button>
              </>
            )}
            {onPlayOn && (
              <button
                className={done && drill && !drill.slips ? "with-icon primary" : "with-icon"} aria-disabled={!done}
                title={done ? "Play this position against the engine" : "At the end of the line"} onClick={() => { if (done) onPlayOn(line); }}
              >
                <Icon name="forward" />Play on from here
              </button>
            )}
          </div>
        </section>

        <section className="panel sy-lines" aria-label="Lines">
          <div className="sy-sides" role="group" aria-label="Side">
            {sidesOf(opening).map((c, i) => (
              <button key={c} aria-pressed={line.side === c} onClick={() => { if (line.side !== c) choose(sides[c][0]); }}>
                {`${i ? "Against it" : "Play it"} as ${sideName(c)}`}
              </button>
            ))}
          </div>
          {lines.map((l, i) => (
            <button key={l.id} className="sy-line" aria-current={l.id === line.id || undefined} onClick={() => choose(l)}>
              <span>{l.name}</span>
              {i === 0 && <span className="muted sy-main">Main line</span>}
              {/* Always there, or a long name would need another row on the day it is learned. */}
              <span className="sy-learned" aria-hidden={!learned.has(l.id) || undefined}><Icon name="check" /><span>Learned</span></span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}

/** What the lesson says after this many moves. */
function Told({ line, ply }: { line: Line; ply: number }) {
  return (
    <>
      {ply === 0 ? <p>{line.about}</p> : <Why line={line} ply={ply} />}
      {ply === line.steps.length && <Plan line={line} />}
    </>
  );
}

/** The last move and why it was played. */
function Why({ line, ply }: { line: Line; ply: number }) {
  const { san, why } = line.steps[ply - 1];
  const number = `${Math.ceil(ply / 2)}${ply % 2 ? "." : "…"}`;
  return <p><strong className="num">{number} {san}</strong> {why}</p>;
}

const Plan = ({ line }: { line: Line }) => <p><strong>What now?</strong> {line.plan}</p>;

function DrillText({ state, lines }: { state: Practice; lines: Line[] }) {
  const own = lastOwn(state);
  return (
    <>
      {/* A new element each time, so that a repeated message is announced again. */}
      <p key={state.sync}>{message(state, lines)}</p>
      {!state.wrong && own > 0 && <Why line={state.line} ply={own} />}
      {finished(state) && <Plan line={state.line} />}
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
