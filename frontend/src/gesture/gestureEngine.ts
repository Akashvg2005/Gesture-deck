import {
  DEFAULT_GESTURE_SETTINGS,
  type GestureEvent,
  type GestureFrameResult,
  type GesturePose,
  type GestureSettings,
  type Handedness,
  type HandLandmark,
  type PinchTapPhase,
} from '../types/gesture';

interface BufferedFrame {
  timestamp: number;
  palmCenter: { x: number; y: number };
  indexTip: { x: number; y: number };
  pinchCenter: { x: number; y: number };
  pinchDistNorm: number;
  pose: GesturePose;
}

export interface DetectedHandInput {
  landmarks: HandLandmark[];
  confidence: number;
  handedness: Handedness;
}

interface PinchTapTrackerState {
  phase: PinchTapPhase;
  raisedAt: number;
  lastSeenAt: number;
}

function dist2D(a: HandLandmark, b: HandLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function mirrorX(x: number, mirror: boolean): number {
  return mirror ? 1 - x : x;
}

function isFingerExtended(
  lm: HandLandmark[],
  mcpIdx: number,
  pipIdx: number,
  tipIdx: number,
): boolean {
  const wrist = lm[0];
  const dTip = dist2D(wrist, lm[tipIdx]);
  const dPip = dist2D(wrist, lm[pipIdx]);
  const dMcp = dist2D(wrist, lm[mcpIdx]);
  return dTip > dPip * 1.12 && dTip > dMcp * 1.3;
}

function isFingerFolded(
  lm: HandLandmark[],
  mcpIdx: number,
  pipIdx: number,
  tipIdx: number,
  palmScale: number,
): boolean {
  const wrist = lm[0];
  const dTip = dist2D(wrist, lm[tipIdx]);
  const dPip = dist2D(wrist, lm[pipIdx]);
  const dMcpTip = dist2D(lm[mcpIdx], lm[tipIdx]);
  return dTip < dPip * 1.06 || dMcpTip < palmScale * 0.52;
}

export function classifyRawPose(
  lm: HandLandmark[],
  pinchThreshold: number,
  currentlyPinching: boolean,
): { pose: GesturePose; pinchDistNorm: number } {
  const wrist = lm[0];
  const middleMcp = lm[9];
  const palmScale = Math.max(dist2D(wrist, middleMcp), 0.04);

  const thumbTip = lm[4];
  const indexTip = lm[8];
  const pinchDistNorm = dist2D(thumbTip, indexTip) / palmScale;

  const indexExt = isFingerExtended(lm, 5, 6, 8);
  const middleExt = isFingerExtended(lm, 9, 10, 12);
  const ringExt = isFingerExtended(lm, 13, 14, 16);
  const pinkyExt = isFingerExtended(lm, 17, 18, 20);

  const indexFolded = isFingerFolded(lm, 5, 6, 8, palmScale);
  const middleFolded = isFingerFolded(lm, 9, 10, 12, palmScale);
  const ringFolded = isFingerFolded(lm, 13, 14, 16, palmScale);
  const pinkyFolded = isFingerFolded(lm, 17, 18, 20, palmScale);

  const thumbExtFromPalm =
    dist2D(lm[17], thumbTip) > dist2D(lm[17], lm[2]) * 1.15 &&
    dist2D(lm[5], thumbTip) > palmScale * 0.42;

  // 1. Pinch: thumb & index close together, other fingers mostly curled
  const effectivePinchThresh = currentlyPinching
    ? pinchThreshold * 1.25
    : pinchThreshold;
  const curledOtherCount =
    (middleFolded ? 1 : 0) + (ringFolded ? 1 : 0) + (pinkyFolded ? 1 : 0);

  if (pinchDistNorm <= effectivePinchThresh && curledOtherCount >= 2) {
    return { pose: 'pinch', pinchDistNorm };
  }

  // 2. Open palm: all four fingers extended
  if (indexExt && middleExt && ringExt && pinkyExt) {
    return { pose: 'open_palm', pinchDistNorm };
  }

  // 3. Air Eraser: index + middle + ring extended, pinky folded
  if (indexExt && middleExt && ringExt && pinkyFolded) {
    return { pose: 'erase', pinchDistNorm };
  }

  // 4. Draw pose: index + middle extended, ring + pinky folded
  if (indexExt && middleExt && ringFolded && pinkyFolded) {
    return { pose: 'draw', pinchDistNorm };
  }

  // 5. Laser pointer: index extended only, middle + ring + pinky folded
  if (indexExt && middleFolded && ringFolded && pinkyFolded) {
    return { pose: 'laser', pinchDistNorm };
  }

  // 6. Thumbs up / Thumbs down vs Fist: all four non-thumb fingers folded
  if (indexFolded && middleFolded && ringFolded && pinkyFolded) {
    const thumbUpward =
      thumbTip.y < lm[3].y &&
      lm[3].y < lm[2].y &&
      thumbTip.y < lm[5].y - palmScale * 0.08 &&
      dist2D(wrist, thumbTip) > palmScale * 0.85;

    if (thumbExtFromPalm && thumbUpward) {
      return { pose: 'thumbs_up', pinchDistNorm };
    }

    const thumbDownward =
      thumbTip.y > lm[3].y &&
      lm[3].y > lm[2].y &&
      thumbTip.y > lm[17].y + palmScale * 0.08 &&
      dist2D(wrist, thumbTip) > palmScale * 0.85;

    if (thumbExtFromPalm && thumbDownward) {
      return { pose: 'thumbs_down', pinchDistNorm };
    }

    return { pose: 'fist', pinchDistNorm };
  }

  return { pose: 'none', pinchDistNorm };
}

function weightedAveragePoint(
  points: Array<{ x: number; y: number }>,
): { x: number; y: number } {
  let sumX = 0;
  let sumY = 0;
  let totalWeight = 0;
  for (let i = 0; i < points.length; i += 1) {
    const weight = i + 1;
    sumX += points[i].x * weight;
    sumY += points[i].y * weight;
    totalWeight += weight;
  }
  return {
    x: sumX / totalWeight,
    y: sumY / totalWeight,
  };
}

function averageNumber(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function majorityPose(poses: GesturePose[]): GesturePose {
  if (poses.length === 0) return 'none';
  const counts = new Map<GesturePose, number>();
  for (const pose of poses) {
    counts.set(pose, (counts.get(pose) ?? 0) + 1);
  }
  let bestPose: GesturePose = 'none';
  let bestCount = 0;
  for (const [pose, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestPose = pose;
    }
  }
  const requiredConsensus = Math.ceil(poses.length * 0.6);
  return bestCount >= requiredConsensus ? bestPose : 'none';
}

export class GestureEngine {
  private settings: GestureSettings;
  private buffer: BufferedFrame[] = [];
  private lastEventTime: Record<string, number> = {};
  private fistHoldStart: number | null = null;
  private fistHoldAnchor: { x: number; y: number } | null = null;
  private fistHoldTriggered = false;
  private palmHoldStart: number | null = null;
  private palmHoldAnchor: { x: number; y: number } | null = null;
  private palmHoldTriggered = false;
  private lastThumbsUpTime = -Infinity;
  private thumbsUpActive = false;
  private lastThumbsDownTime = -Infinity;
  private thumbsDownActive = false;
  private wasPinching = false;
  private wasDrawing = false;
  private wasErasing = false;
  private lastSeenHandTime = 0;
  private primaryHandedness: Handedness = 'Right';
  private twoHandBuffer: Array<{ x: number; y: number; span: number }> = [];
  private pinchTapByHand: Record<Handedness, PinchTapTrackerState> = {
    Right: { phase: 'idle', raisedAt: 0, lastSeenAt: 0 },
    Left: { phase: 'idle', raisedAt: 0, lastSeenAt: 0 },
  };

  constructor(settings: Partial<GestureSettings> = {}) {
    this.settings = {
      ...DEFAULT_GESTURE_SETTINGS,
      ...settings,
      mapping: {
        ...DEFAULT_GESTURE_SETTINGS.mapping,
        ...(settings.mapping ?? {}),
      },
    };
  }

  updateSettings(next: Partial<GestureSettings>): void {
    this.settings = {
      ...this.settings,
      ...next,
      mapping: {
        ...this.settings.mapping,
        ...(next.mapping ?? {}),
      },
    };
  }

  reset(): void {
    this.buffer = [];
    this.fistHoldStart = null;
    this.fistHoldAnchor = null;
    this.fistHoldTriggered = false;
    this.palmHoldStart = null;
    this.palmHoldAnchor = null;
    this.palmHoldTriggered = false;
    this.thumbsUpActive = false;
    this.thumbsDownActive = false;
    this.wasPinching = false;
    this.wasDrawing = false;
    this.wasErasing = false;
    this.twoHandBuffer = [];
    this.pinchTapByHand = {
      Right: { phase: 'idle', raisedAt: 0, lastSeenAt: 0 },
      Left: { phase: 'idle', raisedAt: 0, lastSeenAt: 0 },
    };
  }

  private canTrigger(
    key: string,
    now: number,
    cooldownMs = this.settings.cooldownMs,
  ): boolean {
    const prev = this.lastEventTime[key] ?? -Infinity;
    if (now - prev < cooldownMs) {
      return false;
    }
    this.lastEventTime[key] = now;
    return true;
  }

  /**
   * Evaluates "Pinch -> Raise Index Finger -> Touch Thumb Point" per hand.
   * Right hand triggers next_page; Left hand triggers prev_page.
   */
  private evaluatePinchTapForHand(
    lm: HandLandmark[],
    handedness: Handedness,
    timestamp: number,
  ): GestureEvent | null {
    const state = this.pinchTapByHand[handedness];
    state.lastSeenAt = timestamp;

    const palmScale = Math.max(dist2D(lm[0], lm[9]), 0.04);
    const pinchDistNorm = dist2D(lm[4], lm[8]) / palmScale;
    const indexExt = isFingerExtended(lm, 5, 6, 8);
    const middleFolded = isFingerFolded(lm, 9, 10, 12, palmScale);
    const ringFolded = isFingerFolded(lm, 13, 14, 16, palmScale);
    const pinkyFolded = isFingerFolded(lm, 17, 18, 20, palmScale);
    const curledOthers =
      (middleFolded ? 1 : 0) + (ringFolded ? 1 : 0) + (pinkyFolded ? 1 : 0);

    const thresh = this.settings.pinchDistanceThreshold;
    const isPinchedNow = pinchDistNorm <= thresh * 1.15 && curledOthers >= 2;
    const isIndexRaisedFromPinch =
      indexExt &&
      middleFolded &&
      ringFolded &&
      pinkyFolded &&
      pinchDistNorm >= Math.max(thresh * 1.4, 0.5);

    if (curledOthers < 2) {
      // Open palm / multi-finger pose resets pinch-tap sequence
      state.phase = 'idle';
      return null;
    }

    if (state.phase === 'idle') {
      if (isPinchedNow) {
        state.phase = 'pinched';
      }
      return null;
    }

    if (state.phase === 'pinched') {
      if (isIndexRaisedFromPinch) {
        state.phase = 'index_raised';
        state.raisedAt = timestamp;
      }
      return null;
    }

    // state.phase === 'index_raised'
    if (timestamp - state.raisedAt > 1400) {
      state.phase = 'idle';
      return null;
    }

    if (isPinchedNow) {
      state.phase = 'pinched';
      if (this.canTrigger(`pinch_tap_${handedness}`, timestamp)) {
        const isRight = handedness === 'Right';
        return {
          action: isRight
            ? this.settings.mapping.rightPinchTap
            : this.settings.mapping.leftPinchTap,
          source: isRight ? 'right_pinch_tap' : 'left_pinch_tap',
          timestamp,
        };
      }
    }

    return null;
  }

  processMultiHandFrame(
    hands: DetectedHandInput[],
    timestamp: number,
  ): GestureFrameResult {
    const validHands = hands.filter(
      (h) =>
        h.landmarks &&
        h.landmarks.length >= 21 &&
        h.confidence >= this.settings.confidenceThreshold,
    );

    if (validHands.length === 0) {
      this.twoHandBuffer = [];
      return this.processFrame(null, 0, timestamp);
    }

    // Two-Hand Spread / Pinch Zoom + Pan when both hands are pinched simultaneously
    if (validHands.length >= 2) {
      const hA = validHands[0];
      const hB = validHands[1];
      const poseA = classifyRawPose(
        hA.landmarks,
        this.settings.pinchDistanceThreshold,
        this.twoHandBuffer.length > 0,
      ).pose;
      const poseB = classifyRawPose(
        hB.landmarks,
        this.settings.pinchDistanceThreshold,
        this.twoHandBuffer.length > 0,
      ).pose;

      if (poseA === 'pinch' && poseB === 'pinch') {
        const mirror = this.settings.mirrorCamera;
        const cAx = mirrorX((hA.landmarks[4].x + hA.landmarks[8].x) / 2, mirror);
        const cAy = (hA.landmarks[4].y + hA.landmarks[8].y) / 2;
        const cBx = mirrorX((hB.landmarks[4].x + hB.landmarks[8].x) / 2, mirror);
        const cBy = (hB.landmarks[4].y + hB.landmarks[8].y) / 2;
        const rawCenter = { x: (cAx + cBx) / 2, y: (cAy + cBy) / 2 };
        const rawSpan = Math.hypot(cAx - cBx, cAy - cBy);

        this.twoHandBuffer.push({ x: rawCenter.x, y: rawCenter.y, span: rawSpan });
        if (this.twoHandBuffer.length > 5) {
          this.twoHandBuffer.shift();
        }

        const smoothedCenter = weightedAveragePoint(this.twoHandBuffer);
        const smoothedSpan = averageNumber(this.twoHandBuffer.map((f) => f.span));

        // Reset pinch-tap trackers so zooming never triggers slide taps on release
        this.pinchTapByHand.Right.phase = 'idle';
        this.pinchTapByHand.Left.phase = 'idle';

        return {
          handVisible: true,
          confidence: Math.min(hA.confidence, hB.confidence),
          pose: 'pinch',
          statusLabel: 'Two-Hand Zoom & Pan',
          pointer: null,
          reticlePos: smoothedCenter,
          pinch: {
            active: true,
            center: smoothedCenter,
            normalizedDistance: smoothedSpan,
          },
          twoHandZoom: {
            active: true,
            center: smoothedCenter,
            span: smoothedSpan,
          },
          holdProgress: null,
          events: [],
          landmarks: hA.landmarks,
          secondaryLandmarks: hB.landmarks,
          handedness: hA.handedness,
          pinchTapPhase: 'idle',
        };
      }
    }
    this.twoHandBuffer = [];

    // Expire pinch-tap state for any hand missing > 450ms
    for (const side of ['Right', 'Left'] as const) {
      if (
        !validHands.some((h) => h.handedness === side) &&
        timestamp - this.pinchTapByHand[side].lastSeenAt > 450
      ) {
        this.pinchTapByHand[side].phase = 'idle';
      }
    }

    // Pick primary hand (prefer Right if both present, or previously tracked hand)
    const primary =
      validHands.find((h) => h.handedness === this.primaryHandedness) ??
      validHands[0];
    const secondary = validHands.find((h) => h !== primary) ?? null;

    // Evaluate Pinch-Raise-Tap on secondary hand too so either hand works simultaneously
    const secondaryEvents: GestureEvent[] = [];
    if (secondary) {
      const secEv = this.evaluatePinchTapForHand(
        secondary.landmarks,
        secondary.handedness,
        timestamp,
      );
      if (secEv) secondaryEvents.push(secEv);
    }

    const res = this.processFrame(
      primary.landmarks,
      primary.confidence,
      timestamp,
      primary.handedness,
    );

    if (secondaryEvents.length > 0) {
      const mergedEvents = [...res.events, ...secondaryEvents];
      const tapEv = secondaryEvents[0];
      return {
        ...res,
        events: mergedEvents,
        secondaryLandmarks: secondary?.landmarks ?? null,
        statusLabel:
          tapEv.source === 'right_pinch_tap'
            ? 'Right Pinch-Tap → Next'
            : 'Left Pinch-Tap → Prev',
      };
    }

    return {
      ...res,
      secondaryLandmarks: secondary?.landmarks ?? null,
    };
  }

  processFrame(
    landmarks: HandLandmark[] | null,
    confidence: number,
    timestamp: number,
    handedness: Handedness = 'Right',
  ): GestureFrameResult {
    if (
      !landmarks ||
      landmarks.length < 21 ||
      confidence < this.settings.confidenceThreshold
    ) {
      if (timestamp - this.lastSeenHandTime > 250) {
        this.reset();
      }
      return {
        handVisible: false,
        confidence,
        pose: 'none',
        statusLabel: landmarks ? 'Low confidence' : 'No hand detected',
        pointer: null,
        reticlePos: null,
        pinch: null,
        holdProgress: null,
        events: [],
        landmarks: null,
      };
    }

    this.lastSeenHandTime = timestamp;
    this.primaryHandedness = handedness;

    const mirror = this.settings.mirrorCamera;
    const rawCenter = {
      x: mirrorX((landmarks[0].x + landmarks[5].x + landmarks[17].x) / 3, mirror),
      y: (landmarks[0].y + landmarks[5].y + landmarks[17].y) / 3,
    };
    const rawIndexTip = {
      x: mirrorX(landmarks[8].x, mirror),
      y: landmarks[8].y,
    };
    const rawPinchCenter = {
      x: mirrorX((landmarks[4].x + landmarks[8].x) / 2, mirror),
      y: (landmarks[4].y + landmarks[8].y) / 2,
    };

    const { pose: rawPose, pinchDistNorm } = classifyRawPose(
      landmarks,
      this.settings.pinchDistanceThreshold,
      this.wasPinching,
    );

    const windowSize = Math.max(3, Math.min(9, this.settings.smoothingFrames));
    this.buffer.push({
      timestamp,
      palmCenter: rawCenter,
      indexTip: rawIndexTip,
      pinchCenter: rawPinchCenter,
      pinchDistNorm,
      pose: rawPose,
    });
    if (this.buffer.length > windowSize) {
      this.buffer.shift();
    }

    const smoothedPose = majorityPose(this.buffer.map((f) => f.pose));
    const smoothedPointer = weightedAveragePoint(
      this.buffer.map((f) => f.indexTip),
    );
    const smoothedPinchCenter = weightedAveragePoint(
      this.buffer.map((f) => f.pinchCenter),
    );
    const smoothedPalmCenter = weightedAveragePoint(
      this.buffer.map((f) => f.palmCenter),
    );
    const smoothedPinchDist = averageNumber(
      this.buffer.map((f) => f.pinchDistNorm),
    );

    const events: GestureEvent[] = [];

    // Primary Hand Pinch -> Raise Index -> Touch Thumb evaluation
    const pinchTapEv = this.evaluatePinchTapForHand(
      landmarks,
      handedness,
      timestamp,
    );
    if (pinchTapEv) {
      events.push(pinchTapEv);
    }

    // Stop drawing/erasing explicitly when transitioning into open palm
    if ((this.wasDrawing || this.wasErasing) && smoothedPose === 'open_palm') {
      events.push({
        action: this.settings.mapping.openPalm,
        source: 'open_palm',
        timestamp,
      });
    }
    this.wasDrawing = smoothedPose === 'draw';
    this.wasErasing = smoothedPose === 'erase';
    this.wasPinching = smoothedPose === 'pinch';

    // Swipe detection over the temporal window (only when not pointing, drawing, or pinching)
    const swipeAllowed =
      smoothedPose === 'open_palm' || smoothedPose === 'none';

    if (swipeAllowed && this.buffer.length >= windowSize) {
      const first = this.buffer[0];
      const last = this.buffer[this.buffer.length - 1];
      const dtSec = (last.timestamp - first.timestamp) / 1000;

      if (dtSec > 0.04 && dtSec < 0.65) {
        const dx = last.palmCenter.x - first.palmCenter.x;
        const dy = last.palmCenter.y - first.palmCenter.y;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        const velocity = absDx / dtSec;

        const minSpeed = 1.25 - this.settings.swipeSensitivity * 0.65;
        const minDisplacement = 0.22 - this.settings.swipeSensitivity * 0.09;

        let consistentFrames = 0;
        const dirSign = Math.sign(dx);
        for (let i = 1; i < this.buffer.length; i += 1) {
          const stepDx =
            this.buffer[i].palmCenter.x - this.buffer[i - 1].palmCenter.x;
          if (Math.sign(stepDx) === dirSign && Math.abs(stepDx) > 0.005) {
            consistentFrames += 1;
          }
        }

        if (
          absDx >= minDisplacement &&
          velocity >= minSpeed &&
          absDx > absDy * 1.8 &&
          consistentFrames >= Math.floor((this.buffer.length - 1) * 0.65) &&
          this.canTrigger('swipe', timestamp)
        ) {
          if (dx < 0) {
            events.push({
              action: this.settings.mapping.swipeLeft,
              source: 'swipe_left',
              timestamp,
            });
          } else {
            events.push({
              action: this.settings.mapping.swipeRight,
              source: 'swipe_right',
              timestamp,
            });
          }
          this.buffer = [last];
        } else if (
          smoothedPose === 'open_palm' &&
          dy < 0 &&
          absDy >= minDisplacement * 1.15 &&
          absDy / dtSec >= minSpeed &&
          absDy > absDx * 1.8
        ) {
          let consistentUp = 0;
          for (let i = 1; i < this.buffer.length; i += 1) {
            const stepDy =
              this.buffer[i].palmCenter.y - this.buffer[i - 1].palmCenter.y;
            if (stepDy < -0.005) {
              consistentUp += 1;
            }
          }
          if (
            consistentUp >= Math.floor((this.buffer.length - 1) * 0.65) &&
            this.canTrigger('swipe', timestamp)
          ) {
            events.push({
              action: this.settings.mapping.swipeUp,
              source: 'swipe_up',
              timestamp,
            });
            this.buffer = [last];
          }
        }
      }
    }

    // Hold timers: Fist (1s steady -> clear annotations) & Open Palm (1s steady -> next page)
    const HOLD_MAX_DRIFT = 0.08;
    let holdProgress: GestureFrameResult['holdProgress'] = null;

    if (smoothedPose === 'fist') {
      const drifted =
        this.fistHoldAnchor !== null &&
        Math.hypot(
          rawCenter.x - this.fistHoldAnchor.x,
          rawCenter.y - this.fistHoldAnchor.y,
        ) > HOLD_MAX_DRIFT;
      if (this.fistHoldStart === null || drifted) {
        this.fistHoldStart = timestamp;
        this.fistHoldAnchor = rawCenter;
        this.fistHoldTriggered = false;
      }
      const elapsed = timestamp - this.fistHoldStart;
      const progress = Math.min(1, elapsed / this.settings.holdDurationMs);
      if (!this.fistHoldTriggered) {
        holdProgress = { gesture: 'fist', progress };
      }
      if (
        elapsed >= this.settings.holdDurationMs &&
        !this.fistHoldTriggered &&
        this.canTrigger('fist_hold', timestamp)
      ) {
        this.fistHoldTriggered = true;
        events.push({
          action: this.settings.mapping.fistHold,
          source: 'fist_hold',
          timestamp,
        });
      }
    } else {
      this.fistHoldStart = null;
      this.fistHoldAnchor = null;
      this.fistHoldTriggered = false;
    }

    if (smoothedPose === 'open_palm') {
      const drifted =
        this.palmHoldAnchor !== null &&
        Math.hypot(
          rawCenter.x - this.palmHoldAnchor.x,
          rawCenter.y - this.palmHoldAnchor.y,
        ) > HOLD_MAX_DRIFT;
      if (this.palmHoldStart === null || drifted) {
        this.palmHoldStart = timestamp;
        this.palmHoldAnchor = rawCenter;
        this.palmHoldTriggered = false;
      }
      const elapsed = timestamp - this.palmHoldStart;
      const progress = Math.min(1, elapsed / this.settings.holdDurationMs);
      if (!this.palmHoldTriggered) {
        holdProgress = { gesture: 'palm', progress };
      }
      if (
        elapsed >= this.settings.holdDurationMs &&
        !this.palmHoldTriggered &&
        this.canTrigger('palm_hold', timestamp)
      ) {
        this.palmHoldTriggered = true;
        events.push({
          action: this.settings.mapping.palmHold,
          source: 'palm_hold',
          timestamp,
        });
      }
    } else {
      this.palmHoldStart = null;
      this.palmHoldAnchor = null;
      this.palmHoldTriggered = false;
    }

    // Thumbs up / Thumbs down edge-triggers with cooldown
    if (smoothedPose === 'thumbs_up') {
      if (
        !this.thumbsUpActive &&
        timestamp - this.lastThumbsUpTime >= this.settings.cooldownMs &&
        this.canTrigger('thumbs_up', timestamp)
      ) {
        this.thumbsUpActive = true;
        this.lastThumbsUpTime = timestamp;
        events.push({
          action: this.settings.mapping.thumbsUp,
          source: 'thumbs_up',
          timestamp,
        });
      }
    } else {
      this.thumbsUpActive = false;
    }

    if (smoothedPose === 'thumbs_down') {
      if (
        !this.thumbsDownActive &&
        timestamp - this.lastThumbsDownTime >= this.settings.cooldownMs &&
        this.canTrigger('thumbs_down', timestamp)
      ) {
        this.thumbsDownActive = true;
        this.lastThumbsDownTime = timestamp;
        events.push({
          action: this.settings.mapping.thumbsDown,
          source: 'thumbs_down',
          timestamp,
        });
      }
    } else {
      this.thumbsDownActive = false;
    }

    const pinchTapPhase = this.pinchTapByHand[handedness].phase;
    const statusLabel = describePose(
      smoothedPose,
      holdProgress,
      events,
      handedness,
      pinchTapPhase,
    );

    const pointer =
      smoothedPose === 'laser' ||
      smoothedPose === 'draw' ||
      smoothedPose === 'erase'
        ? smoothedPointer
        : null;
    const pinch =
      smoothedPose === 'pinch'
        ? {
            active: true,
            center: smoothedPinchCenter,
            normalizedDistance: smoothedPinchDist,
          }
        : null;
    const reticlePos = pointer ?? pinch?.center ?? smoothedPalmCenter;

    return {
      handVisible: true,
      confidence,
      pose: smoothedPose,
      statusLabel,
      pointer,
      reticlePos,
      pinch,
      holdProgress,
      events,
      landmarks,
      handedness,
      pinchTapPhase,
    };
  }
}

function describePose(
  pose: GesturePose,
  hold: GestureFrameResult['holdProgress'],
  events: GestureEvent[],
  handedness: Handedness,
  pinchTapPhase: PinchTapPhase,
): string {
  const tap = events.find(
    (e) => e.source === 'right_pinch_tap' || e.source === 'left_pinch_tap',
  );
  if (tap?.source === 'right_pinch_tap') return 'Right Pinch-Tap → Next';
  if (tap?.source === 'left_pinch_tap') return 'Left Pinch-Tap → Prev';

  const swipe = events.find(
    (e) =>
      e.source === 'swipe_left' ||
      e.source === 'swipe_right' ||
      e.source === 'swipe_up',
  );
  if (swipe?.source === 'swipe_left') return 'Swipe Left → Next';
  if (swipe?.source === 'swipe_right') return 'Swipe Right → Prev';
  if (swipe?.source === 'swipe_up') return 'Swipe Up → Thumbnails';

  if (hold) {
    const pct = Math.round(hold.progress * 100);
    return hold.gesture === 'fist'
      ? `Hold Fist (${pct}%)`
      : `Hold Palm (${pct}%)`;
  }

  if (pinchTapPhase === 'index_raised') {
    return `${handedness} Index Raised (Touch Thumb)`;
  }

  switch (pose) {
    case 'laser':
      return 'Mouse Pointer (1 Finger)';
    case 'draw':
      return 'Draw Mode';
    case 'erase':
      return 'Air Eraser';
    case 'pinch':
      return `${handedness} Pinch`;
    case 'open_palm':
      return 'Open Palm';
    case 'fist':
      return 'Fist';
    case 'thumbs_up':
      return 'Thumbs Up → Next';
    case 'thumbs_down':
      return 'Thumbs Down → Prev';
    default:
      return 'Hand Ready';
  }
}
