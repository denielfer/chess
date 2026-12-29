import { useId, useState } from "react";
import { library, type Preset } from "../api";
import { sentence } from "./hooks";
import { ELO, NAME_MAX, presetOf, type Draft } from "./setup";

interface Props {
  initial: Draft;
  onSaved: (p: Preset) => void;
  onCancel: () => void;
}

const MODES = [
  ["elo", "Rating"],
  ["skill", "Skill level"],
  ["full", "Full strength"],
] as const;

export function PresetEditor({ initial, onSaved, onCancel }: Props) {
  const [d, setD] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const id = useId();
  const set = (change: Partial<Draft>) => {
    setD({ ...d, ...change });
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const checked = presetOf(d);
    if (!checked.ok) return setError(checked.problem);
    setSaving(true);
    try {
      onSaved(await library.SavePreset(checked.value));
    } catch (err) {
      setError(sentence(err));
      setSaving(false);
    }
  };

  const slider = (
    key: "elo" | "skill" | "blunderPct", label: string, min: number, max: number, step: number, unit = "",
  ) => (
    <div className="play-field">
      <label htmlFor={id + key}>
        {label}: <output className="num" htmlFor={id + key}>{d[key]}{unit}</output>
      </label>
      <input
        id={id + key} type="range" min={min} max={max} step={step} value={d[key]}
        onChange={(e) => set({ [key]: Number(e.target.value) })}
      />
    </div>
  );
  const number = (key: "seconds" | "depth" | "nodes", label: string) => (
    <div className="play-field">
      <label htmlFor={id + key}>{label}</label>
      <input
        id={id + key} inputMode="decimal" maxLength={12} value={d[key]} aria-describedby={id + "limits"}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </div>
  );

  return (
    <form className="panel play-form" onSubmit={submit} noValidate>
      <h2>{d.id ? "Edit opponent" : "New opponent"}</h2>
      <div className="play-fields">
        <div className="play-field">
          <label htmlFor={id + "name"}>Name</label>
          <input id={id + "name"} autoFocus maxLength={NAME_MAX} value={d.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div className="play-field">
          <label htmlFor={id + "description"}>Description (optional)</label>
          <input
            id={id + "description"} maxLength={300} value={d.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </div>

        <fieldset className="play-field">
          <legend>Strength</legend>
          <div className="row">
            {MODES.map(([mode, label]) => (
              <button key={mode} type="button" aria-pressed={d.mode === mode} onClick={() => set({ mode })}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        {d.mode === "elo" && slider("elo", "Rating", ELO.min, ELO.max, 10)}
        {d.mode === "skill" && slider("skill", "Skill, from 0 (weakest) to 20", 0, 20, 1)}
        {slider("blunderPct", "Chance of a clearly weak move", 0, 100, 1, "%")}

        <fieldset className="play-field">
          <legend>Limit per move</legend>
          <div className="play-limits">
            {number("seconds", "Seconds")}
            {number("depth", "Depth")}
            {number("nodes", "Positions")}
          </div>
          <p id={id + "limits"} className="muted play-hint">
            Depth counts half-moves ahead. 0 means no such limit. With all three at 0, the engine plans its own time in games with a clock and thinks
            for one second in games without. With more than one set, it stops at whichever comes first.
          </p>
        </fieldset>
      </div>

      <div className="row">
        <button className="primary" disabled={saving}>{saving ? "Saving…" : "Save opponent"}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
        {error && <p className="play-bad" role="alert">{error}</p>}
      </div>
    </form>
  );
}
