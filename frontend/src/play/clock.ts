// The chess clock as plain data. Time comes from timestamps passed in, never from counting ticks.
import { other, type Color } from "../shared/chess";

export type Left = Record<Color, number>;

export interface Clock {
  /** Milliseconds left at `since`. */
  left: Left;
  running: Color | null;
  since: number;
  initialMs: number;
  incrementMs: number;
}

/** A move this soon after the opponent's was a premove: the delay is ours, not the player's. */
export const PREMOVE_GRACE_MS = 100;

export function newClock(initialMs: number, incrementMs: number): Clock | null {
  if (initialMs <= 0) return null;
  return { left: { white: initialMs, black: initialMs }, running: null, since: 0, initialMs, incrementMs };
}

export function remaining(c: Clock, color: Color, now: number): number {
  const spent = c.running === color ? Math.max(0, now - c.since) : 0;
  return Math.max(0, c.left[color] - spent);
}

/** The side whose time has run out, if any. */
export function flagged(c: Clock | null, now: number): Color | null {
  return c?.running && remaining(c, c.running, now) <= 0 ? c.running : null;
}

export function stop(c: Clock, now: number): Clock {
  if (!c.running) return c;
  return { ...c, left: { ...c.left, [c.running]: remaining(c, c.running, now) }, running: null };
}

export function run(c: Clock, color: Color | null, now: number): Clock {
  return { ...stop(c, now), running: color, since: now };
}

/**
 * `color` has moved. Moves made while the clock stands still (the first of each side)
 * cost nothing and earn no increment.
 */
export function press(c: Clock, color: Color, now: number, opts: { startNext: boolean; grace: boolean }): Clock {
  let mine = c.left[color];
  if (c.running === color) {
    if (!opts.grace || now - c.since > PREMOVE_GRACE_MS) mine = remaining(c, color, now);
    mine += c.incrementMs;
  }
  return { ...c, left: { ...c.left, [color]: mine }, running: opts.startNext ? other(color) : null, since: now };
}

/** m:ss, h:mm:ss for long games, and tenths under 20 seconds. */
export function clockText(ms: number): string {
  const t = Math.max(0, ms);
  if (t < 20_000) {
    const tenths = Math.floor(t / 100);
    return `0:${String(Math.floor(tenths / 10)).padStart(2, "0")}.${tenths % 10}`;
  }
  const s = Math.floor(t / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Below this the clock counts as low: a sixth of the time, between 5 and 20 seconds. */
export const lowTimeMs = (initialMs: number): number => Math.min(20_000, Math.max(5_000, initialMs / 6));
