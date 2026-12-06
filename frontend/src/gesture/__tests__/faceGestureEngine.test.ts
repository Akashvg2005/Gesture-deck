import { describe, expect, it } from 'vitest';
import {
  FaceGestureEngine,
  type FaceBlendshapeMap,
} from '../faceGestureEngine';
import type { HandLandmark } from '../../types/gesture';

function makeFaceLandmarks(tiltDeg = 0): HandLandmark[] {
  const pts: HandLandmark[] = Array.from({ length: 468 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  const rad = (tiltDeg * Math.PI) / 180;
  pts[33] = { x: 0.4, y: 0.4, z: 0 };
  pts[263] = {
    x: 0.4 + Math.cos(rad) * 0.2,
    y: 0.4 + Math.sin(rad) * 0.2,
    z: 0,
  };
  return pts;
}

function makeShapes(
  overrides: Partial<FaceBlendshapeMap> = {},
): FaceBlendshapeMap {
  return {
    eyeBlinkLeft: 0.05,
    eyeBlinkRight: 0.05,
    browInnerUp: 0.05,
    browOuterUpLeft: 0.05,
    browOuterUpRight: 0.05,
    ...overrides,
  };
}

describe('FaceGestureEngine (Sensitive Tasks)', () => {
  it('ignores single natural blink and triggers clear_annotations only on double blink within 900ms', () => {
    const engine = new FaceGestureEngine();
    const lm = makeFaceLandmarks(0);

    // Single blink -> open -> wait 1100ms -> no trigger
    for (let i = 0; i < 3; i += 1) {
      const r = engine.processFrame(
        lm,
        makeShapes({ eyeBlinkLeft: 0.85, eyeBlinkRight: 0.85 }),
        100 + i * 33,
      );
      expect(r.events).toEqual([]);
    }
    for (let i = 0; i < 3; i += 1) {
      const r = engine.processFrame(lm, makeShapes(), 250 + i * 33);
      expect(r.events).toEqual([]);
    }

    // Wait past 950ms so first blink expires, then perform a double blink
    engine.processFrame(lm, makeShapes(), 1400);

    // Blink 1
    for (let i = 0; i < 3; i += 1) {
      engine.processFrame(
        lm,
        makeShapes({ eyeBlinkLeft: 0.9, eyeBlinkRight: 0.9 }),
        1500 + i * 30,
      );
    }
    for (let i = 0; i < 3; i += 1) {
      engine.processFrame(lm, makeShapes(), 1620 + i * 30);
    }

    // Blink 2 within 900ms
    for (let i = 0; i < 3; i += 1) {
      engine.processFrame(
        lm,
        makeShapes({ eyeBlinkLeft: 0.9, eyeBlinkRight: 0.9 }),
        1800 + i * 30,
      );
    }
    const triggered: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const r = engine.processFrame(lm, makeShapes(), 1920 + i * 30);
      triggered.push(...r.events.map((e) => e.action));
    }
    expect(triggered).toEqual(['clear_annotations']);
  });

  it('triggers toggle_timer when eyebrows are raised for 450ms', () => {
    const engine = new FaceGestureEngine();
    const lm = makeFaceLandmarks(0);
    const raised = makeShapes({
      browInnerUp: 0.75,
      browOuterUpLeft: 0.65,
      browOuterUpRight: 0.65,
    });

    const actions: string[] = [];
    for (let t = 0; t <= 600; t += 100) {
      const r = engine.processFrame(lm, raised, 1000 + t);
      actions.push(...r.events.map((e) => e.action));
    }
    expect(actions).toEqual(['toggle_timer']);
  });

  it('triggers next_page on right head tilt (>= +14deg) and prev_page on left head tilt (<= -14deg) held 450ms', () => {
    const engine = new FaceGestureEngine();
    const tiltedRight = makeFaceLandmarks(-20);
    const tiltedLeft = makeFaceLandmarks(20);
    const upright = makeFaceLandmarks(0);
    const neutral = makeShapes();

    const rightActions: string[] = [];
    for (let t = 0; t <= 600; t += 100) {
      const r = engine.processFrame(tiltedRight, neutral, 2000 + t);
      rightActions.push(...r.events.map((e) => e.action));
    }
    expect(rightActions).toEqual(['next_page']);

    // Return upright across rolling window, then tilt left for >= 450ms
    for (let i = 0; i < 6; i += 1) {
      engine.processFrame(upright, neutral, 3000 + i * 50);
    }
    const leftActions: string[] = [];
    for (let t = 0; t <= 900; t += 100) {
      const r = engine.processFrame(tiltedLeft, neutral, 3400 + t);
      leftActions.push(...r.events.map((e) => e.action));
    }
    expect(leftActions).toEqual(['prev_page']);
  });
});
