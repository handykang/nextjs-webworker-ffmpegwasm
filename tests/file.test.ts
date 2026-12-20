import { describe, expect, it } from "vitest";
import { formatBytes, formatSizeChange, MAX_FILE_BYTES, toMp3Name, validateWavFile } from "@/src/lib/file";

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1.0 KB"],
    [1536, "1.5 KB"],
    [5 * 1024 * 1024, "5.0 MB"],
    [150 * 1024 * 1024, "150 MB"],
    [3 * 1024 ** 3, "3.0 GB"],
    [-1, "-"],
    [NaN, "-"],
  ])("%s -> %s", (input, expected) => expect(formatBytes(input)).toBe(expected));
});

describe("validateWavFile", () => {
  it("accepts wav by mime type or extension", () => {
    expect(validateWavFile({ name: "a.wav", size: 10, type: "audio/wav" })).toEqual({ ok: true });
    expect(validateWavFile({ name: "a.WAV", size: 10, type: "" })).toEqual({ ok: true });
    expect(validateWavFile({ name: "a", size: 10, type: "audio/x-wav" })).toEqual({ ok: true });
  });
  it("rejects empty files first", () => {
    const r = validateWavFile({ name: "a.mp3", size: 0, type: "audio/mpeg" });
    expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/empty/i) });
  });
  it("rejects non-wav files", () => {
    const r = validateWavFile({ name: "a.mp3", size: 10, type: "audio/mpeg" });
    expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/unsupported/i) });
  });
  it("rejects files above the limit", () => {
    const r = validateWavFile({ name: "a.wav", size: MAX_FILE_BYTES + 1, type: "audio/wav" });
    expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/too large/i) });
  });
});

describe("misc helpers", () => {
  it("formatSizeChange", () => {
    expect(formatSizeChange(1000, 250)).toBe("-75%");
    expect(formatSizeChange(1000, 1100)).toBe("+10%");
    expect(formatSizeChange(0, 10)).toBe("-");
  });
  it("toMp3Name", () => {
    expect(toMp3Name("song.wav")).toBe("song.mp3");
    expect(toMp3Name("my.song.final.WAV")).toBe("my.song.final.mp3");
    expect(toMp3Name("noext")).toBe("noext.mp3");
  });
});
