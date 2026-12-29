import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Chess } from "chess.js";
import { Arrows, type Mark } from "./Arrows";
import { cell, colorOf, coords, placement, premoveTargets, squareAt, track, type Piece } from "./boardModel";
import type { TipHandlers } from "./Tip";
import { isPromotion, legalDests, normaliseCastle, turnOf, type Color } from "./chess";
import { pieceImage, type PieceCode } from "./pieces";

export type { Mark };

export interface BoardProps {
  fen: string;
  orientation: Color;
  /** Side the user may move. null = look only (also drops any premove). */
  movable: Color | "both" | null;
  /** UCI of the move that led here, to highlight it. */
  lastMove?: string;
  /** Allow a premove while it is the opponent's turn. */
  premoves?: boolean;
  autoQueen?: boolean;
  coordinates?: boolean;
  showLegal?: boolean;
  theme?: string;
  /** Arrows and rings; the ones the user draws with the right button are added to them. */
  marks?: Mark[];
  /** A small picture on the corner of a square. */
  badge?: { square: string; image: string; title: string; tip?: TipHandlers } | null;
  /** A legal move, as UCI. The board shows it once fen changes. */
  onMove?: (uci: string) => void;
  /** A premove was set. */
  onPremove?: () => void;
  /** Change it to drop any premove and selection. */
  syncKey?: number;
}

interface Selection { square: string; id: number }
interface Drag {
  pointer: number;
  id: number;
  /** Where the button went down, in pixels. */
  x: number;
  y: number;
  /** True once it has moved enough to be a drag and not a click. */
  moving: boolean;
  /** The piece was already selected, so a plain click lets it go. */
  again: boolean;
}
interface Drawing { pointer: number; from: string; to: string; brush: string }

/** The dark squares, the same from both sides. As a shape they stay sharp at any size. */
export const DARK = Array.from({ length: 32 }, (_, i) => `M${(i % 4) * 2 + (i % 8 < 4 ? 1 : 0)} ${Math.floor(i / 4)}h1v1h-1z`).join("");
const NONE: string[] = [];
const FILES = [..."abcdefgh"];
/** Pixels before a press becomes a drag. */
const SLACK = 4;

const place = (square: string, orientation: Color): CSSProperties => {
  const [x, y] = cell(square, orientation);
  return { transform: `translate(${x * 100}%, ${y * 100}%)` };
};
const isDark = (square: string) => { const [f, r] = coords(square); return (f + r) % 2 === 0; };
const same = (a: Mark, b: Mark) => a.orig === b.orig && a.dest === b.dest;

