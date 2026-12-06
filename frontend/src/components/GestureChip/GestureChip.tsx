import { useEffect, useState } from 'react';
import styles from './GestureChip.module.css';

export type GestureChipLabel =
  | 'NEXT'
  | 'PREV'
  | 'ZOOM'
  | 'DRAW'
  | 'ERASE'
  | 'POINT';

interface GestureChipProps {
  label: GestureChipLabel | null;
  triggerKey: number;
}

type ChipPhase = 'idle' | 'visible' | 'fading-out';

export function GestureChip({ label, triggerKey }: GestureChipProps) {
  const [phase, setPhase] = useState<ChipPhase>('idle');
  const [shownLabel, setShownLabel] = useState<GestureChipLabel | null>(null);

  useEffect(() => {
    if (!label || triggerKey <= 0) {
      setPhase('idle');
      setShownLabel(null);
      return;
    }

    setShownLabel(label);
    setPhase('visible');

    // 180ms fade in + 900ms hold = 1080ms before 300ms fade out
    const holdTimer = window.setTimeout(() => {
      setPhase('fading-out');
    }, 1080);

    const clearTimer = window.setTimeout(() => {
      setPhase('idle');
      setShownLabel(null);
    }, 1380);

    return () => {
      window.clearTimeout(holdTimer);
      window.clearTimeout(clearTimer);
    };
  }, [label, triggerKey]);

  const phaseClass =
    phase === 'visible'
      ? styles.chipVisible
      : phase === 'fading-out'
        ? styles.chipFadingOut
        : '';

  return (
    <div className={styles.wrapper} aria-live="polite">
      {shownLabel && (
        <div className={`${styles.chip} ${phaseClass}`}>
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.label}>{shownLabel}</span>
        </div>
      )}
    </div>
  );
}
