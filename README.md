# FFmpeg WASM with Next.js, TypeScript, and Web Workers

This project is a sample implementation of using FFmpeg with WebAssembly in a Next.js project with TypeScript and Web Workers.

## Demo

[Go Demo](https://nextjs-webworker-ffmpegwasm.vercel.app/)

| Desktop | Mobile (after conversion) |
| --- | --- |
| <img src="docs/ui-initial.png" width="480" alt="Initial screen"> | <img src="docs/ui-done-mobile.png" width="220" alt="Conversion done on mobile"> |

## Features

Converts WAV to MP3 with FFmpeg.wasm, either inside a Web Worker or on the main thread, in three steps:

1. **Input** – drag & drop or click to select a `.wav` file. Name, size and type are shown; empty, non-WAV and files over 100 MB are rejected with a message.
2. **Status** – `idle → loading FFmpeg → processing → done / error`, with a progress bar and percentage, a collapsible FFmpeg log, and Retry / Reset on errors.
3. **Result** – MP3 preview, before/after size comparison, one-click download and "Convert another file".

A main-thread ticker keeps moving while the Web Worker converts and freezes (reporting the stall) when you use **Convert without worker**, so you can see why workers matter.

## Getting Started

```
npm install
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Run Vitest + Testing Library tests |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `next lint` |

## Project structure

- `pages/index.tsx` – demo page
- `src/worker/AudioConverter.worker.ts` – FFmpeg worker (posts stage / progress / log / result / error messages)
- `src/AudioUtil.ts` – audio decoding and FFmpeg conversion
- `src/lib/` – pure, tested logic: `file.ts` (format/validate), `workerMessages.ts` (message parsing), `convertReducer.ts` (state transitions)
- `src/component/` – `Dropzone`, `ProgressBar`, `Heartbeat`
- `tests/` – Vitest tests

## Contributing

If you want to contribute to this project, do everything you want!!

## License

This project is licensed under the Beer License.
