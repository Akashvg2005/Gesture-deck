import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type TouchEvent,
  type WheelEvent,
} from 'react';
import type { DeckDocument, DeckPage } from '../../types/document';
import { IsolatedHtmlPage } from '../IsolatedHtmlPage';
import { PdfPageCanvas } from '../PdfPageCanvas';
import styles from './Stage.module.css';

interface StageProps {
  deck: DeckDocument;
  currentIndex: number;
  letterbox: boolean;
  zoom?: number;
  pan?: { x: number; y: number };
  allowDragPan?: boolean;
  onPanChange?: (pan: { x: number; y: number }) => void;
  onWheelZoom?: (deltaY: number) => void;
  onZoomChange?: (nextZoom: number) => void;
  onResetZoom?: () => void;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  children?: ReactNode;
}

export function formatPageNumber(num: number): string {
  return String(Math.max(0, num)).padStart(2, '0');
}

function renderPageContent(
  deck: DeckDocument,
  page: DeckPage,
  stageSize: { width: number; height: number },
) {
  if (page.type === 'pdf' && deck.pdfDocument) {
    return (
      <div className={styles.pdfWrapper}>
        <PdfPageCanvas
          pdfDocument={deck.pdfDocument}
          pageNumber={page.pageNumber}
          zoom={1}
          containerWidth={stageSize.width}
          containerHeight={stageSize.height}
        />
      </div>
    );
  }

  if (page.type === 'image' && page.imageUrl) {
    return (
      <img
        src={page.imageUrl}
        alt={page.imageAlt ?? page.label}
        className={styles.imageAsset}
        draggable={false}
      />
    );
  }

  if (page.type === 'html' && page.sanitizedHtml !== undefined) {
    return (
      <div className={styles.proseFrame}>
        <IsolatedHtmlPage
          html={page.sanitizedHtml}
          isolateStyles={page.isolateStyles}
        />
      </div>
    );
  }

  if (page.type === 'text' && page.plainText !== undefined) {
    return (
      <div className={styles.proseFrame}>
        <pre className={styles.plainText}>{page.plainText}</pre>
      </div>
    );
  }

  if (page.type === 'video' && page.videoUrl) {
    return (
      <video
        src={page.videoUrl}
        controls
        playsInline
        className={styles.videoAsset}
      />
    );
  }

  return null;
}

