import type { PuzzleStats } from "../api";
import { Icon } from "../shared/Icon";
import { useTip } from "../shared/Tip";
import { sentence } from "./text";
import type { Past } from "./usePuzzles";

/** As many as fit in one row. */
const SHOWN = 20;

interface Props {
  stats: PuzzleStats | null;
  session: Past[];
  /** Why the last result could not be saved. */
  unsaved: string;
  onSave: () => void;
}

/** How this session goes, and the totals. */
export function Progress({ stats, session, unsaved, onSave }: Props) {
  const { bind, tip } = useTip();
  const solved = session.filter((p) => p.solved).length;
  const cell = (label: string, value: number | undefined) => (
    <div><dt>{label}</dt><dd className="num">{value ?? "–"}</dd></div>
  );
  return (
    <section className="panel pz-progress" aria-label="Your progress">
      {tip}
      <p className="pz-session">
        <span className="muted">This session</span>
        <span className="num">{session.length ? `${solved} of ${session.length} solved` : "nothing yet"}</span>
      </p>
      <ol className="pz-strip" aria-label="Results of this session, the newest last">
        {session.slice(-SHOWN).map((p) => (
          <li key={p.key} className={p.solved ? "pz-up" : "pz-down"} {...bind(() => describe(p), 150)}>
            <Icon name={p.solved ? "check" : "cross"} />
            <span className="pz-hidden">{describe(p)}</span>
          </li>
        ))}
      </ol>
      {unsaved ? (
        <div role="alert" className="pz-unsaved">
          <p className="pz-problem">The result was not saved: {sentence(unsaved)}</p>
          <button onClick={onSave}>Save again</button>
        </div>
      ) : (
        <dl>
          {cell("Solved", stats?.solved)}
          {cell("Failed", stats?.failed)}
          {cell("Streak", stats?.streak)}
          {cell("Best streak", stats?.bestStreak)}
        </dl>
      )}
    </section>
  );
}

const describe = (p: Past) => `${p.solved ? "Solved" : "Failed"}, puzzle rated ${p.rating}`;
