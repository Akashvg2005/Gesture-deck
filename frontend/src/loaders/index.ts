import {
  DocumentLoadError,
  type DeckDocument,
  type LoadDocumentOptions,
} from '../types/document';
import { loadHtmlDocument } from './htmlLoader';
import { loadImageDocument } from './imageLoader';
import { loadMarkdownDocument } from './markdownLoader';
import { DEFAULT_CONVERTER_URL, loadOfficeDocument } from './officeLoader';
import { loadPdfDocument } from './pdfLoader';
import { loadSpreadsheetDocument } from './spreadsheetLoader';
import { loadVideoDocument } from './videoLoader';

export const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'svg',
  'webp',
]);

export const MARKDOWN_EXTENSIONS = new Set(['md', 'markdown', 'txt']);
export const HTML_EXTENSIONS = new Set(['html', 'htm']);
export const OFFICE_EXTENSIONS = new Set([
  'pptx',
  'ppt',
  'odp',
  'docx',
  'doc',
  'odt',
]);
export const SPREADSHEET_EXTENSIONS = new Set(['xlsx', 'csv']);
export const VIDEO_EXTENSIONS = new Set(['mp4', 'webm']);

export const ACCEPT_FILE_ATTRIBUTE = [
  '.pdf',
  '.pptx',
  '.ppt',
  '.odp',
  '.docx',
  '.doc',
  '.odt',
  '.xlsx',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.webp',
  '.md',
  '.markdown',
  '.txt',
  '.html',
  '.htm',
  '.mp4',
  '.webm',
].join(',');

export function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1 || lastDot === fileName.length - 1) {
    return '';
  }
  return fileName.slice(lastDot + 1).toLowerCase();
}

export interface ExtendedLoadOptions extends LoadDocumentOptions {
  converterUrl?: string;
}

export async function loadDocument(
  file: File,
  options: ExtendedLoadOptions = {},
): Promise<DeckDocument> {
  const ext = getFileExtension(file.name);

  if (ext === 'pdf' || file.type === 'application/pdf') {
    return loadPdfDocument(file);
  }

  if (OFFICE_EXTENSIONS.has(ext)) {
    return loadOfficeDocument(
      file,
      ext,
      options.converterUrl ?? DEFAULT_CONVERTER_URL,
    );
  }

  if (SPREADSHEET_EXTENSIONS.has(ext)) {
    return loadSpreadsheetDocument(file, ext);
  }

  if (IMAGE_EXTENSIONS.has(ext)) {
    return loadImageDocument(file, ext);
  }

  if (MARKDOWN_EXTENSIONS.has(ext)) {
    return loadMarkdownDocument(file, ext, options);
  }

  if (HTML_EXTENSIONS.has(ext)) {
    return loadHtmlDocument(file, ext);
  }

  if (VIDEO_EXTENSIONS.has(ext)) {
    return loadVideoDocument(file, ext);
  }

  const label = ext ? `".${ext}"` : 'this file type';
  throw new DocumentLoadError(
    `Unsupported file format (${label}). Supported formats: PDF, PowerPoint (.pptx, .ppt, .odp), Word (.docx, .doc, .odt), Spreadsheets (.xlsx, .csv), Markdown/Text (.md, .txt), Images (.png, .jpg, .gif, .svg), Video (.mp4, .webm), and HTML (.html).`,
    'UNSUPPORTED_TYPE',
  );
}
