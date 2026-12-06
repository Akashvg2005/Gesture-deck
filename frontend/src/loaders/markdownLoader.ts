import DOMPurify from 'dompurify';
import { marked } from 'marked';
import {
  DocumentLoadError,
  type DeckDocument,
  type DeckPage,
  type LoadDocumentOptions,
} from '../types/document';
import { readFileAsText } from './fileUtils';

marked.setOptions({
  gfm: true,
  breaks: false,
});

/**
 * Splits markdown into slide sections on standalone `---` lines,
 * ignoring `---` inside fenced code blocks (``` or ~~~).
 */
export function splitMarkdownIntoSlides(source: string): string[] {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const slides: string[] = [];
  let current: string[] = [];
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const trimmed = line.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      current.push(line);
      continue;
    }

    if (!inFence && /^---+$/.test(trimmed)) {
      const slideText = current.join('\n').trim();
      if (slideText.length > 0) {
        slides.push(slideText);
      }
      current = [];
      continue;
    }

    current.push(line);
  }

  const tail = current.join('\n').trim();
  if (tail.length > 0) {
    slides.push(tail);
  }

  return slides;
}

export function renderSanitizedMarkdown(markdownSource: string): string {
  const rawHtml = marked.parse(markdownSource, { async: false });
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

export async function loadMarkdownDocument(
  file: File,
  extension: string,
  options: LoadDocumentOptions = {},
): Promise<DeckDocument> {
  const rawText = await readFileAsText(file);
  if (rawText.trim().length === 0) {
    throw new DocumentLoadError(
      `File "${file.name}" is empty.`,
      'EMPTY_DOCUMENT',
    );
  }

  if (extension === 'txt') {
    return {
      id: crypto.randomUUID(),
      fileName: file.name,
      extension,
      kind: 'text',
      pages: [
        {
          index: 0,
          pageNumber: 1,
          label: 'Page 1',
          type: 'text',
          plainText: rawText,
        },
      ],
      dispose: () => {},
    };
  }

  const shouldSplit = options.splitMarkdownSlides ?? true;
  const sections = shouldSplit
    ? splitMarkdownIntoSlides(rawText)
    : [rawText.trim()];

  const effectiveSections = sections.length > 0 ? sections : [rawText];

  const pages: DeckPage[] = effectiveSections.map((section, idx) => ({
    index: idx,
    pageNumber: idx + 1,
    label:
      effectiveSections.length > 1 ? `Slide ${idx + 1}` : file.name,
    type: 'html',
    sanitizedHtml: renderSanitizedMarkdown(section),
    isolateStyles: false,
  }));

  return {
    id: crypto.randomUUID(),
    fileName: file.name,
    extension,
    kind: 'markdown',
    pages,
    dispose: () => {},
  };
}
