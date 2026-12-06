import type { CSSProperties } from 'react';
import styles from './GestureReticle.module.css';

export interface GestureReticleProps {
  /** Normalized horizontal coordinate (0..1) or pixel coordinate if pixelUnits=true */
  x: number;
  /** Normalized vertical coordinate (0..1) or pixel coordinate if pixelUnits=true */
  y: number;
  visible: boolean;
  pinch?: boolean;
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

  return (
    <div
      className={`${styles.reticle} ${visible ? '' : styles.hidden}`}
      style={style}
      aria-hidden="true"
    >
      <div className={`${styles.ring} ${pinch ? styles.ringPinch : ''}`} />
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
