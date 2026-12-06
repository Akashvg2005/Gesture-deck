import { useEffect, useState } from 'react';
import {
  checkConverterHealth,
  type ConverterHealth,
} from '../../loaders/officeLoader';
import {
  DEFAULT_FACE_GESTURE_MAPPING,
  DEFAULT_GESTURE_MAPPING,
  DEFAULT_GESTURE_SETTINGS,
  type FaceGestureMapping,
  type GestureMapping,
  type GestureSettings,
  type LogicalAction,
} from '../../types/gesture';
import styles from './SettingsPage.module.css';

interface SettingsPageProps {
  settings: GestureSettings;
  converterUrl: string;
  onUpdateSettings: (next: GestureSettings) => void;
  onUpdateConverterUrl: (url: string) => void;
  onBack: () => void;
  onOpenTraining: () => void;
}

interface CameraOption {
  deviceId: string;
  label: string;
}

const ACTION_OPTIONS: Array<{ value: LogicalAction; label: string }> = [
  { value: 'next_page', label: 'Next Page' },
  { value: 'prev_page', label: 'Previous Page' },
  { value: 'toggle_thumbnails', label: 'Toggle Thumbnails' },
  { value: 'zoom_pan', label: 'Zoom & Pan' },
  { value: 'laser', label: 'Laser Pointer' },
  { value: 'draw', label: 'Draw Annotations' },
  { value: 'erase', label: 'Air Eraser (Selective)' },
  { value: 'stop_draw', label: 'Stop Drawing / Erasing' },
  { value: 'clear_annotations', label: 'Clear Page Annotations' },
  { value: 'toggle_timer', label: 'Toggle Presenter Timer' },
  { value: 'toggle_video_play', label: 'Play / Pause Video' },
];

const MAPPING_ITEMS: Array<{ key: keyof GestureMapping; label: string }> = [
  { key: 'rightPinchTap', label: 'Right Pinch-Raise-Tap (Next)' },
  { key: 'leftPinchTap', label: 'Left Pinch-Raise-Tap (Prev)' },
  { key: 'thumbsUp', label: 'Thumbs Up' },
  { key: 'thumbsDown', label: 'Thumbs Down' },
  { key: 'swipeLeft', label: 'Swipe Left' },
  { key: 'swipeRight', label: 'Swipe Right' },
  { key: 'swipeUp', label: 'Swipe Up' },
  { key: 'palmHold', label: 'Open Palm Held 1s' },
  { key: 'pinch', label: 'Pinch & Move' },
  { key: 'indexPoint', label: 'Index Point (1 Finger)' },
  { key: 'drawPose', label: 'Draw Pose (2 Fingers)' },
  { key: 'erasePose', label: 'Air Eraser (3 Fingers)' },
  { key: 'openPalm', label: 'Open Palm (Stop)' },
  { key: 'fistHold', label: 'Fist Held 1s' },
];

const FACE_MAPPING_ITEMS: Array<{
  key: keyof FaceGestureMapping;
  label: string;
}> = [
  { key: 'headTiltRight', label: 'Head Tilt Right 0.5s (Next Slide)' },
  { key: 'headTiltLeft', label: 'Head Tilt Left 0.5s (Previous Slide)' },
  { key: 'doubleBlink', label: 'Double Blink (Sensitive)' },
  { key: 'browRaise', label: 'Raise Eyebrows 0.5s (Sensitive)' },
];

