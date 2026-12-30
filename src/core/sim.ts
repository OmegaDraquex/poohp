// Pure headless 60 Hz simulation — ZERO DOM, Three.js, or Capacitor imports.

import {
  cellHasSupport,
  findGrabTarget,
  getSolidBlockGroupIndex,
  getWallGroupIndex,
  hasGroundSupport,
  isSolidCell,
  overlapsSolid,
} from './collision.ts';
import {
  COYOTE_TICKS,
  FLOOR_MAX_Z,
  G_DOWN_SUB,
  G_UP_SUB,
  GRAB_REENTRY_DEBOUNCE_TICKS,
  HALF_SUB,
  JUMP_BUFFER_TICKS,
  MAX_PULL_DEPTH,
  PLAYER_HALF_WIDTH_SUB,
  PLAYER_HEIGHT_SUB,
  PULL_STEP_TICKS,
  PUSH_STEP_TICKS,
  SIDE_STEP_TICKS,
  SUB,
  V0_JUMP_SUB,
  V_AIR_SUB,
  V_MAX_FALL_SUB,
  V_WALK_SUB,
} from './constants.ts';
import { buildWallGroups } from './collision.ts';
import type {
  DepthLayer,
  GameState,
  InputFrame,
  LevelData,
  SimEvent,
} from './types.ts';

export function createInitialState(level: LevelData): GameState {
  const groups = level.groups.map((g) => ({
    id: g.id,
    colorIndex: g.colorIndex,
    fixed: g.fixed,
    cells: g.cells,
    depth: g.initialDepth,
    minDepth: g.minDepth,
    maxDepth: g.maxDepth,
  }));

  const [sx, sy, sz] = level.spawn;
  const wallGroups = buildWallGroups(level.width, level.height, groups);

  return {
    levelId: level.id,
    title: level.title,
    theme: level.theme ?? 'default',
    width: level.width,
    height: level.height,
    parMoves: level.parMoves,
    goal: level.goal,
    wallGroups,
    groups,
    switches: level.switches,
    warps: level.warps ?? [],
    activatedSwitches: new Set<string>(),
    virtualSupports: [],
    warpCooldownTicks: 0,
    tick: 0,
    moveCount: 0,
    px: sx * SUB + HALF_SUB,
    py: sy * SUB,
    pz: sz * SUB + HALF_SUB,
    vy: 0,
    facingX: 0,
    facingZ: -1,
    grounded: true,
    fsm: 'Idle',
    coyoteTicks: 0,
    jumpBufferTicks: 0,
    grabDebounceTicks: 0,
    grabReleaseRequired: false,
    footstepCooldown: 0,
    grabbedGroupIndex: null,
    grabPullAxis: null,
    activeStep: null,
    geometryChangedThisTick: false,
  };
}

function tryMoveAxisX(state: GameState, dx: number): void {
  if (dx === 0) return;
  const nextPx = state.px + dx;
  if (!overlapsSolid(state, nextPx, state.py, state.pz)) {
    state.px = nextPx;
    return;
  }
  // Snap cleanly up to the wall edge (1-unit binary/step clamp)
  const dir = dx > 0 ? 1 : -1;
  const edgeCell =
    dir > 0
      ? Math.floor((nextPx + PLAYER_HALF_WIDTH_SUB - 1) / SUB)
      : Math.floor((nextPx - PLAYER_HALF_WIDTH_SUB) / SUB);
  const snappedPx =
    dir > 0
      ? edgeCell * SUB - PLAYER_HALF_WIDTH_SUB
      : (edgeCell + 1) * SUB + PLAYER_HALF_WIDTH_SUB;
  if (!overlapsSolid(state, snappedPx, state.py, state.pz)) {
    state.px = snappedPx;
  }
}

