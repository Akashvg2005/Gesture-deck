import type {
  GestureEvent,
  GestureFrameResult,
  GesturePose,
} from '../../types/gesture';

export type TrainingEvalStatus =
  | 'idle'
  | 'in_progress'
  | 'wrong_gesture'
  | 'correct';

export interface TrainingEvalResult {
  status: TrainingEvalStatus;
  message: string;
  progress: number;
}

function describeDetectedPose(pose: GesturePose): string {
  switch (pose) {
    case 'laser':
      return 'Mouse Pointer (1 finger)';
    case 'draw':
      return 'Two Fingers Up (Draw)';
    case 'erase':
      return 'Three Fingers Up (Eraser)';
    case 'pinch':
      return 'Pinch';
    case 'open_palm':
      return 'Open Palm';
    case 'fist':
      return 'Closed Fist';
    case 'thumbs_up':
      return 'Thumbs Up';
    case 'thumbs_down':
      return 'Thumbs Down';
    default:
      return 'Neutral Hand';
  }
}

export function getWrongGestureHint(
  expectedDrillId: string,
  detectedPose: GesturePose,
  eventSource?: GestureEvent['source'],
): string {
  if (expectedDrillId === 'right_pinch_tap' && eventSource === 'left_pinch_tap') {
    return 'That was your Left hand. Use your Right hand: pinch, raise index, and touch your thumb for Next.';
  }
  if (expectedDrillId === 'left_pinch_tap' && eventSource === 'right_pinch_tap') {
    return 'That was your Right hand. Use your Left hand: pinch, raise index, and touch your thumb for Previous.';
  }
  if (expectedDrillId === 'draw' && detectedPose === 'laser') {
    return 'Only 1 finger is up. Raise your middle finger too so 2 fingers are up for Draw.';
  }
  if (expectedDrillId === 'draw' && detectedPose === 'erase') {
    return '3 fingers are up (Eraser). Fold your ring finger so only 2 fingers are up to Draw.';
  }
  if (expectedDrillId === 'erase' && detectedPose === 'draw') {
    return '2 fingers are up (Draw). Raise your ring finger too so 3 fingers are up to Erase.';
  }
  if (expectedDrillId === 'erase' && detectedPose === 'open_palm') {
    return 'All 4 fingers are up (Open Palm). Fold your pinky so 3 fingers are up for Air Eraser.';
  }
  if (expectedDrillId === 'laser' && (detectedPose === 'draw' || detectedPose === 'erase')) {
    return 'Multiple fingers are up. Fold middle & ring so only your index finger points.';
  }
  if (expectedDrillId === 'thumbs_down' && detectedPose === 'thumbs_up') {
    return 'Thumb is pointing up. Rotate your hand so your thumb points straight Down.';
  }
  if (expectedDrillId === 'thumbs_up' && detectedPose === 'thumbs_down') {
    return 'Thumb is pointing down. Rotate your hand so your thumb points straight Up.';
  }
  if (expectedDrillId === 'fist_hold' && detectedPose === 'open_palm') {
    return 'Hand is open. Curl all fingers tightly into a Fist and hold still for 1 second.';
  }
  if (
    expectedDrillId === 'pinch' &&
    detectedPose !== 'pinch' &&
    detectedPose !== 'none'
  ) {
    return `Detected ${describeDetectedPose(detectedPose)}. Curl middle/ring/pinky and touch thumb + index tips together.`;
  }
  if (eventSource === 'swipe_left' || eventSource === 'swipe_right') {
    return 'No sweeping needed—follow the animated guide for this action.';
  }

  return `Detected ${describeDetectedPose(detectedPose)}. Match the animated guide to perform this action.`;
}

export interface EvaluateFrameInput {
  expectedDrillId: string;
  frame: GestureFrameResult;
  laserHoldFrames: number;
  pinchMoved: boolean;
  hasDrawnPoints: boolean;
  erasedStroke: boolean;
}

const FACE_DRILLS = new Set([
  'double_blink',
  'brow_raise',
  'head_tilt_right',
  'head_tilt_left',
]);

