import { parseAsciiLevel } from '../core/levelLoader.ts';
import type { BiomeId, DepthLayer, LevelData, SwitchSpec, WarpSpec } from '../core/types.ts';
import { PACKED_LEVEL_BANK, type PackedLevelTuple } from './levelBank.ts';

export const BIOME_ORDER: readonly BiomeId[] = ['default', 'beach', 'cherry', 'winter', 'halloween'];

export interface ChapterMeta {
  readonly id: BiomeId;
  readonly label: string;
  readonly startIndex: number; // inclusive
  readonly count: number;
}

export const CAMPAIGN_CHAPTERS: ReadonlyArray<ChapterMeta> = [
  { id: 'default', label: 'Meadow', startIndex: 0, count: 50 },
  { id: 'beach', label: 'Beach', startIndex: 50, count: 50 },
  { id: 'cherry', label: 'Sakura', startIndex: 100, count: 50 },
  { id: 'winter', label: 'Winter', startIndex: 150, count: 50 },
  { id: 'halloween', label: 'Master ★', startIndex: 200, count: 50 },
];

function rleDecodeGrid(rle: string, width: number, height: number): string[] {
  let flat = '';
  let i = 0;
  while (i < rle.length) {
    const ch = rle[i]!;
    if (i + 2 < rle.length && rle[i + 1] === '*') {
      const count = parseInt(ch, 36);
      flat += rle[i + 2]!.repeat(count);
      i += 3;
    } else {
      flat += ch;
      i++;
    }
  }
  const rows: string[] = [];
  for (let r = 0; r < height; r++) {
    rows.push(flat.slice(r * width, (r + 1) * width));
  }
  return rows;
}

export function decodePackedLevel(index: number, tuple: PackedLevelTuple): LevelData {
  const [title, themeIdx, w, h, sx, gx, gy, par, gridRle, fixedDepth, swStr, wpStr] = tuple;
  const grid = rleDecodeGrid(gridRle, w, h);

  const switches: SwitchSpec[] = [];
  if (swStr.length > 0) {
    swStr.split(';').forEach((part, idx) => {
      const [cx, cy, gid, td] = part.split(',').map(Number) as [number, number, number, number];
      switches.push({
        id: `sw_${idx}`,
        cell: [cx, cy],
        targetGroupId: gid,
        targetDepth: td as DepthLayer,
      });
    });
  }

  const warps: WarpSpec[] = [];
  if (wpStr && wpStr.length > 0) {
    wpStr.split(';').forEach((part, idx) => {
      const [ax, ay, bx, by, pair] = part.split(',').map(Number) as [
        number,
        number,
        number,
        number,
        number,
      ];
      warps.push({
        id: `wp_${idx}`,
        pairIndex: (pair & 1) as 0 | 1,
        cellA: [ax, ay],
        cellB: [bx, by],
      });
    });
  }

  const parsed = parseAsciiLevel({
    id: `lvl_${String(index + 1).padStart(3, '0')}`,
    title,
    parMoves: par,
    spawn: [sx, 0, 1],
    goal: [gx, gy],
    initialDepths: fixedDepth > 0 ? { 15: fixedDepth as DepthLayer } : undefined,
    switches,
    warps,
    grid,
  });

  return {
    ...parsed,
    theme: BIOME_ORDER[themeIdx] ?? 'default',
  };
}

/** 250 compact BFS-verified campaign levels across 5 biome environments (50 per biome). */
export const CAMPAIGN_LEVELS: ReadonlyArray<LevelData> = PACKED_LEVEL_BANK.map((t, idx) =>
  decodePackedLevel(idx, t),
);
