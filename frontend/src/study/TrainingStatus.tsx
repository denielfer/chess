import { engineToMove, type Game } from "../play/game";
import { lineToSan } from "../shared/chess";
import { ENOUGH, type Mode } from "./middlegame";

const GOAL: Record<Mode, string> = {
  convert: `Win, or be as far ahead after ${ENOUGH} moves as you are now.`,
  hold: `Draw or win, or be no worse after ${ENOUGH} moves than you are now.`,
  opening: `Do not lose, or be no worse after ${ENOUGH} moves than you are now.`,
};

interface Hint { move: string; depth: number; error: string; done: boolean }

interface Props {
  game: Game;
  mode: Mode;
  /** Moves the learner has played. */
  own: number;
  /** null when none was asked for. */
  hint: Hint | null;
  /** Why the moves are not being checked. */
  failure: string;
  onRetry: () => void;
}

/** What is going on while the game lasts. */
export function TrainingStatus({ game, mode, own, hint, failure, onRetry }: Props) {
  const { pos, view, config, engineError } = game;
  if (engineError) {
    return (
      <div className="sy-text" role="status">
        <p>The engine did not move: {engineError}</p>
        <div className="row"><button className="primary" onClick={onRetry}>Try again</button></div>
      </div>
    );
  }
  const turn = view !== null ? "You are looking back." : engineToMove(game) ? `${config.preset.name} is thinking.` : "Your move.";
  return (
    <div className="sy-text" role="status">
      <p><strong>{turn}</strong> {pos.check && view === null && "Check."}{hint && <HintText hint={hint} fen={pos.fens[pos.fens.length - 1]} />}</p>
      <p>{own < ENOUGH ? `Goal: ${GOAL[mode]}` : `You have played ${own} moves. Stop and check them, or play on to the end.`}</p>
      {failure && <p>Your moves are not being checked. {failure}</p>}
    </div>
  );
}

function HintText({ hint: { move, depth, error, done }, fen }: { hint: Hint; fen: string }) {
  return (
    <>
      {" "}Hint: {move && <strong>{lineToSan(fen, [move])[0]}</strong>}
      {!done && (error || `${move ? "," : "looking,"} depth ${depth}…`)}
    </>
  );
}
