import { beforeEach, describe, expect, it } from 'vitest';
import {
  loadGestureSettings,
  loadSavedDeckNotes,
  saveDeckNotes,
  saveGestureSettings,
} from '../../settings/storage';
import { DEFAULT_GESTURE_SETTINGS } from '../../types/gesture';
import { formatElapsedTime } from '../presenterSync';

describe('Presenter Utilities & LocalStorage Settings (Phases 6–7)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('formats elapsed time cleanly', () => {
    expect(formatElapsedTime(0)).toBe('00:00');
    expect(formatElapsedTime(65)).toBe('01:05');
    expect(formatElapsedTime(3665)).toBe('01:01:05');
  });

  it('persists and restores calibrated gesture settings and custom mappings', () => {
    expect(loadGestureSettings()).toEqual(DEFAULT_GESTURE_SETTINGS);

    const updated = {
      ...DEFAULT_GESTURE_SETTINGS,
      swipeSensitivity: 0.85,
      pinchDistanceThreshold: 0.44,
      cooldownMs: 900,
      mirrorCamera: false,
      mapping: {
        ...DEFAULT_GESTURE_SETTINGS.mapping,
        thumbsUp: 'next_page' as const,
      },
    };

    saveGestureSettings(updated);
    expect(loadGestureSettings()).toEqual(updated);
  });

  it('persists per-page speaker notes in localStorage', () => {
    saveDeckNotes('ieee-talk.pptx', {
      0: 'Welcome everyone to IEEE workshop',
      3: 'Show live architecture diagram',
    });

    const restored = loadSavedDeckNotes('ieee-talk.pptx');
    expect(restored[0]).toBe('Welcome everyone to IEEE workshop');
    expect(restored[3]).toBe('Show live architecture diagram');
  });
});
