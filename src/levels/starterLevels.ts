import { parseAsciiLevel } from '../core/levelLoader.ts';
import type { LevelData } from '../core/types.ts';

/** 3 clean ASCII starter levels used for Milestone 1 BFS tests & Milestone 2 3D verification. */
export const STARTER_LEVELS: ReadonlyArray<LevelData> = [
  parseAsciiLevel({
    id: 'starter_01',
    title: 'Kiln Steps',
    parMoves: 3,
    spawn: [0, 0, 1],
    grid: [
      '..G..',
      '..22.',
      '.11..',
      '000..',
    ],
  }),
  parseAsciiLevel({
    id: 'starter_02',
    title: 'Side Pull Terrace',
    parMoves: 4,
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
    id: 'starter_03',
    title: 'Counterweight Alcove',
    parMoves: 4,
    spawn: [0, 0, 1],
    switches: [
      { id: 'lever_1', cell: [1, 1], targetGroupId: 2, targetDepth: 3 },
    ],
    grid: [
      '...G.',
      '..222',
      '.1###',
      '00...',
    ],
    initialDepths: {
      15: 1,
    },
  }),
];
