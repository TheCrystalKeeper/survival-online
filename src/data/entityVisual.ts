import { getHitboxPreset, type HitCircleDef } from './hitboxes';
import type { MapEntityData } from './MapStore';
import { getObjectType } from './objectTypes';

export function entityScale(e: MapEntityData): number {
  return e.scale ?? 1;
}

export function entityRotation(e: MapEntityData): number {
  return e.rotation ?? 0;
}

export function entityDrawSize(e: MapEntityData): number {
  return getObjectType(e.type).size * entityScale(e);
}

export interface WorldHitCircle {
  x: number;
  y: number;
  radius: number;
  /** Index in the dual-hitbox preset (0 or 1). */
  index: 0 | 1;
}

/** Transform a local hit circle into world space for an entity. */
export function localHitToWorld(
  local: HitCircleDef,
  e: MapEntityData,
  index: 0 | 1,
): WorldHitCircle {
  const scale = entityScale(e);
  const rot = entityRotation(e);
  const lx = local.ox * scale;
  const ly = local.oy * scale;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return {
    x: e.x + lx * c - ly * s,
    y: e.y + lx * s + ly * c,
    radius: local.radius * scale,
    index,
  };
}

/** Both world-space hit circles for an entity. */
export function entityHitCircles(e: MapEntityData): [WorldHitCircle, WorldHitCircle] {
  const [a, b] = getHitboxPreset(e.type);
  return [localHitToWorld(a, e, 0), localHitToWorld(b, e, 1)];
}

/** Broad-phase radius from entity center covering both circles. */
export function entityBroadRadius(e: MapEntityData): number {
  const circles = entityHitCircles(e);
  let max = 0;
  for (const c of circles) {
    const reach = Math.hypot(c.x - e.x, c.y - e.y) + c.radius;
    if (reach > max) max = reach;
  }
  return max;
}

/** @deprecated Prefer entityBroadRadius / entityHitCircles */
export function entityRadius(e: MapEntityData): number {
  return entityBroadRadius(e);
}

export function pointHitsEntity(
  e: MapEntityData,
  px: number,
  py: number,
  pad = 0,
): boolean {
  for (const c of entityHitCircles(e)) {
    if (Math.hypot(px - c.x, py - c.y) <= c.radius + pad) return true;
  }
  return false;
}

/** Random tree tilt + size when placing / seeding. */
export function randomTreeTransform(rand: () => number = Math.random): {
  scale: number;
  rotation: number;
} {
  return {
    scale: 0.55 + rand() * 0.9,
    rotation: rand() * Math.PI * 2,
  };
}

export function randomRockTransform(rand: () => number = Math.random): {
  scale: number;
  rotation: number;
} {
  return {
    scale: 0.75 + rand() * 0.5,
    rotation: rand() * Math.PI * 2,
  };
}
