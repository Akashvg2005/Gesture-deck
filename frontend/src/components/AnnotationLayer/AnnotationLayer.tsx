import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  DRAWING_TOOL_PRESETS,
  type AnnotationStroke,
  type DrawingToolId,
  type NormalizedPoint,
} from '../../annotations/types';
import { pointsToCatmullRomPath } from './catmullRom';
import styles from './AnnotationLayer.module.css';

interface AnnotationLayerProps {
  strokes: AnnotationStroke[];
  activeGestureStroke: AnnotationStroke | null;
  mouseDrawEnabled: boolean;
  eraserEnabled?: boolean;
  activeTool?: DrawingToolId;
  strokeColor?: string;
  sizeScale?: number;
  onAddStroke: (stroke: AnnotationStroke) => void;
  onEraseAtPoint?: (point: NormalizedPoint) => void;
}

export function AnnotationLayer({
  strokes,
  activeGestureStroke,
  mouseDrawEnabled,
  eraserEnabled = false,
  activeTool = 'pen',
  strokeColor = '#E8B04B',
  sizeScale = 1,
  onAddStroke,
  onEraseAtPoint,
}: AnnotationLayerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [size, setSize] = useState({ width: 1280, height: 720 });
  const [liveMouseStroke, setLiveMouseStroke] =
    useState<AnnotationStroke | null>(null);
  const [eraserHover, setEraserHover] = useState<NormalizedPoint | null>(null);
  const erasingPointerRef = useRef(false);
  const liveMouseRef = useRef<AnnotationStroke | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!eraserEnabled) {
      setEraserHover(null);
      erasingPointerRef.current = false;
    }
  }, [eraserEnabled]);

  const toNormalized = (
    e: ReactPointerEvent<SVGSVGElement>,
  ): NormalizedPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)),
      ),
      y: Math.max(
        0,
        Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1)),
      ),
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const pt = toNormalized(e);
    if (eraserEnabled) {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      erasingPointerRef.current = true;
      setEraserHover(pt);
      onEraseAtPoint?.(pt);
      return;
    }
    if (!mouseDrawEnabled) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const effectiveTool = activeTool === 'eraser' ? 'pen' : activeTool;
    const preset = DRAWING_TOOL_PRESETS[effectiveTool];
    const next: AnnotationStroke = {
      id: crypto.randomUUID(),
      tool: effectiveTool,
      color: strokeColor,
      width: Number((preset.baseWidth * sizeScale).toFixed(2)),
      opacity: preset.opacity,
      points: [pt],
    };
    liveMouseRef.current = next;
    setLiveMouseStroke(next);
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const pt = toNormalized(e);
    if (eraserEnabled) {
      setEraserHover(pt);
      if (erasingPointerRef.current) {
        e.stopPropagation();
        onEraseAtPoint?.(pt);
      }
      return;
    }
    if (!mouseDrawEnabled || !liveMouseRef.current) return;
    e.stopPropagation();
    const prevPts = liveMouseRef.current.points;
    const last = prevPts[prevPts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.002) {
      return;
    }
    const updated: AnnotationStroke = {
      ...liveMouseRef.current,
      points: [...prevPts, pt],
    };
    liveMouseRef.current = updated;
    setLiveMouseStroke(updated);
  };

  const handlePointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (erasingPointerRef.current) {
      erasingPointerRef.current = false;
      return;
    }
    if (!liveMouseRef.current) return;
    e.stopPropagation();
    const finished = liveMouseRef.current;
    liveMouseRef.current = null;
    setLiveMouseStroke(null);
    onAddStroke(finished);
  };

  const allStrokes = [
    ...strokes,
    ...(activeGestureStroke ? [activeGestureStroke] : []),
    ...(liveMouseStroke ? [liveMouseStroke] : []),
  ];

  const interactive = mouseDrawEnabled || eraserEnabled;

  return (
    <svg
      ref={svgRef}
      className={`${styles.overlay} ${
        eraserEnabled
          ? styles.erasable
          : mouseDrawEnabled
            ? styles.drawable
            : ''
      }`}
      viewBox={`0 0 ${size.width} ${size.height}`}
      preserveAspectRatio="none"
      aria-hidden={!interactive}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => setEraserHover(null)}
    >
      {allStrokes.map((stroke) => {
        const d = pointsToCatmullRomPath(stroke.points, size.width, size.height);
        if (!d) return null;
        return (
          <path
            key={stroke.id}
            d={d}
            className={styles.stroke}
            style={{
              stroke: stroke.color,
              strokeWidth: `${stroke.width}px`,
              strokeOpacity: stroke.opacity ?? 1,
              mixBlendMode:
                stroke.tool === 'highlighter' ? 'screen' : 'normal',
            }}
          />
        );
      })}

      {eraserEnabled && eraserHover && (
        <circle
          cx={eraserHover.x * size.width}
          cy={eraserHover.y * size.height}
          r={14}
          className={styles.eraserCursor}
        />
      )}
    </svg>
  );
}
