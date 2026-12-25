import { useRef } from "react";
import type { Color } from "./chess";
import { scoreText, shortScore, whiteWin, type ScoreLike } from "./score";

export interface EvalBarProps {
  /** null = not known yet: the last value stays, dimmed. */
  score: ScoreLike | null;
  /** Result when the rules ended the game here. */
  result?: string;
  orientation: Color;
}

interface Shown { share: number; text: string; label: string }

function read(score: ScoreLike | null, result?: string): Shown | null {
  if (result) {
    const share = result === "1-0" ? 100 : result === "0-1" ? 0 : 50;
    return { share, text: result === "1/2-1/2" ? "\u00bd" : result, label: `Game over, ${result}` };
  }
  if (!score) return null;
  const win = whiteWin(score);
  const sure = win === 0 || win === 100;
  return {
    // Only a forced mate fills the bar.
    share: sure ? win : Math.min(Math.max(win, 3), 97),
    text: shortScore(score),
    label: `Evaluation ${scoreText(score)}, White's winning chances ${Math.round(win)}%`,
  };
}

/** Who stands better: White's share of the bar, with the score at the end of the side ahead. */
export function EvalBar({ score, result, orientation }: EvalBarProps) {
  const last = useRef<Shown>({ share: 50, text: "", label: "No evaluation yet" });
  const now = read(score, result);
  if (now) last.current = now;
  const { share, text, label } = last.current;
  const ahead: Color = share >= 50 ? "white" : "black";
  return (
    <div className={`eval ${orientation}`} role="img" aria-label={label} title={label} data-stale={!now || undefined}>
      <div className="eval-white" style={{ transform: `scaleY(${share / 100})` }} />
      <span className={`eval-text num ${ahead} ${ahead === orientation ? "bottom" : "top"}`}>{text}</span>
    </div>
  );
}
