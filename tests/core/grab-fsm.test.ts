import { describe, expect, it } from 'vitest';
import { PULL_STEP_TICKS, SUB } from '../../src/core/constants.ts';
import { parseAsciiLevel } from '../../src/core/levelLoader.ts';
import { createInitialState, stepSimulation } from '../../src/core/sim.ts';
import type { InputFrame } from '../../src/core/types.ts';

function inp(tick: number, partial?: Partial<InputFrame>): InputFrame {
  return {
    tick,
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    grabHeld: false,
    undoPressed: false,
    rewindHeld: false,
    ...partial,
  };
}

describe('Hold-to-Grab FSM, Simultaneous Move+Hold, Flush z=0, Self-Foot Guard & SwitchEject', () => {
  const level = parseAsciiLevel({
    id: 'grab_test',
    title: 'Grab Test',
    parMoves: 3,
    spawn: [1, 0, 1],
    goal: [2, 2],
    grid: [
      '..G',
      '.11',
      '000',
    ],
  });

  it('auto-latches flush z=0 wall blocks while grabHeld, pulls to d=1 in 10 ticks, and releases on unhold', () => {
    const state = createInitialState(level);
    expect(state.groups[0]!.depth).toBe(0);

    // Hold GRAB to latch flush z=0 block
    const latchEvents = stepSimulation(state, inp(1, { grabHeld: true }));
    expect(latchEvents.some((e) => e.type === 'GrabLatch')).toBe(true);
    expect(state.fsm).toBe('GrabIdle');
    expect(state.grabPullAxis).toEqual([0, -1]);

    // Pull while holding GRAB
    stepSimulation(state, inp(2, { grabHeld: true, moveZ: 1 }));
    expect(state.fsm).toBe('PullStep');

    let pulled = false;
    for (let t = 3; t <= 2 + PULL_STEP_TICKS; t++) {
      const ev = stepSimulation(state, inp(t, { grabHeld: true }));
      if (ev.some((e) => e.type === 'PullComplete')) pulled = true;
    }
    expect(pulled).toBe(true);
    expect(state.groups[0]!.depth).toBe(1);
    expect(state.fsm).toBe('GrabIdle');
    expect(state.geometryChangedThisTick).toBe(true);

    // Release GRAB -> immediate unlatch
    const rel = stepSimulation(state, inp(20, { grabHeld: false }));
    expect(rel.some((e) => e.type === 'GrabRelease')).toBe(true);
    expect(state.fsm).toBe('Idle');
    expect(state.grabbedGroupIndex).toBeNull();
  });

  it('allows simultaneous lateral movement while holding GRAB and auto-latches when stopping/pulling', () => {
    const state = createInitialState(level);
    const startX = state.px;

    // Hold GRAB + move right simultaneously -> moves freely along X!
    stepSimulation(state, inp(1, { grabHeld: true, moveX: 1 }));
    expect(state.px).toBeGreaterThan(startX);
    expect(state.fsm).toBe('Walk');

    // Stop moving X while still holding GRAB + pull Z -> auto-latches and immediately begins PullStep!
    const ev = stepSimulation(state, inp(2, { grabHeld: true, moveZ: 1 }));
    expect(ev.some((e) => e.type === 'GrabLatch')).toBe(true);
    expect(state.fsm).toBe('PullStep');
  });

  it('auto-releases grab and jumps on fresh jumpPressed while holding GRAB', () => {
    const state = createInitialState(level);
    stepSimulation(state, inp(1, { grabHeld: true }));
    expect(state.fsm).toBe('GrabIdle');

    const ev = stepSimulation(state, inp(2, { grabHeld: true, jumpPressed: true }));
    expect(ev.some((e) => e.type === 'GrabRelease')).toBe(true);
    expect(ev.some((e) => e.type === 'Jump')).toBe(true);
    expect(state.fsm).toBe('JumpAscend');
    expect(state.grabbedGroupIndex).toBeNull();
  });

  it('releases cleanly at end of PullStep if GRAB was let go mid-step', () => {
    const state = createInitialState(level);
    stepSimulation(state, inp(1, { grabHeld: true }));
    stepSimulation(state, inp(2, { grabHeld: true, moveZ: 1 }));
    expect(state.fsm).toBe('PullStep');

    for (let t = 3; t <= 2 + PULL_STEP_TICKS; t++) {
      stepSimulation(state, inp(t, { grabHeld: false }));
    }
    expect(state.groups[0]!.depth).toBe(1);
    expect(state.fsm).toBe('Idle');
    expect(state.grabbedGroupIndex).toBeNull();
  });

  it('keeps grab latched on BlockedBump at depth 0 push while GRAB is held', () => {
    const state = createInitialState(level);
    stepSimulation(state, inp(1, { grabHeld: true }));
    const ev = stepSimulation(state, inp(2, { grabHeld: true, moveZ: -1 }));
    expect(ev.some((e) => e.type === 'BlockedBump')).toBe(true);
    expect(state.fsm).toBe('GrabIdle');
    expect(state.grabbedGroupIndex).not.toBeNull();
  });

  it('hard-blocks grabbing the block directly underfoot (self-foot guard)', () => {
    const stackLevel = parseAsciiLevel({
      id: 'self_foot',
      title: 'Self Foot',
      parMoves: 3,
      spawn: [0, 1, 1],
      goal: [2, 2],
      initialDepths: { 0: 2 },
      grid: [
        '..G',
        '00.',
        '00.',
      ],
    });
    const state = createInitialState(stackLevel);
    const ev = stepSimulation(state, inp(1, { grabHeld: true }));
    expect(ev.some((e) => e.type === 'GrabLatch')).toBe(false);
    expect(state.fsm).toBe('Idle');
  });

  it('executes atomic SwitchEject without crushing the player', () => {
    const swLevel = parseAsciiLevel({
      id: 'switch_eject',
      title: 'Switch Eject',
      parMoves: 3,
      spawn: [0, 1, 1],
      goal: [2, 2],
      initialDepths: { 0: 1, 1: 0 },
      switches: [{ id: 'sw1', cell: [0, 0], targetGroupId: 1, targetDepth: 3 }],
      grid: [
        '..G',
        '111',
        '0..',
      ],
    });
    const state = createInitialState(swLevel);
    const ev = stepSimulation(state, inp(1));
    expect(ev.some((e) => e.type === 'SwitchActivated')).toBe(true);
    expect(state.groups.find((g) => g.id === 1)!.depth).toBe(3);
    expect(state.geometryChangedThisTick).toBe(true);
    expect(Math.floor(state.pz / SUB)).toBe(4);
  });
});
