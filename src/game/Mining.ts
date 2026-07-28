import { CONFIG } from '../config';
import { entityHitCircles } from '../data/entityVisual';
import { getObjectType } from '../data/objectTypes';
import type { InventoryState, PlayerState, SwingState } from './Player';
import type { World, WorldEntity } from './World';

/** All mineables with any hit circle in the swing cone. */
export function findSwingTargets(
  player: PlayerState,
  world: World,
  swingAngle: number,
): WorldEntity[] {
  const range = CONFIG.swingRange;
  const candidates = world.queryRadius(player.x, player.y, range + 100);
  const fx = Math.cos(swingAngle);
  const fy = Math.sin(swingAngle);
  const hits: WorldEntity[] = [];

  for (const e of candidates) {
    const def = getObjectType(e.type);
    if (!def.mineable) continue;

    let inRange = false;
    for (const c of entityHitCircles(e)) {
      const dx = c.x - player.x;
      const dy = c.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + c.radius) continue;
      const ndx = dx / (dist || 1);
      const ndy = dy / (dist || 1);
      if (ndx * fx + ndy * fy < 0.1) continue;
      inRange = true;
      break;
    }
    if (inRange) hits.push(e);
  }

  return hits;
}

/** Best preview target for the aim highlight (closest to aim point). */
export function findSwingTarget(
  player: PlayerState,
  world: World,
  aimX: number,
  aimY: number,
  swingAngle: number,
): WorldEntity | null {
  const hits = findSwingTargets(player, world, swingAngle);
  let best: WorldEntity | null = null;
  let bestScore = Infinity;
  for (const e of hits) {
    const distAim = Math.hypot(e.x - aimX, e.y - aimY);
    const dist = Math.hypot(e.x - player.x, e.y - player.y);
    const score = distAim * 0.5 + dist * 0.35;
    if (score < bestScore) {
      best = e;
      bestScore = score;
    }
  }
  return best;
}

export function updateSwing(
  swing: SwingState,
  inventory: InventoryState,
  player: PlayerState,
  world: World,
  aimX: number,
  aimY: number,
  isHolding: boolean,
  dt: number,
): void {
  for (const [id, shake] of [...swing.shakes.entries()]) {
    shake.remaining -= dt;
    if (shake.remaining <= 0) swing.shakes.delete(id);
  }

  if (!swing.swinging) {
    if (isHolding) {
      startSwing(swing, player, aimX, aimY);
    } else {
      swing.lastHitId = null;
    }
    return;
  }

  swing.t += dt / CONFIG.swingDuration;

  if (!swing.hitApplied && swing.t >= CONFIG.swingHitAt) {
    swing.hitApplied = true;
    const targets = findSwingTargets(player, world, swing.angle);
    for (const target of targets) {
      applyHit(swing, inventory, player, target);
    }
  }

  if (swing.t >= 1) {
    swing.swinging = false;
    swing.t = 0;
    if (isHolding) {
      startSwing(swing, player, aimX, aimY);
    }
  }
}

function startSwing(
  swing: SwingState,
  player: PlayerState,
  aimX: number,
  aimY: number,
): void {
  swing.swinging = true;
  swing.t = 0;
  swing.hitApplied = false;
  swing.angle = Math.atan2(aimY - player.y, aimX - player.x);
}

function applyHit(
  swing: SwingState,
  inventory: InventoryState,
  player: PlayerState,
  target: WorldEntity,
): void {
  const def = getObjectType(target.type);
  swing.lastHitId = target.id;

  let dx = target.x - player.x;
  let dy = target.y - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    dx = Math.cos(swing.angle);
    dy = Math.sin(swing.angle);
  } else {
    dx /= len;
    dy /= len;
  }

  swing.shakes.set(target.id, {
    remaining: CONFIG.shakeDuration,
    nx: dx,
    ny: dy,
  });

  if (target.type === 'bush') {
    const berries = target.variant ?? 0;
    if (berries <= 0) return;
    target.variant = berries - 1;
  }

  inventory[def.resource] += 1;
}

export function shakeOffset(
  swing: SwingState,
  entityId: number,
  timeSeconds: number,
  layerIndex = 0,
): { x: number; y: number } {
  const shake = swing.shakes.get(entityId);
  if (!shake || shake.remaining <= 0) return { x: 0, y: 0 };

  const strength = shake.remaining / CONFIG.shakeDuration;
  const falloff = strength * strength;
  const amp = CONFIG.shakeAmplitude * falloff;
  // Soft pulse along the away-from-player axis (never toward the player)
  const seed = entityId * 12.9898;
  const pulse = 0.75 + 0.25 * Math.sin(timeSeconds * 9 + seed);
  const layerMul = 0.9 + layerIndex * 0.1;
  const mag = amp * layerMul * pulse;

  return {
    x: shake.nx * mag,
    y: shake.ny * mag,
  };
}

export function swingToolAngle(swing: SwingState): number {
  if (!swing.swinging) return swing.angle;
  const u = swing.t;
  const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const windup = -1.15;
  const follow = 1.05;
  return swing.angle + windup + (follow - windup) * eased;
}

export function isSwingActive(swing: SwingState): boolean {
  return swing.swinging;
}
