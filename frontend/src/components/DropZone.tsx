import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Play,
  Presentation,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { ACCEPT_FILE_ATTRIBUTE } from '../loaders';
import {
  checkConverterHealth,
  DEFAULT_CONVERTER_URL,
  type ConverterHealth,
} from '../loaders/officeLoader';

interface DropZoneProps {
  onFileSelected: (file: File) => void;
  onLaunchDemo: () => void;
  onOpenCalibration: () => void;
  splitMarkdownSlides: boolean;
  onToggleSplitMarkdown: (enabled: boolean) => void;
  converterUrl: string;
  onConverterUrlChange: (url: string) => void;
  isLoading: boolean;
  errorMessage: string | null;
}

export function DropZone({
  onFileSelected,
  onLaunchDemo,
  onOpenCalibration,
  splitMarkdownSlides,
  onToggleSplitMarkdown,
  converterUrl,
  onConverterUrlChange,
  isLoading,
  errorMessage,
}: DropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [converterHealth, setConverterHealth] = useState<ConverterHealth>({
    online: false,
    libreofficeAvailable: false,
  });

  useEffect(() => {
    let active = true;
    const poll = async () => {
      const status = await checkConverterHealth(converterUrl);
      if (active) setConverterHealth(status);
    };
    void poll();
    const id = window.setInterval(() => void poll(), 8000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [converterUrl]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div className="gd-landing">
      <header className="gd-brand-header">
        <div className="gd-brand-mark">
          <span className="gd-logo-badge">GD</span>
          <div>
            <h1 className="gd-brand-title">GestureDeck</h1>
            <p className="gd-brand-subtitle">
              Touch-free, local-first presentation stage for technical talks &amp; workshops
            </p>
          </div>
        </div>
        <div className="gd-header-pills">
          <div
            className={`gd-status-chip ${converterHealth.online && converterHealth.libreofficeAvailable ? 'gd-chip-ok' : 'gd-chip-muted'}`}
            title={`Office converter at ${converterUrl}`}
          >
            <span
              className={`gd-dot ${converterHealth.online && converterHealth.libreofficeAvailable ? 'gd-dot-green' : 'gd-dot-amber'}`}
            />
            <span>
              {converterHealth.online
                ? converterHealth.libreofficeAvailable
                  ? 'Office Converter Ready'
                  : 'Converter Online (No LibreOffice)'
                : 'Office Converter Offline'}
            </span>
          </div>
          <div
            className="gd-privacy-pill"
            title="No video frames ever leave your device"
          >
            <ShieldCheck size={16} />
            <span>100% Local Tracking · Offline-Ready</span>
          </div>
        </div>
      </header>

      <main className="gd-landing-main">
        <div
          className={`gd-dropzone ${isDragging ? 'gd-dropzone-active' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          role="region"
          aria-label="Document upload drop zone"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT_FILE_ATTRIBUTE}
            className="gd-hidden-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onFileSelected(file);
              }
              e.target.value = '';
            }}
          />

          <div className="gd-dropzone-icon">
            <FolderOpen size={36} strokeWidth={1.6} />
          </div>

          <h2 className="gd-dropzone-heading">
            {isLoading
              ? 'Loading & preparing pages…'
              : 'Drop any presentation, document, spreadsheet, or media file'}
          </h2>
          <p className="gd-dropzone-subtext">
            Every supported file becomes an ordered deck of pages in one unified viewer.
          </p>

          <div className="gd-dropzone-actions">
            <button
              type="button"
              className="gd-btn gd-btn-primary"
              disabled={isLoading}
              onClick={() => fileInputRef.current?.click()}
            >
              <FolderOpen size={18} />
              <span>Choose File</span>
            </button>

            <button
              type="button"
              className="gd-btn gd-btn-secondary"
              disabled={isLoading}
              onClick={onLaunchDemo}
            >
              <Play size={18} />
              <span>Try Sample Deck</span>
            </button>

            <button
              type="button"
              className="gd-btn gd-btn-secondary"
              onClick={onOpenCalibration}
            >
              <Sliders size={18} />
              <span>Calibrate &amp; Settings</span>
            </button>
          </div>

          <div className="gd-landing-options">
            <label className="gd-option-row">
              <input
                type="checkbox"
                checked={splitMarkdownSlides}
                onChange={(e) => onToggleSplitMarkdown(e.target.checked)}
              />
              <span>
                Split Markdown files into slides on <code>---</code> dividers
              </span>
            </label>

            <label className="gd-converter-input-row">
              <span>Converter URL:</span>
              <input
                type="url"
                value={converterUrl}
                onChange={(e) => onConverterUrlChange(e.target.value)}
                placeholder={DEFAULT_CONVERTER_URL}
                className="gd-converter-input"
              />
            </label>
          </div>
        </div>

        {errorMessage && (
          <div className="gd-error-banner" role="alert">
            <AlertCircle size={18} className="gd-error-icon" />
            <span>{errorMessage}</span>
          </div>
        )}

        <section className="gd-format-grid" aria-label="Supported formats">
          <div className="gd-format-card">
            <FileText size={18} />
            <div>
              <strong>PDF Documents</strong>
              <span>.pdf · HiDPI local pdf.js canvas</span>
            </div>
          </div>
          <div className="gd-format-card">
            <Presentation size={18} />
            <div>
              <strong>PowerPoint &amp; Word</strong>
              <span>.pptx, .ppt, .odp, .docx, .doc, .odt + PPTX notes</span>
            </div>
          </div>
          <div className="gd-format-card">
            <FileSpreadsheet size={18} />
            <div>
              <strong>Spreadsheets</strong>
              <span>.xlsx, .csv · One sheet per page</span>
            </div>
          </div>
          <div className="gd-format-card">
            <ImageIcon size={18} />
            <div>
              <strong>Images</strong>
              <span>.png, .jpg, .gif, .svg, .webp</span>
            </div>
          </div>
          <div className="gd-format-card">
            <Film size={18} />
            <div>
              <strong>Video</strong>
              <span>.mp4, .webm · Single stage with play/pause</span>
            </div>
          </div>
          <div className="gd-format-card">
            <Sparkles size={18} />
            <div>
              <strong>Markdown, Text &amp; HTML</strong>
              <span>.md, .txt, .html · Sanitized stage</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
