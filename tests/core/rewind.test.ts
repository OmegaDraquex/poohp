import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  RewindBuffer,
  captureSnapshot,
  restoreSnapshot,
  serializeStateCanonical,
} from '../../src/core/rewind.ts';
import { createInitialState, stepSimulation } from '../../src/core/sim.ts';
import { STARTER_LEVELS } from '../../src/levels/starterLevels.ts';
import type { InputFrame } from '../../src/core/types.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Atomic-Diff Rewind & 10,000-Tick Randomized Fuzz Invariants', () => {
  it('maintains finite integer coords, depth bounds, and exact SHA-256 unwind over 10,000 ticks', () => {
    const level = STARTER_LEVELS[0]!;
    const state = createInitialState(level);
    const rewind = new RewindBuffer(2000);

    const initialSnap = captureSnapshot(state);
    rewind.commitIfChanged(initialSnap);
    const initialHash = sha256(serializeStateCanonical(state));

    const rand = lcg(0x504f4f48);
    const hashes: string[] = [initialHash];

    for (let t = 1; t <= 10000; t++) {
      const r = rand();
      const input: InputFrame = {
        tick: t,
        moveX: r < 0.25 ? -1 : r < 0.5 ? 1 : 0,
        moveZ: rand() < 0.35 ? 1 : rand() < 0.7 ? -1 : 0,
        jumpPressed: rand() < 0.08,
        grabTogglePressed: rand() < 0.12,
        undoPressed: false,
        rewindHeld: false,
      };
      stepSimulation(state, input);

      // Invariants on every single tick
      expect(Number.isInteger(state.px)).toBe(true);
      expect(Number.isInteger(state.py)).toBe(true);
      expect(Number.isInteger(state.pz)).toBe(true);
      expect(state.py).toBeGreaterThanOrEqual(0);
      for (const g of state.groups) {
        expect(g.depth).toBeGreaterThanOrEqual(g.minDepth);
        expect(g.depth).toBeLessThanOrEqual(g.maxDepth);
      }

      if (state.geometryChangedThisTick) {
        if (rewind.commitIfChanged(captureSnapshot(state))) {
          hashes.push(sha256(serializeStateCanonical(state)));
        }
      }
    }

    // Must have committed multiple geometry snapshots during fuzzing
    expect(rewind.size).toBeGreaterThan(2);

    // Unwind all the way back to tick 0 and verify exact SHA-256 match at initial state
    while (rewind.size > 1) {
      const prev = rewind.undo()!;
      restoreSnapshot(state, prev);
    }
    const unwoundHash = sha256(serializeStateCanonical(state));
    expect(unwoundHash).toBe(initialHash);
  });
});
