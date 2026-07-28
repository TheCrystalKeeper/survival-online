/** Authored soft ground foliage stored in the map. */
export interface MapGroundDetail {
  id: number;
  x: number;
  y: number;
  /** Draw width in world units. */
  size: number;
  rotation: number;
  /** Index into ground-detail asset list. */
  variant: number;
}
