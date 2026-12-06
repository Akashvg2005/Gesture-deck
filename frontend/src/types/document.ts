import type { PDFDocumentProxy } from 'pdfjs-dist';

export type DocumentKind =
  | 'pdf'
  | 'image'
  | 'markdown'
  | 'text'
  | 'html'
  | 'video'
  | 'office'
  | 'spreadsheet';

export type PageRenderType = 'pdf' | 'image' | 'html' | 'text' | 'video';

export interface DeckPage {
  /** Zero-based index within DeckDocument.pages */
  index: number;
  /** One-based display page number */
  pageNumber: number;
  /** Human-readable label (e.g., "Page 1", "Slide 3", or sheet name) */
  label: string;
  /** Render strategy used by the unified Viewer */
  type: PageRenderType;
  /** Image or SVG object URL */
  imageUrl?: string;
  imageAlt?: string;
  /** Sanitized HTML payload (for Markdown or HTML files) */
  sanitizedHtml?: string;
  /** Whether sanitizedHtml came from an HTML file (can render in isolated shadow root) */
  isolateStyles?: boolean;
  /** Raw plain text payload (for .txt files) */
  plainText?: string;
  /** Video object URL (for Phase 2+ video support) */
  videoUrl?: string;
  /** Optional speaker notes (from PPTX in Phase 2 or presenter-entered in Phase 6) */
  speakerNotes?: string;
}

export interface DeckDocument {
  id: string;
  fileName: string;
  extension: string;
  kind: DocumentKind;
  pages: DeckPage[];
  /** Present when kind === 'pdf' or converted office doc for crisp on-demand canvas rendering */
  pdfDocument?: PDFDocumentProxy;
  /** Same-origin Blob URL for sharing PDF payloads with the second-window Presenter View */
  pdfBlobUrl?: string;
  /** Releases object URLs and PDF.js worker resources */
  dispose: () => void;
}

export interface LoadDocumentOptions {
  /** Split Markdown documents into multiple slides on standalone `---` lines */
  splitMarkdownSlides?: boolean;
}

export class DocumentLoadError extends Error {
  readonly code:
    | 'UNSUPPORTED_TYPE'
    | 'REQUIRES_CONVERTER'
    | 'EMPTY_DOCUMENT'
    | 'PARSE_ERROR';

  constructor(
    message: string,
    code:
      | 'UNSUPPORTED_TYPE'
      | 'REQUIRES_CONVERTER'
      | 'EMPTY_DOCUMENT'
      | 'PARSE_ERROR',
  ) {
    super(message);
    this.name = 'DocumentLoadError';
    this.code = code;
  }
}
