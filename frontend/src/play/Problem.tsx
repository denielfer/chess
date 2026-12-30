interface Props { text: string; retry: string; onRetry: () => void }

/** Something went wrong: what it was, and a button to try again. */
export const Problem = ({ text, retry, onRetry }: Props) => (
  <div className="play-problem" role="alert">
    <span>{text}</span>
    <button type="button" onClick={onRetry}>{retry}</button>
  </div>
);
