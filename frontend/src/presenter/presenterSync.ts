import type { DeckPage, DocumentKind } from '../types/document';

export const PRESENTER_CHANNEL_NAME = 'gesturedeck-presenter';

export interface PresenterSyncState {
  deckId: string;
  fileName: string;
  kind: DocumentKind;
  currentIndex: number;
  pages: DeckPage[];
  notesByPage: Record<number, string>;
  pdfBlobUrl?: string;
  elapsedSeconds: number;
  timerRunning: boolean;
  gestureActive: boolean;
  gestureStatus: string;
}

export type PresenterMessage =
  | { type: 'SYNC_STATE'; payload: PresenterSyncState }
  | { type: 'REQUEST_SYNC' }
  | { type: 'CMD_NEXT' }
  | { type: 'CMD_PREV' }
  | { type: 'CMD_GOTO'; index: number }
  | { type: 'CMD_TOGGLE_TIMER' }
  | { type: 'CMD_RESET_TIMER' }
  | { type: 'CMD_UPDATE_NOTES'; pageIndex: number; text: string };

export function formatElapsedTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function createPresenterChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') {
    return null;
  }
  return new BroadcastChannel(PRESENTER_CHANNEL_NAME);
}
