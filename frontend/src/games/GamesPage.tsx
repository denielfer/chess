import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type MutableRefObject } from "react";
import { flushSync } from "react-dom";
import { errorText, library, type Game, type GameSummary } from "../api";
import { readPgn } from "../analysis/importText";
import type { Color } from "../shared/chess";
import { Icon } from "../shared/Icon";
import { useDraft } from "../shared/useDraft";
import { useWholeClicks } from "../shared/useWholeClicks";
import "./games.css";
import {
  accuraciesOf, dateText, filterGames, fullMoves, importedGame, kindOf, nextSort, opponentsOf, resultText, sortGames, totals,
  type Kind, type ResultFilter, type Sort, type SortKey,
} from "./list";

export interface GamesPageProps { active: boolean; onOpen: (g: Game) => void }

const PAGE = 100;
const FILTERS: [ResultFilter, string][] = [
  ["all", "All results"], ["won", "Won"], ["lost", "Lost"], ["draw", "Drawn"], ["unfinished", "Unfinished"], ["imported", "Imported"],
];
const days = new Intl.DateTimeFormat(undefined, { dateStyle: "short" });
const times = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });

export function GamesPage({ active, onOpen }: GamesPageProps) {
  const [games, setGames] = useState<GameSummary[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [opponent, setOpponent] = useState("");
  const [result, setResult] = useState<ResultFilter>("all");
  const [sort, setSort] = useState<Sort>({ key: "date", down: true });
  const [limit, setLimit] = useState(PAGE);
  const [confirming, setConfirming] = useState("");
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<Game | null>(null);

  const request = useRef(0);
  const load = useCallback(() => {
    const mine = ++request.current;
    return library.ListGames().then(
      (l) => { if (mine === request.current) { setGames(l ?? []); setLoadError(""); } },
      (e) => { if (mine === request.current) setLoadError(errorText(e)); },
    );
  }, []);
  useEffect(() => {
    if (!active) return setImported(null);
    setConfirming("");
    setError("");
    void load();
  }, [active, load]);

  const all = games ?? [];
  const opponents = useMemo(() => opponentsOf(all), [games]);
  // The last game against the chosen one may have been deleted. A later one must not bring the filter back.
  const against = opponents.includes(opponent) ? opponent : "";
  useEffect(() => { if (opponent !== against) setOpponent(""); }, [opponent, against]);
  const query = useDeferredValue(text);
  const sum = useMemo(() => totals(filterGames(all, { text: query, opponent: against, result: "all" })), [games, query, against]);
  const shown = useMemo(
    () => sortGames(filterGames(all, { text: query, opponent: against, result }), sort),
    [games, query, against, result, sort],
  );
  useEffect(() => setLimit(PAGE), [query, against, result, sort]);

  // More rows by themselves, well before the end of the list comes into view.
  const more = useRef<HTMLButtonElement>(null);
  const left = shown.length - limit;
  useEffect(() => {
    if (!more.current) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) setLimit((n) => n + PAGE); }, {
      root: more.current.closest(".page"), rootMargin: "0px 0px 1200px",
    });
    seen.observe(more.current);
    return () => seen.disconnect();
  }, [left]);

  const busy = useRef(false);
  /** One thing at a time: a second click while the first one is being answered does nothing. */
  const run = useCallback(async (problem: string, f: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    try {
      await f();
    } catch (e) {
      setError(problem + errorText(e));
    } finally {
      busy.current = false;
    }
  }, []);
  const open = useCallback(
    (id: string) => run("The game could not be opened: ", async () => onOpen(await library.GetGame(id))),
    [run, onOpen],
  );
  const remove = useCallback((id: string) => run("The game could not be deleted: ", async () => {
    try {
      await library.DeleteGame(id);
      request.current++; // a list asked for before the deletion would bring the row back
      setGames((l) => l?.filter((g) => g.id !== id) ?? null);
      setImported((g) => (g?.id === id ? null : g));
    } finally {
      setConfirming((c) => (c === id ? "" : c)); // another row may be asking by now
    }
  }), [run]);
  const importDraft = useRef("");
  const importPgn = async (pgn: string) => {
    const saved = await library.SaveGame(importedGame(readPgn(pgn), pgn, new Date()));
    setImported(saved);
    importDraft.current = ""; // now, not after the list: the form may be open again by then
    setImporting(false);
    await load();
  };

  /** What puts a row of the list, which opens a game, in the place of a button. */
  const wholeClick = useWholeClicks([confirming, importing, shown.length > 0].join());
  const heading = (key: SortKey, label: string) => {
    const on = sort.key === key;
    return (
      <th scope="col" className={"gm-right gm-" + key} aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined}>
        <button
          className="gm-sort" data-up={(on && !sort.down) || undefined}
          onClick={(e) => {
            setSort(nextSort(sort, key));
            e.currentTarget.closest(".page")?.scrollTo(0, 0); // the headings stay in view, their first rows do not
          }}
        >
          <Icon name="down" />{label}
        </button>
      </th>
    );
  };

  return (
    <div className="gm-page" onClickCapture={wholeClick}>
      <div className="gm-top">
        <h2>Games</h2>
        {all.length > 0 && <Totals sum={sum} />}
        <button className="with-icon gm-import-button" aria-expanded={importing} onClick={() => setImporting(!importing)}>
          <Icon name="bring" />Import PGN
        </button>
      </div>

      {importing && <ImportForm draft={importDraft} onImport={importPgn} onCancel={() => setImporting(false)} />}
      <div role="status" className="row gm-notice">
        {imported && (
          <>
            {imported.white} against {imported.black} was imported.
            <button onClick={() => open(imported.id)}>Open it</button>
          </>
        )}
      </div>
      {error && <p className="gm-error" role="alert">{error}</p>}
      {loadError && (
        <div className="row">
          <p className="gm-error" role="alert">The games could not be loaded: {loadError}</p>
          <button onClick={() => void load()}>Try again</button>
        </div>
      )}

      {!games && !loadError && <p className="muted">Loading…</p>}
      {games?.length === 0 && (
        <div className="panel gm-empty">
          <h3>No games yet</h3>
          <p className="muted">Finished games are kept here. You can also import one from a PGN.</p>
        </div>
      )}

      {all.length > 0 && (
        <>
          <div className="gm-filters">
            <label className="gm-search">
              <Icon name="search" />
              <input
                type="search"
                aria-label="Search games"
                placeholder="Search by player or ending"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {opponents.length > 0 && (
              <select aria-label="Opponent" value={against} onChange={(e) => setOpponent(e.target.value)}>
                <option value="">All opponents</option>
                {opponents.map((name) => <option key={name}>{name}</option>)}
              </select>
            )}
            <select aria-label="Result" value={result} onChange={(e) => setResult(e.target.value as ResultFilter)}>
              {FILTERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
          {shown.length === 0 ? (
            <div className="panel gm-empty">
              <h3>No game matches</h3>
              <p><button onClick={() => { setText(""); setOpponent(""); setResult("all"); }}>Show all games</button></p>
            </div>
          ) : (
            <table className="gm-table">
              <thead>
                <tr>
                  <th scope="col" className="gm-result">Result</th>
                  <th scope="col"><span className="gm-players"><span>White</span><span>Black</span></span></th>
                  <th scope="col" className="gm-reason">Ended by</th>
                  {heading("moves", "Moves")}
                  {heading("accuracy", "Accuracy")}
                  {heading("date", "Date")}
                  <th scope="col" className="gm-last"><span className="gm-hidden">Delete</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map((g) => (
                  <Row key={g.id} game={g} asking={confirming === g.id} onOpen={open} onAsk={setConfirming} onDelete={remove} />
                ))}
              </tbody>
            </table>
          )}
          {left > 0 && (
            <button ref={more} className="gm-more" onClick={() => setLimit(limit + PAGE)}>Show more ({left} left)</button>
          )}
        </>
      )}
    </div>
  );
}

