import { lineIds, OPENINGS } from "./lines";
import { byUse, MASTERS, percent } from "./popular";
import type { OpeningText } from "./types";

const LIST = byUse(OPENINGS).map((opening) => ({ opening, ids: lineIds(opening) }));

export function OpeningsPart({ learned, onOpen }: { learned: Set<string>; onOpen: (o: OpeningText) => void }) {
  return (
    <section className="sy-part" aria-labelledby="sy-openings">
      <h3 id="sy-openings">Openings</h3>
      <p className="muted">The most played first. Each one shows how to play it and how to play against it: the main line, then the alternatives.</p>
      <ol className="sy-list">
        {LIST.map(({ opening: o, ids }, i) => {
          const done = ids.filter((id) => learned.has(id)).length;
          return (
            <li key={o.id}>
              <button className="sy-card" onClick={() => onOpen(o)}>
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
  );
}
