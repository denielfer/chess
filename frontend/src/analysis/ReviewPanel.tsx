import { useMemo, useState } from "react";
import type { GameReview } from "../api";
import { lineToSan, turnOf } from "../shared/chess";
import { CLASSES, classOf } from "./classes";
import { classIcon } from "./classIcons";
import { ClassTip } from "./ClassTip";
import type { BindTip } from "../shared/Tip";
import { EvalGraph } from "./EvalGraph";
import { countClasses, nextBad, nextOf } from "./graph";
import { LineMoves } from "./LineMoves";
import { moveLabel, pathTo, type Tree } from "./tree";

export const SPEEDS = {
  quick: { label: "Quick (0.3 s a move)", moveTimeMs: 300, depth: 0 },
  normal: { label: "Normal (1 s a move)", moveTimeMs: 1000, depth: 0 },
  deep: { label: "Deep (depth 24)", moveTimeMs: 0, depth: 24 },
};
export type SpeedId = keyof typeof SPEEDS;

const SIDES = ["white", "black"] as const;

interface Props {
  tree: Tree;
  current: number;
  /** ids are the tree nodes of the reviewed line, root first. */
  review: { data: GameReview; ids: number[] } | null;
  running: boolean;
  error: string;
  canReview: boolean;
  names: { white: string; black: string };
  onStart: (speed: SpeedId) => void;
  /** Review a game by itself when it is opened. */
  auto: boolean;
  bindTip: BindTip;
  onAuto: (on: boolean) => void;
  onGo: (id: number) => void;
  onPlay: (from: number, moves: string[]) => void;
}

export function ReviewPanel(p: Props) {
  const [speed, setSpeed] = useState<SpeedId>("normal");
  return (
    <section className="panel an-panel" aria-label="Game review">
      <div className="row an-start">
        <button className={p.review ? "" : "primary"} disabled={!p.canReview || p.running} onClick={() => p.onStart(speed)}>
          {p.running ? "Reviewing\u2026" : p.review ? "Review again" : "Review game"}
        </button>
        <select aria-label="Review speed" value={speed} disabled={p.running} onChange={(e) => setSpeed(e.target.value as SpeedId)}>
          {Object.entries(SPEEDS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
        </select>
      </div>
      <label className="an-check an-auto">
        <input type="checkbox" checked={p.auto} onChange={(e) => p.onAuto(e.target.checked)} /> Review games when they are opened
      </label>
      {p.error && <p className="an-error" role="alert">{p.error}</p>}
      {p.review && <Result {...p} review={p.review} />}
    </section>
  );
}

function Result({ tree, current, review, names, onGo, onPlay, bindTip }: Props & { review: NonNullable<Props["review"]> }) {
  const { data, ids } = review;
  const positions = data.positions ?? [];
  const moves = data.moves ?? [];
  const labels = useMemo(() => ids.map((id) => moveLabel(tree, id)), [tree, ids]);
  const first = turnOf(tree.nodes[ids[0]].fen);
  const counts = useMemo(() => countClasses(moves, first), [moves, first]);
  const goTo = useMemo(() => (i: number) => onGo(ids[i]), [ids, onGo]);

  const exact = ids.indexOf(current);
  // Inside a variation, "next mistake" counts from where it left the reviewed line.
  const near = Math.max(0, ...pathTo(tree, current).map((id) => ids.indexOf(id)));
  const next = nextBad(moves, near, 1);
  const prev = nextBad(moves, exact < 0 ? near + 1 : near, -1);

  return (
    <>
      <EvalGraph positions={positions} moves={moves} labels={labels} current={exact < 0 ? null : exact} onGo={goTo} />
      {data.opening && <p className="an-opening"><span className="muted">Opening</span> {data.opening}</p>}
      <Advice {...{ tree, ids, data, onPlay }} index={exact} />
      <div className="row an-jump">
        <button disabled={prev === null} onClick={() => prev !== null && goTo(prev)}>Previous mistake</button>
        <button disabled={next === null} onClick={() => next !== null && goTo(next)}>Next mistake</button>
      </div>
      <table className="an-table num">
        <thead>
          <tr>
            <th scope="col"><span className="an-hidden">Kind of move</span></th>
            {SIDES.map((c) => <th scope="col" key={c} title={names[c]}><i className={"an-side-dot " + c} />{names[c]}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr className="an-accuracy">
            <th scope="row">Accuracy</th>
            {SIDES.map((c) => <td key={c}>{Math.round(c === "white" ? data.whiteAccuracy : data.blackAccuracy)}%</td>)}
          </tr>
          {CLASSES.filter((k) => counts.white[k.id] || counts.black[k.id]).map((k) => (
            <tr key={k.id}>
              <th scope="row"><span className="an-kind" {...bindTip(() => <ClassTip kind={k} />, 200)}><img className="an-icon-row" src={classIcon(k.id)} alt="" />{k.label}</span></th>
              {SIDES.map((c) => {
                const n = counts[c][k.id] ?? 0;
                const to = nextOf(moves, first, c, k.id, exact < 0 ? near : exact);
                return (
                  <td key={c}>
                    {n && to !== null ? (
                      <button className="an-count" title="Go to the next one" onClick={() => goTo(to)}>{n}</button>
                    ) : <span className="muted">0</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** What the selected move was, and what to play instead of a bad one. */
function Advice({ tree, ids, data, index, onPlay }: {
  tree: Tree; ids: number[]; data: GameReview; index: number; onPlay: Props["onPlay"];
}) {
  const kind = classOf(data.moves?.[index - 1]?.class);
  const text = useMemo(() => {
    const before = data.positions?.[index - 1];
    if (index < 1 || !before) return null;
    const line = before.pv?.length ? before.pv : before.best ? [before.best] : [];
    const fen = tree.nodes[ids[index - 1]].fen;
    return { fen, line, sans: lineToSan(fen, line.slice(0, 10)) };
  }, [data, ids, index]);

  if (index < 1 || !text) return <p className="an-advice muted">Select a move of the game to see what the engine thinks of it.</p>;
  if (!kind) return <p className="an-advice" />;
  return (
    <p className="an-advice">
      <img className="an-icon-big" src={classIcon(kind.id)} alt="" />
      <b className={"an-" + kind.id}>{kind.label}.</b> {kind.about}
      {(kind.bad || kind.id === "good") && text.sans.length > 0 && (
        <>
          {" "}Best was {text.sans[0]}.<br />
          <LineMoves fen={text.fen} sans={text.sans} onPlay={(n) => onPlay(ids[index - 1], text.line.slice(0, n))} />
        </>
      )}
    </p>
  );
}
