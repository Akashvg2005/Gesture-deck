import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { drawHandLandmarks } from '../gesture/mediapipeTracker';
import { useHandGestureEngine } from '../gesture/useHandGestureEngine';
import {
  DEFAULT_GESTURE_MAPPING,
  DEFAULT_GESTURE_SETTINGS,
  type GestureMapping,
  type GestureSettings,
  type LogicalAction,
} from '../types/gesture';

interface CalibrationModalProps {
  settings: GestureSettings;
  onUpdateSettings: (next: GestureSettings) => void;
  onClose: () => void;
}

const ACTION_OPTIONS: Array<{ value: LogicalAction; label: string }> = [
  { value: 'next_page', label: 'Next Page' },
  { value: 'prev_page', label: 'Previous Page' },
  { value: 'zoom_pan', label: 'Zoom & Pan' },
  { value: 'laser', label: 'Laser Pointer' },
  { value: 'draw', label: 'Draw Annotations' },
  { value: 'clear_annotations', label: 'Clear Page Annotations' },
  { value: 'toggle_timer', label: 'Toggle Presenter Timer' },
  { value: 'toggle_thumbnails', label: 'Toggle Thumbnails' },
  { value: 'toggle_video_play', label: 'Play / Pause Video' },
];

const MAPPING_LABELS: Array<{ key: keyof GestureMapping; label: string }> = [
  { key: 'swipeLeft', label: 'Swipe Left' },
  { key: 'swipeRight', label: 'Swipe Right' },
  { key: 'swipeUp', label: 'Swipe Up' },
  { key: 'pinch', label: 'Pinch & Move' },
  { key: 'indexPoint', label: 'Index Point' },
  { key: 'drawPose', label: 'Draw Pose (Index + Middle)' },
  { key: 'fistHold', label: 'Fist Held 1s' },
  { key: 'palmHold', label: 'Open Palm Held 1s' },
  { key: 'thumbsUp', label: 'Thumbs Up' },
  { key: 'thumbsDown', label: 'Thumbs Down' },
];