export function Stage({
  deck,
  currentIndex,
  letterbox,
  zoom = 1,
  pan = { x: 0, y: 0 },
  allowDragPan = false,
  onPanChange,
  onWheelZoom,
  onZoomChange,
  onResetZoom,
  onPrevPage,
  onNextPage,
  isLoading,
  errorMessage,
  children,
}: StageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 1200, height: 720 });
  const dragPanRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const touchSwipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
  } | null>(null);
  const touchPinchRef = useRef<{
    startDist: number;
    startZoom: number;
  } | null>(null);

  const prevIndexRef = useRef(currentIndex);
  const prevDeckIdRef = useRef(deck.id);
  const [renderedIndex, setRenderedIndex] = useState(currentIndex);
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);
  const [entering, setEntering] = useState(false);

  // Measure available stage area inside 32px margins
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Cross-dissolve over --dur-page (520ms) with incoming scale 1.02 -> 1.00
  useEffect(() => {
    if (prevDeckIdRef.current !== deck.id) {
      prevDeckIdRef.current = deck.id;
      prevIndexRef.current = currentIndex;
      setRenderedIndex(currentIndex);
      setOutgoingIndex(null);
      setEntering(false);
      return;
    }

    if (currentIndex === prevIndexRef.current) return;

    const prevIdx = prevIndexRef.current;
    prevIndexRef.current = currentIndex;

    setOutgoingIndex(prevIdx);
    setRenderedIndex(currentIndex);
    setEntering(true);

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setEntering(false);
      });
    });

    const cleanupTimer = window.setTimeout(() => {
      setOutgoingIndex(null);
    }, 540);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(cleanupTimer);
    };
  }, [currentIndex, deck.id]);

  const totalPages = deck.pages.length;
  const activePage = deck.pages[renderedIndex] ?? deck.pages[0];
  const outgoingPage =
    outgoingIndex !== null ? deck.pages[outgoingIndex] ?? null : null;

  const progressRatio =
    totalPages > 0 ? Math.min(1, Math.max(0, (currentIndex + 1) / totalPages)) : 0;

  const handlePointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!allowDragPan || zoom <= 1 || !onPanChange) return;
    dragPanRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!dragPanRef.current || !onPanChange) return;
    const dx = e.clientX - dragPanRef.current.pointerX;
    const dy = e.clientY - dragPanRef.current.pointerY;
    onPanChange({
      x: dragPanRef.current.panX + dx,
      y: dragPanRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    dragPanRef.current = null;
  };

  const handleWheel = (e: WheelEvent<HTMLElement>) => {
    if (!onWheelZoom) return;
    if (e.ctrlKey || zoom !== 1) {
      e.preventDefault();
      onWheelZoom(e.deltaY);
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (!allowDragPan) return;
    if (e.touches.length === 2 && onZoomChange) {
      touchSwipeRef.current = null;
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      touchPinchRef.current = {
        startDist: Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY),
        startZoom: zoom,
      };
      return;
    }
    if (e.touches.length === 1 && zoom <= 1.05) {
      touchSwipeRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        startTime: Date.now(),
      };
    }
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    if (
      allowDragPan &&
      e.touches.length === 2 &&
      touchPinchRef.current &&
      onZoomChange
    ) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const ratio = dist / Math.max(20, touchPinchRef.current.startDist);
      const next = Math.max(
        0.5,
        Math.min(3.5, Number((touchPinchRef.current.startZoom * ratio).toFixed(2))),
      );
      onZoomChange(next);
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length < 2) {
      touchPinchRef.current = null;
    }
    if (
      allowDragPan &&
      touchSwipeRef.current &&
      e.changedTouches.length === 1 &&
      zoom <= 1.05
    ) {
      const dx = e.changedTouches[0].clientX - touchSwipeRef.current.startX;
      const dy = e.changedTouches[0].clientY - touchSwipeRef.current.startY;
      const dt = Date.now() - touchSwipeRef.current.startTime;
      touchSwipeRef.current = null;
      if (dt < 600 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        if (dx < 0) onNextPage?.();
        else onPrevPage?.();
      }
    }
  };

  return (
    <main
      className={`${styles.stage} ${letterbox ? styles.letterboxActive : ''} ${
        allowDragPan && zoom > 1 ? styles.stagePannable : ''
      }`}
      aria-label="Presentation stage"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      onDoubleClick={() => {
        if (zoom !== 1) onResetZoom?.();
      }}
    >
      <div ref={viewportRef} className={styles.viewport}>
        <div className={styles.slidesHost}>
          {outgoingPage && (
            <div
              key={`out-${deck.id}-${outgoingPage.index}`}
              className={`${styles.slideLayer} ${styles.slideOutgoing}`}
              aria-hidden="true"
            >
              {renderPageContent(deck, outgoingPage, stageSize)}
            </div>
          )}

          {activePage && (
            <div
              key={`in-${deck.id}-${activePage.index}`}
              className={`${styles.slideLayer} ${
                entering ? styles.slideEntering : styles.slideActive
              }`}
            >
              <div
                className={styles.zoomPanWrap}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              >
                {renderPageContent(deck, activePage, stageSize)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stage Vignette (stage only, above document, below controls) */}
      <div className={styles.vignette} aria-hidden="true" />

      {/* Fixed 128px Film Grain Overlay */}
      <div className={styles.grain} aria-hidden="true" />

      {/* 2.39:1 Letterbox Bars */}
      <div className={styles.letterboxBarTop} aria-hidden="true" />
      <div className={styles.letterboxBarBottom} aria-hidden="true" />

      {/* Bottom-Left Zoom Readout when zoomed (tap/click to reset) */}
      {Math.abs(zoom - 1) > 0.02 && (
        <button
          type="button"
          className={styles.zoomBadge}
          onClick={() => onResetZoom?.()}
          aria-label="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}% · RESET
        </button>
      )}

      {/* Bottom-Right Tabular Page Counter */}
      <div className={styles.pageCounter} aria-hidden="true">
        <span className={styles.pageCurrent}>
          {formatPageNumber(currentIndex + 1)}
        </span>
        <span className={styles.pageTotal}>
          {' '}
          / {formatPageNumber(totalPages)}
        </span>
      </div>

      {/* Bottom 1px Accent Progress Line */}
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label="Presentation progress"
        aria-valuemin={1}
        aria-valuemax={totalPages}
        aria-valuenow={currentIndex + 1}
      >
        <div
          className={`${styles.progressFill} ${isLoading ? styles.progressLoading : ''}`}
          style={
            isLoading ? undefined : { transform: `scaleX(${progressRatio})` }
          }
        />
      </div>

      {errorMessage && (
        <div className={styles.errorBanner} role="alert">
          {errorMessage}
        </div>
      )}

      {children}
    </main>
  );
}
