import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { errorText, library, type Game, type GameSummary } from "../api";
import { readPgn } from "../analysis/importText";
import "./games.css";
import { dateText, filterGames, fullMoves, importedGame, kindOf, resultText, totals, type ResultFilter } from "./list";

export interface GamesPageProps { active: boolean; onOpen: (g: Game) => void }

const PAGE = 100;
const FILTERS: [ResultFilter, string][] = [
  ["all", "All results"], ["won", "Won"], ["lost", "Lost"], ["draw", "Drawn"], ["unfinished", "Unfinished"], ["imported", "Imported"],
];
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function GamesPage({ active, onOpen }: GamesPageProps) {
  const [games, setGames] = useState<GameSummary[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ResultFilter>("all");
  const [limit, setLimit] = useState(PAGE);
  const [confirming, setConfirming] = useState("");
  const [busy, setBusy] = useState("");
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
    if (!active) return;
    setConfirming("");
    setError("");
    void load();
  }, [active, load]);

  const query = useDeferredValue(text);
  const shown = useMemo(() => filterGames(games ?? [], query, result), [games, query, result]);
  useEffect(() => setLimit(PAGE), [query, result]);
  const sum = useMemo(() => totals(games ?? []), [games]);

  const open = async (id: string) => {
    if (busy) return;
    setBusy(id);
    setError("");
    try {
      onOpen(await library.GetGame(id));
    } catch (e) {
      setError("The game could not be opened: " + errorText(e));
    } finally {
      setBusy("");
    }
  };
  const remove = async (id: string) => {
    setBusy(id);
    setError("");
    try {
      await library.DeleteGame(id);
      request.current++; // a list asked for before the deletion would bring the row back
      setGames((l) => l?.filter((g) => g.id !== id) ?? null);
      setImported((g) => (g?.id === id ? null : g));
    } catch (e) {
      setError("The game could not be deleted: " + errorText(e));
    } finally {
      setBusy("");
      setConfirming("");
    }
  };
  const importPgn = async (pgn: string) => {
    const saved = await library.SaveGame(importedGame(readPgn(pgn), pgn, new Date()));
    setImported(saved);
    setImporting(false);
    await load();
  };

  return (
    <div className="gm-page">
      <div className="gm-top">
        <h2>Games</h2>
        <span className="muted num">
          {games && games.length > 0 &&
            `${sum.won} won, ${sum.draw} drawn, ${sum.lost} lost${sum.imported ? `, ${sum.imported} imported` : ""}`}
        </span>
        <button aria-expanded={importing} onClick={() => setImporting(!importing)}>Import PGN</button>
      </div>

      {importing && <ImportForm onImport={importPgn} onCancel={() => setImporting(false)} />}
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

      {games && games.length > 0 && (
        <>
          <div className="row gm-filters">
            <input
              type="search"
              aria-label="Search games"
              placeholder="Search by player or ending"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <select aria-label="Result" value={result} onChange={(e) => setResult(e.target.value as ResultFilter)}>
              {FILTERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
          {shown.length === 0 ? (
            <div className="panel gm-empty">
              <h3>No game matches</h3>
              <p><button onClick={() => { setText(""); setResult("all"); }}>Show all games</button></p>
            </div>
          ) : (
            <table className="gm-table">
              <thead>
                <tr>
                  <th scope="col">Players</th>
                  <th scope="col" className="gm-result">Result</th>
                  <th scope="col" className="gm-date">Date</th>
                  <th scope="col" className="gm-moves gm-right">Moves</th>
                  <th scope="col" className="gm-reviewed">Reviewed</th>
                  <th scope="col" className="gm-actions" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map((g) => {
                  const names = `${g.white} against ${g.black}`;
                  if (confirming === g.id) {
                    return (
                      <tr key={g.id} onKeyDown={(e) => { if (e.key === "Escape") setConfirming(""); }}>
                        <td colSpan={6}>
                          <div className="gm-confirm">
                            <span>Delete {names}?</span>
                            <button className="danger" disabled={!!busy} onClick={() => remove(g.id)}>Delete game</button>
                            <button autoFocus onClick={() => setConfirming("")}>Keep</button>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={g.id}>
                      <td>
                        <button className="gm-open" title="Open in analysis" onClick={() => open(g.id)}>
                          {g.white} – {g.black}
                        </button>
                      </td>
                      <td>
                        <span className={"gm-" + kindOf(g)}>{resultText(g)}</span>
                        {g.reason && <small>{g.reason}</small>}
                      </td>
                      <td className="num">{dateText(g.playedAt, dates)}</td>
                      <td className="num gm-right">{fullMoves(g.moveCount)}</td>
                      <td>{g.reviewed ? "Yes" : <span className="muted">No</span>}</td>
                      <td className="gm-right">
                        <button aria-label={`Delete ${names}`} onClick={() => setConfirming(g.id)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {shown.length > limit && (
            <button className="gm-more" onClick={() => setLimit(limit + PAGE)}>
              Show more ({shown.length - limit} left)
            </button>
          )}
        </>
      )}
    </div>
  );
}

function ImportForm({ onImport, onCancel }: { onImport: (pgn: string) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState("");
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
        id="gm-import-text"
        rows={6}
        autoFocus
        spellCheck={false}
        value={text}
        aria-invalid={!!error}
        onChange={(e) => { setText(e.target.value); setError(""); }}
      />
      {error && <p className="gm-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="primary" disabled={busy}>Import game</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
