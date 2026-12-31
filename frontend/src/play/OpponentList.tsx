import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import type { Preset } from "../api";
import { Icon } from "../shared/Icon";
import { Confirm } from "./Confirm";
import { mannerOf, type Tally } from "./opponents";
import { Problem } from "./Problem";
import { draftOf, FRIEND_ID, NAME_MAX, NEW_DRAFT, strengthText, type Draft, type Setup } from "./setup";

interface Props {
  /** null while they load. */
  presets: Preset[] | null;
  /** The second person at this computer, first in the list. */
  friend: Preset;
  /** Their name as typed. */
  friendName: string;
  turnBoard: boolean;
  onFriend: (change: Partial<Pick<Setup, "friend" | "turnBoard">>) => void;
  error: string;
  tallies: Map<string, Tally>;
  chosen?: Preset;
  /** Id of the form of the new game: Enter on an opponent starts it. */
  form: string;
  onChoose: (id: string) => void;
  onDraft: (d: Draft) => void;
  onDelete: (p: Preset) => void;
  onReload: () => void;
}

/** The opponents to choose from. What is about one of them only stands below the list, always in the same place. */
export function OpponentList(props: Props) {
  const { presets, friend, friendName, turnBoard, onFriend, error, tallies, chosen, form, onChoose, onDraft, onDelete, onReload } = props;
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector(":checked")?.closest("label")?.scrollIntoView({ block: "nearest" });
  }, [presets, chosen?.id]);

  return (
    <section className="play-opponents" aria-labelledby={id + "title"}>
      <div className="play-head">
        <h2 id={id + "title"}>Opponent</h2>
        <button type="button" className="with-icon" onClick={() => onDraft(NEW_DRAFT)}><Icon name="plus" />New opponent</button>
      </div>
      {error && <Problem text={error} retry="Reload the list" onRetry={onReload} />}
      {!presets && !error && <p className="muted">Loading opponents…</p>}
      {presets?.length === 0 && <p className="muted">There are no computer opponents yet. Create one to play against it.</p>}
      <div ref={list} className="play-cards" role="radiogroup" aria-labelledby={id + "title"} onKeyDown={goByRow}>
        {[friend, ...(presets ?? [])].map((p) => (
          <label key={p.id} className="play-card">
            <input type="radio" name={id} form={form} checked={p.id === chosen?.id} onChange={() => onChoose(p.id)} />
            <span className="play-card-name">
              <strong>{p.name}</strong>
              {!p.builtIn && <span className="play-yours">Yours</span>}
            </span>
            <span className="play-manner" title={mannerOf(p)}>{mannerOf(p) || "No description"}</span>
            <Record tally={tallies.get(p.id)} />
          </label>
        ))}
      </div>
      {chosen?.id === FRIEND_ID && (
        <div className="play-chosen">
          <div className="play-friend">
            <input
              aria-label="Your friend's name" placeholder="Your friend's name" maxLength={NAME_MAX} spellCheck={false} form={form}
              value={friendName} onChange={(e) => onFriend({ friend: e.target.value })}
            />
            <label className="play-check">
              <input type="checkbox" checked={turnBoard} onChange={(e) => onFriend({ turnBoard: e.target.checked })} />
              Turn the board to the player who moves
            </label>
          </div>
        </div>
      )}
      {chosen && chosen.id !== FRIEND_ID && (
        <Confirm className="play-chosen" about={chosen.id}>
          {(ask) => {
            const strength = strengthText(chosen.strength, chosen.limit);
            const fixed = chosen.builtIn ? { "aria-disabled": true, title: "This one came with the app. Duplicate it to make your own." } : {};
            return (
              <>
                <p>
                  <strong title={chosen.name}>{chosen.name}</strong>
                  <span className="muted" title={strength}>{strength}</span>
                </p>
                <button type="button" className="with-icon" onClick={() => onDraft(draftOf(chosen, true))}><Icon name="copy" />Duplicate</button>
                <button type="button" className="with-icon" {...fixed} onClick={() => { if (!chosen.builtIn) onDraft(draftOf(chosen, false)); }}>
                  <Icon name="edit" />Edit
                </button>
                <button
                  type="button" className="with-icon" {...fixed}
                  onClick={() => {
                    if (!chosen.builtIn) ask({ text: `Delete ${chosen.name}?`, yes: "Delete", no: "Keep", onYes: () => onDelete(chosen) });
                  }}
                >
                  <Icon name="trash" />Delete
                </button>
              </>
            );
          }}
        </Confirm>
      )}
    </section>
  );
}

/** Up and down go to the card above or below. On their own the keys would go through the cards one by one. */
function goByRow(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const all = [...e.currentTarget.querySelectorAll("input")];
  const columns = getComputedStyle(e.currentTarget).gridTemplateColumns.split(" ").length;
  const to = all[all.indexOf(e.target as HTMLInputElement) + step * columns];
  to?.focus();
  to?.click();
}

/** Games against one opponent: the numbers in words, and their shares as a bar. */
function Record({ tally: t }: { tally?: Tally }) {
  if (!t) return <span className="play-record muted">No games yet</span>;
  return (
    <span className="play-record num">
      {t.won} won, {t.drawn} drawn, {t.lost} lost
      <span className="play-shares" aria-hidden="true">
        {(["won", "drawn", "lost"] as const).map((k) => t[k] > 0 && <i key={k} className={k} style={{ flexGrow: t[k] }} />)}
      </span>
    </span>
  );
}
