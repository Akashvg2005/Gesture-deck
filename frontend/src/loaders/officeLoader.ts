import {
  DocumentLoadError,
  type DeckDocument,
} from '../types/document';
import { loadPdfFromBytes } from './pdfLoader';

export const DEFAULT_CONVERTER_URL =
  (import.meta.env.VITE_CONVERTER_URL as string | undefined) ||
  'http://localhost:3001';

export interface ConverterHealth {
  online: boolean;
  libreofficeAvailable: boolean;
}

export async function checkConverterHealth(
  converterUrl = DEFAULT_CONVERTER_URL,
): Promise<ConverterHealth> {
  try {
    const res = await fetch(`${converterUrl.replace(/\/$/, '')}/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      return { online: false, libreofficeAvailable: false };
    }
    const data = (await res.json()) as { libreofficeAvailable?: boolean };
    return {
      online: true,
      libreofficeAvailable: Boolean(data.libreofficeAvailable),
    };
  } catch {
    return { online: false, libreofficeAvailable: false };
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function loadOfficeDocument(
  file: File,
  extension: string,
  converterUrl = DEFAULT_CONVERTER_URL,
): Promise<DeckDocument> {
  const endpoint = `${converterUrl.replace(/\/$/, '')}/convert?format=json`;
  const formData = new FormData();
  formData.append('file', file, file.name);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new DocumentLoadError(
      `Could not reach the GestureDeck Office Converter at ${converterUrl}. Start it with "docker compose up" or "npm --prefix converter start" to open .${extension} files.`,
      'REQUIRES_CONVERTER',
    );
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) detail = errBody.error;
    } catch {
      // Ignore JSON parse failure
    }
    throw new DocumentLoadError(
      `Failed to convert "${file.name}": ${detail}`,
      response.status === 503 ? 'REQUIRES_CONVERTER' : 'PARSE_ERROR',
    );
  }

  const payload = (await response.json()) as {
    pdfBase64?: string;
    notes?: string[];
  };

  if (!payload.pdfBase64) {
    throw new DocumentLoadError(
      `Converter returned an empty PDF for "${file.name}".`,
      'PARSE_ERROR',
    );
  }

  const pdfBytes = base64ToUint8Array(payload.pdfBase64);
  return loadPdfFromBytes(pdfBytes, file.name, {
    kind: 'office',
    extension,
    speakerNotes: Array.isArray(payload.notes) ? payload.notes : [],
  });
}
