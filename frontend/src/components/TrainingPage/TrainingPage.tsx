import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { AnnotationStroke } from '../../annotations/types';
import {
  drawFaceLandmarks,
  drawHandLandmarks,
} from '../../gesture/mediapipeTracker';
import { useHandGestureEngine } from '../../gesture/useHandGestureEngine';
import { formatElapsedTime } from '../../presenter/presenterSync';
import {
  loadTrainingProgress,
  saveTrainingProgress,
} from '../../settings/storage';
import type { DeckDocument } from '../../types/document';
import type {
  GestureEvent,
  GestureFrameResult,
  GestureSettings,
} from '../../types/gesture';
import { pointsToCatmullRomPath } from '../AnnotationLayer/catmullRom';
import { eraseStrokesAtPoint } from '../AnnotationLayer/hitTestStroke';
import { IsolatedHtmlPage } from '../IsolatedHtmlPage';
import { PdfPageCanvas } from '../PdfPageCanvas';
import type { GestureDiagramKind } from '../SetupGuide/GestureDiagrams';
import { formatPageNumber } from '../Stage/Stage';
import { AnimatedHandGuide } from './AnimatedHandGuide';
import {
  evaluateTrainingFrame,
  type TrainingEvalResult,
} from './trainingEvaluator';
import styles from './TrainingPage.module.css';

interface TrainingPageProps {
  deck: DeckDocument;
  settings: GestureSettings;
  isLoading: boolean;
  errorMessage: string | null;
  onUploadDocument: () => void;
  onDropDocument: (file: File) => void;
  onLoadSignBridgeSample: () => void;
  onOpenSettings: () => void;
  onLaunchStage: () => void;
  onBack: () => void;
}

export interface TrainingDrill {
  id: string;
  diagram: GestureDiagramKind;
  title: string;
  instruction: string;
  fallbackLabel: string;
}

export const TRAINING_DRILLS: TrainingDrill[] = [
  {
    id: 'right_pinch_tap',
    diagram: 'right_pinch_tap',
    title: 'Right Hand Pinch-Tap — Next Page',
    instruction:
      'With your Right hand in a pinched state, raise your index finger up and touch your thumb point again to advance.',
    fallbackLabel: 'Simulate Next',
  },
  {
    id: 'left_pinch_tap',
    diagram: 'left_pinch_tap',
    title: 'Left Hand Pinch-Tap — Previous Page',
    instruction:
      'With your Left hand in a pinched state, raise your index finger up and touch your thumb point again to go back.',
    fallbackLabel: 'Simulate Prev',
  },
  {
    id: 'laser',
    diagram: 'laser',
    title: 'Index Finger Up — Mouse Pointer',
    instruction:
      'Extend only your index finger and move it naturally across the slide to control the mouse pointer.',
    fallbackLabel: 'Simulate Pointer',
  },
  {
    id: 'pinch',
    diagram: 'pinch',
    title: 'Two-Hand Spread / Contract — Zoom In & Out',
    instruction:
      'Pinch thumb & index on BOTH hands: spread hands apart to Zoom In, bring closer together to Zoom Out.',
    fallbackLabel: 'Simulate Zoom In/Out',
  },
  {
    id: 'draw',
    diagram: 'draw',
    title: 'Two Fingers Up — Air Draw',
    instruction:
      'Raise index and middle fingers to trace an annotation stroke, then show an open palm to stop.',
    fallbackLabel: 'Simulate Draw',
  },
  {
    id: 'erase',
    diagram: 'erase',
    title: 'Three Fingers Up — Air Eraser',
    instruction:
      'Raise index, middle, and ring fingers (pinky folded) and sweep over the golden stroke to erase it.',
    fallbackLabel: 'Simulate Erase',
  },
  {
    id: 'head_tilt_right',
    diagram: 'head_tilt_right',
    title: 'Face: Head Tilt Right 0.5s — Next Slide',
    instruction:
      'Tilt your head gently toward your right shoulder (~14°) for 0.5 seconds to advance to the next slide.',
    fallbackLabel: 'Simulate Tilt Right',
  },
  {
    id: 'head_tilt_left',
    diagram: 'head_tilt_left',
    title: 'Face: Head Tilt Left 0.5s — Previous Slide',
    instruction:
      'Tilt your head gently toward your left shoulder (~14°) for 0.5 seconds to return to the previous slide.',
    fallbackLabel: 'Simulate Tilt Left',
  },
  {
    id: 'double_blink',
    diagram: 'double_blink',
    title: 'Face: Double Blink — Clear All (Sensitive)',
    instruction:
      'Blink both eyes twice within 0.9 seconds to clear all annotations on the current slide.',
    fallbackLabel: 'Simulate Double Blink',
  },
  {
    id: 'brow_raise',
    diagram: 'brow_raise',
    title: 'Face: Raise Eyebrows 0.5s — Timer (Sensitive)',
    instruction:
      'Raise both eyebrows clearly for 0.5 seconds to start or pause the official presenter timer.',
    fallbackLabel: 'Simulate Eyebrow Raise',
  },
  {
    id: 'fist_hold',
    diagram: 'fist_hold',
    title: 'Fist Held 1s — Clear All (Hand Alt)',
    instruction:
      'Hold a steady closed fist for 1 second as a hand-only fallback to clear all strokes.',
    fallbackLabel: 'Simulate Fist Clear',
  },
];

