export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export type LogicalAction =
  | 'next_page'
  | 'prev_page'
  | 'toggle_thumbnails'
  | 'zoom_pan'
  | 'laser'
  | 'draw'
  | 'erase'
  | 'stop_draw'
  | 'clear_annotations'
  | 'toggle_timer'
  | 'toggle_video_play';

export type GesturePose =
  | 'none'
  | 'laser'
  | 'draw'
  | 'erase'
  | 'pinch'
  | 'open_palm'
  | 'fist'
  | 'thumbs_up'
  | 'thumbs_down';

export type FaceGestureSource =
  | 'double_blink'
  | 'brow_raise'
  | 'head_tilt_right'
  | 'head_tilt_left';

export type Handedness = 'Left' | 'Right';
export type PinchTapPhase = 'idle' | 'pinched' | 'index_raised';

export interface GestureMapping {
  rightPinchTap: LogicalAction;
  leftPinchTap: LogicalAction;
  swipeLeft: LogicalAction;
  swipeRight: LogicalAction;
  swipeUp: LogicalAction;
  pinch: LogicalAction;
  indexPoint: LogicalAction;
  drawPose: LogicalAction;
  erasePose: LogicalAction;
  openPalm: LogicalAction;
  fistHold: LogicalAction;
  palmHold: LogicalAction;
  thumbsUp: LogicalAction;
  thumbsDown: LogicalAction;
}

export interface FaceGestureMapping {
  doubleBlink: LogicalAction;
  browRaise: LogicalAction;
  headTiltRight: LogicalAction;
  headTiltLeft: LogicalAction;
}

export const DEFAULT_GESTURE_MAPPING: GestureMapping = {
  rightPinchTap: 'next_page',
  leftPinchTap: 'prev_page',
  swipeLeft: 'next_page',
  swipeRight: 'prev_page',
  swipeUp: 'toggle_thumbnails',
  pinch: 'zoom_pan',
  indexPoint: 'laser',
  drawPose: 'draw',
  erasePose: 'erase',
  openPalm: 'stop_draw',
  fistHold: 'clear_annotations',
  palmHold: 'next_page',
  thumbsUp: 'next_page',
  thumbsDown: 'prev_page',
};

export const DEFAULT_FACE_GESTURE_MAPPING: FaceGestureMapping = {
  doubleBlink: 'clear_annotations',
  browRaise: 'toggle_timer',
  headTiltRight: 'next_page',
  headTiltLeft: 'prev_page',
};

export interface GestureSettings {
  confidenceThreshold: number;
  cooldownMs: number;
  smoothingFrames: number;
  swipeSensitivity: number;
  pinchDistanceThreshold: number;
  holdDurationMs: number;
  selectedCameraId: string;
  mirrorCamera: boolean;
  enableFaceGestures: boolean;
  mapping: GestureMapping;
  faceMapping: FaceGestureMapping;
}

export const DEFAULT_GESTURE_SETTINGS: GestureSettings = {
  confidenceThreshold: 0.72,
  cooldownMs: 700,
  smoothingFrames: 5,
  swipeSensitivity: 0.55,
  pinchDistanceThreshold: 0.38,
  holdDurationMs: 1000,
  selectedCameraId: '',
  mirrorCamera: true,
  enableFaceGestures: true,
  mapping: DEFAULT_GESTURE_MAPPING,
  faceMapping: DEFAULT_FACE_GESTURE_MAPPING,
};

export interface GestureEvent {
  action: LogicalAction;
  source:
    | 'right_pinch_tap'
    | 'left_pinch_tap'
    | 'swipe_left'
    | 'swipe_right'
    | 'swipe_up'
    | 'fist_hold'
    | 'palm_hold'
    | 'thumbs_up'
    | 'thumbs_down'
    | 'open_palm'
    | FaceGestureSource;
  timestamp: number;
}

export interface PinchState {
  active: boolean;
  center: { x: number; y: number };
  normalizedDistance: number;
}

export interface HoldProgress {
  gesture: 'fist' | 'palm';
  progress: number;
}

export interface TwoHandZoomState {
  active: boolean;
  center: { x: number; y: number };
  span: number;
}

export interface GestureFrameResult {
  handVisible: boolean;
  confidence: number;
  pose: GesturePose;
  statusLabel: string;
  pointer: { x: number; y: number } | null;
  reticlePos: { x: number; y: number } | null;
  pinch: PinchState | null;
  twoHandZoom?: TwoHandZoomState | null;
  holdProgress: HoldProgress | null;
  events: GestureEvent[];
  landmarks: HandLandmark[] | null;
  handedness?: Handedness;
  pinchTapPhase?: PinchTapPhase;
  secondaryLandmarks?: HandLandmark[] | null;
  faceVisible?: boolean;
  faceStatusLabel?: string;
  faceLandmarks?: HandLandmark[] | null;
}
