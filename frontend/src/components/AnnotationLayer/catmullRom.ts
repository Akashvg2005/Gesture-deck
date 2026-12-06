import type { NormalizedPoint } from '../../annotations/types';

function formatCoord(n: number): string {
  return n.toFixed(2);
}

/**
 * Converts normalized [0..1] stroke points into a smooth Catmull-Rom cubic Bezier SVG path
 * scaled to (width x height).
 */
export function pointsToCatmullRomPath(
  points: NormalizedPoint[],
  width: number,
  height: number,
  tension = 1,
): string {
  if (points.length === 0 || width <= 0 || height <= 0) {
    return '';
  }

  const scaled = points.map((p) => ({
    x: p.x * width,
    y: p.y * height,
  }));

  if (scaled.length === 1) {
    const p = scaled[0];
    return `M ${formatCoord(p.x)} ${formatCoord(p.y)} L ${formatCoord(p.x + 0.01)} ${formatCoord(p.y)}`;
  }

  if (scaled.length === 2) {
    return `M ${formatCoord(scaled[0].x)} ${formatCoord(scaled[0].y)} L ${formatCoord(scaled[1].x)} ${formatCoord(scaled[1].y)}`;
  }

  let d = `M ${formatCoord(scaled[0].x)} ${formatCoord(scaled[0].y)}`;

  for (let i = 0; i < scaled.length - 1; i += 1) {
    const p0 = i === 0 ? scaled[0] : scaled[i - 1];
    const p1 = scaled[i];
    const p2 = scaled[i + 1];
    const p3 = i + 2 < scaled.length ? scaled[i + 2] : p2;

    const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const cp1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const cp2y = p2.y - ((p3.y - p1.y) / 6) * tension;

    d += ` C ${formatCoord(cp1x)} ${formatCoord(cp1y)}, ${formatCoord(cp2x)} ${formatCoord(cp2y)}, ${formatCoord(p2.x)} ${formatCoord(p2.y)}`;
  }

  return d;
}
