import { useRef, useState, type FormEvent } from "react";
import { DIFFICULTIES, HIGHEST, LOWEST, rangeProblem, type Choice, type Difficulty } from "./filter";
import { sentence } from "./text";
import { themeName, themeOptions } from "./themes";

interface Props {
  choice: Choice;
  themes: string[];
  /** Why there is no puzzle for this choice. */
  failure: string;
  onChange: (c: Choice) => void;
}

/** What can grow comes last, so that nothing is ever pushed down. */
export function Filters({ choice, themes, failure, onChange }: Props) {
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

  // A choice made with the mouse is over, and the keys go back to the puzzle: an H would pick another theme.
  // With the keyboard the choice may go on.
  const mouse = useRef(false);
  const pick = (field: HTMLSelectElement, c: Partial<Choice>) => {
    if (mouse.current) field.blur();
    onChange({ ...choice, ...c });
  };

  const options = themeOptions(themes);
  const known = !choice.theme || themes.includes(choice.theme);

  return (
    <section
      className="panel pz-filters" aria-label="Choose puzzles"
      onPointerDown={() => { mouse.current = true; }} onKeyDown={() => { mouse.current = false; }}
    >
      <label>
        <span>Theme</span>
        <select value={choice.theme} onChange={(e) => pick(e.target, { theme: e.target.value })}>
          <option value="">Any theme</option>
          {!known && <option value={choice.theme}>{themeName(choice.theme)}</option>}
          {options.map((o) => <option key={o.tag} value={o.tag}>{o.name}</option>)}
        </select>
      </label>
      <label>
        <span>Difficulty</span>
        <select value={choice.difficulty} onChange={(e) => pick(e.target, { difficulty: e.target.value as Difficulty })}>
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
          {problem && <p id="pz-range-problem" className="pz-problem" role="alert">{problem}</p>}
        </form>
      )}
      {failure && <p className="pz-problem" role="alert">{sentence(failure)}</p>}
    </section>
  );
}
