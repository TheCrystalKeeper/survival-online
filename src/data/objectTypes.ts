import tree1Url from '../assets/tree1.png';
import treeLayer1 from '../assets/tree1-layer1.png';
import treeLayer2 from '../assets/tree1-layer2.png';
import treeLayer3 from '../assets/tree1-layer3.png';
import treeLayer4 from '../assets/tree1-layer4.png';
import roccUrl from '../assets/rocc.png';
import rocc2Url from '../assets/rocc2.png';
import rocc3Url from '../assets/rocc3.png';
import gold1Url from '../assets/gold1.png';
import gold2Url from '../assets/gold2.png';
import berrybush1Url from '../assets/berrybush1.png';
import berrybush2Url from '../assets/berrybush2.png';
import berrybush3Url from '../assets/berrybush3.png';
import berrybush4Url from '../assets/berrybush4.png';
import berrybush5Url from '../assets/berrybush5.png';

export type ObjectTypeId = 'tree' | 'rock' | 'mineral' | 'gold' | 'bush';

export type ResourceId = 'wood' | 'stone' | 'ore' | 'gold' | 'berry';

export interface ObjectTypeDef {
  id: ObjectTypeId;
  label: string;
  /** Primary / fallback asset (also used for shadows + HUD ghost). */
  asset: string;
  /**
   * Optional alternate sprites; entity.variant picks one.
   * First entry should match `asset`.
   */
  variants?: string[];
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
    variants: [roccUrl, rocc2Url, rocc3Url],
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
  gold: {
    id: 'gold',
    label: 'Gold',
    asset: gold1Url,
    variants: [gold1Url, gold2Url],
    keyBlack: true,
    solid: true,
    mineable: true,
    radius: 14,
    size: 40,
    maxHp: 1,
    mineDuration: 2.6,
    resource: 'gold',
    resourceAmount: 1,
  },
  bush: {
    id: 'bush',
    label: 'Berry Bush',
    // variants[n] = n berries (bush5 empty → bush1 full)
    asset: berrybush5Url,
    variants: [
      berrybush5Url,
      berrybush4Url,
      berrybush3Url,
      berrybush2Url,
      berrybush1Url,
    ],
    keyBlack: true,
    solid: true,
    mineable: true,
    radius: 16,
    size: 48,
    maxHp: 1,
    mineDuration: 0.8,
    resource: 'berry',
    resourceAmount: 1,
  },
};

export const OBJECT_TYPE_ORDER: ObjectTypeId[] = [
  'tree',
  'rock',
  'mineral',
  'gold',
  'bush',
];

export function getObjectType(id: ObjectTypeId): ObjectTypeDef {
  return OBJECT_TYPES[id];
}

/** Sprite path for a specific entity instance (handles rock variants). */
export function entitySpritePath(
  type: ObjectTypeId,
  variant?: number,
): string {
  const def = OBJECT_TYPES[type];
  if (def.variants?.length) {
    const i =
      variant !== undefined
        ? ((variant % def.variants.length) + def.variants.length) %
          def.variants.length
        : 0;
    return def.variants[i]!;
  }
  return def.asset;
}

/** Every image URL that must be preloaded for an object type. */
export function objectTypeAssetPaths(def: ObjectTypeDef): string[] {
  const paths = new Set<string>([def.asset]);
  if (def.layers) for (const p of def.layers) paths.add(p);
  if (def.variants) for (const p of def.variants) paths.add(p);
  return [...paths];
}