export function SettingsPage({
  settings,
  converterUrl,
  onUpdateSettings,
  onUpdateConverterUrl,
  onBack,
  onOpenTraining,
}: SettingsPageProps) {
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [converterHealth, setConverterHealth] = useState<ConverterHealth>({
    online: false,
    libreofficeAvailable: false,
  });

  const refreshCameras = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setCameras(
        list
          .filter((d) => d.kind === 'videoinput')
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label || `Camera ${idx + 1}`,
          })),
      );
    } catch {
      // Ignore camera list error before permission
    }
  };

  useEffect(() => {
    void refreshCameras();
  }, []);

  useEffect(() => {
    let active = true;
    void checkConverterHealth(converterUrl).then((res) => {
      if (active) setConverterHealth(res);
    });
    return () => {
      active = false;
    };
  }, [converterUrl]);

  const setField = <K extends keyof GestureSettings>(
    key: K,
    value: GestureSettings[K],
  ) => {
    onUpdateSettings({
      ...settings,
      [key]: value,
    });
  };

  const setMapping = (key: keyof GestureMapping, action: LogicalAction) => {
    onUpdateSettings({
      ...settings,
      mapping: {
        ...settings.mapping,
        [key]: action,
      },
    });
  };

  const setFaceMapping = (
    key: keyof FaceGestureMapping,
    action: LogicalAction,
  ) => {
    onUpdateSettings({
      ...settings,
      faceMapping: {
        ...settings.faceMapping,
        [key]: action,
      },
    });
  };

  return (
    <main className={styles.page} aria-label="GestureDeck settings">
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />

      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.eyebrow}>GD · Settings</span>
            <h1 className={styles.title}>Gesture, Camera &amp; Converter Settings</h1>
            <p className={styles.subtitle}>
              All preferences save automatically to localStorage on this device.
            </p>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() =>
                onUpdateSettings({
                  ...DEFAULT_GESTURE_SETTINGS,
                  mapping: { ...DEFAULT_GESTURE_MAPPING },
                  faceMapping: { ...DEFAULT_FACE_GESTURE_MAPPING },
                })
              }
            >
              Reset Defaults
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={onOpenTraining}
            >
              Gesture Training
            </button>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={onBack}
            >
              Done
            </button>
          </div>
        </header>

        <div className={styles.grid}>
          {/* Panel 1: Camera & Detection Tuning */}
          <section className={styles.panel} aria-label="Camera and sensitivity settings">
            <h2 className={styles.panelTitle}>Camera &amp; Sensitivity</h2>

            <div className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Webcam Device</span>
              </div>
              <div className={styles.inlineRow}>
                <select
                  className={styles.select}
                  aria-label="Webcam device"
                  value={settings.selectedCameraId}
                  onChange={(e) => setField('selectedCameraId', e.target.value)}
                >
                  <option value="">Default System Camera</option>
                  {cameras.map((cam) => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void refreshCameras()}
                >
                  Refresh
                </button>
              </div>
            </div>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Swipe Speed Sensitivity</span>
                <strong>{Math.round(settings.swipeSensitivity * 100)}%</strong>
              </div>
              <input
                className={styles.rangeInput}
                type="range"
                min={0.25}
                max={1}
                step={0.05}
                value={settings.swipeSensitivity}
                onChange={(e) =>
                  setField('swipeSensitivity', Number(e.target.value))
                }
              />
            </label>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Pinch Distance Threshold</span>
                <strong>{settings.pinchDistanceThreshold.toFixed(2)}</strong>
              </div>
              <input
                className={styles.rangeInput}
                type="range"
                min={0.2}
                max={0.6}
                step={0.02}
                value={settings.pinchDistanceThreshold}
                onChange={(e) =>
                  setField('pinchDistanceThreshold', Number(e.target.value))
                }
              />
            </label>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Detection Confidence Threshold</span>
                <strong>{Math.round(settings.confidenceThreshold * 100)}%</strong>
              </div>
              <input
                className={styles.rangeInput}
                type="range"
                min={0.5}
                max={0.95}
                step={0.02}
                value={settings.confidenceThreshold}
                onChange={(e) =>
                  setField('confidenceThreshold', Number(e.target.value))
                }
              />
            </label>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Gesture Cooldown</span>
                <strong>{settings.cooldownMs} ms</strong>
              </div>
              <input
                className={styles.rangeInput}
                type="range"
                min={300}
                max={1500}
                step={50}
                value={settings.cooldownMs}
                onChange={(e) => setField('cooldownMs', Number(e.target.value))}
              />
            </label>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Temporal Smoothing Window</span>
                <strong>{settings.smoothingFrames} frames</strong>
              </div>
              <input
                className={styles.rangeInput}
                type="range"
                min={3}
                max={9}
                step={1}
                value={settings.smoothingFrames}
                onChange={(e) =>
                  setField('smoothingFrames', Number(e.target.value))
                }
              />
            </label>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Steady Hold Duration (Fist / Open Palm)</span>
                <strong>{settings.holdDurationMs} ms</strong>
              </div>
              <input
                className={styles.rangeInput}
                type="range"
                min={600}
                max={1500}
                step={100}
                value={settings.holdDurationMs}
                onChange={(e) =>
                  setField('holdDurationMs', Number(e.target.value))
                }
              />
            </label>

            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={settings.mirrorCamera}
                onChange={(e) => setField('mirrorCamera', e.target.checked)}
              />
              <span>Mirror webcam horizontally (natural mirror mode)</span>
            </label>

            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={settings.enableFaceGestures}
                onChange={(e) =>
                  setField('enableFaceGestures', e.target.checked)
                }
              />
              <span>Enable Face Gestures for sensitive tasks</span>
            </label>
          </section>

          {/* Panel 2: Custom Gesture Mappings & Converter */}
          <section className={styles.panel} aria-label="Gesture mappings and converter">
            <h2 className={styles.panelTitle}>Gesture Mapping</h2>

            <div className={styles.mappingList}>
              {MAPPING_ITEMS.map((item) => (
                <label key={item.key} className={styles.mappingRow}>
                  <span>{item.label}</span>
                  <select
                    className={styles.select}
                    value={settings.mapping[item.key]}
                    onChange={(e) =>
                      setMapping(item.key, e.target.value as LogicalAction)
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

            <h2 className={styles.panelTitle}>
              Face Gestures (Sensitive Tasks)
            </h2>

            <div className={styles.mappingList}>
              {FACE_MAPPING_ITEMS.map((item) => (
                <label key={item.key} className={styles.mappingRow}>
                  <span>{item.label}</span>
                  <select
                    className={styles.select}
                    value={settings.faceMapping[item.key]}
                    onChange={(e) =>
                      setFaceMapping(item.key, e.target.value as LogicalAction)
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

            <h2 className={styles.panelTitle}>Office Converter Service</h2>

            <label className={styles.fieldRow}>
              <div className={styles.fieldLabelRow}>
                <span>Converter URL (.pptx, .docx, .odp)</span>
              </div>
              <input
                type="url"
                className={styles.textInput}
                value={converterUrl}
                onChange={(e) => onUpdateConverterUrl(e.target.value)}
                placeholder="http://localhost:3001"
              />
            </label>

            <div className={styles.statusRow}>
              <span
                className={`${styles.dot} ${
                  converterHealth.online && converterHealth.libreofficeAvailable
                    ? styles.dotOk
                    : ''
                }`}
              />
              <span>
                {converterHealth.online
                  ? converterHealth.libreofficeAvailable
                    ? 'Converter online with LibreOffice ready'
                    : 'Converter online (run Docker container for LibreOffice)'
                  : 'Converter offline (PDF, Markdown, HTML, CSV/XLSX, Images & Video work locally)'}
              </span>
            </div>

            <p className={styles.helperText}>
              Tracking runs 100% locally via MediaPipe WASM in Chrome and Edge. Camera
              preview remains off by default during presentations.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
