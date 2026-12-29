// Pure headless atomic-diff rewind ring buffer — ZERO DOM, Three.js, or Capacitor imports.

import { REWIND_RING_CAPACITY } from './constants.ts';
import type { DepthLayer, GameState, StateSnapshot } from './types.ts';

export function captureSnapshot(state: GameState): StateSnapshot {
  const groupDepths = new Uint8Array(state.groups.length);
  for (let i = 0; i < state.groups.length; i++) {
    groupDepths[i] = state.groups[i]!.depth;
  }
  const grabbedGroupId =
    state.grabbedGroupIndex !== null ? (state.groups[state.grabbedGroupIndex]?.id ?? null) : null;

  return {
    tick: state.tick,
    x: state.px,
    y: state.py,
    z: state.pz,
    fsm: state.fsm,
    grabbedGroupId,
    groupDepths,
    virtualSupports: state.virtualSupports.map((v) => ({ x: v.x, y: v.y, z: v.z })),
    moveCount: state.moveCount,
    activatedSwitches: Array.from(state.activatedSwitches).sort(),
  };
}

export function restoreSnapshot(state: GameState, snap: StateSnapshot): void {
  state.tick = snap.tick;
  state.px = snap.x;
  state.py = snap.y;
  state.pz = snap.z;
  state.vy = 0;
  state.fsm = snap.fsm === 'PullStep' || snap.fsm === 'PushStep' || snap.fsm === 'SideStep' || snap.fsm === 'Rewind'
    ? 'Idle'
    : snap.fsm;
  state.grounded = true;
  state.coyoteTicks = 0;
  state.jumpBufferTicks = 0;
  state.grabDebounceTicks = 0;
  state.activeStep = null;
  state.grabbedGroupIndex = null;
  state.grabPullAxis = null;
  state.moveCount = snap.moveCount;
  state.geometryChangedThisTick = false;

  for (let i = 0; i < state.groups.length && i < snap.groupDepths.length; i++) {
    state.groups[i]!.depth = snap.groupDepths[i]! as DepthLayer;
  }
  state.virtualSupports = snap.virtualSupports.map((v) => ({ x: v.x, y: v.y, z: v.z }));
  state.activatedSwitches = new Set(snap.activatedSwitches);
}

/**
 * Deterministic canonical byte serialization of geometry + player state for SHA-256 verification.
 */
export function serializeStateCanonical(state: GameState): Uint8Array {
  const swStr = Array.from(state.activatedSwitches).sort().join(',');
  const swBytes = new TextEncoder().encode(swStr);
  const vsCount = state.virtualSupports.length;
  const headerLen = 20 + state.groups.length + vsCount * 3 + 2 + swBytes.length;
  const buf = new Uint8Array(headerLen);
  const view = new DataView(buf.buffer);
  let off = 0;
  view.setInt32(off, state.px, true); off += 4;
  view.setInt32(off, state.py, true); off += 4;
  view.setInt32(off, state.pz, true); off += 4;
  view.setInt32(off, state.moveCount, true); off += 4;
  view.setUint32(off, state.groups.length, true); off += 4;
  for (let i = 0; i < state.groups.length; i++) {
    buf[off++] = state.groups[i]!.depth;
  }
  for (let i = 0; i < vsCount; i++) {
    const v = state.virtualSupports[i]!;
    buf[off++] = v.x & 0xff;
    buf[off++] = v.y & 0xff;
    buf[off++] = v.z & 0xff;
  }
  view.setUint16(off, swBytes.length, true); off += 2;
  buf.set(swBytes, off);
  return buf;
}

export function geometryEquals(a: StateSnapshot, b: StateSnapshot): boolean {
  if (a.groupDepths.length !== b.groupDepths.length) return false;
  for (let i = 0; i < a.groupDepths.length; i++) {
    if (a.groupDepths[i] !== b.groupDepths[i]) return false;
  }
  if (a.virtualSupports.length !== b.virtualSupports.length) return false;
  if (a.activatedSwitches.length !== b.activatedSwitches.length) return false;
  for (let i = 0; i < a.activatedSwitches.length; i++) {
    if (a.activatedSwitches[i] !== b.activatedSwitches[i]) return false;
  }
  return true;
}

export class RewindBuffer {
  private readonly ring: Array<StateSnapshot | undefined>;
  private readonly capacity: number;
  private head = 0;
  private count = 0;

  constructor(capacity = REWIND_RING_CAPACITY) {
    this.capacity = capacity;
    this.ring = new Array<StateSnapshot | undefined>(capacity);
  }

  get size(): number {
    return this.count;
  }

  clear(): void {
    this.ring.fill(undefined);
    this.head = 0;
    this.count = 0;
  }

  peek(): StateSnapshot | undefined {
    if (this.count === 0) return undefined;
    const idx = (this.head - 1 + this.capacity) % this.capacity;
    return this.ring[idx];
  }

  /**
   * Pushes a snapshot if the buffer is empty or geometry changed compared to the top snapshot.
   */
  commitIfChanged(snap: StateSnapshot): boolean {
    const top = this.peek();
    if (top && geometryEquals(top, snap)) {
      return false;
    }
    this.ring[this.head] = snap;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
    return true;
  }

  /**
   * Pops the most recent state and returns the new top (previous state) to restore.
   * Never pops the initial baseline snapshot (index 0).
   */
  undo(): StateSnapshot | undefined {
    if (this.count <= 1) return this.peek();
    this.head = (this.head - 1 + this.capacity) % this.capacity;
    this.ring[this.head] = undefined;
    this.count--;
    return this.peek();
  }
}
