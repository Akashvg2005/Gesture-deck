import { useEffect, useRef, useState } from 'react';
import {
  drawFaceLandmarks,
  drawHandLandmarks,
} from '../../gesture/mediapipeTracker';
import { useHandGestureEngine } from '../../gesture/useHandGestureEngine';
import {
  DEFAULT_GESTURE_SETTINGS,
  type GestureSettings,
} from '../../types/gesture';
import { GestureDiagram, type GestureDiagramKind } from './GestureDiagrams';
import styles from './SetupGuide.module.css';

interface SetupGuideProps {
  settings: GestureSettings;
  onUpdateSettings: (next: GestureSettings) => void;
  onBack: () => void;
  onStartSample: () => void;
  onOpenFile: () => void;
  onOpenTraining?: () => void;
  onOpenSettings?: () => void;
}

interface GestureGuideline {
  id: GestureDiagramKind;
  name: string;
  chip: string;
  howTo: string;
  tip: string;
  keyboard: string;
}

const GESTURE_GUIDELINES: GestureGuideline[] = [
  {
    id: 'right_pinch_tap',
    name: 'Right Hand Pinch-Tap — Next Page',
    chip: 'NEXT',
    howTo:
      'Hold your Right hand in a pinched state (thumb + index touching), raise your index finger up, then touch your thumb point again to advance.',
    tip: 'Stay pinched between taps to step forward effortlessly.',
    keyboard: 'ArrowRight / Space',
  },
  {
    id: 'left_pinch_tap',
    name: 'Left Hand Pinch-Tap — Previous Page',
    chip: 'PREV',
    howTo:
      'Hold your Left hand in a pinched state (thumb + index touching), raise your index finger up, then touch your thumb point again to go back.',
    tip: 'Right hand advances; Left hand goes back.',
    keyboard: 'ArrowLeft',
  },
  {
    id: 'laser',
    name: 'Index Finger Up — Mouse Pointer',
    chip: 'POINTER',
    howTo:
      'Extend only your index finger (middle, ring, and pinky folded) and move it naturally to steer the on-screen mouse pointer. Hold steady for 0.8s over any button or tool to click it.',
    tip: 'Normal 1-finger pointing — smoothed over the last 5 frames.',
    keyboard: 'Mouse Pointer',
  },
  {
    id: 'pinch',
    name: 'Two-Hand Spread / Contract — Zoom In & Out',
    chip: 'ZOOM IN / OUT',
    howTo:
      'Pinch thumb + index on BOTH hands: spread hands APART to Zoom In (up to 3.5×), and bring hands TOGETHER to Zoom Out. Move both hands (or pinch-drag one hand while zoomed) to pan.',
    tip: 'Scroll wheel, drag slide when zoomed, or press 0 (or double-click) to reset.',
    keyboard: '+ / - / 0 / Scroll',
  },
  {
    id: 'draw',
    name: 'Two Fingers Up — Air Draw & Sidebar Toolkit',
    chip: 'DRAW',
    howTo:
      'Raise index and middle fingers to draw with the active Sidebar Toolkit tool (Pen, Marker, Highlighter, Brush, or Eraser), color swatch, and S/M/L stroke size.',
    tip: 'Press K to toggle the left Drawing Toolkit anytime; strokes stay saved per page.',
    keyboard: 'D / K (Toolkit) / Z (Undo)',
  },
  {
    id: 'erase',
    name: 'Three Fingers Up — Air Eraser',
    chip: 'ERASE',
    howTo:
      'Raise index, middle, and ring fingers (pinky folded) and sweep your fingertip across any drawn stroke to selectively erase it.',
    tip: 'Show an Open Palm to stop erasing, or select Eraser in the Sidebar Toolkit.',
    keyboard: 'E (mouse eraser)',
  },
  {
    id: 'head_tilt_right',
    name: 'Face: Head Tilt Right 0.5s — Next Slide',
    chip: 'FACE · NEXT',
    howTo:
      'Tilt your head gently toward your right shoulder (~14°) for half a second to advance cleanly to the next slide.',
    tip: 'Great when your hands are busy holding notes.',
    keyboard: 'ArrowRight',
  },
  {
    id: 'head_tilt_left',
    name: 'Face: Head Tilt Left 0.5s — Previous Slide',
    chip: 'FACE · PREV',
    howTo:
      'Tilt your head gently toward your left shoulder (~14°) for half a second to step back to the previous slide.',
    tip: 'Tilt back upright between consecutive slide steps.',
    keyboard: 'ArrowLeft',
  },
  {
    id: 'double_blink',
    name: 'Face: Double Blink — Clear All Drawings',
    chip: 'FACE · CLEAR',
    howTo:
      'Close and open both eyes twice within 0.9 seconds (two deliberate blinks) to erase all drawings on the current slide.',
    tip: 'Sensitive action: single natural blinks are ignored.',
    keyboard: 'C (or Fist 1s)',
  },
  {
    id: 'brow_raise',
    name: 'Face: Raise Eyebrows 0.5s — Elapsed Timer',
    chip: 'FACE · TIMER',
    howTo:
      'Raise both eyebrows clearly for half a second to start or pause the presentation timer.',
    tip: 'Syncs live to second-window Presenter View.',
    keyboard: 'Click Timer',
  },
  {
    id: 'fist_hold',
    name: 'Fist Held 1s — Clear Page (Hand Alt)',
    chip: 'CLEAR',
    howTo:
      'Close all fingers into a steady fist and hold still in one spot for 1 full second to erase all annotations on the current page.',
    tip: 'Moving your fist cancels the 1s hold timer.',
    keyboard: 'C',
  },
];

