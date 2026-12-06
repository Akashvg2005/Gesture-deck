import { Clock, Pause, Play, RotateCcw, StickyNote } from 'lucide-react';
import { formatElapsedTime } from '../presenter/presenterSync';

interface NotesPanelProps {
  pageNumber: number;
  pageLabel: string;
  noteText: string;
  onChangeNote: (text: string) => void;
  elapsedSeconds: number;
  timerRunning: boolean;
  onToggleTimer: () => void;
  onResetTimer: () => void;
}

export function NotesPanel({
  pageNumber,
  pageLabel,
  noteText,
  onChangeNote,
  elapsedSeconds,
  timerRunning,
  onToggleTimer,
  onResetTimer,
}: NotesPanelProps) {
  return (
    <aside className="gd-notes-panel" aria-label="Speaker notes and timer">
      <div className="gd-notes-timer-card">
        <div className="gd-timer-display">
          <Clock size={16} />
          <span className="gd-timer-value">
            {formatElapsedTime(elapsedSeconds)}
          </span>
          <span className={`gd-timer-state ${timerRunning ? 'gd-timer-live' : ''}`}>
            {timerRunning ? 'Running' : 'Paused'}
          </span>
        </div>
        <div className="gd-timer-actions">
          <button
            type="button"
            className="gd-mini-btn"
            onClick={onToggleTimer}
            title="Start/Pause timer (T or Thumbs Up)"
          >
            {timerRunning ? <Pause size={13} /> : <Play size={13} />}
            <span>{timerRunning ? 'Pause' : 'Start'}</span>
          </button>
          <button
            type="button"
            className="gd-mini-btn"
            onClick={onResetTimer}
            title="Reset timer"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      <div className="gd-notes-header">
        <StickyNote size={15} />
        <span>
          Speaker Notes · {pageLabel} (Page {pageNumber})
        </span>
      </div>

      <textarea
        className="gd-notes-textarea"
        value={noteText}
        onChange={(e) => onChangeNote(e.target.value)}
        placeholder="Type speaker notes for this page (auto-saved locally and synced to Presenter View)…"
        aria-label={`Speaker notes for page ${pageNumber}`}
      />
    </aside>
  );
}
