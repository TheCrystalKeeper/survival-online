export type GameImage = CanvasImageSource & {
  width: number;
  height: number;
};

export interface LoadOptions {
  /** Treat near-black pixels as transparent (common art export bg). */
  keyBlack?: boolean;
  blackThreshold?: number;
}

export class AssetLoader {
  private images = new Map<string, GameImage>();
  /** Pre-baked black silhouettes for drop-shadows (avoids CSS filters). */
  private shadows = new Map<string, HTMLCanvasElement>();

  async loadAll(
    entries: Array<string | { path: string; options?: LoadOptions }>,
  ): Promise<void> {
    await Promise.all(
      entries.map((entry) =>
        typeof entry === 'string'
          ? this.load(entry)
          : this.load(entry.path, entry.options),
      ),
    );
  }

  async load(path: string, options: LoadOptions = {}): Promise<GameImage> {
    const existing = this.images.get(path);
    if (existing) return existing;

    const img = new Image();
    img.src = path;
    await img.decode();

    const processed = options.keyBlack
      ? keyOutBlack(img, options.blackThreshold ?? 18)
      : img;

    this.images.set(path, processed);
    return processed;
  }

  get(path: string): GameImage | undefined {
    return this.images.get(path);
  }

  /**
   * Opaque black silhouette of an asset, built once.
   * Prefer this over `ctx.filter = 'brightness(0)'` when stamping shadows.
   */
  getShadow(path: string): HTMLCanvasElement | undefined {
    const cached = this.shadows.get(path);
    if (cached) return cached;
    const src = this.images.get(path);
    if (!src) return undefined;
    const sil = bakeSilhouette(src);
    this.shadows.set(path, sil);
    return sil;
  }
}

function keyOutBlack(img: HTMLImageElement, threshold: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i]! <= threshold && data[i + 1]! <= threshold && data[i + 2]! <= threshold) {
      data[i + 3] = 0;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function bakeSilhouette(src: GameImage): HTMLCanvasElement {
  const w = Math.max(1, Math.round(src.width));
  const h = Math.max(1, Math.round(src.height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(src, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  return canvas;
}
