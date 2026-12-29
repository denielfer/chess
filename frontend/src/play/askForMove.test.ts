import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MoveReply, MoveRequest } from "../api";

const { calls, engine } = vi.hoisted(() => {
  const calls: { fen: string; answer: (r: object) => void; fail: (e: Error) => void }[] = [];
  return {
    calls,
    engine: {
      BestMove: vi.fn((r: { startFen: string }) => new Promise((answer, fail) => { calls.push({ fen: r.startFen, answer, fail }); })),
      CancelMove: vi.fn(() => Promise.resolve()),
    },
  };
});
vi.mock("../api", () => ({ engine }));
import { askForMove } from "./askForMove";

const move = (uci: string) => ({ move: uci, cancelled: false }) as MoveReply;
const settle = () => new Promise((r) => setTimeout(r));
const ask = (name: string) => {
  const onReply = vi.fn();
  const onError = vi.fn();
  return { onReply, onError, stop: askForMove(() => ({ startFen: name }) as MoveRequest, onReply, onError) };
};
const asked = () => calls.map((c) => c.fen);

beforeEach(() => {
  calls.length = 0;
  vi.clearAllMocks();
});

describe("asking for a move from two games", () => {
  it("lets the second wait for the first", async () => {
    const [a, b] = [ask("a"), ask("b")];
    await settle();
    expect(asked()).toEqual(["a"]);
    calls[0].answer(move("e2e4"));
    await settle();
    expect(asked()).toEqual(["a", "b"]);
    calls[1].answer(move("d2d4"));
    await settle();
    expect([a.onReply.mock.calls[0][0].move, b.onReply.mock.calls[0][0].move]).toEqual(["e2e4", "d2d4"]);
    expect(engine.CancelMove).not.toHaveBeenCalled();
  });

  it("goes on after one that gave up while it waited, without asking for it", async () => {
    const [a, b, c] = [ask("a"), ask("b"), ask("c")];
    await settle();
    b.stop();
    await settle();
    expect(asked()).toEqual(["a"]); // c still waits for a
    calls[0].answer(move("e2e4"));
    await settle();
    expect(asked()).toEqual(["a", "c"]);
    calls[1].answer(move("d2d4"));
    await settle();
    expect(b.onReply).not.toHaveBeenCalled();
    expect(engine.CancelMove).not.toHaveBeenCalled();
    a.stop();
    c.stop();
  });

  it("cancels the running request before the next one starts", async () => {
    let cancelled = () => {};
    engine.CancelMove.mockImplementationOnce(() => new Promise<void>((r) => { cancelled = r; }));
    const [a, b] = [ask("a"), ask("b")];
    await settle();
    a.stop();
    calls[0].answer({ cancelled: true });
    await settle();
    expect(asked()).toEqual(["a"]);
    cancelled();
    await settle();
    expect(asked()).toEqual(["a", "b"]);
    calls[1].answer(move("d2d4"));
    await settle();
    expect([a.onReply, a.onError, b.onReply].map((f) => f.mock.calls.length)).toEqual([0, 0, 1]);
  });

  it("frees the engine after an error, and asks three times when others interrupt", async () => {
    const [a, b] = [ask("a"), ask("b")];
    await settle();
    calls[0].fail(new Error("no engine"));
    await settle();
    expect(a.onError).toHaveBeenCalledTimes(1);
    for (let i = 1; i <= 3; i++) {
      calls[i].answer({ cancelled: true });
      await settle();
    }
    expect(asked()).toEqual(["a", "b", "b", "b"]);
    expect(b.onError).toHaveBeenCalledTimes(1);
  });
});
