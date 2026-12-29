import { Icon } from "../shared/Icon";

interface Props {
  done: number;
  total: number;
  /** What is counted, such as "lines". */
  what: string;
  /** What it is called once it is done, such as "learned". */
  word: string;
}

/** How much of a card is done, as a bar and in words. */
export const Done = ({ done, total, what, word }: Props) => (
  <span className="sy-done">
    <span className="meter" aria-hidden="true"><i style={{ width: `${(done / total) * 100}%` }} /></span>
    <span className="num">
      {done === total && <Icon name="check" />}
      {done ? `${done} of ${total} ${what} ${word}` : `${total} ${what}`}
    </span>
  </span>
);
