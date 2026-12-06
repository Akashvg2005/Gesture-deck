import { describe, expect, it } from 'vitest';
import { GestureEngine, classifyRawPose } from '../gestureEngine';
import type { HandLandmark } from '../../types/gesture';

function makeBaseHand(offsetX = 0.5, offsetY = 0.6): HandLandmark[] {
  const pts: HandLandmark[] = Array.from({ length: 21 }, () => ({
    x: offsetX,
    y: offsetY,
    z: 0,
  }));
  // Wrist (0) and MCP joints (2, 5, 9, 13, 17)
  pts[0] = { x: offsetX, y: offsetY, z: 0 };
  pts[1] = { x: offsetX - 0.04, y: offsetY - 0.03, z: 0 };
  pts[2] = { x: offsetX - 0.06, y: offsetY - 0.07, z: 0 };
  pts[3] = { x: offsetX - 0.04, y: offsetY - 0.08, z: 0 };
  pts[4] = { x: offsetX - 0.02, y: offsetY - 0.07, z: 0 };

  pts[5] = { x: offsetX - 0.04, y: offsetY - 0.14, z: 0 };
  pts[9] = { x: offsetX, y: offsetY - 0.15, z: 0 };
  pts[13] = { x: offsetX + 0.04, y: offsetY - 0.14, z: 0 };
  pts[17] = { x: offsetX + 0.07, y: offsetY - 0.12, z: 0 };

  // Default all 4 fingers folded near MCP
  const foldFinger = (mcp: number, pip: number, dip: number, tip: number) => {
    pts[pip] = { x: pts[mcp].x, y: pts[mcp].y - 0.05, z: 0 };
    pts[dip] = { x: pts[mcp].x, y: pts[mcp].y - 0.02, z: 0 };
    pts[tip] = { x: pts[mcp].x, y: pts[mcp].y + 0.01, z: 0 };
  };

  foldFinger(5, 6, 7, 8);
  foldFinger(9, 10, 11, 12);
  foldFinger(13, 14, 15, 16);
  foldFinger(17, 18, 19, 20);

  return pts;
}

function extendFinger(
  pts: HandLandmark[],
  mcp: number,
  pip: number,
  dip: number,
  tip: number,
) {
  pts[pip] = { x: pts[mcp].x, y: pts[mcp].y - 0.08, z: 0 };
  pts[dip] = { x: pts[mcp].x, y: pts[mcp].y - 0.15, z: 0 };
  pts[tip] = { x: pts[mcp].x, y: pts[mcp].y - 0.22, z: 0 };
}

function makeOpenPalm(offsetX = 0.5, offsetY = 0.6): HandLandmark[] {
  const pts = makeBaseHand(offsetX, offsetY);
  extendFinger(pts, 5, 6, 7, 8);
  extendFinger(pts, 9, 10, 11, 12);
  extendFinger(pts, 13, 14, 15, 16);
  extendFinger(pts, 17, 18, 19, 20);
  pts[3] = { x: offsetX - 0.1, y: offsetY - 0.11, z: 0 };
  pts[4] = { x: offsetX - 0.14, y: offsetY - 0.15, z: 0 };
  return pts;
}

function makeLaserHand(tipX = 0.3, tipY = 0.4): HandLandmark[] {
  const pts = makeBaseHand(0.5, 0.7);
  extendFinger(pts, 5, 6, 7, 8);
  pts[8] = { x: tipX, y: tipY, z: 0 };
  return pts;
}

function makeDrawHand(tipX = 0.4, tipY = 0.4): HandLandmark[] {
  const pts = makeBaseHand(0.5, 0.7);
  extendFinger(pts, 5, 6, 7, 8);
  extendFinger(pts, 9, 10, 11, 12);
  pts[8] = { x: tipX, y: tipY, z: 0 };
  return pts;
}

function makeEraseHand(tipX = 0.4, tipY = 0.4): HandLandmark[] {
  const pts = makeBaseHand(0.5, 0.7);
  extendFinger(pts, 5, 6, 7, 8);
  extendFinger(pts, 9, 10, 11, 12);
  extendFinger(pts, 13, 14, 15, 16);
  pts[8] = { x: tipX, y: tipY, z: 0 };
  return pts;
}

