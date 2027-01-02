import { useEffect, useState } from "react";
import type { Game, SkillExample } from "../api";
import { fenBefore, lineToSan, turnOf } from "../shared/chess";
import { MiniBoard } from "../shared/MiniBoard";
import { gameText } from "./aspects";

interface Props {
  list: SkillExample[];
  theme: string;
  gameOf: (id: string) => Promise<Game>;
  onAnalyse: (g: Game, played?: number) => void;
}

/** The moves that cost the most, each with the position before it. */
export function Examples({ list, theme, gameOf, onAnalyse }: Props) {
  const [games, setGames] = useState<(Game | null)[] | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all(list.map((e) => gameOf(e.gameId).catch(() => null))).then((g) => { if (live) setGames(g); });
    return () => { live = false; };
  }, [list]);

  if (!list.length) return <p className="muted">No move of these games gave much away here.</p>;
  return (
    <ul className="sk-examples" aria-label="Moves that cost the most">
      {list.map((e, i) => {
        const g = games?.[i];
        if (!g) return <li key={i} className="sk-example muted">{games ? "This game was deleted." : ""}</li>;
        const fen = fenBefore(g.startFen, g.moves ?? [], e.ply);
        const side = turnOf(fen);
        const san = (m: string) => (m ? lineToSan(fen, [m])[0] : "");
        const no = `${Math.floor(e.ply / 2) + 1}${side === "white" ? "." : "\u2026"}`;
        return (
          <li key={i}>
            <button className="sk-example" title="Open in Analysis" onClick={() => onAnalyse(g, e.ply + 1)}>
              <MiniBoard fen={fen} orientation={side} theme={theme} />
              <span>
                <span><strong>{no} {san(e.move)}</strong>{e.best && e.best !== e.move && <> Better: {san(e.best)}</>}</span>
                <span className="num">Winning chance {Math.round(e.before)}% → {Math.round(e.after)}%</span>
                <span className="muted">{gameText(g, g.moves?.length ?? 0)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
