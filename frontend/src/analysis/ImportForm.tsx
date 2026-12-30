import { useState, type MutableRefObject } from "react";
import { errorText } from "../api";
import { useDraft } from "../shared/useDraft";

interface Props {
  /** What was typed and not loaded yet. */
  draft: MutableRefObject<string>;
  /** Throws, with a message for the user, when the text cannot be read. */
  onImport: (text: string) => void;
  onCancel: () => void;
}

export function ImportForm({ draft, onImport, onCancel }: Props) {
  const { area, text, change } = useDraft(draft);
  const [error, setError] = useState("");
  return (
    <form
      className="an-import"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onImport(text);
          change("");
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <label htmlFor="an-import-text">Paste a PGN game or a FEN position</label>
      <textarea
        ref={area}
        id="an-import-text"
        rows={7}
        spellCheck={false}
        value={text}
        aria-invalid={!!error}
        onChange={(e) => { change(e.target.value); setError(""); }}
      />
      {error && <p className="an-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="primary">Load</button>
        <button type="button" onClick={() => { change(""); onCancel(); }}>Cancel</button>
      </div>
    </form>
  );
}
