import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { DeckDocument, DeckPage } from '../../types/document';
import { formatPageNumber } from '../Stage/Stage';
import styles from './CinematicThumbnails.module.css';

interface CinematicThumbnailsProps {
  open: boolean;
  deck: DeckDocument;
  currentIndex: number;
  onSelectPage: (index: number) => void;
}

function PdfMiniCanvas({
  pdfDocument,
  pageNumber,
}: {
  pdfDocument: PDFDocumentProxy;
  pageNumber: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let task: RenderTask | null = null;

    async function draw() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const page = await pdfDocument.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const scale = 136 / base.width;
        const viewport = page.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        task = page.render({ canvasContext: ctx, viewport });
        await task.promise;
      } catch {
        // Ignore cancelled thumbnails
      }
    }

    void draw();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdfDocument, pageNumber, visible]);

  return <canvas ref={canvasRef} className={styles.thumbCanvas} />;
}

function renderThumbnailVisual(deck: DeckDocument, page: DeckPage) {
  if (page.type === 'pdf' && deck.pdfDocument) {
    return (
      <PdfMiniCanvas
        pdfDocument={deck.pdfDocument}
        pageNumber={page.pageNumber}
      />
    );
  }
  if (page.type === 'image' && page.imageUrl) {
    return (
      <img
        src={page.imageUrl}
        alt=""
        className={styles.thumbImg}
        loading="lazy"
      />
    );
  }
  return (
    <span className={styles.thumbNumber}>
      {formatPageNumber(page.pageNumber)}
    </span>
  );
}

const SPRING_EASE: [number, number, number, number] = [0.34, 1.4, 0.64, 1];

export function CinematicThumbnails({
  open,
  deck,
  currentIndex,
  onSelectPage,
}: CinematicThumbnailsProps) {
  const reducedMotion = useReducedMotion();
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open && typeof activeRef.current?.scrollIntoView === 'function') {
      activeRef.current.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [currentIndex, open, reducedMotion]);

  return (
    <AnimatePresence>
      {open && (
        <motion.nav
          aria-label="Page thumbnails"
          className={styles.strip}
          initial={
            reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }
          }
          animate={
            reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
          }
          exit={
            reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }
          }
          transition={
            reducedMotion
              ? { duration: 0.2 }
              : { duration: 0.36, ease: SPRING_EASE }
          }
        >
          {deck.pages.map((page) => {
            const isActive = page.index === currentIndex;
            return (
              <button
                key={page.index}
                ref={isActive ? activeRef : null}
                type="button"
                className={`${styles.thumbBtn} ${
                  isActive ? styles.thumbActive : ''
                }`}
                onClick={() => onSelectPage(page.index)}
                aria-label={`Jump to page ${page.pageNumber}: ${page.label}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {renderThumbnailVisual(deck, page)}
              </button>
            );
          })}
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
