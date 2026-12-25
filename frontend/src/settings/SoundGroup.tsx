import type { ReactNode } from "react";
import { play, type SoundPrefs } from "../shared/sound";
import type { SoundName } from "../shared/synth";

interface Props {
  prefs: SoundPrefs;
  onChange: (part: Partial<SoundPrefs>, delayMs?: number) => void;
  toggle: ReactNode;
}

const SAMPLES: [string, SoundName | SoundName[]][] = [
  ["Move", "move"], ["Capture", "capture"], ["Castling", "castle"], ["Check", ["move", "check"]],
  ["Promotion", "promote"], ["Premove", "tick"], ["Game start", "start"], ["Win", "win"], ["Loss", "loss"],
  ["Draw", "draw"], ["Low time", "low"], ["Puzzle solved", "solved"], ["Wrong move", "wrong"],
];

export function SoundGroup({ prefs, onChange, toggle }: Props) {
  const off = !prefs.sound;
  const sample = () => play("move", prefs);
  return (
    <section className="panel st-group" aria-labelledby="st-sound">
      <h3 id="st-sound">Sound</h3>
      {toggle}
      <div className="st-field">
        <label htmlFor="st-volume">Volume</label>
        <div className="st-slider">
          <input id="st-volume" type="range" min={0} max={100} step={5} value={prefs.volume} disabled={off}
            onChange={(e) => onChange({ volume: Number(e.target.value) }, 300)} onPointerUp={sample} onKeyUp={sample} />
          <output htmlFor="st-volume" className="num">{prefs.volume}%</output>
        </div>
      </div>
      <fieldset className="st-samples" disabled={off}>
        <legend>Listen</legend>
        {SAMPLES.map(([label, names]) => (
          <button key={label} type="button" onClick={() => play(names, prefs)}>{label}</button>
        ))}
      </fieldset>
    </section>
  );
}
