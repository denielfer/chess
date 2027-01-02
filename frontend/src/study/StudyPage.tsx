import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { errorText, library, type Game, type Preset, type Settings } from "../api";
import { parseSetup } from "../play/setup";
import { CarlsenList } from "./CarlsenList";
import { OPENINGS } from "./lines";
import {
  openingTask, pass, readProgress, saveProgress, see, taskAfter, taskIds, taskOf, type Mode, type Progress, type Task,
} from "./middlegame";
import { MiddlegamePart } from "./MiddlegamePart";
import { OpeningsPart } from "./OpeningsPart";
import { OpeningView } from "./OpeningView";
import { readLearned, saveLearned } from "./practice";
import { TrainingView } from "./TrainingView";
import type { OpeningText } from "./types";
import "./study.css";

/** What another page asks to train: a kind of position, or these positions one after the other. */
export type StudyRequest = { mode: Exclude<Mode, "own"> } | { tasks: Task[] };

export interface StudyPageProps { settings: Settings; active: boolean; request: StudyRequest | null; onAnalyse: (g: Game) => void }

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

export function StudyPage({ settings, active, request, onAnalyse }: StudyPageProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [learned, setLearned] = useState(readLearned);
  const [training, setTraining] = useState<Training | null>(null);
  const [progress, setProgress] = useState(readProgress);
  const [opponents, setOpponents] = useState<Preset[] | null>(null);
  const [error, setError] = useState("");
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
  const newest = useRef(progress); // a click can come before the page is drawn with the last change
  const keep = (change: (p: Progress) => Progress) => {
    newest.current = change(newest.current);
    setProgress(newest.current);
    saveProgress(newest.current);
  };

  // A lesson and a training start at the top; the list comes back where it was left.
  const root = useRef<HTMLDivElement>(null);
  const place = useRef(0);
  const listed = !shown && !training;
  const leave = () => { if (listed) place.current = root.current!.closest(".page")!.scrollTop; };
  useLayoutEffect(() => { root.current!.closest(".page")!.scrollTop = listed ? place.current : 0; }, [shown, training]);

  const open = (s: Shown) => {
    leave();
    setShown(s);
  };
  const train = (task: Task) => {
    leave();
    if (task.mode !== "own") keep((p) => see(p, task.id));
    setTraining({ task, run: (training?.run ?? 0) + 1 });
  };
  /** The positions of one's own that were asked for. */
  const [queue, setQueue] = useState<Task[]>([]);
  const nextOwn = () => train(queue[(queue.findIndex((t) => t.id === training?.task.id) + 1) % queue.length]);
  useEffect(() => {
    if (!request) return;
    setShown(null);
    if ("mode" in request) next(request.mode);
    else if (request.tasks.length) {
      setQueue(request.tasks);
      train(request.tasks[0]);
    }
  }, [request]);
  const next = (mode: Mode) => train(taskOf(taskAfter(training?.task.id, mode, taskIds(mode), learned, newest.current)));

  return (
    <div ref={root}>
      {training && opponent && (
        <TrainingView
          key={training.run}
          task={training.task}
          opponent={opponent}
          settings={settings}
          active={active}
          backLabel={shown ? "Back to the lesson" : "Back to Study"}
          onBack={() => setTraining(null)}
          onNext={training.task.mode !== "own" ? () => next(training.task.mode) : queue.length > 1 ? nextOwn : undefined}
          onPassed={(id) => { if (training.task.mode !== "own") keep((p) => pass(p, id)); }}
          onAnalyse={onAnalyse}
        />
      )}
      {/* Stays mounted, so that the lesson is where it was afterwards. */}
      <div hidden={!!(training && opponent)}>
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
        ) : (
          <div className="sy-page">
            <h2>Study</h2>
            <MiddlegamePart
              progress={progress}
              opponents={opponents}
              opponent={opponent}
              error={error}
              onOpponent={(id) => keep((p) => ({ ...p, opponent: id }))}
              onStart={next}
            />
            <OpeningsPart learned={learned} theme={settings.boardTheme} onOpen={(opening) => open({ opening })} />
            <CarlsenList onOpen={({ opening, line }) => open({ opening: OPENINGS.find((o) => o.id === opening)!, line })} />
          </div>
        )}
      </div>
    </div>
  );
}