function makePinchHand(): HandLandmark[] {
  const pts = makeBaseHand(0.5, 0.65);
  pts[6] = { x: 0.46, y: 0.44, z: 0 };
  pts[7] = { x: 0.44, y: 0.4, z: 0 };
  pts[8] = { x: 0.43, y: 0.39, z: 0 };
  pts[3] = { x: 0.42, y: 0.44, z: 0 };
  pts[4] = { x: 0.42, y: 0.4, z: 0 };
  return pts;
}

function makeThumbsUpHand(): HandLandmark[] {
  const pts = makeBaseHand(0.5, 0.65);
  pts[2] = { x: 0.44, y: 0.54, z: 0 };
  pts[3] = { x: 0.42, y: 0.47, z: 0 };
  pts[4] = { x: 0.41, y: 0.39, z: 0 };
  return pts;
}

function makeThumbsDownHand(): HandLandmark[] {
  const pts = makeBaseHand(0.5, 0.45);
  pts[2] = { x: 0.44, y: 0.46, z: 0 };
  pts[3] = { x: 0.42, y: 0.53, z: 0 };
  pts[4] = { x: 0.41, y: 0.62, z: 0 };
  return pts;
}

describe('GestureEngine (Phases 3–5)', () => {
  it('classifies raw poses accurately', () => {
    expect(classifyRawPose(makeOpenPalm(), 0.38, false).pose).toBe('open_palm');
    expect(classifyRawPose(makeLaserHand(), 0.38, false).pose).toBe('laser');
    expect(classifyRawPose(makeDrawHand(), 0.38, false).pose).toBe('draw');
    expect(classifyRawPose(makeEraseHand(), 0.38, false).pose).toBe('erase');
    expect(classifyRawPose(makePinchHand(), 0.38, false).pose).toBe('pinch');
    expect(classifyRawPose(makeThumbsUpHand(), 0.38, false).pose).toBe('thumbs_up');
    expect(classifyRawPose(makeThumbsDownHand(), 0.38, false).pose).toBe('thumbs_down');
    expect(classifyRawPose(makeBaseHand(), 0.38, false).pose).toBe('fist');
  });

  it('rejects frames below the confidence threshold', () => {
    const engine = new GestureEngine({ confidenceThreshold: 0.75 });
    const res = engine.processFrame(makeOpenPalm(), 0.5, 100);
    expect(res.handVisible).toBe(false);
    expect(res.pose).toBe('none');
  });

  it('smooths over 5 frames so single-frame noise does not trigger poses', () => {
    const engine = new GestureEngine();
    const fist = makeBaseHand();
    const palm = makeOpenPalm();

    for (let i = 0; i < 4; i += 1) {
      engine.processFrame(fist, 0.95, 100 + i * 33);
    }
    // Single stray palm frame should be smoothed out by majority vote
    const res = engine.processFrame(palm, 0.95, 232);
    expect(res.pose).toBe('fist');
  });

  it('detects swipe left and swipe right and enforces 700ms cooldown', () => {
    const engine = new GestureEngine({ cooldownMs: 700, mirrorCamera: false });
    // Moving palm from x=0.75 -> 0.30 across 5 frames (swipe left -> next_page)
    const xs = [0.75, 0.64, 0.53, 0.41, 0.29];
    let triggered: string[] = [];
    xs.forEach((x, idx) => {
      const r = engine.processFrame(makeOpenPalm(x, 0.6), 0.95, 1000 + idx * 40);
      triggered.push(...r.events.map((e) => e.action));
    });
    expect(triggered).toEqual(['next_page']);

    // Immediate swipe right within 700ms cooldown should NOT fire
    triggered = [];
    const xsBack = [0.25, 0.38, 0.51, 0.64, 0.78];
    xsBack.forEach((x, idx) => {
      const r = engine.processFrame(makeOpenPalm(x, 0.6), 0.95, 1300 + idx * 40);
      triggered.push(...r.events.map((e) => e.action));
    });
    expect(triggered).toEqual([]);

    // After cooldown expires (> 700ms), swipe right -> prev_page fires
    xsBack.forEach((x, idx) => {
      const r = engine.processFrame(makeOpenPalm(x, 0.6), 0.95, 2100 + idx * 40);
      triggered.push(...r.events.map((e) => e.action));
    });
    expect(triggered).toEqual(['prev_page']);
  });

  it('does not false-trigger swipes during slow talking drift or downward/casual vertical gestures', () => {
    const engine = new GestureEngine({ mirrorCamera: false });
    const events: string[] = [];
    // Downward hand drop (dy positive, dx tiny) should not trigger horizontal or upward swipes
    const ysDown = [0.35, 0.45, 0.55, 0.65, 0.75];
    ysDown.forEach((y, idx) => {
      const r = engine.processFrame(makeOpenPalm(0.5 + idx * 0.01, y), 0.95, 1000 + idx * 40);
      events.push(...r.events.map((e) => e.action));
    });
    // Slow upward talking lift (> 700ms) should not trigger swipe up
    const slowUpYs = [0.75, 0.7, 0.65, 0.6, 0.55];
    slowUpYs.forEach((y, idx) => {
      const r = engine.processFrame(makeOpenPalm(0.5, y), 0.95, 1500 + idx * 180);
      events.push(...r.events.map((e) => e.action));
    });
    // Slow horizontal drift (takes > 700ms for small distance)
    const slowXs = [0.4, 0.43, 0.46, 0.49, 0.52];
    slowXs.forEach((x, idx) => {
      const r = engine.processFrame(makeOpenPalm(x, 0.6), 0.95, 3000 + idx * 180);
      events.push(...r.events.map((e) => e.action));
    });
    expect(events).toEqual([]);
  });

  it('requires holding fist 1s to clear annotations and open palm 1s to advance next page', () => {
    const engine = new GestureEngine({ holdDurationMs: 1000, cooldownMs: 700 });
    const fist = makeBaseHand();
    let actions: string[] = [];

    // Ramp up 5 frames + hold up to 900ms -> should NOT clear yet
    for (let t = 0; t <= 900; t += 100) {
      const r = engine.processFrame(fist, 0.95, 1000 + t);
      actions.push(...r.events.map((e) => e.action));
    }
    expect(actions).toEqual([]);

    // Reach >= 1000ms from when smoothed fist started
    const clearRes = engine.processFrame(fist, 0.95, 2300);
    expect(clearRes.events.map((e) => e.action)).toContain('clear_annotations');

    // Open palm held 1s -> next_page
    const palm = makeOpenPalm();
    actions = [];
    for (let t = 0; t <= 1400; t += 100) {
      const r = engine.processFrame(palm, 0.95, 3000 + t);
      actions.push(...r.events.map((e) => e.action));
    }
    expect(actions).toEqual(['next_page']);
  });

  it('emits stop_draw when transitioning from draw/erase pose to open palm and navigates slides with thumbs up/down', () => {
    const engine = new GestureEngine({ mirrorCamera: false });
    const draw = makeDrawHand(0.4, 0.35);
    for (let i = 0; i < 5; i += 1) {
      const r = engine.processFrame(draw, 0.95, 100 + i * 33);
      if (i >= 2) expect(r.pose).toBe('draw');
    }

    const palm = makeOpenPalm();
    const stopEvents: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const r = engine.processFrame(palm, 0.95, 300 + i * 33);
      stopEvents.push(...r.events.map((e) => e.action));
    }
    expect(stopEvents).toContain('stop_draw');

    const thumb = makeThumbsUpHand();
    const thumbEvents: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const r = engine.processFrame(thumb, 0.95, 1200 + i * 33);
      thumbEvents.push(...r.events.map((e) => e.action));
    }
    expect(thumbEvents).toEqual(['next_page']);

    const thumbDown = makeThumbsDownHand();
    const downEvents: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const r = engine.processFrame(thumbDown, 0.95, 2200 + i * 33);
      downEvents.push(...r.events.map((e) => e.action));
    }
    expect(downEvents).toEqual(['prev_page']);
  });

  it('detects swipe up to toggle thumbnails and tracks reticlePos', () => {
    const engine = new GestureEngine({ cooldownMs: 700, mirrorCamera: false });
    const ys = [0.82, 0.70, 0.58, 0.46, 0.34];
    const actions: string[] = [];
    let lastReticle = null;

    ys.forEach((y, idx) => {
      const r = engine.processFrame(makeOpenPalm(0.5, y), 0.95, 1000 + idx * 40);
      actions.push(...r.events.map((e) => e.action));
      lastReticle = r.reticlePos;
    });

    expect(actions).toEqual(['toggle_thumbnails']);
    expect(lastReticle).not.toBeNull();
  });

  it('triggers next_page on Right hand Pinch->Raise Index->Touch Thumb and prev_page on Left hand', () => {
    const engine = new GestureEngine({ cooldownMs: 700, mirrorCamera: false });
    const pinch = makePinchHand();
    const indexRaised = makeLaserHand(0.45, 0.35);

    // 1. Right hand starts pinched
    let res = engine.processFrame(pinch, 0.95, 1000, 'Right');
    expect(res.pinchTapPhase).toBe('pinched');

    // 2. Right hand raises index finger
    res = engine.processFrame(indexRaised, 0.95, 1120, 'Right');
    expect(res.pinchTapPhase).toBe('index_raised');
    expect(res.events).toEqual([]);

    // 3. Right hand touches thumb point again -> next_page
    res = engine.processFrame(pinch, 0.95, 1260, 'Right');
    expect(res.events.map((e) => e.action)).toEqual(['next_page']);
    expect(res.events[0].source).toBe('right_pinch_tap');

    // 4. Left hand in multi-hand frame: pinch -> raise index -> touch thumb -> prev_page
    engine.processMultiHandFrame(
      [{ landmarks: pinch, confidence: 0.95, handedness: 'Left' }],
      2100,
    );
    engine.processMultiHandFrame(
      [{ landmarks: indexRaised, confidence: 0.95, handedness: 'Left' }],
      2220,
    );
    const leftRes = engine.processMultiHandFrame(
      [{ landmarks: pinch, confidence: 0.95, handedness: 'Left' }],
      2350,
    );
    expect(leftRes.events.map((e) => e.action)).toEqual(['prev_page']);
    expect(leftRes.events[0].source).toBe('left_pinch_tap');
  });

  it('does not trigger pinch-tap when using laser pointer without prior pinch or holding pinch steady', () => {
    const engine = new GestureEngine({ mirrorCamera: false });
    const laser = makeLaserHand();
    const pinch = makePinchHand();

    // Holding laser without prior pinch then pinching does NOT fire right_pinch_tap
    for (let i = 0; i < 6; i += 1) {
      const r = engine.processFrame(laser, 0.95, 100 + i * 40, 'Right');
      expect(r.events).toEqual([]);
    }
    const rPinch = engine.processFrame(pinch, 0.95, 400, 'Right');
    expect(rPinch.events).toEqual([]);
  });

  it('activates twoHandZoom when both hands are pinched simultaneously', () => {
    const engine = new GestureEngine({ mirrorCamera: false });
    const leftPinch = makePinchHand().map((pt) => ({
      ...pt,
      x: pt.x - 0.25,
    }));
    const rightPinch = makePinchHand().map((pt) => ({
      ...pt,
      x: pt.x + 0.25,
    }));

    const res = engine.processMultiHandFrame(
      [
        { landmarks: leftPinch, confidence: 0.95, handedness: 'Left' },
        { landmarks: rightPinch, confidence: 0.95, handedness: 'Right' },
      ],
      1000,
    );

    expect(res.twoHandZoom?.active).toBe(true);
    expect(res.twoHandZoom?.span).toBeGreaterThan(0.35);
    expect(res.statusLabel).toBe('Two-Hand Zoom & Pan');
  });
});
