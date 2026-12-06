import { formatPageNumber } from '../Stage/Stage';
import styles from './CinematicNotesPanel.module.css';

interface CinematicNotesPanelProps {
  open: boolean;
  currentIndex: number;
  totalPages: number;
  noteText: string;
  onChangeNote: (text: string) => void;
}

export function CinematicNotesPanel({
  open,
  currentIndex,
  totalPages,
  noteText,
  onChangeNote,
}: CinematicNotesPanelProps) {
  return (
    <aside
      className={`${styles.panel} ${open ? '' : styles.panelHidden}`}
      aria-label="Speaker notes"
      aria-hidden={!open}
    >
      <div className={styles.header}>
        <span className={styles.title}>Speaker Notes</span>
        <span className={styles.pageTag}>
          <span className={styles.pageCurrent}>
            {formatPageNumber(currentIndex + 1)}
          </span>
          <span className={styles.pageTotal}>
            {' '}
            / {formatPageNumber(totalPages)}
          </span>
        </span>
      </div>

      <textarea
        className={styles.textarea}
        value={noteText}
        tabIndex={open ? 0 : -1}
        onChange={(e) => onChangeNote(e.target.value)}
        placeholder="Notes for this page…"
        aria-label={`Speaker notes for page ${currentIndex + 1}`}
      />
    </aside>
  );
}
