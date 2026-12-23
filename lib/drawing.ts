/**
 * Lines, levels, boxes and freehand marks drawn on the chart. Points are kept
 * as candle number and percent from the starting price, so a drawing stays put
 * when the chart is moved, zoomed or switched to another market.
 * Tested in drawing.test.ts.
 */

export type Tool = "move" | "line" | "level" | "box" | "pen";
export interface Point {
  /** candle number */
  x: number;
  /** percent from the starting price */
  y: number;
}
export interface Drawing {
  id: string;
  tool: Exclude<Tool, "move">;
  points: Point[];
  /** a short name given to it, like "Buy Zone" */
  name?: string;
}

/** The nearest mark within reach, or the value as it is. */
export function snap(value: number, marks: (number | null)[], reach: number): number {
  const near = marks
    .filter((m): m is number => m !== null && Math.abs(m - value) <= reach)
    .sort((a, b) => Math.abs(a - value) - Math.abs(b - value));
  return near[0] ?? value;
}

export const shift = (points: Point[], dx: number, dy: number): Point[] => points.map((p) => ({ x: p.x + dx, y: p.y + dy }));

/** Is it big enough to keep? Stops a stray tap from leaving a dot behind. */
export function worthKeeping(d: Drawing, px: (p: Point) => [number, number]): boolean {
  if (d.tool === "level") return true;
  const all = d.points.map(px);
  const span = (k: 0 | 1) => Math.max(...all.map((p) => p[k])) - Math.min(...all.map((p) => p[k]));
  return d.points.length > 1 && Math.hypot(span(0), span(1)) > 8;
}

/** Reads saved drawings, dropping anything that is not one. */
export function readDrawings(text: string | null): Drawing[] {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter(
      (d): d is Drawing =>
        typeof d?.id === "string" &&
        ["line", "level", "box", "pen"].includes(d.tool) &&
        Array.isArray(d.points) && d.points.length > 0 &&
        d.points.every((p: Point | null) => Number.isFinite(p?.x) && Number.isFinite(p?.y)) &&
        (d.name === undefined || typeof d.name === "string")
    );
  } catch {
    return [];
  }
}

export interface Range {
  lo: number;
  hi: number;
}
/** Zoom around a point that stays still. A factor under 1 zooms in. */
export function zoomRange({ lo, hi }: Range, around: number, factor: number, min: number, max: number): Range {
  const span = Math.max(min, Math.min(max, (hi - lo) * factor));
  const share = (around - lo) / (hi - lo);
  return { lo: around - span * share, hi: around + span * (1 - share) };
}
/** Slide a range back inside its limits, keeping its size. */
export function keepInside({ lo, hi }: Range, min: number, max: number): Range {
  const span = hi - lo;
  if (span >= max - min) return { lo: min, hi: max };
  const at = Math.max(min, Math.min(max - span, lo));
  return { lo: at, hi: at + span };
}

/** The drawings, and what they were before each change. */
export interface Sketch {
  now: Drawing[];
  past: Drawing[][];
}
/** A drag is many small changes but one step back, so only its first is remembered. */
export const change = (s: Sketch, now: Drawing[], step = true): Sketch => ({ now, past: step ? [...s.past, s.now].slice(-60) : s.past });
export const undo = (s: Sketch): Sketch => (s.past.length === 0 ? s : { now: s.past[s.past.length - 1], past: s.past.slice(0, -1) });
