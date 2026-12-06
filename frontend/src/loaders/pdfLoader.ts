import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  DocumentLoadError,
  type DeckDocument,
  type DeckPage,
  type DocumentKind,
} from '../types/document';
import { readFileAsArrayBuffer } from './fileUtils';

let workerConfigured = false;

function ensurePdfWorker(): void {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export interface PdfLoadMetadata {
  kind?: DocumentKind;
  extension?: string;
  speakerNotes?: string[];
}

export async function loadPdfFromBytes(
  bytes: Uint8Array,
  fileName: string,
  meta: PdfLoadMetadata = {},
): Promise<DeckDocument> {
  ensurePdfWorker();

  const copyForBlob = bytes.slice();
  const pdfBlobUrl = URL.createObjectURL(
    new Blob([copyForBlob], { type: 'application/pdf' }),
  );

  let pdfDocument: pdfjsLib.PDFDocumentProxy;

  try {
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    pdfDocument = await loadingTask.promise;
  } catch (err) {
    URL.revokeObjectURL(pdfBlobUrl);
    const reason = err instanceof Error ? err.message : 'Invalid PDF data';
    throw new DocumentLoadError(
      `Could not open PDF "${fileName}": ${reason}`,
      'PARSE_ERROR',
    );
  }

  if (pdfDocument.numPages === 0) {
    URL.revokeObjectURL(pdfBlobUrl);
    await pdfDocument.destroy();
    throw new DocumentLoadError(
      `PDF "${fileName}" contains 0 pages.`,
      'EMPTY_DOCUMENT',
    );
  }

  const notes = meta.speakerNotes ?? [];
  const pages: DeckPage[] = Array.from(
    { length: pdfDocument.numPages },
    (_, idx) => ({
      index: idx,
      pageNumber: idx + 1,
      label:
        meta.kind === 'office' ? `Slide ${idx + 1}` : `Page ${idx + 1}`,
      type: 'pdf',
      speakerNotes: notes[idx] ?? '',
    }),
  );

  return {
    id: crypto.randomUUID(),
    fileName,
    extension: meta.extension ?? 'pdf',
    kind: meta.kind ?? 'pdf',
    pages,
    pdfDocument,
    pdfBlobUrl,
    dispose: () => {
      URL.revokeObjectURL(pdfBlobUrl);
      void pdfDocument.destroy();
    },
  };
}

export async function loadPdfDocument(file: File): Promise<DeckDocument> {
  const buffer = await readFileAsArrayBuffer(file);
  return loadPdfFromBytes(new Uint8Array(buffer), file.name, {
    kind: 'pdf',
    extension: 'pdf',
  });
}
