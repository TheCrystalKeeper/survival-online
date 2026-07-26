import tree1Url from '../assets/tree1.png';
import treeLayer1 from '../assets/tree1-layer1.png';
import treeLayer2 from '../assets/tree1-layer2.png';
import treeLayer3 from '../assets/tree1-layer3.png';
import treeLayer4 from '../assets/tree1-layer4.png';
import roccUrl from '../assets/rocc.png';

export type ObjectTypeId = 'tree' | 'rock' | 'mineral';

export type ResourceId = 'wood' | 'stone' | 'ore';

export interface ObjectTypeDef {
  id: ObjectTypeId;
  label: string;
  /** Primary / fallback asset (also used for shadows + HUD ghost). */
  asset: string;
  /**
   * Optional paint layers, bottom → top.
   * All entities draw layer 0, then all draw layer 1, etc.
   */
  layers?: string[];
  /** Strip near-black export background on load */
  keyBlack?: boolean;
  solid: boolean;
  mineable: boolean;
  radius: number;
  /** Sprite draw width in world units (height follows aspect ratio) */
  size: number;
  maxHp: number;
  mineDuration: number;
  resource: ResourceId;
  resourceAmount: number;
}

export const OBJECT_TYPES: Record<ObjectTypeId, ObjectTypeDef> = {
  tree: {
    id: 'tree',
    label: 'Tree',
    asset: tree1Url,
    layers: [treeLayer1, treeLayer2, treeLayer3, treeLayer4],
    keyBlack: true,
    solid: true,
    mineable: true,
    radius: 26,
    size: 110,
    maxHp: 1,
    mineDuration: 1.4,
    resource: 'wood',
    resourceAmount: 3,
  },
  rock: {
    id: 'rock',
    label: 'Rock',
    asset: roccUrl,
    keyBlack: true,
    solid: true,
    mineable: true,
    radius: 14,
    size: 42,
    maxHp: 1,
    mineDuration: 1.8,
    resource: 'stone',
    resourceAmount: 2,
  },
  mineral: {
    id: 'mineral',
    label: 'Mineral',
    asset: '/assets/objects/mineral.png',
    solid: true,
    mineable: true,
    radius: 14,
    size: 40,
    maxHp: 1,
    mineDuration: 2.4,
    resource: 'ore',
    resourceAmount: 1,
  },
};

export const OBJECT_TYPE_ORDER: ObjectTypeId[] = ['tree', 'rock', 'mineral'];

export function getObjectType(id: ObjectTypeId): ObjectTypeDef {
  return OBJECT_TYPES[id];
}

/** Every image URL that must be preloaded for an object type. */
export function objectTypeAssetPaths(def: ObjectTypeDef): string[] {
  const paths = [def.asset];
  if (def.layers) paths.push(...def.layers);
  return paths;
}
