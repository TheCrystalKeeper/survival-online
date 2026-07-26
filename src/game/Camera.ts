import { CONFIG } from '../config';

export class Camera {
  /** Top-left of the view in world units. */
  x = 0;
  y = 0;
  /** Visible world size. */
  worldWidth = 800;
  worldHeight = 600;
  /** Canvas size in CSS pixels. */
  screenWidth = 800;
  screenHeight = 600;
  /** CSS pixels per world unit. */
  scale = 1;
  private hasTarget = false;

  resize(
    screenWidth: number,
    screenHeight: number,
    visibleWorldWidth: number,
  ): void {
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    this.worldWidth = visibleWorldWidth;
    this.worldHeight = visibleWorldWidth * (screenHeight / screenWidth);
    this.scale = screenWidth / visibleWorldWidth;
  }

  /** Instantly center on a target (spawn / load). */
  snapTo(targetX: number, targetY: number): void {
    this.x = targetX - this.worldWidth / 2;
    this.y = targetY - this.worldHeight / 2;
    this.hasTarget = true;
  }

  /** Smoothly chase the target so the player stays near screen center. */
  follow(targetX: number, targetY: number, dt: number): void {
    const desiredX = targetX - this.worldWidth / 2;
    const desiredY = targetY - this.worldHeight / 2;

    if (!this.hasTarget) {
      this.x = desiredX;
      this.y = desiredY;
      this.hasTarget = true;
      return;
    }

    // Frame-rate independent exponential lerp
    const t = 1 - Math.exp(-CONFIG.cameraLerp * dt);
    this.x += (desiredX - this.x) * t;
    this.y += (desiredY - this.y) * t;
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: (wx - this.x) * this.scale,
      y: (wy - this.y) * this.scale,
    };
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: sx / this.scale + this.x,
      y: sy / this.scale + this.y,
    };
  }

  viewBounds(margin = 0): {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } {
    return {
      minX: this.x - margin,
      minY: this.y - margin,
      maxX: this.x + this.worldWidth + margin,
      maxY: this.y + this.worldHeight + margin,
    };
  }
}
