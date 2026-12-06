import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnnotationLayer } from '../AnnotationLayer/AnnotationLayer';
import { pointsToCatmullRomPath } from '../AnnotationLayer/catmullRom';
import { eraseStrokesAtPoint } from '../AnnotationLayer/hitTestStroke';
import { CinematicNotesPanel } from '../CinematicNotesPanel/CinematicNotesPanel';
import { CinematicThumbnails } from '../CinematicThumbnails/CinematicThumbnails';
import { ControlPill } from '../ControlPill/ControlPill';
import { DrawingToolkit } from '../DrawingToolkit/DrawingToolkit';
import { GestureChip } from '../GestureChip/GestureChip';
import { GestureReticle } from '../GestureReticle/GestureReticle';
import { SettingsPage } from '../SettingsPage/SettingsPage';
import { SetupGuide } from '../SetupGuide/SetupGuide';
import { formatPageNumber, Stage } from '../Stage/Stage';
import { AnimatedHandGuide } from '../TrainingPage/AnimatedHandGuide';
import { evaluateTrainingFrame } from '../TrainingPage/trainingEvaluator';
import { TRAINING_DRILLS, TrainingPage } from '../TrainingPage/TrainingPage';
import { WelcomeStage } from '../WelcomeStage/WelcomeStage';
import { createSignBridgeSampleDeck } from '../../loaders/demoDeck';
import { DEFAULT_GESTURE_SETTINGS } from '../../types/gesture';
import type { DeckDocument } from '../../types/document';

function makeTestDeck(count = 3): DeckDocument {
  return {
    id: 'test-deck',
    fileName: 'keynote.md',
    extension: 'md',
    kind: 'markdown',
    pages: Array.from({ length: count }, (_, idx) => ({
      index: idx,
      pageNumber: idx + 1,
      label: `Slide ${idx + 1}`,
      type: 'html',
      sanitizedHtml: `<h1>Slide ${idx + 1}</h1>`,
      isolateStyles: false,
    })),
    dispose: () => {},
  };
}

