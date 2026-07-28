import { CONFIG } from '../../config';
import { loadMapFromStorage, saveMapToStorage } from '../../data/MapStore';
import type { ObjectTypeId } from '../../data/objectTypes';
import { OBJECT_TYPE_ORDER, getObjectType } from '../../data/objectTypes';
import type { Vec2 } from '../../data/vines';
import type { HitboxEditorApi } from '../../ui/HitboxEditor';
import type { VineEditorApi } from '../../ui/VineEditor';
import { GROUND_DETAIL_ASSETS } from '../../render/GroundDetail';
import { resetBerryGrowth } from '../BerryGrowth';
import type { Camera } from '../Camera';
import type { Input } from '../Input';
import { updatePlayerMovement } from '../Movement';
import type { PlayerState } from '../Player';
import type { World } from '../World';

export type DevTool = 'place' | 'hitbox' | 'vine' | 'detail';

export interface DevPlacementState {
  selectedType: ObjectTypeId;
  statusMessage: string;
  tool: DevTool;
  /** In-progress cubic vine: 0–3 control points before commit. */
  vineDraft: Vec2[];
  /** Live brush settings (synced from vine panel). */
  vineColor: string;
  vineWidth: number;
  /** Ground-detail brush variant (0–3). */
  detailVariant: number;
}

export function createDevPlacementState(): DevPlacementState {
  return {
    selectedType: 'tree',
    statusMessage: '',
    tool: 'place',
    vineDraft: [],
    vineColor: CONFIG.defaultVineColor,
    vineWidth: CONFIG.defaultVineWidth,
    detailVariant: 0,
  };
}

function setTool(
  dev: DevPlacementState,
  tool: DevTool,
  hitboxEditor: HitboxEditorApi | null,
  vineEditor: VineEditorApi | null,
): void {
  if (dev.tool === tool) return;
  if (dev.tool === 'vine' && tool !== 'vine') {
    dev.vineDraft = [];
  }
  dev.tool = tool;
  hitboxEditor?.setVisible(tool === 'hitbox');
  vineEditor?.setVisible(tool === 'vine');
  if (tool === 'hitbox') {
    hitboxEditor?.syncFromPreset(dev.selectedType);
    dev.statusMessage = 'Hitbox editor — tweak circles, Save when done';
  } else if (tool === 'vine') {
    vineEditor?.setStatus('Click start point');
    dev.statusMessage = 'Vine brush — click 4 points for a cubic curve';
  } else if (tool === 'detail') {
    dev.statusMessage = `Ground detail brush — variant ${dev.detailVariant + 1}/${GROUND_DETAIL_ASSETS.length} (1–4)`;
  } else {
    dev.statusMessage = 'Place mode';
  }
}

function persistWorld(world: World): void {
  saveMapToStorage(world.toMapFile());
}

