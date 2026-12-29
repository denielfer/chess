import { useState } from "react";
import { errorText } from "../api";

interface Props {
  /** Throws, with a message for the user, when the text cannot be read. */
  onImport: (text: string) => void;
  onCancel: () => void;
}

export function ImportForm({ onImport, onCancel }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="an-import"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onImport(text);
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <label htmlFor="an-import-text">Paste a PGN game or a FEN position</label>
      <textarea
        id="an-import-text"
        rows={7}
        spellCheck={false}
        value={text}
        aria-invalid={!!error}
        onChange={(e) => { setText(e.target.value); setError(""); }}
      />
      {error && <p className="an-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="primary">Load</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
