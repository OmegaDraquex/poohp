export interface KeyboardSnapshot {
  moveX: -1 | 0 | 1;
  moveZ: -1 | 0 | 1;
  jumpPressed: boolean;
  grabTogglePressed: boolean;
  undoPressed: boolean;
  rewindHeld: boolean;
  peekDelta: -1 | 0 | 1;
  restartPressed: boolean;
}

export class KeyboardInput {
  private readonly down = new Set<string>();
  private jumpEdge = false;
  private grabEdge = false;
  private undoEdge = false;
  private peekDelta: -1 | 0 | 1 = 0;
  private restartEdge = false;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    // Ignore typing inside modal inputs
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    const isFresh = !this.down.has(code);
    this.down.add(code);

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (isFresh) {
      if (code === 'Space') this.jumpEdge = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ' || code === 'KeyZ') {
        this.grabEdge = true;
      }
      if (code === 'KeyU' || code === 'Backspace') this.undoEdge = true;
      if (code === 'KeyQ') this.peekDelta = -1;
      if (code === 'KeyE') this.peekDelta = 1;
      if (code === 'KeyR') this.restartEdge = true;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.down.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.down.clear();
  };

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('blur', this.onBlur);
    this.down.clear();
  }

  poll(): KeyboardSnapshot {
    const left = this.down.has('ArrowLeft') || this.down.has('KeyA');
    const right = this.down.has('ArrowRight') || this.down.has('KeyD');
    const up = this.down.has('ArrowUp') || this.down.has('KeyW');
    const down = this.down.has('ArrowDown') || this.down.has('KeyS');

    const moveX: -1 | 0 | 1 = left === right ? 0 : left ? -1 : 1;
    const moveZ: -1 | 0 | 1 = up === down ? 0 : up ? -1 : 1;

    const snap: KeyboardSnapshot = {
      moveX,
      moveZ,
      jumpPressed: this.jumpEdge,
      grabTogglePressed: this.grabEdge,
      undoPressed: this.undoEdge,
      rewindHeld: this.down.has('KeyU') || this.down.has('Backspace'),
      peekDelta: this.peekDelta,
      restartPressed: this.restartEdge,
    };

    this.jumpEdge = false;
    this.grabEdge = false;
    this.undoEdge = false;
    this.peekDelta = 0;
    this.restartEdge = false;
    return snap;
  }
}
