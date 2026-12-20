import { convertWavToMp3ByFFmpeg } from "../AudioUtil";
import { toErrorMessage } from "../lib/workerMessages";

const ctx: Worker = self as unknown as Worker;

async function start(wavFile: string) {
  try {
    const mp3Blob = await convertWavToMp3ByFFmpeg(
      wavFile,
      (ratio) => ctx.postMessage({ type: "convertWavToMp3Progress", data: ratio }),
      {
        onStage: (stage) => ctx.postMessage({ type: "convertWavToMp3Stage", data: stage }),
        onLog: (message) => ctx.postMessage({ type: "convertWavToMp3Log", data: message }),
      }
    );
    ctx.postMessage({ type: "convertWavToMp3Result", data: mp3Blob });
  } catch (e) {
    ctx.postMessage({ type: "convertWavToMp3Error", data: toErrorMessage(e) });
  }
}

ctx.addEventListener("message", (evt) => {
  switch (evt.data.type) {
    case "audioBufferToMp3":
      start(evt.data.wavFile);
      return;
  }
});

export {};
