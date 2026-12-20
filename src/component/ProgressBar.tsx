import React from "react";
import styles from "@/styles/Home.module.css";

interface Props {
  progress: number;
  indeterminate?: boolean;
}

const ProgressBar: React.FC<Props> = ({ progress, indeterminate }) => {
  const value = Math.min(100, Math.max(0, Math.round(progress)));
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label="Conversion progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : value}
    >
      <div
        className={indeterminate ? `${styles.progressFill} ${styles.indeterminate}` : styles.progressFill}
        style={indeterminate ? undefined : { width: `${value}%` }}
      />
    </div>
  );
};

export default ProgressBar;
