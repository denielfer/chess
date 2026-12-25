// Plays the app's sounds. Sound is a nicety: nothing here ever throws.
import type { Settings } from "../api";
import checkFile from "./sounds/check.flac";
import drawFile from "./sounds/draw.flac";
import lowFile from "./sounds/low.flac";
import { MADE_SOUNDS, render, type FileSound, type MadeSound, type SoundName } from "./synth";

export type SoundPrefs = Pick<Settings, "sound" | "volume">;

/** The sounds of a move, from its SAN: the piece itself, and the check it gives. */
export function moveSounds(san: string): SoundName[] {
  const piece = san.includes("=") ? "promote" : san.includes("x") ? "capture" : san.startsWith("O") ? "castle" : "move";
  return /[+#]/.test(san) ? [piece, "check"] : [piece];
}

/** Looking through a game: the move itself one step forward, a light tick for any other jump. */
export const stepSounds = (sans: string[], from: number, to: number): SoundName[] =>
  to === from + 1 && sans[from] ? moveSounds(sans[from]) : ["tick"];

/** Loudness is not heard in proportion to the signal, so half the slider should sound like half. */
export const gainOf = (volume: number): number => (Math.min(100, Math.max(0, volume)) / 100) ** 2;

const FILES: Record<FileSound, string> = { check: checkFile, draw: drawFile, low: lowFile };
const isFile = (name: SoundName): name is FileSound => name in FILES;

/** A sound that is ready later than this, in ms, is left out: it would no longer fit what is on the board. */
const TOO_LATE = 300;

let ctx: AudioContext | undefined;
const ready = new Map<SoundName, AudioBuffer>();
const loading = new Map<FileSound, Promise<AudioBuffer>>();

function makeBuffer(c: AudioContext, name: MadeSound): AudioBuffer {
  let b = ready.get(name);
  if (!b) {
    const samples = render(name, c.sampleRate);
    b = c.createBuffer(1, samples.length, c.sampleRate);
    b.copyToChannel(samples, 0);
    ready.set(name, b);
  }
  return b;
}

function loadFile(c: AudioContext, name: FileSound): Promise<AudioBuffer> {
  let p = loading.get(name);
  if (!p) {
    p = fetch(FILES[name]).then((r) => r.arrayBuffer()).then((data) => c.decodeAudioData(data));
    loading.set(name, p);
    // After a failure the next time tries again.
    p.then((b) => ready.set(name, b), () => loading.delete(name));
  }
  return p;
}

function open(): AudioContext {
  const c = new AudioContext();
  // Have the files ready before they are needed.
  (Object.keys(FILES) as FileSound[]).forEach((name) => loadFile(c, name));
  return c;
}

/** Seconds after the first sound, for sounds that follow another. */
const follows = (name: SoundName) => (name === "check" ? 0.07 : 0.2);

/** theirs: the opponent's piece, a little lower than the player's own. */
export function play(names: SoundName | SoundName[], prefs: SoundPrefs, theirs = false): void {
  const gain = gainOf(prefs.volume);
  if (!prefs.sound || !gain) return;
  try {
    const c = (ctx ??= open());
    const sound = (name: SoundName, buffer: AudioBuffer, at: number) => {
      const source = c.createBufferSource();
      source.buffer = buffer;
      const piece = name === "move" || name === "capture" || name === "castle" || name === "tick";
      // No two moves sound exactly alike on a real board either.
      if (piece) source.playbackRate.value = (theirs ? 0.94 : 1) * (0.98 + Math.random() * 0.04);
      const g = c.createGain();
      g.gain.value = gain;
      source.connect(g).connect(c.destination);
      source.start(at);
    };
    const start = () => [names].flat().forEach((name, i) => {
      const at = i ? c.currentTime + follows(name) : 0;
      const buffer = isFile(name) ? ready.get(name) : makeBuffer(c, name);
      if (buffer) return sound(name, buffer, at);
      const asked = performance.now();
      loadFile(c, name as FileSound).then((b) => {
        if (performance.now() - asked < TOO_LATE) sound(name, b, at);
      }).catch(() => {});
    });
    if (c.state === "running") return start();
    // Blocked until the first click: play only if it wakes up while the sound still makes sense.
    const asked = performance.now();
    c.resume().then(() => {
      if (performance.now() - asked < TOO_LATE) start();
      // Have the rest ready before it is needed.
      setTimeout(() => MADE_SOUNDS.forEach((n) => makeBuffer(c, n)), 500);
    }).catch(() => {});
  } catch {
    // No audio device, or audio is not allowed.
  }
}

let stepped = 0;
/** For moving through a game: a key held down does not become a drum roll. */
export function playStep(names: SoundName[], prefs: SoundPrefs): void {
  const now = performance.now();
  if (now - stepped < 90) return;
  stepped = now;
  play(names, prefs);
}
