// Pure headless canonical BFS solver + cheese-audit validator — ZERO DOM, Three.js, or Capacitor imports.

import { FLOOR_MAX_Z, MAX_MOVABLE_GROUPS, MAX_PULL_DEPTH } from './constants.ts';
import type { DepthLayer, LevelData, WarpSpec } from './types.ts';

export interface SolverAction {
  readonly kind: 'pull' | 'push' | 'side-pull' | 'side-push' | 'switch';
  readonly groupId: number;
  readonly targetDepth: DepthLayer;
  readonly fromCell: readonly [number, number, number];
}

export interface SolveResult {
  readonly solvable: boolean;
  readonly minMoves: number;
  readonly solution: ReadonlyArray<SolverAction>;
  readonly statesExplored: number;
  readonly pushCount: number;
  readonly sidePullCount: number;
  readonly switchCount: number;
  readonly switchBypassCheese: boolean;
  readonly warpBypassCheese: boolean;
  readonly errors: ReadonlyArray<string>;
}

interface SolverGrid {
  readonly width: number;
  readonly height: number;
  readonly wallGroupIdx: Int8Array;
  readonly groupFixed: boolean[];
  readonly groupIds: number[];
  readonly minDepths: number[];
  readonly maxDepths: number[];
}

function buildSolverGrid(level: LevelData): SolverGrid {
  const wallGroupIdx = new Int8Array(level.width * level.height);
  wallGroupIdx.fill(-1);
  for (let gi = 0; gi < level.groups.length; gi++) {
    const g = level.groups[gi]!;
    for (const [cx, cy] of g.cells) {
      wallGroupIdx[cy * level.width + cx] = gi;
    }
  }
  return {
    width: level.width,
    height: level.height,
    wallGroupIdx,
    groupFixed: level.groups.map((g) => g.fixed),
    groupIds: level.groups.map((g) => g.id),
    minDepths: level.groups.map((g) => g.minDepth),
    maxDepths: level.groups.map((g) => g.maxDepth),
  };
}

function cellIndex(x: number, y: number, z: number, width: number, height: number): number {
  return (z * height + y) * width + x;
}

function isSolid(grid: SolverGrid, depths: Uint8Array, gx: number, gy: number, gz: number): boolean {
  if (gx < 0 || gx >= grid.width) return true;
  if (gz <= 0 || gz > FLOOR_MAX_Z) return true;
  if (gy < 0) return true;
  if (gy >= grid.height) return false;
  const gi = grid.wallGroupIdx[gy * grid.width + gx]!;
  if (gi < 0) return false;
  return gz <= depths[gi]!;
}

function isStandable(grid: SolverGrid, depths: Uint8Array, gx: number, gy: number, gz: number): boolean {
  if (gx < 0 || gx >= grid.width || gy < 0 || gy > grid.height || gz < 1 || gz > FLOOR_MAX_Z) {
    return false;
  }
  return !isSolid(grid, depths, gx, gy, gz) && isSolid(grid, depths, gx, gy - 1, gz);
}

/**
 * Flood-fills all standing cells reachable from startCell under the exact physics envelope:
 * - Walk ±1 in X or Z at same Y
 * - Climb Δy = +1 onto adjacent supported cell (or 1-block flat gap dx = ±2 / dz = ±2 since v_air = 3.20 < 2-gap)
 * - Drop any Δy < 0 onto adjacent or 1-block-gap supported cell
 */
