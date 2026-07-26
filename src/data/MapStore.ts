import { CONFIG } from '../config';
import type { ObjectTypeId } from './objectTypes';
import { getObjectType } from './objectTypes';
import {
  randomRockTransform,
  randomTreeTransform,
} from './entityVisual';

export interface MapEntityData {
  id: number;
  type: ObjectTypeId;
  x: number;
  y: number;
  hp: number;
  /** Visual/collision size multiplier (1 = default). */
  scale?: number;
  /** Radians, clockwise from asset upright. */
  rotation?: number;
}

export interface MapFile {
  version: 1;
  width: number;
  height: number;
  entities: MapEntityData[];
}

export function createEmptyMap(
  width = CONFIG.worldWidth,
  height = CONFIG.worldHeight,
): MapFile {
  return {
    version: 1,
    width,
    height,
    entities: [],
  };
}

/** Deterministic-ish RNG from seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeedMap(): MapFile {
  const map = createEmptyMap();
  const cx = CONFIG.worldWidth / 2;
  const cy = CONFIG.worldHeight / 2;
  const rand = mulberry32(42);
  let id = 1;

  const push = (
    type: ObjectTypeId,
    x: number,
    y: number,
    scale?: number,
    rotation?: number,
  ): void => {
    const def = getObjectType(type);
    map.entities.push({
      id: id++,
      type,
      x,
      y,
      hp: def.maxHp,
      scale,
      rotation,
    });
  };

  // Dense forest around spawn — leave a small clearing for the player
  const treeCount = 70;
  const forestRadius = 520;
  const clearRadius = 55;
  let placed = 0;
  let attempts = 0;
  while (placed < treeCount && attempts < treeCount * 8) {
    attempts++;
    const ang = rand() * Math.PI * 2;
    const dist = clearRadius + rand() * (forestRadius - clearRadius);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    // Soft reject if too close to another tree
    let tooClose = false;
    for (const e of map.entities) {
      if (e.type !== 'tree') continue;
      if (Math.hypot(e.x - x, e.y - y) < 28) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    const t = randomTreeTransform(rand);
    push('tree', x, y, t.scale, t.rotation);
    placed++;
  }

  // A few rocks / minerals mixed in
  for (let i = 0; i < 14; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 80 + rand() * 400;
    const r = randomRockTransform(rand);
    push('rock', cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, r.scale, r.rotation);
  }
  for (let i = 0; i < 8; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 100 + rand() * 380;
    push(
      'mineral',
      cx + Math.cos(ang) * dist,
      cy + Math.sin(ang) * dist,
      0.8 + rand() * 0.5,
      rand() * Math.PI * 2,
    );
  }

  return map;
}

export function saveMapToStorage(map: MapFile): void {
  localStorage.setItem(CONFIG.mapStorageKey, JSON.stringify(map));
}

export function loadMapFromStorage(): MapFile | null {
  const raw = localStorage.getItem(CONFIG.mapStorageKey);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as MapFile;
    if (parsed.version !== 1 || !Array.isArray(parsed.entities)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function downloadMap(map: MapFile, filename = 'survival-map.json'): void {
  const blob = new Blob([JSON.stringify(map, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
