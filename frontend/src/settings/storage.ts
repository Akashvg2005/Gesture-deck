import { DEFAULT_CONVERTER_URL } from '../loaders/officeLoader';
import {
  DEFAULT_FACE_GESTURE_MAPPING,
  DEFAULT_GESTURE_MAPPING,
  DEFAULT_GESTURE_SETTINGS,
  type GestureSettings,
} from '../types/gesture';

const SETTINGS_KEY = 'gesturedeck.settings.v1';
const NOTES_PREFIX = 'gesturedeck.notes.v1.';
const CONVERTER_URL_KEY = 'gesturedeck.converterUrl';
const TRAINING_KEY = 'gesturedeck.training.v1';

export function loadConverterUrl(fallback = DEFAULT_CONVERTER_URL): string {
  try {
    const saved = localStorage.getItem(CONVERTER_URL_KEY);
    if (!saved) return fallback;
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      saved.startsWith('http://localhost') &&
      fallback.startsWith('https://')
    ) {
      return fallback;
    }
    return saved;
  } catch {
    return fallback;
  }
}

export function saveConverterUrl(url: string): void {
  try {
    localStorage.setItem(CONVERTER_URL_KEY, url);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadTrainingProgress(): string[] {
  try {
    const raw = localStorage.getItem(TRAINING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveTrainingProgress(completedIds: string[]): void {
  try {
    localStorage.setItem(TRAINING_KEY, JSON.stringify(completedIds));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadGestureSettings(): GestureSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_GESTURE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GestureSettings>;
    return {
      ...DEFAULT_GESTURE_SETTINGS,
      ...parsed,
      mapping: {
        ...DEFAULT_GESTURE_MAPPING,
        ...(parsed.mapping ?? {}),
      },
      faceMapping: {
        ...DEFAULT_FACE_GESTURE_MAPPING,
        ...(parsed.faceMapping ?? {}),
      },
    };
  } catch {
    return DEFAULT_GESTURE_SETTINGS;
  }
}

export function saveGestureSettings(settings: GestureSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadSavedDeckNotes(fileName: string): Record<number, string> {
  try {
    const raw = localStorage.getItem(`${NOTES_PREFIX}${fileName}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const result: Record<number, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const idx = Number.parseInt(k, 10);
      if (!Number.isNaN(idx) && typeof v === 'string') {
        result[idx] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveDeckNotes(
  fileName: string,
  notes: Record<number, string>,
): void {
  try {
    localStorage.setItem(`${NOTES_PREFIX}${fileName}`, JSON.stringify(notes));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
