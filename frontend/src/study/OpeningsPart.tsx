import { MiniBoard } from "../shared/MiniBoard";
import { Done } from "./Done";
import { lineIds, OPENINGS, sideOf } from "./lines";
import { byUse, MASTERS, percent } from "./popular";
import { sideName } from "./practice";
import { STARTS } from "./starts";
import type { OpeningText } from "./types";

const LIST = byUse(OPENINGS).map((opening) => ({ opening, ids: lineIds(opening) }));

interface Props {
  learned: Set<string>;
  /** Colours of the small boards. */
  theme: string;
  onOpen: (o: OpeningText) => void;
}

export function OpeningsPart({ learned, theme, onOpen }: Props) {
  return (
    <section className="sy-part" aria-labelledby="sy-openings">
      <div className="sy-part-head">
        <h3 id="sy-openings">Openings</h3>
        <p className="muted">The most played first. Each one shows how to play it and how to play against it: the main line, then the alternatives.</p>
      </div>
      <ol className="sy-list">
        {LIST.map(({ opening: o, ids }) => {
          const [pieces, lastMove] = STARTS[o.id];
          return (
            <li key={o.id}>
              <button className="sy-card sy-opening" onClick={() => onOpen(o)}>
                <MiniBoard fen={pieces} lastMove={lastMove} orientation={sideOf(o)} theme={theme} />
                <span className="sy-facts">
                  <strong>{o.name}</strong>
                  <span className="num sy-start">{o.start}</span>
                  <span className="muted num">For {sideName(sideOf(o))}, {percent(MASTERS.games[o.id] / MASTERS.total)} of games</span>
                  <Done done={ids.filter((id) => learned.has(id)).length} total={ids.length} what="lines" word="learned" />
                </span>
                <span className="muted sy-idea">{o.idea}</span>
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
