import { MiniBoard } from "../shared/MiniBoard";
import { THEMES } from "./options";

/** Only the top left quarter is shown: a piece of each colour on each kind of square. */
const SAMPLE = "1n6/1p6/2N5/2P5/8/8/8/8";

export function ThemePicker({ value, onChange }: { value: string; onChange: (theme: string) => void }) {
  return (
    <fieldset className="st-themes">
      <legend>Colours</legend>
      {THEMES.map(([id, label]) => (
        <label key={id}>
          <span className="st-swatch"><MiniBoard fen={SAMPLE} theme={id} /></span>
          <span>
            <input type="radio" name="board-theme" value={id} checked={value === id} onChange={() => onChange(id)} />
            {label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
