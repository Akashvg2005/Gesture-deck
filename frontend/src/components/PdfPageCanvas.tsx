import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

interface PdfPageCanvasProps {
  pdfDocument: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
  containerHeight: number;
}

export function PdfPageCanvas({
  pdfDocument,
  pageNumber,
  zoom,
  containerWidth,
  containerHeight,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeTask: RenderTask | null = null;

    async function renderPage() {
      const canvas = canvasRef.current;
      if (!canvas || containerWidth <= 0 || containerHeight <= 0) return;

      setRenderError(null);

      try {
        const page = await pdfDocument.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const padding = 32;
        const availW = Math.max(containerWidth - padding, 100);
        const availH = Math.max(containerHeight - padding, 100);

        const fitScale = Math.min(
          availW / baseViewport.width,
          availH / baseViewport.height,
        );
        const cssScale = Math.max(fitScale * zoom, 0.25);
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        const viewport = page.getViewport({ scale: cssScale * dpr });
        const cssWidth = Math.floor(viewport.width / dpr);
        const cssHeight = Math.floor(viewport.height / dpr);

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        activeTask = page.render({
          canvasContext: ctx,
          viewport,
        });

        await activeTask.promise;
      } catch (err) {
        if (
          cancelled ||
          (err instanceof Error && err.name === 'RenderingCancelledException')
        ) {
          return;
        }
        setRenderError(
          err instanceof Error ? err.message : 'Failed to render PDF page',
        );
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      if (activeTask) {
        activeTask.cancel();
      }
    };
  }, [pdfDocument, pageNumber, zoom, containerWidth, containerHeight]);

  if (renderError) {
    return (
      <div className="gd-page-error" role="alert">
        Unable to render PDF page {pageNumber}: {renderError}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="gd-pdf-canvas"
      aria-label={`PDF page ${pageNumber}`}
    />
  );
}
