import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { AnnotationStroke, NormalizedPoint } from '../annotations/types';

interface AnnotationCanvasProps {
  strokes: AnnotationStroke[];
  activeGestureStroke: AnnotationStroke | null;
  mouseDrawEnabled: boolean;
  strokeColor: string;
  strokeWidth?: number;
  width: number;
  height: number;
  onAddStroke: (stroke: AnnotationStroke) => void;
}

export function AnnotationCanvas({
  strokes,
  activeGestureStroke,
  mouseDrawEnabled,
  strokeColor,
  strokeWidth = 4,
  width,
  height,
  onAddStroke,
}: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveMouseStrokeRef = useRef<AnnotationStroke | null>(null);

  const renderAllStrokes = (
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
  ) => {
    ctx.clearRect(0, 0, cssW, cssH);

    const drawOne = (stroke: AnnotationStroke) => {
      if (stroke.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.points.length === 1) {
        const pt = stroke.points[0];
        ctx.beginPath();
        ctx.arc(pt.x * cssW, pt.y * cssH, stroke.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x * cssW, stroke.points[0].y * cssH);
      for (let i = 1; i < stroke.points.length - 1; i += 1) {
        const midX = ((stroke.points[i].x + stroke.points[i + 1].x) / 2) * cssW;
        const midY = ((stroke.points[i].y + stroke.points[i + 1].y) / 2) * cssH;
        ctx.quadraticCurveTo(
          stroke.points[i].x * cssW,
          stroke.points[i].y * cssH,
          midX,
          midY,
        );
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x * cssW, last.y * cssH);
      ctx.stroke();
      ctx.restore();
    };

    for (const s of strokes) {
      drawOne(s);
    }
    if (activeGestureStroke) {
      drawOne(activeGestureStroke);
    }
    if (liveMouseStrokeRef.current) {
      drawOne(liveMouseStrokeRef.current);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderAllStrokes(ctx, width, height);
  });

  const toNormalized = (e: ReactPointerEvent<HTMLCanvasElement>): NormalizedPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1))),
    };
  };

  const redrawNow = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderAllStrokes(ctx, width, height);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!mouseDrawEnabled) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e);
    liveMouseStrokeRef.current = {
      id: crypto.randomUUID(),
      color: strokeColor,
      width: strokeWidth,
      points: [pt],
    };
    redrawNow();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!mouseDrawEnabled || !liveMouseStrokeRef.current) return;
    e.stopPropagation();
    const pt = toNormalized(e);
    liveMouseStrokeRef.current.points.push(pt);
    redrawNow();
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!liveMouseStrokeRef.current) return;
    e.stopPropagation();
    const finished = liveMouseStrokeRef.current;
    liveMouseStrokeRef.current = null;
    onAddStroke(finished);
  };

  return (
    <canvas
      ref={canvasRef}
      className={`gd-annotation-canvas ${mouseDrawEnabled ? 'gd-annotation-drawable' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    />
  );
}
