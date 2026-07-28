export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface InventoryState {
  wood: number;
  stone: number;
  ore: number;
  gold: number;
  berry: number;
}

/** Active hit recoil on an entity. */
export interface EntityShake {
  remaining: number;
  /** Unit vector away from the player at hit time. */
  nx: number;
  ny: number;
}

/** Melee swing / chop while LMB or Space is held. */
export interface SwingState {
  /** True while a swing animation is playing. */
  swinging: boolean;
  /** Progress through current swing, 0 → 1. */
  t: number;
  /** World aim angle (radians) for this swing. */
  angle: number;
  /** Whether this swing already applied a hit. */
  hitApplied: boolean;
  /** Last entity struck (for HUD); cleared when idle. */
  lastHitId: number | null;
  /** entityId → shake recoil */
  shakes: Map<number, EntityShake>;
}

export type GameMode = 'play' | 'dev';

export function createPlayer(x: number, y: number, radius: number): PlayerState {
  return { x, y, vx: 0, vy: 0, radius };
}

export function createInventory(): InventoryState {
  return { wood: 0, stone: 0, ore: 0, gold: 0, berry: 0 };
}

export function createSwingState(): SwingState {
  return {
    swinging: false,
    t: 0,
    angle: 0,
    hitApplied: false,
    lastHitId: null,
    shakes: new Map(),
  };
}
