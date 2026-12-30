// Pure headless ASCII level loader — ZERO DOM, Three.js, or Capacitor imports.

import { FIXED_GROUP_ID, MAX_MOVABLE_GROUPS, MAX_PULL_DEPTH } from './constants.ts';
import type { DepthLayer, LevelData, SwitchSpec, WarpSpec } from './types.ts';

export interface AsciiLevelSpec {
  readonly id: string;
  readonly title: string;
  readonly parMoves: number;
  /** Rows from TOP (y = height - 1) down to BOTTOM (y = 0). */
  readonly grid: ReadonlyArray<string>;
  readonly spawn?: readonly [number, number, number];
  readonly goal?: readonly [number, number];
  /** Optional initial depths keyed by group id (0..11 or 15 for fixed). Default: 0 for movable, 1 for fixed. */
  readonly initialDepths?: Readonly<Record<number, DepthLayer>>;
  /** Optional color overrides (0..5) keyed by group id. */
  readonly colors?: Readonly<Record<number, number>>;
  readonly switches?: ReadonlyArray<SwitchSpec>;
  readonly warps?: ReadonlyArray<WarpSpec>;
}

function charToGroupId(ch: string): number | null {
  if (ch === '.' || ch === ' ' || ch === 'G') return null;
  if (ch === '#') return FIXED_GROUP_ID;
  if (ch >= '0' && ch <= '9') return ch.charCodeAt(0) - 48;
  if (ch === 'A' || ch === 'a') return 10;
  if (ch === 'B' || ch === 'b') return 11;
  throw new Error(`Invalid ASCII level cell char: "${ch}"`);
}

export function parseAsciiLevel(spec: AsciiLevelSpec): LevelData {
  if (spec.grid.length === 0) {
    throw new Error(`Level "${spec.id}": empty grid`);
  }
  const height = spec.grid.length;
  const width = spec.grid[0]!.length;
  if (width === 0) {
    throw new Error(`Level "${spec.id}": zero-width grid`);
  }

  const cellMap = new Map<number, Array<readonly [number, number]>>();
  let detectedGoal: readonly [number, number] | null = spec.goal ?? null;

  for (let rowIdx = 0; rowIdx < height; rowIdx++) {
    const row = spec.grid[rowIdx]!;
    if (row.length !== width) {
      throw new Error(`Level "${spec.id}": row ${rowIdx} width ${row.length} !== ${width}`);
    }
    const y = height - 1 - rowIdx; // Top row in ASCII is highest y
    for (let x = 0; x < width; x++) {
      const ch = row[x]!;
      if (ch === 'G') {
        detectedGoal = [x, y];
        continue;
      }
      const gid = charToGroupId(ch);
      if (gid === null) continue;
      let list = cellMap.get(gid);
      if (!list) {
        list = [];
        cellMap.set(gid, list);
      }
      list.push([x, y]);
    }
  }

  if (!detectedGoal) {
    throw new Error(`Level "${spec.id}": missing goal ("G" or explicit goal coord)`);
  }

  const movableIds = Array.from(cellMap.keys())
    .filter((id) => id !== FIXED_GROUP_ID)
    .sort((a, b) => a - b);

  if (movableIds.length > MAX_MOVABLE_GROUPS) {
    throw new Error(
      `Level "${spec.id}": movable group count ${movableIds.length} exceeds cap ${MAX_MOVABLE_GROUPS}`,
    );
  }

  const groups: Array<{
    readonly id: number;
    readonly colorIndex: number;
    readonly fixed: boolean;
    readonly cells: ReadonlyArray<readonly [number, number]>;
    readonly initialDepth: DepthLayer;
    readonly minDepth: DepthLayer;
    readonly maxDepth: DepthLayer;
  }> = [];

  for (const id of movableIds) {
    const cells = cellMap.get(id)!;
    const initD = spec.initialDepths?.[id] ?? 0;
    if (initD < 0 || initD > MAX_PULL_DEPTH) {
      throw new Error(`Level "${spec.id}": invalid initial depth ${initD} for group ${id}`);
    }
    groups.push({
      id,
      colorIndex: spec.colors?.[id] ?? id % 6,
      fixed: false,
      cells,
      initialDepth: initD,
      minDepth: 0,
      maxDepth: 3,
    });
  }

  if (cellMap.has(FIXED_GROUP_ID)) {
    const initD = spec.initialDepths?.[FIXED_GROUP_ID] ?? 1;
    groups.push({
      id: FIXED_GROUP_ID,
      colorIndex: 0,
      fixed: true,
      cells: cellMap.get(FIXED_GROUP_ID)!,
      initialDepth: initD,
      minDepth: initD,
      maxDepth: initD,
    });
  }

  const spawn: readonly [number, number, number] = spec.spawn ?? [Math.floor(width / 2), 0, 2];

  return {
    id: spec.id,
    title: spec.title,
    width,
    height,
    parMoves: spec.parMoves,
    spawn,
    goal: detectedGoal,
    groups,
    switches: spec.switches ?? [],
    warps: spec.warps ?? [],
  };
}