function tryMoveAxisZ(state: GameState, dz: number): void {
  if (dz === 0) return;
  const nextPz = state.pz + dz;
  if (!overlapsSolid(state, state.px, state.py, nextPz)) {
    state.pz = nextPz;
    return;
  }
  const dir = dz > 0 ? 1 : -1;
  const edgeCell =
    dir > 0
      ? Math.floor((nextPz + PLAYER_HALF_WIDTH_SUB - 1) / SUB)
      : Math.floor((nextPz - PLAYER_HALF_WIDTH_SUB) / SUB);
  const snappedPz =
    dir > 0
      ? edgeCell * SUB - PLAYER_HALF_WIDTH_SUB
      : (edgeCell + 1) * SUB + PLAYER_HALF_WIDTH_SUB;
  if (!overlapsSolid(state, state.px, state.py, snappedPz)) {
    state.pz = snappedPz;
  }
}

function checkWinCondition(state: GameState, events: SimEvent[]): boolean {
  const [goalX, goalY] = state.goal;
  const gx = Math.floor(state.px / SUB);
  const gy = Math.floor(state.py / SUB);
  if (gx === goalX && gy === goalY && state.grounded) {
    state.fsm = 'Win';
    state.grabbedGroupIndex = null;
    state.grabPullAxis = null;
    state.activeStep = null;
    events.push({ type: 'Win', moveCount: state.moveCount, parMoves: state.parMoves });
    return true;
  }
  return false;
}

/**
 * Tier 2a Counterweight Lever: standing on the top face of a switch cell pulls targetGroupId to targetDepth (3)
 * and safely ejects the player in +Z if the expanding block would intersect them — all in one atomic transaction.
 */
function checkSwitches(state: GameState, events: SimEvent[]): void {
  if (!state.grounded || state.switches.length === 0) return;
  const gx = Math.floor(state.px / SUB);
  const gyBelow = Math.floor(state.py / SUB) - 1;
  const gz = Math.floor(state.pz / SUB);
  if (gyBelow < 0) return;

  for (const sw of state.switches) {
    if (state.activatedSwitches.has(sw.id)) continue;
    if (sw.cell[0] === gx && sw.cell[1] === gyBelow) {
      // Must be standing on the switch's block
      const standingGi = getSolidBlockGroupIndex(state, gx, gyBelow, gz);
      const wallGi = getWallGroupIndex(state, sw.cell[0], sw.cell[1]);
      if (standingGi < 0 || standingGi !== wallGi) continue;

      const targetGroup = state.groups.find((g) => g.id === sw.targetGroupId);
      if (!targetGroup || targetGroup.fixed) continue;

      state.activatedSwitches.add(sw.id);
      if (targetGroup.depth !== sw.targetDepth) {
        targetGroup.depth = sw.targetDepth;
        state.moveCount++;
        state.geometryChangedThisTick = true;

        // Atomic SwitchEject: if player now overlaps the pulled target group, eject forward to depth + 1
        if (overlapsSolid(state, state.px, state.py, state.pz)) {
          const safeZ = Math.min(FLOOR_MAX_Z, targetGroup.depth + 1);
          state.pz = safeZ * SUB + HALF_SUB;
          // If no ground support after eject, player enters JumpDescend cleanly
          if (!hasGroundSupport(state, state.px, state.py, state.pz)) {
            state.grounded = false;
            state.fsm = 'JumpDescend';
          }
        }

        events.push({
          type: 'SwitchActivated',
          switchId: sw.id,
          targetGroupId: sw.targetGroupId,
        });
      }
    }
  }
}

