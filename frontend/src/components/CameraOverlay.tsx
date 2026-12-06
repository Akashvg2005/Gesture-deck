import { useEffect, useRef } from 'react';
import { EyeOff, ShieldCheck } from 'lucide-react';
import { drawHandLandmarks } from '../gesture/mediapipeTracker';
import type { GestureFrameResult } from '../types/gesture';

interface CameraOverlayProps {
  stream: MediaStream | null;
  frameResult: GestureFrameResult;
  mirror: boolean;
  showLandmarks: boolean;
  onToggleLandmarks: () => void;
  onHidePreview: () => void;
}

export function CameraOverlay({
  stream,
  frameResult,
  mirror,
  showLandmarks,
  onToggleLandmarks,
  onHidePreview,
}: CameraOverlayProps) {
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    if (stream) {
      void video.play().catch(() => {});
    }
  }, [stream]);

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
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
      mirror,
    );
  }, [frameResult.landmarks, mirror, showLandmarks]);

  return (
    <aside
      className="gd-camera-overlay"
      aria-label="Local camera preview and hand landmark overlay"
    >
      <div className="gd-camera-header">
        <span className="gd-camera-title">
          <ShieldCheck size={14} />
          <span>Local Tracking (No Upload)</span>
        </span>
        <div className="gd-camera-actions">
          <button
            type="button"
            className="gd-mini-btn"
            onClick={onToggleLandmarks}
            title="Toggle hand landmark overlay"
          >
            {showLandmarks ? 'Landmarks On' : 'Landmarks Off'}
          </button>
          <button
            type="button"
            className="gd-mini-btn"
            onClick={onHidePreview}
            title="Hide camera preview"
            aria-label="Hide camera preview"
          >
            <EyeOff size={13} />
          </button>
        </div>
      </div>

      <div className="gd-camera-stage">
        <video
          ref={previewVideoRef}
          playsInline
          muted
          className={`gd-camera-video ${mirror ? 'gd-mirrored' : ''}`}
        />
        <canvas
          ref={overlayCanvasRef}
          width={280}
          height={210}
          className="gd-landmark-canvas"
        />
      </div>

      <div className="gd-camera-footer">
        <span
          className={`gd-dot ${frameResult.handVisible ? 'gd-dot-green' : 'gd-dot-amber'}`}
        />
        <span>{frameResult.statusLabel}</span>
      </div>
    </aside>
  );
}
