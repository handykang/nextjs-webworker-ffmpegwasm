export type WorkerStage = "loading" | "processing";

export type WorkerEvent =
  | { type: "stage"; stage: WorkerStage }
  | { type: "progress"; progress: number }
  | { type: "log"; message: string }
  | { type: "result"; blob: Blob }
  | { type: "error"; message: string };

/** Validates a raw `MessageEvent.data` coming from the converter worker. */
export const parseWorkerMessage = (data: unknown): WorkerEvent | null => {
  if (typeof data !== "object" || data === null) return null;
  const { type, data: payload } = data as { type?: unknown; data?: unknown };
  switch (type) {
    case "convertWavToMp3Stage":
      return payload === "loading" || payload === "processing" ? { type: "stage", stage: payload } : null;
    case "convertWavToMp3Progress":
      return typeof payload === "number" && Number.isFinite(payload)
        ? { type: "progress", progress: Math.min(100, Math.max(0, payload)) }
        : null;
    case "convertWavToMp3Log":
      return typeof payload === "string" ? { type: "log", message: payload } : null;
    case "convertWavToMp3Result":
      return payload instanceof Blob ? { type: "result", blob: payload } : null;
    case "convertWavToMp3Error":
      return { type: "error", message: typeof payload === "string" && payload ? payload : "Unknown worker error" };
    default:
      return null;
  }
};

export const toErrorMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));
