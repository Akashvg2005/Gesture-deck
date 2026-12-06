import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  createPresenterChannel,
  formatElapsedTime,
  type PresenterMessage,
  type PresenterSyncState,
} from '../presenter/presenterSync';
import type { DeckPage } from '../types/document';
import { IsolatedHtmlPage } from './IsolatedHtmlPage';
import { PdfPageCanvas } from './PdfPageCanvas';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function PresenterSlideBox({
  page,
  pdfDocument,
  containerWidth,
  containerHeight,
}: {
  page: DeckPage;
  pdfDocument: PDFDocumentProxy | null;
  containerWidth: number;
  containerHeight: number;
}) {
  if (page.type === 'pdf' && pdfDocument) {
    return (
      <PdfPageCanvas
        pdfDocument={pdfDocument}
        pageNumber={page.pageNumber}
        zoom={1}
        containerWidth={containerWidth}
        containerHeight={containerHeight}
      />
    );
  }
  if (page.type === 'image' && page.imageUrl) {
    return (
      <img
        src={page.imageUrl}
        alt={page.label}
        className="gd-presenter-img"
      />
    );
  }
  if (page.type === 'html' && page.sanitizedHtml !== undefined) {
    return (
      <div className="gd-presenter-html-box">
        <IsolatedHtmlPage
          html={page.sanitizedHtml}
          isolateStyles={page.isolateStyles}
        />
      </div>
    );
  }
  if (page.type === 'text' && page.plainText !== undefined) {
    return (
      <div className="gd-presenter-html-box gd-text-card">
        <pre className="gd-plain-text">{page.plainText}</pre>
      </div>
    );
  }
  if (page.type === 'video' && page.videoUrl) {
    return (
      <video
        src={page.videoUrl}
        muted
        controls
        className="gd-presenter-img"
      />
    );
  }
  return <div className="gd-presenter-empty">Loading preview…</div>;
}