/** The record as numbers, and in proportion under them. Imported games are nobody's record. */
function Totals({ sum }: { sum: Record<Kind, number> }) {
  const parts = [["won", "won"], ["draw", "drawn"], ["lost", "lost"], ["unfinished", "unfinished"], ["imported", "imported"]] as const;
  return (
    <div className="gm-totals">
      <p className="num" role="status">
        {parts.map(([kind, label], i) => (i < 3 || sum[kind] > 0) && (
          <span key={kind}><b className={"gm-" + kind}>{sum[kind]}</b> {label}{" "}</span>
        ))}
      </p>
      <div className="gm-bar" aria-hidden="true">
        {parts.slice(0, 3).map(([kind]) => sum[kind] > 0 && <i key={kind} className={"gm-" + kind} style={{ flexGrow: sum[kind] }} />)}
      </div>
    </div>
  );
}

interface RowProps {
  game: GameSummary;
  /** The row asks whether the game is really to be deleted. */
  asking: boolean;
  onOpen: (id: string) => void;
  onAsk: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
}

/** The whole row opens the game; for the keyboard there is a button inside, whose click goes up to the row. */
const Row = memo(function Row({ game: g, asking, onOpen, onAsk, onDelete }: RowProps) {
  const bin = useRef<HTMLButtonElement>(null);
  const names = `${g.white} against ${g.black}`;
  if (asking) {
    const keep = () => {
      flushSync(() => onAsk(""));
      bin.current?.focus();
    };
    const drop = async (e: MouseEvent) => {
      const row = e.currentTarget.closest("tr")!;
      const neighbour = row.nextElementSibling ?? row.previousElementSibling;
      await onDelete(g.id);
      if (row.contains(document.activeElement)) neighbour?.querySelector<HTMLElement>(".gm-open")?.focus();
    };
    return (
      <tr onKeyDown={(e: KeyboardEvent) => { if (e.key === "Escape") keep(); }}>
        <td colSpan={7}>
          <div className="gm-confirm">
            <span title={names}>Delete {names}?</span>
            <button className="danger" onClick={drop}>Delete game</button>
            <button autoFocus onClick={keep}>Keep</button>
          </div>
        </td>
      </tr>
    );
  }
  const kind = kindOf(g);
  const day = dateText(g.playedAt, days);
  const accuracies = accuraciesOf(g);
  const side = (name: string, color: Color) => (
    <span className="gm-side" data-mine={g.playerColor === color || undefined} title={name.length > 24 ? name : undefined}>
      <i className={"gm-dot " + color} /><span>{name}</span>
    </span>
  );
  return (
    <tr className="gm-row" onClick={() => onOpen(g.id)}>
      <td className={"gm-result gm-" + kind}>{resultText(g)}</td>
      <td>
        <button className="gm-open gm-players">
          {side(g.white, "white")}<span className="gm-hidden"> against </span>{side(g.black, "black")}
        </button>
      </td>
      <td className="gm-reason"><span>{g.reason}</span></td>
      <td className="gm-right num">{fullMoves(g.moveCount)}</td>
      <td className="gm-right num" title={accuracies.length > 1 ? "White and Black" : undefined}>
        {accuracies.some((a) => a !== null) ? accuracies.map((a) => (a === null ? "–" : Math.round(a) + "%")).join(" / ")
          : <span className="muted" title={g.reviewed ? "No move yet" : "Not reviewed yet"}>–</span>}
      </td>
      <td className="gm-right num">
        {/* The time of an imported game is not known. */}
        {day}{day && kind !== "imported" && <span className="muted gm-time"> {dateText(g.playedAt, times)}</span>}
      </td>
      <td className="gm-last" onClick={(e) => e.stopPropagation()}>
        <button ref={bin} className="icon-button danger" aria-label={`Delete ${names}`} title="Delete" onClick={() => onAsk(g.id)}><Icon name="trash" /></button>
      </td>
    </tr>
  );
});

interface ImportProps {
  /** What was typed and not imported yet. */
  draft: MutableRefObject<string>;
  onImport: (pgn: string) => Promise<void>;
  onCancel: () => void;
}

function ImportForm({ draft, onImport, onCancel }: ImportProps) {
  const { area, text, change } = useDraft(draft);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel gm-import"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await onImport(text);
        } catch (err) {
          setError(errorText(err));
          setBusy(false);
        }
      }}
      onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
    >
      <label htmlFor="gm-import-text">Paste one game in PGN</label>
      <textarea
        ref={area}
        id="gm-import-text"
        rows={6}
        autoFocus
        spellCheck={false}
        value={text}
        aria-invalid={!!error}
        onChange={(e) => { change(e.target.value); setError(""); }}
      />
      {error && <p className="gm-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="primary" disabled={busy}>Import game</button>
        <button type="button" onClick={() => { change(""); onCancel(); }}>Cancel</button>
      </div>
    </form>
  );
}
