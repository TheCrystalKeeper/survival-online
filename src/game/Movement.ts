import { CONFIG } from '../config';
import { movePlayerSliding } from './Collision';
import type { Input } from './Input';
import type { PlayerState } from './Player';
import type { World } from './World';

/** Accelerate toward input, friction when idle, then move with collision slide. */
export function updatePlayerMovement(
  dt: number,
  input: Input,
  player: PlayerState,
  world: World,
  collide: boolean,
): void {
  const move = input.movementVector();
  const hasInput = move.x !== 0 || move.y !== 0;

  if (hasInput) {
    const targetVx = move.x * CONFIG.playerSpeed;
    const targetVy = move.y * CONFIG.playerSpeed;
    player.vx = approach(player.vx, targetVx, CONFIG.playerAccel * dt);
    player.vy = approach(player.vy, targetVy, CONFIG.playerAccel * dt);
  } else {
    player.vx = approach(player.vx, 0, CONFIG.playerFriction * dt);
    player.vy = approach(player.vy, 0, CONFIG.playerFriction * dt);
  }

  const dx = player.vx * dt;
  const dy = player.vy * dt;
  if (dx === 0 && dy === 0) return;

  if (collide) {
    const prevX = player.x;
    const prevY = player.y;
    movePlayerSliding(player, world, dx, dy);
    // Match velocity to actual movement so slides feel natural
    if (dt > 0) {
      player.vx = (player.x - prevX) / dt;
      player.vy = (player.y - prevY) / dt;
    }
  } else {
    player.x = Math.max(
      player.radius,
      Math.min(world.width - player.radius, player.x + dx),
    );
    player.y = Math.max(
      player.radius,
      Math.min(world.height - player.radius, player.y + dy),
    );
  }
}

function approach(current: number, target: number, maxDelta: number): number {
  const delta = target - current;
  if (Math.abs(delta) <= maxDelta) return target;
  return current + Math.sign(delta) * maxDelta;
}