export function evaluateTrainingFrame({
  expectedDrillId,
  frame,
  laserHoldFrames,
  pinchMoved,
  hasDrawnPoints,
  erasedStroke,
}: EvaluateFrameInput): TrainingEvalResult {
  const isFaceDrill = FACE_DRILLS.has(expectedDrillId);

  if (isFaceDrill && !frame.faceVisible) {
    return {
      status: 'idle',
      message: 'Keep your face centered in view of the webcam.',
      progress: 0,
    };
  }

  if (!isFaceDrill && !frame.handVisible) {
    return {
      status: 'idle',
      message: 'Place your hand clearly in front of the webcam.',
      progress: 0,
    };
  }

  // Check discrete events (hand or face)
  for (const triggered of frame.events) {
    if (triggered.source === expectedDrillId) {
      return {
        status: 'correct',
        message: 'Correct! Moving to next action…',
        progress: 1,
      };
    }

    if (
      expectedDrillId === 'draw' &&
      triggered.source === 'open_palm' &&
      hasDrawnPoints
    ) {
      return {
        status: 'correct',
        message: 'Correct! Draw + Open Palm stop verified.',
        progress: 1,
      };
    }

    if (!isFaceDrill && triggered.source !== 'open_palm') {
      return {
        status: 'wrong_gesture',
        message: getWrongGestureHint(
          expectedDrillId,
          frame.pose,
          triggered.source,
        ),
        progress: 0,
      };
    }
  }

  // Face Drills (sensitive tasks)
  if (isFaceDrill) {
    const faceStatus = frame.faceStatusLabel ?? '';
    if (expectedDrillId === 'double_blink') {
      return {
        status: 'in_progress',
        message: 'Blink both eyes twice within 0.9 seconds to clear all drawings.',
        progress: 0.25,
      };
    }
    if (expectedDrillId === 'brow_raise') {
      const pctMatch = faceStatus.match(/Eyebrow Raise \((\d+)%\)/);
      const pct = pctMatch ? Number(pctMatch[1]) / 100 : 0.15;
      return {
        status: 'in_progress',
        message: pctMatch
          ? `Great! Keep eyebrows raised (${pctMatch[1]}%)…`
          : 'Raise both eyebrows steadily for 0.5 seconds to toggle the timer.',
        progress: pct,
      };
    }
    if (expectedDrillId === 'head_tilt_right') {
      const pctMatch = faceStatus.match(/Head Tilt Right \((\d+)%\)/);
      const pct = pctMatch ? Number(pctMatch[1]) / 100 : 0.15;
      return {
        status: 'in_progress',
        message: pctMatch
          ? `Great! Hold right head tilt (${pctMatch[1]}%) for Next Slide…`
          : 'Tilt your head gently toward your right shoulder for 0.5 seconds (Next Slide).',
        progress: pct,
      };
    }
    if (expectedDrillId === 'head_tilt_left') {
      const pctMatch = faceStatus.match(/Head Tilt Left \((\d+)%\)/);
      const pct = pctMatch ? Number(pctMatch[1]) / 100 : 0.15;
      return {
        status: 'in_progress',
        message: pctMatch
          ? `Great! Hold left head tilt (${pctMatch[1]}%) for Previous Slide…`
          : 'Tilt your head gently toward your left shoulder for 0.5 seconds (Previous Slide).',
        progress: pct,
      };
    }
  }

  // Hand Drills
  switch (expectedDrillId) {
    case 'right_pinch_tap':
    case 'left_pinch_tap': {
      const targetHand = expectedDrillId === 'right_pinch_tap' ? 'Right' : 'Left';
      if (frame.handedness && frame.handedness !== targetHand) {
        return {
          status: 'wrong_gesture',
          message: `Detected ${frame.handedness} hand. Hold up your ${targetHand} hand, pinch, raise index, and touch thumb.`,
          progress: 0,
        };
      }
      if (frame.pinchTapPhase === 'index_raised') {
        return {
          status: 'in_progress',
          message: `${targetHand} index raised! Touch your thumb point now.`,
          progress: 0.8,
        };
      }
      if (frame.pinchTapPhase === 'pinched' || frame.pose === 'pinch') {
        return {
          status: 'in_progress',
          message: `${targetHand} hand pinched! Now raise your index finger up.`,
          progress: 0.45,
        };
      }
      if (frame.pose !== 'none' && frame.pose !== 'laser') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint(expectedDrillId, frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: `With your ${targetHand} hand: pinch thumb + index, raise index, then touch thumb.`,
        progress: 0.1,
      };
    }

    case 'thumbs_up':
      if (frame.pose === 'thumbs_up') {
        return {
          status: 'in_progress',
          message: 'Holding Thumbs Up…',
          progress: 0.6,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('thumbs_up', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Fold 4 fingers and point your thumb straight Up.',
        progress: 0,
      };

    case 'thumbs_down':
      if (frame.pose === 'thumbs_down') {
        return {
          status: 'in_progress',
          message: 'Holding Thumbs Down…',
          progress: 0.6,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('thumbs_down', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Fold 4 fingers and point your thumb straight Down.',
        progress: 0,
      };

    case 'fist_hold':
      if (frame.pose === 'fist') {
        const p =
          frame.holdProgress?.gesture === 'fist'
            ? frame.holdProgress.progress
            : 0.1;
        return {
          status: 'in_progress',
          message: `Great! Keep fist steady (${Math.round(p * 100)}%)…`,
          progress: p,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('fist_hold', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Close all fingers into a fist and hold steady for 1 second.',
        progress: 0,
      };

    case 'laser':
      if (frame.pose === 'laser') {
        const p = Math.min(1, laserHoldFrames / 10);
        if (laserHoldFrames >= 10) {
          return {
            status: 'correct',
            message: 'Correct! Mouse pointer verified. Moving to next action…',
            progress: 1,
          };
        }
        return {
          status: 'in_progress',
          message: `Good! Move index finger as mouse pointer (${Math.round(p * 100)}%)…`,
          progress: p,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('laser', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Extend only your index finger to move the on-screen mouse pointer.',
        progress: 0,
      };

    case 'pinch':
      if (frame.pose === 'pinch' || frame.twoHandZoom?.active) {
        if (pinchMoved || frame.twoHandZoom?.active) {
          return {
            status: 'correct',
            message: 'Correct! Two-hand Zoom In / Out verified. Moving to next action…',
            progress: 1,
          };
        }
        return {
          status: 'in_progress',
          message: 'Pinch both hands and spread apart to Zoom In, or bring together to Zoom Out.',
          progress: 0.6,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('pinch', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Pinch both hands and spread apart to Zoom In, or bring together to Zoom Out.',
        progress: 0,
      };

    case 'draw':
      if (frame.pose === 'draw') {
        if (hasDrawnPoints) {
          return {
            status: 'in_progress',
            message: 'Drawing stroke! Now show an Open Palm to stop & complete.',
            progress: 0.75,
          };
        }
        return {
          status: 'in_progress',
          message: 'Two fingers up! Move your hand to draw a line on the slide.',
          progress: 0.35,
        };
      }
      if (frame.pose === 'open_palm' && hasDrawnPoints) {
        return {
          status: 'correct',
          message: 'Correct! Air-draw + Open Palm stop verified.',
          progress: 1,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('draw', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Raise index + middle fingers to draw, then open palm to stop.',
        progress: 0,
      };

    case 'erase':
      if (frame.pose === 'erase') {
        if (erasedStroke) {
          return {
            status: 'correct',
            message: 'Correct! Stroke erased selectively. Moving to next action…',
            progress: 1,
          };
        }
        return {
          status: 'in_progress',
          message: 'Air Eraser active! Sweep your fingertip across the golden stroke.',
          progress: 0.55,
        };
      }
      if (frame.pose !== 'none') {
        return {
          status: 'wrong_gesture',
          message: getWrongGestureHint('erase', frame.pose),
          progress: 0,
        };
      }
      return {
        status: 'idle',
        message: 'Raise 3 fingers (index, middle, ring) and sweep over a drawing.',
        progress: 0,
      };

    default:
      return { status: 'idle', message: 'Perform the gesture.', progress: 0 };
  }
}
