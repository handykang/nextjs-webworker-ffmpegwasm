export const MAX_FILE_BYTES = 100 * 1024 * 1024;

export type FileLike = { name: string; size: number; type: string };

export type ValidationResult = { ok: true } | { ok: false; message: string };

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[i]}`;
};

export const isWavFile = (file: Pick<FileLike, "name" | "type">): boolean =>
  /wav/i.test(file.type) || /\.wave?$/i.test(file.name);

export const validateWavFile = (file: FileLike): ValidationResult => {
  if (file.size === 0) return { ok: false, message: "The file is empty." };
  if (!isWavFile(file)) return { ok: false, message: "Unsupported file type. Please choose a .wav file." };
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, message: `The file is too large (max ${formatBytes(MAX_FILE_BYTES)}).` };
  }
  return { ok: true };
};

/** Returns e.g. "-62%" (smaller) or "+10%" (bigger) comparing output to input. */
export const formatSizeChange = (before: number, after: number): string => {
  if (before <= 0) return "-";
  const pct = Math.round(((after - before) / before) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
};

export const toMp3Name = (name: string): string => `${name.replace(/\.[^.]*$/, "") || "audio"}.mp3`;
