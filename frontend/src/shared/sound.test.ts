import { afterEach, describe, expect, it, vi } from "vitest";
import { gainOf, moveSounds, stepSounds } from "./sound";
import { knock } from "./knock";
import { MADE_SOUNDS, render } from "./synth";

describe("moveSounds", () => {
  it.each([
    ["Nf3", ["move"]], ["exd5", ["capture"]], ["O-O", ["castle"]], ["O-O-O+", ["castle", "check"]],
    ["Bxf7+", ["capture", "check"]], ["e8=Q", ["promote"]], ["dxe8=N+", ["promote", "check"]], ["Rd8#", ["move", "check"]],
  ])("%s", (san, names) => expect(moveSounds(san)).toEqual(names));
});

it("steps forward with the move's sound and any other way with a tick", () => {
  const sans = ["e4", "d5", "exd5"];
  expect(stepSounds(sans, 2, 3)).toEqual(["capture"]);
  expect(stepSounds(sans, 3, 2)).toEqual(["tick"]);
  expect(stepSounds(sans, 0, 3)).toEqual(["tick"]);
  expect(stepSounds(sans, 3, 4)).toEqual(["tick"]);
});

it("keeps the volume in range", () => {
  expect([-5, 0, 50, 100, 400].map(gainOf)).toEqual([0, 0, 0.25, 1, 1]);
});

describe("render", () => {
  it.each(MADE_SOUNDS)("%s is clean: audible, never clipped, silent at both ends", (name) => {
    const x = render(name, 44100);
    const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThan(0.95);
    expect(x.every(Number.isFinite)).toBe(true);
    expect(Math.abs(x[0])).toBeLessThan(0.02);
    expect(Math.abs(x[x.length - 1])).toBe(0);
    // Nothing is cut off: the last tenth is already nearly silent.
    expect(x.slice(-x.length / 10).reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThan(peak * 0.05);
  });
  it("reads the whole recording", () => {
    const x = knock();
    expect(x).toHaveLength(580);
    expect(x.every((v) => Math.abs(v) < 1)).toBe(true);
  });
  it("makes a move weaker and shorter than a capture", () => {
    const energy = (x: Float32Array) => x.reduce((sum, v) => sum + v * v, 0);
    const move = render("move", 44100), capture = render("capture", 44100);
    expect(energy(move)).toBeLessThan(energy(capture) / 3);
    // What is left 25 ms after the start.
    const rest = (x: Float32Array) => energy(x.slice(0.025 * 44100)) / energy(x);
    expect(rest(move)).toBeLessThan(rest(capture) / 2);
  });
});

describe("play", () => {
  afterEach(() => vi.unstubAllGlobals());
  const prefs = { sound: true, volume: 50 };
  const settled = () => new Promise((done) => setTimeout(done));

  async function setup(files: () => Promise<unknown> = async () => ({ arrayBuffer: async () => "file" })) {
    const started: { at: number; gain: number; rate: number; buffer: unknown }[] = [];
    class Fake {
      state = "running"; currentTime = 10; sampleRate = 8000; destination = {};
      createBuffer = () => ({ copyToChannel() {} });
      decodeAudioData = async (data: unknown) => data;
      createGain = () => ({ gain: { value: 1 }, connect: (x: unknown) => x });
      createBufferSource() {
        let gain: { gain: { value: number } };
        const s = {
          buffer: null, playbackRate: { value: 1 },
          connect: (g: typeof gain) => (gain = g),
          start: (at: number) => started.push({ at, gain: gain.gain.value, rate: s.playbackRate.value, buffer: s.buffer }),
        };
        return s;
      }
    }
    vi.stubGlobal("AudioContext", Fake);
    const fetch = vi.fn(files);
    vi.stubGlobal("fetch", fetch);
    vi.resetModules();
    return { started, fetch, ...(await import("./sound")) };
  }

  it("plays the piece at once and the check just after, at the chosen volume", async () => {
    const { started, play } = await setup();
    play(["capture", "check"], prefs);
    expect(started).toHaveLength(1);
    await settled();
    expect(started.map((s) => s.gain)).toEqual([0.25, 0.25]);
    expect(started[0].at).toBe(0);
    expect(started[1].at).toBeGreaterThan(10);
    expect(started[1].rate).toBe(1); // notes stay in tune
  });
  it("loads each file once and then plays it at once", async () => {
    const { started, fetch, play } = await setup();
    play("low", prefs);
    await settled();
    play("low", prefs);
    expect(started.map((s) => s.buffer)).toEqual(["file", "file"]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("leaves out a file that arrives too late", async () => {
    let arrive = (_: unknown) => {};
    const { started, play } = await setup(() => new Promise((done) => (arrive = done)));
    const clock = vi.spyOn(performance, "now").mockReturnValue(0);
    play("low", prefs);
    clock.mockReturnValue(1000);
    arrive({ arrayBuffer: async () => "file" });
    await settled();
    clock.mockRestore();
    expect(started).toEqual([]);
  });
  it("plays the move even if a file is missing, and tries the file again", async () => {
    const { started, fetch, play } = await setup(async () => { throw new Error("gone"); });
    play(["move", "check"], prefs);
    await settled();
    expect(started).toHaveLength(1);
    play("check", prefs);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  it("makes the opponent's pieces lower", async () => {
    const { started, play } = await setup();
    play("move", prefs, true);
    play("move", prefs);
    expect(started[0].rate).toBeLessThan(0.97);
    expect(started[1].rate).toBeGreaterThan(0.97);
  });
  it("is silent when off or at volume 0", async () => {
    const { started, play } = await setup();
    play("move", { ...prefs, sound: false });
    play("move", { ...prefs, volume: 0 });
    expect(started).toEqual([]);
  });
  it("does not throw without audio", async () => {
    const { play } = await setup();
    vi.stubGlobal("AudioContext", class { constructor() { throw new Error("no device"); } });
    expect(() => play("move", prefs)).not.toThrow();
  });
  it("thins out steps made by a key held down", async () => {
    const { started, playStep } = await setup();
    for (let i = 0; i < 5; i++) playStep(["move"], prefs);
    expect(started).toHaveLength(1);
  });
});
