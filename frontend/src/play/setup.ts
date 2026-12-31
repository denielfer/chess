// Choices on the new-game screen and the form for custom opponents, without any UI.
import type { Limit, Preset, Strength, TimeControl } from "../api";
import type { Color } from "../shared/chess";
import { mannerOf } from "./opponents";

export const TIMES = [
  { id: "1+0", label: "1+0", initialMs: 60_000, incrementMs: 0 },
  { id: "3+2", label: "3+2", initialMs: 180_000, incrementMs: 2_000 },
  { id: "5+0", label: "5+0", initialMs: 300_000, incrementMs: 0 },
  { id: "10+0", label: "10+0", initialMs: 600_000, incrementMs: 0 },
  { id: "15+10", label: "15+10", initialMs: 900_000, incrementMs: 10_000 },
  { id: "30+0", label: "30+0", initialMs: 1_800_000, incrementMs: 0 },
  { id: "none", label: "No clock", initialMs: 0, incrementMs: 0 },
];

export interface Setup {
  presetId: string;
  color: Color | "random";
  /** An id of TIMES, or "custom". */
  time: string;
  /** As typed. */
  minutes: string;
  increment: string;
  customStart: boolean;
  fen: string;
  /** The friend's name, as typed. */
  friend: string;
  /** Between two people: turn the board to the one who moves. */
  turnBoard: boolean;
}

export const DEFAULT_SETUP: Setup = {
  presetId: "",
  color: "white",
  time: "10+0",
  minutes: "10",
  increment: "5",
  customStart: false,
  fen: "",
  friend: "",
  turnBoard: false,
};

/** Stands in the list of opponents for a second person at this computer, also in the saved games. */
export const FRIEND_ID = "friend";
export const friendOf = (name: string): Preset => ({
  id: FRIEND_ID, name: name.trim() || "Friend", description: "Two people take turns on this computer.", builtIn: true,
  strength: { mode: "full", elo: 0, skill: 0, blunderPct: 0 }, limit: { moveTimeMs: 0, depth: 0, nodes: 0 },
});

/** Reads remembered choices; anything missing or odd falls back to the default. */
export function parseSetup(raw: string | null): Setup {
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "");
    if (parsed && typeof parsed === "object") v = parsed as Record<string, unknown>;
  } catch {
    // Nothing remembered, or not ours.
  }
  const d = DEFAULT_SETUP;
  const text = (x: unknown, fallback: string, max: number) =>
    typeof x === "string" && x.length <= max ? x : fallback;
  return {
    presetId: text(v.presetId, d.presetId, 200),
    color: v.color === "white" || v.color === "black" || v.color === "random" ? v.color : d.color,
    time: v.time === "custom" || TIMES.some((t) => t.id === v.time) ? (v.time as string) : d.time,
    minutes: text(v.minutes, d.minutes, 8),
    increment: text(v.increment, d.increment, 8),
    customStart: v.customStart === true,
    fen: text(v.fen, d.fen, 200),
    friend: text(v.friend, d.friend, NAME_MAX),
    turnBoard: v.turnBoard === true,
  };
}

/** Accepts a decimal comma. NaN when it is not a number. */
export function toNumber(text: string): number {
  const t = text.trim().replace(",", ".");
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : NaN;
}

export type Checked<T> = { ok: true; value: T } | { ok: false; problem: string };
const bad = (problem: string) => ({ ok: false, problem }) as const;

export function timeControlOf(s: Setup): Checked<TimeControl> {
  const fixed = TIMES.find((t) => t.id === s.time);
  if (fixed) return { ok: true, value: { initialMs: fixed.initialMs, incrementMs: fixed.incrementMs } };
  const min = toNumber(s.minutes);
  const inc = toNumber(s.increment);
  if (!(min >= 0.25 && min <= 180)) return bad("From 0.25 to 180 minutes.");
  if (!(inc >= 0 && inc <= 180)) return bad("From 0 to 180 seconds.");
  return { ok: true, value: { initialMs: Math.round(min * 60_000), incrementMs: Math.round(inc * 1000) } };
}