export function TrainingPage({
  deck,
  settings,
  isLoading,
  errorMessage,
  onUploadDocument,
  onDropDocument,
  onLoadSignBridgeSample,
  onOpenSettings,
  onLaunchStage,
  onBack,
}: TrainingPageProps) {
  const slideBoxRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [slideBoxSize, setSlideBoxSize] = useState({ width: 640, height: 420 });
  const [pageIndex, setPageIndex] = useState(0);
  const [activeDrillIdx, setActiveDrillIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>(() =>
    loadTrainingProgress(),
  );

  const [thumbnailsOpen, setThumbnailsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<AnnotationStroke | null>(null);
  const [dragging, setDragging] = useState(false);

  const [evalState, setEvalState] = useState<TrainingEvalResult>({
    status: 'idle',
    message: TRAINING_DRILLS[0].instruction,
    progress: 0,
  });

  const liveStrokeRef = useRef<AnnotationStroke | null>(null);
  const pinchAnchorRef = useRef<{
    x: number;
    y: number;
    dist: number;
    zoom: number;
    panX: number;
    panY: number;
  } | null>(null);
  const pinchMovedRef = useRef(false);
  const erasedStrokeRef = useRef(false);
  const laserFramesRef = useRef(0);
  const advanceLockRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const activeDrillIdxRef = useRef(activeDrillIdx);
  activeDrillIdxRef.current = activeDrillIdx;

  const totalPages = deck.pages.length;
  const activePage = deck.pages[pageIndex] ?? deck.pages[0];
  const currentDrill = TRAINING_DRILLS[activeDrillIdx] ?? TRAINING_DRILLS[0];

  const resetPerDrillTrackers = () => {
    laserFramesRef.current = 0;
    pinchMovedRef.current = false;
    erasedStrokeRef.current = false;
    pinchAnchorRef.current = null;
  };

  const completeActiveDrill = (message: string) => {
    if (advanceLockRef.current) return;
    advanceLockRef.current = true;
    const targetId = TRAINING_DRILLS[activeDrillIdxRef.current]?.id;
    if (!targetId) return;

    setEvalState({ status: 'correct', message, progress: 1 });
    setCompletedIds((prev) => {
      if (prev.includes(targetId)) return prev;
      const next = [...prev, targetId];
      saveTrainingProgress(next);
      return next;
    });

    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
    }

    advanceTimerRef.current = window.setTimeout(() => {
      advanceLockRef.current = false;
      resetPerDrillTrackers();
      setActiveDrillIdx((idx) => {
        const nextIdx = idx < TRAINING_DRILLS.length - 1 ? idx + 1 : idx;
        const nextDrill = TRAINING_DRILLS[nextIdx];
        setEvalState({
          status: 'idle',
          message: nextDrill.instruction,
          progress: 0,
        });
        return nextIdx;
      });
    }, 850);
  };

  // Ensure appropriate slide/stroke state for Previous, Erase, or Clear drills
  useEffect(() => {
    if (
      (currentDrill.id === 'left_pinch_tap' ||
        currentDrill.id === 'thumbs_down') &&
      pageIndex === 0 &&
      totalPages > 1
    ) {
      setPageIndex(1);
    }
    if (
      (currentDrill.id === 'erase' ||
        currentDrill.id === 'double_blink' ||
        currentDrill.id === 'fist_hold') &&
      strokes.length === 0
    ) {
      setStrokes([
        {
          id: 'practice-stroke',
          color: 'var(--accent)',
          width: 3,
          points: [
            { x: 0.25, y: 0.45 },
            { x: 0.45, y: 0.35 },
            { x: 0.65, y: 0.5 },
            { x: 0.78, y: 0.4 },
          ],
        },
      ]);
    }
  }, [currentDrill.id, pageIndex, strokes.length, totalPages]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setPageIndex(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setStrokes([]);
    setActiveStroke(null);
    liveStrokeRef.current = null;
    resetPerDrillTrackers();
  }, [deck.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((p) => p + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    const el = slideBoxRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setSlideBoxSize({ width: r.width, height: r.height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const applyActionEffect = (source: GestureEvent['source']) => {
    switch (source) {
      case 'right_pinch_tap':
      case 'head_tilt_right':
      case 'thumbs_up':
      case 'swipe_left':
      case 'palm_hold':
        setPageIndex((p) => Math.min(totalPages - 1, p + 1));
        break;
      case 'left_pinch_tap':
      case 'head_tilt_left':
      case 'thumbs_down':
      case 'swipe_right':
        setPageIndex((p) => Math.max(0, p - 1));
        break;
      case 'swipe_up':
        setThumbnailsOpen((p) => !p);
        break;
      case 'double_blink':
      case 'fist_hold':
        setStrokes([]);
        setActiveStroke(null);
        liveStrokeRef.current = null;
        break;
      case 'brow_raise':
        setTimerRunning((p) => !p);
        break;
      case 'open_palm':
        if (liveStrokeRef.current) {
          const finished = liveStrokeRef.current;
          liveStrokeRef.current = null;
          setActiveStroke(null);
          setStrokes((prev) => [...prev, finished]);
        }
        break;
    }
  };

  const handleTrainingEvent = (ev: GestureEvent) => {
    const expectedId = TRAINING_DRILLS[activeDrillIdxRef.current]?.id;
    if (
      ev.source === expectedId ||
      (expectedId === 'draw' && ev.source === 'open_palm')
    ) {
      applyActionEffect(ev.source);
    }
  };

  const handleTrainingFrame = (frame: GestureFrameResult) => {
    if (advanceLockRef.current) return;

    const expectedId = TRAINING_DRILLS[activeDrillIdxRef.current]?.id ?? '';

    if (!frame.handVisible) {
      laserFramesRef.current = 0;
      pinchMovedRef.current = false;
      pinchAnchorRef.current = null;
    } else {
      if (expectedId === 'laser' && frame.pose === 'laser') {
        laserFramesRef.current += 1;
      } else if (frame.pose !== 'laser') {
        laserFramesRef.current = 0;
      }

      if (expectedId === 'draw' && frame.pose === 'draw' && frame.pointer) {
        const pt = {
          x: Math.max(0, Math.min(1, frame.pointer.x)),
          y: Math.max(0, Math.min(1, frame.pointer.y)),
        };
        if (!liveStrokeRef.current) {
          liveStrokeRef.current = {
            id: crypto.randomUUID(),
            color: 'var(--accent)',
            width: 3,
            points: [pt],
          };
        } else {
          const pts = liveStrokeRef.current.points;
          const last = pts[pts.length - 1];
          if (Math.hypot(pt.x - last.x, pt.y - last.y) > 0.004) {
            pts.push(pt);
          }
        }
        setActiveStroke({
          ...liveStrokeRef.current,
          points: [...liveStrokeRef.current.points],
        });
      } else if (liveStrokeRef.current && frame.pose !== 'draw') {
        const finished = liveStrokeRef.current;
        liveStrokeRef.current = null;
        setActiveStroke(null);
        setStrokes((prev) => [...prev, finished]);
      }

      if (expectedId === 'erase' && frame.pose === 'erase' && frame.pointer) {
        const pt = {
          x: Math.max(0, Math.min(1, frame.pointer.x)),
          y: Math.max(0, Math.min(1, frame.pointer.y)),
        };
        setStrokes((prev) => {
          const next = eraseStrokesAtPoint(prev, pt, 0.05);
          if (next.length < prev.length) {
            erasedStrokeRef.current = true;
          }
          return next;
        });
      }

      if (expectedId === 'pinch' && (frame.twoHandZoom?.active || frame.pinch?.active)) {
        const activeCenter = frame.twoHandZoom?.center ?? frame.pinch!.center;
        const activeDist = frame.twoHandZoom?.span ?? frame.pinch!.normalizedDistance;
        if (!pinchAnchorRef.current) {
          pinchAnchorRef.current = {
            x: activeCenter.x,
            y: activeCenter.y,
            dist: activeDist,
            zoom,
            panX: pan.x,
            panY: pan.y,
          };
        } else {
          const a = pinchAnchorRef.current;
          if (frame.twoHandZoom?.active) {
            const ratio = activeDist / Math.max(0.06, a.dist);
            const nextZoom = Math.max(
              0.5,
              Math.min(3.5, Number((a.zoom * ratio).toFixed(2))),
            );
            setZoom(nextZoom);
            if (Math.abs(ratio - 1) > 0.14) {
              pinchMovedRef.current = true;
            }
          }
          const dx = activeCenter.x - a.x;
          const dy = activeCenter.y - a.y;
          setPan({
            x: a.panX + dx * slideBoxSize.width * 1.1,
            y: a.panY + dy * slideBoxSize.height * 1.1,
          });
          if (Math.hypot(dx, dy) > 0.045) {
            pinchMovedRef.current = true;
          }
        }
      } else {
        pinchAnchorRef.current = null;
      }
    }

    const hasDrawnPoints =
      (liveStrokeRef.current?.points.length ?? 0) >= 4 || strokes.length > 0;

    const evaluated = evaluateTrainingFrame({
      expectedDrillId: expectedId,
      frame,
      laserHoldFrames: laserFramesRef.current,
      pinchMoved: pinchMovedRef.current,
      hasDrawnPoints,
      erasedStroke: erasedStrokeRef.current,
    });

    if (evaluated.status === 'correct') {
      completeActiveDrill(evaluated.message);
    } else {
      setEvalState(evaluated);
    }
  };

  const {
    isActive,
    isInitializing,
    error,
    frameResult,
    stream,
    start,
    stop,
  } = useHandGestureEngine({
    settings: { ...settings, enableFaceGestures: true },
    onGestureEvent: handleTrainingEvent,
    onFrame: handleTrainingFrame,
  });

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.srcObject !== stream) v.srcObject = stream;
    if (stream) void v.play().catch(() => {});
  }, [stream]);

  useEffect(() => {
    const c = landmarkCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    if (frameResult.landmarks) {
      drawHandLandmarks(
        ctx,
        frameResult.landmarks,
        c.width,
        c.height,
        settings.mirrorCamera,
        true,
      );
      if (frameResult.secondaryLandmarks) {
        drawHandLandmarks(
          ctx,
          frameResult.secondaryLandmarks,
          c.width,
          c.height,
          settings.mirrorCamera,
          false,
        );
      }
    } else {
      ctx.clearRect(0, 0, c.width, c.height);
    }

    if (frameResult.faceLandmarks) {
      drawFaceLandmarks(
        ctx,
        frameResult.faceLandmarks,
        c.width,
        c.height,
        settings.mirrorCamera,
      );
    }
  }, [
    frameResult.faceLandmarks,
    frameResult.landmarks,
    frameResult.secondaryLandmarks,
    settings.mirrorCamera,
  ]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  const simulateCurrentDrill = () => {
    switch (currentDrill.id) {
      case 'right_pinch_tap':
        applyActionEffect('right_pinch_tap');
        completeActiveDrill('Simulated Right Pinch-Tap → Next Page');
        break;
      case 'left_pinch_tap':
        applyActionEffect('left_pinch_tap');
        completeActiveDrill('Simulated Left Pinch-Tap → Previous Page');
        break;
      case 'thumbs_up':
        applyActionEffect('thumbs_up');
        completeActiveDrill('Simulated Thumbs Up → Next Page');
        break;
      case 'thumbs_down':
        applyActionEffect('thumbs_down');
        completeActiveDrill('Simulated Thumbs Down → Previous Page');
        break;
      case 'laser':
        completeActiveDrill('Simulated Laser Reticle');
        break;
      case 'pinch':
        setZoom((z) => (z > 1.2 ? 1 : 1.55));
        setPan({ x: 0, y: 0 });
        completeActiveDrill('Simulated Pinch Zoom');
        break;
      case 'draw':
        setStrokes((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            color: 'var(--accent)',
            width: 3,
            points: [
              { x: 0.25, y: 0.42 },
              { x: 0.42, y: 0.34 },
              { x: 0.6, y: 0.48 },
              { x: 0.76, y: 0.38 },
            ],
          },
        ]);
        completeActiveDrill('Simulated Air-Draw Annotation');
        break;
      case 'erase':
        setStrokes([]);
        completeActiveDrill('Simulated Air Eraser → Stroke Erased');
        break;
      case 'double_blink':
        applyActionEffect('double_blink');
        completeActiveDrill('Simulated Double Blink → Cleared All');
        break;
      case 'brow_raise':
        applyActionEffect('brow_raise');
        completeActiveDrill('Simulated Eyebrow Raise → Timer Toggled');
        break;
      case 'head_tilt_right':
        applyActionEffect('head_tilt_right');
        completeActiveDrill('Simulated Head Tilt → Thumbnails Toggled');
        break;
      case 'fist_hold':
        applyActionEffect('fist_hold');
        completeActiveDrill('Simulated Fist Hold 1s → Cleared All');
        break;
    }
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onDropDocument(f);
  };

  const allStrokes = [...strokes, ...(activeStroke ? [activeStroke] : [])];
  const progressRatio = completedIds.length / TRAINING_DRILLS.length;

  return (
    <main
      className={styles.page}
      aria-label="Gesture training studio"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />

      <header className={styles.topBar}>
        <div className={styles.topLeft}>
          <span className={styles.eyebrow}>
            GD · Interactive Action Training ({completedIds.length} /{' '}
            {TRAINING_DRILLS.length} Trained)
          </span>
          <div className={styles.docMeta}>
            <span>{deck.fileName}</span>
            <span className={styles.docMuted}>
              {' '}
              · {formatPageNumber(pageIndex + 1)} / {formatPageNumber(totalPages)}
            </span>
          </div>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={isLoading}
            onClick={onUploadDocument}
          >
            {isLoading ? 'Loading…' : 'Upload Document'}
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={isLoading}
            onClick={onLoadSignBridgeSample}
          >
            SignBridge 20-Slide Sample
          </button>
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
            className={styles.primaryBtn}
            onClick={() => {
              stop();
              onLaunchStage();
            }}
          >
            Present Document
          </button>
        </div>
      </header>

      <div className={styles.workspace}>
        {/* Left: Live Training Document Stage */}
        <section
          className={`${styles.stagePanel} ${
            dragging ? styles.stageDragging : ''
          }`}
          aria-label="Training document preview"
        >
          <div ref={slideBoxRef} className={styles.slideArea}>
            <div
              className={styles.zoomWrap}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              {activePage.type === 'pdf' && deck.pdfDocument && (
                <PdfPageCanvas
                  pdfDocument={deck.pdfDocument}
                  pageNumber={activePage.pageNumber}
                  zoom={1}
                  containerWidth={slideBoxSize.width - 32}
                  containerHeight={slideBoxSize.height - 32}
                />
              )}

              {activePage.type === 'image' && activePage.imageUrl && (
                <img
                  src={activePage.imageUrl}
                  alt={activePage.label}
                  className={styles.imageAsset}
                />
              )}

              {activePage.type === 'html' &&
                activePage.sanitizedHtml !== undefined && (
                  <div className={styles.proseFrame}>
                    <IsolatedHtmlPage
                      html={activePage.sanitizedHtml}
                      isolateStyles={activePage.isolateStyles}
                    />
                  </div>
                )}

              {activePage.type === 'text' &&
                activePage.plainText !== undefined && (
                  <div className={styles.proseFrame}>
                    <pre>{activePage.plainText}</pre>
                  </div>
                )}

              {activePage.type === 'video' && activePage.videoUrl && (
                <video
                  src={activePage.videoUrl}
                  controls
                  playsInline
                  className={styles.imageAsset}
                />
              )}
            </div>

            <svg
              className={styles.annotationSvg}
              viewBox={`0 0 ${slideBoxSize.width} ${slideBoxSize.height}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {allStrokes.map((s) => {
                const d = pointsToCatmullRomPath(
                  s.points,
                  slideBoxSize.width,
                  slideBoxSize.height,
                );
                return d ? (
                  <path key={s.id} d={d} className={styles.annotationStroke} />
                ) : null;
              })}
            </svg>

            {isActive && frameResult.handVisible && frameResult.reticlePos && (
              <div
                className={`${styles.stageReticle} ${
                  frameResult.pose === 'pinch' ? styles.stageReticlePinch : ''
                }`}
                style={{
                  left: `${frameResult.reticlePos.x * 100}%`,
                  top: `${frameResult.reticlePos.y * 100}%`,
                }}
                aria-hidden="true"
              />
            )}
          </div>

          {thumbnailsOpen && (
            <div className={styles.thumbDrawer} aria-label="Training thumbnails">
              {deck.pages.map((p) => (
                <button
                  key={p.index}
                  type="button"
                  className={`${styles.thumbChip} ${
                    p.index === pageIndex ? styles.thumbChipActive : ''
                  }`}
                  onClick={() => setPageIndex(p.index)}
                >
                  {formatPageNumber(p.pageNumber)}
                </button>
              ))}
            </div>
          )}

          <div className={styles.stageFooter}>
            <span>{evalState.message}</span>
            <span className={styles.timerReadout}>
              {formatElapsedTime(elapsedSeconds)} · {Math.round(zoom * 100)}%
            </span>
          </div>
        </section>

        {/* Right: Active Drill + Animated Guide + Camera + 10-Action Checklist */}
        <aside className={styles.coachCol} aria-label="Training drills">
          <div
            className={`${styles.coachCard} ${
              evalState.status === 'correct' ? styles.coachCardSuccess : ''
            }`}
          >
            <div className={styles.coachHeader}>
              <span className={styles.eyebrow}>
                Action {formatPageNumber(activeDrillIdx + 1)} /{' '}
                {formatPageNumber(TRAINING_DRILLS.length)}
              </span>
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
                    : 'Start Camera'}
              </button>
            </div>

            <h1 className={styles.drillTitle}>{currentDrill.title}</h1>
            <p className={styles.drillDesc}>{currentDrill.instruction}</p>

            <AnimatedHandGuide
              kind={currentDrill.diagram}
              highlightWrong={evalState.status === 'wrong_gesture'}
              caption={
                evalState.status === 'wrong_gesture' ||
                evalState.status === 'in_progress' ||
                evalState.status === 'correct'
                  ? evalState.message
                  : currentDrill.instruction
              }
            />

            <div className={styles.holdBarTrack} aria-label="Action completion progress">
              <div
                className={styles.holdBarFill}
                style={{
                  width: `${Math.round(evalState.progress * 100)}%`,
                }}
              />
            </div>

            {error && (
              <div className={styles.errorText} role="alert">
                {error}
              </div>
            )}

            {errorMessage && (
              <div className={styles.errorText} role="alert">
                {errorMessage}
              </div>
            )}

            <div className={styles.cameraStage}>
              {isActive ? (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`${styles.cameraVideo} ${
                      settings.mirrorCamera ? styles.mirrored : ''
                    }`}
                  />
                  <canvas
                    ref={landmarkCanvasRef}
                    width={480}
                    height={270}
                    className={styles.landmarkCanvas}
                  />
                </>
              ) : (
                <div className={styles.cameraPlaceholder}>
                  Press <strong>Start Camera</strong> to practice hand + face gestures
                  live on this document.
                </div>
              )}
            </div>

            <div className={styles.topActions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={simulateCurrentDrill}
              >
                {currentDrill.fallbackLabel}
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setCompletedIds([]);
                  saveTrainingProgress([]);
                  setActiveDrillIdx(0);
                  resetPerDrillTrackers();
                  setEvalState({
                    status: 'idle',
                    message: TRAINING_DRILLS[0].instruction,
                    progress: 0,
                  });
                }}
              >
                Reset Progress
              </button>
            </div>
          </div>

          <div className={styles.coachCard}>
            <span className={styles.eyebrow}>All 10 Actions Checklist</span>
            <div className={styles.drillList}>
              {TRAINING_DRILLS.map((drill, idx) => {
                const done = completedIds.includes(drill.id);
                const active = idx === activeDrillIdx;
                return (
                  <button
                    key={drill.id}
                    type="button"
                    className={`${styles.drillBtn} ${
                      active ? styles.drillBtnActive : ''
                    }`}
                    onClick={() => {
                      resetPerDrillTrackers();
                      setActiveDrillIdx(idx);
                      setEvalState({
                        status: 'idle',
                        message: drill.instruction,
                        progress: 0,
                      });
                    }}
                  >
                    <span>
                      {formatPageNumber(idx + 1)} · {drill.title}
                    </span>
                    <span className={styles.drillStatus}>
                      {done ? 'Done' : active ? 'Active' : 'Train'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      <div
        className={styles.progressLine}
        role="progressbar"
        aria-label="Training completion"
        aria-valuemin={0}
        aria-valuemax={TRAINING_DRILLS.length}
        aria-valuenow={completedIds.length}
      >
        <div
          className={styles.progressFill}
          style={{ transform: `scaleX(${progressRatio})` }}
        />
      </div>
    </main>
  );
}
