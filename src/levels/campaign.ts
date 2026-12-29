import { parseAsciiLevel } from '../core/levelLoader.ts';
import type { LevelData } from '../core/types.ts';

/**
 * 15 original ASCII-authored v1.0 campaign levels (G_movable <= 12, Tier 0–2a).
 * Every level is CI-verified by `npm run validate-levels` (exact canonical BFS + cheese audit).
 */
export const CAMPAIGN_LEVELS: ReadonlyArray<LevelData> = [
  // --- TIER 0–1: Fundamentals (Levels 1–5) ---
  parseAsciiLevel({
    id: 'lvl_01',
    title: 'Kiln Steps',
    parMoves: 5,
    spawn: [0, 0, 1],
    grid: [
      '..G..',
      '..22.',
      '.11..',
      '000..',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_02',
    title: 'Terracotta Rise',
    parMoves: 5,
    spawn: [0, 0, 1],
    grid: [
      '...G.',
      '..222',
      '.111.',
      '0000.',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_03',
    title: 'Side-Pull Terrace',
    parMoves: 7,
    spawn: [0, 0, 1],
    grid: [
      '....G',
      '...33',
      '..22.',
      '.11..',
      '00...',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_04',
    title: 'Split Arch',
    parMoves: 5,
    spawn: [0, 0, 1],
    grid: [
      '..G..',
      '.222.',
      '11.33',
      '00044',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_05',
    title: 'Courtyard Bridge',
    parMoves: 3,
    spawn: [0, 0, 1],
    grid: [
      '...G..',
      '..333.',
      '.11.22',
      '000222',
    ],
  }),

  // --- TIER 1+: Interlocking Polyominoes & Fixed Frame Blocks (Levels 6–11) ---
  parseAsciiLevel({
    id: 'lvl_06',
    title: 'Slate Frame',
    parMoves: 5,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    grid: [
      '...G.',
      '..222',
      '.11##',
      '000..',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_07',
    title: 'Twin Pillars',
    parMoves: 7,
    spawn: [0, 0, 1],
    grid: [
      '..G..',
      '..33.',
      '.222.',
      '11.44',
      '00055',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_08',
    title: 'Kiln Chimney',
    parMoves: 9,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    grid: [
      '....G',
      '...44',
      '..33#',
      '.222.',
      '111..',
      '0000.',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_09',
    title: 'Overhang Gallery',
    parMoves: 6,
    spawn: [0, 0, 1],
    initialDepths: { 15: 2 },
    grid: [
      '....G.',
      '..3333',
      '.22.##',
      '111...',
      '0000..',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_10',
    title: 'Zigzag Glaze',
    parMoves: 9,
    spawn: [0, 0, 1],
    grid: [
      'G.....',
      '444...',
      '..333.',
      '...222',
      '.111..',
      '000...',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_11',
    title: 'Bisque Citadel',
    parMoves: 7,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    grid: [
      '...G..',
      '..444.',
      '..333.',
      '.222##',
      '00111.',
    ],
  }),

  // --- TIER 2a: Counterweight Lever Synthesis Puzzles (Levels 12–15) ---
  parseAsciiLevel({
    id: 'lvl_12',
    title: 'Counterweight Alcove',
    parMoves: 4,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    switches: [
      { id: 'lever_12a', cell: [1, 1], targetGroupId: 2, targetDepth: 3 },
    ],
    grid: [
      '...G.',
      '..222',
      '.1###',
      '00...',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_13',
    title: 'Lever Viaduct',
    parMoves: 6,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    switches: [
      { id: 'lever_13a', cell: [1, 2], targetGroupId: 3, targetDepth: 3 },
    ],
    grid: [
      '....G.',
      '...333',
      '.2####',
      '.11...',
      '000...',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_14',
    title: 'Twin Counterweights',
    parMoves: 5,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    switches: [
      { id: 'lever_14a', cell: [1, 1], targetGroupId: 2, targetDepth: 3 },
      { id: 'lever_14b', cell: [3, 2], targetGroupId: 3, targetDepth: 3 },
    ],
    grid: [
      '....G.',
      '...333',
      '..222#',
      '.1####',
      '00....',
    ],
  }),
  parseAsciiLevel({
    id: 'lvl_15',
    title: 'Grand Kiln Spire',
    parMoves: 9,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    switches: [
      { id: 'lever_15a', cell: [1, 2], targetGroupId: 4, targetDepth: 3 },
    ],
    grid: [
      '.....G',
      '...444',
      '..33##',
      '.22###',
      '.11...',
      '000...',
    ],
  }),
];
