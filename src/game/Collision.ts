import { getObjectType } from '../data/objectTypes';
import { entityHitCircles } from '../data/entityVisual';
import type { PlayerState } from './Player';
import type { World, WorldEntity } from './World';

/**
 * Move then resolve circle overlaps by pushing out along contact normals.
 * That keeps the tangential component so the player slides around objects.
 */
export function movePlayerSliding(
  player: PlayerState,
  world: World,
  dx: number,
  dy: number,
): void {
  if (dx === 0 && dy === 0) return;

  player.x += dx;
  player.y += dy;
  resolveSolidOverlaps(player, world);

  player.x = Math.max(
    player.radius,
    Math.min(world.width - player.radius, player.x),
  );
  player.y = Math.max(
    player.radius,
    Math.min(world.height - player.radius, player.y),
  );
}

function nearbySolids(player: PlayerState, world: World): WorldEntity[] {
  const pad = player.radius + 140;
  return world.queryRect(
    player.x - pad,
    player.y - pad,
    player.x + pad,
    player.y + pad,
  );
}

function resolveSolidOverlaps(player: PlayerState, world: World): void {
  for (let pass = 0; pass < 4; pass++) {
    let hit = false;
    for (const e of nearbySolids(player, world)) {
      const def = getObjectType(e.type);
      if (!def.solid) continue;

      for (const circle of entityHitCircles(e)) {
        const minDist = player.radius + circle.radius;
        let ox = player.x - circle.x;
        let oy = player.y - circle.y;
        let dist = Math.hypot(ox, oy);

        if (dist < 1e-6) {
          ox = 1;
          oy = 0;
          dist = 1;
        }

        if (dist < minDist) {
          const push = (minDist - dist) / dist;
          player.x += ox * push;
          player.y += oy * push;
          hit = true;
        }
      }
    }
    if (!hit) break;
  }
}
