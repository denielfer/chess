import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { engine, errorText, type EngineStatus, type Settings } from "../api";
import { maxThreads, memoryLabel, memoryOptions } from "./options";
import { SoundGroup } from "./SoundGroup";
import type { Save, SettingsStore } from "./store";
import { ThemePicker } from "./ThemePicker";
import "./settings.css";

export interface SettingsPageProps { settings: Settings; store: SettingsStore; save: Save; onStatus?: (s: EngineStatus) => void }

const TYPING_DELAY = 500;

export function SettingsPage({ settings, store, save, onStatus }: SettingsPageProps) {
  const [draft, setDraft] = useState(store.newest);
  const nameField = useRef<HTMLInputElement>(null);

  // Saved, or changed on another page. The name under the cursor stays as typed until the field is left.
  useEffect(() => {
    const typing = document.activeElement === nameField.current;
    setDraft((d) => (typing ? { ...store.newest(), playerName: d.playerName } : store.newest()));
  }, [settings, save, store]);

  const change = (part: Partial<Settings>, delayMs = 0) => {
    store.change(part, delayMs);
    setDraft((d) => ({ ...d, ...part }));
  };

  const leaveName = () => {
    if (store.pending()) void store.flush();
    else setDraft(store.newest());
  };

  const check = (key: "sound" | "showCoordinates" | "showLegalMoves" | "premoves" | "autoQueen" | "showEvalBar", label: string, help?: string) => (
    <Check label={label} help={help} checked={draft[key]} onChange={(v) => change({ [key]: v })} />
  );

  return (
    <div className="st-page">
      <div className="st-top">
        <header className="st-head">
          <h2>Settings</h2>
          <span className="muted" role="status">
            {save.state === "saving" ? "Saving…" : save.state === "saved" ? "Saved" : ""}
          </span>
        </header>
        {save.state === "failed" && (
          <div className="panel st-error" role="alert">
            <p>Your changes were not saved: {errorText(save.error)}</p>
            <button onClick={store.again}>Save again</button>
          </div>
        )}
      </div>

      <div className="st-column">
        <section className="panel st-group" aria-labelledby="st-you">
          <h3 id="st-you">You</h3>
          <label className="st-field">
            <span>Your name</span>
            <input
              ref={nameField}
              type="text"
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              value={draft.playerName}
              onChange={(e) => change({ playerName: e.target.value }, TYPING_DELAY)}
              onBlur={leaveName}
            />
          </label>
        </section>

        <section className="panel st-group" aria-labelledby="st-board">
          <h3 id="st-board">Board</h3>
          <ThemePicker value={draft.boardTheme} onChange={(boardTheme) => change({ boardTheme })} />
          {check("showCoordinates", "Show coordinates", "Letters and numbers along the edges of the board.")}
          {check("showLegalMoves", "Show legal moves", "Marks where the piece you picked up can go.")}
          {check("showEvalBar", "Show the evaluation bar while playing", "Full-strength Stockfish’s view of the position, updated on your turn.")}
        </section>

        <section className="panel st-group" aria-labelledby="st-moves">
          <h3 id="st-moves">Moves</h3>
          {check("premoves", "Allow premoves", "Set your next move while your opponent is thinking. Move one of their pieces first, and yours is only played if they make that move.")}
          {check("autoQueen", "Always promote to a queen", "Skips the choice of piece. Puzzles always let you choose.")}
        </section>
      </div>

      <div className="st-column">
        <SoundGroup prefs={draft} onChange={change} toggle={check("sound", "Play sounds")} />

        <section className="panel st-group" aria-labelledby="st-engine">
          <h3 id="st-engine">Engine</h3>
          <EngineCheck onStatus={onStatus} />
          <Threads value={draft.threads} onChange={(threads) => change({ threads }, TYPING_DELAY)} />
          <label className="st-field">
            <span>Memory for analysis</span>
            <select value={draft.hashMb} aria-describedby="st-memory-help" onChange={(e) => change({ hashMb: Number(e.target.value) })}>
              {memoryOptions(draft.hashMb).map((mb) => <option key={mb} value={mb}>{memoryLabel(mb)}</option>)}
            </select>
            <small id="st-memory-help" className="muted">
              More memory helps long, deep analysis; choose less than what your computer has free.
            </small>
          </label>
        </section>
      </div>
    </div>
  );
}

function Check({ label, help, checked, onChange }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }): ReactNode {
  return (
    <label className="st-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {help && <small className="muted">{help}</small>}
      </span>
    </label>
  );
}

function Threads({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const max = maxThreads(navigator.hardwareConcurrency, value);
  return (
    <div className="st-field">
      <label htmlFor="st-threads">Processor threads for analysis</label>
      <div className="st-slider">
        <input id="st-threads" type="range" min={1} max={max} value={value} aria-describedby="st-threads-help"
          onChange={(e) => onChange(Number(e.target.value))} />
        <output htmlFor="st-threads" className="num">{value} of {max}</output>
      </div>
      <small id="st-threads-help" className="muted">
        More threads analyse faster, but leave less of the processor for your other programs.
      </small>
    </div>
  );
}

function EngineCheck({ onStatus }: Pick<SettingsPageProps, "onStatus">) {
  const tell = useRef(onStatus);
  tell.current = onStatus;
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const newest = useRef(0);
  const asked = useRef(false);

  const check = useCallback(async () => {
    const n = ++newest.current;
    setChecking(true);
    const s = await engine.Status().catch((e): EngineStatus => ({ ok: false, name: "", path: "", error: errorText(e) }));
    if (n !== newest.current) return;
    setStatus(s);
    tell.current?.(s);
    setChecking(false);
  }, []);

  useEffect(() => {
    if (asked.current) return; // StrictMode runs effects twice
    asked.current = true;
    void check();
  }, [check]);

  return (
    <div className="st-engine">
      <div role="status">
        {checking || !status ? (
          <p>Checking the engine…</p>
        ) : status.ok ? (
          <p>{status.name} is ready.</p>
        ) : (
          <>
            <p className="st-problem">The engine is not available: {status.error || "no reason was given"}</p>
            <p>
              {status.path ? <>Make sure this file exists and that your antivirus has not blocked it: <code>{status.path}</code></>
                : "Make sure the engine file is in the app's folder and that your antivirus has not blocked it."}
              {" "}Then check again.
            </p>
          </>
        )}
      </div>
      <button aria-disabled={checking} onClick={() => !checking && check()}>Check again</button>
    </div>
  );
}
