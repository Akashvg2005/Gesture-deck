import { useEffect, useId, useRef, useState } from 'react';
import { formatElapsedTime } from '../../presenter/presenterSync';
import { formatPageNumber } from '../Stage/Stage';
import styles from './ControlPill.module.css';

interface ControlPillProps {
  visible: boolean;
  currentIndex: number;
  totalPages: number;
  elapsedSeconds: number;
  timerRunning: boolean;
  letterbox: boolean;
  isFullscreen: boolean;
  thumbnailsOpen: boolean;
  notesOpen: boolean;
  drawMode: boolean;
  eraserMode: boolean;
  toolkitOpen: boolean;
  gestureActive: boolean;
  gestureInitializing: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onOpenFile: () => void;
  onLoadSample: () => void;
  onShowWelcome?: () => void;
  onOpenSetup?: () => void;
  onOpenTraining?: () => void;
  onOpenSettings?: () => void;
  onToggleThumbnails: () => void;
  onToggleNotes: () => void;
  onOpenPresenter: () => void;
  onToggleGestures: () => void;
  onToggleDrawMode: () => void;
  onToggleEraserMode: () => void;
  onToggleToolkit: () => void;
  onClearAnnotations: () => void;
  onToggleLetterbox: () => void;
  onToggleFullscreen: () => void;
}

