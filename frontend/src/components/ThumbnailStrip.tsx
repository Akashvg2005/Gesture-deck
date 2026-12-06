import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { DeckDocument, DeckPage } from '../types/document';

interface ThumbnailStripProps {
  deck: DeckDocument;
  currentIndex: number;
  onSelectPage: (index: number) => void;
}

interface PdfThumbCanvasProps {
  pdfDocument: PDFDocumentProxy;
  pageNumber: number;
}

function PdfThumbCanvas({ pdfDocument, pageNumber }: PdfThumbCanvasProps) {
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

    async function renderThumb() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const page = await pdfDocument.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const targetWidth = 128;
        const scale = targetWidth / base.width;
        const viewport = page.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        task = page.render({ canvasContext: ctx, viewport });
        await task.promise;
      } catch {
        // Ignore cancelled/unmounted thumbnail renders
      }
    }

    void renderThumb();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdfDocument, pageNumber, visible]);

  return <canvas ref={canvasRef} className="gd-thumb-canvas" />;
}

function renderThumbPreview(deck: DeckDocument, page: DeckPage) {
  if (page.type === 'pdf' && deck.pdfDocument) {
    return (
      <PdfThumbCanvas
        pdfDocument={deck.pdfDocument}
        pageNumber={page.pageNumber}
      />
    );
  }
  if (page.type === 'image' && page.imageUrl) {
    return (
      <img
        src={page.imageUrl}
        alt={page.label}
        className="gd-thumb-img"
        loading="lazy"
      />
    );
  }
  return (
    <div className="gd-thumb-badge">
      <span>{page.type.toUpperCase()}</span>
    </div>
  );
}

export function ThumbnailStrip({
  deck,
  currentIndex,
  onSelectPage,
}: ThumbnailStripProps) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [currentIndex]);

  return (
    <nav className="gd-thumb-strip" aria-label="Slide thumbnails">
      {deck.pages.map((page) => {
        const active = page.index === currentIndex;
        return (
          <button
            key={page.index}
            ref={active ? activeBtnRef : null}
            type="button"
            className={`gd-thumb-item ${active ? 'gd-thumb-active' : ''}`}
            onClick={() => onSelectPage(page.index)}
            title={`${page.pageNumber}: ${page.label}`}
          >
            <div className="gd-thumb-frame">{renderThumbPreview(deck, page)}</div>
            <span className="gd-thumb-label">
              {page.pageNumber}. {page.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
