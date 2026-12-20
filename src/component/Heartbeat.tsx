import React, { useEffect, useState } from "react";
import styles from "@/styles/Home.module.css";

export const STALL_THRESHOLD_MS = 250;

/**
 * A JS-driven ticker on the main thread. If the main thread is blocked
 * (e.g. FFmpeg running without a worker) the ticker freezes and reports a stall.
 */
const Heartbeat: React.FC = () => {
  const [tick, setTick] = useState(0);
  const [lastStall, setLastStall] = useState(0);

  useEffect(() => {
    let id: number;
    let last = performance.now();
    const loop = (now: number) => {
      const gap = now - last;
      last = now;
      if (gap > STALL_THRESHOLD_MS) setLastStall(Math.round(gap));
      setTick((t) => t + 1);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const position = (tick % 120) / 120;
  return (
    <div className={styles.heartbeat} data-testid="heartbeat">
      <div className={styles.heartbeatTrack} aria-hidden="true">
        <span className={styles.heartbeatDot} style={{ left: `${position * 100}%` }} />
      </div>
      <p className={styles.hint}>
        Main-thread ticker. It keeps moving while the Web Worker converts, and freezes when FFmpeg runs on the main
        thread.
        {lastStall > 0 && <strong> Longest recent stall: {lastStall} ms.</strong>}
      </p>
    </div>
  );
};

export default Heartbeat;
