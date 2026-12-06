import {
  ANNOTATION_COLORS,
  STROKE_SIZE_SCALES,
  type DrawingToolId,
} from '../../annotations/types';
import styles from './DrawingToolkit.module.css';

interface DrawingToolkitProps {
  open: boolean;
  activeTool: DrawingToolId;
  pointerDrawingActive: boolean;
  strokeColor: string;
  sizeScale: number;
  canUndo: boolean;
  canClear: boolean;
  onSelectTool: (tool: DrawingToolId) => void;
  onSelectColor: (color: string) => void;
  onSelectSizeScale: (scale: number) => void;
  onUndo: () => void;
  onClear: () => void;
}

function ToolIcon({ tool }: { tool: DrawingToolId }) {
  switch (tool) {
    case 'pen':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M4 16L6 11L14 3L17 6L9 14L4 16Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'marker':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M5 15L8 9L14 3L17 6L11 12L5 15Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M4 17H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'highlighter':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <rect x="4" y="12" width="12" height="4" rx="1" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.2" />
          <path d="M7 11L12 3L16 5L11 12" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'brush':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M4 15C6 15 7 13 8 11C9 9 11 9 12 10C13 11 13 13 11 14C9 15 6 16 4 15Z" stroke="currentColor" strokeWidth="1.4" />
          <path d="M11 9L16 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'eraser':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
          <path d="M4 14L9 9L14 14L11 17H6L4 14Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9 9L13 5L17 9L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
  }
}

const TOOLS: Array<{ id: DrawingToolId; label: string; title: string }> = [
  { id: 'pen', label: 'Pen', title: 'Fine Pen (D)' },
  { id: 'marker', label: 'Marker', title: 'Bold Marker' },
  { id: 'highlighter', label: 'Hilite', title: 'Translucent Highlighter' },
  { id: 'brush', label: 'Brush', title: 'Soft Brush' },
  { id: 'eraser', label: 'Erase', title: 'Selective Stroke Eraser (E)' },
];

export function DrawingToolkit({
  open,
  activeTool,
  pointerDrawingActive,
  strokeColor,
  sizeScale,
  canUndo,
  canClear,
  onSelectTool,
  onSelectColor,
  onSelectSizeScale,
  onUndo,
  onClear,
}: DrawingToolkitProps) {
  return (
    <aside
      className={`${styles.sidebar} ${open ? '' : styles.sidebarHidden}`}
      aria-label="Drawing toolkit"
      aria-hidden={!open}
    >
      <span className={styles.sectionLabel}>Tools</span>

      {TOOLS.map((t) => {
        const isSelected =
          activeTool === t.id && (pointerDrawingActive || t.id === 'eraser');
        const isToolActive = activeTool === t.id;
        return (
          <button
            key={t.id}
            type="button"
            tabIndex={open ? 0 : -1}
            className={`${styles.toolBtn} ${
              isSelected || isToolActive ? styles.toolBtnActive : ''
            }`}
            aria-pressed={isToolActive}
            title={t.title}
            onClick={() => onSelectTool(t.id)}
          >
            <ToolIcon tool={t.id} />
            <span>{t.label}</span>
          </button>
        );
      })}

      <span className={styles.divider} aria-hidden="true" />

      <div className={styles.sizeRow} aria-label="Stroke size">
        {STROKE_SIZE_SCALES.map((s) => (
          <button
            key={s.id}
            type="button"
            tabIndex={open ? 0 : -1}
            className={`${styles.sizeBtn} ${
              sizeScale === s.scale ? styles.sizeBtnActive : ''
            }`}
            onClick={() => onSelectSizeScale(s.scale)}
            title={`Size ${s.label}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <span className={styles.divider} aria-hidden="true" />

      <div className={styles.swatchCol} aria-label="Ink color">
        {ANNOTATION_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            tabIndex={open ? 0 : -1}
            className={`${styles.swatch} ${
              strokeColor === c.value ? styles.swatchActive : ''
            }`}
            style={{ backgroundColor: c.value }}
            aria-label={`${c.label} ink`}
            title={c.label}
            onClick={() => onSelectColor(c.value)}
          />
        ))}
      </div>

      <span className={styles.divider} aria-hidden="true" />

      <button
        type="button"
        tabIndex={open ? 0 : -1}
        className={styles.actionBtn}
        disabled={!canUndo}
        title="Undo last stroke (Z)"
        onClick={onUndo}
      >
        Undo
      </button>

      <button
        type="button"
        tabIndex={open ? 0 : -1}
        className={styles.actionBtn}
        disabled={!canClear}
        title="Clear all strokes (C)"
        onClick={onClear}
      >
        Clear
      </button>
    </aside>
  );
}
