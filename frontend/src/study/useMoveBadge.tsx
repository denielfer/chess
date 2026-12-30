import { useCallback, useEffect, useMemo } from "react";
import { classOf } from "../analysis/classes";
import { classIcon } from "../analysis/classIcons";
import { ClassTip } from "../analysis/ClassTip";
import { storyOf } from "../analysis/explain";
import type { Game } from "../play/game";
import { colorOf, placement } from "../shared/boardModel";
import { turnOf } from "../shared/chess";
import { useTip } from "../shared/Tip";
import type { Check } from "./liveCheck";
import { numbered } from "./numbered";

/**
 * The kind of a move, on the piece that made it, with its explanation. During the game that is
 * the learner's latest move, also after the answer to it; when looking around, the move on the board.
 * The kinds come apart from the checks, because the report knows more than the check of one move.
 */
export function useMoveBadge(game: Game | null, moves: string[], checks: (Check | undefined)[], kinds: (string | undefined)[], over: boolean, active: boolean) {
  const { bind, hide, tip } = useTip();
  const total = moves.length;
  const shown = game?.view ?? total;
  const latest = !over && game?.view === null && total > 0 && game.pos.turn === game.config.playerColor ? total - 2 : shown - 1;
  const checked = checks[latest];
  const id = kinds[latest];
  const tipOf = useCallback((ply: number, check: Check, id?: string) => bind(() => {
    const kind = classOf(id);
    if (!game || !kind) return null;
    const fen = game.pos.fens[ply];
    const story = storyOf({ positions: [check.before, check.after], moves: [check.move], whiteAccuracy: 0, blackAccuracy: 0, opening: "" }, 0, fen);
    return <ClassTip kind={kind} move={numbered(fen, game.pos.sans[ply])} story={story} />;
  }, 150), [bind, game?.pos]);
  useEffect(hide, [latest, checked, active, hide]);
  const badge = useMemo(() => {
    const kind = classOf(id);
    if (!game || !checked || !kind) return null;
    const square = moves[latest].slice(2, 4);
    const piece = placement(game.pos.fens[shown]).get(square);
    if (!piece || colorOf(piece) !== turnOf(game.pos.fens[latest])) return null; // taken since
    return { square, image: classIcon(kind.id), title: kind.label, tip: tipOf(latest, checked, id) };
  }, [checked, id, latest, shown, moves, tipOf]);
  return { badge, tip };
}
