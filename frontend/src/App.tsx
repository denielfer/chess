import { useEffect, useState } from "react";
import { engine, errorText, library, type EngineStatus, type Game, type Settings } from "./api";
import { PlayPage } from "./play/PlayPage";
import { AnalysisPage } from "./analysis/AnalysisPage";
import { PuzzlesPage } from "./puzzles/PuzzlesPage";
import { StudyPage } from "./study/StudyPage";
import { GamesPage } from "./games/GamesPage";
import { SettingsPage } from "./settings/SettingsPage";

const PAGES = [
  ["play", "Play"],
  ["analysis", "Analysis"],
  ["puzzles", "Puzzles"],
  ["study", "Study"],
  ["games", "Games"],
  ["settings", "Settings"],
] as const;
type Page = (typeof PAGES)[number][0];

export default function App() {
  const [page, setPage] = useState<Page>("play");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [error, setError] = useState("");
  const [target, setTarget] = useState<Game | null>(null);

  useEffect(() => {
    library.GetSettings().then(setSettings, (e) => setError(errorText(e)));
    engine.Status().then(setStatus, (e) => setError(errorText(e)));
  }, []);

  const analyse = (g: Game) => {
    setTarget({ ...g });
    setPage("analysis");
  };

  if (!settings) return <main className="loading">{error || "Loading…"}</main>;

  // Pages stay mounted, so a game in progress survives a visit to another page.
  const view = (id: Page, node: React.ReactNode) => (
    <section key={id} className="page" hidden={page !== id}>
      {node}
    </section>
  );

  return (
    <>
      <nav className="tabs" aria-label="Main">
        {PAGES.map(([id, label]) => (
          <button key={id} aria-current={page === id ? "page" : undefined} onClick={() => setPage(id)}>
            {label}
          </button>
        ))}
        {status?.ok && <span className="engine-name">{status.name}</span>}
      </nav>
      {status && !status.ok && (
        <p className="banner" role="alert">
          The chess engine is not available: {status.error}
        </p>
      )}
      <main>
        {view("play", <PlayPage settings={settings} active={page === "play"} onAnalyse={analyse} onSettings={setSettings} />)}
        {view("analysis", <AnalysisPage settings={settings} active={page === "analysis"} target={target} />)}
        {view("puzzles", <PuzzlesPage settings={settings} active={page === "puzzles"} />)}
        {view("study", <StudyPage settings={settings} active={page === "study"} onAnalyse={analyse} />)}
        {view("games", <GamesPage active={page === "games"} onOpen={analyse} />)}
        {view("settings", <SettingsPage settings={settings} onChange={setSettings} onStatus={setStatus} />)}
      </main>
    </>
  );
}
