// Pure headless collision & occupancy queries — ZERO DOM, Three.js, or Capacitor imports.

import {
  FLOOR_MAX_Z,
  PLAYER_HALF_WIDTH_SUB,
  PLAYER_HEIGHT_SUB,
  SUB,
} from './constants.ts';
import type { BlockGroup, CardinalDir, GameState } from './types.ts';

export function buildWallGroups(
  width: number,
  height: number,
  groups: ReadonlyArray<Pick<BlockGroup, 'cells'>>,
): Int8Array {
  const wall = new Int8Array(width * height);
  wall.fill(-1);
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]!;
    for (const [cx, cy] of g.cells) {
      if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
        wall[cy * width + cx] = gi;
      }
    }
  }
  return wall;
}

export function getWallGroupIndex(state: GameState, gx: number, gy: number): number {
  if (gx < 0 || gx >= state.width || gy < 0 || gy >= state.height) return -1;
  return state.wallGroups[gy * state.width + gx] ?? -1;
}

/**
 * Solid volume rule: a block group at (gx, gy) with depth d occupies 1 <= gz <= d.
 * When d === 0, its solid volume is empty (flush with z = 0 wall, found via wallGroups).
 */
export function getSolidBlockGroupIndex(
  state: GameState,
  gx: number,
  gy: number,
  gz: number,
): number {
  if (gz < 1) return -1;
  const gi = getWallGroupIndex(state, gx, gy);
  if (gi < 0) return -1;
  const g = state.groups[gi];
  if (!g) return -1;
  return gz <= g.depth ? gi : -1;
}

export function isVirtualSupport(state: GameState, gx: number, gy: number, gz: number): boolean {
  for (let i = 0; i < state.virtualSupports.length; i++) {
    const vs = state.virtualSupports[i]!;
    if (vs.x === gx && vs.y === gy && vs.z === gz) return true;
  }
  return false;
}

/**
 * Returns true if integer cell (gx, gy, gz) is solid for player AABB collision.
 */
export function isSolidCell(state: GameState, gx: number, gy: number, gz: number): boolean {
  // Out-of-bounds walls keep player inside the play diorama
  if (gx < 0 || gx >= state.width) return true;
  if (gz <= 0 || gz > FLOOR_MAX_Z) return true;
  // Ground floor apron at y < 0
  if (gy < 0) return true;
  // Virtual support (v1.1 warp exit lip hook)
  if (isVirtualSupport(state, gx, gy, gz)) return true;
  // Pulled block solid volume (1 <= gz <= d)
  return getSolidBlockGroupIndex(state, gx, gy, gz) >= 0;
}

/**
 * Checks whether the player AABB centered horizontally at (px, pz) with feet at py overlaps any solid cell.
 */
export function overlapsSolid(state: GameState, px: number, py: number, pz: number): boolean {
  const minX = Math.floor((px - PLAYER_HALF_WIDTH_SUB) / SUB);
  const maxX = Math.floor((px + PLAYER_HALF_WIDTH_SUB - 1) / SUB);
  const minZ = Math.floor((pz - PLAYER_HALF_WIDTH_SUB) / SUB);
  const maxZ = Math.floor((pz + PLAYER_HALF_WIDTH_SUB - 1) / SUB);
  const minY = Math.floor(py / SUB);
  const maxY = Math.floor((py + PLAYER_HEIGHT_SUB - 1) / SUB);

  for (let gx = minX; gx <= maxX; gx++) {
    for (let gz = minZ; gz <= maxZ; gz++) {
      for (let gy = minY; gy <= maxY; gy++) {
        if (isSolidCell(state, gx, gy, gz)) return true;
      }
    }
  }
  return false;
}

/**
 * Checks if there is solid floor support directly beneath feet at py (must be aligned or within 1 sub-unit).
 */
