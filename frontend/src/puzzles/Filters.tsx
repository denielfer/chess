import { useState, type FormEvent } from "react";
import { DIFFICULTIES, HIGHEST, LOWEST, rangeProblem, type Choice, type Difficulty } from "./filter";
import { themeName, themeOptions } from "./themes";

export function Filters({ choice, themes, onChange }: { choice: Choice; themes: string[]; onChange: (c: Choice) => void }) {
  const [min, setMin] = useState(String(choice.min));
  const [max, setMax] = useState(String(choice.max));
  const [problem, setProblem] = useState("");

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const range = { min: Number(min), max: Number(max) };
    const bad = rangeProblem(range.min, range.max);
    setProblem(bad ?? "");
    if (!bad) onChange({ ...choice, ...range });
  };

  const options = themeOptions(themes);
  const known = !choice.theme || themes.includes(choice.theme);

  return (
    <section className="panel pz-filters" aria-label="Choose puzzles">
      <label>
        <span>Difficulty</span>
        <select value={choice.difficulty} onChange={(e) => onChange({ ...choice, difficulty: e.target.value as Difficulty })}>
          {DIFFICULTIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {choice.difficulty === "custom" && (
        <form className="pz-range" onSubmit={apply} noValidate>
          <label>
            <span>From</span>
            <input type="number" min={LOWEST} max={HIGHEST} step={50} value={min} onChange={(e) => setMin(e.target.value)}
              aria-invalid={!!problem} aria-describedby={problem ? "pz-range-problem" : undefined} />
          </label>
          <label>
            <span>To</span>
            <input type="number" min={LOWEST} max={HIGHEST} step={50} value={max} onChange={(e) => setMax(e.target.value)}
              aria-invalid={!!problem} aria-describedby={problem ? "pz-range-problem" : undefined} />
          </label>
          <button type="submit">Apply</button>
          {problem && <p id="pz-range-problem" className="pz-error" role="alert">{problem}</p>}
        </form>
      )}
      <label>
        <span>Theme</span>
        <select value={choice.theme} onChange={(e) => onChange({ ...choice, theme: e.target.value })}>
          <option value="">Any theme</option>
          {!known && <option value={choice.theme}>{themeName(choice.theme)}</option>}
          {options.map((o) => <option key={o.tag} value={o.tag}>{o.name}</option>)}
        </select>
      </label>
    </section>
  );
}
