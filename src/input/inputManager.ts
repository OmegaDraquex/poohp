import type { InputFrame } from '../core/types.ts';
import { KeyboardInput } from './keyboard.ts';
import { GamepadInput } from './gamepad.ts';
import { VirtualStickInput } from './virtualStick.ts';

export interface UnifiedFrameInput {
  readonly frame: InputFrame;
  readonly peekDelta: -1 | 0 | 1;
  readonly restartPressed: boolean;
}

export class InputManager {
  readonly keyboard = new KeyboardInput();
  readonly gamepad = new GamepadInput();
  readonly stick = new VirtualStickInput();

  private touchJumpEdge = false;
  private touchGrabEdge = false;
  private touchUndoEdge = false;
  private touchRewindHeld = false;
  private touchPeekDelta: -1 | 0 | 1 = 0;
  private touchRestartEdge = false;

  attach(stickZone?: HTMLElement): void {
    this.keyboard.attach();
    if (stickZone) this.stick.attach(stickZone);
  }

  detach(): void {
    this.keyboard.detach();
    this.stick.detach();
  }

  triggerJump(): void {
    this.touchJumpEdge = true;
  }

  triggerGrabToggle(): void {
    this.touchGrabEdge = true;
  }

  triggerUndo(): void {
    this.touchUndoEdge = true;
  }

  setRewindHeld(held: boolean): void {
    this.touchRewindHeld = held;
  }

  triggerPeek(delta: -1 | 1): void {
    this.touchPeekDelta = delta;
  }

  triggerRestart(): void {
    this.touchRestartEdge = true;
  }

  poll(tick: number): UnifiedFrameInput {
    const kb = this.keyboard.poll();
    const gp = this.gamepad.poll();
    const st = this.stick.poll();

    const moveX = (st.moveX !== 0 ? st.moveX : gp.moveX !== 0 ? gp.moveX : kb.moveX) as -1 | 0 | 1;
    const moveZ = (st.moveZ !== 0 ? st.moveZ : gp.moveZ !== 0 ? gp.moveZ : kb.moveZ) as -1 | 0 | 1;

    const frame: InputFrame = {
      tick,
      moveX,
      moveZ,
      jumpPressed: kb.jumpPressed || gp.jumpPressed || this.touchJumpEdge,
      grabTogglePressed: kb.grabTogglePressed || gp.grabTogglePressed || this.touchGrabEdge,
      undoPressed: kb.undoPressed || gp.undoPressed || this.touchUndoEdge,
      rewindHeld: kb.rewindHeld || gp.rewindHeld || this.touchRewindHeld,
    };

    const peekDelta = (
      this.touchPeekDelta !== 0
        ? this.touchPeekDelta
        : gp.peekDelta !== 0
          ? gp.peekDelta
          : kb.peekDelta
    ) as -1 | 0 | 1;

    const restartPressed = kb.restartPressed || this.touchRestartEdge;

    this.touchJumpEdge = false;
    this.touchGrabEdge = false;
    this.touchUndoEdge = false;
    this.touchPeekDelta = 0;
    this.touchRestartEdge = false;

    return { frame, peekDelta, restartPressed };
  }
}