function tryTriggerWarp(
  state: GameState,
  input: InputFrame,
  events: SimEvent[],
): boolean {
  if (
    state.warps.length === 0 ||
    !state.grounded ||
    state.warpCooldownTicks > 0 ||
    input.grabHeld ||
    input.moveZ >= 0
  ) {
    return false;
  }

  const gx = Math.floor(state.px / SUB);
  const gy = Math.floor(state.py / SUB);
  const gz = Math.floor(state.pz / SUB);

  for (const w of state.warps) {
    let destCell: readonly [number, number] | null = null;
    let srcCell: readonly [number, number] | null = null;
    if (w.cellA[0] === gx && w.cellA[1] === gy) {
      srcCell = w.cellA;
      destCell = w.cellB;
    } else if (w.cellB[0] === gx && w.cellB[1] === gy) {
      srcCell = w.cellB;
      destCell = w.cellA;
    }
    if (!srcCell || !destCell) continue;

    const srcGi = getWallGroupIndex(state, srcCell[0], srcCell[1]);
    const srcDepth = srcGi >= 0 ? state.groups[srcGi]!.depth : 0;
    const expectedSrcZ = Math.min(FLOOR_MAX_Z, srcDepth + 1);
    if (gz !== expectedSrcZ) continue;

    const destGi = getWallGroupIndex(state, destCell[0], destCell[1]);
    const destDepth = destGi >= 0 ? state.groups[destGi]!.depth : 0;
    const destZ = Math.min(FLOOR_MAX_Z, destDepth + 1);
    if (isSolidCell(state, destCell[0], destCell[1], destZ)) continue;

    // Teleport atomically and register a built-in exit lip virtualSupport if needed
    state.virtualSupports = [];
    if (destCell[1] > 0 && !isSolidCell(state, destCell[0], destCell[1] - 1, destZ)) {
      state.virtualSupports.push({ x: destCell[0], y: destCell[1] - 1, z: destZ });
    }
    state.px = destCell[0] * SUB + HALF_SUB;
    state.py = destCell[1] * SUB;
    state.pz = destZ * SUB + HALF_SUB;
    state.vy = 0;
    state.grounded = true;
    state.facingX = 0;
    state.facingZ = 1; // Emerge facing outward from the paired arch
    state.fsm = 'Idle';
    state.warpCooldownTicks = 24;
    state.moveCount++;
    state.geometryChangedThisTick = true;
    events.push({
      type: 'WarpUsed',
      pairIndex: w.pairIndex,
      toCell: [destCell[0], destCell[1], destZ],
    });
    return true;
  }

  return false;
}

function pruneStaleVirtualSupports(state: GameState): void {
  if (state.virtualSupports.length === 0) return;
  const gx = Math.floor(state.px / SUB);
  const gyBelow = Math.floor(state.py / SUB) - 1;
  const gz = Math.floor(state.pz / SUB);
  state.virtualSupports = state.virtualSupports.filter(
    (vs) => vs.x === gx && vs.y === gyBelow && vs.z === gz,
  );
}

function launchJump(state: GameState, events: SimEvent[]): void {
  state.vy = V0_JUMP_SUB;
  state.grounded = false;
  state.coyoteTicks = 0;
  state.jumpBufferTicks = 0;
  state.fsm = 'JumpAscend';
  events.push({ type: 'Jump' });
}

