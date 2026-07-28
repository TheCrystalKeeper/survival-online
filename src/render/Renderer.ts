import { CONFIG } from '../config';
import {
  entityDrawSize,
  entityHitCircles,
  entityRadius,
  entityRotation,
} from '../data/entityVisual';
import { getObjectType, entitySpritePath } from '../data/objectTypes';
import type { MapVine, Vec2 } from '../data/vines';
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
import {
  GROUND_DETAIL_ASSETS,
  gatherGroundDetails,
  groundDetailCellSize,
  type GroundDetailInstance,
} from './GroundDetail';

const GROUND = '#474d2f';
const OUTSIDE = '#2c301c';

interface HudRefs {
  mode: HTMLElement | null;
  inv: HTMLElement | null;
  mine: HTMLElement | null;
  dev: HTMLElement | null;
  playHint: HTMLElement | null;
  place: HTMLElement | null;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private assets: AssetLoader;
  private shadowCanvas: HTMLCanvasElement;
  private shadowCtx: CanvasRenderingContext2D;
  private occlusionCanvas: HTMLCanvasElement;
  private occlusionCtx: CanvasRenderingContext2D;
  private hatchTile: HTMLCanvasElement | null = null;
  private hatchTileCell = 0;

  private hud: HudRefs | null = null;
  private lastHud = {
    mode: '',
    inv: '',
    mine: '',
    place: '',
    devHidden: true,
    playHidden: false,
  };

  private groundScratch: GroundDetailInstance[] = [];
  private groundCacheKey = '';
  private groundCached: GroundDetailInstance[] = [];

  private treesScratch: WorldEntity[] = [];
  private othersScratch: WorldEntity[] = [];

  private detailImgs: (GameImage | undefined)[] = [];
  private detailsReady = false;

  constructor(canvas: HTMLCanvasElement, assets: AssetLoader) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.assets = assets;
    this.shadowCanvas = document.createElement('canvas');
    const sctx = this.shadowCanvas.getContext('2d', { alpha: true });
    if (!sctx) throw new Error('Shadow canvas 2D unavailable');
    this.shadowCtx = sctx;
    this.occlusionCanvas = document.createElement('canvas');
    const octx = this.occlusionCanvas.getContext('2d', { alpha: true });
    if (!octx) throw new Error('Occlusion canvas 2D unavailable');
    this.occlusionCtx = octx;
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
    ctx.fillStyle = OUTSIDE;
    ctx.fillRect(0, 0, screenWidth, screenHeight);

    this.drawGround(world, camera);
    this.drawGroundDetails(world, camera);

    const entities = this.visibleEntities(world, camera);
    const vines = this.visibleVines(world, camera);

    this.drawShadowPass(entities, vines, player, camera, swing, animTime);

    this.drawPlayer(player, camera);
    if (mode === 'play') {
      this.drawTool(player, swing, camera, aimWorldX, aimWorldY);
    }
    this.drawEntities(entities, vines, camera, swing, animTime);
    this.drawPlayerOcclusionHatch(entities, player, camera, swing, animTime);

    if (mode === 'dev') {
      this.drawDevHitboxes(entities, camera, swing, animTime, dev);
      if (dev.tool === 'vine') {
        this.drawVineDraft(dev, camera, aimWorldX, aimWorldY);
      } else if (dev.tool === 'detail') {
        this.drawDetailCursor(aimWorldX, aimWorldY, dev, camera);
      } else {
        this.drawDevCursor(aimWorldX, aimWorldY, dev, camera);
      }
    }

