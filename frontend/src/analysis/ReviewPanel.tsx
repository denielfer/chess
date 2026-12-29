import { useMemo, useState } from "react";
import type { GameReview } from "../api";
import { lineToSan, turnOf } from "../shared/chess";
import type { BindTip } from "../shared/Tip";
import { classOf } from "./classes";
import { classIcon } from "./classIcons";
import { EmptyGraph, EvalGraph } from "./EvalGraph";
import { nextBad } from "./graph";
import { KindsTable } from "./KindsTable";
import { LineMoves } from "./LineMoves";
import { Popover } from "./Popover";
import { moveLabel, pathTo, type Tree } from "./tree";

export const SPEEDS = {
  quick: { label: "Quick (0.3 s a move)", moveTimeMs: 300, depth: 0 },
  normal: { label: "Normal (1 s a move)", moveTimeMs: 1000, depth: 0 },
  deep: { label: "Deep (depth 24)", moveTimeMs: 0, depth: 24 },
};
export type SpeedId = keyof typeof SPEEDS;

interface Props {
  tree: Tree;
  current: number;
  /** ids are the tree nodes of the reviewed line, root first. */
  review: { data: GameReview; ids: number[] } | null;
  /** The review that is running, if any. */
  progress: { done: number; total: number } | null;
  error: string;
  canReview: boolean;
  names: { white: string; black: string };
  /** Review a game by itself when it is opened. */
  auto: boolean;
  onAuto: (on: boolean) => void;
  onStart: (speed: SpeedId) => void;
  onStop: () => void;
  bindTip: BindTip;
  onGo: (id: number) => void;
  onPlay: (from: number, moves: string[]) => void;
}

export function ReviewPanel(p: Props) {
  const { tree, current, review, progress, names, onGo } = p;
  const [speed, setSpeed] = useState<SpeedId>("normal");
  const speeds = (
    <select id="an-speed" aria-label="Review speed" value={speed} onChange={(e) => setSpeed(e.target.value as SpeedId)}>
      {Object.entries(SPEEDS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
    </select>
  );
  const automatic = (
    <label className="an-check">
      <input type="checkbox" checked={p.auto} onChange={(e) => p.onAuto(e.target.checked)} /> Review games when they are opened
    </label>
  );
  const error = p.error && <p className="an-error" role="alert">{p.error}</p>;

  const { data = null, ids = [0] } = review ?? {};
  const moves = data?.moves ?? [];
  const labels = useMemo(() => ids.map((id) => moveLabel(tree, id)), [tree, review]);
  const goTo = useMemo(() => (i: number) => onGo(ids[i]), [review, onGo]);

  if (!review && !progress) {
    return (
      <section className="panel an-panel an-ask" aria-label="Game review">
        <div className="row">
          <button className="primary" disabled={!p.canReview} onClick={() => p.onStart(speed)}>Review game</button>
          {speeds}
        </div>
        {automatic}
        {error}
      </section>
    );
  }

  const exact = ids.indexOf(current);
  // Inside a variation, "next mistake" counts from where it left the reviewed line.
  const near = Math.max(0, ...pathTo(tree, current).map((id) => ids.indexOf(id)));
  const next = nextBad(moves, near, 1);
  const previous = nextBad(moves, exact < 0 ? near + 1 : near, -1);

  return (
    <section className="panel an-panel an-review" aria-label="Game review">
      {error}
      {data ? (
        <>
          <Verdict {...{ tree, ids, data, onPlay: p.onPlay }} index={exact} />
          <EvalGraph positions={data.positions ?? []} moves={moves} labels={labels} current={exact < 0 ? null : exact} onGo={goTo} />
        </>
      ) : (
        <>
          <Remark text="The engine is looking at every move. You can go through the game meanwhile." />
          <EmptyGraph />
        </>
      )}
      <div className="an-actions">
        {progress ? (
          <>
            <span role="status">Reviewing the game</span>
            <progress aria-label="Review progress" value={progress.done} max={progress.total || 1} />
            <span className="num muted">{progress.done} of {progress.total}</span>
            <button onClick={p.onStop}>Stop</button>
          </>
        ) : (
          <>
            <button disabled={previous === null} onClick={() => previous !== null && goTo(previous)}>Previous mistake</button>
            <button disabled={next === null} onClick={() => next !== null && goTo(next)}>Next mistake</button>
            <Popover icon="settings" label="Options" name="Review options">
              {(close) => (
                <div className="an-form">
                  <label htmlFor="an-speed">Speed</label>
                  {speeds}
                  <button className="primary" disabled={!p.canReview} onClick={() => { close(); p.onStart(speed); }}>Review again</button>
                  {automatic}
                </div>
              )}
            </Popover>
          </>
        )}
      </div>
      <KindsTable data={data} first={turnOf(tree.nodes[ids[0]].fen)} names={names} at={exact < 0 ? near : exact} onGo={goTo} bindTip={p.bindTip} />
    </section>
  );
}

const Remark = ({ text }: { text: string }) => <div className="an-verdict"><p className="muted">{text}</p></div>;

/** What the selected move was, and what to play instead of a bad one. */
function Verdict({ tree, ids, data, index, onPlay }: {
  tree: Tree; ids: number[]; data: GameReview; index: number; onPlay: Props["onPlay"];
}) {
  const kind = classOf(data.moves?.[index - 1]?.class);
  const better = useMemo(() => {
    const before = data.positions?.[index - 1];
    if (!before) return null;
    const line = before.pv?.length ? before.pv : before.best ? [before.best] : [];
    const fen = tree.nodes[ids[index - 1]].fen;
    return { fen, line, sans: lineToSan(fen, line.slice(0, 10)) };
  }, [data, ids, index]);

  if (index < 0) return <Remark text="This line is not part of the review." />;
  if (index === 0) return <Remark text="Select a move of the game to see what the engine thinks of it." />;
  if (!kind) return <div className="an-verdict" />;
  const label = <b className={"an-" + kind.id}>{kind.label}.</b>;
  return (
    <div className="an-verdict">
      <img src={classIcon(kind.id)} alt="" />
      {better?.sans.length && (kind.bad || kind.id === "good") ? (
        <>
          <p>{label} {kind.about}</p>
          <div className="an-better">
            <span className="muted">Best was</span>
            <LineMoves fen={better.fen} sans={better.sans} onPlay={(n) => onPlay(ids[index - 1], better.line.slice(0, n))} />
          </div>
        </>
      ) : (
        <p>{label}<br />{kind.about}</p>
      )}
    </div>
  );
}
