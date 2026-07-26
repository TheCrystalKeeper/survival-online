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
  for (const [id, time] of [...swing.shakes.entries()]) {
    const next = time - dt;
    if (next <= 0) swing.shakes.delete(id);
    else swing.shakes.set(id, next);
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
      applyHit(swing, inventory, target);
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
  target: WorldEntity,
): void {
  const def = getObjectType(target.type);
  swing.lastHitId = target.id;
  swing.shakes.set(target.id, CONFIG.shakeDuration);
  inventory[def.resource] += 1;
}

export function shakeOffset(
  swing: SwingState,
  entityId: number,
  timeSeconds: number,
  layerIndex = 0,
): { x: number; y: number } {
  const remaining = swing.shakes.get(entityId);
  if (remaining === undefined || remaining <= 0) return { x: 0, y: 0 };
  const strength = remaining / CONFIG.shakeDuration;
  // Ease-out so it settles smoothly instead of cutting off
  const falloff = strength * strength;
  const amp = CONFIG.shakeAmplitude * falloff;
  // Shared sway for the whole tree; intensity ramps up toward top layers
  const seed = entityId * 12.9898;
  const freqX = 8.5;
  const freqY = 7;
  const layerMul = 0.3 + layerIndex * 0.4; // base small → top stronger
  const layerAmp = amp * layerMul;
  return {
    x: Math.sin(timeSeconds * freqX + seed) * layerAmp,
    y: Math.cos(timeSeconds * freqY + seed * 1.37) * layerAmp * 0.8,
  };
}

export function swingToolAngle(swing: SwingState): number {
  if (!swing.swinging) return swing.angle;
  const u = swing.t;
  const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const windup = -2.2;
  const follow = 2.0;
  return swing.angle + windup + (follow - windup) * eased;
}

export function isSwingActive(swing: SwingState): boolean {
  return swing.swinging;
}
