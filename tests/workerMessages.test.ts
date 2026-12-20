import { describe, expect, it } from "vitest";
import { parseWorkerMessage, toErrorMessage } from "@/src/lib/workerMessages";

describe("parseWorkerMessage", () => {
  it("parses stage, progress, log, result and error messages", () => {
    const blob = new Blob(["x"]);
    expect(parseWorkerMessage({ type: "convertWavToMp3Stage", data: "loading" })).toEqual({
      type: "stage",
      stage: "loading",
    });
    expect(parseWorkerMessage({ type: "convertWavToMp3Progress", data: 42 })).toEqual({
      type: "progress",
      progress: 42,
    });
    expect(parseWorkerMessage({ type: "convertWavToMp3Log", data: "hi" })).toEqual({ type: "log", message: "hi" });
    expect(parseWorkerMessage({ type: "convertWavToMp3Result", data: blob })).toEqual({ type: "result", blob });
    expect(parseWorkerMessage({ type: "convertWavToMp3Error", data: "boom" })).toEqual({
      type: "error",
      message: "boom",
    });
  });

  it("clamps progress to 0..100", () => {
    expect(parseWorkerMessage({ type: "convertWavToMp3Progress", data: 250 })).toMatchObject({ progress: 100 });
    expect(parseWorkerMessage({ type: "convertWavToMp3Progress", data: -5 })).toMatchObject({ progress: 0 });
  });

  it("falls back to a generic error message", () => {
    expect(parseWorkerMessage({ type: "convertWavToMp3Error" })).toEqual({
      type: "error",
      message: "Unknown worker error",
    });
  });

  it.each([
    null,
    undefined,
    "text",
    42,
    {},
    { type: "other", data: 1 },
    { type: "convertWavToMp3Stage", data: "weird" },
    { type: "convertWavToMp3Progress", data: "50" },
    { type: "convertWavToMp3Progress", data: NaN },
    { type: "convertWavToMp3Result", data: "blob:url" },
  ])("ignores malformed message %#", (input) => expect(parseWorkerMessage(input)).toBeNull());
});

describe("toErrorMessage", () => {
  it("handles Error and non-Error values", () => {
    expect(toErrorMessage(new Error("bad"))).toBe("bad");
    expect(toErrorMessage("oops")).toBe("oops");
  });
});
