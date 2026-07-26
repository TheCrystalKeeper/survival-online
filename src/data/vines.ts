export interface Vec2 {
  x: number;
  y: number;
}

/** Cubic Bézier vine in world space. */
export interface MapVine {
  id: number;
  /** Start, control1, control2, end */
  p0: Vec2;
  p1: Vec2;
  p2: Vec2;
  p3: Vec2;
  color: string;
  width: number;
}

export function sampleCubic(v: MapVine, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * v.p0.x + 3 * uu * t * v.p1.x + 3 * u * tt * v.p2.x + ttt * v.p3.x,
    y: uuu * v.p0.y + 3 * uu * t * v.p1.y + 3 * u * tt * v.p2.y + ttt * v.p3.y,
  };
}

export function vineBounds(v: MapVine, pad = 0): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i <= 20; i++) {
    const p = sampleCubic(v, i / 20);
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const w = v.width * 0.5 + pad;
  return {
    minX: minX - w,
    minY: minY - w,
    maxX: maxX + w,
    maxY: maxY + w,
  };
}

export function distToVine(v: MapVine, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i <= 32; i++) {
    const p = sampleCubic(v, i / 32);
    best = Math.min(best, Math.hypot(p.x - x, p.y - y));
  }
  return best;
}

export const DEFAULT_VINE_COLOR = '#2a392d';
export const DEFAULT_VINE_WIDTH = 4;
