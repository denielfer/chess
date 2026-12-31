import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { library, type Preset } from "../api";
import { pieceImage } from "../shared/pieces";
import { useWholeClicks } from "../shared/useWholeClicks";
import { cleanStart, pickColor, startProblem, type Config } from "./game";
import { sentence } from "./hooks";
import { OpponentList } from "./OpponentList";
import { tallyOf, type Tally } from "./opponents";
import { PresetEditor } from "./PresetEditor";
import { FRIEND_ID, friendOf, parseSetup, timeControlOf, TIMES, timeText, type Draft, type Setup } from "./setup";

const STORE = "chess.play.setup";
const SIDES = [["white", "White", ["wk"]], ["black", "Black", ["bk"]], ["random", "Random", ["wk", "bk"]]] as const;

function remembered(): Setup {
  try {
    return parseSetup(localStorage.getItem(STORE));
  } catch {
    return parseSetup(null);
  }
}

interface Props {
  /** False while a game or another page is on the screen. */
  active: boolean;
  /** Games saved since the start: a new one changes the record. */
  saved: number;
  theme: string;
  notice?: ReactNode;
  onStart: (c: Config) => void;
}

export function SetupView({ active, saved, theme, notice, onStart }: Props) {
  const [setup, setSetup] = useState(remembered);
  const [presets, setPresets] = useState<Preset[] | null>(null);
  const [tallies, setTallies] = useState<Map<string, Tally>>(new Map());
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const id = useId();
  const position = useRef<HTMLDivElement>(null);
  /** In a low window "Save opponent" stands where "Duplicate" was. */
  const wholeClick = useWholeClicks(draft);
  const set = (change: Partial<Setup>) => setSetup((s) => ({ ...s, ...change }));

  // In a low window the field would open below the edge.
  useEffect(() => {
    if (setup.customStart) position.current?.scrollIntoView({ block: "nearest" });
  }, [setup.customStart]);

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

  useEffect(() => {
    if (!active) return;
    // The Games page says so when the games cannot be read. Here only the numbers are missing.
    library.ListGames().then((l) => setTallies(tallyOf(l ?? [])), () => undefined);
  }, [active, saved]);

  const friend = friendOf(setup.friend);
  const local = setup.presetId === FRIEND_ID;
  const chosen = local ? friend : presets?.find((p) => p.id === setup.presetId) ?? presets?.[0];
  const time = timeControlOf(setup);
  const fenIssue = setup.customStart ? startProblem(setup.fen) : null;

  const remove = async (p: Preset) => {
    const before = presets?.[presets.indexOf(p) - 1];
    try {
      await library.DeletePreset(p.id);
      if (before) set({ presetId: before.id });
      await load();
    } catch (e) {
      setError(sentence(e));
    }
  };
  const start = (e: FormEvent) => {
    e.preventDefault();
    if (!chosen || !time.ok || fenIssue) return;
    onStart({
      preset: chosen,
      playerColor: pickColor(setup.color),
      timeControl: time.value,
      startFen: setup.customStart ? cleanStart(setup.fen) : "",
      local: local ? { turnBoard: setup.turnBoard } : undefined,
    });
  };

  return (
    <div className="play-setup" hidden={!active} onClickCapture={wholeClick}>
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
        <OpponentList
          presets={presets}
          friend={friend}
          friendName={setup.friend}
          turnBoard={setup.turnBoard}
          onFriend={set}
          error={error}
          tallies={tallies}
          chosen={chosen}
          form={id + "form"}
          onChoose={(presetId) => set({ presetId })}
          onDraft={setDraft}
          onDelete={(p) => void remove(p)}
          onReload={load}
        />
      )}

      <form id={id + "form"} className="panel play-form play-options" aria-labelledby={id + "game"} onSubmit={start}>
        <h2 id={id + "game"}>New game</h2>
        <div className="play-fields">
          <fieldset className="play-field">
            <legend>You play</legend>
            <div className="play-sides">
              {SIDES.map(([side, label, kings]) => (
                <button key={side} type="button" aria-pressed={setup.color === side} onClick={() => set({ color: side })}>
                  <span className={`play-king ${side} theme-${theme}`}>
                    {kings.map((k) => <img key={k} src={pieceImage(k)} alt="" draggable={false} />)}
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="play-field">
            <legend>Time</legend>
            <div className="play-times num">
              {[...TIMES, { id: "custom", label: "Custom" }].map((t) => (
                <button key={t.id} type="button" aria-pressed={setup.time === t.id} onClick={() => set({ time: t.id })}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="play-time">
              {setup.time === "custom" && (
                <>
                  <input
                    aria-label="Minutes" aria-describedby={id + "time"} inputMode="decimal" maxLength={8}
                    value={setup.minutes} aria-invalid={!time.ok} onChange={(e) => set({ minutes: e.target.value })}
                  />
                  +
                  <input
                    aria-label="Seconds added per move" aria-describedby={id + "time"} inputMode="decimal" maxLength={8}
                    value={setup.increment} aria-invalid={!time.ok} onChange={(e) => set({ increment: e.target.value })}
                  />
                </>
              )}
              <span id={id + "time"} className={time.ok ? "muted" : "play-bad"} role={time.ok ? undefined : "alert"}>
                {!time.ok ? time.problem : setup.time === "custom" ? "minutes + seconds per move" : timeText(time.value)}
              </span>
            </div>
          </fieldset>
          <div ref={position} className="play-field">
            <label className="play-check">
              <input type="checkbox" checked={setup.customStart} onChange={(e) => set({ customStart: e.target.checked })} />
              Start from a custom position
            </label>
            {setup.customStart && (
              <>
                <input
                  aria-label="Position in FEN" aria-describedby={id + "fen"} spellCheck={false}
                  maxLength={200} placeholder="FEN" value={setup.fen} aria-invalid={!!fenIssue}
                  onChange={(e) => set({ fen: e.target.value })}
                />
                <p id={id + "fen"} className={fenIssue && setup.fen.trim() ? "play-bad" : "muted play-hint"}>
                  {fenIssue ?? "This position can be played."}
                </p>
              </>
            )}
          </div>
        </div>
        {notice}
        <button className="primary play-start" disabled={!chosen || !time.ok || !!fenIssue} title={chosen?.name}>
          {chosen ? `Play against ${chosen.name}` : "Play"}
        </button>
      </form>
    </div>
  );
}
