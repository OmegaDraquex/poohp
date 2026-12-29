export interface GamepadSnapshot {
  moveX: -1 | 0 | 1;
  moveZ: -1 | 0 | 1;
  jumpPressed: boolean;
  grabTogglePressed: boolean;
  undoPressed: boolean;
  rewindHeld: boolean;
  peekDelta: -1 | 0 | 1;
}

const DEADZONE = 0.35;

/** W3C Standard Gamepad API polling. */
export class GamepadInput {
  private prevJump = false;
  private prevGrab = false;
  private prevUndo = false;
  private prevL1 = false;
  private prevR1 = false;

  poll(): GamepadSnapshot {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((p) => p && p.connected) ?? null;

    if (!pad) {
      this.prevJump = false;
      this.prevGrab = false;
      this.prevUndo = false;
      this.prevL1 = false;
      this.prevR1 = false;
      return {
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        grabTogglePressed: false,
        undoPressed: false,
        rewindHeld: false,
        peekDelta: 0,
      };
    }

    const axX = pad.axes[0] ?? 0;
    const axY = pad.axes[1] ?? 0;
    const dLeft = pad.buttons[14]?.pressed ?? false;
    const dRight = pad.buttons[15]?.pressed ?? false;
    const dUp = pad.buttons[12]?.pressed ?? false;
    const dDown = pad.buttons[13]?.pressed ?? false;

    const moveX: -1 | 0 | 1 =
      dLeft || axX < -DEADZONE ? -1 : dRight || axX > DEADZONE ? 1 : 0;
    const moveZ: -1 | 0 | 1 =
      dUp || axY < -DEADZONE ? -1 : dDown || axY > DEADZONE ? 1 : 0;

    const jumpDown = pad.buttons[0]?.pressed ?? false; // A / Cross
    const grabDown = (pad.buttons[1]?.pressed ?? false) || (pad.buttons[2]?.pressed ?? false) || (pad.buttons[7]?.pressed ?? false);
    const undoDown = (pad.buttons[3]?.pressed ?? false) || (pad.buttons[6]?.pressed ?? false);
    const l1Down = pad.buttons[4]?.pressed ?? false;
    const r1Down = pad.buttons[5]?.pressed ?? false;

    const snap: GamepadSnapshot = {
      moveX,
      moveZ,
      jumpPressed: jumpDown && !this.prevJump,
      grabTogglePressed: grabDown && !this.prevGrab,
      undoPressed: undoDown && !this.prevUndo,
      rewindHeld: undoDown,
      peekDelta: l1Down && !this.prevL1 ? -1 : r1Down && !this.prevR1 ? 1 : 0,
    };

    this.prevJump = jumpDown;
    this.prevGrab = grabDown;
    this.prevUndo = undoDown;
    this.prevL1 = l1Down;
    this.prevR1 = r1Down;
    return snap;
  }
}
