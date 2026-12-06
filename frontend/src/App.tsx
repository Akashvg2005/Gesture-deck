import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import {
  ANNOTATION_COLORS,
  type AnnotationStroke,
  DRAWING_TOOL_PRESETS,
  type DrawingToolId,
  type NormalizedPoint,
} from './annotations/types';
import { AnnotationLayer } from './components/AnnotationLayer/AnnotationLayer';
import { DrawingToolkit } from './components/DrawingToolkit/DrawingToolkit';
import { eraseStrokesAtPoint } from './components/AnnotationLayer/hitTestStroke';
import { CinematicNotesPanel } from './components/CinematicNotesPanel/CinematicNotesPanel';
import { CinematicPresenter } from './components/CinematicPresenter/CinematicPresenter';
import { CinematicThumbnails } from './components/CinematicThumbnails/CinematicThumbnails';
import { ControlPill } from './components/ControlPill/ControlPill';
import {
  GestureChip,
  type GestureChipLabel,
} from './components/GestureChip/GestureChip';
import { GestureReticle } from './components/GestureReticle/GestureReticle';
import { SettingsPage } from './components/SettingsPage/SettingsPage';
import { SetupGuide } from './components/SetupGuide/SetupGuide';
import { Stage } from './components/Stage/Stage';
import { TrainingPage } from './components/TrainingPage/TrainingPage';
import { WelcomeStage } from './components/WelcomeStage/WelcomeStage';
import { useHandGestureEngine } from './gesture/useHandGestureEngine';
import { ACCEPT_FILE_ATTRIBUTE, loadDocument } from './loaders';
import {
  createDemoDeck,
  createSignBridgeSampleDeck,
} from './loaders/demoDeck';
import { createPresenterChannel, type PresenterMessage } from './presenter/presenterSync';
import {
  loadConverterUrl,
  loadGestureSettings,
  loadSavedDeckNotes,
  saveConverterUrl,
  saveDeckNotes,
  saveGestureSettings,
} from './settings/storage';
import { DocumentLoadError, type DeckDocument } from './types/document';
import type {
  GestureEvent,
  GestureFrameResult,
  GesturePose,
  GestureSettings,
} from './types/gesture';

const IDLE_HIDE_MS = 2500;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.5;
const ZOOM_STEP = 0.15;

export function App() {
  const isPresenterMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'presenter';

  if (isPresenterMode) {
    return <CinematicPresenter />;
  }

  return <StageApplication />;
}

