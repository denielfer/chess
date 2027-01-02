import type { Preset } from "../api";
import { Done } from "./Done";
import { MODES, taskIds, type Mode, type Progress } from "./middlegame";
import { MODE_NAME } from "./TrainingView";

const ABOUT: Record<(typeof MODES)[number], string> = {
  convert: "You are ahead. Keep the advantage and turn it into a win.",
  hold: "You are behind. Make it hard for your opponent and save the game.",
  opening: "The opening is over. Find a plan and play on from the last move of a line.",
};

interface Props {
  progress: Progress;
  /** null while they load. */
  opponents: Preset[] | null;
  opponent?: Preset;
  error: string;
  onOpponent: (id: string) => void;
  onStart: (mode: Mode) => void;
}

export function MiddlegamePart({ progress, opponents, opponent, error, onOpponent, onStart }: Props) {
  const done = new Set(progress.done);
  return (
    <section className="sy-part" aria-labelledby="sy-middlegame">
      <div className="sy-part-head">
        <h3 id="sy-middlegame">Middlegame</h3>
        <p className="muted">Play a real position against the engine. Then see which of your moves turned the game, and play on from there.</p>
        <label className="sy-opponent">
          <span className="muted">Opponent</span>
          <select value={opponent?.id ?? ""} disabled={!opponents?.length} onChange={(e) => onOpponent(e.target.value)}>
            {opponents?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert">The opponents could not be loaded. {error}</p>}
      <ol className="sy-list sy-three">
        {MODES.map((mode) => {
          const ids = taskIds(mode);
          return (
            <li key={mode}>
              <button className="sy-card" disabled={!opponent} onClick={() => onStart(mode)}>
                <strong>{MODE_NAME[mode]}</strong>
                <span className="muted sy-idea">{ABOUT[mode]}</span>
                <Done done={ids.filter((id) => done.has(id)).length} total={ids.length} what="positions" word="passed" />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
