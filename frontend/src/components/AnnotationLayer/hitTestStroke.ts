import type { AnnotationStroke, NormalizedPoint } from '../../annotations/types';

function distToSegment(
  p: NormalizedPoint,
  a: NormalizedPoint,
  b: NormalizedPoint,
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq),
  );
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function doesPointHitStroke(
  stroke: AnnotationStroke,
  point: NormalizedPoint,
  radius = 0.035,
): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    return Math.hypot(point.x - pts[0].x, point.y - pts[0].y) <= radius;
  }
  for (let i = 0; i < pts.length - 1; i += 1) {
    if (distToSegment(point, pts[i], pts[i + 1]) <= radius) {
      return true;
    }
  }
  return false;
}

export function eraseStrokesAtPoint(
  strokes: AnnotationStroke[],
  point: NormalizedPoint,
  radius = 0.035,
): AnnotationStroke[] {
  return strokes.filter((s) => !doesPointHitStroke(s, point, radius));
}
