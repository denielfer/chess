// Makes the app's sounds as plain samples: the pieces from one recording, the tunes from notes.
// The check, the low time and the draw are ready-made files, see sound.ts.
import { knock, KNOCK_RATE } from "./knock";

export type SoundName =
  | "move" | "capture" | "castle" | "promote"
  | "tick" // a premove is set, or a step back
  | "check" // on top of the move's own sound
  | "start" | "win" | "loss" | "draw"
  | "low" // little time left
  | "wrong" | "solved";
export type FileSound = "check" | "low" | "draw";
export type MadeSound = Exclude<SoundName, FileSound>;

/** hz, strength, seconds until it has fallen to about a third */
type Mode = [hz: number, level: number, decay: number];

/** How loud the tunes are beside the pieces. */
const TUNES = 0.62;

/** A felt mallet on a low bar: the note, its octave, and a breath of the one above. */
const BAR: Mode[] = [[1, 1, 0.24], [2, 0.3, 0.12], [4, 0.07, 0.04]];

/** Almost only the note itself. */
const PLAIN: Mode[] = [[1, 1, 0.3], [2, 0.12, 0.16], [3, 0.03, 0.08]];

const NOTE = { C3: 130.81, D3: 146.83, G3: 196, Ab3: 207.65, C4: 261.63, D4: 293.66, E4: 329.63, G4: 392, A4: 440, C5: 523.25, E5: 659.26 };

interface Take { rate: number; out: Float32Array }

let recording: Float32Array | undefined;
/** Samples on each side that shape the curve between two recorded ones. */
const REACH = 12;

interface Touch {
  /** Under 1 is lower and longer, as for a heavier piece. */
  pitch?: number;
  /** Above this many Hz it fades away, as if it landed on felt. */
  soft?: number;
  /** Seconds until it has fallen to about a third once the hit itself is over. */
  short?: number;
  /** Rounds off the peaks, so it is fuller without being any higher. */
  drive?: number;
}

/** The recorded piece. */
function piece({ rate, out }: Take, at: number, level: number, touch: Touch = {}): void {
  const { pitch = 1, soft = Infinity, short = Infinity, drive } = touch;
  const x = (recording ??= knock());
  const step = (KNOCK_RATE * pitch) / rate;
  const from = Math.round(at * rate);
  const pass = 1 - Math.exp((-2 * Math.PI * soft) / rate);
  let a = 0;
  let b = 0;
  for (let i = 0; i * step < x.length && from + i < out.length; i++) {
    const p = i * step;
    let y = 0;
    for (let k = Math.max(0, Math.ceil(p - REACH)); k <= Math.min(x.length - 1, p + REACH); k++) {
      const d = p - k;
      const near = Math.cos((Math.PI * d) / (2 * REACH)) ** 2;
      y += x[k] * near * (Math.abs(d) < 1e-9 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d));
    }
    // The recording stops a little before it is silent.
    a += pass * (y * Math.min(1, (x.length - p) / 120) - a);
    b += pass * (a - b);
    const v = b * Math.exp(-Math.max(0, i / rate - 0.008) / short);
    out[from + i] += level * (drive ? Math.tanh(v * drive) / Math.tanh(drive) : v);
  }
}

/** A plain move happens all the time, so it is a brief touch that is easy to forget. */
const place = (t: Take, at: number, pitch = 1) => piece(t, at, 0.5, { pitch, soft: 900, short: 0.012 });
/** Taking a piece stands out without startling: the full hit, with a heavier one under it. */
function take(t: Take, at: number): void {
  piece(t, at, 0.37, { drive: 1.3 });
  piece(t, at, 0.24, { pitch: 0.72 });
}

function note(t: Take, at: number, hz: number, level: number, length = 1): void {
  // Low bars ring longer than high ones.
  const ringing = length * Math.sqrt(330 / hz);
  for (const [ratio, strength, decay] of BAR) {
    if (hz * ratio < t.rate * 0.45) ring(t, Math.round(at * t.rate), hz * ratio, strength * level * TUNES, decay * ringing);
  }
}

/** A note that swells in instead of being struck. */
function hum(t: Take, at: number, hz: number, level: number, length = 1): void {
  const ringing = length * Math.sqrt(330 / hz);
  for (const [ratio, strength, decay] of PLAIN) ring(t, Math.round(at * t.rate), hz * ratio, strength * level, decay * ringing, 0.014);
}

function ring({ rate, out }: Take, from: number, hz: number, level: number, decay: number, rise = 0.003): void {
  const end = Math.min(out.length, from + Math.ceil(decay * 8 * rate));
  const step = (2 * Math.PI * hz) / rate;
  for (let i = from; i < end; i++) out[i] += Math.sin((i - from) * step) * level * envelope((i - from) / rate, decay, rise);
}

/** Up at once, but not so fast that it clicks, and then down. */
const envelope = (s: number, decay: number, rise = 0.0008) => Math.min(1, s / rise) * Math.exp(-s / decay);

interface Recipe { seconds: number; make: (t: Take) => void }

const RECIPES: Record<MadeSound, Recipe> = {
  move: { seconds: 0.1, make: (t) => place(t, 0) },
  capture: { seconds: 0.13, make: (t) => take(t, 0) },
  castle: {
    seconds: 0.25,
    make: (t) => {
      place(t, 0);
      place(t, 0.13, 0.93);
    },
  },
  promote: {
    seconds: 1.8,
    make: (t) => {
      take(t, 0);
      hum(t, 0.09, NOTE.C4, 0.075);
      hum(t, 0.19, NOTE.G4, 0.093, 1.3);
    },
  },
  tick: { seconds: 0.1, make: (t) => piece(t, 0, 0.18, { pitch: 1.12 }) },
  start: {
    seconds: 1.2,
    make: (t) => {
      note(t, 0, NOTE.G3, 0.32);
      note(t, 0.13, NOTE.C4, 0.36);
    },
  },
  win: {
    seconds: 2.2,
    make: (t) => {
      [NOTE.C4, NOTE.E4, NOTE.G4].forEach((hz, i) => note(t, i * 0.12, hz, 0.28));
      [NOTE.C3, NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5].forEach((hz) => note(t, 0.38, hz, 0.15, 1.8));
    },
  },
  loss: {
    seconds: 2.4,
    make: (t) => {
      note(t, 0, NOTE.C4, 0.44);
      note(t, 0.19, NOTE.Ab3, 0.5);
      [NOTE.C3, NOTE.G3].forEach((hz) => note(t, 0.4, hz, 0.4, 1.5));
    },
  },
  wrong: {
    seconds: 0.9,
    make: (t) => {
      note(t, 0, NOTE.Ab3, 0.6, 0.4);
      note(t, 0.12, NOTE.D3, 0.85, 0.5);
    },
  },
  solved: {
    seconds: 1.4,
    make: (t) => {
      note(t, 0, NOTE.G4, 0.24, 0.8);
      note(t, 0.09, NOTE.C5, 0.24);
      note(t, 0.18, NOTE.E5, 0.2, 1.5);
    },
  },
};
export const MADE_SOUNDS = Object.keys(RECIPES) as MadeSound[];

/** The same input always gives the same samples, between -1 and 1. */
export function render(name: MadeSound, rate: number): Float32Array<ArrayBuffer> {
  const { seconds, make } = RECIPES[name];
  const out = new Float32Array(Math.ceil(seconds * rate));
  make({ rate, out });
  // Tunes ring on past their end: let them go quietly.
  const tail = Math.min(out.length, Math.round(rate * 0.02));
  for (let i = 1; i <= tail; i++) out[out.length - i] *= (i - 1) / tail;
  return out;
}