function tryStartPullOrPush(
  state: GameState,
  moveZ: -1 | 0 | 1,
  events: SimEvent[],
): void {
  if (moveZ === 0 || state.grabbedGroupIndex === null || !state.grabPullAxis) return;
  const gi = state.grabbedGroupIndex;
  const g = state.groups[gi]!;
  const [ax] = state.grabPullAxis;
  const isSideGrab = ax !== 0;

  const gx = Math.floor(state.px / SUB);
  const gy = Math.floor(state.py / SUB);
  const gz = Math.floor(state.pz / SUB);

  const deltaDepth: -1 | 1 = moveZ > 0 ? 1 : -1;
  const nextDepth = g.depth + deltaDepth;

  if (nextDepth < g.minDepth || nextDepth > g.maxDepth || nextDepth < 0 || nextDepth > MAX_PULL_DEPTH) {
    events.push({ type: 'BlockedBump' });
    return;
  }

  if (isSideGrab) {
    // Side pull/push: player stays at (gx, gy, gz); block depth changes by ±1.
    // Ensure the block remains reachable from gz (after move, gz <= nextDepth + 1 and gz >= 1).
    if (deltaDepth < 0 && gz > nextDepth + 1) {
      events.push({ type: 'BlockedBump' });
      return;
    }
    state.fsm = 'SideStep';
    state.activeStep = {
      kind: 'SideStep',
      groupIndex: gi,
      deltaDepth,
      startPx: state.px,
      startPy: state.py,
      startPz: state.pz,
      endPx: state.px,
      endPy: state.py,
      endPz: state.pz,
      ticksRemaining: SIDE_STEP_TICKS,
      totalTicks: SIDE_STEP_TICKS,
    };
    return;
  }

  // Front pull (+Z) or push (-Z): player steps along Z with the block face.
  const destGz = gz + deltaDepth;
  if (destGz < 1 || destGz > FLOOR_MAX_Z) {
    events.push({ type: 'BlockedBump' });
    return;
  }

  // When pulling (+1), player destination must be unoccupied and supported by floor/block below.
  // When pushing (-1), the block retreats out of destGz so check only non-target-group occupancy and support.
  if (deltaDepth > 0) {
    if (isSolidCell(state, gx, gy, destGz) || !cellHasSupport(state, gx, gy, destGz)) {
      events.push({ type: 'BlockedBump' });
      return;
    }
  } else {
    // Check support at destGz (after the pushed block retreats, could the block below be the same group? No, self-foot guard prevents grabbing underfoot group)
    if (!cellHasSupport(state, gx, gy, destGz)) {
      events.push({ type: 'BlockedBump' });
      return;
    }
    // Check if another solid block occupies (gx, gy, destGz)
    const occGi = getSolidBlockGroupIndex(state, gx, gy, destGz);
    if (occGi >= 0 && occGi !== gi) {
      events.push({ type: 'BlockedBump' });
      return;
    }
  }

  const kind = deltaDepth > 0 ? 'PullStep' : 'PushStep';
  const totalTicks = deltaDepth > 0 ? PULL_STEP_TICKS : PUSH_STEP_TICKS;
  state.fsm = kind;
  state.activeStep = {
    kind,
    groupIndex: gi,
    deltaDepth,
    startPx: state.px,
    startPy: state.py,
    startPz: state.pz,
    endPx: gx * SUB + HALF_SUB,
    endPy: state.py,
    endPz: destGz * SUB + HALF_SUB,
    ticksRemaining: totalTicks,
    totalTicks,
  };
}

/**
 * Advances the simulation by exactly one 60 Hz tick. Purely deterministic integer math.
 */
