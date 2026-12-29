import { describe, expect, it } from 'vitest';
import {
  PULL_STEP_TICKS,
  SUB,
} from '../../src/core/constants.ts';
import { parseAsciiLevel } from '../../src/core/levelLoader.ts';
import { createInitialState, stepSimulation } from '../../src/core/sim.ts';
import type { InputFrame } from '../../src/core/types.ts';

function inp(tick: number, partial?: Partial<InputFrame>): InputFrame {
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

describe('Grab FSM, Flush z=0 Wall Grab, Self-Foot Guard & SwitchEject', () => {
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

  it('grabs flush z=0 wall blocks via wallGroups and pulls out to d=1 in 10 ticks', () => {
    const state = createInitialState(level);
    expect(state.groups[0]!.depth).toBe(0);

    // Latch flush z=0 block
    const latchEvents = stepSimulation(state, inp(1, { grabTogglePressed: true }));
    expect(latchEvents.some((e) => e.type === 'GrabLatch')).toBe(true);
    expect(state.fsm).toBe('GrabIdle');
    expect(state.grabPullAxis).toEqual([0, -1]);

    // Start PullStep (+Z)
    stepSimulation(state, inp(2, { moveZ: 1 }));
    expect(state.fsm).toBe('PullStep');

    // Complete PULL_STEP_TICKS (10 ticks)
    let pulled = false;
    for (let t = 3; t <= 2 + PULL_STEP_TICKS; t++) {
      const ev = stepSimulation(state, inp(t));
      if (ev.some((e) => e.type === 'PullComplete')) pulled = true;
    }
    expect(pulled).toBe(true);
    expect(state.groups[0]!.depth).toBe(1);
    expect(state.fsm).toBe('GrabIdle');
    expect(state.geometryChangedThisTick).toBe(true);
  });

  it('auto-releases grab and jumps on fresh jumpPressed in GrabIdle (bypassing debounce)', () => {
    const state = createInitialState(level);
    stepSimulation(state, inp(1, { grabTogglePressed: true }));
    expect(state.fsm).toBe('GrabIdle');

    const ev = stepSimulation(state, inp(2, { jumpPressed: true }));
    expect(ev.some((e) => e.type === 'GrabRelease')).toBe(true);
    expect(ev.some((e) => e.type === 'Jump')).toBe(true);
    expect(state.fsm).toBe('JumpAscend');
    expect(state.grabbedGroupIndex).toBeNull();
    expect(state.grabDebounceTicks).toBe(0);
  });

  it('does NOT auto-release grab when jumpPressed is mashed during PullStep', () => {
    const state = createInitialState(level);
    stepSimulation(state, inp(1, { grabTogglePressed: true }));
    stepSimulation(state, inp(2, { moveZ: 1 }));
    expect(state.fsm).toBe('PullStep');

    // Press jump mid-pull (must NOT buffer an auto-release)
    for (let t = 3; t <= 2 + PULL_STEP_TICKS; t++) {
      stepSimulation(state, inp(t, { jumpPressed: t === 6 }));
    }
    expect(state.fsm).toBe('GrabIdle');
    expect(state.grabbedGroupIndex).not.toBeNull();
  });

  it('keeps grab latched on BlockedBump at depth 0 push', () => {
    const state = createInitialState(level);
    stepSimulation(state, inp(1, { grabTogglePressed: true }));
    const ev = stepSimulation(state, inp(2, { moveZ: -1 }));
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
    // Standing on group 0 at (0, 1, 1), facing group 0 at (0, 1, 0) / (1, 1, 1)
    const ev = stepSimulation(state, inp(1, { grabTogglePressed: true }));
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
    // Player spawns on top of cell [0,0] (group 0) which has lever targeting group 1 right at player's elevation y=1!
    const ev = stepSimulation(state, inp(1));
    expect(ev.some((e) => e.type === 'SwitchActivated')).toBe(true);
    expect(state.groups.find((g) => g.id === 1)!.depth).toBe(3);
    expect(state.geometryChangedThisTick).toBe(true);
    // Player should be safely ejected forward out of depth 3 (z >= 4)
    expect(Math.floor(state.pz / SUB)).toBe(4);
  });
});
