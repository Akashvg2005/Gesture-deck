import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  createPresenterChannel,
  formatElapsedTime,
  type PresenterMessage,
  type PresenterSyncState,
} from '../../presenter/presenterSync';
import type { DeckPage } from '../../types/document';
import { IsolatedHtmlPage } from '../IsolatedHtmlPage';
import { PdfPageCanvas } from '../PdfPageCanvas';
import { formatPageNumber } from '../Stage/Stage';
import styles from './CinematicPresenter.module.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function PresenterPreview({
  page,
  pdfDocument,
  width,
  height,
}: {
  page: DeckPage;
  pdfDocument: PDFDocumentProxy | null;
  width: number;
  height: number;
}) {
  if (page.type === 'pdf' && pdfDocument) {
    return (
      <PdfPageCanvas
        pdfDocument={pdfDocument}
        pageNumber={page.pageNumber}
        zoom={1}
        containerWidth={width}
        containerHeight={height}
      />
    );
  }
  if (page.type === 'image' && page.imageUrl) {
    return (
      <img src={page.imageUrl} alt={page.label} className={styles.slideImg} />
    );
  }
  if (page.type === 'html' && page.sanitizedHtml !== undefined) {
    return (
      <div className={styles.prosePreview}>
        <IsolatedHtmlPage
          html={page.sanitizedHtml}
          isolateStyles={page.isolateStyles}
        />
      </div>
    );
  }
  if (page.type === 'text' && page.plainText !== undefined) {
    return (
      <div className={styles.prosePreview}>
        <pre>{page.plainText}</pre>
      </div>
    );
  }
  if (page.type === 'video' && page.videoUrl) {
    return <video src={page.videoUrl} muted controls className={styles.slideImg} />;
  }
  return <span className={styles.emptyText}>Loading preview…</span>;
}

export function CinematicPresenter() {
  const [syncState, setSyncState] = useState<PresenterSyncState | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const currentRef = useRef<HTMLDivElement | null>(null);
  const nextRef = useRef<HTMLDivElement | null>(null);
  const [currentSize, setCurrentSize] = useState({ width: 560, height: 380 });
  const [nextSize, setNextSize] = useState({ width: 320, height: 220 });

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

  useEffect(() => {
    const blobUrl = syncState?.pdfBlobUrl;
    if (!blobUrl) {
      setPdfDocument(null);
      return;
    }

    let cancelled = false;
    let doc: PDFDocumentProxy | null = null;

    async function loadSharedPdf(url: string) {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        const loaded = await pdfjsLib.getDocument({ data: new Uint8Array(buf) })
          .promise;
        if (cancelled) {
          await loaded.destroy();
          return;
        }
        doc = loaded;
        setPdfDocument(loaded);
      } catch {
        if (!cancelled) setPdfDocument(null);
      }
    }

    void loadSharedPdf(blobUrl);

    return () => {
      cancelled = true;
      if (doc) {
        void doc.destroy();
      }
    };
  }, [syncState?.pdfBlobUrl]);

  useEffect(() => {
    const observe = (
      el: HTMLDivElement | null,
      setter: (size: { width: number; height: number }) => void,
    ) => {
      if (!el) return () => {};
      const update = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setter({ width: rect.width, height: rect.height });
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
    };

    const c1 = observe(currentRef.current, setCurrentSize);
    const c2 = observe(nextRef.current, setNextSize);
    return () => {
      c1();
      c2();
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!syncState) {
    return (
      <main className={styles.waiting} aria-label="Presenter view">
        <span className={styles.paneLabel}>GD Presenter View</span>
        <p className={styles.waitingText}>
          Waiting for presentation stage sync over BroadcastChannel…
        </p>
        <button
          type="button"
          className={styles.btn}
          onClick={() => postCmd({ type: 'REQUEST_SYNC' })}
        >
          Sync Now
        </button>
      </main>
    );
  }

  const currentPage = syncState.pages[syncState.currentIndex];
  const nextPage = syncState.pages[syncState.currentIndex + 1] ?? null;
  const activeNote =
    syncState.notesByPage[syncState.currentIndex] ??
    currentPage?.speakerNotes ??
    '';

  return (
    <main className={styles.shell} aria-label="Presenter view">
      <header className={styles.topBar}>
        <div
          className={styles.displayTimer}
          aria-label={`Elapsed time ${formatElapsedTime(syncState.elapsedSeconds)}`}
        >
          {formatElapsedTime(syncState.elapsedSeconds)}
        </div>

        <div className={styles.controls}>
          <button
            type="button"
            className={styles.btn}
            disabled={syncState.currentIndex <= 0}
            onClick={() => postCmd({ type: 'CMD_PREV' })}
          >
            Prev
          </button>
          <button
            type="button"
            className={styles.btn}
            disabled={syncState.currentIndex >= syncState.pages.length - 1}
            onClick={() => postCmd({ type: 'CMD_NEXT' })}
          >
            Next
          </button>
          <button
            type="button"
            className={`${styles.btn} ${syncState.timerRunning ? styles.btnActive : ''}`}
            onClick={() => postCmd({ type: 'CMD_TOGGLE_TIMER' })}
          >
            {syncState.timerRunning ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            className={styles.btn}
            onClick={() => postCmd({ type: 'CMD_RESET_TIMER' })}
          >
            Reset
          </button>
        </div>

        <div
          className={styles.displayCounter}
          aria-label={`Page ${syncState.currentIndex + 1} of ${syncState.pages.length}`}
        >
          <span className={styles.counterCurrent}>
            {formatPageNumber(syncState.currentIndex + 1)}
          </span>
          <span className={styles.counterTotal}>
            {' '}
            / {formatPageNumber(syncState.pages.length)}
          </span>
        </div>
      </header>

      <div className={styles.grid}>
        <section className={styles.panel} aria-label="Current page">
          <span className={styles.paneLabel}>
            Current · {currentPage?.label ?? ''}
          </span>
          <div ref={currentRef} className={styles.slideBox}>
            {currentPage && (
              <PresenterPreview
                page={currentPage}
                pdfDocument={pdfDocument}
                width={currentSize.width}
                height={currentSize.height}
              />
            )}
          </div>
        </section>

        <div className={styles.sideCol}>
          <section className={styles.panel} aria-label="Next page">
            <span className={styles.paneLabel}>
              {nextPage ? `Next · ${nextPage.label}` : 'End of Deck'}
            </span>
            <div ref={nextRef} className={styles.slideBox}>
              {nextPage ? (
                <PresenterPreview
                  page={nextPage}
                  pdfDocument={pdfDocument}
                  width={nextSize.width}
                  height={nextSize.height}
                />
              ) : (
                <span className={styles.emptyText}>Final page</span>
              )}
            </div>
          </section>

          <section className={styles.panel} aria-label="Speaker notes">
            <span className={styles.paneLabel}>Speaker Notes</span>
            <textarea
              className={styles.notesInput}
              value={activeNote}
              onChange={(e) =>
                postCmd({
                  type: 'CMD_UPDATE_NOTES',
                  pageIndex: syncState.currentIndex,
                  text: e.target.value,
                })
              }
              placeholder="Type speaker notes for this page…"
            />
          </section>
        </div>
      </div>
    </main>
  );
}
