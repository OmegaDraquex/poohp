import { describe, expect, it } from 'vitest';
import { SUB } from '../../src/core/constants.ts';
import { parseAsciiLevel } from '../../src/core/levelLoader.ts';
import { RewindBuffer, captureSnapshot, restoreSnapshot } from '../../src/core/rewind.ts';
import { createInitialState, stepSimulation } from '../../src/core/sim.ts';
import { solveLevelBfs } from '../../src/core/solver.ts';
import type { InputFrame } from '../../src/core/types.ts';

function idleInput(tick: number, overrides?: Partial<InputFrame>): InputFrame {
  return {
    tick,
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    grabHeld: false,
    undoPressed: false,
    rewindHeld: false,
    ...overrides,
  };
}

describe('Paired Conduit Arches (Warps) & Exit-Lip Virtual Supports', () => {
  const splitChamberLevel = parseAsciiLevel({
    id: 'test_warp_chamber',
    title: 'Split Chamber Test',
    parMoves: 4,
    spawn: [1, 0, 1],
    warps: [{ id: 'wp_0', pairIndex: 0, cellA: [1, 0], cellB: [3, 3] }],
    grid: [
      '...G.',
      '..222', // y=4
      '..111', // y=3 (Arch B at [3,3] above a 2-row air chasm!)
      '.....', // y=2 (chasm)
      '.....', // y=1 (chasm)
      '000..', // y=0 (Arch A at [1,0])
    ],
  });

  it('warps player on Up press, registers exit-lip virtualSupport, and unwinds cleanly on Rewind', () => {
    const state = createInitialState(splitChamberLevel);
    const rewind = new RewindBuffer();
    rewind.commitIfChanged(captureSnapshot(state));

    // Press Up into flush Arch A at (1, 0, z=1)
    const events = stepSimulation(state, idleInput(1, { moveZ: -1 }));
    expect(events.some((e) => e.type === 'WarpUsed')).toBe(true);
    expect(Math.floor(state.px / SUB)).toBe(3);
    expect(Math.floor(state.py / SUB)).toBe(3);
    expect(Math.floor(state.pz / SUB)).toBe(1);
    expect(state.grounded).toBe(true);
    // Built-in exit lip virtualSupport keeps player grounded over the chasm!
    expect(state.virtualSupports).toEqual([{ x: 3, y: 2, z: 1 }]);
    expect(state.geometryChangedThisTick).toBe(true);

    rewind.commitIfChanged(captureSnapshot(state));

    // Stepping idle keeps player grounded on the exit lip; cooldown prevents immediate bounce-back
    const events2 = stepSimulation(state, idleInput(2, { moveZ: -1 }));
    expect(events2.some((e) => e.type === 'WarpUsed')).toBe(false);
    expect(state.grounded).toBe(true);

    // Undo restores exact pre-warp position and clears virtualSupports
    const prev = rewind.undo();
    expect(prev).toBeDefined();
    restoreSnapshot(state, prev!);
    expect(Math.floor(state.px / SUB)).toBe(1);
    expect(Math.floor(state.py / SUB)).toBe(0);
    expect(state.virtualSupports).toHaveLength(0);
  });

  it('canonical BFS solves split-chamber warp level and detects warp-bypass cheese', () => {
    const balconyWarpLevel = parseAsciiLevel({
      id: 'test_warp_balcony',
      title: 'Split Balcony Warp',
      parMoves: 4,
      spawn: [1, 0, 1],
      initialDepths: { 15: 3 },
      warps: [{ id: 'wp_0', pairIndex: 0, cellA: [1, 0], cellB: [3, 4] }],
      grid: [
        '...G.',
        '..222', // y=5
        '..111', // y=4 (Arch B at [3,4])
        '..###', // y=3 (Fixed balcony at depth 2 — Δy=3 above ground!)
        '.....', // y=2 (chasm)
        '.....', // y=1 (chasm)
        '000..', // y=0 (Arch A at [1,0])
      ],
    });
    const res = solveLevelBfs(balconyWarpLevel);
    expect(res.solvable).toBe(true);
    expect(res.warpBypassCheese).toBe(false);

    // A trivial level where the goal is reachable without using the warp triggers warpBypassCheese
    const cheesyWarpLevel = parseAsciiLevel({
      id: 'test_warp_cheese',
      title: 'Cheesy Warp',
      parMoves: 4,
      spawn: [0, 0, 1],
      warps: [{ id: 'wp_0', pairIndex: 0, cellA: [0, 0], cellB: [3, 0] }],
      grid: [
        '.G...',
        '111..',
        '0000.',
      ],
    });
    const cheeseRes = solveLevelBfs(cheesyWarpLevel);
    expect(cheeseRes.warpBypassCheese).toBe(true);
  });
});
