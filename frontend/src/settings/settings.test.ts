import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maxThreads, memoryLabel, memoryOptions } from "./options";
import { createSaver } from "./saver";
import { createStore, type Save } from "./store";
import type { Settings } from "../api";

/** A backend whose answers are released by hand. */
function setup() {
  const calls: { value: string; ok: (v: string) => void; fail: (e: Error) => void }[] = [];
  const on = { onSaving: vi.fn(), onSaved: vi.fn(), onError: vi.fn() };
  const saver = createSaver<string>((value) => new Promise((ok, fail) => calls.push({ value, ok, fail })), on);
  return { calls, on, saver };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

describe("saver", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("waits for a pause in typing and saves only the last value", async () => {
    const { calls, saver } = setup();
    saver.put("A", 500);
    await vi.advanceTimersByTimeAsync(300);
    saver.put("An", 500);
    await vi.advanceTimersByTimeAsync(300);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(calls.map((c) => c.value)).toEqual(["An"]);
  });

  it("never runs two saves at once, and ends with the newest value", async () => {
    const { calls, on, saver } = setup();
    saver.put("1");
    saver.put("2");
    saver.put("3");
    expect(calls.map((c) => c.value)).toEqual(["1"]);
    calls[0].ok("1");
    await settle();
    expect(on.onSaved).toHaveBeenLastCalledWith("1", false);
    expect(calls.map((c) => c.value)).toEqual(["1", "3"]);
    calls[1].ok("3 cleaned");
    await settle();
    expect(on.onSaved).toHaveBeenLastCalledWith("3 cleaned", true);
    expect(saver.pending()).toBe(false);
  });

  it("flush saves at once and only once", async () => {
    const { calls, saver } = setup();
    saver.put("A", 500);
    void saver.flush();
    calls[0].ok("A");
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(1);
  });

  it("reports a failure and can save again", async () => {
    const { calls, on, saver } = setup();
    saver.put("A");
    calls[0].fail(new Error("disk full"));
    await settle();
    expect(on.onError).toHaveBeenCalledOnce();
    saver.put("A");
    calls[1].ok("A");
    await settle();
    expect(on.onSaved).toHaveBeenCalledWith("A", true);
  });
});

describe("engine options", () => {
  it("lists memory sizes and keeps an unusual saved one", () => {
    expect(memoryOptions(512).map(memoryLabel)).toEqual(["256 MB", "512 MB", "1 GB", "2 GB", "4 GB", "8 GB"]);
    expect(memoryOptions(128)[0]).toBe(128);
    expect(memoryOptions(0)).toHaveLength(6);
  });
  it("never offers fewer threads than are saved", () => {
    expect(maxThreads(16, 4)).toBe(16);
    expect(maxThreads(4, 8)).toBe(8);
    expect(maxThreads(undefined, 0)).toBe(1);
  });
});

describe("settings store", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const first = { playerName: "You", threads: 4, showEvalBar: false } as Settings;
  function open() {
    const calls: { value: Settings; ok: (v: Settings) => void; fail: (e: Error) => void }[] = [];
    const used: Settings[] = [];
    const saves: Save[] = [];
    const store = createStore(first, (value) => new Promise((ok, fail) => calls.push({ value, ok, fail })), {
      onUse: (s) => used.push(s), onSave: (s) => saves.push(s),
    });
    return { calls, used, saves, store };
  }

  it("does not save an old copy over a change made on another page", async () => {
    const { calls, used, store } = open();
    store.change({ threads: 8 }, 500);
    store.change({ showEvalBar: true });
    await vi.advanceTimersByTimeAsync(600);
    expect(calls.map((c) => c.value)).toEqual([{ ...first, threads: 8, showEvalBar: true }]);
    calls[0].ok(calls[0].value);
    await settle();
    expect(calls).toHaveLength(1);
    expect(used[used.length - 1]).toMatchObject({ threads: 8, showEvalBar: true });
  });

  it("saves everything that failed together with the next change", async () => {
    const { calls, saves, store } = open();
    store.change({ threads: 8 });
    calls[0].fail(new Error("disk full"));
    await settle();
    expect(saves[saves.length - 1]).toMatchObject({ state: "failed" });
    store.change({ showEvalBar: true });
    calls[1].fail(new Error("disk full"));
    await settle();
    store.again();
    expect(calls[2].value).toEqual({ ...first, threads: 8, showEvalBar: true });
  });

  it("ends as the last of two quick clicks says, without going back in between", async () => {
    const { calls, used, store } = open();
    store.change({ showEvalBar: true });
    store.change({ showEvalBar: false });
    calls[0].ok(calls[0].value);
    await settle();
    calls[1].ok(calls[1].value);
    await settle();
    expect(used.map((s) => s.showEvalBar)).toEqual([true, false, false]);
  });

  it("gives typed text to the pages once it is saved", async () => {
    const { calls, used, store } = open();
    store.change({ playerName: "Ann " }, 500);
    expect(used).toEqual([]);
    expect(store.newest().playerName).toBe("Ann ");
    await vi.advanceTimersByTimeAsync(500);
    calls[0].ok({ ...calls[0].value, playerName: "Ann" });
    await settle();
    expect(used[used.length - 1]?.playerName).toBe("Ann");
  });
});
