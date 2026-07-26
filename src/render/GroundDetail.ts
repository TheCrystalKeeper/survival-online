import detail1 from '../assets/backgrounddetail.png';
import detail2 from '../assets/backgrounddetail2.png';
import detail3 from '../assets/backgrounddetail3.png';
import detail4 from '../assets/backgrounddetail4.png';
import { CONFIG } from '../config';

export const GROUND_DETAIL_ASSETS = [detail1, detail2, detail3, detail4] as const;

export interface GroundDetailInstance {
  x: number;
  y: number;
  /** Draw width in world units. */
  size: number;
  rotation: number;
  /** Index into GROUND_DETAIL_ASSETS */
  variant: number;
}

/** Deterministic 0–1 hash for integer cell coords. */
function cellHash(cx: number, cy: number): number {
  let n = Math.imul(cx, 374761393) + Math.imul(cy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hash2(cx: number, cy: number, salt: number): number {
  return cellHash(cx + salt * 17, cy + salt * 31);
}

export function groundDetailCellSize(screenWorldWidth: number): number {
  return Math.max(32, screenWorldWidth * CONFIG.groundDetailCellScreenFrac);
}

/**
 * Ground-detail sprigs for the visible camera region.
 * Size is 0.3–0.8× the visible screen width (in world units).
 * Pass `out` to reuse a buffer and avoid per-frame allocations.
 */
export function gatherGroundDetails(
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  worldW: number,
  worldH: number,
  screenWorldWidth: number,
  out: GroundDetailInstance[] = [],
): GroundDetailInstance[] {
  out.length = 0;
  const cell = groundDetailCellSize(screenWorldWidth);
  const minSize = screenWorldWidth * CONFIG.groundDetailMinScreenFrac;
  const maxSize = screenWorldWidth * CONFIG.groundDetailMaxScreenFrac;
  const c0x = Math.floor(minX / cell);
  const c0y = Math.floor(minY / cell);
  const c1x = Math.floor(maxX / cell);
  const c1y = Math.floor(maxY / cell);
  const variantCount = GROUND_DETAIL_ASSETS.length;

  for (let cy = c0y; cy <= c1y; cy++) {
    for (let cx = c0x; cx <= c1x; cx++) {
      const roll = cellHash(cx, cy);
      if (roll > CONFIG.groundDetailChance) continue;

      const x =
        (cx + 0.5) * cell + (hash2(cx, cy, 1) - 0.5) * cell * 0.65;
      const y =
        (cy + 0.5) * cell + (hash2(cx, cy, 2) - 0.5) * cell * 0.65;
      if (x < 0 || y < 0 || x > worldW || y > worldH) continue;

      const sizeT = hash2(cx, cy, 3);
      const size = minSize + sizeT * (maxSize - minSize);
      const rotation = hash2(cx, cy, 4) * Math.PI * 2;
      const variant = Math.floor(hash2(cx, cy, 5) * variantCount) % variantCount;

      out.push({ x, y, size, rotation, variant });
    }
  }

  return out;
}
