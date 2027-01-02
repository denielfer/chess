import { useCallback, useEffect, useRef, useState } from "react";
import { engine, errorText, library, type EngineStatus, type Game, type Settings } from "./api";
import { PlayPage, type LiveGame } from "./play/PlayPage";
import { AnalysisPage, type Target } from "./analysis/AnalysisPage";
import { PuzzlesPage } from "./puzzles/PuzzlesPage";
import { StudyPage, type StudyRequest } from "./study/StudyPage";
import { GamesPage } from "./games/GamesPage";
import { SkillsPage } from "./skills/SkillsPage";
import { SettingsPage } from "./settings/SettingsPage";
import { createStore, type Save, type SettingsStore } from "./settings/store";
import { Guard } from "./shared/Guard";
import { Icon } from "./shared/Icon";
import { inField, pressOnce } from "./shared/keys";
import { Shortcuts } from "./shared/Shortcuts";
import { useWholeClicks } from "./shared/useWholeClicks";

const PAGES = [
  ["play", "Play"],
  ["analysis", "Analysis"],
  ["puzzles", "Puzzles"],
  ["study", "Study"],
  ["games", "Games"],
  ["skills", "Skills"],
  ["settings", "Settings"],
] as const;
type Page = (typeof PAGES)[number][0];

export default function App() {
  const [page, setPage] = useState<Page>("play");
  // A page is made on the first visit and then stays, so a game in progress survives a visit to another one.
  const [made, setMade] = useState<readonly Page[]>(["play"]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [store, setStore] = useState<SettingsStore | null>(null);
  const [save, setSave] = useState<Save>({ state: "idle" });
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [error, setError] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [study, setStudy] = useState<StudyRequest | null>(null);
  const [puzzles, setPuzzles] = useState<{ theme: string } | null>(null);
  const [live, setLive] = useState<LiveGame>(null);
  const [keys, setKeys] = useState(false);

  useEffect(() => {
    library.GetSettings().then((s) => {
      setSettings(s);
      setStore(createStore(s, (v) => library.SaveSettings(v), { onUse: setSettings, onSave: setSave }));
    }, (e) => setError(errorText(e)));
    engine.Status().then(setStatus, (e) => setError(errorText(e)));
  }, []);

  const go = useCallback((id: Page) => {
    setPage(id);
    setMade((m) => (m.includes(id) ? m : [...m, id]));
  }, []);
  const analyse = async (g: Game, played?: number) => {
    // The Play page still has the game as it ended, without a review made since.
    const stored = g.id && !g.review ? await library.GetGame(g.id).catch(() => g) : g;
    setTarget({ game: stored, played });
    go("analysis");
  };

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.metaKey) return;
      const to = e.ctrlKey && !e.shiftKey ? PAGES[Number(e.key) - 1] : undefined;
      if (to) go(to[0]);
      else if (e.key === "?" && !e.ctrlKey && !inField(e.target)) setKeys(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [go]);

  /** A list changed with the mouse lets go of the keyboard, or the arrow keys would go on changing it. */
  const byMouse = useRef(false);
  const letListGo = (e: React.FormEvent) => { if (byMouse.current && e.target instanceof HTMLSelectElement) e.target.blur(); };

  /** A double click on a game in the list would go on in the page that it opens. */
  const wholeClick = useWholeClicks(page);

  if (!settings || !store) return <main className="loading">{error || "Loading…"}</main>;

  const view = (id: Page, node: React.ReactNode) =>
    made.includes(id) && (
      <section key={id} className="page" hidden={page !== id}>
        <Guard>{node}</Guard>
      </section>
    );
  /** The clock of a game goes on while another page is open. */
  const waiting = page !== "play" && live;

  return (
    <>
      <nav className="tabs" aria-label="Main">
        {PAGES.map(([id, label]) => (
          <button key={id} aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>
            <Icon name={id} />
            {label}
            {id === "play" && waiting && (
              <span className="tab-live" data-mine={waiting === "mine" || undefined} role="img" aria-label={waiting === "mine" ? "your move" : "game in progress"} title={waiting === "mine" ? "It is your move" : "Your game goes on"} />
            )}
          </button>
        ))}
        <span className="tabs-end">
          {status?.ok && <span className="engine-name">{status.name}</span>}
          <button className="icon-button" aria-label="Keyboard and mouse" title="Keyboard and mouse (?)" onClick={() => setKeys(true)}><Icon name="help" /></button>
        </span>
      </nav>
      {status && !status.ok && (
        <p className="banner" role="alert">
          The chess engine is not available: {status.error}
        </p>
      )}
      <main onClickCapture={wholeClick} onPointerDown={() => { byMouse.current = true; }} onKeyDown={(e) => { byMouse.current = false; pressOnce(e); }} onChange={letListGo}>
        {view("play", <PlayPage settings={settings} active={page === "play"} onAnalyse={analyse} onSettings={store.change} onLive={setLive} />)}
        {view("analysis", <AnalysisPage settings={settings} active={page === "analysis"} target={target} />)}
        {view("puzzles", <PuzzlesPage settings={settings} active={page === "puzzles"} request={puzzles} onAnalyse={analyse} />)}
        {view("study", <StudyPage settings={settings} active={page === "study"} request={study} onAnalyse={analyse} />)}
        {view("games", <GamesPage active={page === "games"} onOpen={analyse} />)}
        {view("skills", (
          <SkillsPage
            theme={settings.boardTheme}
            active={page === "skills"}
            onAnalyse={analyse}
            onStudy={(r) => { setStudy(r); go("study"); }}
            onPuzzles={(theme) => { setPuzzles({ theme }); go("puzzles"); }}
          />
        ))}
        {view("settings", <SettingsPage settings={settings} store={store} save={save} onStatus={setStatus} />)}
      </main>
      <Shortcuts open={keys} onClose={() => setKeys(false)} />
    </>
  );
}