export function updateDevPlacementMode(
  dt: number,
  input: Input,
  player: PlayerState,
  world: World,
  camera: Camera,
  dev: DevPlacementState,
  hitboxEditor: HitboxEditorApi | null,
  vineEditor: VineEditorApi | null,
): void {
  const loading =
    input.state.justPressed.has('KeyI') ||
    input.state.justPressed.has('F9') ||
    (input.state.ctrl && input.state.justPressed.has('KeyL'));

  // Save hotkeys are handled in Game (Q / O / F5 / Ctrl+S).
  const savingHotkey =
    input.state.justPressed.has('KeyO') ||
    input.state.justPressed.has('F5') ||
    input.state.justPressed.has('KeyQ') ||
    (input.state.ctrl && input.state.justPressed.has('KeyS'));

  if (input.state.justPressed.has('KeyH')) {
    setTool(
      dev,
      dev.tool === 'hitbox' ? 'place' : 'hitbox',
      hitboxEditor,
      vineEditor,
    );
  }

  if (input.state.justPressed.has('KeyV')) {
    setTool(
      dev,
      dev.tool === 'vine' ? 'place' : 'vine',
      hitboxEditor,
      vineEditor,
    );
  }

  if (input.state.justPressed.has('KeyG')) {
    setTool(
      dev,
      dev.tool === 'detail' ? 'place' : 'detail',
      hitboxEditor,
      vineEditor,
    );
  }

  if (input.state.justPressed.has('Escape') && dev.tool === 'vine') {
    if (dev.vineDraft.length > 0) {
      dev.vineDraft = [];
      vineEditor?.setStatus('Draft cancelled — click start point');
      dev.statusMessage = 'Vine draft cancelled';
    }
  }

  if (!savingHotkey && !loading) {
    updatePlayerMovement(dt, input, player, world, false);
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  if (vineEditor) {
    dev.vineColor = vineEditor.getColor();
    dev.vineWidth = vineEditor.getWidth();
  }

  if (dev.tool === 'detail') {
    if (input.state.justPressed.has('Digit1')) {
      dev.detailVariant = 0;
      dev.statusMessage = 'Ground detail variant 1/4';
    } else if (input.state.justPressed.has('Digit2')) {
      dev.detailVariant = 1;
      dev.statusMessage = 'Ground detail variant 2/4';
    } else if (input.state.justPressed.has('Digit3')) {
      dev.detailVariant = 2;
      dev.statusMessage = 'Ground detail variant 3/4';
    } else if (input.state.justPressed.has('Digit4')) {
      dev.detailVariant = 3;
      dev.statusMessage = 'Ground detail variant 4/4';
    }
  } else if (input.state.justPressed.has('Digit1')) {
    setTool(dev, 'place', hitboxEditor, vineEditor);
    dev.selectedType = OBJECT_TYPE_ORDER[0]!;
    hitboxEditor?.syncFromPreset(dev.selectedType);
  } else if (input.state.justPressed.has('Digit2')) {
    setTool(dev, 'place', hitboxEditor, vineEditor);
    dev.selectedType = OBJECT_TYPE_ORDER[1]!;
    hitboxEditor?.syncFromPreset(dev.selectedType);
  } else if (input.state.justPressed.has('Digit3')) {
    setTool(dev, 'place', hitboxEditor, vineEditor);
    dev.selectedType = OBJECT_TYPE_ORDER[2]!;
    hitboxEditor?.syncFromPreset(dev.selectedType);
  } else if (input.state.justPressed.has('Digit4')) {
    setTool(dev, 'place', hitboxEditor, vineEditor);
    dev.selectedType = OBJECT_TYPE_ORDER[3]!;
    hitboxEditor?.syncFromPreset(dev.selectedType);
  } else if (input.state.justPressed.has('Digit5')) {
    setTool(dev, 'place', hitboxEditor, vineEditor);
    dev.selectedType = OBJECT_TYPE_ORDER[4]!;
    hitboxEditor?.syncFromPreset(dev.selectedType);
  }

  const worldPos = camera.screenToWorld(input.state.mouseX, input.state.mouseY);
  const snapped = {
    x: Math.round(worldPos.x / CONFIG.placeSnap) * CONFIG.placeSnap,
    y: Math.round(worldPos.y / CONFIG.placeSnap) * CONFIG.placeSnap,
  };

  if (dev.tool === 'place' && input.state.justClickedLeft && !savingHotkey && !loading) {
    world.add(dev.selectedType, snapped.x, snapped.y);
    persistWorld(world);
    dev.statusMessage = `Placed ${getObjectType(dev.selectedType).label}`;
  }

  if (dev.tool === 'place' && input.state.justClickedRight) {
    const hit = world.findAtPoint(worldPos.x, worldPos.y);
    if (hit) {
      world.remove(hit.id);
      persistWorld(world);
      dev.statusMessage = `Removed ${getObjectType(hit.type).label} #${hit.id}`;
    }
  }

  if (dev.tool === 'detail' && input.state.justClickedLeft && !savingHotkey && !loading) {
    const size =
      CONFIG.groundDetailPlaceSize * (0.85 + Math.random() * 0.3);
    const detail = world.addGroundDetail(
      snapped.x,
      snapped.y,
      dev.detailVariant,
      size,
    );
    persistWorld(world);
    dev.statusMessage = `Placed ground detail #${detail.id}`;
  }

  if (dev.tool === 'detail' && input.state.justClickedRight) {
    const hit = world.findNearestGroundDetail(
      worldPos.x,
      worldPos.y,
      CONFIG.groundDetailPickRadius,
    );
    if (hit) {
      world.removeGroundDetail(hit.id);
      persistWorld(world);
      dev.statusMessage = `Removed ground detail #${hit.id}`;
    }
  }

  if (dev.tool === 'vine' && input.state.justClickedLeft && !savingHotkey && !loading) {
    const point = { x: snapped.x, y: snapped.y };
    dev.vineDraft.push(point);
    const n = dev.vineDraft.length;
    if (n >= 4) {
      const [p0, p1, p2, p3] = dev.vineDraft;
      const color = dev.vineColor;
      const width = dev.vineWidth;
      const vine = world.addVine(p0!, p1!, p2!, p3!, color, width);
      dev.vineDraft = [];
      persistWorld(world);
      vineEditor?.setStatus(`Placed vine #${vine.id} — click start point`);
      dev.statusMessage = `Placed vine #${vine.id}`;
    } else {
      const labels = ['start', 'control 1', 'control 2', 'end'];
      vineEditor?.setStatus(`Point ${n}/4 (${labels[n - 1]}) — click ${labels[n]}`);
      dev.statusMessage = `Vine point ${n}/4`;
    }
  }

  if (dev.tool === 'vine' && input.state.justClickedRight) {
    if (dev.vineDraft.length > 0) {
      dev.vineDraft = [];
      vineEditor?.setStatus('Draft cancelled — click start point');
      dev.statusMessage = 'Vine draft cancelled';
    } else {
      const hit = world.findNearestVine(worldPos.x, worldPos.y, 18);
      if (hit) {
        world.removeVine(hit.id);
        persistWorld(world);
        vineEditor?.setStatus(`Removed vine #${hit.id}`);
        dev.statusMessage = `Removed vine #${hit.id}`;
      }
    }
  }

  if (loading) {
    const map = loadMapFromStorage();
    if (!map) {
      dev.statusMessage = 'No saved map in localStorage';
      return;
    }
    world.loadFromMap(map);
    resetBerryGrowth();
    player.x = world.width / 2;
    player.y = world.height / 2;
    player.vx = 0;
    player.vy = 0;
    dev.vineDraft = [];
    const vines = map.vines?.length ?? 0;
    const details = map.groundDetails?.length ?? 0;
    dev.statusMessage = `Loaded ${map.entities.length} objects, ${vines} vines, ${details} details`;
  }
}
