import JSZip from 'jszip';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { extractPptxNotes } from '../pptxNotes.js';
import { createConverterApp } from '../server.js';

async function buildMockPptxBuffer() {
  const zip = new JSZip();

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <p:sldIdLst>
        <p:sldId id="256" r:id="rId1"/>
        <p:sldId id="257" r:id="rId2"/>
      </p:sldIdLst>
    </p:presentation>`,
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
    </Relationships>`,
  );

  zip.file('ppt/slides/slide1.xml', '<p:sld/>');
  zip.file('ppt/slides/slide2.xml', '<p:sld/>');

  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>
    </Relationships>`,
  );

  zip.file(
    'ppt/notesSlides/notesSlide1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld>
        <p:spTree>
          <p:sp>
            <p:nvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr>
          </p:sp>
          <p:sp>
            <p:nvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
            <p:txBody>
              <a:p><a:r><a:t>Intro talking point</a:t></a:r></a:p>
              <a:p><a:r><a:t>Second line of notes</a:t></a:r></a:p>
            </p:txBody>
          </p:sp>
          <p:sp>
            <p:nvSpPr><p:nvPr><p:ph type="sldNum" idx="10"/></p:nvPr></p:nvSpPr>
            <p:txBody>
              <a:p><a:r><a:t>1</a:t></a:r></a:p>
            </p:txBody>
          </p:sp>
        </p:spTree>
      </p:cSld>
    </p:notes>`,
  );

  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('GestureDeck Converter Service', () => {
  it('extracts PPTX speaker notes per slide and ignores sldNum placeholders', async () => {
    const buffer = await buildMockPptxBuffer();
    const notes = await extractPptxNotes(buffer);
    expect(notes).toEqual(['Intro talking point\nSecond line of notes', '']);
  });

  it('serves /health, /convert (PDF & JSON), /notes, and rejects unsupported types', async () => {
    const fakePdf = Buffer.from('%PDF-1.4\n%%EOF');
    const app = createConverterApp({
      findLibreOfficeBinary: async () => '/usr/bin/soffice',
      convertOfficeBufferToPdf: async () => fakePdf,
    });

    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.libreofficeAvailable).toBe(true);

    const pptxBuffer = await buildMockPptxBuffer();

    const pdfRes = await request(app)
      .post('/convert')
      .attach('file', pptxBuffer, 'deck.pptx');
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).toString('utf8')).toContain('%PDF-1.4');

    const jsonRes = await request(app)
      .post('/convert?format=json')
      .attach('file', pptxBuffer, 'deck.pptx');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.notes).toEqual([
      'Intro talking point\nSecond line of notes',
      '',
    ]);
    expect(Buffer.from(jsonRes.body.pdfBase64, 'base64').toString('utf8')).toContain('%PDF-1.4');

    const notesRes = await request(app)
      .post('/notes')
      .attach('file', pptxBuffer, 'deck.pptx');
    expect(notesRes.status).toBe(200);
    expect(notesRes.body.notes).toEqual([
      'Intro talking point\nSecond line of notes',
      '',
    ]);

    const badRes = await request(app)
      .post('/convert')
      .attach('file', Buffer.from('abc'), 'malware.exe');
    expect(badRes.status).toBe(415);
  });

  it('enforces rate limits, concurrency caps, and CORS allowlist', async () => {
    let markEntered;
    const enteredPromise = new Promise((resolve) => {
      markEntered = resolve;
    });
    let releaseLock;
    const lockPromise = new Promise((resolve) => {
      releaseLock = resolve;
    });

    const app = createConverterApp({
      allowedOrigins: new Set(['https://gesturedeck.example.com']),
      rateLimitMax: 3,
      rateLimitWindowMs: 60000,
      maxConcurrentConversions: 1,
      findLibreOfficeBinary: async () => '/usr/bin/soffice',
      convertOfficeBufferToPdf: async () => {
        markEntered();
        await lockPromise;
        return Buffer.from('%PDF-1.4\n%%EOF');
      },
    });

    const allowedCors = await request(app)
      .get('/health')
      .set('Origin', 'https://gesturedeck.example.com');
    expect(allowedCors.headers['access-control-allow-origin']).toBe(
      'https://gesturedeck.example.com',
    );

    const blockedCors = await request(app)
      .get('/health')
      .set('Origin', 'https://evil.example.com');
    expect(blockedCors.headers['access-control-allow-origin']).toBeUndefined();

    const pptxBuffer = await buildMockPptxBuffer();

    // Start first conversion and wait until it occupies the single concurrency slot
    const firstPromise = request(app)
      .post('/convert')
      .attach('file', pptxBuffer, 'deck.pptx')
      .then((res) => res);
    await enteredPromise;

    // Second concurrent conversion returns 503 immediately
    const busyRes = await request(app)
      .post('/convert')
      .attach('file', pptxBuffer, 'deck.pptx');
    expect(busyRes.status).toBe(503);

    releaseLock();
    const firstRes = await firstPromise;
    expect(firstRes.status).toBe(200);

    // Next request consumes slot 3, then 4th hits 429 rate limit
    const req3 = await request(app)
      .post('/notes')
      .attach('file', pptxBuffer, 'deck.pptx');
    expect(req3.status).toBe(200);

    const limitedRes = await request(app)
      .post('/notes')
      .attach('file', pptxBuffer, 'deck.pptx');
    expect(limitedRes.status).toBe(429);
  });
});
