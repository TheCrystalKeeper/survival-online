import { CONFIG, visibleWorldWidth } from '../config';
import { loadHitboxPresets } from '../data/hitboxes';
import {
  downloadMap,
  isLocalhost,
  resolveInitialMap,
  saveMapToFile,
  saveMapToStorage,
  type MapFile,
} from '../data/MapStore';
import { OBJECT_TYPES, objectTypeAssetPaths } from '../data/objectTypes';
import { AssetLoader } from '../render/AssetLoader';
import { GROUND_DETAIL_ASSETS } from '../render/GroundDetail';
import { Renderer } from '../render/Renderer';
import {
  mountHitboxEditor,
  type HitboxEditorApi,
} from '../ui/HitboxEditor';
import { mountVineEditor, type VineEditorApi } from '../ui/VineEditor';
import { Camera } from './Camera';
import { Input } from './Input';
import {
  createDevPlacementState,
  updateDevPlacementMode,
} from './modes/DevPlacementMode';
import { updatePlayMode } from './modes/PlayMode';
import { updateBerryGrowth } from './BerryGrowth';
import {
  createInventory,
  createPlayer,
  createSwingState,
  type GameMode,
} from './Player';
import { World } from './World';

export class Game {
  private canvas: HTMLCanvasElement;
  private input: Input;
  private camera: Camera;
  private world: World;
  private player = createPlayer(0, 0, CONFIG.playerRadius);
  private inventory = createInventory();
  private swing = createSwingState();
  private mode: GameMode = 'play';
  private dev = createDevPlacementState();
  private assets = new AssetLoader();
  private renderer: Renderer;
  private hitboxEditor: HitboxEditorApi | null = null;
  private vineEditor: VineEditorApi | null = null;
  private running = false;
  private lastTime = 0;
  private accumulator = 0;
  private raf = 0;
  private animTime = 0;
  private mapSaveInFlight = false;

  constructor(canvas: HTMLCanvasElement, map: MapFile) {
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.camera = new Camera();
    loadHitboxPresets();
    this.world = new World(map);
    this.player.x = this.world.width / 2;
    this.player.y = this.world.height / 2;
    this.renderer = new Renderer(canvas, this.assets);
    this.resize();
    this.camera.snapTo(this.player.x, this.player.y);
  }

  static async create(canvas: HTMLCanvasElement): Promise<Game> {
    const map = await resolveInitialMap();
    return new Game(canvas, map);
  }

  async init(): Promise<void> {
    const objectAssets = Object.values(OBJECT_TYPES).flatMap((t) =>
      objectTypeAssetPaths(t).map((path) => ({
        path,
        options: { keyBlack: t.keyBlack },
      })),
    );
    await this.assets.loadAll([
      '/assets/player.png',
      ...GROUND_DETAIL_ASSETS.map((path) => ({
        path,
        options: { keyBlack: true },
      })),
      ...objectAssets,
    ]);

    // Warm shadow silhouettes so the first frames skip baking work
    for (const t of Object.values(OBJECT_TYPES)) {
      for (const path of objectTypeAssetPaths(t)) {
        this.assets.getShadow(path);
      }
    }

    const app = document.getElementById('app');
    if (app) {
      this.hitboxEditor = mountHitboxEditor(app, () => {
        // presets mutate live; redraw picks them up next frame
      });
      this.vineEditor = mountVineEditor(app);
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    window.addEventListener('resize', this.resize);
    window.addEventListener('beforeunload', this.persistMap);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('beforeunload', this.persistMap);
    this.persistMap();
    this.input.dispose();
  }

  private persistMap = (): void => {
    saveMapToStorage(this.world.toMapFile());
  };

  /**
   * Save to localStorage, and on localhost also write public/map.json.
   */
  private saveMap = async (alsoDownload = false): Promise<void> => {
    if (this.mapSaveInFlight) return;
    this.mapSaveInFlight = true;
    const map = this.world.toMapFile();
    saveMapToStorage(map);
    const vines = map.vines?.length ?? 0;
    try {
      if (isLocalhost()) {
        const ok = await saveMapToFile(map);
        this.dev.statusMessage = ok
          ? `Map saved to public/${CONFIG.mapFilePath} (${map.entities.length} objects, ${vines} vines)`
          : `Map saved to browser only — file write failed (${map.entities.length} objects)`;
      } else {
        this.dev.statusMessage = `Map saved (${map.entities.length} objects, ${vines} vines)`;
      }
      if (alsoDownload) downloadMap(map);
    } finally {
      this.mapSaveInFlight = false;
    }
  };

  private resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const ctx = this.canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.resize(w, h, visibleWorldWidth());
  };

  private frame = (now: number): void => {
    if (!this.running) return;
    let frameDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (frameDt > CONFIG.maxFrameDt) frameDt = CONFIG.maxFrameDt;
    this.animTime += frameDt;

    this.accumulator += frameDt;
    this.input.beginFrame();
    this.handleModeToggle();
    this.handleMapSaveHotkeys();

    while (this.accumulator >= CONFIG.fixedDt) {
      this.fixedUpdate(CONFIG.fixedDt);
      this.accumulator -= CONFIG.fixedDt;
    }

    this.camera.follow(this.player.x, this.player.y, frameDt);
    const aim = this.camera.screenToWorld(
      this.input.state.mouseX,
      this.input.state.mouseY,
    );
    this.renderer.draw(
      this.world,
      this.camera,
      this.player,
      this.swing,
      this.mode,
      this.inventory,
      this.dev,
      aim.x,
      aim.y,
      this.animTime,
    );

    this.raf = requestAnimationFrame(this.frame);
  };

  private handleModeToggle(): void {
    if (this.input.state.justPressed.has('KeyP')) {
      this.mode = this.mode === 'play' ? 'dev' : 'play';
      this.swing.swinging = false;
      this.swing.t = 0;
      if (this.mode === 'play') {
        this.dev.tool = 'place';
        this.dev.vineDraft = [];
        this.hitboxEditor?.setVisible(false);
        this.vineEditor?.setVisible(false);
        this.dev.statusMessage = 'Play mode';
      } else {
        this.dev.statusMessage = 'Dev mode — V vines · G ground detail · H hitboxes · Q save';
        this.hitboxEditor?.setVisible(this.dev.tool === 'hitbox');
        this.vineEditor?.setVisible(this.dev.tool === 'vine');
      }
    }
  }

  private handleMapSaveHotkeys(): void {
    const pressedQ = this.input.state.justPressed.has('KeyQ');
    const ctrlS =
      this.input.state.ctrl && this.input.state.justPressed.has('KeyS');
    const legacySave =
      this.mode === 'dev' &&
      (this.input.state.justPressed.has('KeyO') ||
        this.input.state.justPressed.has('F5') ||
        ctrlS);

    // In Dev mode, Q on localhost writes public/map.json.
    if (this.mode === 'dev' && pressedQ && isLocalhost()) {
      void this.saveMap(false);
      return;
    }

    if (legacySave) {
      void this.saveMap(true);
    }
  }

  private fixedUpdate(dt: number): void {
    updateBerryGrowth(this.world, dt);
    if (this.mode === 'play') {
      updatePlayMode(
        dt,
        this.input,
        this.player,
        this.world,
        this.camera,
        this.inventory,
        this.swing,
      );
    } else {
      updateDevPlacementMode(
        dt,
        this.input,
        this.player,
        this.world,
        this.camera,
        this.dev,
        this.hitboxEditor,
        this.vineEditor,
      );
    }
  }
}
