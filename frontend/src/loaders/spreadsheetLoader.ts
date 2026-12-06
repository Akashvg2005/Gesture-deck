import DOMPurify from 'dompurify';
import * as XLSX from 'xlsx';
import {
  DocumentLoadError,
  type DeckDocument,
  type DeckPage,
} from '../types/document';
import { readFileAsArrayBuffer } from './fileUtils';

export async function loadSpreadsheetDocument(
  file: File,
  extension: string,
): Promise<DeckDocument> {
  const buffer = await readFileAsArrayBuffer(file);
  let workbook: XLSX.WorkBook;

  try {
    workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Invalid spreadsheet';
    throw new DocumentLoadError(
      `Could not open "${file.name}": ${reason}`,
      'PARSE_ERROR',
    );
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new DocumentLoadError(
      `Spreadsheet "${file.name}" contains no sheets.`,
      'EMPTY_DOCUMENT',
    );
  }

  const pages: DeckPage[] = workbook.SheetNames.map((sheetName, idx) => {
    const worksheet = workbook.Sheets[sheetName];
    const rawTableHtml = XLSX.utils.sheet_to_html(worksheet, {
      id: `gd-sheet-${idx}`,
      editable: false,
    });
    const cleanTableHtml = DOMPurify.sanitize(rawTableHtml, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
    });

    const wrappedHtml = `<div class="gd-sheet-wrapper"><h2>${DOMPurify.sanitize(sheetName)}</h2>${cleanTableHtml}</div>`;

    return {
      index: idx,
      pageNumber: idx + 1,
      label: sheetName,
      type: 'html',
      sanitizedHtml: wrappedHtml,
      isolateStyles: false,
    };
  });

  return {
    id: crypto.randomUUID(),
    fileName: file.name,
    extension,
    kind: 'spreadsheet',
    pages,
    dispose: () => {},
  };
}
