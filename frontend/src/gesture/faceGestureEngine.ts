import {
  DEFAULT_FACE_GESTURE_MAPPING,
  type FaceGestureMapping,
  type GestureEvent,
  type HandLandmark,
} from '../types/gesture';

export interface FaceBlendshapeMap {
  eyeBlinkLeft: number;
  eyeBlinkRight: number;
  browInnerUp: number;
  browOuterUpLeft: number;
  browOuterUpRight: number;
}

export interface FaceFrameOutput {
  faceVisible: boolean;
  statusLabel: string;
  events: GestureEvent[];
  landmarks: HandLandmark[] | null;
}

export function extractBlendshapes(
  categories: Array<{ categoryName: string; score: number }> | undefined,
): FaceBlendshapeMap {
  const map: FaceBlendshapeMap = {
    eyeBlinkLeft: 0,
    eyeBlinkRight: 0,
    browInnerUp: 0,
    browOuterUpLeft: 0,
    browOuterUpRight: 0,
  };
  if (!categories) return map;
  for (const cat of categories) {
    if (cat.categoryName in map) {
      map[cat.categoryName as keyof FaceBlendshapeMap] = cat.score;
    }
  }
  return map;
}

/**
 * Computes head roll angle in degrees from outer eye corners (33 = user right eye, 263 = user left eye)
 * in raw unmirrored webcam coordinates:
 * Positive = user tilting head toward their RIGHT shoulder.
 * Negative = user tilting head toward their LEFT shoulder.
 */
export function computeHeadRollDegrees(landmarks: HandLandmark[]): number {
  const rightEyeOuter = landmarks[33];
  const leftEyeOuter = landmarks[263];
  if (!rightEyeOuter || !leftEyeOuter) return 0;
  const dx = leftEyeOuter.x - rightEyeOuter.x;
  const dy = leftEyeOuter.y - rightEyeOuter.y;
  return -Math.atan2(dy, dx) * (180 / Math.PI);
}

export class FaceGestureEngine {
  private mapping: FaceGestureMapping;

  private blinkSamples: number[] = [];
  private browSamples: number[] = [];
  private rollSamples: number[] = [];

  private eyesClosed = false;
  private lastBlinkOpenTime = -Infinity;
  private pendingFirstBlinkTime: number | null = null;

  private browHoldStart: number | null = null;
  private browTriggered = false;

  private tiltRightHoldStart: number | null = null;
  private tiltRightTriggered = false;

  private tiltLeftHoldStart: number | null = null;
  private tiltLeftTriggered = false;

  private lastEventTime: Record<string, number> = {};

  constructor(mapping: Partial<FaceGestureMapping> = {}) {
    this.mapping = {
      ...DEFAULT_FACE_GESTURE_MAPPING,
      ...mapping,
    };
  }

  updateConfig(mapping: Partial<FaceGestureMapping>): void {
    this.mapping = {
      ...DEFAULT_FACE_GESTURE_MAPPING,
      ...mapping,
    };
  }

  reset(): void {
    this.blinkSamples = [];
    this.browSamples = [];
    this.rollSamples = [];
    this.eyesClosed = false;
    this.pendingFirstBlinkTime = null;
    this.browHoldStart = null;
    this.browTriggered = false;
    this.tiltRightHoldStart = null;
    this.tiltRightTriggered = false;
    this.tiltLeftHoldStart = null;
    this.tiltLeftTriggered = false;
  }

  private canTrigger(key: string, now: number, cooldownMs = 1400): boolean {
    const prev = this.lastEventTime[key] ?? -Infinity;
    if (now - prev < cooldownMs) return false;
    this.lastEventTime[key] = now;
    return true;
  }