export function stepSimulation(state: GameState, input: InputFrame): SimEvent[] {
  const events: SimEvent[] = [];
  state.geometryChangedThisTick = false;
  state.tick++;

  if (state.fsm === 'Win') {
    return events;
  }

  if (state.grabDebounceTicks > 0) state.grabDebounceTicks--;
  if (state.footstepCooldown > 0) state.footstepCooldown--;
  if (state.warpCooldownTicks > 0) state.warpCooldownTicks--;
  if (!input.grabHeld) state.grabReleaseRequired = false;

  // 1. Active fixed-tick step animations (PullStep / PushStep / SideStep)
  if (state.activeStep !== null) {
    const step = state.activeStep;
    // Buffered jumps during PullStep/PushStep must NOT auto-release grab on completion
    step.ticksRemaining--;
    if (step.ticksRemaining <= 0) {
      const g = state.groups[step.groupIndex]!;
      g.depth = (g.depth + step.deltaDepth) as DepthLayer;
      state.px = step.endPx;
      state.py = step.endPy;
      state.pz = step.endPz;
      state.moveCount++;
      state.geometryChangedThisTick = true;
      state.activeStep = null;

      if (step.deltaDepth > 0) {
        events.push({ type: 'PullComplete', groupId: g.id, newDepth: g.depth });
      } else if (step.deltaDepth < 0) {
        events.push({ type: 'PushComplete', groupId: g.id, newDepth: g.depth });
      }

      // If player released GRAB mid-step, or side-pushed block out of reach, release cleanly
      const gzNow = Math.floor(state.pz / SUB);
      const outOfSideReach =
        state.grabPullAxis !== null && state.grabPullAxis[0] !== 0 && g.depth === 0 && gzNow > 1;
      if (!input.grabHeld || outOfSideReach) {
        state.grabbedGroupIndex = null;
        state.grabPullAxis = null;
        state.fsm = 'Idle';
        events.push({ type: 'GrabRelease' });
      } else {
        state.fsm = 'GrabIdle';
      }

      checkSwitches(state, events);
      checkWinCondition(state, events);
    }
    return events;
  }

  // 2. GrabIdle state (Hold-to-Grab: stays latched while grabHeld is true)
  if (state.fsm === 'GrabIdle') {
    // Auto-release if ground support lost
    if (!hasGroundSupport(state, state.px, state.py, state.pz)) {
      state.grabbedGroupIndex = null;
      state.grabPullAxis = null;
      state.grounded = false;
      state.coyoteTicks = COYOTE_TICKS;
      state.fsm = 'JumpDescend';
      events.push({ type: 'GrabRelease' });
      return events;
    }

    // Immediate release when GRAB is no longer held
    if (!input.grabHeld) {
      state.grabbedGroupIndex = null;
      state.grabPullAxis = null;
      state.grabDebounceTicks = GRAB_REENTRY_DEBOUNCE_TICKS;
      state.fsm = 'Idle';
      events.push({ type: 'GrabRelease' });
      return events;
    }

    // Fresh JumpPressed while holding GRAB: same-tick auto-release + Jump
    if (input.jumpPressed) {
      state.grabbedGroupIndex = null;
      state.grabPullAxis = null;
      state.grabDebounceTicks = 0;
      state.grabReleaseRequired = true;
      events.push({ type: 'GrabRelease' });
      launchJump(state, events);
      return events;
    }

    // Pull or Push along locked grabPullAxis
    if (input.moveZ !== 0) {
      tryStartPullOrPush(state, input.moveZ, events);
      return events;
    }

    // Simultaneous move + hold: steering laterally (or away from a side-grab) releases smoothly into Walk
    // so you can hold GRAB while sliding along the puzzle to grab the next block!
    const wantsLateralReposition =
      input.moveX !== 0 &&
      (state.grabPullAxis === null ||
        state.grabPullAxis[0] === 0 ||
        input.moveX === -state.grabPullAxis[0]);
    if (wantsLateralReposition) {
      state.grabbedGroupIndex = null;
      state.grabPullAxis = null;
      state.fsm = 'Walk';
      events.push({ type: 'GrabRelease' });
      // Fall through to free movement below so movement starts immediately on the same tick!
    } else {
      return events;
    }
  }

  // 3. Free movement / airborne states (Idle, Walk, JumpAscend, JumpDescend)
  if (input.jumpPressed) {
    state.jumpBufferTicks = JUMP_BUFFER_TICKS;
  } else if (state.jumpBufferTicks > 0) {
    state.jumpBufferTicks--;
  }

  // Hold-to-Grab auto-latch when grounded and touching a grabbable block
  // Allows simultaneous move + hold: only latches when not actively sliding away horizontally.
  if (
    input.grabHeld &&
    !state.grabReleaseRequired &&
    state.grounded &&
    state.grabDebounceTicks === 0
  ) {
    const target = findGrabTarget(state);
    if (target) {
      const slidingLaterally =
        input.moveX !== 0 && (!target.isSideGrab || input.moveX !== target.axis[0]);
      if (!slidingLaterally) {
        const gx = Math.floor(state.px / SUB);
        const gz = Math.floor(state.pz / SUB);
        state.px = gx * SUB + HALF_SUB;
        state.pz = gz * SUB + HALF_SUB;
        state.facingX = target.axis[0];
        state.facingZ = target.axis[1];
        state.grabbedGroupIndex = target.groupIndex;
        state.grabPullAxis = target.axis;
        state.jumpBufferTicks = 0;
        state.fsm = 'GrabIdle';
        events.push({ type: 'GrabLatch', groupId: target.groupId });
        if (input.moveZ !== 0) {
          tryStartPullOrPush(state, input.moveZ, events);
        }
        return events;
      }
    }
  }

  // Check Conduit Arch (Warp) entry when pressing Up into a glowing portal arch
  if (tryTriggerWarp(state, input, events)) {
    checkSwitches(state, events);
    checkWinCondition(state, events);
    return events;
  }

  // Jump execution (grounded or coyote)
  if (state.jumpBufferTicks > 0 && (state.grounded || state.coyoteTicks > 0)) {
    launchJump(state, events);
  }

  // Horizontal movement
  const speed = state.grounded ? V_WALK_SUB : V_AIR_SUB;
  const dx = input.moveX * speed;
  const dz = input.moveZ * speed;

  if (input.moveX !== 0 || input.moveZ !== 0) {
    // Prioritize Z facing if moving straight toward/away from wall, else X
    if (input.moveZ !== 0) {
      state.facingX = 0;
      state.facingZ = input.moveZ;
    } else if (input.moveX !== 0) {
      state.facingX = input.moveX;
      state.facingZ = 0;
    }
  }

  tryMoveAxisX(state, dx);
  tryMoveAxisZ(state, dz);

  // Ground support / coyote update
  if (state.grounded) {
    if (!hasGroundSupport(state, state.px, state.py, state.pz)) {
      state.grounded = false;
      state.coyoteTicks = COYOTE_TICKS;
      state.fsm = 'JumpDescend';
    } else {
      state.coyoteTicks = 0;
      if (dx !== 0 || dz !== 0) {
        state.fsm = 'Walk';
        if (state.footstepCooldown <= 0) {
          events.push({ type: 'Footstep' });
          state.footstepCooldown = 14;
        }
      } else {
        state.fsm = 'Idle';
      }
    }
  } else {
    if (state.coyoteTicks > 0) state.coyoteTicks--;

    // Vertical Euler-compensated integration (exact integer arithmetic)
    const grav = state.vy > 0 ? G_UP_SUB : G_DOWN_SUB;
    state.vy = Math.max(-V_MAX_FALL_SUB, state.vy - grav);
    const nextPy = state.py + state.vy;

    if (state.vy >= 0) {
      // Ascending: check ceiling collision
      if (overlapsSolid(state, state.px, nextPy, state.pz)) {
        const headCell = Math.floor((nextPy + PLAYER_HEIGHT_SUB - 1) / SUB);
        state.py = headCell * SUB - PLAYER_HEIGHT_SUB;
        state.vy = 0;
        state.fsm = 'JumpDescend';
      } else {
        state.py = nextPy;
        state.fsm = state.vy > 0 ? 'JumpAscend' : 'JumpDescend';
      }
    } else {
      // Descending: check landing on floor or block top
      if (overlapsSolid(state, state.px, nextPy, state.pz)) {
        const landCellY = Math.floor(nextPy / SUB) + 1;
        state.py = landCellY * SUB;
        state.vy = 0;
        state.grounded = true;
        state.coyoteTicks = 0;
        state.fsm = dx !== 0 || dz !== 0 ? 'Walk' : 'Idle';
        events.push({ type: 'Land' });
      } else {
        state.py = nextPy;
        state.fsm = 'JumpDescend';
      }
    }
  }

  pruneStaleVirtualSupports(state);
  checkSwitches(state, events);
  checkWinCondition(state, events);
  return events;
}
