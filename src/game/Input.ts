export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Held: Space or LMB (play-mode mining). */
  mine: boolean;
  shift: boolean;
  ctrl: boolean;
  mouseX: number;
  mouseY: number;
  mouseDownLeft: boolean;
  mouseDownRight: boolean;
  justPressed: Set<string>;
  justClickedLeft: boolean;
  justClickedRight: boolean;
}

export class Input {
  readonly state: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    mine: false,
    shift: false,
    ctrl: false,
    mouseX: 0,
    mouseY: 0,
    mouseDownLeft: false,
    mouseDownRight: false,
    justPressed: new Set(),
    justClickedLeft: false,
    justClickedRight: false,
  };

  private canvas: HTMLCanvasElement;
  private pendingKeys = new Set<string>();
  private pendingLeftClick = false;
  private pendingRightClick = false;
  private spaceDown = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', this.onBlur);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
  }

  /** Call once per frame before simulation reads edges. */
  beginFrame(): void {
    this.state.justPressed = this.pendingKeys;
    this.pendingKeys = new Set();
    this.state.justClickedLeft = this.pendingLeftClick;
    this.state.justClickedRight = this.pendingRightClick;
    this.pendingLeftClick = false;
    this.pendingRightClick = false;
    this.state.mine = this.spaceDown || this.state.mouseDownLeft;
  }

  movementVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.state.left) x -= 1;
    if (this.state.right) x += 1;
    if (this.state.up) y -= 1;
    if (this.state.down) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private syncMine(): void {
    this.state.mine = this.spaceDown || this.state.mouseDownLeft;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.state.shift = e.shiftKey;
    this.state.ctrl = e.ctrlKey || e.metaKey;
    if (
      this.state.ctrl &&
      (e.code === 'KeyS' || e.code === 'KeyL')
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.applyKey(e.code, true);
    this.pendingKeys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.state.shift = e.shiftKey;
    this.state.ctrl = e.ctrlKey || e.metaKey;
    this.applyKey(e.code, false);
  };

  private applyKey(code: string, down: boolean): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.state.up = down;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.state.down = down;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.state.left = down;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.state.right = down;
        break;
      case 'Space':
        this.spaceDown = down;
        this.syncMine();
        break;
      default:
        break;
    }
  }

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    // CSS pixel coords — matches camera view size
    this.state.mouseX = e.clientX - rect.left;
    this.state.mouseY = e.clientY - rect.top;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.state.mouseDownLeft = true;
      this.pendingLeftClick = true;
      this.syncMine();
    } else if (e.button === 2) {
      this.state.mouseDownRight = true;
      this.pendingRightClick = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.state.mouseDownLeft = false;
      this.syncMine();
    } else if (e.button === 2) {
      this.state.mouseDownRight = false;
    }
  };

  private onBlur = (): void => {
    this.state.up = false;
    this.state.down = false;
    this.state.left = false;
    this.state.right = false;
    this.spaceDown = false;
    this.state.mine = false;
    this.state.shift = false;
    this.state.ctrl = false;
    this.state.mouseDownLeft = false;
    this.state.mouseDownRight = false;
  };
}
