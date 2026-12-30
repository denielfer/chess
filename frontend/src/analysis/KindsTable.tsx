import type { GameReview } from "../api";
import type { Color } from "../shared/chess";
import type { BindTip } from "../shared/Tip";
import { CLASSES } from "./classes";
import { classIcon } from "./classIcons";
import { ClassTip } from "./ClassTip";
import { accuracyOf, countClasses, nextOf } from "./graph";

const SIDES = ["white", "black"] as const;

interface Props {
  /** Null while the first review runs: the table is there already, without numbers. */
  data: GameReview | null;
  /** The side of the first move. */
  first: Color;
  names: Record<Color, string>;
  /** The position from which "the next one" counts. */
  at: number;
  onGo: (index: number) => void;
  bindTip: BindTip;
}

/** The accuracy and the kinds of move of both sides. The style sheet turns it on its side in a narrow column. */
export function KindsTable({ data, first, names, at, onGo, bindTip }: Props) {
  const moves = data?.moves ?? [];
  const counts = countClasses(moves, first);
  const cell = (c: Color, kind: string) => {
    if (!data) return null;
    const next = nextOf(moves, first, c, kind, at);
    if (next === null) return <span className="muted">0</span>;
    return <button className="an-count" title="Go to the next one" onClick={() => onGo(next)}>{counts[c][kind]}</button>;
  };
  const accuracy = (c: Color) => {
    const share = data && accuracyOf(data, first, c);
    if (share !== null) return share + "%";
    return data && <span className="muted" title="No move yet">–</span>;
  };
  return (
    <table className="an-kinds num">
      <thead>
        <tr>
          <th scope="col"><span className="an-hidden">Kind of move</span></th>
          {SIDES.map((c) => (
            <th scope="col" key={c} className="an-who" title={names[c]}>
              <i className={"an-side-dot " + c} /><span>{names[c]}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr className="an-accuracy">
          <th scope="row"><span className="an-kind-name">Accuracy</span></th>
          {SIDES.map((c) => <td key={c}>{accuracy(c)}</td>)}
        </tr>
        {CLASSES.map((k) => (
          <tr key={k.id}>
            <th scope="row">
              <span className="an-kind" {...bindTip(() => <ClassTip kind={k} />, 200)}>
                <img src={classIcon(k.id)} alt="" /><span className="an-kind-name">{k.label}</span>
              </span>
            </th>
            {SIDES.map((c) => <td key={c}>{cell(c, k.id)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
