import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  type FaceLandmarkerResult,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type { Handedness, HandLandmark } from '../types/gesture';
import type { DetectedHandInput } from './gestureEngine';
import {
  extractBlendshapes,
  type FaceBlendshapeMap,
} from './faceGestureEngine';

export const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

// Key eye & brow indices for lightweight preview feedback
const FACE_KEY_INDICES = [
  33, 133, 159, 145, // left eye
  362, 263, 386, 374, // right eye
  70, 63, 105, 66, 107, // left brow
  300, 293, 334, 296, 336, // right brow
];

let landmarkerPromise: Promise<HandLandmarker> | null = null;
let faceLandmarkerPromise: Promise<FaceLandmarker> | null = null;

export async function getHandLandmarker(): Promise<HandLandmarker> {
  if (landmarkerPromise) {
    return landmarkerPromise;
  }

  landmarkerPromise = (async () => {
    const base = import.meta.env.BASE_URL ?? '/';
    const vision = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`);
    try {
      return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `${base}mediapipe/models/hand_landmarker.task`,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    } catch {
      return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `${base}mediapipe/models/hand_landmarker.task`,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }
  })();

  try {
    return await landmarkerPromise;
  } catch (err) {
    landmarkerPromise = null;
    throw err;
  }
}

export async function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (faceLandmarkerPromise) {
    return faceLandmarkerPromise;
  }

  faceLandmarkerPromise = (async () => {
    const base = import.meta.env.BASE_URL ?? '/';
    const vision = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`);
    try {
      return await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `${base}mediapipe/models/face_landmarker.task`,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    } catch {
      return await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `${base}mediapipe/models/face_landmarker.task`,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }
  })();

  try {
    return await faceLandmarkerPromise;
  } catch (err) {
    faceLandmarkerPromise = null;
    throw err;
  }
}

export function extractDetectedHands(
  result: HandLandmarkerResult,
): DetectedHandInput[] {
  const all = result.landmarks ?? [];
  const hands: DetectedHandInput[] = [];
  for (let i = 0; i < all.length; i += 1) {
    const landmarks = all[i];
    if (!landmarks || landmarks.length < 21) continue;
    const cat = result.handedness?.[i]?.[0];
    const handedness: Handedness =
      cat?.categoryName === 'Left' ? 'Left' : 'Right';
    hands.push({
      landmarks,
      confidence: cat?.score ?? 0.9,
      handedness,
    });
  }
  return hands;
}

export function extractPrimaryHand(
  result: HandLandmarkerResult,
): { landmarks: HandLandmark[] | null; confidence: number } {
  const landmarks = result.landmarks?.[0];
  if (!landmarks || landmarks.length < 21) {
    return { landmarks: null, confidence: 0 };
  }
  const handednessScore = result.handedness?.[0]?.[0]?.score ?? 0.9;
  return {
    landmarks,
    confidence: handednessScore,
  };
}

export function extractPrimaryFace(result: FaceLandmarkerResult): {
  landmarks: HandLandmark[] | null;
  blendshapes: FaceBlendshapeMap | null;
} {
  const landmarks = result.faceLandmarks?.[0];
  if (!landmarks || landmarks.length < 300) {
    return { landmarks: null, blendshapes: null };
  }
  const categories = result.faceBlendshapes?.[0]?.categories;
  return {
    landmarks,
    blendshapes: extractBlendshapes(categories),
  };
}

export function drawHandLandmarks(
  ctx: CanvasRenderingContext2D,
  landmarks: HandLandmark[],
  width: number,
  height: number,
  mirror: boolean,
  clearFirst = true,
): void {
  if (clearFirst) {
    ctx.clearRect(0, 0, width, height);
  }

  const mapX = (x: number) => (mirror ? 1 - x : x) * width;
  const mapY = (y: number) => y * height;

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E8B04B';
  for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
    const a = landmarks[startIdx];
    const b = landmarks[endIdx];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(mapX(a.x), mapY(a.y));
    ctx.lineTo(mapX(b.x), mapY(b.y));
    ctx.stroke();
  }

  for (let i = 0; i < landmarks.length; i += 1) {
    const pt = landmarks[i];
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    ctx.beginPath();
    ctx.arc(mapX(pt.x), mapY(pt.y), isTip ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = isTip ? '#E8B04B' : '#F2EFE9';
    ctx.fill();
  }
}

export function drawFaceLandmarks(
  ctx: CanvasRenderingContext2D,
  landmarks: HandLandmark[],
  width: number,
  height: number,
  mirror: boolean,
): void {
  const mapX = (x: number) => (mirror ? 1 - x : x) * width;
  const mapY = (y: number) => y * height;

  ctx.fillStyle = 'rgba(232, 176, 75, 0.75)';
  for (const idx of FACE_KEY_INDICES) {
    const pt = landmarks[idx];
    if (!pt) continue;
    ctx.beginPath();
    ctx.arc(mapX(pt.x), mapY(pt.y), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
