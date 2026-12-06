import type { GestureDiagramKind } from '../SetupGuide/GestureDiagrams';
import styles from './AnimatedHandGuide.module.css';

interface AnimatedHandGuideProps {
  kind: GestureDiagramKind;
  highlightWrong: boolean;
  caption: string;
}

function renderAnimatedHandSvg(kind: GestureDiagramKind) {
  switch (kind) {
    case 'right_pinch_tap':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <text x="10" y="16" fill="var(--accent)" fontSize="11" fontWeight="600">R</text>
          <rect x="34" y="40" width="28" height="20" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          <path d="M38 42C36 30 41 25 47 26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="47" cy="26" r="3.5" fill="var(--accent)" />
          <g className={styles.animIndexTap}>
            <path d="M56 42C57 30 53 25 47 26" stroke="var(--accent)" strokeWidth="2.3" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'left_pinch_tap':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <text x="76" y="16" fill="var(--accent)" fontSize="11" fontWeight="600">L</text>
          <rect x="34" y="40" width="28" height="20" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          <path d="M58 42C60 30 55 25 49 26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="49" cy="26" r="3.5" fill="var(--accent)" />
          <g className={styles.animIndexTap} style={{ transformOrigin: '40px 40px' }}>
            <path d="M40 42C39 30 43 25 49 26" stroke="var(--accent)" strokeWidth="2.3" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'swipe_left':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <path d="M74 36H22" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M29 29L22 36L29 43" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <g className={styles.animSwipeLeft}>
            <path d="M40 34V18M46 32V14M52 32V15M58 35V20M35 42L30 34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <rect x="37" y="32" width="24" height="22" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          </g>
        </svg>
      );
    case 'swipe_right':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <path d="M22 36H74" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M67 29L74 36L67 43" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <g className={styles.animSwipeRight}>
            <path d="M40 34V18M46 32V14M52 32V15M58 35V20M35 42L30 34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <rect x="37" y="32" width="24" height="22" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          </g>
        </svg>
      );
    case 'swipe_up':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <path d="M48 60V12" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M41 19L48 12L55 19" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <g className={styles.animSwipeUp}>
            <path d="M40 38V24M46 36V20M52 36V21M58 39V26M35 44L30 37" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <rect x="37" y="36" width="24" height="20" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          </g>
        </svg>
      );
    case 'palm_hold':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <circle
            cx="48"
            cy="36"
            r="22"
            stroke="var(--accent)"
            strokeWidth="1.8"
            strokeDasharray="138"
            className={styles.animPulseRing}
          />
          <path d="M39 36V20M45 34V16M51 34V17M57 37V22M35 42L29 34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="36" y="34" width="24" height="20" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
        </svg>
      );
    case 'fist_hold':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <circle
            cx="48"
            cy="36"
            r="22"
            stroke="var(--accent)"
            strokeWidth="1.8"
            strokeDasharray="138"
            className={styles.animPulseRing}
          />
          <g className={styles.animFistCurl}>
            <rect x="34" y="24" width="28" height="26" rx="10" stroke="currentColor" strokeWidth="2" fill="var(--bg-stage)" />
            <path d="M39 33H57M40 39H56" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'laser':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <g className={styles.animLaserSweep}>
            <path d="M40 40V16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            <rect x="30" y="36" width="20" height="22" rx="7" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
            <path d="M51 10L57 25L61 19L67 17L51 10Z" fill="var(--accent)" stroke="var(--bg-stage)" strokeWidth="1.4" strokeLinejoin="round" />
          </g>
        </svg>
      );
    case 'pinch':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <path d="M36 14H60M40 10L36 14L40 18M56 10L60 14L56 18" stroke="var(--accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <g className={styles.animSpreadLeft}>
            <path d="M24 44C24 33 27 28 32 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M38 44C38 33 36 28 32 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="32" cy="30" r="3.2" fill="var(--accent)" />
            <rect x="22" y="42" width="18" height="15" rx="6" stroke="currentColor" strokeWidth="1.6" fill="var(--bg-stage)" />
          </g>
          <g className={styles.animSpreadRight}>
            <path d="M58 44C58 33 60 28 64 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M72 44C72 33 69 28 64 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="64" cy="30" r="3.2" fill="var(--accent)" />
            <rect x="56" y="42" width="18" height="15" rx="6" stroke="currentColor" strokeWidth="1.6" fill="var(--bg-stage)" />
          </g>
        </svg>
      );
    case 'draw':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <path d="M18 20C32 10 46 28 62 16C70 10 76 16 78 20" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <g className={styles.animDrawHand}>
            <path d="M44 40L39 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M52 40L57 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="39" cy="18" r="3" fill="var(--accent)" />
            <rect x="36" y="38" width="24" height="20" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          </g>
        </svg>
      );
    case 'thumbs_up':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <g className={styles.animThumbNodUp}>
            <path d="M38 34L42 15C43 12 48 12 48 16V31H60C63 31 65 34 64 37L61 52C60 55 58 56 55 56H37V34Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="var(--bg-stage)" />
            <circle cx="45" cy="14" r="4" fill="var(--accent)" />
          </g>
        </svg>
      );
    case 'thumbs_down':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <g className={styles.animThumbNodDown}>
            <path d="M38 38L42 57C43 60 48 60 48 56V41H60C63 41 65 38 64 35L61 20C60 17 58 16 55 16H37V38Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="var(--bg-stage)" />
            <circle cx="45" cy="58" r="4" fill="var(--accent)" />
          </g>
        </svg>
      );
    case 'erase':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <path d="M18 24C34 24 62 24 78 24" stroke="var(--accent)" strokeWidth="1.8" strokeDasharray="4 4" />
          <g className={styles.animDrawHand}>
            <path d="M39 40L35 16M48 40V14M57 40L61 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="48" cy="14" r="3" fill="var(--accent)" />
            <rect x="35" y="38" width="26" height="20" rx="8" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          </g>
        </svg>
      );
    case 'double_blink':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <circle cx="48" cy="36" r="24" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          <g className={styles.animBlinkLid} style={{ transformOrigin: '38px 32px' }}>
            <ellipse cx="38" cy="32" rx="4.5" ry="3.5" stroke="var(--accent)" strokeWidth="1.8" />
          </g>
          <g className={styles.animBlinkLid} style={{ transformOrigin: '58px 32px' }}>
            <ellipse cx="58" cy="32" rx="4.5" ry="3.5" stroke="var(--accent)" strokeWidth="1.8" />
          </g>
          <path d="M40 48H56" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'brow_raise':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <circle cx="48" cy="36" r="24" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
          <g className={styles.animBrowLift}>
            <path d="M32 25C35 20 41 20 44 25" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M52 25C55 20 61 20 64 25" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <circle cx="38" cy="34" r="2.2" fill="currentColor" />
          <circle cx="58" cy="34" r="2.2" fill="currentColor" />
          <path d="M40 48H56" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'head_tilt_right':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <g className={styles.animHeadTilt}>
            <circle cx="48" cy="36" r="22" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
            <circle cx="40" cy="32" r="2.2" fill="var(--accent)" />
            <circle cx="56" cy="32" r="2.2" fill="var(--accent)" />
            <path d="M41 46H55" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'head_tilt_left':
      return (
        <svg viewBox="0 0 96 72" width="96" height="72" fill="none" aria-hidden="true">
          <g className={styles.animHeadTiltLeft}>
            <circle cx="48" cy="36" r="22" stroke="currentColor" strokeWidth="1.8" fill="var(--bg-stage)" />
            <circle cx="40" cy="32" r="2.2" fill="var(--accent)" />
            <circle cx="56" cy="32" r="2.2" fill="var(--accent)" />
            <path d="M41 46H55" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </svg>
      );
  }
}

export function AnimatedHandGuide({
  kind,
  highlightWrong,
  caption,
}: AnimatedHandGuideProps) {
  return (
    <div
      className={`${styles.guideBox} ${highlightWrong ? styles.guideBoxWarn : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.svgFrame}>{renderAnimatedHandSvg(kind)}</div>
      <div className={styles.guideText}>
        <span className={styles.guideHeading}>
          {highlightWrong ? 'Adjust Hand Pose' : 'How to Hold Your Hand'}
        </span>
        <p className={styles.guideCaption}>{caption}</p>
      </div>
    </div>
  );
}