/** The board. It fills the width of its container and stays square. It always shows `fen`. */
export function Board(p: BoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [premove, setPremove] = useState<[string, string] | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [drawn, setDrawn] = useState<Mark[]>([]);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<{ id: number; x: number; y: number } | null>(null);

  const turn = turnOf(p.fen);
  const mine = p.movable === "both" || p.movable === turn;
  const premoving = !!p.premoves && !mine && p.movable !== null;
  const board = useMemo(() => placement(p.fen), [p.fen]);
  const tracked = useRef<Piece[]>([]);
  const pieces = useMemo(() => (tracked.current = track(tracked.current, board)), [board]);
  const dests = useMemo(() => (mine ? legalDests(p.fen) : new Map<string, string[]>()), [p.fen, mine]);
  const checked = useMemo(() => {
    if (!new Chess(p.fen).inCheck()) return null;
    return pieces.find((x) => x.code === (turn === "white" ? "wk" : "bk"))?.square ?? null;
  }, [p.fen, pieces, turn]);

  const canMove = (code: PieceCode | undefined) =>
    !!code && (mine ? colorOf(code) === turn : premoving && colorOf(code) === p.movable);
  // A piece that was captured or moved away meanwhile is no longer selected.
  const holds = (s: Selection | null) => !!s && canMove(board.get(s.square)) && pieces.some((x) => x.id === s.id && x.square === s.square);
  const active = holds(selected) ? selected : null;
  const targetsOf = (square: string) => (mine ? dests.get(square) : premoveTargets(board, square)) ?? NONE;
  const targets = active ? targetsOf(active.square) : NONE;

  const play = (from: string, to: string, queen: boolean) => {
    if (!isPromotion(p.fen, from, to)) p.onMove?.(normaliseCastle(p.fen, from, to));
    else if (queen) p.onMove?.(from + to + "q");
    else setPromo({ from, to });
  };
  const choose = (from: string, to: string) => {
    setSelected(null);
    setOver(null);
    if (mine) play(from, to, !!p.autoQueen);
    else {
      setPremove([from, to]);
      p.onPremove?.();
    }
  };

  const waiting = useRef(premove);
  waiting.current = premove;
  const letGo = () => {
    drag.current = null;
    setDragging(null);
    setSelected(null);
    setOver(null);
  };
  // This comes before the effect of a new position, which would still play the premove.
  useEffect(() => {
    letGo();
    waiting.current = null;
    setPremove(null);
    setPromo(null);
  }, [p.syncKey]);

  // A new position: a waiting premove is played if it is legal and dropped if not.
  const wasPremoving = useRef(false);
  useEffect(() => {
    setPromo(null);
    setDrawn((old) => (old.length ? [] : old));
    // What was picked up during the opponent's turn stays picked up when they move.
    if (!wasPremoving.current && !drag.current) setSelected(null);
    wasPremoving.current = premoving;
    const next = waiting.current;
    if (!next || premoving) return;
    waiting.current = null;
    setPremove(null);
    if (mine && dests.get(next[0])?.includes(next[1])) play(next[0], next[1], true);
  }, [p.fen, p.movable, premoving]);

  // The piece in hand was captured, or the board became look-only.
  useEffect(() => {
    if (drag.current && !active) letGo();
  }, [active]);
  useEffect(() => {
    if (!promo) return;
    const press = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !root.current?.getClientRects().length) return; // not from a hidden page
      e.preventDefault(); // the page has its own use for it
      setPromo(null);
    };
    window.addEventListener("keydown", press, true);
    return () => window.removeEventListener("keydown", press, true);
  }, [promo]);

  /** Pointer position on the board, as fractions of its size. Measured each time: the board may have moved. */
  const locate = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const under = (e: PointerEvent) => {
    const { x, y } = locate(e);
    return squareAt(x, y, p.orientation);
  };
  const capture = (e: PointerEvent) => {
    try {
      root.current!.setPointerCapture(e.pointerId);
    } catch { /* the pointer is already gone */ }
  };

  const onDown = (e: PointerEvent) => {
    if (promo || drag.current || drawing) return;
    const square = under(e);
    if (!square) return;
    if (e.button === 2) {
      if (premove || active) {
        // The first right click takes back what was prepared.
        setPremove(null);
        letGo();
        return;
      }
      capture(e);
      const brush = e.shiftKey ? "red" : e.altKey ? "blue" : "green";
      setDrawing({ pointer: e.pointerId, from: square, to: square, brush });
      return;
    }
    if (e.button !== 0) return;
    setDrawn((old) => (old.length ? [] : old));
    setPremove(null);
    if (active && targets.includes(square)) {
      choose(active.square, square);
      return;
    }
    const piece = pieces.find((x) => x.square === square);
    if (!piece || !canMove(piece.code)) {
      setSelected(null);
      return;
    }
    e.preventDefault();
    // That also keeps the focus where it was, and a list would go on taking the arrow keys.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    capture(e);
    drag.current = { pointer: e.pointerId, id: piece.id, x: e.clientX, y: e.clientY, moving: false, again: active?.id === piece.id };
    setSelected({ square, id: piece.id });
  };

  const onPointerMove = (e: PointerEvent) => {
    if (drawing?.pointer === e.pointerId) {
      if (!(e.buttons & 2)) return setDrawing(null); // its release never got here
      const to = under(e);
      if (to && to !== drawing.to) setDrawing({ ...drawing, to });
      return;
    }
    const d = drag.current;
    if (d && d.pointer !== e.pointerId) return;
    // The right button calls the drag off. Without the left one, its release never got here.
    if (d && (e.button === 2 || !(e.buttons & 1))) return letGo();
    if (active) setOver(under(e));
    if (!d) return;
    if (!d.moving && Math.hypot(e.clientX - d.x, e.clientY - d.y) < SLACK) return;
    d.moving = true;
    setDragging({ id: d.id, ...locate(e) });
  };

  const onUp = (e: PointerEvent) => {
    if (drawing?.pointer === e.pointerId) {
      const { from, to, brush } = drawing;
      const mark: Mark = from === to ? { orig: from, brush } : { orig: from, dest: to, brush };
      setDrawing(null);
      setDrawn((old) => {
        const rest = old.filter((m) => !same(m, mark));
        const repeated = old.find((m) => same(m, mark));
        return repeated && (!mark.dest || repeated.brush === mark.brush) ? rest : [...rest, mark];
      });
      return;
    }
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    setDragging(null);
    setOver(null);
    if (!d.moving) {
      if (d.again) setSelected(null);
      return;
    }
    const to = under(e);
    if (active && to && targets.includes(to)) choose(active.square, to);
    else if (to !== active?.square) setSelected(null);
  };
  const onCancel = (e: PointerEvent) => {
    if (drawing?.pointer === e.pointerId) setDrawing(null);
    if (drag.current?.pointer === e.pointerId) letGo();
  };

  const tint = (square: string, kind: string) => (
    <div key={kind + square} className={"square " + kind} style={place(square, p.orientation)} />
  );
  const preview: Mark[] = drawing && drawing.from !== drawing.to ? [{ orig: drawing.from, dest: drawing.to, brush: drawing.brush }] : [];
  const top = (square: string) => cell(square, p.orientation)[1] === 0;

  return (
    <div
      ref={root}
      className={`board theme-${p.theme || "brown"}`}
      data-dragging={dragging ? "" : undefined}
      role="group"
      aria-label={`Board, ${turn} to move`}
      onPointerDown={onDown}
      onPointerMove={onPointerMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      onPointerLeave={() => setOver(null)}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <svg className="squares" viewBox="0 0 8 8" aria-hidden="true"><path d={DARK} /></svg>
      {p.lastMove && [p.lastMove.slice(0, 2), p.lastMove.slice(2, 4)].map((s) => tint(s, "last"))}
      {checked && tint(checked, "check")}
      {premove && premove.map((s) => tint(s, "premove"))}
      {drawn.filter((m) => !m.dest).map((m) => tint(m.orig, "marked"))}
      {active && tint(active.square, "chosen")}
      {over && targets.includes(over) && tint(over, "over")}
      {(p.showLegal ?? true) && targets.map((s) => tint(s, (board.has(s) ? "take" : "go") + (mine ? "" : " later")))}

      {(p.coordinates ?? true) && (
        <div className="coords" aria-hidden="true">
          {FILES.map((f, i) => {
            const corner = p.orientation === "white" ? ["a" + (i + 1), f + "1"] : ["h" + (i + 1), f + "8"];
            return corner.map((s, isFile) => (
              <span key={s + isFile} className={(isFile ? "file" : "rank") + (isDark(s) ? " on-dark" : "")} style={place(s, p.orientation)}>
                {s[1 - isFile]}
              </span>
            ));
          })}
        </div>
      )}

      {/* Turning the board starts afresh: pieces should not fly across it. */}
      <div className="pieces" key={p.orientation}>
        {pieces.map(({ id, code, square }) => {
          const held = dragging?.id === id;
          if (promo && square === promo.to) return null;
          const shown = promo && square === promo.from ? promo.to : square;
          return (
            <img
              key={id}
              className={"piece" + (canMove(code) ? " movable" : "") + (held ? " held" : "")}
              src={pieceImage(code)}
              alt=""
              draggable={false}
              data-square={square}
              style={held ? { transform: `translate(${dragging.x * 800 - 50}%, ${dragging.y * 800 - 50}%)` } : place(shown, p.orientation)}
            />
          );
        })}
      </div>

      {p.badge && (
        <div className="badge" key={p.badge.square + p.badge.title} style={place(p.badge.square, p.orientation)}>
          <img src={p.badge.image} alt={p.badge.title} draggable={false} {...p.badge.tip} />
        </div>
      )}
      <Arrows marks={[...(p.marks ?? []), ...drawn.filter((m) => m.dest), ...preview]} orientation={p.orientation} />

      {promo && (
        <div className="promo-veil" onPointerDown={(e) => { e.stopPropagation(); setPromo(null); }}>
          <div
            className={"promo" + (top(promo.to) ? "" : " up")}
            style={{ left: cell(promo.to, p.orientation)[0] * 12.5 + "%", [top(promo.to) ? "top" : "bottom"]: 0 }}
          >
            {(["q", "n", "r", "b"] as const).map((kind) => (
              <button
                key={kind}
                aria-label={"Promote to " + { q: "queen", n: "knight", r: "rook", b: "bishop" }[kind]}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setPromo(null);
                  p.onMove?.(promo.from + promo.to + kind);
                }}
              >
                <img src={pieceImage((turn === "white" ? "w" : "b") + kind as PieceCode)} alt="" draggable={false} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
