import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_GESTURE_SETTINGS,
  type GestureEvent,
  type GestureFrameResult,
  type GestureSettings,
} from '../types/gesture';
import { FaceGestureEngine } from './faceGestureEngine';
import { GestureEngine } from './gestureEngine';
import {
  extractDetectedHands,
  extractPrimaryFace,
  getFaceLandmarker,
  getHandLandmarker,
} from './mediapipeTracker';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
}

interface UseHandGestureEngineOptions {
  settings?: GestureSettings;
  onGestureEvent?: (event: GestureEvent) => void;
  onFrame?: (frame: GestureFrameResult) => void;
}

const IDLE_FRAME: GestureFrameResult = {
  handVisible: false,
  confidence: 0,
  pose: 'none',
  statusLabel: 'Gesture control off',
  pointer: null,
  reticlePos: null,
  pinch: null,
  holdProgress: null,
  events: [],
  landmarks: null,
  faceVisible: false,
  faceStatusLabel: 'Face off',
  faceLandmarks: null,
};

export function useHandGestureEngine({
  settings = DEFAULT_GESTURE_SETTINGS,
  onGestureEvent,
  onFrame,
}: UseHandGestureEngineOptions = {}) {
  const [isActive, setIsActive] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [frameResult, setFrameResult] = useState<GestureFrameResult>(IDLE_FRAME);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const engineRef = useRef<GestureEngine>(new GestureEngine(settings));
  const faceEngineRef = useRef<FaceGestureEngine>(
    new FaceGestureEngine(settings.faceMapping),
  );
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const onEventRef = useRef(onGestureEvent);
  onEventRef.current = onGestureEvent;

  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  useEffect(() => {
    engineRef.current.updateSettings(settings);
    faceEngineRef.current.updateConfig(settings.faceMapping);
  }, [settings]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      setDevices(cams);
    } catch {
      // Ignore enumeration errors before permission is granted
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
  }, [refreshDevices]);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    engineRef.current.reset();
    faceEngineRef.current.reset();
    lastVideoTimeRef.current = -1;
    setIsActive(false);
    setIsInitializing(false);
    setFrameResult(IDLE_FRAME);
  }, []);

  const start = useCallback(
    async (cameraIdOverride?: string) => {
      if (isInitializing) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Webcam API (getUserMedia) is not available in this browser.');
        return;
      }

      stop();
      setError(null);
      setIsInitializing(true);

      try {
        const chosenCamera = cameraIdOverride ?? settings.selectedCameraId;
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 },
          ...(chosenCamera
            ? { deviceId: { exact: chosenCamera } }
            : { facingMode: { ideal: 'user' } }),
        };

        const openStreamWithFallback = async (): Promise<MediaStream> => {
          try {
            return await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: false,
            });
          } catch (camErr) {
            if (
              camErr instanceof DOMException &&
              (camErr.name === 'OverconstrainedError' ||
                camErr.name === 'ConstraintNotSatisfiedError')
            ) {
              return navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user' },
                audio: false,
              });
            }
            throw camErr;
          }
        };

        const [stream, landmarker, faceLandmarker] = await Promise.all([
          openStreamWithFallback(),
          getHandLandmarker(),
          settings.enableFaceGestures
            ? getFaceLandmarker().catch(() => null)
            : Promise.resolve(null),
        ]);

        streamRef.current = stream;
        void refreshDevices();

        let video = videoRef.current;
        if (!video) {
          video = document.createElement('video');
          video.playsInline = true;
          video.muted = true;
          videoRef.current = video;
        }
        video.srcObject = stream;
        await video.play();

        setIsActive(true);
        setIsInitializing(false);

        const loop = () => {
          const v = videoRef.current;
          if (!v || !streamRef.current) return;

          if (v.readyState >= 2 && v.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = v.currentTime;
            const now = performance.now();
            const detection = landmarker.detectForVideo(v, now);
            const detectedHands = extractDetectedHands(detection);
            const handResult = engineRef.current.processMultiHandFrame(
              detectedHands,
              now,
            );

            let faceVisible = false;
            let faceStatusLabel = 'Face off';
            let faceLandmarks = null;
            let combinedEvents = handResult.events;

            if (faceLandmarker && settingsRef.current.enableFaceGestures) {
              const faceDetection = faceLandmarker.detectForVideo(v, now);
              const primaryFace = extractPrimaryFace(faceDetection);
              const faceOut = faceEngineRef.current.processFrame(
                primaryFace.landmarks,
                primaryFace.blendshapes,
                now,
              );
              faceVisible = faceOut.faceVisible;
              faceStatusLabel = faceOut.statusLabel;
              faceLandmarks = faceOut.landmarks;
              if (faceOut.events.length > 0) {
                combinedEvents = [...handResult.events, ...faceOut.events];
              }
            }

            const merged: GestureFrameResult = {
              ...handResult,
              events: combinedEvents,
              faceVisible,
              faceStatusLabel,
              faceLandmarks,
            };

            setFrameResult(merged);
            onFrameRef.current?.(merged);
            for (const ev of combinedEvents) {
              onEventRef.current?.(ev);
            }
          }

          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        stop();
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to start local camera tracking.';
        setError(message);
      }
    },
    [
      isInitializing,
      refreshDevices,
      settings.enableFaceGestures,
      settings.selectedCameraId,
      stop,
    ],
  );

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isActive,
    isInitializing,
    error,
    devices,
    frameResult,
    videoElement: videoRef.current,
    stream: streamRef.current,
    start,
    stop,
    refreshDevices,
  };
}