const count = (n: number, unit: string) => `${+n.toFixed(2)} ${unit}${n === 1 ? "" : "s"}`;

/** What a time control means, in words. */
export function timeText({ initialMs, incrementMs }: TimeControl): string {
  if (!initialMs) return "Take as long as you like.";
  const each = initialMs < 60_000 ? count(initialMs / 1000, "second") : count(initialMs / 60_000, "minute");
  return `${each} each${incrementMs ? `, ${count(incrementMs / 1000, "second")} added per move` : ""}.`;
}

/** The same in short: "15+10". */
export const timeLabel = ({ initialMs, incrementMs }: TimeControl): string =>
  initialMs ? `${+(initialMs / 60_000).toFixed(2)}+${+(incrementMs / 1000).toFixed(2)}` : "no clock";

export const ELO = { min: 1320, max: 3190 };
/** The library takes no longer name. */
export const NAME_MAX = 40;

/** The opponent form. Number fields are kept as typed. */
export interface Draft {
  id: string;
  name: string;
  description: string;
  mode: "full" | "elo" | "skill";
  elo: number;
  skill: number;
  blunderPct: number;
  seconds: string;
  depth: string;
  nodes: string;
}

export const NEW_DRAFT: Draft = {
  id: "", name: "", description: "", mode: "elo", elo: 1500, skill: 5, blunderPct: 0,
  seconds: "0", depth: "0", nodes: "0",
};

const within = (n: number, min: number, max: number, fallback: number) => (n >= min && n <= max ? n : fallback);
const COPY = " (copy)";

export function draftOf(p: Preset, copy: boolean): Draft {
  const { mode, elo, skill, blunderPct } = p.strength;
  return {
    id: copy ? "" : p.id,
    name: copy ? `${p.name.slice(0, NAME_MAX - COPY.length)}${COPY}` : p.name,
    description: mannerOf(p),
    mode: mode === "elo" || mode === "skill" ? mode : "full",
    elo: within(elo, ELO.min, ELO.max, NEW_DRAFT.elo),
    skill: within(skill, 0, 20, NEW_DRAFT.skill),
    blunderPct: within(blunderPct, 0, 100, 0),
    seconds: String(p.limit.moveTimeMs / 1000),
    depth: String(p.limit.depth),
    nodes: String(p.limit.nodes),
  };
}

export function presetOf(d: Draft): Checked<Preset> {
  if (!d.name.trim()) return bad("Give the opponent a name.");
  const seconds = d.seconds.trim() ? toNumber(d.seconds) : 0;
  const depth = d.depth.trim() ? toNumber(d.depth) : 0;
  const nodes = d.nodes.trim() ? toNumber(d.nodes) : 0;
  if (Number.isNaN(seconds)) return bad("Time per move must be a number of seconds.");
  if (!Number.isInteger(depth)) return bad("Depth must be a whole number.");
  if (!Number.isInteger(nodes)) return bad("Positions per move must be a whole number.");
  return {
    ok: true,
    value: {
      id: d.id,
      name: d.name.trim(),
      description: d.description.trim(),
      builtIn: false,
      strength: { mode: d.mode, elo: d.elo, skill: d.skill, blunderPct: d.blunderPct },
      limit: { moveTimeMs: Math.round(seconds * 1000), depth, nodes },
    },
  };
}

export function strengthText(s: Strength, l: Limit): string {
  const parts = [s.mode === "elo" ? `Rating ${s.elo}` : s.mode === "skill" ? `Skill ${s.skill} of 20` : "Full strength"];
  if (s.blunderPct) parts.push(`${s.blunderPct}% weak moves`);
  if (l.moveTimeMs) parts.push(`${l.moveTimeMs / 1000} s per move`);
  if (l.depth) parts.push(`depth ${l.depth}`);
  if (l.nodes) parts.push(`${l.nodes.toLocaleString("en")} positions per move`);
  return parts.join(", ");
}
