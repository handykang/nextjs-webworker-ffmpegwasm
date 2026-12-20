import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/pages/index";

vi.mock("@/src/AudioUtil", () => ({
  convertToAudioBuffer: vi.fn(async () => ({})),
  convertAudioBufferToWav: vi.fn(async () => "blob:wav"),
  convertWavToMp3ByFFmpeg: vi.fn(),
}));

let worker: FakeWorker;
class FakeWorker {
  listeners: Record<string, ((e: any) => void)[]> = {};
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    worker = this;
  }
  addEventListener(type: string, fn: (e: any) => void) {
    (this.listeners[type] ||= []).push(fn);
  }
  emit(type: string, e: any) {
    this.listeners[type]?.forEach((fn) => fn(e));
  }
  send(data: unknown) {
    this.emit("message", { data });
  }
}

const wavFile = (size = 2048) => new File([new Uint8Array(size)], "song.wav", { type: "audio/wav" });
const select = (file: File) => fireEvent.change(screen.getByTestId("file-input"), { target: { files: [file] } });

beforeEach(() => {
  vi.stubGlobal("Worker", FakeWorker);
  URL.createObjectURL = vi.fn(() => "blob:mock");
  URL.revokeObjectURL = vi.fn();
});

describe("Home page", () => {
  it("shows validation feedback for unsupported and empty files", () => {
    render(<Home />);
    select(new File(["x"], "a.txt", { type: "text/plain" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/unsupported/i);
    select(new File([], "empty.wav", { type: "audio/wav" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/empty/i);
    expect(screen.getByText("Convert with worker")).toBeDisabled();
  });

  it("accepts a file via drag and drop and shows its details", () => {
    render(<Home />);
    fireEvent.drop(screen.getByText(/drop a .wav/i).parentElement!, { dataTransfer: { files: [wavFile(2048)] } });
    expect(screen.getByTestId("file-info")).toHaveTextContent("song.wav");
    expect(screen.getByTestId("file-info")).toHaveTextContent("2.0 KB");
    expect(screen.getByTestId("file-info")).toHaveTextContent("audio/wav");
  });

  it("runs idle -> loading -> processing -> done through the worker, then resets", async () => {
    render(<Home />);
    expect(screen.getByTestId("status-badge")).toHaveTextContent("Idle");
    select(wavFile(2000));
    fireEvent.click(screen.getByText("Convert with worker"));
    expect(screen.getByTestId("status-badge")).toHaveTextContent(/loading/i);
    await waitFor(() => expect(worker.postMessage).toHaveBeenCalledWith({ type: "audioBufferToMp3", wavFile: "blob:wav" }));

    worker.send({ type: "convertWavToMp3Stage", data: "processing" });
    worker.send({ type: "convertWavToMp3Log", data: "frame=1" });
    worker.send({ type: "convertWavToMp3Progress", data: 55 });
    await waitFor(() => expect(screen.getByTestId("percent")).toHaveTextContent("55%"));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "55");
    expect(screen.getByText(/FFmpeg log \(1 lines\)/)).toBeInTheDocument();

    worker.send({ type: "convertWavToMp3Result", data: new Blob([new Uint8Array(500)]) });
    await waitFor(() => expect(screen.getByTestId("status-badge")).toHaveTextContent("Done"));
    expect(screen.getByTestId("sizes")).toHaveTextContent("-75%");
    expect(screen.getByText("Download MP3")).toHaveAttribute("download", "song.mp3");

    fireEvent.click(screen.getByText("Convert another file"));
    expect(screen.getByTestId("status-badge")).toHaveTextContent("Idle");
    expect(screen.queryByTestId("file-info")).toBeNull();
  });

  it("shows worker errors with retry and ignores malformed messages", async () => {
    render(<Home />);
    select(wavFile());
    fireEvent.click(screen.getByText("Convert with worker"));
    await waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(1));
    worker.send({ nonsense: true });
    expect(screen.getByTestId("status-badge")).toHaveTextContent(/loading/i);

    worker.send({ type: "convertWavToMp3Error", data: "ffmpeg exploded" });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("ffmpeg exploded"));
    expect(screen.getByTestId("status-badge")).toHaveTextContent("Error");

    fireEvent.click(screen.getByText("Retry"));
    await waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId("status-badge")).toHaveTextContent(/loading/i);
  });

  it("surfaces worker crashes", async () => {
    render(<Home />);
    select(wavFile());
    fireEvent.click(screen.getByText("Convert with worker"));
    await waitFor(() => expect(worker.postMessage).toHaveBeenCalled());
    worker.emit("error", { message: "script failed to load" });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("script failed to load"));
  });
});
