// Invisible Board-Drag Camera Orbit Controller.
// Attaches directly to #viewport (beneath HUD controls & virtual stick), so dragging anywhere
// on the open sky/board smoothly orbits camera yaw (-34°..+34°) & elevation (14°..34°).
// Double-tapping the open board resets smoothly to (+12°, 21°).

const DEFAULT_YAW = 12;
const DEFAULT_EL = 21;
const MIN_YAW = -34;
const MAX_YAW = 34;
const MIN_EL = 14;
const MAX_EL = 34;

export class CameraDragController {
  private el: HTMLElement | null = null;
  private pointerId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private movedDist = 0;
  private lastTapMs = 0;

  targetYawDeg = DEFAULT_YAW;
  targetElDeg = DEFAULT_EL;

  reset(): void {
    this.targetYawDeg = DEFAULT_YAW;
    this.targetElDeg = DEFAULT_EL;
  }

  nudgeYaw(deltaDir: -1 | 1): void {
    this.targetYawDeg = Math.max(MIN_YAW, Math.min(MAX_YAW, this.targetYawDeg + deltaDir * 16));
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.pointerId !== null) return;
    // Only capture drags starting directly on the board canvas/viewport (never on HUD controls)
    this.pointerId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.movedDist = 0;
    this.el?.setPointerCapture(e.pointerId);
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.movedDist += Math.hypot(dx, dy);

    // Intuitive diorama orbit: dragging right rotates camera left (bringing left side into view)
    this.targetYawDeg = Math.max(MIN_YAW, Math.min(MAX_YAW, this.targetYawDeg - dx * 0.18));
    this.targetElDeg = Math.max(MIN_EL, Math.min(MAX_EL, this.targetElDeg + dy * 0.1));
  };

  private readonly onPointerEnd = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;

    // Quick double-tap on open board resets camera angle cleanly
    if (this.movedDist < 10) {
      const now = performance.now();
      if (now - this.lastTapMs < 320) {
        this.reset();
        this.lastTapMs = 0;
      } else {
        this.lastTapMs = now;
      }
    }
  };

  attach(viewportEl: HTMLElement): void {
    this.detach();
    this.el = viewportEl;
    viewportEl.addEventListener('pointerdown', this.onPointerDown);
    viewportEl.addEventListener('pointermove', this.onPointerMove);
    viewportEl.addEventListener('pointerup', this.onPointerEnd);
    viewportEl.addEventListener('pointercancel', this.onPointerEnd);
  }

  detach(): void {
    if (!this.el) return;
    this.el.removeEventListener('pointerdown', this.onPointerDown);
    this.el.removeEventListener('pointermove', this.onPointerMove);
    this.el.removeEventListener('pointerup', this.onPointerEnd);
    this.el.removeEventListener('pointercancel', this.onPointerEnd);
    this.el = null;
    this.pointerId = null;
  }
}