  processFrame(
    landmarks: HandLandmark[] | null,
    blendshapes: FaceBlendshapeMap | null,
    timestamp: number,
  ): FaceFrameOutput {
    if (!landmarks || landmarks.length < 300 || !blendshapes) {
      this.reset();
      return {
        faceVisible: false,
        statusLabel: 'No face detected',
        events: [],
        landmarks: null,
      };
    }

    const avgBlink =
      (blendshapes.eyeBlinkLeft + blendshapes.eyeBlinkRight) / 2;
    const browScore =
      blendshapes.browInnerUp * 0.6 +
      ((blendshapes.browOuterUpLeft + blendshapes.browOuterUpRight) / 2) * 0.4;
    const rollDeg = computeHeadRollDegrees(landmarks);

    this.blinkSamples.push(avgBlink);
    if (this.blinkSamples.length > 3) this.blinkSamples.shift();
    const smoothBlink =
      this.blinkSamples.reduce((a, b) => a + b, 0) / this.blinkSamples.length;

    this.browSamples.push(browScore);
    if (this.browSamples.length > 5) this.browSamples.shift();
    const smoothBrow =
      this.browSamples.reduce((a, b) => a + b, 0) / this.browSamples.length;

    this.rollSamples.push(rollDeg);
    if (this.rollSamples.length > 5) this.rollSamples.shift();
    const smoothRoll =
      this.rollSamples.reduce((a, b) => a + b, 0) / this.rollSamples.length;

    const events: GestureEvent[] = [];
    let statusLabel = 'Face Ready';

    // 1. Double Blink (two intentional blinks within 900ms) -> Clear All Drawings
    if (!this.eyesClosed && smoothBlink >= 0.5) {
      this.eyesClosed = true;
    } else if (this.eyesClosed && smoothBlink <= 0.28) {
      this.eyesClosed = false;
      const sincePrevOpen = timestamp - this.lastBlinkOpenTime;
      this.lastBlinkOpenTime = timestamp;

      if (
        this.pendingFirstBlinkTime !== null &&
        timestamp - this.pendingFirstBlinkTime <= 900 &&
        sincePrevOpen >= 110 &&
        this.canTrigger('double_blink', timestamp, 1500)
      ) {
        this.pendingFirstBlinkTime = null;
        events.push({
          action: this.mapping.doubleBlink,
          source: 'double_blink',
          timestamp,
        });
        statusLabel = 'Double Blink';
      } else {
        this.pendingFirstBlinkTime = timestamp;
      }
    }

    if (
      this.pendingFirstBlinkTime !== null &&
      timestamp - this.pendingFirstBlinkTime > 950
    ) {
      this.pendingFirstBlinkTime = null;
    }

    // 2. Eyebrow Raise held 450ms -> Toggle Presenter Timer
    if (smoothBrow >= 0.42) {
      if (this.browHoldStart === null) {
        this.browHoldStart = timestamp;
        this.browTriggered = false;
      }
      const elapsed = timestamp - this.browHoldStart;
      statusLabel = `Eyebrow Raise (${Math.min(100, Math.round((elapsed / 450) * 100))}%)`;
      if (
        elapsed >= 450 &&
        !this.browTriggered &&
        this.canTrigger('brow_raise', timestamp, 1400)
      ) {
        this.browTriggered = true;
        events.push({
          action: this.mapping.browRaise,
          source: 'brow_raise',
          timestamp,
        });
      }
    } else {
      this.browHoldStart = null;
      this.browTriggered = false;
    }

    // 3. Head Tilt Right (>= +14 deg) held 450ms -> Next Slide
    if (smoothRoll >= 14) {
      if (this.tiltRightHoldStart === null) {
        this.tiltRightHoldStart = timestamp;
        this.tiltRightTriggered = false;
      }
      const elapsed = timestamp - this.tiltRightHoldStart;
      statusLabel = `Head Tilt Right (${Math.min(100, Math.round((elapsed / 450) * 100))}%)`;
      if (
        elapsed >= 450 &&
        !this.tiltRightTriggered &&
        this.canTrigger('head_tilt_right', timestamp, 1100)
      ) {
        this.tiltRightTriggered = true;
        events.push({
          action: this.mapping.headTiltRight,
          source: 'head_tilt_right',
          timestamp,
        });
      }
    } else {
      this.tiltRightHoldStart = null;
      this.tiltRightTriggered = false;
    }

    // 4. Head Tilt Left (<= -14 deg) held 450ms -> Previous Slide
    if (smoothRoll <= -14) {
      if (this.tiltLeftHoldStart === null) {
        this.tiltLeftHoldStart = timestamp;
        this.tiltLeftTriggered = false;
      }
      const elapsed = timestamp - this.tiltLeftHoldStart;
      statusLabel = `Head Tilt Left (${Math.min(100, Math.round((elapsed / 450) * 100))}%)`;
      if (
        elapsed >= 450 &&
        !this.tiltLeftTriggered &&
        this.canTrigger('head_tilt_left', timestamp, 1100)
      ) {
        this.tiltLeftTriggered = true;
        events.push({
          action: this.mapping.headTiltLeft,
          source: 'head_tilt_left',
          timestamp,
        });
      }
    } else {
      this.tiltLeftHoldStart = null;
      this.tiltLeftTriggered = false;
    }

    return {
      faceVisible: true,
      statusLabel,
      events,
      landmarks,
    };
  }
}