export function hasGroundSupport(state: GameState, px: number, py: number, pz: number): boolean {
  if (py % SUB !== 0) return false;
  const gyBelow = Math.floor(py / SUB) - 1;
  const minX = Math.floor((px - PLAYER_HALF_WIDTH_SUB) / SUB);
  const maxX = Math.floor((px + PLAYER_HALF_WIDTH_SUB - 1) / SUB);
  const minZ = Math.floor((pz - PLAYER_HALF_WIDTH_SUB) / SUB);
  const maxZ = Math.floor((pz + PLAYER_HALF_WIDTH_SUB - 1) / SUB);

  for (let gx = minX; gx <= maxX; gx++) {
    for (let gz = minZ; gz <= maxZ; gz++) {
      if (isSolidCell(state, gx, gyBelow, gz)) return true;
    }
  }
  return false;
}

/**
 * Returns the BlockGroup.id directly underfoot at player's cell center, or null if standing on ground/air.
 * Used to enforce the self-foot grab guard.
 */
export function getStandingOnGroupId(state: GameState): number | null {
  if (!state.grounded || state.py % SUB !== 0) return null;
  const gx = Math.floor(state.px / SUB);
  const gy = Math.floor(state.py / SUB) - 1;
  const gz = Math.floor(state.pz / SUB);
  if (gy < 0) return null;
  const gi = getSolidBlockGroupIndex(state, gx, gy, gz);
  return gi >= 0 ? state.groups[gi]!.id : null;
}

export interface GrabTarget {
  readonly groupIndex: number;
  readonly groupId: number;
  readonly axis: CardinalDir;
  readonly isSideGrab: boolean;
}

/**
 * Finds a grabbable block group adjacent to the player's current cell along facing direction
 * (falling back to wall-facing [0, -1] if facing side/away has no block).
 * Supports flush z = 0 wall faces via wallGroups[x, y].
 */
export function findGrabTarget(state: GameState): GrabTarget | null {
  if (!state.grounded) return null;
  const gx = Math.floor(state.px / SUB);
  const gy = Math.floor(state.py / SUB);
  const gz = Math.floor(state.pz / SUB);
  const standingGroupId = getStandingOnGroupId(state);

  const candidates: CardinalDir[] = [];
  if (state.facingX !== 0 || state.facingZ !== 0) {
    candidates.push([state.facingX, state.facingZ] as CardinalDir);
  }
  // Always allow grabbing the wall/block straight ahead (-Z) if primary facing didn't find one
  if (state.facingX !== 0 || state.facingZ !== -1) {
    candidates.push([0, -1]);
  }

  for (const axis of candidates) {
    const [ax, az] = axis;
    const tx = gx + ax;
    const tz = gz + az;

    let gi = -1;
    if (ax === 0 && az === -1) {
      // Front grab: either solid block at gz - 1, OR flush z = 0 wall face when gz === 1
      if (tz >= 1) {
        gi = getSolidBlockGroupIndex(state, tx, gy, tz);
      } else if (tz === 0) {
        const wallGi = getWallGroupIndex(state, tx, gy);
        if (wallGi >= 0 && state.groups[wallGi]!.depth === 0) {
          gi = wallGi;
        }
      }
    } else if (ax !== 0 && az === 0) {
      // Side grab: block at (gx + ax, gy, gz)
      gi = getSolidBlockGroupIndex(state, tx, gy, gz);
    }

    if (gi >= 0) {
      const g = state.groups[gi]!;
      if (!g.fixed && g.id !== standingGroupId) {
        return {
          groupIndex: gi,
          groupId: g.id,
          axis,
          isSideGrab: ax !== 0,
        };
      }
    }
  }

  return null;
}

/**
 * Checks whether a cell (gx, gy, gz) has solid support underneath it (gy - 1).
 */
export function cellHasSupport(state: GameState, gx: number, gy: number, gz: number): boolean {
  return isSolidCell(state, gx, gy - 1, gz);
}
