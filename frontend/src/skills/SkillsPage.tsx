import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { coach, errorText, library, onAssessment, type Assessment, type AssessmentPlan, type AssessmentProgress, type Game, type SkillRating } from "../api";
import { Icon } from "../shared/Icon";
import { ownTask } from "../study/middlegame";
import type { StudyRequest } from "../study/StudyPage";
import { ABOUT, changeOf, compared, costliest, costText, discussionText, factOf, nameOf, ratingOf, ratingText, type Training } from "./aspects";
import { Examples } from "./Examples";
import { Axis, RangeBar, scaleOf, type Scale } from "./RangeBar";
import "./skills.css";

export interface SkillsPageProps {
  theme: string;
  active: boolean;
  onAnalyse: (g: Game, played?: number) => void;
  onStudy: (r: StudyRequest) => void;
  onPuzzles: (theme: string) => void;
}

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const minutes = (s: number) => (s < 60 ? "less than a minute" : s < 90 ? "about a minute" : `about ${Math.round(s / 60)} minutes`);

export function SkillsPage({ theme, active, onAnalyse, onStudy, onPuzzles }: SkillsPageProps) {
  const [list, setList] = useState<Assessment[] | null>(null);
  const [plan, setPlan] = useState<AssessmentPlan | null>(null);
  const [chosen, setChosen] = useState("");
  const [running, setRunning] = useState<AssessmentProgress | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState("");
  const [copied, setCopied] = useState("");
  const [visit, setVisit] = useState(0);
  const games = useRef(new Map<string, Game>());
  const events = useRef(0);

  const fail = (e: unknown) => setError(errorText(e));
  const asked = useRef(0);
  const refresh = useCallback(() => {
    const key = ++asked.current;
    const ifNewest = <T,>(use: (v: T) => void) => (v: T) => { if (key === asked.current) use(v); };
    library.ListAssessments().then(ifNewest((l) => setList(l ?? [])), fail);
    coach.Plan().then(ifNewest(setPlan), fail);
  }, []);

  // Each visit, because games are played and deleted on other pages.
  useEffect(() => {
    if (!active) return;
    games.current.clear();
    setVisit((v) => v + 1);
    refresh();
    const heard = events.current;
    // An event that came meanwhile knows better.
    coach.Running().then((p) => { if (heard === events.current) setRunning(p); }, fail);
  }, [active, refresh]);

  useEffect(() => onAssessment((p) => {
    events.current++;
    setRunning(p.finished ? null : p);
    if (!p.finished) return;
    if (p.error) setError(errorText(p.error));
    if (p.assessment) setChosen(p.assessment.id);
    refresh();
  }), [refresh]);

  const start = () => {
    setError("");
    coach.Start().catch(fail); // its first event says that it runs
  };

  const shown = list?.find((a) => a.id === chosen) ?? list?.[0];
  const before = shown && list?.[list.indexOf(shown) + 1];
  const scale = useMemo(() => scaleOf(shown?.aspects ?? []), [shown]);

  const gameOf = async (id: string): Promise<Game> => {
    const known = games.current.get(id);
    if (known) return known;
    const g = await library.GetGame(id);
    games.current.set(id, g);
    return g;
  };
  const replay = async (r: SkillRating) => {
    const found = await Promise.allSettled((r.examples ?? []).map(async (e) => ownTask(await gameOf(e.gameId), e.ply, nameOf(r.aspect), ABOUT[r.aspect]?.advice ?? "")));
    const tasks = found.flatMap((f) => (f.status === "fulfilled" ? [f.value] : []));
    if (tasks.length) onStudy({ tasks });
    else setError("The games of these positions were deleted.");
  };
  const train = (t: Training) => (t.to === "study" ? onStudy({ mode: t.mode }) : onPuzzles(t.theme));
  const copy = async () => {
    if (!shown) return;
    const ids = new Set((shown.aspects ?? []).flatMap((r) => (r.examples ?? []).map((e) => e.gameId)));
    await Promise.allSettled([...ids].map(gameOf)); // a game deleted since is left out
    try {
      await navigator.clipboard.writeText(discussionText(shown, games.current));
      setCopied(shown.id);
    } catch (e) { fail(e); }
  };

  const overall = shown && ratingOf(shown, "overall");
  const weakest = shown?.weakest ?? [];
  const hint = shown && !weakest.length ? costliest(shown) : undefined;

  return (
    <div className="sk-page">
      <div className="sk-top">
        <h2>Skills</h2>
        {!!list?.length && (
          <label className="sk-when">
            <span className="muted">Assessment of</span>
            <select value={shown?.id} onChange={(e) => setChosen(e.target.value)}>
              {list.map((a) => <option key={a.id} value={a.id}>{dates.format(new Date(a.madeAt))}</option>)}
            </select>
          </label>
        )}
        <span className="sk-actions">
          {shown && (
            <button className="with-icon" title="Copies the results as text, to paste in a chat with an AI or a friend" onClick={copy}>
              <Icon name={copied === shown.id ? "check" : "copy"} />{copied === shown.id ? "Copied" : "Copy for discussion"}
            </button>
          )}
          {!running && <button className="with-icon primary" disabled={!plan?.games} onClick={start}><Icon name="skills" />{shown ? "Assess again" : "Assess my games"}</button>}
        </span>
      </div>
      {error && <p className="sk-error" role="alert">{error}</p>}
      {running ? <Running p={running} onStop={() => coach.Cancel().catch(fail)} /> : plan && <PlanText plan={plan} first={!shown} />}

      {shown && overall && (
        <>
          <section className="sk-summary" aria-label="Summary">
            <div className="panel sk-overall">
              <h3>Overall</h3>
              <p className="sk-big num">{ratingText(overall)}</p>
              {overall.state === "rated"
                ? <p className="muted">Probably between {overall.low} and {overall.high}, on the Lichess rapid scale.</p>
                : <p className="muted">There are too few moves to rate you yet. Play some more games.</p>}
              <p className="muted">{shown.gameIds?.length} games: {shown.won} won, {shown.drawn} drawn, {shown.lost} lost.</p>
            </div>
            <div className="panel sk-first">
              <h3>{weakest.length ? "Work on this first" : "What to work on"}</h3>
              {weakest.slice(0, 2).map((aspect) => <Weakness key={aspect} r={ratingOf(shown, aspect)!} onTrain={train} onReplay={replay} />)}
              {!weakest.length && !compared(shown) && <p>There is not enough to compare the aspects with each other yet.</p>}
              {!weakest.length && compared(shown) && (
                <p>
                  No aspect is clearly below the rest of your play.
                  {hint && <> What costs you most is <strong>{nameOf(hint.aspect)}</strong>, but the difference may be chance.</>}
                </p>
              )}
              {hint && <Actions r={hint} onTrain={train} onReplay={replay} />}
            </div>
          </section>

          <section className="panel" aria-labelledby="sk-aspects">
            <div className="sk-legend">
              <h3 id="sk-aspects">Aspect by aspect</h3>
              <p className="muted"><i className="sk-key-dot" /> estimate <i className="sk-key-range" /> probable range <i className="sk-key-line" /> your overall level</p>
            </div>
            <Axis scale={scale} />
            <ul className="sk-list">
              {shown.aspects?.filter((r) => r.aspect !== "overall").map((r) => (
                <Aspect
                  key={r.aspect}
                  r={r}
                  scale={scale}
                  level={overall.state === "rated" ? overall.elo : null}
                  change={changeOf(r, before && ratingOf(before, r.aspect))}
                  weak={weakest.includes(r.aspect)}
                  open={open === r.aspect}
                  onToggle={() => setOpen(open === r.aspect ? "" : r.aspect)}
                >
                  <Actions r={r} onTrain={train} onReplay={replay} />
                  <Examples key={`${shown.id}/${visit}`} list={r.examples ?? []} theme={theme} gameOf={gameOf} onAnalyse={onAnalyse} />
                </Aspect>
              ))}
            </ul>
          </section>
          <p className="muted sk-note">
            Each aspect compares your moves with those of Lichess players in rapid games. They had a clock and played people; you may have none and
            play an engine. So look at the ranges: aspects whose ranges overlap a lot are about equal. The engine says what a move costs, not why: the
            aspects come from simple rules about the position.
          </p>
        </>
      )}
    </div>
  );
}

