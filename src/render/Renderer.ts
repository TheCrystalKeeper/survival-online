import { CONFIG } from '../config';
import {
  entityDrawSize,
  entityHitCircles,
  entityRadius,
  entityRotation,
} from '../data/entityVisual';
import { getObjectType } from '../data/objectTypes';
import type { Camera } from '../game/Camera';
import { shakeOffset, swingToolAngle } from '../game/Mining';
import type {
  GameMode,
  InventoryState,
  PlayerState,
  SwingState,
} from '../game/Player';
import type { World, WorldEntity } from '../game/World';
import type { DevPlacementState } from '../game/modes/DevPlacementMode';
import type { AssetLoader, GameImage } from './AssetLoader';
import { GROUND_DETAIL_ASSETS, gatherGroundDetails } from './GroundDetail';

const GROUND = '#474d2f';
const OUTSIDE = '#2c301c';

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private assets: AssetLoader;
  private shadowCanvas: HTMLCanvasElement;
  private shadowCtx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement, assets: AssetLoader) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.assets = assets;
    this.shadowCanvas = document.createElement('canvas');
    const sctx = this.shadowCanvas.getContext('2d');
    if (!sctx) throw new Error('Shadow canvas 2D unavailable');
    this.shadowCtx = sctx;
  }

  draw(
    world: World,
    camera: Camera,
    player: PlayerState,
    swing: SwingState,
    mode: GameMode,
    inventory: InventoryState,
    dev: DevPlacementState,
    aimWorldX: number,
    aimWorldY: number,
    animTime: number,
  ): void {
    const ctx = this.ctx;
    const { screenWidth, screenHeight } = camera;

    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, screenWidth, screenHeight);

    this.drawGround(world, camera);
    this.drawGroundDetails(world, camera);

    const entities = this.visibleEntities(world, camera);
    this.drawShadowPass(entities, player, camera, swing, animTime);

    this.drawPlayer(player, camera);
    if (mode === 'play') {
      this.drawTool(player, swing, camera, aimWorldX, aimWorldY);
    }
    this.drawEntities(entities, camera, swing, animTime);

    if (mode === 'dev') {
      this.drawDevHitboxes(entities, camera, swing, animTime, dev);
      this.drawDevCursor(aimWorldX, aimWorldY, dev, camera);
    }

    this.updateHud(mode, inventory, swing, dev);
  }

  private drawGround(world: World, camera: Camera): void {
    const ctx = this.ctx;
    ctx.fillStyle = OUTSIDE;
    ctx.fillRect(0, 0, camera.screenWidth, camera.screenHeight);

    const origin = camera.worldToScreen(0, 0);
    ctx.fillStyle = GROUND;
    ctx.fillRect(
      origin.x,
      origin.y,
      world.width * camera.scale,
      world.height * camera.scale,
    );
  }

  private drawGroundDetails(world: World, camera: Camera): void {
    const margin = camera.worldWidth * CONFIG.groundDetailMaxScreenFrac;
    const bounds = camera.viewBounds(margin);
    const details = gatherGroundDetails(
      Math.max(0, bounds.minX),
      Math.max(0, bounds.minY),
      Math.min(world.width, bounds.maxX),
      Math.min(world.height, bounds.maxY),
      world.width,
      world.height,
      camera.worldWidth,
    );

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.9;
    for (const d of details) {
      const img = this.assets.get(GROUND_DETAIL_ASSETS[d.variant]!);
      if (!img) continue;
      const screen = camera.worldToScreen(d.x, d.y);
      const { w, h } = this.spriteSize(img, d.size, camera.scale);
      ctx.save();
      ctx.translate(screen.x, screen.y);
      ctx.rotate(d.rotation);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    ctx.restore();
  }

  private spriteSize(
    img: { width: number; height: number },
    drawWidthWorld: number,
    scale: number,
  ): { w: number; h: number } {
    const aspect = img.height / img.width || 1;
    const w = drawWidthWorld * scale;
    return { w, h: w * aspect };
  }

  private shadowOffset(camera: Camera): { x: number; y: number } {
    return {
      x: CONFIG.shadowOffsetX * camera.scale,
      y: CONFIG.shadowOffsetY * camera.scale,
    };
  }

  private entityScreenPos(
    e: WorldEntity,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): { x: number; y: number } {
    const shake = shakeOffset(swing, e.id, animTime);
    return camera.worldToScreen(e.x + shake.x, e.y + shake.y);
  }

  /**
   * Bake all silhouettes opaque into one buffer, then tint once.
   * Prevents stacked alpha (double-dark shadows) when shapes overlap.
   */
  private drawShadowPass(
    entities: WorldEntity[],
    player: PlayerState,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const w = Math.max(1, Math.ceil(camera.screenWidth));
    const h = Math.max(1, Math.ceil(camera.screenHeight));
    if (this.shadowCanvas.width !== w || this.shadowCanvas.height !== h) {
      this.shadowCanvas.width = w;
      this.shadowCanvas.height = h;
    }

    const sctx = this.shadowCtx;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, w, h);
    sctx.imageSmoothingEnabled = true;

    const playerScreen = camera.worldToScreen(player.x, player.y);
    this.stampCircleShadow(sctx, playerScreen.x, playerScreen.y, player.radius * camera.scale, camera);

    for (const e of entities) {
      this.stampEntityShadow(sctx, e, camera, swing, animTime);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = CONFIG.shadowAlpha;
    ctx.drawImage(this.shadowCanvas, 0, 0);
    ctx.restore();
  }

  private stampCircleShadow(
    sctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    radius: number,
    camera: Camera,
  ): void {
    const { x: ox, y: oy } = this.shadowOffset(camera);
    sctx.fillStyle = '#000';
    sctx.beginPath();
    sctx.arc(centerX + ox, centerY + oy, radius, 0, Math.PI * 2);
    sctx.fill();
  }

  private stampImageShadow(
    sctx: CanvasRenderingContext2D,
    img: GameImage,
    centerX: number,
    centerY: number,
    w: number,
    h: number,
    rotation: number,
    camera: Camera,
  ): void {
    const { x: ox, y: oy } = this.shadowOffset(camera);
    sctx.save();
    sctx.translate(centerX + ox, centerY + oy);
    sctx.rotate(rotation);
    sctx.filter = 'brightness(0)';
    sctx.globalAlpha = 1;
    sctx.drawImage(img, -w / 2, -h / 2, w, h);
    sctx.filter = 'none';
    sctx.restore();
  }

  private stampEntityShadow(
    sctx: CanvasRenderingContext2D,
    e: WorldEntity,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const def = getObjectType(e.type);
    const screen = this.entityScreenPos(e, camera, swing, animTime);
    const rotation = entityRotation(e);

    // Prefer a single foliage layer (no baked drop-shadow, no multi-layer edge stack)
    if (def.layers?.length) {
      let best: GameImage | undefined;
      for (const path of def.layers) {
        const img = this.assets.get(path);
        if (!img) continue;
        if (!best || img.width * img.height > best.width * best.height) {
          best = img;
        }
      }
      if (!best) return;
      const { w, h } = this.spriteSize(best, entityDrawSize(e), camera.scale);
      this.stampImageShadow(
        sctx,
        best,
        screen.x,
        screen.y,
        w,
        h,
        rotation,
        camera,
      );
      return;
    }

    const img = this.assets.get(def.asset);
    if (img) {
      const { w, h } = this.spriteSize(img, entityDrawSize(e), camera.scale);
      this.stampImageShadow(sctx, img, screen.x, screen.y, w, h, rotation, camera);
    } else {
      this.stampCircleShadow(
        sctx,
        screen.x,
        screen.y,
        entityRadius(e) * camera.scale,
        camera,
      );
    }
  }

  private visibleEntities(world: World, camera: Camera): WorldEntity[] {
    const bounds = camera.viewBounds(120);
    const entities = world.queryRect(
      bounds.minX,
      bounds.minY,
      bounds.maxX,
      bounds.maxY,
    );
    entities.sort((a, b) => a.y - b.y);
    return entities;
  }

  private drawEntities(
    entities: WorldEntity[],
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const trees: WorldEntity[] = [];
    const others: WorldEntity[] = [];
    for (const e of entities) {
      if (e.type === 'tree' && getObjectType(e.type).layers?.length) {
        trees.push(e);
      } else {
        others.push(e);
      }
    }

    for (const e of others) {
      this.drawSingleSprite(e, camera, swing, animTime);
    }

    const layerCount = getObjectType('tree').layers?.length ?? 0;
    for (let layer = 0; layer < layerCount; layer++) {
      for (const e of trees) {
        this.drawTreeLayer(e, layer, camera, swing, animTime);
      }
    }
  }

  private drawSingleSprite(
    e: WorldEntity,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const def = getObjectType(e.type);
    const screen = this.entityScreenPos(e, camera, swing, animTime);
    const img = this.assets.get(def.asset);
    const rotation = entityRotation(e);
    if (img) {
      const { w, h } = this.spriteSize(img, entityDrawSize(e), camera.scale);
      this.ctx.save();
      this.ctx.translate(screen.x, screen.y);
      this.ctx.rotate(rotation);
      this.ctx.drawImage(img, -w / 2, -h / 2, w, h);
      this.ctx.restore();
    } else {
      this.ctx.fillStyle = '#888';
      this.ctx.beginPath();
      this.ctx.arc(
        screen.x,
        screen.y,
        entityRadius(e) * camera.scale,
        0,
        Math.PI * 2,
      );
      this.ctx.fill();
    }
  }

  private drawTreeLayer(
    e: WorldEntity,
    layerIndex: number,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const def = getObjectType(e.type);
    const layerPath = def.layers?.[layerIndex];
    if (!layerPath) return;

    const img = this.assets.get(layerPath);
    if (!img) return;

    const sizeRef =
      this.assets.get(def.layers![0]!) ?? this.assets.get(def.asset) ?? img;
    const { w, h } = this.spriteSize(sizeRef, entityDrawSize(e), camera.scale);
    const shake = shakeOffset(swing, e.id, animTime, layerIndex);
    const screen = camera.worldToScreen(e.x + shake.x, e.y + shake.y);
    const rotation = entityRotation(e);

    this.ctx.save();
    this.ctx.translate(screen.x, screen.y);
    this.ctx.rotate(rotation);
    this.ctx.drawImage(img, -w / 2, -h / 2, w, h);
    this.ctx.restore();
  }

  private drawPlayer(player: PlayerState, camera: Camera): void {
    const screen = camera.worldToScreen(player.x, player.y);
    const r = player.radius * camera.scale;
    this.ctx.fillStyle = '#5ec8ff';
    this.ctx.beginPath();
    this.ctx.arc(screen.x, screen.y, r, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = '#0b3a55';
    this.ctx.lineWidth = Math.max(2, 2 * camera.scale);
    this.ctx.stroke();
  }

  /** Simple stick/axe that arcs while swinging (or rests toward the mouse). */
  private drawTool(
    player: PlayerState,
    swing: SwingState,
    camera: Camera,
    aimX: number,
    aimY: number,
  ): void {
    const restAngle = Math.atan2(aimY - player.y, aimX - player.x);
    const angle = swing.swinging ? swingToolAngle(swing) : restAngle;
    const screen = camera.worldToScreen(player.x, player.y);
    const len = 14 * camera.scale;
    const width = Math.max(2, 2.2 * camera.scale);

    const ctx = this.ctx;
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(angle);

    // Handle
    ctx.strokeStyle = '#6b3e1f';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.radius * camera.scale * 0.35, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    // Blade / head
    ctx.fillStyle = '#c5c8ce';
    ctx.beginPath();
    ctx.moveTo(len - 1.5 * camera.scale, -3.2 * camera.scale);
    ctx.lineTo(len + 5 * camera.scale, 0);
    ctx.lineTo(len - 1.5 * camera.scale, 3.2 * camera.scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a5e66';
    ctx.lineWidth = Math.max(1, 0.8 * camera.scale);
    ctx.stroke();

    ctx.restore();
  }

  private drawDevHitboxes(
    entities: WorldEntity[],
    camera: Camera,
    swing: SwingState,
    animTime: number,
    dev: DevPlacementState,
  ): void {
    const colors = ['rgba(120,200,255,0.85)', 'rgba(255,180,90,0.85)'];
    for (const e of entities) {
      if (dev.tool === 'hitbox' && e.type !== dev.selectedType) continue;
      const shake = shakeOffset(swing, e.id, animTime);
      for (const circle of entityHitCircles(e)) {
        const s = camera.worldToScreen(circle.x + shake.x, circle.y + shake.y);
        this.ctx.strokeStyle = colors[circle.index];
        this.ctx.lineWidth = Math.max(1.5, 1.8 * camera.scale);
        this.ctx.beginPath();
        this.ctx.arc(s.x, s.y, circle.radius * camera.scale, 0, Math.PI * 2);
        this.ctx.stroke();
        // Center tick
        this.ctx.fillStyle = colors[circle.index];
        this.ctx.beginPath();
        this.ctx.arc(s.x, s.y, Math.max(2, 2 * camera.scale), 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }

  private drawDevCursor(
    wx: number,
    wy: number,
    dev: DevPlacementState,
    camera: Camera,
  ): void {
    const def = getObjectType(dev.selectedType);
    const s = camera.worldToScreen(wx, wy);
    this.ctx.globalAlpha = 0.45;

    if (def.layers?.length) {
      const sizeRef =
        this.assets.get(def.layers[0]!) ?? this.assets.get(def.asset);
      if (sizeRef) {
        const { w, h } = this.spriteSize(sizeRef, def.size, camera.scale);
        for (const path of def.layers) {
          const img = this.assets.get(path);
          if (!img) continue;
          this.ctx.drawImage(img, s.x - w / 2, s.y - h / 2, w, h);
        }
      }
    } else {
      const img = this.assets.get(def.asset);
      if (img) {
        const { w, h } = this.spriteSize(img, def.size, camera.scale);
        this.ctx.drawImage(img, s.x - w / 2, s.y - h / 2, w, h);
      } else {
        this.ctx.fillStyle = '#fff';
        this.ctx.beginPath();
        this.ctx.arc(s.x, s.y, def.radius * camera.scale, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }

    this.ctx.globalAlpha = 1;
    this.ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    this.ctx.lineWidth = Math.max(1, camera.scale);
    this.ctx.beginPath();
    this.ctx.arc(s.x, s.y, def.radius * camera.scale, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  private updateHud(
    mode: GameMode,
    inventory: InventoryState,
    swing: SwingState,
    dev: DevPlacementState,
  ): void {
    const modeEl = document.getElementById('hud-mode');
    const invEl = document.getElementById('hud-inventory');
    const mineEl = document.getElementById('hud-mine');
    const devEl = document.getElementById('hud-dev');
    const playHint = document.getElementById('hud-play-hint');
    const placeEl = document.getElementById('hud-place');

    if (modeEl) {
      const tool =
        mode === 'dev'
          ? dev.tool === 'hitbox'
            ? 'Dev · Hitboxes'
            : 'Dev · Place'
          : 'Play';
      modeEl.textContent = `Mode: ${tool}`;
    }
    if (invEl) {
      invEl.textContent = `Wood: ${inventory.wood} · Stone: ${inventory.stone} · Ore: ${inventory.ore}`;
    }
    if (mineEl) {
      if (mode === 'play' && swing.swinging) {
        mineEl.textContent = 'Chopping…';
      } else if (mode === 'dev' && dev.statusMessage) {
        mineEl.textContent = dev.statusMessage;
      } else {
        mineEl.textContent = '';
      }
    }
    if (devEl) devEl.classList.toggle('hidden', mode !== 'dev');
    if (playHint) playHint.classList.toggle('hidden', mode !== 'play');
    if (placeEl) {
      const label = getObjectType(dev.selectedType).label;
      placeEl.textContent =
        dev.tool === 'hitbox'
          ? `Editing hitboxes: ${label} (1/2/3)`
          : `Place: ${label} (1/2/3)`;
    }
  }
}
