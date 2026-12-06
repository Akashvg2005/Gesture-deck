import { describe, expect, it, vi, beforeEach } from 'vitest';
import { loadDocument } from '../index';
import { createDemoDeck } from '../demoDeck';
import {
  renderSanitizedMarkdown,
  splitMarkdownIntoSlides,
} from '../markdownLoader';
import { sanitizeHtmlDocument } from '../htmlLoader';
import { DocumentLoadError } from '../../types/document';

describe('GestureDeck Document Loaders (Phase 1 & 2)', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-object-url'),
      revokeObjectURL: vi.fn(),
    });
  });

  it('splits markdown into slides on --- while ignoring fenced code blocks', () => {
    const md = [
      '# Slide 1',
      '```yaml',
      '---',
      'key: value',
      '```',
      '---',
      '# Slide 2',
      'Content',
    ].join('\n');

    const slides = splitMarkdownIntoSlides(md);
    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('# Slide 1');
    expect(slides[0]).toContain('key: value');
    expect(slides[1]).toContain('# Slide 2');
  });

  it('sanitizes dangerous scripts and event handlers in markdown and HTML', () => {
    const maliciousMd = '# Hi\n<script>alert(1)</script><img src="x" onerror="alert(2)">';
    const cleanMd = renderSanitizedMarkdown(maliciousMd);
    expect(cleanMd).not.toContain('<script');
    expect(cleanMd).not.toContain('onerror');

    const maliciousHtml = '<h1>Deck</h1><script>evil()</script><div onclick="hack()">ok</div>';
    const cleanHtml = sanitizeHtmlDocument(maliciousHtml);
    expect(cleanHtml).toContain('<h1>Deck</h1>');
    expect(cleanHtml).not.toContain('<script');
    expect(cleanHtml).not.toContain('onclick');
  });

  it('loads markdown, plain text, HTML, image, CSV, and video files into unified DeckDocument pages', async () => {
    const mdFile = new File(['# Page 1\n---\n# Page 2'], 'talk.md', {
      type: 'text/markdown',
    });
    const mdDeck = await loadDocument(mdFile);
    expect(mdDeck.kind).toBe('markdown');
    expect(mdDeck.pages).toHaveLength(2);

    const txtFile = new File(['Hello workshop'], 'notes.txt', {
      type: 'text/plain',
    });
    const txtDeck = await loadDocument(txtFile);
    expect(txtDeck.kind).toBe('text');
    expect(txtDeck.pages[0].plainText).toBe('Hello workshop');

    const htmlFile = new File(['<p>Slide body</p>'], 'slides.html', {
      type: 'text/html',
    });
    const htmlDeck = await loadDocument(htmlFile);
    expect(htmlDeck.kind).toBe('html');
    expect(htmlDeck.pages[0].isolateStyles).toBe(true);

    const imgFile = new File(['pngbytes'], 'diagram.png', {
      type: 'image/png',
    });
    const imgDeck = await loadDocument(imgFile);
    expect(imgDeck.kind).toBe('image');
    expect(imgDeck.pages[0].imageUrl).toBe('blob:mock-object-url');
    imgDeck.dispose();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-object-url');

    const csvFile = new File(['Name,Score\nAlice,95\nBob,88'], 'results.csv', {
      type: 'text/csv',
    });
    const csvDeck = await loadDocument(csvFile);
    expect(csvDeck.kind).toBe('spreadsheet');
    expect(csvDeck.pages).toHaveLength(1);
    expect(csvDeck.pages[0].sanitizedHtml).toContain('Alice');

    const videoFile = new File(['mp4bytes'], 'demo.mp4', {
      type: 'video/mp4',
    });
    const videoDeck = await loadDocument(videoFile);
    expect(videoDeck.kind).toBe('video');
    expect(videoDeck.pages).toHaveLength(1);
    expect(videoDeck.pages[0].type).toBe('video');
    expect(videoDeck.pages[0].videoUrl).toBe('blob:mock-object-url');
  });

  it('throws clear errors for unsupported files and unreachable converter', async () => {
    const zipFile = new File(['pk'], 'archive.zip', {
      type: 'application/zip',
    });
    await expect(loadDocument(zipFile)).rejects.toMatchObject({
      name: 'DocumentLoadError',
      code: 'UNSUPPORTED_TYPE',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('ECONNREFUSED'))),
    );
    const pptxFile = new File(['pptx'], 'talk.pptx');
    await expect(loadDocument(pptxFile)).rejects.toBeInstanceOf(
      DocumentLoadError,
    );
    await expect(loadDocument(pptxFile)).rejects.toMatchObject({
      code: 'REQUIRES_CONVERTER',
    });
  });

  it('creates a multi-slide demo deck', () => {
    const demo = createDemoDeck();
    expect(demo.fileName).toBe('GestureDeck-Intro.md');
    expect(demo.pages.length).toBeGreaterThanOrEqual(3);
  });
});
