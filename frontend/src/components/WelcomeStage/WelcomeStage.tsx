import { useEffect, useState, type DragEvent } from 'react';
import styles from './WelcomeStage.module.css';

interface WelcomeStageProps {
  isLoading: boolean;
  errorMessage: string | null;
  entered?: boolean;
  onEnterWorkspace?: () => void;
  onExitWorkspace?: () => void;
  onOpenFile: () => void;
  onLaunchSample: () => void;
  onOpenSetup: () => void;
  onOpenTraining: () => void;
  onOpenSettings: () => void;
  onFileDropped: (file: File) => void;
}

const GESTURE_CUES = [
  'RIGHT PINCH-TAP · NEXT',
  'LEFT PINCH-TAP · PREV',
  '2 FINGERS · DRAW',
  '3 FINGERS · ERASER',
  'HEAD TILT · NAVIGATE',
] as const;

const WELCOME_HIGHLIGHTS = [
  {
    title: 'Zero-Upload Privacy',
    detail: 'All webcam tracking stays locally in your browser.',
  },
  {
    title: 'Multi-Format Stage',
    detail: 'Present PDF, PowerPoint, Word, Sheets, Markdown, or Media.',
  },
  {
    title: 'Toolkit & Gestures',
    detail: 'Air draw with Pen, Marker, Highlighter, Brush, and 2-hand zoom.',
  },
] as const;

export function WelcomeStage({
  isLoading,
  errorMessage,
  entered,
  onEnterWorkspace,
  onExitWorkspace,
  onOpenFile,
  onLaunchSample,
  onOpenSetup,
  onOpenTraining,
  onOpenSettings,
  onFileDropped,
}: WelcomeStageProps) {
  const [dragging, setDragging] = useState(false);
  const [activeCue, setActiveCue] = useState(0);
  const [localEntered, setLocalEntered] = useState(false);

  const isWorkspaceView = entered ?? localEntered;

  const handleGetStarted = () => {
    if (onEnterWorkspace) {
      onEnterWorkspace();
    } else {
      setLocalEntered(true);
    }
  };

  const handleBackToWelcome = () => {
    if (onExitWorkspace) {
      onExitWorkspace();
    } else {
      setLocalEntered(false);
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveCue((prev) => (prev + 1) % GESTURE_CUES.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, []);

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileDropped(file);
    }
  };

  return (
    <main
      className={styles.welcome}
      aria-label="GestureDeck welcome stage"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.aura} aria-hidden="true" />

      <div className={styles.orbits} aria-hidden="true">
        <div className={styles.orbitRingOuter}>
          <span className={styles.orbitDot} />
        </div>
        <div className={styles.orbitRingInner}>
          <span className={styles.orbitDot} />
        </div>
      </div>

      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />

      <section
        className={`${styles.frame} ${dragging ? styles.frameDragging : ''}`}
      >
        <div className={styles.eyebrowRow}>
          <span className={styles.monogram} aria-hidden="true">
            GD
          </span>
          <span className={styles.eyebrow}>
            Gesture-Controlled Presentation Stage
          </span>
        </div>

        <h1 className={styles.headline}>
          Present <span className={styles.headlineAccent}>touch-free</span>{' '}
          from across the room.
        </h1>

        {!isWorkspaceView ? (
          <>
            <p className={styles.subtitle}>
              GestureDeck turns your webcam into a precision stage controller —
              navigate slides with hand or head gestures, zoom seamlessly, and
              annotate live with zero cloud video streaming.
            </p>

            <div className={styles.highlightsGrid}>
              {WELCOME_HIGHLIGHTS.map((item) => (
                <div key={item.title} className={styles.highlightCard}>
                  <span className={styles.highlightTitle}>{item.title}</span>
                  <span className={styles.highlightDetail}>{item.detail}</span>
                </div>
              ))}
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.getStartedBtn}
                disabled={isLoading}
                onClick={handleGetStarted}
              >
                <span>Get Started</span>
                <span className={styles.btnArrow} aria-hidden="true">
                  →
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            <p className={styles.subtitle}>
              Drop any PDF, PowerPoint, Word doc, spreadsheet, Markdown, HTML,
              image, or video — or train your gestures before going live.
            </p>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={isLoading}
                onClick={onOpenFile}
              >
                {isLoading ? 'Loading Deck…' : 'Open Document'}
              </button>

              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={isLoading}
                onClick={onLaunchSample}
              >
                Launch Sample Deck
              </button>

              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={isLoading}
                onClick={onOpenSetup}
              >
                Setup &amp; Gesture Guide
              </button>

              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={isLoading}
                onClick={onOpenTraining}
              >
                Train with Document
              </button>

              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={isLoading}
                onClick={onOpenSettings}
              >
                Settings
              </button>
            </div>

            <button
              type="button"
              className={styles.backLink}
              onClick={handleBackToWelcome}
            >
              ← Back to Welcome
            </button>
          </>
        )}

        {errorMessage && (
          <div className={styles.errorText} role="alert">
            {errorMessage}
          </div>
        )}

        <div className={styles.cueStrip} aria-hidden="true">
          {GESTURE_CUES.map((cue, idx) => (
            <span
              key={cue}
              className={`${styles.cueItem} ${
                idx === activeCue ? styles.cueItemActive : ''
              }`}
            >
              <span className={styles.cueDot} />
              <span>{cue}</span>
            </span>
          ))}
        </div>

        <div className={styles.formatsHint}>
          {isWorkspaceView
            ? 'Drop a file anywhere to enter stage · Keyboard fallback always active'
            : 'Works in Chrome & Edge · Offline & keyboard ready'}
        </div>
      </section>

      {isLoading && (
        <div
          className={styles.loadingTrack}
          role="progressbar"
          aria-label="Loading presentation"
        >
          <div className={styles.loadingFill} />
        </div>
      )}
    </main>
  );
}