function PlanText({ plan, first }: { plan: AssessmentPlan; first: boolean }) {
  if (!plan.games) return <p className="muted">Play some games first: an assessment looks at your last {plan.wanted}. Imported games do not count, because they do not say which side was yours.</p>;
  const work = plan.unreviewed ? `The engine has to review ${plan.unreviewed} of them first, which takes ${minutes(plan.seconds)}. You can go on playing meanwhile.` : "All of them are reviewed, so it takes a moment.";
  return (
    <p className="muted">
      {first && "See how well you play each side of chess, and what to train. "}
      It uses your last {plan.games === 1 ? "game" : `${plan.games} games`}{plan.games < plan.wanted && ` (up to ${plan.wanted} once you have them)`}. {work}
    </p>
  );
}

function Running({ p, onStop }: { p: AssessmentProgress; onStop: () => void }) {
  const share = p.total ? Math.round((100 * p.done) / p.total) : 100;
  return (
    <div className="sk-running">
      <p role="status">{p.games ? `Reviewing your games: ${p.games} to go.` : "Working out the results."}</p>
      <span className="meter" role="progressbar" aria-label="Review" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${share}%` }} /></span>
      <button onClick={onStop} title="What is reviewed already is kept">Stop</button>
    </div>
  );
}

interface ActionProps { r: SkillRating; onTrain: (t: Training) => void; onReplay: (r: SkillRating) => void }

function Actions({ r, onTrain, onReplay }: ActionProps) {
  const training = ABOUT[r.aspect]?.training;
  return (
    <div className="row">
      {training && <button className="with-icon" onClick={() => onTrain(training)}><Icon name={training.to} />{training.label}</button>}
      {!!r.examples?.length && <button className="with-icon" onClick={() => onReplay(r)}><Icon name="again" />Replay your own positions</button>}
    </div>
  );
}

function Weakness({ r, ...actions }: ActionProps) {
  return (
    <div className="sk-weakness">
      <p><strong>{nameOf(r.aspect)}</strong> <span className="num">{ratingText(r)}</span></p>
      <p>{[factOf(r), costText(r)].filter(Boolean).join(" ")}</p>
      <p className="muted">{ABOUT[r.aspect]?.advice}</p>
      <Actions r={r} {...actions} />
    </div>
  );
}

interface AspectProps {
  r: SkillRating;
  scale: Scale;
  level: number | null;
  change: number | null;
  weak: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function Aspect({ r, scale, level, change, weak, open, onToggle, children }: AspectProps) {
  const id = `sk-${r.aspect}`;
  return (
    <li className="sk-aspect">
      <button className="sk-row" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="sk-name">
          <strong>{nameOf(r.aspect)}</strong>
          {weak && <span className="sk-weak"><Icon name="flag" />Weak spot</span>}
        </span>
        <RangeBar r={r} scale={scale} level={level} />
        <span className="sk-rating num" data-none={r.state !== "rated" || undefined}>
          {ratingText(r)}
          {change !== null && <small className="muted">{change === 0 ? "no clear change" : change > 0 ? `up ${change}` : `down ${-change}`}</small>}
        </span>
        <span className="sk-chevron" data-open={open || undefined}><Icon name="down" /></span>
      </button>
      {open && (
        <div className="sk-more" id={id}>
          <p>{ABOUT[r.aspect]?.what} <span className="muted">{r.moves} of your moves, in {r.games} games.</span></p>
          {r.state === "few" && <p>It takes at least 30 of these moves, in 5 games, to say something.</p>}
          {r.state === "unrated" && <p>In tests, these moves did not say enough about a player for a rating of their own. So there are only the facts.</p>}
          {r.state !== "few" && <p>{[factOf(r), costText(r)].filter(Boolean).join(" ")}</p>}
          {children}
        </div>
      )}
    </li>
  );
}
