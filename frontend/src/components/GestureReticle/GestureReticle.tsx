import type { CSSProperties } from 'react';
import styles from './GestureReticle.module.css';

export interface GestureReticleProps {
  /** Normalized horizontal coordinate (0..1) or pixel coordinate if pixelUnits=true */
  x: number;
  /** Normalized vertical coordinate (0..1) or pixel coordinate if pixelUnits=true */
  y: number;
  visible: boolean;
  pinch?: boolean;
  pointerMode?: boolean;
  dwellProgress?: number;
  /** Increment to trigger a 700ms cooldown arc animation */
  cooldownKey?: number;
  cooldownMs?: number;
  pixelUnits?: boolean;
}

export function GestureReticle({
  x,
  y,
  visible,
  pinch = false,
  pointerMode = false,
  dwellProgress = 0,
  cooldownKey = 0,
  cooldownMs = 700,
  pixelUnits = false,
}: GestureReticleProps) {
  const clampedX = pixelUnits ? x : Math.max(0, Math.min(1, x));
  const clampedY = pixelUnits ? y : Math.max(0, Math.min(1, y));

  const style = {
    left: pixelUnits ? `${clampedX}px` : `${clampedX * 100}%`,
    top: pixelUnits ? `${clampedY}px` : `${clampedY * 100}%`,
    '--cooldown-dur': `${cooldownMs}ms`,
  } as CSSProperties;

  const clampedDwell = Math.max(0, Math.min(1, dwellProgress));
  const dwellDashOffset = 94.25 * (1 - clampedDwell);

  return (
    <div
      className={`${styles.reticle} ${visible ? '' : styles.hidden}`}
      style={style}
      aria-hidden="true"
    >
      {pointerMode ? (
        <svg
          className={styles.pointerCursor}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
        >
          <path
            d="M4 3L10.5 20L13.5 13.5L20 10.5L4 3Z"
            fill="var(--accent)"
            stroke="var(--bg-stage)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <div className={`${styles.ring} ${pinch ? styles.ringPinch : ''}`} />
      )}

      {visible && clampedDwell > 0.02 && (
        <svg className={styles.dwellSvg} viewBox="0 0 34 34">
          <circle
            className={styles.dwellCircle}
            cx="17"
            cy="17"
            r="15"
            strokeDashoffset={dwellDashOffset}
          />
        </svg>
      )}

      {visible && cooldownKey > 0 && (
        <svg
          key={cooldownKey}
          className={styles.cooldownSvg}
          viewBox="0 0 34 34"
        >
          <circle
            className={styles.cooldownCircle}
            cx="17"
            cy="17"
            r="15"
          />
        </svg>
      )}
    </div>
  );
}
