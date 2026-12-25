import type { MoveClass } from "./classes";
import { classIcon } from "./classIcons";
import { chanceText, type MoveStory } from "./explain";

interface Props {
  kind: MoveClass;
  /** The move as "12. Nf3"; without it the tip explains the kind in general. */
  move?: string;
  story?: MoveStory | null;
  opening?: string;
}

/** Explains a kind of move and, for a given move, what it did. */
export function ClassTip({ kind, move, story, opening }: Props) {
  return (
    <div className="an-tip-box">
      <img src={classIcon(kind.id)} alt="" />
      <div>
        <p><b className={"an-" + kind.id}>{kind.label}</b>{move && <span className="muted"> {move}</span>}</p>
        <p>{kind.about}</p>
        {!move && <p className="muted">{kind.rule}</p>}
        {story && kind.id !== "book" && <p className="num an-tip-chance">{chanceText(story)}</p>}
        {story?.better && (kind.bad || kind.id === "good") && <p>Best was <b>{story.better}</b></p>}
        {move && kind.id === "book" && opening && <p>{opening}</p>}
      </div>
    </div>
  );
}
