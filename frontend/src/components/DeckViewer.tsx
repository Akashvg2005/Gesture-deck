import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  Hand,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  StickyNote,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ANNOTATION_COLORS,
  type AnnotationStroke,
} from '../annotations/types';
import { useHandGestureEngine } from '../gesture/useHandGestureEngine';
import {
  createPresenterChannel,
  formatElapsedTime,
  type PresenterMessage,
} from '../presenter/presenterSync';
import { loadSavedDeckNotes, saveDeckNotes } from '../settings/storage';
import type { DeckDocument } from '../types/document';
import type {
  GestureEvent,
  GestureFrameResult,
  GestureSettings,
} from '../types/gesture';
import { AnnotationCanvas } from './AnnotationCanvas';
import { CameraOverlay } from './CameraOverlay';
import { IsolatedHtmlPage } from './IsolatedHtmlPage';
import { NotesPanel } from './NotesPanel';
import { PdfPageCanvas } from './PdfPageCanvas';
import { ThumbnailStrip } from './ThumbnailStrip';

interface DeckViewerProps {
  deck: DeckDocument;
  settings: GestureSettings;
  onOpenCalibration: () => void;
  onCloseDeck: () => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.15;

export function DeckViewer({
  deck,
  settings,
  onOpenCalibration,
  onCloseDeck,
}: DeckViewerProps) {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const presenterChannelRef = useRef<BroadcastChannel | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [jumpInput, setJumpInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toolbarRevealed, setToolbarRevealed] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 1200, height: 720 });

  // Phase 3–5 states
  const [showCameraPreview, setShowCameraPreview] = useState(false);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [mouseDrawMode, setMouseDrawMode] = useState(false);
  const [strokeColor, setStrokeColor] = useState<string>(
    ANNOTATION_COLORS[0].value,
  );
  const [annotationsByPage, setAnnotationsByPage] = useState<
    Record<number, AnnotationStroke[]>
  >({});
  const [activeGestureStroke, setActiveGestureStroke] =
    useState<AnnotationStroke | null>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Phase 6 Presenter UI states
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [showNotes, setShowNotes] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [notesByPage, setNotesByPage] = useState<Record<number, string>>({});

  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const pinchAnchorRef = useRef<{
    handX: number;
    handY: number;
    startDist: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
    startedAt: number;
  } | null>(null);

  const liveGestureStrokeRef = useRef<AnnotationStroke | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const stageSizeRef = useRef(stageSize);
  stageSizeRef.current = stageSize;

  const totalPages = deck.pages.length;
  const activePage = deck.pages[currentIndex] ?? deck.pages[0];

  // Serializable page list (for BroadcastChannel sync)
  const syncPages = useMemo(
    () =>
      deck.pages.map((p) => ({
        index: p.index,
        pageNumber: p.pageNumber,
        label: p.label,
        type: p.type,
        imageUrl: p.imageUrl,
        imageAlt: p.imageAlt,
        sanitizedHtml: p.sanitizedHtml,
        isolateStyles: p.isolateStyles,
        plainText: p.plainText,
        videoUrl: p.videoUrl,
        speakerNotes: p.speakerNotes,
      })),
    [deck.pages],
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 1800);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  // Elapsed timer interval
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(totalPages - 1, nextIndex));
      setCurrentIndex(clamped);
      setJumpInput(String(clamped + 1));
      setPan({ x: 0, y: 0 });
    },
    [totalPages],
  );

  const goNext = useCallback(() => {
    goToIndex(currentIndexRef.current + 1);
  }, [goToIndex]);

  const goPrev = useCallback(() => {
    goToIndex(currentIndexRef.current - 1);
  }, [goToIndex]);

  const zoomIn = useCallback(() => {
    setZoom((prev) => Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const toggleVideoPlay = useCallback(() => {
    const vid = videoElRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
    } else {
      vid.pause();
    }
  }, []);

  const updatePageNote = useCallback(
    (pageIndex: number, text: string) => {
      setNotesByPage((prev) => {
        const next = { ...prev, [pageIndex]: text };
        saveDeckNotes(deck.fileName, next);
        return next;
      });
    },
    [deck.fileName],
  );

  const clearCurrentAnnotations = useCallback(() => {
    const pageIdx = currentIndexRef.current;
    setAnnotationsByPage((prev) => {
      if (!prev[pageIdx] || prev[pageIdx].length === 0) return prev;
      const next = { ...prev };
      delete next[pageIdx];
      return next;
    });
    liveGestureStrokeRef.current = null;
    setActiveGestureStroke(null);
    showToast('Annotations cleared');
  }, [showToast]);

  const addStrokeToPage = useCallback(
    (pageIdx: number, stroke: AnnotationStroke) => {
      if (stroke.points.length === 0) return;
      setAnnotationsByPage((prev) => ({
        ...prev,
        [pageIdx]: [...(prev[pageIdx] ?? []), stroke],
      }));
    },
    [],
  );

  const handleGestureEvent = useCallback(
    (ev: GestureEvent) => {
      switch (ev.action) {
        case 'next_page':
          goNext();
          break;
        case 'prev_page':
          goPrev();
          break;
        case 'clear_annotations':
          clearCurrentAnnotations();
          break;
        case 'toggle_timer':
          if (activePage.type === 'video') {
            toggleVideoPlay();
          } else {
            setTimerRunning((prev) => {
              const next = !prev;
              showToast(next ? 'Presenter timer started' : 'Presenter timer paused');
              return next;
            });
          }
          break;
        case 'stop_draw':
          if (liveGestureStrokeRef.current) {
            addStrokeToPage(currentIndexRef.current, liveGestureStrokeRef.current);
            liveGestureStrokeRef.current = null;
            setActiveGestureStroke(null);
          }
          break;
        case 'toggle_video_play':
          toggleVideoPlay();
          break;
        default:
          break;
      }
    },
    [
      activePage.type,
      addStrokeToPage,
      clearCurrentAnnotations,
      goNext,
      goPrev,
      showToast,
      toggleVideoPlay,
    ],
  );

  const handleGestureFrame = useCallback(
    (frame: GestureFrameResult) => {
      // 1. Gesture air drawing
      if (frame.pose === 'draw' && frame.pointer) {
        const pt = {
          x: Math.max(0, Math.min(1, frame.pointer.x)),
          y: Math.max(0, Math.min(1, frame.pointer.y)),
        };
        if (!liveGestureStrokeRef.current) {
          liveGestureStrokeRef.current = {
            id: crypto.randomUUID(),
            color: strokeColor,
            width: 4,
            points: [pt],
          };
        } else {
          const pts = liveGestureStrokeRef.current.points;
          const prev = pts[pts.length - 1];
          if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.003) {
            pts.push(pt);
          }
        }
        setActiveGestureStroke({
          ...liveGestureStrokeRef.current,
          points: [...liveGestureStrokeRef.current.points],
        });
      } else if (liveGestureStrokeRef.current) {
        addStrokeToPage(currentIndexRef.current, liveGestureStrokeRef.current);
        liveGestureStrokeRef.current = null;
        setActiveGestureStroke(null);
      }

      // 2. Pinch zoom & pan
      if (frame.pinch?.active) {
        const { center, normalizedDistance } = frame.pinch;
        if (!pinchAnchorRef.current) {
          const initialZoom =
            zoomRef.current <= 1.05 ? 1.6 : zoomRef.current;
          if (initialZoom !== zoomRef.current) {
            setZoom(initialZoom);
          }
          pinchAnchorRef.current = {
            handX: center.x,
            handY: center.y,
            startDist: normalizedDistance,
            startZoom: initialZoom,
            startPanX: panRef.current.x,
            startPanY: panRef.current.y,
            startedAt: performance.now(),
          };
        } else {
          const anchor = pinchAnchorRef.current;
          const dx = center.x - anchor.handX;
          const dy = center.y - anchor.handY;
          setPan({
            x: anchor.startPanX + dx * stageSizeRef.current.width * 1.25,
            y: anchor.startPanY + dy * stageSizeRef.current.height * 1.25,
          });

          const distDelta = normalizedDistance - anchor.startDist;
          if (Math.abs(distDelta) > 0.055) {
            const nextZoom = Math.max(
              0.75,
              Math.min(MAX_ZOOM, Number((anchor.startZoom + distDelta * 3.2).toFixed(2))),
            );
            setZoom(nextZoom);
          }
        }
      } else {
        if (
          pinchAnchorRef.current &&
          activePage.type === 'video' &&
          performance.now() - pinchAnchorRef.current.startedAt < 450
        ) {
          toggleVideoPlay();
        }
        pinchAnchorRef.current = null;
      }
    },
    [activePage.type, addStrokeToPage, strokeColor, toggleVideoPlay],
  );

  const {
    isActive: gestureActive,
    isInitializing: gestureInitializing,
    error: gestureError,
    frameResult,
    stream,
    start: startGestures,
    stop: stopGestures,
  } = useHandGestureEngine({
    settings,
    onGestureEvent: handleGestureEvent,
    onFrame: handleGestureFrame,
  });

  const handleToggleGestureControl = () => {
    if (gestureActive) {
      stopGestures();
      setShowCameraPreview(false);
    } else {
      // Privacy requirement: camera preview is off by default when pressing Start
      setShowCameraPreview(false);
      void startGestures();
    }
  };

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (viewerRef.current ?? document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted environments
    }
  }, []);

  const openPresenterWindow = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'presenter');
    const popup = window.open(
      url.toString(),
      'GestureDeckPresenter',
      'width=1240,height=780,menubar=no,toolbar=no,location=no',
    );
    if (!popup) {
      showToast('Pop-up blocked: allow pop-ups to open Presenter View');
    }
  }, [showToast]);

  // Reset state & initialize merged speaker notes (PPTX notes + saved edits) on deck load
  useEffect(() => {
    setCurrentIndex(0);
    setJumpInput('1');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setAnnotationsByPage({});
    setActiveGestureStroke(null);
    liveGestureStrokeRef.current = null;
    setMouseDrawMode(false);
    setVideoPlaying(false);
    setElapsedSeconds(0);
    setTimerRunning(false);

    const saved = loadSavedDeckNotes(deck.fileName);
    const merged: Record<number, string> = {};
    for (const p of deck.pages) {
      merged[p.index] = saved[p.index] ?? p.speakerNotes ?? '';
    }
    setNotesByPage(merged);
  }, [deck.id, deck.fileName, deck.pages]);

  // BroadcastChannel synchronization with second-window Presenter View
  const latestSyncRef = useRef({
    deckId: deck.id,
    fileName: deck.fileName,
    kind: deck.kind,
    currentIndex,
    pages: syncPages,
    notesByPage,
    pdfBlobUrl: deck.pdfBlobUrl,
    elapsedSeconds,
    timerRunning,
    gestureActive,
    gestureStatus: frameResult.statusLabel,
  });
  latestSyncRef.current = {
    deckId: deck.id,
    fileName: deck.fileName,
    kind: deck.kind,
    currentIndex,
    pages: syncPages,
    notesByPage,
    pdfBlobUrl: deck.pdfBlobUrl,
    elapsedSeconds,
    timerRunning,
    gestureActive,
    gestureStatus: frameResult.statusLabel,
  };

  useEffect(() => {
    const channel = createPresenterChannel();
    presenterChannelRef.current = channel;
    if (!channel) return;

    channel.onmessage = (event: MessageEvent<PresenterMessage>) => {
      const msg = event.data;
      if (!msg) return;
      switch (msg.type) {
        case 'REQUEST_SYNC':
          channel.postMessage({
            type: 'SYNC_STATE',
            payload: latestSyncRef.current,
          } satisfies PresenterMessage);
          break;
        case 'CMD_NEXT':
          goNext();
          break;
        case 'CMD_PREV':
          goPrev();
          break;
        case 'CMD_GOTO':
          goToIndex(msg.index);
          break;
        case 'CMD_TOGGLE_TIMER':
          setTimerRunning((p) => !p);
          break;
        case 'CMD_RESET_TIMER':
          setElapsedSeconds(0);
          setTimerRunning(false);
          break;
        case 'CMD_UPDATE_NOTES':
          updatePageNote(msg.pageIndex, msg.text);
          break;
        default:
          break;
      }
    };

    return () => {
      channel.close();
      presenterChannelRef.current = null;
    };
  }, [goNext, goPrev, goToIndex, updatePageNote]);

  useEffect(() => {
    presenterChannelRef.current?.postMessage({
      type: 'SYNC_STATE',
      payload: latestSyncRef.current,
    } satisfies PresenterMessage);
  }, [
    deck.id,
    currentIndex,
    notesByPage,
    elapsedSeconds,
    timerRunning,
    gestureActive,
    frameResult.statusLabel,
  ]);

  // Track stage dimensions for crisp PDF rendering & annotation canvas
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const updateSize = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [showNotes, showThumbnails, isFullscreen]);

  // Sync fullscreen status
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        setToolbarRevealed(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard fallback for every gesture & presenter control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if (isEditingInput) {
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
          e.preventDefault();
          goNext();
          break;
        case ' ':
          e.preventDefault();
          if (activePage.type === 'video') {
            toggleVideoPlay();
          } else {
            goNext();
          }
          break;
        case 'k':
        case 'K':
          if (activePage.type === 'video') {
            e.preventDefault();
            toggleVideoPlay();
          }
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault();
          goPrev();
          break;
        case 'Home':
          e.preventDefault();
          goToIndex(0);
          break;
        case 'End':
          e.preventDefault();
          goToIndex(totalPages - 1);
          break;
        case '+':
        case '=':
          e.preventDefault();
          zoomIn();
          break;
        case '-':
        case '_':
          e.preventDefault();
          zoomOut();
          break;
        case '0':
          e.preventDefault();
          resetZoom();
          break;
        case 'd':
        case 'D':
          e.preventDefault();
          setMouseDrawMode((prev) => !prev);
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          clearCurrentAnnotations();
          break;
        case 't':
        case 'T':
          e.preventDefault();
          setTimerRunning((prev) => !prev);
          break;
        case 'n':
        case 'N':
          e.preventDefault();
          setShowNotes((prev) => !prev);
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          void toggleFullscreen();
          break;
        case 'Escape':
          if (mouseDrawMode) {
            setMouseDrawMode(false);
          } else if (document.fullscreenElement) {
            void document.exitFullscreen();
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePage.type,
    clearCurrentAnnotations,
    goNext,
    goPrev,
    goToIndex,
    mouseDrawMode,
    resetZoom,
    toggleFullscreen,
    toggleVideoPlay,
    totalPages,
    zoomIn,
    zoomOut,
  ]);

  const handleJumpSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(jumpInput, 10);
    if (!Number.isNaN(parsed)) {
      goToIndex(parsed - 1);
    } else {
      setJumpInput(String(currentIndex + 1));
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1 || mouseDrawMode) return;
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.pointerX;
    const dy = e.clientY - dragOriginRef.current.pointerY;
    setPan({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
  };

  const showControlBar = !isFullscreen || toolbarRevealed;
  const currentStrokes = annotationsByPage[currentIndex] ?? [];
  const currentNoteText = notesByPage[currentIndex] ?? activePage.speakerNotes ?? '';

  return (
    <div
      ref={viewerRef}
      className={`gd-viewer ${isFullscreen ? 'gd-viewer-fullscreen' : ''}`}
      onMouseMove={(e) => {
        if (isFullscreen) {
          setToolbarRevealed(e.clientY <= 60);
        }
      }}
    >
      <header
        className={`gd-control-bar ${showControlBar ? 'gd-control-bar-visible' : 'gd-control-bar-hidden'}`}
      >
        <div className="gd-bar-left">
          <span className="gd-logo-mini">GD</span>
          <span className="gd-doc-title" title={deck.fileName}>
            {deck.fileName}
          </span>
          <span className="gd-doc-kind-pill">{deck.kind.toUpperCase()}</span>
        </div>

        <div className="gd-bar-center">
          <button
            type="button"
            className="gd-icon-btn"
            onClick={goPrev}
            disabled={currentIndex === 0}
            title="Previous page (Left Arrow)"
            aria-label="Previous page"
          >
            <ChevronLeft size={18} />
          </button>

          <form className="gd-page-jump" onSubmit={handleJumpSubmit}>
            <input
              type="text"
              inputMode="numeric"
              aria-label="Jump to page"
              className="gd-jump-input"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onBlur={() => setJumpInput(String(currentIndex + 1))}
            />
            <span className="gd-page-total">/ {totalPages}</span>
          </form>

          <button
            type="button"
            className="gd-icon-btn"
            onClick={goNext}
            disabled={currentIndex >= totalPages - 1}
            title="Next page (Right Arrow / Space)"
            aria-label="Next page"
          >
            <ChevronRight size={18} />
          </button>

          {activePage.type === 'video' && (
            <button
              type="button"
              className="gd-icon-btn"
              onClick={toggleVideoPlay}
              title="Play / Pause video (Space / K)"
              aria-label="Play or pause video"
            >
              {videoPlaying ? <Pause size={16} /> : <Play size={16} />}
            </button>
          )}
        </div>

        <div className="gd-bar-right">
          {/* Elapsed Timer Pill */}
          <button
            type="button"
            className={`gd-pill-btn ${timerRunning ? 'gd-pill-btn-active' : ''}`}
            onClick={() => setTimerRunning((p) => !p)}
            title="Toggle elapsed timer (T or Thumbs Up)"
          >
            <Clock size={14} />
            <span>{formatElapsedTime(elapsedSeconds)}</span>
          </button>

          {/* Gesture Control & Camera Preview */}
          <button
            type="button"
            className={`gd-pill-btn ${gestureActive ? 'gd-pill-btn-active' : ''}`}
            onClick={handleToggleGestureControl}
            disabled={gestureInitializing}
            title="Start or stop local MediaPipe gesture control (no video leaves your device)"
          >
            <Hand size={15} />
            <span>
              {gestureInitializing
                ? 'Starting…'
                : gestureActive
                  ? 'Gesture On'
                  : 'Start Gestures'}
            </span>
          </button>

          {gestureActive && (
            <button
              type="button"
              className={`gd-icon-btn ${showCameraPreview ? 'gd-icon-btn-active' : ''}`}
              onClick={() => setShowCameraPreview((p) => !p)}
              title={showCameraPreview ? 'Hide camera preview' : 'Show camera preview'}
              aria-label="Toggle camera preview"
            >
              {showCameraPreview ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          )}

          <button
            type="button"
            className="gd-icon-btn"
            onClick={() => {
              if (gestureActive) {
                stopGestures();
                setShowCameraPreview(false);
              }
              onOpenCalibration();
            }}
            title="Calibration & Gesture Settings"
            aria-label="Calibration and settings"
          >
            <Sliders size={16} />
          </button>

          <div className="gd-bar-divider" />

          {/* Annotation & Blackout */}
          <button
            type="button"
            className={`gd-icon-btn ${mouseDrawMode ? 'gd-icon-btn-active' : ''}`}
            onClick={() => setMouseDrawMode((p) => !p)}
            title="Toggle draw mode (D)"
            aria-label="Toggle draw mode"
          >
            <Pencil size={16} />
          </button>

          {(mouseDrawMode || frameResult.pose === 'draw') && (
            <div className="gd-color-swatches" aria-label="Annotation color">
              {ANNOTATION_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`gd-swatch ${strokeColor === c.value ? 'gd-swatch-active' : ''}`}
                  style={{ backgroundColor: c.value }}
                  onClick={() => setStrokeColor(c.value)}
                  title={`${c.label} ink`}
                  aria-label={`${c.label} ink`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            className="gd-icon-btn"
            onClick={clearCurrentAnnotations}
            disabled={currentStrokes.length === 0 && !activeGestureStroke}
            title="Clear annotations on current page (C or Hold Fist 1s)"
            aria-label="Clear page annotations"
          >
            <Eraser size={16} />
          </button>

          <div className="gd-bar-divider" />

          {/* Presenter UI toggles */}
          <button
            type="button"
            className={`gd-icon-btn ${showThumbnails ? 'gd-icon-btn-active' : ''}`}
            onClick={() => setShowThumbnails((p) => !p)}
            title="Toggle thumbnail strip"
            aria-label="Toggle thumbnail strip"
          >
            <LayoutGrid size={16} />
          </button>

          <button
            type="button"
            className={`gd-icon-btn ${showNotes ? 'gd-icon-btn-active' : ''}`}
            onClick={() => setShowNotes((p) => !p)}
            title="Toggle speaker notes panel (N)"
            aria-label="Toggle speaker notes"
          >
            <StickyNote size={16} />
          </button>

          <button
            type="button"
            className="gd-icon-btn"
            onClick={openPresenterWindow}
            title="Open second-window Presenter View"
            aria-label="Open second-window Presenter View"
          >
            <ExternalLink size={16} />
          </button>

          <div className="gd-bar-divider" />

          {/* Zoom Controls */}
          <button
            type="button"
            className="gd-icon-btn"
            onClick={zoomOut}
            disabled={zoom <= MIN_ZOOM}
            title="Zoom out (-)"
            aria-label="Zoom out"
          >
            <ZoomOut size={16} />
          </button>
          <span className="gd-zoom-readout">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="gd-icon-btn"
            onClick={zoomIn}
            disabled={zoom >= MAX_ZOOM}
            title="Zoom in (+)"
            aria-label="Zoom in"
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            className="gd-icon-btn"
            onClick={resetZoom}
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            title="Reset zoom & pan (0)"
            aria-label="Reset zoom and pan"
          >
            <RotateCcw size={15} />
          </button>

          <div className="gd-bar-divider" />

          <button
            type="button"
            className="gd-icon-btn"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Present fullscreen (F)'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Present fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>

          <button
            type="button"
            className="gd-icon-btn gd-btn-close"
            onClick={() => {
              stopGestures();
              if (document.fullscreenElement) {
                void document.exitFullscreen();
              }
              onCloseDeck();
            }}
            title="Close document"
            aria-label="Close document"
          >
            <X size={17} />
          </button>
        </div>
      </header>

      <div className="gd-workspace-body">
        <div className="gd-main-column">
          <div
            ref={stageRef}
            className={`gd-stage ${zoom > 1 && !mouseDrawMode ? 'gd-stage-pannable' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <div
              className="gd-stage-content"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px)`,
              }}
            >
              {activePage.type === 'pdf' && deck.pdfDocument && (
                <PdfPageCanvas
                  pdfDocument={deck.pdfDocument}
                  pageNumber={activePage.pageNumber}
                  zoom={zoom}
                  containerWidth={stageSize.width}
                  containerHeight={stageSize.height}
                />
              )}

              {activePage.type === 'image' && activePage.imageUrl && (
                <div
                  className="gd-image-frame"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <img
                    src={activePage.imageUrl}
                    alt={activePage.imageAlt ?? activePage.label}
                    className="gd-image-asset"
                    draggable={false}
                  />
                </div>
              )}

              {activePage.type === 'html' &&
                activePage.sanitizedHtml !== undefined && (
                  <div
                    className="gd-doc-card"
                    style={{ transform: `scale(${zoom})` }}
                  >
                    <IsolatedHtmlPage
                      html={activePage.sanitizedHtml}
                      isolateStyles={activePage.isolateStyles}
                    />
                  </div>
                )}

              {activePage.type === 'text' && activePage.plainText !== undefined && (
                <div
                  className="gd-doc-card gd-text-card"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <pre className="gd-plain-text">{activePage.plainText}</pre>
                </div>
              )}

              {activePage.type === 'video' && activePage.videoUrl && (
                <div
                  className="gd-video-frame"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <video
                    ref={videoElRef}
                    src={activePage.videoUrl}
                    controls
                    playsInline
                    className="gd-video-asset"
                    onPlay={() => setVideoPlaying(true)}
                    onPause={() => setVideoPlaying(false)}
                  />
                </div>
              )}
            </div>

            <AnnotationCanvas
              strokes={currentStrokes}
              activeGestureStroke={activeGestureStroke}
              mouseDrawEnabled={mouseDrawMode}
              strokeColor={strokeColor}
              width={stageSize.width}
              height={stageSize.height}
              onAddStroke={(stroke) => addStrokeToPage(currentIndex, stroke)}
            />

            {frameResult.pose === 'laser' && frameResult.pointer && (
              <div
                className="gd-laser-dot"
                style={{
                  left: `${frameResult.pointer.x * 100}%`,
                  top: `${frameResult.pointer.y * 100}%`,
                }}
                aria-hidden="true"
              />
            )}

            {(gestureActive || gestureError || toastMessage) && (
              <div className="gd-gesture-hud">
                {gestureError && (
                  <div className="gd-hud-pill gd-hud-error" role="alert">
                    <AlertTriangle size={14} />
                    <span>{gestureError}</span>
                  </div>
                )}

                {gestureActive && (
                  <div
                    className={`gd-hud-pill ${frameResult.handVisible ? 'gd-hud-ok' : 'gd-hud-warn'}`}
                  >
                    <Camera size={14} />
                    <span>
                      {frameResult.handVisible
                        ? frameResult.statusLabel
                        : 'Gesture ON · Hand not visible'}
                    </span>
                    {frameResult.holdProgress && (
                      <span className="gd-hold-bar">
                        <span
                          className="gd-hold-fill"
                          style={{
                            width: `${Math.round(frameResult.holdProgress.progress * 100)}%`,
                          }}
                        />
                      </span>
                    )}
                  </div>
                )}

                {gestureActive && (
                  <div className="gd-hud-pill gd-hud-privacy">
                    <ShieldCheck size={13} />
                    <span>Local webcam only</span>
                  </div>
                )}

                {toastMessage && (
                  <div className="gd-hud-pill gd-hud-info">{toastMessage}</div>
                )}
              </div>
            )}

            {gestureActive && showCameraPreview && (
              <CameraOverlay
                stream={stream}
                frameResult={frameResult}
                mirror={settings.mirrorCamera}
                showLandmarks={showLandmarks}
                onToggleLandmarks={() => setShowLandmarks((p) => !p)}
                onHidePreview={() => setShowCameraPreview(false)}
              />
            )}

            {!isFullscreen && (
              <div className="gd-stage-hint">
                <span>{activePage.label}</span>
                <span>·</span>
                <span>
                  ←/→ nav · D draw · C clear · T timer · N notes · F fullscreen
                </span>
              </div>
            )}
          </div>

          {!isFullscreen && showThumbnails && (
            <ThumbnailStrip
              deck={deck}
              currentIndex={currentIndex}
              onSelectPage={goToIndex}
            />
          )}
        </div>

        {!isFullscreen && showNotes && (
          <NotesPanel
            pageNumber={activePage.pageNumber}
            pageLabel={activePage.label}
            noteText={currentNoteText}
            onChangeNote={(text) => updatePageNote(currentIndex, text)}
            elapsedSeconds={elapsedSeconds}
            timerRunning={timerRunning}
            onToggleTimer={() => setTimerRunning((p) => !p)}
            onResetTimer={() => {
              setElapsedSeconds(0);
              setTimerRunning(false);
            }}
          />
        )}
      </div>
    </div>
  );
}
