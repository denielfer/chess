import { useEffect, useMemo, useState } from "react";
import { errorText, library, type Game, type Preset, type Settings } from "../api";
import { parseSetup } from "../play/setup";
import { CarlsenList } from "./CarlsenList";
import { linesOf, OPENINGS, sidesOf } from "./lines";
import {
  nextTask, openingPool, openingTask, pass, readProgress, saveProgress, see, tasksOf, type Mode, type Progress, type Task,
} from "./middlegame";
import { MiddlegamePart } from "./MiddlegamePart";
import { OpeningView } from "./OpeningView";
import { byUse, MASTERS, percent } from "./popular";
import { readLearned, saveLearned } from "./practice";
import { TrainingView } from "./TrainingView";
import type { OpeningText } from "./types";
import "./study.css";

export interface StudyPageProps { settings: Settings; active: boolean; onAnalyse: (g: Game) => void }

const LIST = byUse(OPENINGS).map((opening) => ({ opening, ids: sidesOf(opening).flatMap((side) => linesOf(opening, side)).map((l) => l.id) }));

/** The opening on screen and, when a list pointed to one line of it, the name of that line. */
interface Shown { opening: OpeningText; line?: string }

/** Run counts the positions played, so that each one starts afresh. */
interface Training { task: Task; run: number }

/** The opponent chosen here, else the last one of the Play page, else a middling one. */
function opponentOf(list: Preset[] | null, chosen: string): Preset | undefined {
  let last = "";
  try {
    last = parseSetup(localStorage.getItem("chess.play.setup")).presetId;
  } catch {
    // Nothing remembered.
  }
  for (const id of [chosen, last, "club-1400"]) {
    const found = list?.find((p) => p.id === id);
    if (found) return found;
  }
  return list?.[0];
}

export function StudyPage({ settings, active, onAnalyse }: StudyPageProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [learned, setLearned] = useState(readLearned);
  const [training, setTraining] = useState<Training | null>(null);
  const [progress, setProgress] = useState(readProgress);
  const [opponents, setOpponents] = useState<Preset[] | null>(null);
  const [error, setError] = useState("");
  const tasks = useMemo(() => ({ convert: tasksOf("convert"), hold: tasksOf("hold"), opening: tasksOf("opening") }), []);
  const opponent = opponentOf(opponents, progress.opponent);

  // Each visit, because opponents are made and deleted on the Play page.
  useEffect(() => {
    if (!active) return;
    library.ListPresets().then((l) => { setOpponents(l ?? []); setError(""); }, (e) => setError(errorText(e)));
  }, [active]);

  const learn = (id: string) => {
    if (learned.has(id)) return;
    const next = new Set(learned).add(id);
    setLearned(next);
    saveLearned(next);
  };
  const keep = (p: Progress) => {
    setProgress(p);
    saveProgress(p);
  };
  const train = (task: Task) => {
    keep(see(progress, task.id));
    setTraining({ task, run: (training?.run ?? 0) + 1 });
  };
  const next = (mode: Mode) => {
    const all = mode === "opening" ? openingPool(tasks.opening, learned, progress) : tasks[mode];
    const others = all.filter((t) => t.id !== training?.task.id);
    train(nextTask(others.length ? others : all, progress));
  };

  return (
    <>
      {training && opponent && (
        <TrainingView
          key={training.run}
          task={training.task}
          opponent={opponent}
          settings={settings}
          active={active}
          backLabel={shown ? "Back to the lesson" : "Back to Study"}
          onBack={() => setTraining(null)}
          onNext={() => next(training.task.mode)}
          onPassed={(id) => keep(pass(progress, id))}
          onAnalyse={onAnalyse}
        />
      )}
      {/* Stays mounted, so that the lesson or the list is where it was afterwards. */}
      <div hidden={!!training}>
        {shown ? (
          <OpeningView
            key={shown.opening.id}
            opening={shown.opening}
            firstLine={shown.line}
            settings={settings}
            active={active && !training}
            learned={learned}
            onLearned={learn}
            onBack={() => setShown(null)}
            onPlayOn={opponent && ((line) => train(openingTask(shown.opening.name, line)))}
          />
        ) : list()}
      </div>
    </>
  );

  function list() {
  return (
    <div className="sy-page">
      <h2>Study</h2>
      <MiddlegamePart
        tasks={tasks}
        progress={progress}
        opponents={opponents}
        opponent={opponent}
        error={error}
        onOpponent={(id) => keep({ ...progress, opponent: id })}
        onStart={next}
      />
      <section className="sy-part" aria-labelledby="sy-openings">
        <h3 id="sy-openings">Openings</h3>
        <p className="muted">The most played first. Each one shows how to play it and how to play against it: the main line, then the alternatives.</p>
        <ol className="sy-list">
          {LIST.map(({ opening: o, ids }, i) => {
            const done = ids.filter((id) => learned.has(id)).length;
            return (
              <li key={o.id}>
                <button className="sy-card" onClick={() => setShown({ opening: o })}>
                  <span className="sy-title">
                    <span className="muted num">{i + 1}</span>
                    <strong>{o.name}</strong>
                    <span className="num">{percent(MASTERS.games[o.id] / MASTERS.total)}</span>
                  </span>
                  <span className="num sy-start">{o.start}</span>
                  <span className="muted">{o.idea}</span>
                  <span className="sy-foot">
                    <span>For {o.defence ? "Black" : "White"}</span>
                    <span className="num">{done ? `${done} of ${ids.length} lines learned` : `${ids.length} lines`}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="muted sy-about">
          The percentages are of about 1.1 million games since 2016 in the Lichess masters database: titled and other strong players,
          not only grandmasters. The Queen's Gambit includes the Slav and the Semi-Slav. One game in six could not be sorted into an opening, so
          neighbours with close numbers may swap places.
        </p>
      </section>
      <CarlsenList
        onOpen={({ opening, line }) => {
          const found = OPENINGS.find((o) => o.id === opening);
          if (found) setShown({ opening: found, line });
        }}
      />
    </div>
  );
  }
}
