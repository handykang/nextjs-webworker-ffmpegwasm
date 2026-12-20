import React, { useRef, useState } from "react";
import styles from "@/styles/Home.module.css";

interface Props {
  disabled?: boolean;
  onFile: (file: File) => void;
}

const Dropzone: React.FC<Props> = ({ disabled, onFile }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = (files: FileList | null | undefined) => {
    const file = files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      className={`${styles.dropzone} ${dragging ? styles.dragging : ""} ${disabled ? styles.disabled : ""}`}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) pick(e.dataTransfer?.files);
      }}
    >
      <strong>Drop a .wav file here</strong>
      <span>or click to browse</span>
      <input
        ref={inputRef}
        type="file"
        accept=".wav,audio/wav,audio/x-wav,audio/wave"
        hidden
        data-testid="file-input"
        disabled={disabled}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = ""; // allow re-selecting the same file
        }}
      />
    </div>
  );
};

export default Dropzone;
