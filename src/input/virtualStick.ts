import {
  TOUCH_HYSTERESIS_DEG,
  TOUCH_LEFT_SAFE_BORDER_DP,
  TOUCH_R_DEAD_DP,
  TOUCH_R_OUTER_DP,
} from '../core/constants.ts';

export interface StickState {
  readonly active: boolean;
  readonly originX: number;
  readonly originY: number;
  readonly knobX: number;
  readonly knobY: number;
  readonly moveX: -1 | 0 | 1;
  readonly moveZ: -1 | 0 | 1;
}

type Cardinal = 'none' | 'left' | 'right' | 'up' | 'down';

/**
 * Floating 4-way virtual stick:
 * - R_dead = 15 dp, R_outer = 56 dp (dynamic follow)
 * - ±12° directional hysteresis around diagonals
 * - 24 dp left-edge non-spawn dead border to prevent Android predictive-back swipe cancellation
 */
export class VirtualStickInput {
  private zone: HTMLElement | null = null;
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private knobX = 0;
  private knobY = 0;
  private dir: Cardinal = 'none';
  private onVisualChange: ((s: StickState) => void) | null = null;

  setVisualListener(fn: (s: StickState) => void): void {
    this.onVisualChange = fn;
  }

  private emitVisual(): void {
    this.onVisualChange?.(this.getVisualState());
  }

  private resolveDirection(dx: number, dy: number): Cardinal {
    const dist = Math.hypot(dx, dy);
    if (dist < TOUCH_R_DEAD_DP) return 'none';

    const deg = (Math.atan2(dy, dx) * 180) / Math.PI; // -180..180, 0=right, 90=down, -90=up
    const hyst = TOUCH_HYSTERESIS_DEG;

    // Keep current cardinal if still within widened ±(45 + hyst)° cone
    if (this.dir === 'right' && Math.abs(deg) <= 45 + hyst) return 'right';
    if (this.dir === 'left' && Math.abs(deg) >= 135 - hyst) return 'left';
    if (this.dir === 'down' && deg >= 45 - hyst && deg <= 135 + hyst) return 'down';
    if (this.dir === 'up' && deg <= -45 + hyst && deg >= -135 - hyst) return 'up';

    if (deg >= -45 && deg < 45) return 'right';
    if (deg >= 45 && deg < 135) return 'down';
    if (deg >= -135 && deg < -45) return 'up';
    return 'left';
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.pointerId !== null) return;
    // Enforce 24 dp left-edge non-spawn dead border (prevents OS predictive-back cancellation)
    if (e.clientX < TOUCH_LEFT_SAFE_BORDER_DP) return;

    e.preventDefault();
    this.pointerId = e.pointerId;
    this.zone?.setPointerCapture(e.pointerId);
    this.originX = e.clientX;
    this.originY = e.clientY;
    this.knobX = e.clientX;
    this.knobY = e.clientY;
    this.dir = 'none';
    this.emitVisual();
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    e.preventDefault();

    let dx = e.clientX - this.originX;
    let dy = e.clientY - this.originY;
    const dist = Math.hypot(dx, dy);

    // Dynamic follow beyond R_outer = 56 dp
    if (dist > TOUCH_R_OUTER_DP) {
      const excess = dist - TOUCH_R_OUTER_DP;
      const nx = dx / dist;
      const ny = dy / dist;
      this.originX += nx * excess;
      this.originY += ny * excess;
      dx = nx * TOUCH_R_OUTER_DP;
      dy = ny * TOUCH_R_OUTER_DP;
    }

    this.knobX = this.originX + dx;
    this.knobY = this.originY + dy;
    this.dir = this.resolveDirection(dx, dy);
    this.emitVisual();
  };

  private readonly onPointerEnd = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.dir = 'none';
    this.emitVisual();
  };

  attach(zone: HTMLElement): void {
    this.detach();
    this.zone = zone;
    zone.addEventListener('pointerdown', this.onPointerDown);
    zone.addEventListener('pointermove', this.onPointerMove);
    zone.addEventListener('pointerup', this.onPointerEnd);
    zone.addEventListener('pointercancel', this.onPointerEnd);
  }

  detach(): void {
    if (!this.zone) return;
    this.zone.removeEventListener('pointerdown', this.onPointerDown);
    this.zone.removeEventListener('pointermove', this.onPointerMove);
    this.zone.removeEventListener('pointerup', this.onPointerEnd);
    this.zone.removeEventListener('pointercancel', this.onPointerEnd);
    this.zone = null;
    this.pointerId = null;
    this.dir = 'none';
  }

  getVisualState(): StickState {
    const moveX: -1 | 0 | 1 = this.dir === 'left' ? -1 : this.dir === 'right' ? 1 : 0;
    const moveZ: -1 | 0 | 1 = this.dir === 'up' ? -1 : this.dir === 'down' ? 1 : 0;
    return {
      active: this.pointerId !== null,
      originX: this.originX,
      originY: this.originY,
      knobX: this.knobX,
      knobY: this.knobY,
      moveX,
      moveZ,
    };
  }

  poll(): { moveX: -1 | 0 | 1; moveZ: -1 | 0 | 1 } {
    const s = this.getVisualState();
    return { moveX: s.moveX, moveZ: s.moveZ };
  }
}
