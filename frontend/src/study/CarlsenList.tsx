import { CARLSEN, percent, type CarlsenOpening } from "./popular";

export function CarlsenList({ onOpen }: { onOpen: (o: CarlsenOpening) => void }) {
  return (
    <section className="panel sy-carlsen" aria-labelledby="sy-carlsen">
      <h3 id="sy-carlsen">Magnus Carlsen's ten</h3>
      <table className="sy-table">
        <thead>
          <tr>
            <th scope="col" aria-label="Place" />
            <th scope="col">Opening</th>
            <th scope="col">Share</th>
            <th scope="col">Games</th>
            <th scope="col">White</th>
            <th scope="col">Black</th>
          </tr>
        </thead>
        <tbody>
          {CARLSEN.openings.map((o, i) => (
            <tr key={o.name}>
              <td className="muted">{i + 1}</td>
              <td><button className="sy-link" onClick={() => onOpen(o)}>{o.name}</button></td>
              <td>{percent((o.white + o.black) / CARLSEN.total)}</td>
              <td>{(o.white + o.black).toLocaleString("en")}</td>
              <td>{o.white}</td>
              <td>{o.black}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted sy-about">
        7,817 games from January 2001 to July 2026, collected by PGN Mentor, with blitz and online events among them. The opening may
        have been his choice or his opponent's.
      </p>
    </section>
  );
}
