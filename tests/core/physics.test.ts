import { describe, expect, it } from 'vitest';
import {
  COYOTE_TICKS,
  H_JUMP_TARGET_SUB,
  JUMP_BUFFER_TICKS,
  SUB,
  T_APEX_TICKS,
} from '../../src/core/constants.ts';
import { parseAsciiLevel } from '../../src/core/levelLoader.ts';
import { createInitialState, stepSimulation } from '../../src/core/sim.ts';
import type { InputFrame } from '../../src/core/types.ts';

function idleInput(tick: number, partial?: Partial<InputFrame>): InputFrame {
  return {
    tick,
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    grabTogglePressed: false,
    undoPressed: false,
    rewindHeld: false,
    ...partial,
  };
}

describe('60 Hz Fixed-Point Euler Kinematics', () => {
  const flatLevel = parseAsciiLevel({
    id: 'flat',
    title: 'Flat Test',
    parMoves: 3,
    spawn: [1, 0, 2],
    goal: [7, 3],
    grid: [
      '........',
      '........',
      '........',
      '........',
    ],
  });

  it('reaches exact 1.2500 blk (4500 SUB) apex at tick 15 with zero float drift', () => {
    const state = createInitialState(flatLevel);
    let maxPy = 0;
    let apexTick = 0;

    for (let t = 1; t <= 40; t++) {
      stepSimulation(state, idleInput(t, { jumpPressed: t === 1 }));
      if (state.py > maxPy) {
        maxPy = state.py;
        apexTick = t;
      }
      if (t > 1 && state.grounded) break;
    }

    expect(apexTick).toBe(T_APEX_TICKS);
    expect(maxPy).toBe(H_JUMP_TARGET_SUB);
    expect(maxPy / SUB).toBe(1.25);
  });

  it('caps flat airborne horizontal reach under 2.0 blocks to prevent 2-block gap cheese', () => {
    const state = createInitialState(flatLevel);
    const startX = state.px;

    for (let t = 1; t <= 40; t++) {
      stepSimulation(state, idleInput(t, { moveX: 1, jumpPressed: t === 1 }));
      if (t > 1 && state.grounded) break;
    }

    const flatReachBlocks = (state.px - startX) / SUB;
    expect(flatReachBlocks).toBeGreaterThan(1.35);
    expect(flatReachBlocks).toBeLessThan(1.85);
  });

  it('allows coyote jump up to COYOTE_TICKS (8) after walking off a ledge', () => {
    const ledgeLevel = parseAsciiLevel({
      id: 'ledge',
      title: 'Ledge Test',
      parMoves: 3,
      spawn: [0, 1, 1],
      goal: [4, 2],
      initialDepths: { 0: 1 },
      grid: [
        '.....',
        '0....',
      ],
    });

    const state = createInitialState(ledgeLevel);
    // Walk right off block 0 until airborne
    let t = 0;
    while (state.grounded && t < 40) {
      t++;
      stepSimulation(state, idleInput(t, { moveX: 1 }));
    }
    expect(state.grounded).toBe(false);
    expect(state.coyoteTicks).toBe(COYOTE_TICKS);

    // Wait 7 ticks (still within 8-tick coyote window), then press jump
    for (let i = 0; i < COYOTE_TICKS - 1; i++) {
      t++;
      stepSimulation(state, idleInput(t));
    }
    t++;
    const events = stepSimulation(state, idleInput(t, { jumpPressed: true }));
    expect(events.some((e) => e.type === 'Jump')).toBe(true);
    expect(state.fsm).toBe('JumpAscend');
  });

  it('buffers jump press up to JUMP_BUFFER_TICKS (9) before landing', () => {
    const state = createInitialState(flatLevel);
    // Jump once
    stepSimulation(state, idleInput(1, { jumpPressed: true }));
    // Step until descending near ground
    let t = 1;
    while (state.vy > 0 || state.py > 1800) {
      t++;
      stepSimulation(state, idleInput(t));
    }
    // Press jump while still airborne (within 9 ticks of landing)
    t++;
    stepSimulation(state, idleInput(t, { jumpPressed: true }));
    expect(state.jumpBufferTicks).toBe(JUMP_BUFFER_TICKS);

    let reJumped = false;
    for (let i = 0; i < JUMP_BUFFER_TICKS + 2; i++) {
      t++;
      const ev = stepSimulation(state, idleInput(t));
      if (ev.some((e) => e.type === 'Jump')) {
        reJumped = true;
        break;
      }
    }
    expect(reJumped).toBe(true);
  });
});