export function ControlPill({
  visible,
  currentIndex,
  totalPages,
  elapsedSeconds,
  timerRunning,
  letterbox,
  isFullscreen,
  thumbnailsOpen,
  notesOpen,
  drawMode,
  eraserMode,
  toolkitOpen,
  gestureActive,
  gestureInitializing,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onToggleTimer,
  onResetTimer,
  onPrevPage,
  onNextPage,
  onOpenFile,
  onLoadSample,
  onShowWelcome,
  onOpenSetup,
  onOpenTraining,
  onOpenSettings,
  onToggleThumbnails,
  onToggleNotes,
  onOpenPresenter,
  onToggleGestures,
  onToggleDrawMode,
  onToggleEraserMode,
  onToggleToolkit,
  onClearAnnotations,
  onToggleLetterbox,
  onToggleFullscreen,
}: ControlPillProps) {
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [focusWithin, setFocusWithin] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onCloseMenu();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen, onCloseMenu]);

  const effectiveVisible = visible || menuOpen || focusWithin;

  return (
    <div
      ref={containerRef}
      className={`${styles.pillContainer} ${
        effectiveVisible ? '' : styles.pillHidden
      }`}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusWithin(false);
        }
      }}
    >
      {menuOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label="Presentation controls"
          className={styles.menuPanel}
        >
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onOpenFile();
            }}
          >
            <span>Open File</span>
            <span className={styles.menuHint}>Local</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onLoadSample();
            }}
          >
            <span>Sample Deck</span>
            <span className={styles.menuHint}>GD</span>
          </button>

          {onShowWelcome && (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                onCloseMenu();
                onShowWelcome();
              }}
            >
              <span>Welcome Screen</span>
              <span className={styles.menuHint}>Home</span>
            </button>
          )}

          {onOpenSetup && (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                onCloseMenu();
                onOpenSetup();
              }}
            >
              <span>Setup &amp; Gesture Guide</span>
              <span className={styles.menuHint}>Guide</span>
            </button>
          )}

          {onOpenTraining && (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                onCloseMenu();
                onOpenTraining();
              }}
            >
              <span>Action Training</span>
              <span className={styles.menuHint}>Train</span>
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                onCloseMenu();
                onOpenSettings();
              }}
            >
              <span>Settings</span>
              <span className={styles.menuHint}>Config</span>
            </button>
          )}

          <div className={styles.menuSeparator} role="separator" />

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            disabled={currentIndex <= 0}
            onClick={() => {
              onCloseMenu();
              onPrevPage();
            }}
          >
            <span>Previous Page</span>
            <span className={styles.menuHint}>←</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            disabled={currentIndex >= totalPages - 1}
            onClick={() => {
              onCloseMenu();
              onNextPage();
            }}
          >
            <span>Next Page</span>
            <span className={styles.menuHint}>→</span>
          </button>

          <div className={styles.menuSeparator} role="separator" />

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={gestureActive}
            disabled={gestureInitializing}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleGestures();
            }}
          >
            <span>
              {gestureInitializing
                ? 'Starting Gestures…'
                : gestureActive
                  ? 'Stop Gestures'
                  : 'Start Gestures'}
            </span>
            <span className={styles.menuHint}>G</span>
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={thumbnailsOpen}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleThumbnails();
            }}
          >
            <span>Thumbnails</span>
            <span className={styles.menuHint}>T</span>
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={notesOpen}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleNotes();
            }}
          >
            <span>Speaker Notes</span>
            <span className={styles.menuHint}>N</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onOpenPresenter();
            }}
          >
            <span>Presenter View</span>
            <span className={styles.menuHint}>P</span>
          </button>

          <div className={styles.menuSeparator} role="separator" />

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={toolkitOpen}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleToolkit();
            }}
          >
            <span>Drawing Toolkit</span>
            <span className={styles.menuHint}>K</span>
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={drawMode}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleDrawMode();
            }}
          >
            <span>Draw Mode</span>
            <span className={styles.menuHint}>D</span>
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={eraserMode}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleEraserMode();
            }}
          >
            <span>Eraser Mode</span>
            <span className={styles.menuHint}>E</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onClearAnnotations();
            }}
          >
            <span>Clear All Drawings</span>
            <span className={styles.menuHint}>C</span>
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={letterbox}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleLetterbox();
            }}
          >
            <span>Letterbox 2.39:1</span>
            <span className={styles.menuHint}>L</span>
          </button>

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={isFullscreen}
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onToggleFullscreen();
            }}
          >
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            <span className={styles.menuHint}>F</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              onCloseMenu();
              onResetTimer();
            }}
          >
            <span>Reset Timer</span>
            <span className={styles.menuHint}>00:00</span>
          </button>
        </div>
      )}

      <nav className={styles.pill} aria-label="Stage controls">
        <button
          type="button"
          className={`${styles.timerBtn} ${
            timerRunning ? styles.timerBtnRunning : ''
          }`}
          onClick={onToggleTimer}
          aria-pressed={timerRunning}
          aria-label={
            timerRunning
              ? `Pause elapsed timer (${formatElapsedTime(elapsedSeconds)})`
              : `Start elapsed timer (${formatElapsedTime(elapsedSeconds)})`
          }
        >
          {formatElapsedTime(elapsedSeconds)}
        </button>

        <span className={styles.divider} aria-hidden="true" />

        <div className={styles.navCluster}>
          <button
            type="button"
            className={styles.navIconBtn}
            aria-label="Previous slide"
            disabled={currentIndex <= 0}
            onClick={onPrevPage}
          >
            ‹
          </button>

          <div
            className={styles.pillCounter}
            aria-label={`Page ${currentIndex + 1} of ${totalPages}`}
          >
            <span className={styles.counterCurrent}>
              {formatPageNumber(currentIndex + 1)}
            </span>
            <span className={styles.counterTotal}>
              {' '}
              / {formatPageNumber(totalPages)}
            </span>
          </div>

          <button
            type="button"
            className={styles.navIconBtn}
            aria-label="Next slide"
            disabled={currentIndex >= totalPages - 1}
            onClick={onNextPage}
          >
            ›
          </button>
        </div>

        <span className={styles.divider} aria-hidden="true" />

        <button
          type="button"
          className={styles.menuBtn}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          onClick={onToggleMenu}
        >
          <svg
            width="14"
            height="10"
            viewBox="0 0 14 10"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M1 1.5H13M1 5H13M1 8.5H13"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
