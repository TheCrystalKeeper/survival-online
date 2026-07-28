import type { ObjectTypeId } from './objectTypes';
import { OBJECT_TYPE_ORDER } from './objectTypes';

/** Local-space circle relative to entity center (before scale/rotation). */
export interface HitCircleDef {
  ox: number;
  oy: number;
  radius: number;
}

export type DualHitbox = [HitCircleDef, HitCircleDef];

export type HitboxPresets = Record<ObjectTypeId, DualHitbox>;

const STORAGE_KEY = 'survival-hitboxes-v1';

/** Defaults — trees use two side-by-side canopy circles. */
export const DEFAULT_HITBOXES: HitboxPresets = {
  tree: [
    { ox: -16, oy: 2, radius: 20 },
    { ox: 16, oy: -2, radius: 20 },
  ],
  rock: [
    { ox: -4, oy: 2, radius: 12 },
    { ox: 6, oy: -2, radius: 11 },
  ],
  mineral: [
    { ox: -3, oy: 0, radius: 11 },
    { ox: 5, oy: 1, radius: 10 },
  ],
  gold: [
    { ox: -3, oy: 0, radius: 11 },
    { ox: 5, oy: 1, radius: 10 },
  ],
  bush: [
    { ox: -6, oy: 2, radius: 12 },
    { ox: 6, oy: -1, radius: 11 },
  ],
};

function clonePresets(src: HitboxPresets): HitboxPresets {
  const out = {} as HitboxPresets;
  for (const id of OBJECT_TYPE_ORDER) {
    out[id] = [
      { ...src[id][0] },
      { ...src[id][1] },
    ];
  }
  return out;
}

let presets: HitboxPresets = clonePresets(DEFAULT_HITBOXES);

export function getHitboxPreset(type: ObjectTypeId): DualHitbox {
  return presets[type];
}

export function setHitboxCircle(
  type: ObjectTypeId,
  index: 0 | 1,
  patch: Partial<HitCircleDef>,
): void {
  presets[type][index] = { ...presets[type][index], ...patch };
}

export function replaceHitboxPreset(type: ObjectTypeId, boxes: DualHitbox): void {
  presets[type] = [{ ...boxes[0] }, { ...boxes[1] }];
}

export function resetHitboxPreset(type: ObjectTypeId): void {
  presets[type] = [
    { ...DEFAULT_HITBOXES[type][0] },
    { ...DEFAULT_HITBOXES[type][1] },
  ];
}

export function resetAllHitboxPresets(): void {
  presets = clonePresets(DEFAULT_HITBOXES);
}

export function getAllHitboxPresets(): HitboxPresets {
  return clonePresets(presets);
}

export function saveHitboxPresets(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

export function loadHitboxPresets(): boolean {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as Partial<HitboxPresets>;
    for (const id of OBJECT_TYPE_ORDER) {
      const pair = parsed[id];
      if (
        Array.isArray(pair) &&
        pair.length >= 2 &&
        typeof pair[0]?.radius === 'number' &&
        typeof pair[1]?.radius === 'number'
      ) {
        presets[id] = [
          {
            ox: Number(pair[0].ox) || 0,
            oy: Number(pair[0].oy) || 0,
            radius: Math.max(1, Number(pair[0].radius) || 1),
          },
          {
            ox: Number(pair[1].ox) || 0,
            oy: Number(pair[1].oy) || 0,
            radius: Math.max(1, Number(pair[1].radius) || 1),
          },
        ];
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function hitboxesToJson(type?: ObjectTypeId): string {
  if (type) return JSON.stringify(presets[type], null, 2);
  return JSON.stringify(presets, null, 2);
}
