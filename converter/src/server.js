import cors from 'cors';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  convertOfficeBufferToPdf,
  findLibreOfficeBinary,
  SUPPORTED_OFFICE_EXTENSIONS,
} from './libreoffice.js';
import { extractPptxNotes } from './pptxNotes.js';

function parseAllowedOrigins(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? new Set(list) : null;
}

function createRateLimiter({ windowMs, maxRequests }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        error: 'Too many conversion requests. Please wait a moment and try again.',
      });
      return;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 1000) {
      for (const [ip, timestamps] of hits.entries()) {
        if (timestamps.every((t) => now - t >= windowMs)) {
          hits.delete(ip);
        }
      }
    }
    next();
  };
}

export function createConverterApp(deps = {}) {
  const convertFn = deps.convertOfficeBufferToPdf ?? convertOfficeBufferToPdf;
  const findBinaryFn = deps.findLibreOfficeBinary ?? findLibreOfficeBinary;
  const extractNotesFn = deps.extractPptxNotes ?? extractPptxNotes;

  const allowedOrigins =
    deps.allowedOrigins !== undefined
      ? deps.allowedOrigins
      : parseAllowedOrigins(process.env.ALLOWED_ORIGIN);

  const maxUploadMb = Number.parseInt(process.env.MAX_UPLOAD_MB ?? '50', 10);
  const maxFileSize =
    deps.maxFileSizeBytes ??
    (Number.isFinite(maxUploadMb) && maxUploadMb > 0 ? maxUploadMb : 50) *
      1024 *
      1024;

  const rateLimitMax =
    deps.rateLimitMax ??
    (Number.parseInt(process.env.RATE_LIMIT_MAX ?? '30', 10) || 30);
  const rateLimitWindowMs =
    deps.rateLimitWindowMs ??
    (Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '60000', 10) || 60000);

  const maxConcurrent =
    deps.maxConcurrentConversions ??
    (Number.parseInt(process.env.MAX_CONCURRENT_CONVERSIONS ?? '2', 10) || 2);

  let activeConversions = 0;

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || !allowedOrigins || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
    }),
  );

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxFileSize },
  });

  const limitHeavyRoutes = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: rateLimitMax,
  });

  app.get('/health', async (_req, res) => {
    const binary = await findBinaryFn();
    res.json({
      status: 'ok',
      service: 'gesturedeck-converter',
      libreofficeAvailable: Boolean(binary),
      activeConversions,
      maxConcurrentConversions: maxConcurrent,
      supportedExtensions: Array.from(SUPPORTED_OFFICE_EXTENSIONS),
    });
  });

  app.post('/notes', limitHeavyRoutes, upload.single('file'), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded in field "file".' });
      return;
    }

    const ext = path
      .extname(req.file.originalname)
      .replace(/^\./, '')
      .toLowerCase();
    if (ext !== 'pptx') {
      res.status(400).json({
        error: `Notes extraction currently supports .pptx files (received ".${ext || 'unknown'}").`,
      });
      return;
    }

    try {
      const notes = await extractNotesFn(req.file.buffer);
      res.json({ notes });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to extract PPTX notes.',
      });
    }
  });

  app.post('/convert', limitHeavyRoutes, upload.single('file'), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded in field "file".' });
      return;
    }

    const ext = path
      .extname(req.file.originalname)
      .replace(/^\./, '')
      .toLowerCase();
    if (!SUPPORTED_OFFICE_EXTENSIONS.has(ext)) {
      res.status(415).json({
        error: `Unsupported extension ".${ext || 'unknown'}". Supported: ${Array.from(SUPPORTED_OFFICE_EXTENSIONS).join(', ')}`,
      });
      return;
    }

    if (activeConversions >= maxConcurrent) {
      res.setHeader('Retry-After', '5');
      res.status(503).json({
        error: 'Converter is currently busy processing other decks. Please retry in a few seconds.',
      });
      return;
    }

    activeConversions += 1;
    try {
      const pdfBuffer = await convertFn(req.file.buffer, req.file.originalname);

      if (req.query.format === 'json') {
        const notes =
          ext === 'pptx' ? await extractNotesFn(req.file.buffer) : [];
        res.json({
          pdfBase64: pdfBuffer.toString('base64'),
          notes,
        });
        return;
      }

      const baseName = path.basename(
        req.file.originalname,
        path.extname(req.file.originalname),
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(baseName)}.pdf"`,
      );
      res.send(pdfBuffer);
    } catch (err) {
      if (err && typeof err === 'object' && err.code === 'LIBREOFFICE_MISSING') {
        res.status(503).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Office conversion failed.',
      });
    } finally {
      activeConversions = Math.max(0, activeConversions - 1);
    }
  });

  app.use((err, _req, res, _next) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: `Uploaded file exceeds maximum allowed size (${Math.round(maxFileSize / (1024 * 1024))} MB).`,
      });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unexpected server error.',
    });
  });

  return app;
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const port = Number.parseInt(process.env.PORT ?? '3001', 10);
  const app = createConverterApp();
  app.listen(port, () => {
    console.log(`GestureDeck Converter listening on http://localhost:${port}`);
  });
}