function computeReachableCells(
  grid: SolverGrid,
  depths: Uint8Array,
  startX: number,
  startY: number,
  startZ: number,
  warps: ReadonlyArray<WarpSpec> = [],
): { visited: Uint8Array; cells: Array<readonly [number, number, number]>; minCellKey: number } {
  const hPlus = grid.height + 1;
  const total = grid.width * hPlus * (FLOOR_MAX_Z + 1);
  const visited = new Uint8Array(total);
  const cells: Array<readonly [number, number, number]> = [];

  // Allow starting on a warp exit lip even if no block sits underneath it
  const startIsWarpExit = warps.some((w) => {
    for (const c of [w.cellA, w.cellB]) {
      if (c[0] === startX && c[1] === startY) {
        const gi = grid.wallGroupIdx[c[1] * grid.width + c[0]]!;
        const d = gi >= 0 ? depths[gi]! : 0;
        if (startZ === Math.min(FLOOR_MAX_Z, d + 1)) return true;
      }
    }
    return false;
  });

  if (!startIsWarpExit && !isStandable(grid, depths, startX, startY, startZ)) {
    // Drop straight down if spawned/ejected in air
    let sy = startY;
    while (sy > 0 && !isSolid(grid, depths, startX, sy - 1, startZ)) sy--;
    startY = sy;
  }

  const queue: number[] = [];
  const startIdx = cellIndex(startX, startY, startZ, grid.width, hPlus);
  visited[startIdx] = 1;
  queue.push(startX, startY, startZ);
  let minCellKey = startIdx;

  const dirs4: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  let head = 0;
  while (head < queue.length) {
    const x = queue[head++]!;
    const y = queue[head++]!;
    const z = queue[head++]!;
    cells.push([x, y, z]);
    const curKey = cellIndex(x, y, z, grid.width, hPlus);
    if (curKey < minCellKey) minCellKey = curKey;

    const enqueue = (nx: number, ny: number, nz: number, allowExitLip = false): void => {
      if (nx < 0 || nx >= grid.width || ny < 0 || ny > grid.height || nz < 1 || nz > FLOOR_MAX_Z) return;
      const idx = cellIndex(nx, ny, nz, grid.width, hPlus);
      if (visited[idx]) return;
      if (allowExitLip) {
        if (isSolid(grid, depths, nx, ny, nz)) return;
      } else if (!isStandable(grid, depths, nx, ny, nz)) {
        return;
      }
      visited[idx] = 1;
      queue.push(nx, ny, nz);
    };

    // 0. Paired Conduit Arch (Warp) traversal with built-in exit lip support
    if (warps.length > 0 && y < grid.height) {
      for (let wi = 0; wi < warps.length; wi++) {
        const w = warps[wi]!;
        let src: readonly [number, number] | null = null;
        let dst: readonly [number, number] | null = null;
        if (w.cellA[0] === x && w.cellA[1] === y) {
          src = w.cellA;
          dst = w.cellB;
        } else if (w.cellB[0] === x && w.cellB[1] === y) {
          src = w.cellB;
          dst = w.cellA;
        }
        if (!src || !dst) continue;
        const srcGi = grid.wallGroupIdx[src[1] * grid.width + src[0]]!;
        const srcD = srcGi >= 0 ? depths[srcGi]! : 0;
        if (z !== Math.min(FLOOR_MAX_Z, srcD + 1)) continue;
        const dstGi = grid.wallGroupIdx[dst[1] * grid.width + dst[0]]!;
        const dstD = dstGi >= 0 ? depths[dstGi]! : 0;
        const dstZ = Math.min(FLOOR_MAX_Z, dstD + 1);
        enqueue(dst[0], dst[1], dstZ, true);
      }
    }

    for (const [dx, dz] of dirs4) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nx >= grid.width || nz < 1 || nz > FLOOR_MAX_Z) continue;

      // 1. Flat step (Δy = 0)
      if (!isSolid(grid, depths, nx, y, nz)) {
        if (isSolid(grid, depths, nx, y - 1, nz)) {
          enqueue(nx, y, nz);
        } else {
          // Drop off ledge
          let dy = y - 1;
          while (dy > 0 && !isSolid(grid, depths, nx, dy - 1, nz)) dy--;
          enqueue(nx, dy, nz);

          // 1-block flat gap jump (dx = ±2 or dz = ±2) — valid under v_air = 3.20 blk/s (reach ~1.81 blk < 2.0 edge gap)
          const gx2 = x + dx * 2;
          const gz2 = z + dz * 2;
          if (
            gx2 >= 0 &&
            gx2 < grid.width &&
            gz2 >= 1 &&
            gz2 <= FLOOR_MAX_Z &&
            !isSolid(grid, depths, gx2, y, gz2) &&
            !isSolid(grid, depths, nx, y + 1, nz)
          ) {
            if (isSolid(grid, depths, gx2, y - 1, gz2)) {
              enqueue(gx2, y, gz2);
            } else {
              let dy2 = y - 1;
              while (dy2 > 0 && !isSolid(grid, depths, gx2, dy2 - 1, gz2)) dy2--;
              enqueue(gx2, dy2, gz2);
            }
          }
        }
      }

      // 2. Step/jump up Δy = +1 onto adjacent block
      if (
        y + 1 <= grid.height &&
        !isSolid(grid, depths, x, y + 1, z) &&
        !isSolid(grid, depths, nx, y + 1, nz) &&
        isSolid(grid, depths, nx, y, nz)
      ) {
        enqueue(nx, y + 1, nz);
      }
    }
  }

  return { visited, cells, minCellKey };
}

