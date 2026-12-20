import { convertAudioBufferToWav, convertToAudioBuffer, convertWavToMp3ByFFmpeg } from "@/src/AudioUtil";
import Dropzone from "@/src/component/Dropzone";
import Heartbeat from "@/src/component/Heartbeat";
import ProgressBar from "@/src/component/ProgressBar";
import { Action, convertReducer, initialState, isBusy, Mode, State } from "@/src/lib/convertReducer";
import { formatBytes, formatSizeChange, toMp3Name } from "@/src/lib/file";
import { parseWorkerMessage, toErrorMessage } from "@/src/lib/workerMessages";
import styles from "@/styles/Home.module.css";
import Head from "next/head";
import React, { useEffect, useMemo, useReducer, useRef } from "react";

const STATUS_LABEL: Record<State["status"], string> = {
  idle: "Idle",
  loading: "Loading FFmpeg…",
  processing: "Processing",
  done: "Done",
  error: "Error",
};

export default function Home() {
  const [state, dispatch] = useReducer<React.Reducer<State, Action>>(convertReducer, initialState);
  const workerRef = useRef<Worker | null>(null);
  const { status, file, fileError, progress, result, error, logs, mode } = state;
  const busy = isBusy(state);

  useEffect(() => {
    const worker = new Worker(new URL("/src/worker/AudioConverter.worker.ts", import.meta.url));
    worker.addEventListener("message", (evt) => {
      const event = parseWorkerMessage(evt.data);
      if (event) dispatch({ type: "worker", event });
    });
    worker.addEventListener("error", (evt) =>
      dispatch({ type: "fail", message: evt.message || "The worker crashed unexpectedly." })
    );
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const inputUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const outputUrl = useMemo(() => (result ? URL.createObjectURL(result) : null), [result]);
  useEffect(() => () => void (inputUrl && URL.revokeObjectURL(inputUrl)), [inputUrl]);
  useEffect(() => () => void (outputUrl && URL.revokeObjectURL(outputUrl)), [outputUrl]);

  const convert = async (nextMode: Mode) => {
    if (!file || busy) return;
    dispatch({ type: "start", mode: nextMode });
    try {
      const audioBuffer = await convertToAudioBuffer(file);
      const wavFile = await convertAudioBufferToWav(audioBuffer);
      if (nextMode === "worker") {
        if (!workerRef.current) throw new Error("Web Worker is not available.");
        workerRef.current.postMessage({ type: "audioBufferToMp3", wavFile });
      } else {
        const blob = await convertWavToMp3ByFFmpeg(wavFile, (ratio) => {
          if (ratio !== undefined) dispatch({ type: "worker", event: { type: "progress", progress: ratio } });
        }, {
          onStage: (stage) => dispatch({ type: "worker", event: { type: "stage", stage } }),
          onLog: (message) => dispatch({ type: "worker", event: { type: "log", message } }),
        });
        dispatch({ type: "worker", event: { type: "result", blob } });
      }
    } catch (e) {
      dispatch({ type: "fail", message: toErrorMessage(e) });
    }
  };

  const step = (n: number, title: string) => (
    <h2 className={styles.stepTitle}>
      <span className={styles.stepNumber}>{n}</span> {title}
    </h2>
  );

  return (
    <>
      <Head>
        <title>Convert Wav to Mp3</title>
        <meta name="description" content="WAV to MP3 converter running FFmpeg.wasm inside a Web Worker" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className={styles.main}>
        <header className={styles.header}>
          <h1>WAV → MP3 with FFmpeg.wasm</h1>
          <p>
            Conversion runs in a Web Worker, so the page stays responsive.{" "}
            <a href="https://github.com/gyeongseokKang/nextjs-webworker-ffmpegwasm">GitHub repo</a>
          </p>
        </header>

        <section className={styles.card} aria-labelledby="step-input">
          <div id="step-input">{step(1, "Input")}</div>
          <Dropzone disabled={busy} onFile={(f) => dispatch({ type: "selectFile", file: f })} />
          {fileError && (
            <p className={styles.error} role="alert">
              {fileError}
            </p>
          )}
          {file && (
            <div className={styles.fileInfo} data-testid="file-info">
              <div>
                <strong>{file.name}</strong>
                <span>
                  {formatBytes(file.size)} · {file.type || "unknown type"}
                </span>
              </div>
              {!busy && (
                <button className={styles.linkButton} onClick={() => dispatch({ type: "clearFile" })}>
                  Remove
                </button>
              )}
            </div>
          )}
          {inputUrl && <audio src={inputUrl} controls />}
          <div className={styles.actions}>
            <button className={styles.primary} disabled={!file || busy} onClick={() => convert("worker")}>
              Convert with worker
            </button>
            <button disabled={!file || busy} onClick={() => convert("main")}>
              Convert without worker
            </button>
          </div>
          <p className={styles.hint}>
            “Without worker” runs FFmpeg on the main thread: the ticker below will freeze while it converts.
          </p>
        </section>

        <section className={styles.card} aria-labelledby="step-status">
          <div id="step-status">{step(2, "Status")}</div>
          <div className={styles.statusRow}>
            <span className={`${styles.badge} ${styles[`badge_${status}`]}`} data-testid="status-badge">
              {STATUS_LABEL[status]}
            </span>
            {busy && (
              <span className={styles.badge}>{mode === "worker" ? "Web Worker" : "Main thread (UI may freeze)"}</span>
            )}
            {status === "processing" && <span data-testid="percent">{progress}%</span>}
          </div>
          {busy && <ProgressBar progress={progress} indeterminate={status === "loading"} />}
          <Heartbeat />
          {status === "error" && (
            <div className={styles.errorBox} role="alert">
              <p>{error}</p>
              <div className={styles.actions}>
                <button className={styles.primary} onClick={() => convert(mode)}>
                  Retry
                </button>
                <button onClick={() => dispatch({ type: "reset" })}>Reset</button>
              </div>
            </div>
          )}
          {logs.length > 0 && (
            <details>
              <summary>FFmpeg log ({logs.length} lines)</summary>
              <pre className={styles.log}>{logs.join("\n")}</pre>
            </details>
          )}
        </section>

        <section className={styles.card} aria-labelledby="step-result">
          <div id="step-result">{step(3, "Result")}</div>
          {status === "done" && result && file && outputUrl ? (
            <>
              <audio src={outputUrl} controls />
              <dl className={styles.sizes} data-testid="sizes">
                <div>
                  <dt>Original (WAV)</dt>
                  <dd>{formatBytes(file.size)}</dd>
                </div>
                <div>
                  <dt>Converted (MP3)</dt>
                  <dd>
                    {formatBytes(result.size)} ({formatSizeChange(file.size, result.size)})
                  </dd>
                </div>
              </dl>
              <div className={styles.actions}>
                <a className={`${styles.button} ${styles.primary}`} href={outputUrl} download={toMp3Name(file.name)}>
                  Download MP3
                </a>
                <button onClick={() => dispatch({ type: "reset" })}>Convert another file</button>
              </div>
            </>
          ) : (
            <p className={styles.hint}>The converted MP3 will appear here.</p>
          )}
        </section>
      </main>
    </>
  );
}
