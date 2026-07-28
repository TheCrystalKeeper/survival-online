export const CONFIG = {
  worldWidth: 8192,
  worldHeight: 8192,
  chunkSize: 512,
  fixedDt: 1 / 60,
  maxFrameDt: 0.05,
  playerSpeed: 95,
  /** How quickly the player reaches max speed / stops (units/sec²). */
  playerAccel: 520,
  playerFriction: 680,
  playerRadius: 7,
  /** Drawn player diameter in world units (matches collision diameter). */
  playerDrawSize: 20,
  mineRange: 48,
  /** Melee swing reach from player center. */
  swingRange: 32,
  /** Full swing duration in seconds. */
  swingDuration: 0.28,
  /** Fraction of swing (0–1) when the hit registers. */
  swingHitAt: 0.42,
  shakeDuration: 0.45,
  shakeAmplitude: 2.8,
  /** How many player diameters fit across the screen width. */
  viewWidthInPlayers: 22,
  /** Soft snap grid in dev placement mode (world units). */
  placeSnap: 8,
  /** Camera follow responsiveness (higher = snappier). */
  cameraLerp: 5,
  /** Hard drop-shadow offset in world units (down + right). */
  shadowOffsetX: 3.5,
  shadowOffsetY: 3.5,
  shadowAlpha: 0.38,
  /** Faint occlusion dots shown where trees cover the player. */
  playerOcclusionAlpha: 0.22,
  /** Rough dot count across the player diameter (e.g. 5 → ~5×5 grid). */
  playerOcclusionDotGrid: 7,
  /** Spacing of the procedural ground-detail grid as a fraction of screen width. */
  groundDetailCellScreenFrac: 0.55,
  /** Chance a cell gets a sprig (0–1). */
  groundDetailChance: 0.55,
  /** Detail width as a fraction of visible screen width. */
  groundDetailMinScreenFrac: 0.3,
  groundDetailMaxScreenFrac: 0.8,
  /** Default absolute world size when placing a ground detail. */
  groundDetailPlaceSize: 220,
  /** Pick radius for deleting placed ground details. */
  groundDetailPickRadius: 48,
  mapStorageKey: 'survival-map-v4',
  /** Dev-server map file (served from /map.json, written by S on localhost). */
  mapFilePath: 'map.json',
  mapSaveApiPath: '/__save-map',
  defaultVineColor: '#2a392d',
  defaultVineWidth: 4.5,
  /** Seconds between berry bush growth stages (0 → 4 berries). */
  berryGrowthInterval: 10,
  /** Max berries on a bush (matches stage sprite count − 1). */
  berryMax: 4,
} as const;

/** World units visible across the screen. */
export function visibleWorldWidth(): number {
  return CONFIG.playerDrawSize * CONFIG.viewWidthInPlayers;
}

