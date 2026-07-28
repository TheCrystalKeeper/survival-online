import { CONFIG } from '../config';
import {
  pointHitsEntity,
  randomRockTransform,
  randomTreeTransform,
} from '../data/entityVisual';
import type { MapGroundDetail } from '../data/groundDetails';
import type { MapEntityData, MapFile } from '../data/MapStore';
import type { ObjectTypeId } from '../data/objectTypes';
import { getObjectType } from '../data/objectTypes';
import { distToVine, type MapVine, vineBounds } from '../data/vines';

export interface WorldEntity extends MapEntityData {}

function chunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export class World {
  width: number;
  height: number;
  readonly chunkSize: number;
  private nextId: number;
  private nextVineId: number;
  private nextGroundDetailId: number;
  private entities = new Map<number, WorldEntity>();
  private chunks = new Map<string, Set<number>>();
  private vines = new Map<number, MapVine>();
  private groundDetails = new Map<number, MapGroundDetail>();

  constructor(map: MapFile) {
    this.width = map.width;
    this.height = map.height;
    this.chunkSize = CONFIG.chunkSize;
    this.nextId = 1;
    this.nextVineId = 1;
    this.nextGroundDetailId = 1;
    this.loadFromMap(map);
  }

  loadFromMap(map: MapFile): void {
    this.width = map.width;
    this.height = map.height;
    this.entities.clear();
    this.chunks.clear();
    this.vines.clear();
    this.groundDetails.clear();
    this.nextId = 1;
    this.nextVineId = 1;
    this.nextGroundDetailId = 1;

    for (const e of map.entities) {
      this.entities.set(e.id, { ...e });
      this.addToChunk(e.id, e.x, e.y);
      if (e.id >= this.nextId) this.nextId = e.id + 1;
    }

    for (const v of map.vines ?? []) {
      this.vines.set(v.id, {
        ...v,
        p0: { ...v.p0 },
        p1: { ...v.p1 },
        p2: { ...v.p2 },
        p3: { ...v.p3 },
      });
      if (v.id >= this.nextVineId) this.nextVineId = v.id + 1;
    }

    for (const d of map.groundDetails ?? []) {
      this.groundDetails.set(d.id, { ...d });
      if (d.id >= this.nextGroundDetailId) {
        this.nextGroundDetailId = d.id + 1;
      }
    }
  }

  toMapFile(): MapFile {
    return {
      version: 1,
      width: this.width,
      height: this.height,
      entities: [...this.entities.values()].map((e) => ({ ...e })),
      vines: [...this.vines.values()].map((v) => ({
        ...v,
        p0: { ...v.p0 },
        p1: { ...v.p1 },
        p2: { ...v.p2 },
        p3: { ...v.p3 },
      })),
      groundDetails: [...this.groundDetails.values()].map((d) => ({ ...d })),
    };
  }

  get(id: number): WorldEntity | undefined {
    return this.entities.get(id);
  }

  all(): IterableIterator<WorldEntity> {
    return this.entities.values();
  }

  allVines(): IterableIterator<MapVine> {
    return this.vines.values();
  }

  allGroundDetails(): IterableIterator<MapGroundDetail> {
    return this.groundDetails.values();
  }

  addVine(
    p0: { x: number; y: number },
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    p3: { x: number; y: number },
    color: string,
    width: number,
  ): MapVine {
    const vine: MapVine = {
      id: this.nextVineId++,
      p0: { ...p0 },
      p1: { ...p1 },
      p2: { ...p2 },
      p3: { ...p3 },
      color,
      width,
    };
    this.vines.set(vine.id, vine);
    return vine;
  }

  removeVine(id: number): boolean {
    return this.vines.delete(id);
  }

  findNearestVine(x: number, y: number, maxDist: number): MapVine | null {
    let best: MapVine | null = null;
    let bestDist = maxDist;
    for (const v of this.vines.values()) {
      const d = distToVine(v, x, y);
      if (d < bestDist) {
        best = v;
        bestDist = d;
      }
    }
    return best;
  }

  vinesInView(minX: number, minY: number, maxX: number, maxY: number): MapVine[] {
    const out: MapVine[] = [];
    for (const v of this.vines.values()) {
      const b = vineBounds(v, 8);
      if (b.maxX < minX || b.minX > maxX || b.maxY < minY || b.minY > maxY) {
        continue;
      }
      out.push(v);
    }
    return out;
  }

  addGroundDetail(
    x: number,
    y: number,
    variant: number,
    size: number = CONFIG.groundDetailPlaceSize,
    rotation: number = (Math.random() - 0.5) * 0.5,
  ): MapGroundDetail {
    const clamped = this.clampPoint(x, y);
    const detail: MapGroundDetail = {
      id: this.nextGroundDetailId++,
      x: clamped.x,
      y: clamped.y,
      size,
      rotation,
      variant,
    };
    this.groundDetails.set(detail.id, detail);
    return detail;
  }

  removeGroundDetail(id: number): boolean {
    return this.groundDetails.delete(id);
  }

  findNearestGroundDetail(
    x: number,
    y: number,
    maxDist: number,
  ): MapGroundDetail | null {
    let best: MapGroundDetail | null = null;
    let bestDist = maxDist;
    for (const d of this.groundDetails.values()) {
      const dist = Math.hypot(d.x - x, d.y - y);
      if (dist < bestDist) {
        best = d;
        bestDist = dist;
      }
    }
    return best;
  }

  groundDetailsInView(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): MapGroundDetail[] {
    const out: MapGroundDetail[] = [];
    for (const d of this.groundDetails.values()) {
      const pad = d.size * 0.5;
      if (
        d.x + pad < minX ||
        d.x - pad > maxX ||
        d.y + pad < minY ||
        d.y - pad > maxY
      ) {
        continue;
      }
      out.push(d);
    }
    return out;
  }

  add(type: ObjectTypeId, x: number, y: number): WorldEntity {
    const def = getObjectType(type);
    const clamped = this.clampPoint(x, y);
    const entity: WorldEntity = {
      id: this.nextId++,
      type,
      x: clamped.x,
      y: clamped.y,
      hp: def.maxHp,
    };
    if (type === 'tree') {
      const t = randomTreeTransform();
      entity.scale = t.scale;
      entity.rotation = t.rotation;
    } else if (type === 'rock' || type === 'gold') {
      const t = randomRockTransform();
      entity.scale = t.scale;
      entity.rotation = t.rotation;
      const n = def.variants?.length ?? 1;
      entity.variant = Math.floor(Math.random() * n);
    } else if (type === 'mineral') {
      entity.scale = 0.8 + Math.random() * 0.5;
      entity.rotation = Math.random() * Math.PI * 2;
    } else if (type === 'bush') {
      entity.scale = 0.85 + Math.random() * 0.35;
      entity.rotation = (Math.random() - 0.5) * 0.35;
      entity.variant = 0;
    }
    this.entities.set(entity.id, entity);
    this.addToChunk(entity.id, entity.x, entity.y);
    return entity;
  }

  remove(id: number): boolean {
    const entity = this.entities.get(id);
    if (!entity) return false;
    this.removeFromChunk(id, entity.x, entity.y);
    this.entities.delete(id);
    return true;
  }

  queryRect(minX: number, minY: number, maxX: number, maxY: number): WorldEntity[] {
    const result: WorldEntity[] = [];
    const seen = new Set<number>();
    const c0x = Math.floor(minX / this.chunkSize);
    const c0y = Math.floor(minY / this.chunkSize);
    const c1x = Math.floor(maxX / this.chunkSize);
    const c1y = Math.floor(maxY / this.chunkSize);

    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const set = this.chunks.get(chunkKey(cx, cy));
        if (!set) continue;
        for (const id of set) {
          if (seen.has(id)) continue;
          seen.add(id);
          const e = this.entities.get(id);
          if (e) result.push(e);
        }
      }
    }
    return result;
  }

  queryRadius(x: number, y: number, radius: number): WorldEntity[] {
    return this.queryRect(x - radius, y - radius, x + radius, y + radius);
  }

  findAtPoint(x: number, y: number, pickRadius = 12): WorldEntity | null {
    const candidates = this.queryRadius(x, y, 96);
    let best: WorldEntity | null = null;
    let bestDist = Infinity;
    for (const e of candidates) {
      if (!pointHitsEntity(e, x, y, pickRadius)) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist < bestDist) {
        best = e;
        bestDist = dist;
      }
    }
    return best;
  }

  clampPoint(x: number, y: number): { x: number; y: number } {
    return {
      x: Math.max(0, Math.min(this.width, x)),
      y: Math.max(0, Math.min(this.height, y)),
    };
  }

  private worldToChunk(x: number, y: number): { cx: number; cy: number } {
    return {
      cx: Math.floor(x / this.chunkSize),
      cy: Math.floor(y / this.chunkSize),
    };
  }

  private addToChunk(id: number, x: number, y: number): void {
    const { cx, cy } = this.worldToChunk(x, y);
    const key = chunkKey(cx, cy);
    let set = this.chunks.get(key);
    if (!set) {
      set = new Set();
      this.chunks.set(key, set);
    }
    set.add(id);
  }

  private removeFromChunk(id: number, x: number, y: number): void {
    const { cx, cy } = this.worldToChunk(x, y);
    const set = this.chunks.get(chunkKey(cx, cy));
    if (!set) return;
    set.delete(id);
    if (set.size === 0) this.chunks.delete(chunkKey(cx, cy));
  }
}
