export interface NormalizedPoint {
  x: number;
  y: number;
}

export type DrawingToolId =
  | 'pen'
  | 'marker'
  | 'highlighter'
  | 'brush'
  | 'eraser';

export interface DrawingToolPreset {
  id: DrawingToolId;
  label: string;
  baseWidth: number;
  opacity: number;
}

export const DRAWING_TOOL_PRESETS: Record<DrawingToolId, DrawingToolPreset> = {
  pen: { id: 'pen', label: 'Pen', baseWidth: 2.5, opacity: 1 },
  marker: { id: 'marker', label: 'Marker', baseWidth: 6, opacity: 0.94 },
  highlighter: {
    id: 'highlighter',
    label: 'Highlighter',
    baseWidth: 18,
    opacity: 0.34,
  },
  brush: { id: 'brush', label: 'Brush', baseWidth: 10, opacity: 0.85 },
  eraser: { id: 'eraser', label: 'Eraser', baseWidth: 16, opacity: 1 },
};

export interface AnnotationStroke {
  id: string;
  tool?: DrawingToolId;
  color: string;
  width: number;
  opacity?: number;
  points: NormalizedPoint[];
}

export const ANNOTATION_COLORS = [
  { label: 'Amber', value: '#E8B04B' },
  { label: 'Ivory', value: '#F2EFE9' },
  { label: 'Crimson', value: '#E05A5A' },
  { label: 'Cyan', value: '#4CB8E8' },
  { label: 'Mint', value: '#48C78E' },
] as const;

export const STROKE_SIZE_SCALES = [
  { id: 'sm', label: 'S', scale: 0.75 },
  { id: 'md', label: 'M', scale: 1 },
  { id: 'lg', label: 'L', scale: 1.5 },
] as const;