function encodeStateKey(depths: Uint8Array, swMask: number, minCellKey: number): string {
  let s = '';
  for (let i = 0; i < depths.length; i++) s += depths[i]!.toString(16);
  return `${s}|${swMask}|${minCellKey}`;
}

export function solveLevelBfs(level: LevelData, maxStates = 80000): SolveResult {
  const errors: string[] = [];
  const movableCount = level.groups.filter((g) => !g.fixed).length;
  if (movableCount > MAX_MOVABLE_GROUPS) {
    errors.push(`Movable groups (${movableCount}) exceed cap (${MAX_MOVABLE_GROUPS}).`);
  }

  const grid = buildSolverGrid(level);
  const initDepths = new Uint8Array(level.groups.map((g) => g.initialDepth));
  const [sx, sy, sz] = level.spawn;
  const [goalX, goalY] = level.goal;

  interface Node {
    depths: Uint8Array;
    swMask: number;
    px: number;
    py: number;
    pz: number;
    parent: number;
    action: SolverAction | null;
    moves: number;
  }

  const warps = level.warps ?? [];
  const startReach = computeReachableCells(grid, initDepths, sx, sy, sz, warps);
  const visitedStates = new Set<string>();
  const nodes: Node[] = [
    {
      depths: initDepths,
      swMask: 0,
      px: sx,
      py: sy,
      pz: sz,
      parent: -1,
      action: null,
      moves: 0,
    },
  ];
  visitedStates.add(encodeStateKey(initDepths, 0, startReach.minCellKey));

  const reconstruct = (idx: number): SolverAction[] => {
    const path: SolverAction[] = [];
    let cur = idx;
    while (cur >= 0) {
      const n = nodes[cur]!;
      if (n.action) path.push(n.action);
      cur = n.parent;
    }
    return path.reverse();
  };

  let head = 0;
  let solvedNodeIdx = -1;

  while (head < nodes.length && nodes.length <= maxStates) {
    const nodeIdx = head++;
    const node = nodes[nodeIdx]!;
    const reach =
      nodeIdx === 0
        ? startReach
        : computeReachableCells(grid, node.depths, node.px, node.py, node.pz, warps);

    // Check goal reached
    for (const [cx, cy] of reach.cells) {
      if (cx === goalX && cy === goalY) {
        solvedNodeIdx = nodeIdx;
        break;
      }
    }
    if (solvedNodeIdx >= 0) break;

    // 1. Check Counterweight Levers reachable from this region
    for (let si = 0; si < level.switches.length; si++) {
      if ((node.swMask & (1 << si)) !== 0) continue;
      const sw = level.switches[si]!;
      const [swX, swY] = sw.cell;
      const standingOnSwitch = reach.cells.find(([cx, cy]) => cx === swX && cy === swY + 1);
      if (!standingOnSwitch) continue;

      const targetGi = level.groups.findIndex((g) => g.id === sw.targetGroupId);
      if (targetGi < 0 || grid.groupFixed[targetGi]) continue;

      const nextDepths = new Uint8Array(node.depths);
      nextDepths[targetGi] = sw.targetDepth;
      const nextMask = node.swMask | (1 << si);
      let [nx, ny, nz] = standingOnSwitch;
      if (isSolid(grid, nextDepths, nx, ny, nz)) {
        nz = Math.min(FLOOR_MAX_Z, sw.targetDepth + 1);
      }
      const nextReach = computeReachableCells(grid, nextDepths, nx, ny, nz, warps);
      const key = encodeStateKey(nextDepths, nextMask, nextReach.minCellKey);
      if (!visitedStates.has(key)) {
        visitedStates.add(key);
        nodes.push({
          depths: nextDepths,
          swMask: nextMask,
          px: nx,
          py: ny,
          pz: nz,
          parent: nodeIdx,
          action: {
            kind: 'switch',
            groupId: sw.targetGroupId,
            targetDepth: sw.targetDepth,
            fromCell: standingOnSwitch,
          },
          moves: node.moves + 1,
        });
      }
    }

    // 2. Enumerate Front Pull/Push and Side Pull/Push from every reachable cell
    for (const [cx, cy, cz] of reach.cells) {
      if (cy >= grid.height) continue;
      const underGi =
        cy > 0 ? grid.wallGroupIdx[(cy - 1) * grid.width + cx]! : -1;
      const standingGroupId =
        underGi >= 0 && cz <= node.depths[underGi]! ? grid.groupIds[underGi]! : null;

      // Front grab at (cx, cy, cz - 1) or flush wall z = 0 when cz === 1
      let frontGi = -1;
      const wallGi = grid.wallGroupIdx[cy * grid.width + cx]!;
      if (wallGi >= 0) {
        if (cz === 1 && node.depths[wallGi]! === 0) {
          frontGi = wallGi;
        } else if (cz - 1 >= 1 && cz - 1 === node.depths[wallGi]!) {
          frontGi = wallGi;
        }
      }

      if (frontGi >= 0 && !grid.groupFixed[frontGi] && grid.groupIds[frontGi] !== standingGroupId) {
        const curD = node.depths[frontGi]!;
        // Pull (+1)
        if (
          curD < grid.maxDepths[frontGi]! &&
          curD < MAX_PULL_DEPTH &&
          cz + 1 <= FLOOR_MAX_Z &&
          !isSolid(grid, node.depths, cx, cy, cz + 1) &&
          isSolid(grid, node.depths, cx, cy - 1, cz + 1)
        ) {
          const nextDepths = new Uint8Array(node.depths);
          nextDepths[frontGi] = curD + 1;
          const nextReach = computeReachableCells(grid, nextDepths, cx, cy, cz + 1, warps);
          const key = encodeStateKey(nextDepths, node.swMask, nextReach.minCellKey);
          if (!visitedStates.has(key)) {
            visitedStates.add(key);
            nodes.push({
              depths: nextDepths,
              swMask: node.swMask,
              px: cx,
              py: cy,
              pz: cz + 1,
              parent: nodeIdx,
              action: {
                kind: 'pull',
                groupId: grid.groupIds[frontGi]!,
                targetDepth: (curD + 1) as DepthLayer,
                fromCell: [cx, cy, cz],
              },
              moves: node.moves + 1,
            });
          }
        }
        // Push (-1)
        if (
          curD > grid.minDepths[frontGi]! &&
          curD > 0 &&
          cz - 1 >= 1 &&
          isSolid(grid, node.depths, cx, cy - 1, cz - 1)
        ) {
          const nextDepths = new Uint8Array(node.depths);
          nextDepths[frontGi] = curD - 1;
          if (!isSolid(grid, nextDepths, cx, cy, cz - 1)) {
            const nextReach = computeReachableCells(grid, nextDepths, cx, cy, cz - 1, warps);
            const key = encodeStateKey(nextDepths, node.swMask, nextReach.minCellKey);
            if (!visitedStates.has(key)) {
              visitedStates.add(key);
              nodes.push({
                depths: nextDepths,
                swMask: node.swMask,
                px: cx,
                py: cy,
                pz: cz - 1,
                parent: nodeIdx,
                action: {
                  kind: 'push',
                  groupId: grid.groupIds[frontGi]!,
                  targetDepth: (curD - 1) as DepthLayer,
                  fromCell: [cx, cy, cz],
                },
                moves: node.moves + 1,
              });
            }
          }
        }
      }

      // Side grab at (cx ± 1, cy, cz)
      for (const sdx of [-1, 1] as const) {
        const sx2 = cx + sdx;
        if (sx2 < 0 || sx2 >= grid.width) continue;
        const sideGi = grid.wallGroupIdx[cy * grid.width + sx2]!;
        if (
          sideGi < 0 ||
          grid.groupFixed[sideGi] ||
          grid.groupIds[sideGi] === standingGroupId ||
          cz > node.depths[sideGi]!
        ) {
          continue;
        }
        const curD = node.depths[sideGi]!;
        // Side-pull (+1)
        if (curD < grid.maxDepths[sideGi]! && curD < MAX_PULL_DEPTH) {
          const nextDepths = new Uint8Array(node.depths);
          nextDepths[sideGi] = curD + 1;
          const nextReach = computeReachableCells(grid, nextDepths, cx, cy, cz, warps);
          const key = encodeStateKey(nextDepths, node.swMask, nextReach.minCellKey);
          if (!visitedStates.has(key)) {
            visitedStates.add(key);
            nodes.push({
              depths: nextDepths,
              swMask: node.swMask,
              px: cx,
              py: cy,
              pz: cz,
              parent: nodeIdx,
              action: {
                kind: 'side-pull',
                groupId: grid.groupIds[sideGi]!,
                targetDepth: (curD + 1) as DepthLayer,
                fromCell: [cx, cy, cz],
              },
              moves: node.moves + 1,
            });
          }
        }
        // Side-push (-1)
        if (curD > grid.minDepths[sideGi]! && curD > 0 && cz <= curD) {
          const nextDepths = new Uint8Array(node.depths);
          nextDepths[sideGi] = curD - 1;
          const nextReach = computeReachableCells(grid, nextDepths, cx, cy, cz, warps);
          const key = encodeStateKey(nextDepths, node.swMask, nextReach.minCellKey);
          if (!visitedStates.has(key)) {
            visitedStates.add(key);
            nodes.push({
              depths: nextDepths,
              swMask: node.swMask,
              px: cx,
              py: cy,
              pz: cz,
              parent: nodeIdx,
              action: {
                kind: 'side-push',
                groupId: grid.groupIds[sideGi]!,
                targetDepth: (curD - 1) as DepthLayer,
                fromCell: [cx, cy, cz],
              },
              moves: node.moves + 1,
            });
          }
        }
      }
    }
  }

  if (solvedNodeIdx < 0) {
    errors.push(`Level "${level.id}" is UNSOLVABLE (explored ${nodes.length} states).`);
    return {
      solvable: false,
      minMoves: -1,
      solution: [],
      statesExplored: nodes.length,
      pushCount: 0,
      sidePullCount: 0,
      switchCount: 0,
      switchBypassCheese: false,
      warpBypassCheese: false,
      errors,
    };
  }

  const solution = reconstruct(solvedNodeIdx);
  const minMoves = solution.length;
  const pushCount = solution.filter((a) => a.kind === 'push' || a.kind === 'side-push').length;
  const sidePullCount = solution.filter((a) => a.kind === 'side-pull' || a.kind === 'side-push').length;
  const switchCount = solution.filter((a) => a.kind === 'switch').length;

  if (minMoves < 3) {
    errors.push(`Level "${level.id}" failed cheese audit: minMoves (${minMoves}) < 3.`);
  }

  const usedSwitch = switchCount > 0;
  const switchBypassCheese = level.switches.length > 0 && !usedSwitch;
  if (switchBypassCheese) {
    errors.push(`Level "${level.id}" has switches that are bypassed by optimal solution (cheese).`);
  }

  // Warp-bypass cheese check: if level defines Conduit Arches, verify it is NOT solvable in <= minMoves without warps
  let warpBypassCheese = false;
  if (warps.length > 0) {
    const noWarpRes = solveLevelBfs({ ...level, warps: [] }, Math.min(maxStates, 3000));
    if (noWarpRes.solvable && noWarpRes.minMoves <= minMoves) {
      warpBypassCheese = true;
      errors.push(`Level "${level.id}" has Conduit Arches that are bypassed by optimal solution (cheese).`);
    }
  }

  return {
    solvable: true,
    minMoves,
    solution,
    statesExplored: nodes.length,
    pushCount,
    sidePullCount,
    switchCount,
    switchBypassCheese,
    warpBypassCheese,
    errors,
  };
}
