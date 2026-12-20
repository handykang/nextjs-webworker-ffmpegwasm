import { describe, expect, it } from "vitest";
import { Action, convertReducer, initialState, MAX_LOG_LINES, State } from "@/src/lib/convertReducer";

type F = { name: string; size: number; type: string };
const wav: F = { name: "a.wav", size: 1000, type: "audio/wav" };
const run = (actions: Action<F>[], from: State<F> = initialState) => actions.reduce(convertReducer, from);
const worker = (event: any): Action<F> => ({ type: "worker", event });

describe("convertReducer", () => {
  it("selects a valid file", () => {
    const s = run([{ type: "selectFile", file: wav }]);
    expect(s).toMatchObject({ status: "idle", file: wav, fileError: null });
  });

  it("reports validation errors and drops the previous file", () => {
    const s = run([
      { type: "selectFile", file: wav },
      { type: "selectFile", file: { name: "a.txt", size: 5, type: "text/plain" } },
    ]);
    expect(s.file).toBeNull();
    expect(s.fileError).toMatch(/unsupported/i);
    expect(run([{ type: "selectFile", file: { ...wav, size: 0 } }]).fileError).toMatch(/empty/i);
  });

  it("goes idle -> loading -> processing -> done", () => {
    const blob = new Blob(["mp3"]);
    let s = run([{ type: "selectFile", file: wav }, { type: "start", mode: "worker" }]);
    expect(s.status).toBe("loading");
    s = run([worker({ type: "stage", stage: "processing" })], s);
    expect(s.status).toBe("processing");
    s = run([worker({ type: "progress", progress: 40 })], s);
    expect(s).toMatchObject({ status: "processing", progress: 40 });
    s = run([worker({ type: "result", blob })], s);
    expect(s).toMatchObject({ status: "done", progress: 100, result: blob });
  });

  it("does not start without a file", () => {
    expect(run([{ type: "start", mode: "worker" }]).status).toBe("idle");
  });

  it("moves to error on worker error and failure, and can retry with the same file", () => {
    let s = run([
      { type: "selectFile", file: wav },
      { type: "start", mode: "worker" },
      worker({ type: "error", message: "boom" }),
    ]);
    expect(s).toMatchObject({ status: "error", error: "boom", file: wav });
    s = run([{ type: "start", mode: "main" }], s);
    expect(s).toMatchObject({ status: "loading", mode: "main", error: null, progress: 0 });
    s = run([{ type: "fail", message: "decode failed" }], s);
    expect(s).toMatchObject({ status: "error", error: "decode failed" });
  });

  it("reset returns to idle without a file", () => {
    const s = run([{ type: "selectFile", file: wav }, { type: "start", mode: "worker" }, { type: "reset" }]);
    expect(s).toMatchObject({ status: "idle", file: null, result: null, progress: 0 });
  });

  it("ignores file changes and a second start while busy", () => {
    const busy = run([{ type: "selectFile", file: wav }, { type: "start", mode: "worker" }]);
    expect(convertReducer(busy, { type: "selectFile", file: { ...wav, name: "b.wav" } })).toBe(busy);
    expect(convertReducer(busy, { type: "clearFile" })).toBe(busy);
    expect(convertReducer(busy, { type: "start", mode: "main" })).toBe(busy);
  });

  it("ignores late worker messages once idle or failed", () => {
    const idle = run([{ type: "selectFile", file: wav }]);
    expect(convertReducer(idle, worker({ type: "progress", progress: 50 }))).toBe(idle);
    const failed = run([{ type: "start", mode: "worker" }, { type: "fail", message: "x" }], idle);
    expect(convertReducer(failed, worker({ type: "result", blob: new Blob() }))).toBe(failed);
  });

  it("keeps only the latest log lines", () => {
    let s = run([{ type: "selectFile", file: wav }, { type: "start", mode: "worker" }]);
    for (let i = 0; i < MAX_LOG_LINES + 10; i++) s = run([worker({ type: "log", message: `l${i}` })], s);
    expect(s.logs).toHaveLength(MAX_LOG_LINES);
    expect(s.logs[s.logs.length - 1]).toBe(`l${MAX_LOG_LINES + 9}`);
  });
});