export function SetupGuide({
  settings,
  onUpdateSettings,
  onBack,
  onStartSample,
  onOpenFile,
  onOpenTraining,
  onOpenSettings,
}: SetupGuideProps) {
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [recentAction, setRecentAction] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const {
    isActive,
    isInitializing,
    error,
    devices,
    frameResult,
    stream,
    start,
    stop,
    refreshDevices,
  } = useHandGestureEngine({
    settings,
    onGestureEvent: (ev) => {
      setRecentAction(ev.source);
    },
  });

  useEffect(() => {
    if (!recentAction) return;
    const id = window.setTimeout(() => setRecentAction(null), 1400);
    return () => window.clearTimeout(id);
  }, [recentAction]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    if (stream) {
      void video.play().catch(() => {});
    }
  }, [stream]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!showLandmarks) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    if (frameResult.landmarks) {
      drawHandLandmarks(
        ctx,
        frameResult.landmarks,
        canvas.width,
        canvas.height,
        settings.mirrorCamera,
        true,
      );
      if (frameResult.secondaryLandmarks) {
        drawHandLandmarks(
          ctx,
          frameResult.secondaryLandmarks,
          canvas.width,
          canvas.height,
          settings.mirrorCamera,
          false,
        );
      }
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    if (frameResult.faceLandmarks) {
      drawFaceLandmarks(
        ctx,
        frameResult.faceLandmarks,
        canvas.width,
        canvas.height,
        settings.mirrorCamera,
      );
    }
  }, [
    frameResult.faceLandmarks,
    frameResult.landmarks,
    frameResult.secondaryLandmarks,
    settings.mirrorCamera,
    showLandmarks,
  ]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const isGuidelineHighlighted = (id: GestureDiagramKind): boolean => {
    if (!isActive) return false;
    if (recentAction === id) return true;
    if (id === 'right_pinch_tap' && frameResult.handedness === 'Right' && (frameResult.pose === 'pinch' || frameResult.pinchTapPhase === 'index_raised')) return true;
    if (id === 'left_pinch_tap' && frameResult.handedness === 'Left' && (frameResult.pose === 'pinch' || frameResult.pinchTapPhase === 'index_raised')) return true;
    if (id === 'laser' && frameResult.pose === 'laser') return true;
    if (id === 'pinch' && frameResult.pose === 'pinch') return true;
    if (id === 'draw' && frameResult.pose === 'draw') return true;
    if (id === 'erase' && frameResult.pose === 'erase') return true;
    if (id === 'fist_hold' && frameResult.pose === 'fist') return true;
    if (id === 'palm_hold' && frameResult.pose === 'open_palm') return true;
    if (id === 'thumbs_up' && frameResult.pose === 'thumbs_up') return true;
    if (id === 'thumbs_down' && frameResult.pose === 'thumbs_down') return true;
    return false;
  };

  return (
    <main className={styles.setup} aria-label="GestureDeck user setup and gesture guide">
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />

      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.eyebrow}>GD · User Setup &amp; Gesture Guide</span>
            <h1 className={styles.title}>How to Set Up &amp; Present with Gestures</h1>
            <p className={styles.subtitle}>
              Follow the 3-step room setup, learn every hand gesture below, and practice live
              with your webcam before stepping away from your laptop.
            </p>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                stop();
                onBack();
              }}
            >
              Back
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                stop();
                onOpenFile();
              }}
            >
              Open Document
            </button>
            {onOpenTraining && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  stop();
                  onOpenTraining();
                }}
              >
                Train Actions
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  stop();
                  onOpenSettings();
                }}
              >
                Settings
              </button>
            )}
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => {
                stop();
                onStartSample();
              }}
            >
              Launch Stage
            </button>
          </div>
        </header>

        {/* Step 1: Room & Product Setup */}
        <section aria-label="Product setup steps">
          <h2 className={styles.sectionTitle}>01 · Quick Setup</h2>
          <div className={styles.stepsGrid}>
            <article className={styles.stepPanel}>
              <span className={styles.stepNumber}>STEP 01</span>
              <h3 className={styles.stepHeading}>Frame &amp; Lighting</h3>
              <p className={styles.stepBody}>
                Stand 1.5 to 3 meters from your laptop webcam with even light in front of you.
                Keep your hand in the upper-chest to shoulder zone for reliable 21-point tracking.
              </p>
            </article>

            <article className={styles.stepPanel}>
              <span className={styles.stepNumber}>STEP 02</span>
              <h3 className={styles.stepHeading}>Load Any Document</h3>
              <p className={styles.stepBody}>
                Open PDF, PowerPoint, Word, Excel/CSV, Markdown, HTML, images, or video.
                Every format opens as an ordered deck of pages in the same stage.
              </p>
            </article>

            <article className={styles.stepPanel}>
              <span className={styles.stepNumber}>STEP 03</span>
              <h3 className={styles.stepHeading}>Start &amp; Dual-Screen</h3>
              <p className={styles.stepBody}>
                Press G to enable local hand tracking (camera preview stays off during live
                talks) and press P to open the second-window Presenter View with notes &amp; timer.
              </p>
            </article>
          </div>
        </section>

        {/* Step 2: Live Practice Camera & Sensitivity Calibration */}
        <section aria-label="Camera practice and calibration">
          <h2 className={styles.sectionTitle}>02 · Live Camera Practice &amp; Calibration</h2>
          <div className={styles.practicePanel}>
            <div className={styles.cameraBox}>
              <div className={styles.cameraTop}>
                <select
                  className={styles.select}
                  aria-label="Select webcam"
                  value={settings.selectedCameraId}
                  onChange={(e) => {
                    const next = { ...settings, selectedCameraId: e.target.value };
                    onUpdateSettings(next);
                    if (isActive) {
                      void start(e.target.value);
                    }
                  }}
                >
                  <option value="">Default System Camera</option>
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void refreshDevices()}
                >
                  Refresh
                </button>

                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={isInitializing}
                  onClick={() => (isActive ? stop() : void start())}
                >
                  {isInitializing
                    ? 'Starting…'
                    : isActive
                      ? 'Stop Camera'
                      : 'Test Camera'}
                </button>
              </div>

              {error && (
                <div className={styles.errorBox} role="alert">
                  {error}
                </div>
              )}

              <div className={styles.previewStage}>
                {isActive ? (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className={`${styles.previewVideo} ${
                        settings.mirrorCamera ? styles.mirrored : ''
                      }`}
                    />
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={360}
                      className={styles.landmarkCanvas}
                    />
                  </>
                ) : (
                  <div className={styles.previewPlaceholder}>
                    Click <strong>Test Camera</strong> to verify framing, toggle landmarks, and
                    watch the gesture cards below highlight live as you practice.
                  </div>
                )}
              </div>

              <div className={styles.liveStatusRow}>
                <span className={styles.liveStatusLeft}>
                  <span
                    className={`${styles.statusDot} ${
                      isActive && frameResult.handVisible ? styles.statusDotLive : ''
                    }`}
                  />
                  <span>
                    {isActive
                      ? frameResult.handVisible
                        ? frameResult.statusLabel
                        : 'No hand visible in frame'
                      : 'Practice camera idle'}
                  </span>
                </span>
                <span>
                  {isActive && frameResult.handVisible
                    ? `${Math.round(frameResult.confidence * 100)}%`
                    : ''}
                </span>
              </div>
            </div>

            <div className={styles.slidersCol}>
              <label className={styles.sliderRow}>
                <div className={styles.sliderLabel}>
                  <span>Swipe Speed Sensitivity</span>
                  <strong>{Math.round(settings.swipeSensitivity * 100)}%</strong>
                </div>
                <input
                  className={styles.rangeInput}
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={settings.swipeSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      swipeSensitivity: Number(e.target.value),
                    })
                  }
                />
              </label>

              <label className={styles.sliderRow}>
                <div className={styles.sliderLabel}>
                  <span>Pinch Distance Threshold</span>
                  <strong>{settings.pinchDistanceThreshold.toFixed(2)}</strong>
                </div>
                <input
                  className={styles.rangeInput}
                  type="range"
                  min={0.2}
                  max={0.6}
                  step={0.02}
                  value={settings.pinchDistanceThreshold}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      pinchDistanceThreshold: Number(e.target.value),
                    })
                  }
                />
              </label>

              <label className={styles.sliderRow}>
                <div className={styles.sliderLabel}>
                  <span>Detection Confidence</span>
                  <strong>{Math.round(settings.confidenceThreshold * 100)}%</strong>
                </div>
                <input
                  className={styles.rangeInput}
                  type="range"
                  min={0.5}
                  max={0.95}
                  step={0.02}
                  value={settings.confidenceThreshold}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      confidenceThreshold: Number(e.target.value),
                    })
                  }
                />
              </label>

              <label className={styles.sliderRow}>
                <div className={styles.sliderLabel}>
                  <span>Gesture Cooldown</span>
                  <strong>{settings.cooldownMs} ms</strong>
                </div>
                <input
                  className={styles.rangeInput}
                  type="range"
                  min={300}
                  max={1500}
                  step={50}
                  value={settings.cooldownMs}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      cooldownMs: Number(e.target.value),
                    })
                  }
                />
              </label>

              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={showLandmarks}
                  onChange={(e) => setShowLandmarks(e.target.checked)}
                />
                <span>Show 21-point hand landmark overlay</span>
              </label>

              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={settings.mirrorCamera}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      mirrorCamera: e.target.checked,
                    })
                  }
                />
                <span>Mirror camera horizontally</span>
              </label>

              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => onUpdateSettings(DEFAULT_GESTURE_SETTINGS)}
              >
                Reset Calibration Defaults
              </button>

              <div className={styles.privacyNote}>
                All tracking runs locally in Chrome/Edge via MediaPipe WASM. No video frames
                are ever uploaded, and the camera preview stays hidden when presenting.
              </div>
            </div>
          </div>
        </section>

        {/* Step 3: Hand Gesture Action Guidelines */}
        <section aria-label="Hand gesture action guidelines">
          <h2 className={styles.sectionTitle}>03 · Hand Gesture Action Guidelines</h2>
          <div className={styles.gestureGrid}>
            {GESTURE_GUIDELINES.map((item) => {
              const active = isGuidelineHighlighted(item.id);
              return (
                <article
                  key={item.id}
                  className={`${styles.gestureCard} ${
                    active ? styles.gestureCardActive : ''
                  }`}
                >
                  <div className={styles.gestureCardTop}>
                    <div className={styles.diagramBox}>
                      <GestureDiagram kind={item.id} />
                    </div>
                    <span className={styles.gestureActionTag}>
                      {active ? `${item.chip} · DETECTED` : item.chip}
                    </span>
                  </div>

                  <h3 className={styles.gestureName}>{item.name}</h3>
                  <p className={styles.gestureHow}>{item.howTo}</p>

                  <div className={styles.gestureFooter}>
                    <span>{item.tip}</span>
                    <span className={styles.keyHint}>{item.keyboard}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
