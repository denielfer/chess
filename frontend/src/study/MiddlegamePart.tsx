import type { Preset } from "../api";
import { MODES, type Mode, type Progress, type Task } from "./middlegame";
import { MODE_NAME } from "./TrainingView";

const ABOUT: Record<Mode, string> = {
  convert: "You are ahead. Keep the advantage and turn it into a win.",
  hold: "You are behind. Make it hard for your opponent and save the game.",
  opening: "The opening is over. Find a plan and play on from the last move of a line.",
};

interface Props {
  tasks: Record<Mode, Task[]>;
  progress: Progress;
  /** null while they load. */
  opponents: Preset[] | null;
  opponent?: Preset;
  error: string;
  onOpponent: (id: string) => void;
  onStart: (mode: Mode) => void;
}

export function MiddlegamePart({ tasks, progress, opponents, opponent, error, onOpponent, onStart }: Props) {
  const done = new Set(progress.done);
  return (
    <section className="sy-part" aria-labelledby="sy-middlegame">
      <div className="sy-part-head">
        <h3 id="sy-middlegame">Middlegame</h3>
        <label className="row">
          <span className="muted">Opponent</span>
          <select value={opponent?.id ?? ""} disabled={!opponents?.length} onChange={(e) => onOpponent(e.target.value)}>
            {opponents?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>
      <p className="muted">Play a real position against the engine. Then see which of your moves turned the game, and play on from there.</p>
      {error && <p role="alert">The opponents could not be loaded. {error}</p>}
      <ol className="sy-list">
        {MODES.map((mode) => {
          const n = tasks[mode].filter((t) => done.has(t.id)).length;
          return (
            <li key={mode}>
              <button className="sy-card" disabled={!opponent} onClick={() => onStart(mode)}>
                <span className="sy-title"><strong>{MODE_NAME[mode]}</strong></span>
                <span />
                <span className="muted">{ABOUT[mode]}</span>
                <span className="sy-foot num">{n ? `${n} of ${tasks[mode].length} passed` : `${tasks[mode].length} positions`}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
