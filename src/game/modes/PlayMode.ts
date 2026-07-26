import type { Camera } from '../Camera';
import type { Input } from '../Input';
import { updatePlayerMovement } from '../Movement';
import { updateSwing } from '../Mining';
import type { InventoryState, PlayerState, SwingState } from '../Player';
import type { World } from '../World';

export function updatePlayMode(
  dt: number,
  input: Input,
  player: PlayerState,
  world: World,
  camera: Camera,
  inventory: InventoryState,
  swing: SwingState,
): void {
  updatePlayerMovement(dt, input, player, world, true);

  const aim = camera.screenToWorld(input.state.mouseX, input.state.mouseY);
  updateSwing(
    swing,
    inventory,
    player,
    world,
    aim.x,
    aim.y,
    input.state.mine,
    dt,
  );
}
