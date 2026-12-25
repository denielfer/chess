import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { engine, errorText, library, type EngineStatus, type Settings } from "../api";
import { maxThreads, memoryLabel, memoryOptions } from "./options";
import { createSaver } from "./saver";
import { SoundGroup } from "./SoundGroup";
import "./settings.css";

export interface SettingsPageProps { settings: Settings; onChange: (s: Settings) => void; onStatus?: (s: EngineStatus) => void }

const THEMES = [["brown", "Brown"], ["blue", "Blue"], ["green", "Green"]] as const;
const TYPING_DELAY = 500;

type Save = { state: "idle" | "saving" | "saved" } | { state: "failed"; error: string };

export function SettingsPage({ settings, onChange, onStatus }: SettingsPageProps) {
  const [draft, setDraft] = useState(settings);
  const [save, setSave] = useState<Save>({ state: "idle" });
  const newest = useRef(settings);
  const nameField = useRef<HTMLInputElement>(null);
  const report = useRef(onChange);
  report.current = onChange;

  const show = (s: Settings) => {
    newest.current = s;
    setDraft(s);
  };

  const [saver] = useState(() =>
    createSaver<Settings>((v) => library.SaveSettings(v), {
      onSaving: () => setSave({ state: "saving" }),
      onSaved: (saved, latest) => {
        report.current(saved);
        if (!latest) return;
        setSave({ state: "saved" });
        // Do not change the name under the cursor; the field catches up when it is left.
        const typing = document.activeElement === nameField.current;
        show(typing ? { ...saved, playerName: newest.current.playerName } : saved);
      },
      onError: (e) => setSave({ state: "failed", error: errorText(e) }),
    }),
  );

  // Another page can change a setting too: never save an old copy over it.
  useEffect(() => {
    if (saver.pending() || save.state === "failed" || settings === newest.current) return;
    const typing = document.activeElement === nameField.current;
    show(typing ? { ...settings, playerName: newest.current.playerName } : settings);
  }, [settings]);

  const change = (part: Partial<Settings>, delayMs = 0) => {
    show({ ...newest.current, ...part });
    saver.put(newest.current, delayMs);
  };

  const leaveName = () => {
    if (saver.pending()) void saver.flush();
    else if (save.state !== "failed") show({ ...newest.current, playerName: settings.playerName });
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
            <p>Your changes were not saved: {save.error}</p>
            <button onClick={() => saver.put(newest.current)}>Save again</button>
          </div>
        )}
      </div>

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

      <SoundGroup prefs={draft} onChange={change} toggle={check("sound", "Play sounds")} />

      <section className="panel st-group" aria-labelledby="st-board">
        <h3 id="st-board">Board</h3>
        <fieldset className="st-themes">
          <legend>Colours</legend>
          {THEMES.map(([id, label]) => (
            <label key={id}>
              <input type="radio" name="board-theme" value={id} checked={draft.boardTheme === id} onChange={() => change({ boardTheme: id })} />
              <span className={`st-preview st-${id}`} aria-hidden="true" />
              {label}
            </label>
          ))}
        </fieldset>
        {check("showCoordinates", "Show coordinates", "Letters and numbers along the edges of the board.")}
        {check("showLegalMoves", "Show legal moves", "Marks where the piece you picked up can go.")}
        {check("showEvalBar", "Show the evaluation bar while playing", "Full-strength Stockfish’s view of the position, updated on your turn.")}
      </section>

      <section className="panel st-group" aria-labelledby="st-moves">
        <h3 id="st-moves">Moves</h3>
        {check("premoves", "Allow premoves", "Set your next move while your opponent is thinking.")}
        {check("autoQueen", "Always promote to a queen", "Skips the choice of piece. Puzzles always let you choose.")}
      </section>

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