export function CalibrationModal({
  settings,
  onUpdateSettings,
  onClose,
}: CalibrationModalProps) {
  const [showPreview, setShowPreview] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const {
    isActive,
    isInitializing,
    error,
    devices,
    frameResult,
    stream,
    start,
    stop,
    refreshDevices,
  } = useHandGestureEngine({ settings });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    if (stream) {
      void video.play().catch(() => {});
    }
  }, [stream]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!showLandmarks || !frameResult.landmarks) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    drawHandLandmarks(
      ctx,
      frameResult.landmarks,
      canvas.width,
      canvas.height,
      settings.mirrorCamera,
    );
  }, [frameResult.landmarks, settings.mirrorCamera, showLandmarks]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const updateField = <K extends keyof GestureSettings>(
    key: K,
    value: GestureSettings[K],
  ) => {
    onUpdateSettings({
      ...settings,
      [key]: value,
    });
  };

  const updateMapping = (key: keyof GestureMapping, action: LogicalAction) => {
    onUpdateSettings({
      ...settings,
      mapping: {
        ...settings.mapping,
        [key]: action,
      },
    });
  };

  return (
    <div
      className="gd-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gesture Calibration and Settings"
    >
      <div className="gd-modal">
        <header className="gd-modal-header">
          <div className="gd-modal-title">
            <Sliders size={18} />
            <h2>Calibration &amp; Gesture Settings</h2>
          </div>
          <button
            type="button"
            className="gd-icon-btn"
            onClick={() => {
              stop();
              onClose();
            }}
            aria-label="Close calibration"
          >
            <X size={18} />
          </button>
        </header>

        <div className="gd-modal-body">
          <div className="gd-calibration-privacy">
            <ShieldCheck size={16} />
            <span>
              All camera frames are processed locally via MediaPipe WASM. No video is ever uploaded or stored.
            </span>
          </div>

          <div className="gd-calibration-grid">
            {/* Left Column: Camera Preview & Live Status */}
            <section className="gd-cal-section">
              <h3>Camera &amp; Live Landmark Test</h3>

              <div className="gd-cal-camera-row">
                <select
                  className="gd-select"
                  aria-label="Select camera"
                  value={settings.selectedCameraId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    updateField('selectedCameraId', nextId);
                    if (isActive) {
                      void start(nextId);
                    }
                  }}
                >
                  <option value="">Default System Camera</option>
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="gd-icon-btn"
                  onClick={() => void refreshDevices()}
                  title="Refresh camera list"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              <div className="gd-cal-controls">
                <button
                  type="button"
                  className={`gd-btn ${isActive ? 'gd-btn-secondary' : 'gd-btn-primary'}`}
                  disabled={isInitializing}
                  onClick={() => (isActive ? stop() : void start())}
                >
                  <Camera size={16} />
                  <span>
                    {isInitializing
                      ? 'Starting Camera…'
                      : isActive
                        ? 'Stop Test'
                        : 'Start Calibration Test'}
                  </span>
                </button>

                <label className="gd-check-inline">
                  <input
                    type="checkbox"
                    checked={showPreview}
                    onChange={(e) => setShowPreview(e.target.checked)}
                  />
                  <span>Preview</span>
                </label>

                <label className="gd-check-inline">
                  <input
                    type="checkbox"
                    checked={showLandmarks}
                    onChange={(e) => setShowLandmarks(e.target.checked)}
                  />
                  <span>Landmarks</span>
                </label>
              </div>

              {error && (
                <div className="gd-error-banner" role="alert">
                  <AlertTriangle size={16} className="gd-error-icon" />
                  <span>{error}</span>
                </div>
              )}

              <div className="gd-cal-preview-box">
                {showPreview && isActive ? (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className={`gd-camera-video ${settings.mirrorCamera ? 'gd-mirrored' : ''}`}
                    />
                    <canvas
                      ref={canvasRef}
                      width={360}
                      height={240}
                      className="gd-landmark-canvas"
                    />
                  </>
                ) : (
                  <div className="gd-cal-placeholder">
                    {isActive
                      ? 'Camera preview hidden (tracking still active)'
                      : 'Press "Start Calibration Test" to preview landmarks'}
                  </div>
                )}
              </div>

              <div className="gd-cal-status-row">
                <span
                  className={`gd-dot ${
                    !isActive
                      ? 'gd-dot-amber'
                      : frameResult.handVisible
                        ? 'gd-dot-green'
                        : 'gd-dot-amber'
                  }`}
                />
                <strong>
                  {isActive ? 'Gesture control ON' : 'Gesture control OFF'}
                </strong>
                <span>·</span>
                <span>
                  {isActive
                    ? frameResult.handVisible
                      ? `${frameResult.statusLabel} (${Math.round(frameResult.confidence * 100)}%)`
                      : 'Warning: Hand not visible in frame'
                    : 'Idle'}
                </span>
              </div>
            </section>

            {/* Right Column: Sliders & Configurable Mapping */}
            <section className="gd-cal-section">
              <h3>Sensitivity &amp; Thresholds</h3>

              <label className="gd-slider-row">
                <div className="gd-slider-label">
                  <span>Swipe Speed Sensitivity</span>
                  <strong>{Math.round(settings.swipeSensitivity * 100)}%</strong>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={settings.swipeSensitivity}
                  onChange={(e) =>
                    updateField('swipeSensitivity', Number(e.target.value))
                  }
                />
              </label>

              <label className="gd-slider-row">
                <div className="gd-slider-label">
                  <span>Pinch Distance Threshold</span>
                  <strong>{settings.pinchDistanceThreshold.toFixed(2)}</strong>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.6}
                  step={0.02}
                  value={settings.pinchDistanceThreshold}
                  onChange={(e) =>
                    updateField('pinchDistanceThreshold', Number(e.target.value))
                  }
                />
              </label>

              <label className="gd-slider-row">
                <div className="gd-slider-label">
                  <span>Confidence Threshold</span>
                  <strong>{Math.round(settings.confidenceThreshold * 100)}%</strong>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={0.95}
                  step={0.02}
                  value={settings.confidenceThreshold}
                  onChange={(e) =>
                    updateField('confidenceThreshold', Number(e.target.value))
                  }
                />
              </label>

              <label className="gd-slider-row">
                <div className="gd-slider-label">
                  <span>Gesture Cooldown</span>
                  <strong>{settings.cooldownMs} ms</strong>
                </div>
                <input
                  type="range"
                  min={300}
                  max={1500}
                  step={50}
                  value={settings.cooldownMs}
                  onChange={(e) =>
                    updateField('cooldownMs', Number(e.target.value))
                  }
                />
              </label>

              <label className="gd-check-inline gd-mirror-check">
                <input
                  type="checkbox"
                  checked={settings.mirrorCamera}
                  onChange={(e) =>
                    updateField('mirrorCamera', e.target.checked)
                  }
                />
                <span>Mirror camera horizontally (natural mirror mode)</span>
              </label>

              <h3 className="gd-mapping-heading">Gesture Mapping</h3>
              <div className="gd-mapping-grid">
                {MAPPING_LABELS.map((item) => (
                  <label key={item.key} className="gd-mapping-row">
                    <span>{item.label}</span>
                    <select
                      className="gd-select"
                      value={settings.mapping[item.key]}
                      onChange={(e) =>
                        updateMapping(item.key, e.target.value as LogicalAction)
                      }
                    >
                      {ACTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>

        <footer className="gd-modal-footer">
          <button
            type="button"
            className="gd-btn gd-btn-secondary"
            onClick={() =>
              onUpdateSettings({
                ...DEFAULT_GESTURE_SETTINGS,
                mapping: { ...DEFAULT_GESTURE_MAPPING },
              })
            }
          >
            <RotateCcw size={15} />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            className="gd-btn gd-btn-primary"
            onClick={() => {
              stop();
              onClose();
            }}
          >
            <span>Done (Saved to localStorage)</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
