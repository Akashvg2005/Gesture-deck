import DOMPurify from 'dompurify';
import { DocumentLoadError, type DeckDocument } from '../types/document';
import { readFileAsText } from './fileUtils';

export function sanitizeHtmlDocument(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    WHOLE_DOCUMENT: false,
    ADD_TAGS: ['style'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus'],
  });
}

export async function loadHtmlDocument(
  file: File,
  extension: string,
): Promise<DeckDocument> {
  const rawHtml = await readFileAsText(file);
  if (rawHtml.trim().length === 0) {
    throw new DocumentLoadError(
      `HTML file "${file.name}" is empty.`,
      'EMPTY_DOCUMENT',
    );
  }

  const sanitizedHtml = sanitizeHtmlDocument(rawHtml);

  return {
    id: crypto.randomUUID(),
    fileName: file.name,
    extension,
    kind: 'html',
    pages: [
      {
        index: 0,
        pageNumber: 1,
        label: file.name,
        type: 'html',
        sanitizedHtml,
        isolateStyles: true,
      },
    ],
    dispose: () => {},
  };
}