    this.updateHud(mode, inventory, swing, dev);
  }

  private drawGround(world: World, camera: Camera): void {
    const ctx = this.ctx;
    const origin = camera.worldToScreen(0, 0);
    ctx.fillStyle = GROUND;
    ctx.fillRect(
      origin.x,
      origin.y,
      world.width * camera.scale,
      world.height * camera.scale,
    );
  }

  private ensureDetailImgs(): void {
    if (this.detailsReady) return;
    let ok = true;
    this.detailImgs = GROUND_DETAIL_ASSETS.map((path) => {
      const img = this.assets.get(path);
      if (!img) ok = false;
      return img;
    });
    this.detailsReady = ok;
  }

  private drawGroundDetails(world: World, camera: Camera): void {
    this.ensureDetailImgs();
    const margin = camera.worldWidth * CONFIG.groundDetailMaxScreenFrac;
    const bounds = camera.viewBounds(margin);
    const minX = Math.max(0, bounds.minX);
    const minY = Math.max(0, bounds.minY);
    const maxX = Math.min(world.width, bounds.maxX);
    const maxY = Math.min(world.height, bounds.maxY);
    const cell = groundDetailCellSize(camera.worldWidth);
    const key = `${Math.floor(minX / cell)},${Math.floor(minY / cell)},${Math.floor(maxX / cell)},${Math.floor(maxY / cell)},${camera.worldWidth | 0}`;

    let details = this.groundCached;
    if (key !== this.groundCacheKey) {
      this.groundCacheKey = key;
      details = gatherGroundDetails(
        minX,
        minY,
        maxX,
        maxY,
        world.width,
        world.height,
        camera.worldWidth,
        this.groundScratch,
      );
      this.groundCached = details;
    }

    const ctx = this.ctx;
    const scale = camera.scale;
    ctx.save();
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < details.length; i++) {
      const d = details[i]!;
      const img = this.detailImgs[d.variant];
      if (!img) continue;
      const screen = camera.worldToScreen(d.x, d.y);
      const { w, h } = this.spriteSize(img, d.size, scale);
      ctx.save();
      ctx.translate(screen.x, screen.y);
      ctx.rotate(d.rotation);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    const placed = world.groundDetailsInView(minX, minY, maxX, maxY);
    for (let i = 0; i < placed.length; i++) {
      const d = placed[i]!;
      const img = this.detailImgs[d.variant];
      if (!img) continue;
      const screen = camera.worldToScreen(d.x, d.y);
      const { w, h } = this.spriteSize(img, d.size, scale);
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
    vines: MapVine[],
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
    this.stampCircleShadow(
      sctx,
      playerScreen.x,
      playerScreen.y,
      player.radius * camera.scale,
      camera,
    );

    for (let i = 0; i < entities.length; i++) {
      this.stampEntityShadow(sctx, entities[i]!, camera, swing, animTime);
    }
    this.stampVineShadows(sctx, vines, camera);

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
    path: string,
    img: GameImage,
    centerX: number,
    centerY: number,
    w: number,
    h: number,
    rotation: number,
    camera: Camera,
  ): void {
    const { x: ox, y: oy } = this.shadowOffset(camera);
    const sil = this.assets.getShadow(path) ?? img;
    sctx.save();
    sctx.translate(centerX + ox, centerY + oy);
    sctx.rotate(rotation);
    sctx.drawImage(sil, -w / 2, -h / 2, w, h);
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

    // Composite / primary asset for tree shadows (avoid scanning layers)
    const path =
      def.layers?.length && def.asset
        ? def.asset
        : entitySpritePath(e.type, e.variant);
    const img = this.assets.get(path);
    if (img) {
      const { w, h } = this.spriteSize(img, entityDrawSize(e), camera.scale);
      this.stampImageShadow(
        sctx,
        path,
        img,
        screen.x,
        screen.y,
        w,
        h,
        rotation,
        camera,
      );
      return;
    }

    this.stampCircleShadow(
      sctx,
      screen.x,
      screen.y,
      entityRadius(e) * camera.scale,
      camera,
    );
  }

  private visibleEntities(world: World, camera: Camera): WorldEntity[] {
    const bounds = camera.viewBounds(120);
    const entities = world.queryRect(
      bounds.minX,
      bounds.minY,
      bounds.maxX,
      bounds.maxY,
    );
    // Only rocks/minerals need Y-sort; trees paint in global layers
    entities.sort((a, b) => {
      const aTree = a.type === 'tree' ? 1 : 0;
      const bTree = b.type === 'tree' ? 1 : 0;
      if (aTree !== bTree) return aTree - bTree;
      return a.y - b.y;
    });
    return entities;
  }

  private visibleVines(world: World, camera: Camera): MapVine[] {
    const bounds = camera.viewBounds(24);
    return world.vinesInView(
      bounds.minX,
      bounds.minY,
      bounds.maxX,
      bounds.maxY,
    );
  }

  private drawEntities(
    entities: WorldEntity[],
    vines: MapVine[],
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const trees = this.treesScratch;
    const others = this.othersScratch;
    trees.length = 0;
    others.length = 0;

    const treeDef = getObjectType('tree');
    const hasLayers = !!treeDef.layers?.length;

    for (let i = 0; i < entities.length; i++) {
      const e = entities[i]!;
      if (e.type === 'tree' && hasLayers) trees.push(e);
      else others.push(e);
    }

    for (let i = 0; i < others.length; i++) {
      this.drawSingleSprite(others[i]!, camera, swing, animTime);
    }

    const layers = treeDef.layers;
    const layerCount = layers?.length ?? 0;
    const sizeRefImg =
      (layers?.[0] ? this.assets.get(layers[0]) : undefined) ??
      this.assets.get(treeDef.asset);

    for (let layer = 0; layer < layerCount; layer++) {
      const layerPath = layers![layer]!;
      const img = this.assets.get(layerPath);
      if (!img) continue;
      for (let i = 0; i < trees.length; i++) {
        this.drawTreeLayerFast(
          trees[i]!,
          layer,
          img,
          sizeRefImg ?? img,
          camera,
          swing,
          animTime,
        );
      }
      if (layer === 0) this.drawVines(vines, camera);
    }
    if (layerCount === 0) this.drawVines(vines, camera);
  }

  private drawSingleSprite(
    e: WorldEntity,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const screen = this.entityScreenPos(e, camera, swing, animTime);
    const path = entitySpritePath(e.type, e.variant);
    const img = this.assets.get(path);
    const rotation = entityRotation(e);
    if (img) {
      const { w, h } = this.spriteSize(img, entityDrawSize(e), camera.scale);
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(screen.x, screen.y);
      ctx.rotate(rotation);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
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

  private drawTreeLayerFast(
    e: WorldEntity,
    layerIndex: number,
    img: GameImage,
    sizeRef: GameImage,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const { w, h } = this.spriteSize(sizeRef, entityDrawSize(e), camera.scale);
    const shake = shakeOffset(swing, e.id, animTime, layerIndex);
    const screen = camera.worldToScreen(e.x + shake.x, e.y + shake.y);
    const rotation = entityRotation(e);

    const ctx = this.ctx;
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(rotation);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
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

  /**
   * Faint dots for the player, only where tree canopy covers them.
   */
  private drawPlayerOcclusionHatch(
    entities: WorldEntity[],
    player: PlayerState,
    camera: Camera,
    swing: SwingState,
    animTime: number,
  ): void {
    const screen = camera.worldToScreen(player.x, player.y);
    const r = player.radius * camera.scale;
    if (r < 1) return;

    const treeDef = getObjectType('tree');
    const sizeRefPath = treeDef.layers?.[0] ?? treeDef.asset;
    const sizeRef = this.assets.get(sizeRefPath) ?? this.assets.get(treeDef.asset);
    if (!sizeRef) return;

    const overlapping: WorldEntity[] = [];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i]!;
      if (e.type !== 'tree') continue;
      const es = this.entityScreenPos(e, camera, swing, animTime);
      const { w, h } = this.spriteSize(sizeRef, entityDrawSize(e), camera.scale);
      if (
        screen.x + r < es.x - w * 0.5 ||
        screen.x - r > es.x + w * 0.5 ||
        screen.y + r < es.y - h * 0.5 ||
        screen.y - r > es.y + h * 0.5
      ) {
        continue;
      }
      overlapping.push(e);
    }
    if (overlapping.length === 0) return;

    const size = Math.max(8, Math.ceil(r * 2 + 4));
    if (
      this.occlusionCanvas.width !== size ||
      this.occlusionCanvas.height !== size
    ) {
      this.occlusionCanvas.width = size;
      this.occlusionCanvas.height = size;
    }

    const octx = this.occlusionCtx;
    const cx = size * 0.5;
    const cy = size * 0.5;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.globalCompositeOperation = 'source-over';
    octx.globalAlpha = 1;
    octx.clearRect(0, 0, size, size);
    octx.imageSmoothingEnabled = true;

    // Build canopy coverage mask (union of overlapping tree layers).
    const layers = treeDef.layers;
    for (let i = 0; i < overlapping.length; i++) {
      const e = overlapping[i]!;
      const { w, h } = this.spriteSize(sizeRef, entityDrawSize(e), camera.scale);
      const rot = entityRotation(e);
      if (layers?.length) {
        for (let layer = 0; layer < layers.length; layer++) {
          const layerImg = this.assets.get(layers[layer]!);
          if (!layerImg) continue;
          const shake = shakeOffset(swing, e.id, animTime, layer);
          const es = camera.worldToScreen(e.x + shake.x, e.y + shake.y);
          octx.save();
          octx.translate(cx + (es.x - screen.x), cy + (es.y - screen.y));
          octx.rotate(rot);
          octx.drawImage(layerImg, -w * 0.5, -h * 0.5, w, h);
          octx.restore();
        }
      } else {
        const img = this.assets.get(treeDef.asset);
        if (!img) continue;
        const es = this.entityScreenPos(e, camera, swing, animTime);
        octx.save();
        octx.translate(cx + (es.x - screen.x), cy + (es.y - screen.y));
        octx.rotate(rot);
        octx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
        octx.restore();
      }
    }

    // One source-in fill: large dots (~5×5 across the player).
    const cell = Math.max(2, (r * 2) / CONFIG.playerOcclusionDotGrid);
    const pattern = octx.createPattern(this.ensureDotTile(cell), 'repeat');
    if (!pattern) return;
    // Center the grid on the player.
    pattern.setTransform(
      new DOMMatrix().translate(cx - cell * 0.5, cy - cell * 0.5),
    );
    octx.globalCompositeOperation = 'source-in';
    octx.beginPath();
    octx.arc(cx, cy, r, 0, Math.PI * 2);
    octx.fillStyle = pattern;
    octx.fill();
    octx.globalCompositeOperation = 'source-over';

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = CONFIG.playerOcclusionAlpha;
    ctx.drawImage(this.occlusionCanvas, screen.x - cx, screen.y - cy);
    ctx.restore();
  }

  /**
   * Repeating tile with one large centered dot per cell.
   */
  private ensureDotTile(cell: number): HTMLCanvasElement {
    const cellPx = Math.max(2, Math.round(cell));
    if (this.hatchTile && this.hatchTileCell === cellPx) return this.hatchTile;

    const tile = document.createElement('canvas');
    tile.width = cellPx;
    tile.height = cellPx;
    const t = tile.getContext('2d');
    if (t) {
      t.clearRect(0, 0, cellPx, cellPx);
      t.fillStyle = '#c5eaf8';
      const dotR = cellPx * 0.28;
      t.beginPath();
      t.arc(cellPx * 0.5, cellPx * 0.5, dotR, 0, Math.PI * 2);
      t.fill();
    }
    this.hatchTile = tile;
    this.hatchTileCell = cellPx;
    return tile;
  }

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

    ctx.strokeStyle = '#6b3e1f';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.radius * camera.scale * 0.35, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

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

  private drawVines(vines: MapVine[], camera: Camera): void {
    const ctx = this.ctx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < vines.length; i++) {
      this.strokeVine(ctx, vines[i]!, camera, 1, false);
    }
  }

  private stampVineShadows(
    sctx: CanvasRenderingContext2D,
    vines: MapVine[],
    camera: Camera,
  ): void {
    sctx.lineCap = 'round';
    sctx.lineJoin = 'round';
    sctx.strokeStyle = '#000';
    for (let i = 0; i < vines.length; i++) {
      this.strokeVine(sctx, vines[i]!, camera, 1, true);
    }
  }

  private strokeVine(
    ctx: CanvasRenderingContext2D,
    vine: MapVine,
    camera: Camera,
    alpha: number,
    asShadow: boolean,
  ): void {
    const s0 = camera.worldToScreen(vine.p0.x, vine.p0.y);
    const s1 = camera.worldToScreen(vine.p1.x, vine.p1.y);
    const s2 = camera.worldToScreen(vine.p2.x, vine.p2.y);
    const s3 = camera.worldToScreen(vine.p3.x, vine.p3.y);
    const width = Math.max(1, vine.width * camera.scale);
    let ox = 0;
    let oy = 0;
    if (asShadow) {
      const off = this.shadowOffset(camera);
      ox = off.x;
      oy = off.y;
    }

    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    if (!asShadow) ctx.strokeStyle = vine.color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(s0.x + ox, s0.y + oy);
    ctx.bezierCurveTo(
      s1.x + ox,
      s1.y + oy,
      s2.x + ox,
      s2.y + oy,
      s3.x + ox,
      s3.y + oy,
    );
    ctx.stroke();
    ctx.globalAlpha = prevAlpha;
  }

  private drawVineDraft(
    dev: DevPlacementState,
    camera: Camera,
    aimX: number,
    aimY: number,
  ): void {
    const draft = dev.vineDraft;
    const snap = {
      x: Math.round(aimX / CONFIG.placeSnap) * CONFIG.placeSnap,
      y: Math.round(aimY / CONFIG.placeSnap) * CONFIG.placeSnap,
    };
    const pts: Vec2[] = [...draft, snap];
    const ctx = this.ctx;

    if (pts.length >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 120, 0.55)';
      ctx.lineWidth = Math.max(1, camera.scale);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      const first = camera.worldToScreen(pts[0]!.x, pts[0]!.y);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < pts.length; i++) {
        const p = camera.worldToScreen(pts[i]!.x, pts[i]!.y);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (draft.length >= 1) {
      const preview: MapVine = {
        id: -1,
        p0: draft[0]!,
        p1: draft[1] ?? snap,
        p2: draft[2] ?? snap,
        p3: draft[3] ?? snap,
        color: dev.vineColor,
        width: dev.vineWidth,
      };
      this.strokeVine(ctx, preview, camera, 0.35, true);
      this.strokeVine(ctx, preview, camera, 0.55, false);
    }

    for (let i = 0; i < pts.length; i++) {
      const s = camera.worldToScreen(pts[i]!.x, pts[i]!.y);
      ctx.fillStyle =
        i === pts.length - 1 && draft.length < 4
          ? 'rgba(255,224,120,0.95)'
          : 'rgba(242,245,232,0.9)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(3, 3.5 * camera.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawDevHitboxes(
    entities: WorldEntity[],
    camera: Camera,
    swing: SwingState,
    animTime: number,
    dev: DevPlacementState,
  ): void {
    const colors = ['rgba(120,200,255,0.85)', 'rgba(255,180,90,0.85)'];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i]!;
      if (dev.tool === 'hitbox' && e.type !== dev.selectedType) continue;
      const shake = shakeOffset(swing, e.id, animTime);
      for (const circle of entityHitCircles(e)) {
        const s = camera.worldToScreen(circle.x + shake.x, circle.y + shake.y);
        this.ctx.strokeStyle = colors[circle.index]!;
        this.ctx.lineWidth = Math.max(1.5, 1.8 * camera.scale);
        this.ctx.beginPath();
        this.ctx.arc(s.x, s.y, circle.radius * camera.scale, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.fillStyle = colors[circle.index]!;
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

  private drawDetailCursor(
    wx: number,
    wy: number,
    dev: DevPlacementState,
    camera: Camera,
  ): void {
    this.ensureDetailImgs();
    const snapped = {
      x: Math.round(wx / CONFIG.placeSnap) * CONFIG.placeSnap,
      y: Math.round(wy / CONFIG.placeSnap) * CONFIG.placeSnap,
    };
    const img = this.detailImgs[dev.detailVariant];
    const s = camera.worldToScreen(snapped.x, snapped.y);
    this.ctx.save();
    this.ctx.globalAlpha = 0.45;
    if (img) {
      const { w, h } = this.spriteSize(
        img,
        CONFIG.groundDetailPlaceSize,
        camera.scale,
      );
      this.ctx.translate(s.x, s.y);
      this.ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }
    this.ctx.restore();
  }

  private ensureHud(): HudRefs {
    if (this.hud) return this.hud;
    this.hud = {
      mode: document.getElementById('hud-mode'),
      inv: document.getElementById('hud-inventory'),
      mine: document.getElementById('hud-mine'),
      dev: document.getElementById('hud-dev'),
      playHint: document.getElementById('hud-play-hint'),
      place: document.getElementById('hud-place'),
    };
    return this.hud;
  }

  private updateHud(
    mode: GameMode,
    inventory: InventoryState,
    swing: SwingState,
    dev: DevPlacementState,
  ): void {
    const hud = this.ensureHud();
    const last = this.lastHud;

    const tool =
      mode === 'dev'
        ? dev.tool === 'hitbox'
          ? 'Dev · Hitboxes'
          : dev.tool === 'vine'
            ? 'Dev · Vines'
            : dev.tool === 'detail'
              ? 'Dev · Ground detail'
              : 'Dev · Place'
        : 'Play';
    const modeText = `Mode: ${tool}`;
    if (hud.mode && modeText !== last.mode) {
      hud.mode.textContent = modeText;
      last.mode = modeText;
    }

    const invText = `Wood: ${inventory.wood} · Stone: ${inventory.stone} · Ore: ${inventory.ore} · Gold: ${inventory.gold} · Berries: ${inventory.berry}`;
    if (hud.inv && invText !== last.inv) {
      hud.inv.textContent = invText;
      last.inv = invText;
    }

    let mineText = '';
    if (mode === 'play' && swing.swinging) mineText = 'Chopping…';
    else if (mode === 'dev' && dev.statusMessage) mineText = dev.statusMessage;
    if (hud.mine && mineText !== last.mine) {
      hud.mine.textContent = mineText;
      last.mine = mineText;
    }

    const devHidden = mode !== 'dev';
    if (hud.dev && devHidden !== last.devHidden) {
      hud.dev.classList.toggle('hidden', devHidden);
      last.devHidden = devHidden;
    }
    const playHidden = mode !== 'play';
    if (hud.playHint && playHidden !== last.playHidden) {
      hud.playHint.classList.toggle('hidden', playHidden);
      last.playHidden = playHidden;
    }

    if (hud.place) {
      const label = getObjectType(dev.selectedType).label;
      let placeText: string;
      if (dev.tool === 'hitbox') {
        placeText = `Editing hitboxes: ${label} (1–5)`;
      } else if (dev.tool === 'vine') {
        placeText = `Vines: click 4 pts · color panel · RMB delete (${dev.vineDraft.length}/4)`;
      } else if (dev.tool === 'detail') {
        placeText = `Ground detail: variant ${dev.detailVariant + 1}/4 · LMB place · RMB remove`;
      } else {
        placeText = `Place: ${label} (1–5)`;
      }
      if (placeText !== last.place) {
        hud.place.textContent = placeText;
        last.place = placeText;
      }
    }
  }
}
