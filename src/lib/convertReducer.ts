import { FileLike, validateWavFile } from "./file";
import { WorkerEvent } from "./workerMessages";

export type Status = "idle" | "loading" | "processing" | "done" | "error";
export type Mode = "worker" | "main";

export interface State<F extends FileLike = File> {
  status: Status;
  mode: Mode;
  file: F | null;
  fileError: string | null;
  progress: number;
  result: Blob | null;
  error: string | null;
  logs: string[];
}

export type Action<F extends FileLike = File> =
  | { type: "selectFile"; file: F }
  | { type: "clearFile" }
  | { type: "start"; mode: Mode }
  | { type: "worker"; event: WorkerEvent }
  | { type: "fail"; message: string }
  | { type: "reset" };

export const MAX_LOG_LINES = 200;

export const initialState: State<any> = {
  status: "idle",
  mode: "worker",
  file: null,
  fileError: null,
  progress: 0,
  result: null,
  error: null,
  logs: [],
};

export const isBusy = (s: Pick<State, "status">) => s.status === "loading" || s.status === "processing";

export function convertReducer<F extends FileLike = File>(state: State<F>, action: Action<F>): State<F> {
  // While converting only worker events, failures and reset make sense.
  if (isBusy(state) && (action.type === "selectFile" || action.type === "clearFile" || action.type === "start")) {
    return state;
  }
  switch (action.type) {
    case "selectFile": {
      const check = validateWavFile(action.file);
      if (!check.ok) return { ...initialState, mode: state.mode, fileError: check.message };
      return { ...initialState, mode: state.mode, file: action.file };
    }
    case "clearFile":
      return { ...initialState, mode: state.mode };
    case "start":
      if (!state.file) return state;
      return { ...state, mode: action.mode, status: "loading", progress: 0, result: null, error: null, logs: [] };
    case "worker": {
      if (!isBusy(state)) return state; // ignore late messages after reset / failure
      const e = action.event;
      switch (e.type) {
        case "stage":
          return { ...state, status: e.stage };
        case "progress":
          return { ...state, status: "processing", progress: e.progress };
        case "log":
          return { ...state, logs: [...state.logs, e.message].slice(-MAX_LOG_LINES) };
        case "result":
          return { ...state, status: "done", progress: 100, result: e.blob };
        case "error":
          return { ...state, status: "error", error: e.message };
      }
      return state;
    }
    case "fail":
      return isBusy(state) ? { ...state, status: "error", error: action.message } : state;
    case "reset":
      return { ...initialState, mode: state.mode };
  }
}
