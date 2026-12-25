import { useCallback, useEffect, useId, useState } from "react";
import { library, type Preset } from "../api";
import { Confirm } from "./Confirm";
import { cleanStart, pickColor, startProblem, type Config } from "./game";
import { sentence } from "./hooks";
import { PresetEditor } from "./PresetEditor";
import { draftOf, NEW_DRAFT, parseSetup, strengthText, timeControlOf, TIMES, type Draft, type Setup } from "./setup";

const STORE = "chess.play.setup";

function remembered(): Setup {
  try {
    return parseSetup(localStorage.getItem(STORE));
  } catch {
    return parseSetup(null);
  }
}

export function SetupView({ onStart, notice }: { onStart: (c: Config) => void; notice?: React.ReactNode }) {
  const [setup, setSetup] = useState(remembered);
  const [presets, setPresets] = useState<Preset[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const id = useId();
  const set = (change: Partial<Setup>) => setSetup((s) => ({ ...s, ...change }));

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(setup));
    } catch {
      // Not remembered this time; nothing else depends on it.
    }
  }, [setup]);

  const load = useCallback(async () => {
    setError("");
    try {
      setPresets((await library.ListPresets()) ?? []);
    } catch (e) {
      setError(sentence(e));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const chosen = presets?.find((p) => p.id === setup.presetId) ?? presets?.[0];
  const time = timeControlOf(setup);
  const fenIssue = setup.customStart ? startProblem(setup.fen) : null;

  const remove = async (p: Preset) => {
    try {
      await library.DeletePreset(p.id);
      await load();
    } catch (e) {
      setError(sentence(e));
    }
  };
  const start = () => {
    if (!chosen || !time.ok || fenIssue) return;
    onStart({
      preset: chosen,
      playerColor: pickColor(setup.color),
      timeControl: time.value,
      startFen: setup.customStart ? cleanStart(setup.fen) : "",
    });
  };

  return (
    <div className="play-setup">
      {draft ? (
        <PresetEditor
          initial={draft}
          onCancel={() => setDraft(null)}
          onSaved={(p) => {
            setDraft(null);
            set({ presetId: p.id });
            void load();
          }}
        />
      ) : (
        <section className="panel play-opponents" aria-labelledby={id + "opponent"}>
          <div className="play-head">
            <h2 id={id + "opponent"}>Opponent</h2>
            <button type="button" onClick={() => setDraft(NEW_DRAFT)}>New opponent</button>
          </div>
          {error && (
            <div className="play-error row" role="alert">
              <span>{error}</span>
              <button type="button" onClick={load}>Reload the list</button>
            </div>
          )}
          {!presets && !error && <p className="muted">Loading opponents…</p>}
          {presets?.length === 0 && <p className="muted">There are no opponents yet. Create one to start.</p>}
          <div className="play-presets" role="radiogroup" aria-labelledby={id + "opponent"}>
            {presets?.map((p) => (
              <div key={p.id} className="play-preset">
                <label>
                  <input
                    type="radio" name={id + "preset"} checked={p.id === chosen?.id}
                    onChange={() => set({ presetId: p.id })}
                  />
                  <span>
                    <strong>{p.name}</strong>
                    {!p.builtIn && <span className="muted"> (yours)</span>}
                    {p.description && <span className="play-preset-text">{p.description}</span>}
                    <span className="play-preset-text muted">{strengthText(p.strength, p.limit)}</span>
                  </span>
                </label>
                {p.id === chosen?.id && (
                  <div className="row">
                    <button type="button" onClick={() => setDraft(draftOf(p, true))}>Duplicate</button>
                    {!p.builtIn && (
                      <>
                        <button type="button" onClick={() => setDraft(draftOf(p, false))}>Edit</button>
                        <Confirm
                          label="Delete" question={`Delete ${p.name}?`} yes="Delete" no="Keep"
                          onYes={() => void remove(p)}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="panel play-options" aria-labelledby={id + "game"}>
        <h2 id={id + "game"}>New game</h2>
        <fieldset className="play-field">
          <legend>You play</legend>
          <div className="play-choices">
            {([["white", "White"], ["black", "Black"], ["random", "Random"]] as const).map(([c, label]) => (
              <button key={c} type="button" aria-pressed={setup.color === c} onClick={() => set({ color: c })}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="play-field">
          <legend>Time: minutes + seconds per move</legend>
          <div className="play-choices num">
            {[...TIMES, { id: "custom", label: "Custom" }].map((t) => (
              <button key={t.id} type="button" aria-pressed={setup.time === t.id} onClick={() => set({ time: t.id })}>
                {t.label}
              </button>
            ))}
          </div>
          {setup.time === "custom" && (
            <div className="play-limits">
              <div className="play-field">
                <label htmlFor={id + "min"}>Minutes</label>
                <input
                  id={id + "min"} inputMode="decimal" maxLength={8} value={setup.minutes} aria-invalid={!time.ok}
                  onChange={(e) => set({ minutes: e.target.value })}
                />
              </div>
              <div className="play-field">
                <label htmlFor={id + "inc"}>Seconds added</label>
                <input
                  id={id + "inc"} inputMode="decimal" maxLength={8} value={setup.increment} aria-invalid={!time.ok}
                  onChange={(e) => set({ increment: e.target.value })}
                />
              </div>
            </div>
          )}
          {!time.ok && <p className="play-error" role="alert">{time.problem}</p>}
        </fieldset>
        <div className="play-field">
          <label className="play-check">
            <input type="checkbox" checked={setup.customStart} onChange={(e) => set({ customStart: e.target.checked })} />
            Start from a custom position
          </label>
          {setup.customStart && (
            <>
              <input
                className="play-fen" aria-label="Position in FEN" aria-describedby={id + "fen"} spellCheck={false}
                maxLength={200} placeholder="FEN" value={setup.fen} aria-invalid={!!fenIssue}
                onChange={(e) => set({ fen: e.target.value })}
              />
              <p id={id + "fen"} className={fenIssue && setup.fen.trim() ? "play-error" : "muted play-hint"}>
                {fenIssue ?? "This position can be played."}
              </p>
            </>
          )}
        </div>
        {notice}
        <button type="button" className="primary play-start" disabled={!chosen || !time.ok || !!fenIssue} onClick={start}>
          {chosen ? `Play against ${chosen.name}` : "Play"}
        </button>
      </section>
    </div>
  );
}
