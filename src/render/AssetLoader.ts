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
    if (data[i] <= threshold && data[i + 1] <= threshold && data[i + 2] <= threshold) {
      data[i + 3] = 0;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
