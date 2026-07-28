import { CONFIG } from '../config';
import type { World, WorldEntity } from './World';

/** Runtime growth timers (not persisted). */
const growthTimers = new Map<number, number>();

/**
 * Berry count on a bush (0–berryMax), stored in entity.variant.
 */
export function bushBerryCount(entity: WorldEntity): number {
  const n = entity.variant ?? 0;
  return Math.max(0, Math.min(CONFIG.berryMax, n));
}

/**
 * Grow berry bushes by one stage every berryGrowthInterval seconds.
 */
export function updateBerryGrowth(world: World, dt: number): void {
  const live = new Set<number>();
  for (const e of world.all()) {
    if (e.type !== 'bush') continue;
    live.add(e.id);
    const count = bushBerryCount(e);
    if (count >= CONFIG.berryMax) {
      growthTimers.delete(e.id);
      continue;
    }
    const next = (growthTimers.get(e.id) ?? 0) + dt;
    if (next >= CONFIG.berryGrowthInterval) {
      const grown = Math.min(
        CONFIG.berryMax,
        count + Math.floor(next / CONFIG.berryGrowthInterval),
      );
      e.variant = grown;
      const rem = next % CONFIG.berryGrowthInterval;
      if (grown >= CONFIG.berryMax) growthTimers.delete(e.id);
      else growthTimers.set(e.id, rem);
    } else {
      growthTimers.set(e.id, next);
    }
  }

  for (const id of growthTimers.keys()) {
    if (!live.has(id)) growthTimers.delete(id);
  }
}

/**
 * Clear growth timers (e.g. after map load).
 */
export function resetBerryGrowth(): void {
  growthTimers.clear();
}