export function PresenterWindow() {
  const [syncState, setSyncState] = useState<PresenterSyncState | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const currentBoxRef = useRef<HTMLDivElement | null>(null);
  const nextBoxRef = useRef<HTMLDivElement | null>(null);
  const [currentBoxSize, setCurrentBoxSize] = useState({ width: 560, height: 380 });
  const [nextBoxSize, setNextBoxSize] = useState({ width: 320, height: 220 });

  const postCmd = (msg: PresenterMessage) => {
    channelRef.current?.postMessage(msg);
  };

  useEffect(() => {
    const channel = createPresenterChannel();
    channelRef.current = channel;
    if (!channel) return;

    channel.onmessage = (event: MessageEvent<PresenterMessage>) => {
      if (event.data?.type === 'SYNC_STATE') {
        setSyncState(event.data.payload);
      }
    };

    channel.postMessage({ type: 'REQUEST_SYNC' } satisfies PresenterMessage);

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  // Load PDF proxy from shared same-origin blob URL when deck changes
  useEffect(() => {
    const blobUrl = syncState?.pdfBlobUrl;
    if (!blobUrl) {
      setPdfDocument(null);
      return;
    }

    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;

    async function loadSharedPdf(url: string) {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        if (cancelled) {
          await doc.destroy();
          return;
        }
        loadedDoc = doc;
        setPdfDocument(doc);
      } catch {
        if (!cancelled) setPdfDocument(null);
      }
    }

    void loadSharedPdf(blobUrl);

    return () => {
      cancelled = true;
      if (loadedDoc) {
        void loadedDoc.destroy();
      }
    };
  }, [syncState?.pdfBlobUrl]);

  useEffect(() => {
    const observe = (
      el: HTMLDivElement | null,
      setter: (s: { width: number; height: number }) => void,
    ) => {
      if (!el) return () => {};
      const update = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setter({ width: rect.width, height: rect.height });
        }
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    };

    const cleanup1 = observe(currentBoxRef.current, setCurrentBoxSize);
    const cleanup2 = observe(nextBoxRef.current, setNextBoxSize);
    return () => {
      cleanup1();
      cleanup2();
    };
  }, [Boolean(syncState)]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLInputElement
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        postCmd({ type: 'CMD_NEXT' });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        postCmd({ type: 'CMD_PREV' });
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        postCmd({ type: 'CMD_TOGGLE_TIMER' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!syncState) {
    return (
      <div className="gd-presenter-waiting">
        <span className="gd-logo-badge">GD</span>
        <h2>GestureDeck Presenter View</h2>
        <p>Waiting for sync from the main presentation window…</p>
        <button
          type="button"
          className="gd-btn gd-btn-secondary"
          onClick={() => postCmd({ type: 'REQUEST_SYNC' })}
        >
          Request Sync
        </button>
      </div>
    );
  }

  const currentPage = syncState.pages[syncState.currentIndex];
  const nextPage = syncState.pages[syncState.currentIndex + 1] ?? null;
  const activeNote =
    syncState.notesByPage[syncState.currentIndex] ??
    currentPage?.speakerNotes ??
    '';

  return (
    <div className="gd-presenter-shell">
      <header className="gd-presenter-header">
        <div className="gd-bar-left">
          <span className="gd-logo-mini">GD</span>
          <span className="gd-doc-title">Presenter View · {syncState.fileName}</span>
          <span className="gd-doc-kind-pill">
            {syncState.currentIndex + 1} / {syncState.pages.length}
          </span>
        </div>

        <div className="gd-bar-center">
          <button
            type="button"
            className="gd-icon-btn"
            onClick={() => postCmd({ type: 'CMD_PREV' })}
            disabled={syncState.currentIndex === 0}
            title="Previous slide"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="gd-icon-btn"
            onClick={() => postCmd({ type: 'CMD_NEXT' })}
            disabled={syncState.currentIndex >= syncState.pages.length - 1}
            title="Next slide"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="gd-bar-right">
          <div className="gd-presenter-timer">
            <Clock size={15} />
            <span>{formatElapsedTime(syncState.elapsedSeconds)}</span>
            <button
              type="button"
              className="gd-mini-btn"
              onClick={() => postCmd({ type: 'CMD_TOGGLE_TIMER' })}
            >
              {syncState.timerRunning ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              className="gd-mini-btn"
              onClick={() => postCmd({ type: 'CMD_RESET_TIMER' })}
            >
              <RotateCcw size={13} />
            </button>
          </div>

          <span className="gd-status-chip">
            {syncState.gestureActive ? syncState.gestureStatus : 'Gestures Off'}
          </span>
        </div>
      </header>

      <div className="gd-presenter-grid">
        <section className="gd-presenter-current">
          <div className="gd-presenter-pane-title">
            Current Slide · {currentPage?.label}
          </div>
          <div ref={currentBoxRef} className="gd-presenter-stage-box">
            {currentPage && (
              <PresenterSlideBox
                page={currentPage}
                pdfDocument={pdfDocument}
                containerWidth={currentBoxSize.width}
                containerHeight={currentBoxSize.height}
              />
            )}
          </div>
        </section>

        <section className="gd-presenter-side">
          <div className="gd-presenter-next">
            <div className="gd-presenter-pane-title">
              {nextPage ? `Next Slide · ${nextPage.label}` : 'End of Presentation'}
            </div>
            <div ref={nextBoxRef} className="gd-presenter-next-box">
              {nextPage ? (
                <PresenterSlideBox
                  page={nextPage}
                  pdfDocument={pdfDocument}
                  containerWidth={nextBoxSize.width}
                  containerHeight={nextBoxSize.height}
                />
              ) : (
                <div className="gd-presenter-empty">No remaining slides</div>
              )}
            </div>
          </div>

          <div className="gd-presenter-notes">
            <div className="gd-presenter-pane-title">Speaker Notes</div>
            <textarea
              className="gd-notes-textarea"
              value={activeNote}
              onChange={(e) =>
                postCmd({
                  type: 'CMD_UPDATE_NOTES',
                  pageIndex: syncState.currentIndex,
                  text: e.target.value,
                })
              }
              placeholder="Type speaker notes for the current page…"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