function StageApplication() {
  const appRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const presenterChannelRef = useRef<BroadcastChannel | null>(null);

  const [deck, setDeck] = useState<DeckDocument | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [letterbox, setLetterbox] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pillVisible, setPillVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const [thumbnailsOpen, setThumbnailsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [eraserMode, setEraserMode] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawingToolId>('pen');
  const [strokeColor, setStrokeColor] = useState<string>(
    ANNOTATION_COLORS[0].value,
  );
  const [sizeScale, setSizeScale] = useState<number>(1);
  const [screenMode, setScreenMode] = useState<
    'main' | 'setup' | 'settings' | 'training'
  >('main');
  const [returnMode, setReturnMode] = useState<
    'main' | 'setup' | 'training'
  >('main');
  const [welcomeEntered, setWelcomeEntered] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [notesByPage, setNotesByPage] = useState<Record<number, string>>({});
  const [annotationsByPage, setAnnotationsByPage] = useState<
    Record<number, AnnotationStroke[]>
  >({});
  const [activeGestureStroke, setActiveGestureStroke] =
    useState<AnnotationStroke | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [settings, setSettings] = useState(() => loadGestureSettings());
  const [converterUrl, setConverterUrl] = useState(() => loadConverterUrl());

  const handleUpdateSettings = useCallback((next: GestureSettings) => {
    setSettings(next);
    saveGestureSettings(next);
  }, []);

  const handleUpdateConverterUrl = useCallback((nextUrl: string) => {
    setConverterUrl(nextUrl);
    saveConverterUrl(nextUrl);
  }, []);

  const [chipState, setChipState] = useState<{
    label: GestureChipLabel | null;
    key: number;
  }>({ label: null, key: 0 });

  const [reticleState, setReticleState] = useState({
    x: 0.5,
    y: 0.5,
    visible: false,
    pinch: false,
    pointerMode: false,
    dwellProgress: 0,
    cooldownKey: 0,
  });

  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const strokeColorRef = useRef(strokeColor);
  strokeColorRef.current = strokeColor;
  const sizeScaleRef = useRef(sizeScale);
  sizeScaleRef.current = sizeScale;
  const lastPoseRef = useRef<GesturePose>('none');
  const liveGestureStrokeRef = useRef<AnnotationStroke | null>(null);
  const pinchAnchorRef = useRef<{
    handX: number;
    handY: number;
    startDist: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const twoHandAnchorRef = useRef<{
    startSpan: number;
    startZoom: number;
    startCenterX: number;
    startCenterY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const dwellRef = useRef<{
    target: HTMLElement | null;
    startTime: number;
    lastClickAt: number;
  }>({ target: null, startTime: 0, lastClickAt: -Infinity });

  const emitChip = useCallback((label: GestureChipLabel) => {
    setChipState((prev) => ({ label, key: prev.key + 1 }));
  }, []);

  const bumpCooldown = useCallback(() => {
    setReticleState((prev) => ({ ...prev, cooldownKey: prev.cooldownKey + 1 }));
  }, []);

  const scheduleIdleHide = useCallback(() => {
    setPillVisible(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setPillVisible(false);
    }, IDLE_HIDE_MS);
  }, []);

  useEffect(() => {
    scheduleIdleHide();
    const onWake = () => scheduleIdleHide();
    window.addEventListener('mousemove', onWake, { passive: true });
    window.addEventListener('pointerdown', onWake, { passive: true });
    window.addEventListener('touchstart', onWake, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onWake);
      window.removeEventListener('pointerdown', onWake);
      window.removeEventListener('touchstart', onWake);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, [scheduleIdleHide]);

  // Elapsed timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Initialize speaker notes on deck change
  useEffect(() => {
    if (!deck) {
      setNotesByPage({});
      return;
    }
    const saved = loadSavedDeckNotes(deck.fileName);
    const merged: Record<number, string> = {};
    for (const p of deck.pages) {
      merged[p.index] = saved[p.index] ?? p.speakerNotes ?? '';
    }
    setNotesByPage(merged);
  }, [deck]);

  const replaceDeck = useCallback(
    (nextDeck: DeckDocument | null, stayInCurrentScreen = false) => {
      setDeck((prev) => {
        prev?.dispose();
        return nextDeck;
      });
      setCurrentIndex(0);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setMenuOpen(false);
      setThumbnailsOpen(false);
      if (!stayInCurrentScreen) {
        setScreenMode('main');
      }
      setAnnotationsByPage({});
      setActiveGestureStroke(null);
      liveGestureStrokeRef.current = null;
      setErrorMessage(null);
    },
    [],
  );

  useEffect(() => {
    return () => {
      deck?.dispose();
    };
  }, [deck]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const totalPages = deck ? deck.pages.length : 0;

  const goToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(totalPages - 1, nextIdx));
      if (clamped !== currentIndexRef.current) {
        emitChip(clamped > currentIndexRef.current ? 'NEXT' : 'PREV');
        setCurrentIndex(clamped);
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    },
    [emitChip, totalPages],
  );

  const goNext = useCallback(() => {
    if (currentIndexRef.current < totalPages - 1) {
      emitChip('NEXT');
      setCurrentIndex((p) => Math.min(totalPages - 1, p + 1));
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [emitChip, totalPages]);

  const goPrev = useCallback(() => {
    if (currentIndexRef.current > 0) {
      emitChip('PREV');
      setCurrentIndex((p) => Math.max(0, p - 1));
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [emitChip]);

  const toggleLetterbox = useCallback(() => {
    setLetterbox((prev) => !prev);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (appRef.current ?? document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted environments
    }
  }, []);

  const updatePageNote = useCallback(
    (pageIndex: number, text: string) => {
      if (!deck) return;
      setNotesByPage((prev) => {
        const next = { ...prev, [pageIndex]: text };
        saveDeckNotes(deck.fileName, next);
        return next;
      });
    },
    [deck],
  );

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

  const clampPan = useCallback(
    (rawX: number, rawY: number, currentZoom: number) => {
      if (currentZoom <= 1.02) {
        return { x: 0, y: 0 };
      }
      const maxPanX = ((currentZoom - 1) * window.innerWidth) / 2 + 120;
      const maxPanY = ((currentZoom - 1) * window.innerHeight) / 2 + 100;
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, rawX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, rawY)),
      };
    },
    [],
  );

  const undoLastStroke = useCallback(() => {
    const idx = currentIndexRef.current;
    setAnnotationsByPage((prev) => {
      const existing = prev[idx];
      if (!existing || existing.length === 0) return prev;
      if (existing.length === 1) {
        const next = { ...prev };
        delete next[idx];
        return next;
      }
      return {
        ...prev,
        [idx]: existing.slice(0, -1),
      };
    });
  }, []);

  const clearCurrentAnnotations = useCallback(() => {
    const idx = currentIndexRef.current;
    setAnnotationsByPage((prev) => {
      if (!prev[idx] || prev[idx].length === 0) return prev;
      const next = { ...prev };
      delete next[idx];
      return next;
    });
    liveGestureStrokeRef.current = null;
    setActiveGestureStroke(null);
  }, []);

  const eraseCurrentAtPoint = useCallback((point: NormalizedPoint) => {
    const idx = currentIndexRef.current;
    setAnnotationsByPage((prev) => {
      const existing = prev[idx];
      if (!existing || existing.length === 0) return prev;
      const filtered = eraseStrokesAtPoint(existing, point);
      if (filtered.length === existing.length) return prev;
      return {
        ...prev,
        [idx]: filtered,
      };
    });
  }, []);

  const handleGestureEvent = useCallback(
    (ev: GestureEvent) => {
      scheduleIdleHide();
      switch (ev.action) {
        case 'next_page':
          goNext();
          bumpCooldown();
          break;
        case 'prev_page':
          goPrev();
          bumpCooldown();
          break;
        case 'toggle_thumbnails':
          setThumbnailsOpen((p) => !p);
          bumpCooldown();
          break;
        case 'clear_annotations':
          clearCurrentAnnotations();
          bumpCooldown();
          break;
        case 'toggle_timer':
          setTimerRunning((p) => !p);
          bumpCooldown();
          break;
        case 'stop_draw':
          if (liveGestureStrokeRef.current) {
            addStrokeToPage(currentIndexRef.current, liveGestureStrokeRef.current);
            liveGestureStrokeRef.current = null;
            setActiveGestureStroke(null);
          }
          break;
        default:
          break;
      }
    },
    [
      addStrokeToPage,
      bumpCooldown,
      clearCurrentAnnotations,
      goNext,
      goPrev,
      scheduleIdleHide,
    ],
  );

  const handleGestureFrame = useCallback(
    (frame: GestureFrameResult) => {
      if (!frame.handVisible || !frame.reticlePos) {
        setReticleState((prev) =>
          prev.visible
            ? {
                ...prev,
                visible: false,
                pinch: false,
                pointerMode: false,
                dwellProgress: 0,
              }
            : prev,
        );
        lastPoseRef.current = 'none';
        dwellRef.current.target = null;
        if (liveGestureStrokeRef.current) {
          addStrokeToPage(currentIndexRef.current, liveGestureStrokeRef.current);
          liveGestureStrokeRef.current = null;
          setActiveGestureStroke(null);
        }
        pinchAnchorRef.current = null;
        twoHandAnchorRef.current = null;
        return;
      }

      // Emit GestureChip on pose transitions
      if (frame.pose !== lastPoseRef.current) {
        if (frame.pose === 'laser') emitChip('POINT');
        else if (frame.pose === 'draw') emitChip('DRAW');
        else if (frame.pose === 'erase') emitChip('ERASE');
        else if (frame.twoHandZoom?.active) emitChip('ZOOM');
        lastPoseRef.current = frame.pose;
      }

      // Normal 1-finger Index Mouse Pointer: move cursor + dwell-click UI controls
      const isPointerMode = frame.pose === 'laser' && Boolean(frame.pointer);
      let dwellProgress = 0;

      if (isPointerMode) {
        if (frame.reticlePos.y > 0.78) {
          scheduleIdleHide();
        }
        const now = performance.now();
        const px = Math.max(
          0,
          Math.min(window.innerWidth - 1, frame.reticlePos.x * window.innerWidth),
        );
        const py = Math.max(
          0,
          Math.min(window.innerHeight - 1, frame.reticlePos.y * window.innerHeight),
        );
        const hit =
          typeof document.elementFromPoint === 'function'
            ? document.elementFromPoint(px, py)
            : null;
        const interactive = hit?.closest(
          'button:not(:disabled), [role="menuitem"], [role="button"], input, a',
        ) as HTMLElement | null;

        if (interactive) {
          scheduleIdleHide();
          if (dwellRef.current.target !== interactive) {
            dwellRef.current.target = interactive;
            dwellRef.current.startTime = now;
          } else if (now - dwellRef.current.lastClickAt >= 1200) {
            const elapsed = now - dwellRef.current.startTime;
            dwellProgress = Math.min(1, elapsed / 850);
            if (elapsed >= 850) {
              dwellRef.current.lastClickAt = now;
              dwellRef.current.startTime = now;
              interactive.click();
              bumpCooldown();
              dwellProgress = 0;
            }
          }
        } else {
          dwellRef.current.target = null;
        }
      } else {
        dwellRef.current.target = null;
      }

      setReticleState((prev) => ({
        ...prev,
        x: frame.reticlePos!.x,
        y: frame.reticlePos!.y,
        visible: true,
        pinch: frame.pose === 'pinch',
        pointerMode: isPointerMode,
        dwellProgress,
      }));

      // Catmull-Rom air drawing (respects sidebar toolkit preset, color & stroke scale)
      if (frame.pose === 'draw' && frame.pointer) {
        const pt = {
          x: Math.max(0, Math.min(1, frame.pointer.x)),
          y: Math.max(0, Math.min(1, frame.pointer.y)),
        };
        const selectedTool = activeToolRef.current;
        if (selectedTool === 'eraser') {
          if (liveGestureStrokeRef.current) {
            addStrokeToPage(currentIndexRef.current, liveGestureStrokeRef.current);
            liveGestureStrokeRef.current = null;
            setActiveGestureStroke(null);
          }
          eraseCurrentAtPoint(pt);
        } else {
          const preset = DRAWING_TOOL_PRESETS[selectedTool];
          if (!liveGestureStrokeRef.current) {
            liveGestureStrokeRef.current = {
              id: crypto.randomUUID(),
              tool: selectedTool,
              color: strokeColorRef.current,
              width: Number((preset.baseWidth * sizeScaleRef.current).toFixed(2)),
              opacity: preset.opacity,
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
        }
      } else if (liveGestureStrokeRef.current) {
        addStrokeToPage(currentIndexRef.current, liveGestureStrokeRef.current);
        liveGestureStrokeRef.current = null;
        setActiveGestureStroke(null);
      }

      // Selective Air Eraser (3 fingers up)
      if (frame.pose === 'erase' && frame.pointer) {
        eraseCurrentAtPoint({
          x: Math.max(0, Math.min(1, frame.pointer.x)),
          y: Math.max(0, Math.min(1, frame.pointer.y)),
        });
      }

      // Two-hand pinch spread/contract zoom + midpoint pan (takes priority over 1-hand pinch)
      if (frame.twoHandZoom?.active) {
        pinchAnchorRef.current = null;
        const { center, span } = frame.twoHandZoom;
        if (!twoHandAnchorRef.current) {
          twoHandAnchorRef.current = {
            startSpan: Math.max(0.06, span),
            startZoom: zoomRef.current,
            startCenterX: center.x,
            startCenterY: center.y,
            startPanX: panRef.current.x,
            startPanY: panRef.current.y,
          };
          emitChip('ZOOM');
        } else {
          const anchor = twoHandAnchorRef.current;
          const ratio = span / anchor.startSpan;
          const nextZoom = Math.max(
            MIN_ZOOM,
            Math.min(MAX_ZOOM, Number((anchor.startZoom * ratio).toFixed(2))),
          );
          setZoom(nextZoom);
          const dx = center.x - anchor.startCenterX;
          const dy = center.y - anchor.startCenterY;
          setPan(
            clampPan(
              anchor.startPanX + dx * window.innerWidth * 0.9,
              anchor.startPanY + dy * window.innerHeight * 0.9,
              nextZoom,
            ),
          );
        }
      } else {
        twoHandAnchorRef.current = null;

        // Single-hand Pinch pans smoothly once zoomed in (two-hand spread controls zoom)
        if (frame.pinch?.active && zoomRef.current > 1.05) {
          const { center, normalizedDistance } = frame.pinch;
          if (!pinchAnchorRef.current) {
            pinchAnchorRef.current = {
              handX: center.x,
              handY: center.y,
              startDist: normalizedDistance,
              startZoom: zoomRef.current,
              startPanX: panRef.current.x,
              startPanY: panRef.current.y,
            };
          } else {
            const anchor = pinchAnchorRef.current;
            const dx = center.x - anchor.handX;
            const dy = center.y - anchor.handY;
            setPan(
              clampPan(
                anchor.startPanX + dx * window.innerWidth * 1.15,
                anchor.startPanY + dy * window.innerHeight * 1.15,
                zoomRef.current,
              ),
            );
          }
        } else {
          pinchAnchorRef.current = null;
        }
      }
    },
    [addStrokeToPage, bumpCooldown, clampPan, emitChip, eraseCurrentAtPoint, scheduleIdleHide],
  );

  const {
    isActive: gestureActive,
    isInitializing: gestureInitializing,
    error: gestureError,
    frameResult,
    start: startGestures,
    stop: stopGestures,
  } = useHandGestureEngine({
    settings,
    onGestureEvent: handleGestureEvent,
    onFrame: handleGestureFrame,
  });

  useEffect(() => {
    if (gestureError) {
      setErrorMessage(gestureError);
    }
  }, [gestureError]);

  const toggleGestures = useCallback(() => {
    if (gestureActive) {
      stopGestures();
      setReticleState((prev) => ({ ...prev, visible: false, pinch: false }));
    } else {
      setErrorMessage(null);
      void startGestures();
    }
  }, [gestureActive, startGestures, stopGestures]);

  const openPresenterWindow = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'presenter');
    const popup = window.open(
      url.toString(),
      'GestureDeckPresenter',
      'width=1280,height=780,menubar=no,toolbar=no,location=no',
    );
    if (!popup) {
      setErrorMessage('Pop-up blocked: allow pop-ups to open Presenter View.');
    }
  }, []);

  const syncPages = useMemo(
    () =>
      (deck?.pages ?? []).map((p) => ({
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
    [deck],
  );

  const latestSyncRef = useRef({
    deckId: deck?.id ?? '',
    fileName: deck?.fileName ?? '',
    kind: deck?.kind ?? ('markdown' as const),
    currentIndex,
    pages: syncPages,
    notesByPage,
    pdfBlobUrl: deck?.pdfBlobUrl,
    elapsedSeconds,
    timerRunning,
    gestureActive,
    gestureStatus: frameResult.statusLabel,
  });
  latestSyncRef.current = {
    deckId: deck?.id ?? '',
    fileName: deck?.fileName ?? '',
    kind: deck?.kind ?? ('markdown' as const),
    currentIndex,
    pages: syncPages,
    notesByPage,
    pdfBlobUrl: deck?.pdfBlobUrl,
    elapsedSeconds,
    timerRunning,
    gestureActive,
    gestureStatus: frameResult.statusLabel,
  };

  // BroadcastChannel Presenter View Sync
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
    if (!deck) return;
    presenterChannelRef.current?.postMessage({
      type: 'SYNC_STATE',
      payload: latestSyncRef.current,
    } satisfies PresenterMessage);
  }, [
    deck,
    currentIndex,
    notesByPage,
    elapsedSeconds,
    timerRunning,
    gestureActive,
    frameResult.statusLabel,
  ]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const loaded = await loadDocument(file, {
          splitMarkdownSlides: true,
          converterUrl,
        });
        replaceDeck(loaded, screenMode === 'training');
      } catch (err) {
        if (err instanceof DocumentLoadError) {
          setErrorMessage(err.message);
        } else if (err instanceof Error) {
          setErrorMessage(`Could not open "${file.name}": ${err.message}`);
        } else {
          setErrorMessage(`Could not open "${file.name}".`);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [converterUrl, replaceDeck, screenMode],
  );

  // Global keyboard fallback (active when deck is open on main stage)
  useEffect(() => {
    if (!deck || screenMode !== 'main') return;
    const onKeyDown = (e: KeyboardEvent) => {
      scheduleIdleHide();

      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        if (e.key === 'Escape') {
          target.blur();
        }
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
          e.preventDefault();
          goNext();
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
          setZoom((p) => Math.min(MAX_ZOOM, Number((p + ZOOM_STEP).toFixed(2))));
          break;
        case '-':
        case '_':
          e.preventDefault();
          setZoom((p) => {
            const next = Math.max(MIN_ZOOM, Number((p - ZOOM_STEP).toFixed(2)));
            if (next <= 1) setPan({ x: 0, y: 0 });
            return next;
          });
          break;
        case '0':
          e.preventDefault();
          setZoom(1);
          setPan({ x: 0, y: 0 });
          break;
        case 't':
        case 'T':
          e.preventDefault();
          setThumbnailsOpen((p) => !p);
          break;
        case 'n':
        case 'N':
          e.preventDefault();
          setNotesOpen((p) => !p);
          break;
        case 'p':
        case 'P':
          e.preventDefault();
          openPresenterWindow();
          break;
        case 'g':
        case 'G':
          e.preventDefault();
          toggleGestures();
          break;
        case 'd':
        case 'D':
          e.preventDefault();
          setEraserMode(false);
          setToolkitOpen(true);
          setDrawMode((p) => !p);
          break;
        case 'e':
        case 'E':
          e.preventDefault();
          setDrawMode(false);
          setActiveTool('eraser');
          setToolkitOpen(true);
          setEraserMode((p) => !p);
          break;
        case 'k':
        case 'K':
          e.preventDefault();
          setToolkitOpen((p) => !p);
          break;
        case 'z':
        case 'Z':
          e.preventDefault();
          undoLastStroke();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          clearCurrentAnnotations();
          break;
        case 'l':
        case 'L':
          e.preventDefault();
          toggleLetterbox();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          void toggleFullscreen();
          break;
        case 'Escape':
          if (menuOpen) {
            setMenuOpen(false);
          } else if (thumbnailsOpen) {
            setThumbnailsOpen(false);
          } else if (drawMode || eraserMode) {
            setDrawMode(false);
            setEraserMode(false);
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
    clearCurrentAnnotations,
    deck,
    drawMode,
    eraserMode,
    goNext,
    goPrev,
    goToIndex,
    menuOpen,
    openPresenterWindow,
    scheduleIdleHide,
    screenMode,
    thumbnailsOpen,
    toggleFullscreen,
    toggleGestures,
    toggleLetterbox,
    totalPages,
    undoLastStroke,
  ]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const openTrainingScreen = useCallback(() => {
    if (gestureActive) {
      stopGestures();
    }
    setReticleState((prev) => ({ ...prev, visible: false, pinch: false }));
    if (!deck) {
      replaceDeck(createSignBridgeSampleDeck(), true);
    }
    setScreenMode('training');
  }, [deck, gestureActive, replaceDeck, stopGestures]);

  const openSettingsScreen = useCallback(
    (from: 'main' | 'setup' | 'training') => {
      if (gestureActive) {
        stopGestures();
      }
      setReticleState((prev) => ({ ...prev, visible: false, pinch: false }));
      setReturnMode(from);
      setScreenMode('settings');
    },
    [gestureActive, stopGestures],
  );

  const activePage = deck?.pages[currentIndex] ?? deck?.pages[0];
  const currentNote = notesByPage[currentIndex] ?? activePage?.speakerNotes ?? '';
  const currentStrokes = annotationsByPage[currentIndex] ?? [];

  return (
    <div
      ref={appRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_FILE_ATTRIBUTE}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleFileSelected(file);
          }
          e.target.value = '';
        }}
      />

      {screenMode === 'settings' ? (
        <SettingsPage
          settings={settings}
          converterUrl={converterUrl}
          onUpdateSettings={handleUpdateSettings}
          onUpdateConverterUrl={handleUpdateConverterUrl}
          onBack={() => setScreenMode(returnMode)}
          onOpenTraining={openTrainingScreen}
        />
      ) : screenMode === 'training' && deck ? (
        <TrainingPage
          deck={deck}
          settings={settings}
          isLoading={isLoading}
          errorMessage={errorMessage}
          onUploadDocument={() => fileInputRef.current?.click()}
          onDropDocument={(file) => void handleFileSelected(file)}
          onLoadSignBridgeSample={() =>
            replaceDeck(createSignBridgeSampleDeck(), true)
          }
          onOpenSettings={() => openSettingsScreen('training')}
          onLaunchStage={() => setScreenMode('main')}
          onBack={() => setScreenMode('main')}
        />
      ) : screenMode === 'setup' ? (
        <SetupGuide
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onBack={() => setScreenMode('main')}
          onStartSample={() => {
            if (!deck) {
              replaceDeck(createDemoDeck());
            } else {
              setScreenMode('main');
            }
          }}
          onOpenFile={() => fileInputRef.current?.click()}
          onOpenTraining={openTrainingScreen}
          onOpenSettings={() => openSettingsScreen('setup')}
        />
      ) : !deck ? (
        <WelcomeStage
          isLoading={isLoading}
          errorMessage={errorMessage}
          entered={welcomeEntered}
          onEnterWorkspace={() => setWelcomeEntered(true)}
          onExitWorkspace={() => setWelcomeEntered(false)}
          onOpenFile={() => fileInputRef.current?.click()}
          onLaunchSample={() => replaceDeck(createDemoDeck())}
          onOpenSetup={() => setScreenMode('setup')}
          onOpenTraining={openTrainingScreen}
          onOpenSettings={() => openSettingsScreen('main')}
          onFileDropped={(file) => void handleFileSelected(file)}
        />
      ) : (
        <Stage
          deck={deck}
          currentIndex={currentIndex}
          letterbox={letterbox}
          zoom={zoom}
          pan={pan}
          allowDragPan={!drawMode && !eraserMode}
          isLoading={isLoading}
          errorMessage={errorMessage}
          onPanChange={(next) => setPan(clampPan(next.x, next.y, zoomRef.current))}
          onWheelZoom={(deltaY) => {
            const factor = deltaY < 0 ? 1.12 : 0.89;
            setZoom((prev) => {
              const next = Math.max(
                MIN_ZOOM,
                Math.min(MAX_ZOOM, Number((prev * factor).toFixed(2))),
              );
              setPan((p) => clampPan(p.x, p.y, next));
              return next;
            });
          }}
          onZoomChange={(next) => {
            setZoom(next);
            setPan((p) => clampPan(p.x, p.y, next));
          }}
          onResetZoom={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          onPrevPage={goPrev}
          onNextPage={goNext}
        >
          <AnnotationLayer
            strokes={currentStrokes}
            activeGestureStroke={activeGestureStroke}
            mouseDrawEnabled={drawMode}
            eraserEnabled={eraserMode}
            activeTool={activeTool}
            strokeColor={strokeColor}
            sizeScale={sizeScale}
            onAddStroke={(stroke) => addStrokeToPage(currentIndex, stroke)}
            onEraseAtPoint={eraseCurrentAtPoint}
          />

          <GestureChip label={chipState.label} triggerKey={chipState.key} />

          <GestureReticle
            x={reticleState.x}
            y={reticleState.y}
            visible={reticleState.visible}
            pinch={reticleState.pinch}
            pointerMode={reticleState.pointerMode}
            dwellProgress={reticleState.dwellProgress}
            cooldownKey={reticleState.cooldownKey}
            cooldownMs={settings.cooldownMs}
          />

          <CinematicNotesPanel
            open={notesOpen}
            currentIndex={currentIndex}
            totalPages={totalPages}
            noteText={currentNote}
            onChangeNote={(text) => updatePageNote(currentIndex, text)}
          />

          <CinematicThumbnails
            open={thumbnailsOpen}
            deck={deck}
            currentIndex={currentIndex}
            onSelectPage={(idx) => {
              goToIndex(idx);
              setThumbnailsOpen(false);
            }}
          />

          <DrawingToolkit
            open={toolkitOpen}
            activeTool={activeTool}
            pointerDrawingActive={drawMode || eraserMode}
            strokeColor={strokeColor}
            sizeScale={sizeScale}
            canUndo={currentStrokes.length > 0}
            canClear={currentStrokes.length > 0}
            onSelectTool={(tool) => {
              setActiveTool(tool);
              if (tool === 'eraser') {
                setDrawMode(false);
                setEraserMode(true);
              } else {
                setEraserMode(false);
                setDrawMode(true);
              }
            }}
            onSelectColor={(color) => {
              setStrokeColor(color);
              if (activeTool === 'eraser') {
                setActiveTool('pen');
                setEraserMode(false);
                setDrawMode(true);
              }
            }}
            onSelectSizeScale={(scale) => setSizeScale(scale)}
            onUndo={undoLastStroke}
            onClear={clearCurrentAnnotations}
          />

          <ControlPill
            visible={pillVisible}
            currentIndex={currentIndex}
            totalPages={totalPages}
            elapsedSeconds={elapsedSeconds}
            timerRunning={timerRunning}
            letterbox={letterbox}
            isFullscreen={isFullscreen}
            thumbnailsOpen={thumbnailsOpen}
            notesOpen={notesOpen}
            toolkitOpen={toolkitOpen}
            drawMode={drawMode}
            eraserMode={eraserMode}
            gestureActive={gestureActive}
            gestureInitializing={gestureInitializing}
            menuOpen={menuOpen}
            onToggleMenu={() => setMenuOpen((prev) => !prev)}
            onCloseMenu={() => setMenuOpen(false)}
            onToggleTimer={() => setTimerRunning((prev) => !prev)}
            onResetTimer={() => {
              setElapsedSeconds(0);
              setTimerRunning(false);
            }}
            onPrevPage={goPrev}
            onNextPage={goNext}
            onOpenFile={() => fileInputRef.current?.click()}
            onLoadSample={() => replaceDeck(createDemoDeck())}
            onShowWelcome={() => {
              if (gestureActive) {
                stopGestures();
              }
              setReticleState((prev) => ({
                ...prev,
                visible: false,
                pinch: false,
              }));
              setWelcomeEntered(false);
              replaceDeck(null);
            }}
            onOpenSetup={() => {
              if (gestureActive) {
                stopGestures();
              }
              setReticleState((prev) => ({
                ...prev,
                visible: false,
                pinch: false,
              }));
              setScreenMode('setup');
            }}
            onOpenTraining={openTrainingScreen}
            onOpenSettings={() => openSettingsScreen('main')}
            onToggleThumbnails={() => setThumbnailsOpen((p) => !p)}
            onToggleNotes={() => setNotesOpen((p) => !p)}
            onOpenPresenter={openPresenterWindow}
            onToggleGestures={toggleGestures}
            onToggleToolkit={() => setToolkitOpen((p) => !p)}
            onToggleDrawMode={() => {
              setEraserMode(false);
              setToolkitOpen(true);
              setDrawMode((p) => !p);
            }}
            onToggleEraserMode={() => {
              setDrawMode(false);
              setActiveTool('eraser');
              setToolkitOpen(true);
              setEraserMode((p) => !p);
            }}
            onClearAnnotations={clearCurrentAnnotations}
            onToggleLetterbox={toggleLetterbox}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        </Stage>
      )}
    </div>
  );
}

export default App;
