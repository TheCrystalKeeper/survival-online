import { CONFIG } from '../../config';
import {
  downloadMap,
  loadMapFromStorage,
  saveMapToStorage,
} from '../../data/MapStore';
import type { ObjectTypeId } from '../../data/objectTypes';
import { OBJECT_TYPE_ORDER, getObjectType } from '../../data/objectTypes';
import type { HitboxEditorApi } from '../../ui/HitboxEditor';
import type { Camera } from '../Camera';
import type { Input } from '../Input';
import { updatePlayerMovement } from '../Movement';
import type { PlayerState } from '../Player';
import type { World } from '../World';

export type DevTool = 'place' | 'hitbox';

export interface DevPlacementState {
  selectedType: ObjectTypeId;
  statusMessage: string;
  tool: DevTool;
}

export function createDevPlacementState(): DevPlacementState {
  return {
    selectedType: 'tree',
    statusMessage: '',
    tool: 'place',
  };
}

export function updateDevPlacementMode(
  dt: number,
  input: Input,
  player: PlayerState,
  world: World,
  camera: Camera,
  dev: DevPlacementState,
  hitboxEditor: HitboxEditorApi | null,
): void {
  const saving =
    input.state.justPressed.has('KeyO') ||
    input.state.justPressed.has('F5') ||
    (input.state.ctrl && input.state.justPressed.has('KeyS'));
  const loading =
    input.state.justPressed.has('KeyI') ||
    input.state.justPressed.has('F9') ||
    (input.state.ctrl && input.state.justPressed.has('KeyL'));

  if (input.state.justPressed.has('KeyH')) {
    dev.tool = dev.tool === 'place' ? 'hitbox' : 'place';
    hitboxEditor?.setVisible(dev.tool === 'hitbox');
    if (dev.tool === 'hitbox') {
      hitboxEditor?.syncFromPreset(dev.selectedType);
      dev.statusMessage = 'Hitbox editor — tweak circles, Save when done';
    } else {
      dev.statusMessage = 'Place mode';
    }
  }

  if (!saving && !loading) {
    updatePlayerMovement(dt, input, player, world, false);
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  if (input.state.justPressed.has('Digit1')) {
    dev.selectedType = OBJECT_TYPE_ORDER[0];
    hitboxEditor?.syncFromPreset(dev.selectedType);
  } else if (input.state.justPressed.has('Digit2')) {
    dev.selectedType = OBJECT_TYPE_ORDER[1];
    hitboxEditor?.syncFromPreset(dev.selectedType);
  } else if (input.state.justPressed.has('Digit3')) {
    dev.selectedType = OBJECT_TYPE_ORDER[2];
    hitboxEditor?.syncFromPreset(dev.selectedType);
  }

  const worldPos = camera.screenToWorld(input.state.mouseX, input.state.mouseY);
  const snapped = {
    x: Math.round(worldPos.x / CONFIG.placeSnap) * CONFIG.placeSnap,
    y: Math.round(worldPos.y / CONFIG.placeSnap) * CONFIG.placeSnap,
  };

  // Placement only in place tool (hitbox tool uses the panel)
  if (dev.tool === 'place' && input.state.justClickedLeft && !saving && !loading) {
    world.add(dev.selectedType, snapped.x, snapped.y);
    dev.statusMessage = `Placed ${getObjectType(dev.selectedType).label}`;
  }

  if (dev.tool === 'place' && input.state.justClickedRight) {
    const hit = world.findAtPoint(worldPos.x, worldPos.y);
    if (hit) {
      world.remove(hit.id);
      dev.statusMessage = `Removed ${getObjectType(hit.type).label} #${hit.id}`;
    }
  }

  if (saving) {
    const map = world.toMapFile();
    saveMapToStorage(map);
    downloadMap(map);
    dev.statusMessage = 'Map saved (localStorage + download)';
  }

  if (loading) {
    const map = loadMapFromStorage();
    if (!map) {
      dev.statusMessage = 'No saved map in localStorage';
      return;
    }
    world.loadFromMap(map);
    player.x = world.width / 2;
    player.y = world.height / 2;
    player.vx = 0;
    player.vy = 0;
    dev.statusMessage = `Loaded ${map.entities.length} entities`;
  }
}