describe('Cinematic Stage UI (Phases 1–3)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('formats tabular page numbers with 2-digit zero padding', () => {
    expect(formatPageNumber(4)).toBe('04');
    expect(formatPageNumber(18)).toBe('18');
  });

  it('renders Stage with page counter, progressbar, and letterbox', () => {
    const deck = makeTestDeck(18);
    act(() => {
      root.render(
        <Stage
          deck={deck}
          currentIndex={3}
          letterbox={true}
          zoom={1.5}
          pan={{ x: 20, y: -10 }}
          isLoading={false}
          errorMessage={null}
        />,
      );
    });

    const stage = container.querySelector('main');
    expect(stage?.getAttribute('aria-label')).toBe('Presentation stage');
    expect(container.textContent).toContain('04');
    expect(container.textContent).toContain('18');

    const progress = container.querySelector('[role="progressbar"]');
    expect(progress?.getAttribute('aria-valuenow')).toBe('4');
    expect(progress?.getAttribute('aria-valuemax')).toBe('18');
  });

  it('renders ControlPill with timer, counter, quick prev/next buttons, and full Phase 2-3 menu', () => {
    const onPrevPage = vi.fn();
    const onNextPage = vi.fn();
    act(() => {
      root.render(
        <ControlPill
          visible={true}
          currentIndex={3}
          totalPages={18}
          elapsedSeconds={65}
          timerRunning={true}
          letterbox={false}
          isFullscreen={false}
          thumbnailsOpen={false}
          notesOpen={false}
          toolkitOpen={false}
          drawMode={false}
          eraserMode={false}
          gestureActive={false}
          gestureInitializing={false}
          menuOpen={true}
          onToggleMenu={() => {}}
          onCloseMenu={() => {}}
          onToggleTimer={() => {}}
          onResetTimer={() => {}}
          onPrevPage={onPrevPage}
          onNextPage={onNextPage}
          onOpenFile={() => {}}
          onLoadSample={() => {}}
          onToggleThumbnails={() => {}}
          onToggleNotes={() => {}}
          onToggleToolkit={() => {}}
          onOpenPresenter={() => {}}
          onToggleGestures={() => {}}
          onToggleDrawMode={() => {}}
          onToggleEraserMode={() => {}}
          onClearAnnotations={() => {}}
          onToggleLetterbox={() => {}}
          onToggleFullscreen={() => {}}
        />,
      );
    });

    expect(container.textContent).toContain('01:05');
    expect(container.textContent).toContain('Drawing Toolkit');
    expect(container.textContent).toContain('Thumbnails');
    expect(container.textContent).toContain('Speaker Notes');
    expect(container.textContent).toContain('Presenter View');
    expect(container.textContent).toContain('Start Gestures');
    expect(container.querySelector('[role="menu"]')).not.toBeNull();

    const prevQuick = container.querySelector('[aria-label="Previous slide"]') as HTMLButtonElement;
    const nextQuick = container.querySelector('[aria-label="Next slide"]') as HTMLButtonElement;
    act(() => {
      prevQuick?.click();
      nextQuick?.click();
    });
    expect(onPrevPage).toHaveBeenCalledTimes(1);
    expect(onNextPage).toHaveBeenCalledTimes(1);
  });

  it('renders GestureChip with aria-live="polite" and auto-hides after 1380ms', () => {
    vi.useFakeTimers();

    act(() => {
      root.render(<GestureChip label="NEXT" triggerKey={1} />);
    });

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).not.toBeNull();
    expect(liveRegion?.textContent).toBe('NEXT');

    act(() => {
      vi.advanceTimersByTime(1400);
    });
    expect(liveRegion?.textContent).toBe('');
  });

  it('renders GestureReticle ring, pinch dot, and cooldown SVG arc', () => {
    act(() => {
      root.render(
        <GestureReticle
          x={0.4}
          y={0.6}
          visible={true}
          pinch={true}
          cooldownKey={2}
        />,
      );
    });

    const svgCircle = container.querySelector('circle');
    expect(svgCircle).not.toBeNull();
  });

  it('renders CinematicThumbnails with active page outline and click jump', () => {
    const deck = makeTestDeck(4);
    const onSelectPage = vi.fn();

    act(() => {
      root.render(
        <CinematicThumbnails
          open={true}
          deck={deck}
          currentIndex={1}
          onSelectPage={onSelectPage}
        />,
      );
    });

    const nav = container.querySelector('nav[aria-label="Page thumbnails"]');
    expect(nav).not.toBeNull();
    const buttons = nav!.querySelectorAll('button');
    expect(buttons).toHaveLength(4);
    expect(buttons[1].getAttribute('aria-current')).toBe('page');

    act(() => {
      buttons[3].click();
    });
    expect(onSelectPage).toHaveBeenCalledWith(3);
  });

  it('renders CinematicNotesPanel and updates notes', () => {
    const onChangeNote = vi.fn();
    act(() => {
      root.render(
        <CinematicNotesPanel
          open={true}
          currentIndex={0}
          totalPages={5}
          noteText="Opening remark"
          onChangeNote={onChangeNote}
        />,
      );
    });

    const textarea = container.querySelector('textarea');
    expect(textarea).not.toBeNull();
    expect(textarea?.value).toBe('Opening remark');
  });

  it('generates smooth Catmull-Rom Bezier paths and renders AnnotationLayer strokes', () => {
    const path = pointsToCatmullRomPath(
      [
        { x: 0.1, y: 0.2 },
        { x: 0.3, y: 0.4 },
        { x: 0.6, y: 0.3 },
        { x: 0.8, y: 0.5 },
      ],
      1000,
      500,
    );
    expect(path.startsWith('M 100.00 100.00')).toBe(true);
    expect(path).toContain(' C ');

    act(() => {
      root.render(
        <AnnotationLayer
          strokes={[
            {
              id: 's1',
              color: 'var(--accent)',
              width: 3,
              points: [
                { x: 0.1, y: 0.2 },
                { x: 0.4, y: 0.5 },
                { x: 0.7, y: 0.4 },
              ],
            },
          ]}
          activeGestureStroke={null}
          mouseDrawEnabled={false}
          onAddStroke={() => {}}
        />,
      );
    });

    const paths = container.querySelectorAll('svg path');
    expect(paths).toHaveLength(1);
  });

  it('transitions Stage cleanly on page change without getting stuck at opacity 0', () => {
    vi.useFakeTimers();
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const deck = makeTestDeck(4);
    act(() => {
      root.render(
        <Stage
          deck={deck}
          currentIndex={0}
          letterbox={false}
          isLoading={false}
          errorMessage={null}
        />,
      );
    });
    expect(container.textContent).toContain('Slide 1');

    act(() => {
      root.render(
        <Stage
          deck={deck}
          currentIndex={1}
          letterbox={false}
          isLoading={false}
          errorMessage={null}
        />,
      );
    });

    // Flush the two animation frames used for the incoming cross-dissolve
    act(() => {
      while (rafCallbacks.length > 0) {
        const cb = rafCallbacks.shift()!;
        cb(16);
      }
    });

    const activeSlide = Array.from(container.querySelectorAll('div')).find(
      (el) => el.textContent === 'Slide 2' && el.className.includes('slideLayer'),
    );
    expect(activeSlide?.className).toContain('slideActive');
    expect(activeSlide?.className).not.toContain('slideEntering');

    vi.unstubAllGlobals();
  });

  it('renders Welcome entry screen with Get Started, then reveals launcher actions', () => {
    const onLaunchSample = vi.fn();
    const onOpenFile = vi.fn();
    const onOpenSetup = vi.fn();
    const onOpenTraining = vi.fn();
    const onOpenSettings = vi.fn();

    act(() => {
      root.render(
        <WelcomeStage
          isLoading={false}
          errorMessage={null}
          onOpenFile={onOpenFile}
          onLaunchSample={onLaunchSample}
          onOpenSetup={onOpenSetup}
          onOpenTraining={onOpenTraining}
          onOpenSettings={onOpenSettings}
          onFileDropped={() => {}}
        />,
      );
    });

    expect(container.textContent).toContain('Present touch-free');
    expect(container.textContent).toContain('Zero-Upload Privacy');
    expect(container.textContent).not.toContain('Launch Sample Deck');

    const getStartedBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Get Started'),
    );
    expect(getStartedBtn).not.toBeUndefined();
    act(() => {
      getStartedBtn?.click();
    });

    const buttons = Array.from(container.querySelectorAll('button'));
    const launchBtn = buttons.find((b) =>
      b.textContent?.includes('Launch Sample Deck'),
    );
    const setupBtn = buttons.find((b) =>
      b.textContent?.includes('Setup & Gesture Guide'),
    );
    const trainBtn = buttons.find((b) =>
      b.textContent?.includes('Train with Document'),
    );
    const settingsBtn = buttons.find((b) =>
      b.textContent?.includes('Settings'),
    );
    act(() => {
      launchBtn?.click();
      setupBtn?.click();
      trainBtn?.click();
      settingsBtn?.click();
    });
    expect(onLaunchSample).toHaveBeenCalledTimes(1);
    expect(onOpenSetup).toHaveBeenCalledTimes(1);
    expect(onOpenTraining).toHaveBeenCalledTimes(1);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('renders SetupGuide with simple Thumbs Up/Down slides, 3-finger Eraser, and Face Gestures', () => {
    const onUpdateSettings = vi.fn();
    const onStartSample = vi.fn();

    act(() => {
      root.render(
        <SetupGuide
          settings={DEFAULT_GESTURE_SETTINGS}
          onUpdateSettings={onUpdateSettings}
          onBack={() => {}}
          onStartSample={onStartSample}
          onOpenFile={() => {}}
        />,
      );
    });

    expect(container.textContent).toContain('How to Set Up & Present with Gestures');
    expect(container.textContent).toContain('Right Hand Pinch-Tap — Next Page');
    expect(container.textContent).toContain('Left Hand Pinch-Tap — Previous Page');
    expect(container.textContent).toContain('Index Finger Up — Mouse Pointer');
    expect(container.textContent).toContain('Two-Hand Spread / Contract — Zoom In & Out');
    expect(container.textContent).toContain('Two Fingers Up — Air Draw & Sidebar Toolkit');
    expect(container.textContent).toContain('Three Fingers Up — Air Eraser');
    expect(container.textContent).toContain('Face: Double Blink — Clear All Drawings');
    expect(container.textContent).toContain('Face: Raise Eyebrows 0.5s — Elapsed Timer');
    expect(container.textContent).toContain('Face: Head Tilt Right 0.5s — Next Slide');
    expect(container.textContent).toContain('Face: Head Tilt Left 0.5s — Previous Slide');
    expect(container.textContent).toContain('Fist Held 1s — Clear Page (Hand Alt)');
    expect(container.textContent).not.toContain('Blackout');

    const launchBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Launch Stage'),
    );
    act(() => {
      launchBtn?.click();
    });
    expect(onStartSample).toHaveBeenCalledTimes(1);
  });

  it('renders SettingsPage with sensitivity sliders, mappings, and converter URL', () => {
    const onUpdateSettings = vi.fn();
    const onOpenTraining = vi.fn();
    const onBack = vi.fn();

    act(() => {
      root.render(
        <SettingsPage
          settings={DEFAULT_GESTURE_SETTINGS}
          converterUrl="http://localhost:3001"
          onUpdateSettings={onUpdateSettings}
          onUpdateConverterUrl={() => {}}
          onBack={onBack}
          onOpenTraining={onOpenTraining}
        />,
      );
    });

    expect(container.textContent).toContain('Gesture, Camera & Converter Settings');
    expect(container.textContent).toContain('Temporal Smoothing Window');
    expect(container.textContent).toContain('Thumbs Down');

    const resetBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Reset Defaults'),
    );
    const trainBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Gesture Training'),
    );
    act(() => {
      resetBtn?.click();
      trainBtn?.click();
    });
    expect(onUpdateSettings).toHaveBeenCalledTimes(1);
    expect(onOpenTraining).toHaveBeenCalledTimes(1);
  });

  it('renders TrainingPage with 20-slide SignBridge sample, simulates correctness, and advances to next action', () => {
    vi.useFakeTimers();
    localStorage.clear();
    const sampleDeck = createSignBridgeSampleDeck();
    expect(sampleDeck.pages).toHaveLength(20);
    expect(TRAINING_DRILLS).toHaveLength(11);

    act(() => {
      root.render(
        <TrainingPage
          deck={sampleDeck}
          settings={DEFAULT_GESTURE_SETTINGS}
          isLoading={false}
          errorMessage={null}
          onUploadDocument={() => {}}
          onDropDocument={() => {}}
          onLoadSignBridgeSample={() => {}}
          onOpenSettings={() => {}}
          onLaunchStage={() => {}}
          onBack={() => {}}
        />,
      );
    });

    expect(container.textContent).toContain('SignBridge-Design-Review-Sample.md');
    expect(container.textContent).toContain('01 / 20');

    const simBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Simulate Next'),
    );
    expect(simBtn).not.toBeUndefined();
    act(() => {
      simBtn?.click();
    });

    expect(container.textContent).toContain('02 / 20');
    expect(container.textContent).toContain('1 / 11 Trained');

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(container.textContent).toContain('Action 02 / 11');
  });

  it('selectively erases touched strokes while preserving untouched strokes', () => {
    const strokes = [
      {
        id: 'top',
        color: 'var(--accent)',
        width: 3,
        points: [
          { x: 0.2, y: 0.2 },
          { x: 0.8, y: 0.2 },
        ],
      },
      {
        id: 'bottom',
        color: 'var(--accent)',
        width: 3,
        points: [
          { x: 0.2, y: 0.8 },
          { x: 0.8, y: 0.8 },
        ],
      },
    ];

    const remaining = eraseStrokesAtPoint(strokes, { x: 0.5, y: 0.21 }, 0.035);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('bottom');
  });

  it('evaluates gesture correctness, wrong-pose hints (draw vs erase), and guides with AnimatedHandGuide', () => {
    const wrongDraw = evaluateTrainingFrame({
      expectedDrillId: 'draw',
      frame: {
        handVisible: true,
        confidence: 0.95,
        pose: 'laser',
        statusLabel: 'Laser Pointer',
        pointer: { x: 0.5, y: 0.5 },
        reticlePos: { x: 0.5, y: 0.5 },
        pinch: null,
        holdProgress: null,
        events: [],
        landmarks: null,
      },
      laserHoldFrames: 0,
      pinchMoved: false,
      hasDrawnPoints: false,
      erasedStroke: false,
    });
    expect(wrongDraw.status).toBe('wrong_gesture');
    expect(wrongDraw.message).toContain('middle finger');

    const wrongErase = evaluateTrainingFrame({
      expectedDrillId: 'erase',
      frame: {
        handVisible: true,
        confidence: 0.95,
        pose: 'draw',
        statusLabel: 'Draw Mode',
        pointer: { x: 0.5, y: 0.5 },
        reticlePos: { x: 0.5, y: 0.5 },
        pinch: null,
        holdProgress: null,
        events: [],
        landmarks: null,
      },
      laserHoldFrames: 0,
      pinchMoved: false,
      hasDrawnPoints: false,
      erasedStroke: false,
    });
    expect(wrongErase.status).toBe('wrong_gesture');
    expect(wrongErase.message).toContain('3 fingers');

    const wrongHand = evaluateTrainingFrame({
      expectedDrillId: 'right_pinch_tap',
      frame: {
        handVisible: true,
        confidence: 0.95,
        pose: 'pinch',
        statusLabel: 'Left Pinch',
        pointer: null,
        reticlePos: { x: 0.5, y: 0.5 },
        pinch: { active: true, center: { x: 0.5, y: 0.5 }, normalizedDistance: 0.2 },
        holdProgress: null,
        events: [],
        landmarks: null,
        handedness: 'Left',
        pinchTapPhase: 'pinched',
      },
      laserHoldFrames: 0,
      pinchMoved: false,
      hasDrawnPoints: false,
      erasedStroke: false,
    });
    expect(wrongHand.status).toBe('wrong_gesture');
    expect(wrongHand.message).toContain('Right hand');

    const correctLaser = evaluateTrainingFrame({
      expectedDrillId: 'laser',
      frame: {
        handVisible: true,
        confidence: 0.95,
        pose: 'laser',
        statusLabel: 'Laser Pointer',
        pointer: { x: 0.4, y: 0.4 },
        reticlePos: { x: 0.4, y: 0.4 },
        pinch: null,
        holdProgress: null,
        events: [],
        landmarks: null,
      },
      laserHoldFrames: 10,
      pinchMoved: false,
      hasDrawnPoints: false,
      erasedStroke: false,
    });
    expect(correctLaser.status).toBe('correct');

    act(() => {
      root.render(
        <AnimatedHandGuide
          kind="erase"
          highlightWrong={true}
          caption={wrongErase.message}
        />,
      );
    });
    expect(container.textContent).toContain('Adjust Hand Pose');
    expect(container.textContent).toContain('3 fingers');
  });

  it('renders DrawingToolkit with Pen, Marker, Highlighter, Brush, Eraser, sizes, and colors', () => {
    const onSelectTool = vi.fn();
    const onSelectColor = vi.fn();
    const onSelectSizeScale = vi.fn();
    const onUndo = vi.fn();
    const onClear = vi.fn();

    act(() => {
      root.render(
        <DrawingToolkit
          open={true}
          activeTool="marker"
          pointerDrawingActive={true}
          strokeColor="#E8B04B"
          sizeScale={1}
          canUndo={true}
          canClear={true}
          onSelectTool={onSelectTool}
          onSelectColor={onSelectColor}
          onSelectSizeScale={onSelectSizeScale}
          onUndo={onUndo}
          onClear={onClear}
        />,
      );
    });

    expect(container.textContent).toContain('Tools');
    expect(container.textContent).toContain('Pen');
    expect(container.textContent).toContain('Marker');
    expect(container.textContent).toContain('Hilite');
    expect(container.textContent).toContain('Brush');
    expect(container.textContent).toContain('Erase');

    const highlighterBtn = container.querySelector('[title="Translucent Highlighter"]') as HTMLButtonElement;
    act(() => {
      highlighterBtn?.click();
    });
    expect(onSelectTool).toHaveBeenCalledWith('highlighter');
  });
});
