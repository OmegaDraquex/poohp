import { parseAsciiLevel } from '../core/levelLoader.ts';
import type { LevelData } from '../core/types.ts';

/**
 * 15 original cute silhouette campaign levels (G_movable <= 12, Tier 0–2a).
 * Empty '.' cells render as open sunlit sky on the Floating Sky-Garden Island!
 * Every level is CI-verified by `npm run validate-levels` (exact canonical BFS + cheese audit).
 */
export const CAMPAIGN_LEVELS: ReadonlyArray<LevelData> = [
  // 1. Morning Teacup — warm bisque cup, terracotta saucer, ochre handle
  parseAsciiLevel({
    id: 'lvl_01',
    title: 'Morning Teacup',
    parMoves: 5,
    spawn: [0, 0, 1],
    colors: { 0: 0, 1: 5, 2: 2, 3: 1 },
    grid: [
      '..G...',
      '.1112.',
      '.133.2',
      '00000.',
    ],
  }),

  // 2. Sprout Bud — terracotta pot, celadon stem & twin unfurling leaves
  parseAsciiLevel({
    id: 'lvl_02',
    title: 'Sprout Bud',
    parMoves: 7,
    spawn: [1, 0, 1],
    colors: { 0: 0, 1: 3, 2: 3, 3: 2 },
    grid: [
      '....G.',
      '.22.33',
      '..223.',
      '.1111.',
      '.0000.',
    ],
  }),

  // 3. Garden Arch — sunlit courtyard archway with open sky window
  parseAsciiLevel({
    id: 'lvl_03',
    title: 'Garden Arch',
    parMoves: 5,
    spawn: [0, 0, 1],
    colors: { 0: 5, 1: 0, 2: 2, 3: 1, 4: 5 },
    grid: [
      '..G..',
      '.222.',
      '11.33',
      '00044',
    ],
  }),

  // 4. Cozy Cottage — terracotta pitched roof, cream walls, cerulean doorway
  parseAsciiLevel({
    id: 'lvl_04',
    title: 'Cozy Cottage',
    parMoves: 7,
    spawn: [0, 0, 1],
    colors: { 0: 5, 1: 1, 2: 0, 3: 0, 4: 2 },
    grid: [
      '...G..',
      '..333.',
      '.22222',
      '.1144.',
      '00044.',
    ],
  }),

  // 5. Sky Sailboat — warm hull gliding over cerulean wave with cream sail
  parseAsciiLevel({
    id: 'lvl_05',
    title: 'Sky Sailboat',
    parMoves: 7,
    spawn: [0, 0, 1],
    colors: { 0: 1, 1: 0, 2: 5, 3: 2 },
    grid: [
      '...G..',
      '..33..',
      '.2222.',
      '11111.',
      '000000',
    ],
  }),

  // 6. Pond Frog — cute wide celadon frog face with twin perched eyes!
  parseAsciiLevel({
    id: 'lvl_06',
    title: 'Pond Frog',
    parMoves: 8,
    spawn: [0, 0, 1],
    colors: { 0: 3, 1: 5, 2: 3, 3: 2, 4: 1 },
    grid: [
      '..G...',
      '.33.44',
      '.22222',
      '111111',
      '00000.',
    ],
  }),

  // 7. Ceramic Crown — ochre-and-plum royal crest with twin jewel peaks
  parseAsciiLevel({
    id: 'lvl_07',
    title: 'Ceramic Crown',
    parMoves: 7,
    spawn: [0, 0, 1],
    colors: { 0: 4, 1: 2, 2: 0, 3: 2, 4: 1 },
    grid: [
      '..G..',
      '3.3.3',
      '22222',
      '11.44',
      '00044',
    ],
  }),

  // 8. Stone Pagoda — tiered terracotta eaves & fixed slate shrine base
  parseAsciiLevel({
    id: 'lvl_08',
    title: 'Stone Pagoda',
    parMoves: 10,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    colors: { 0: 5, 1: 0, 2: 5, 3: 0, 4: 2 },
    grid: [
      '...G..',
      '..44..',
      '.3333#',
      '..222.',
      '.1111.',
      '00000.',
    ],
  }),

  // 9. Rain Cloud — puffy bisque cloud floating over cerulean raindrops
  parseAsciiLevel({
    id: 'lvl_09',
    title: 'Rain Cloud',
    parMoves: 4,
    spawn: [0, 0, 1],
    initialDepths: { 15: 2 },
    colors: { 0: 1, 1: 5, 2: 5, 3: 2 },
    grid: [
      '...G..',
      '..333.',
      '.222##',
      '1111..',
      '0000..',
    ],
  }),

  // 10. Twin Bridges — stepped zig-zag sky bridges in warm terracotta & celadon
  parseAsciiLevel({
    id: 'lvl_10',
    title: 'Twin Bridges',
    parMoves: 9,
    spawn: [0, 0, 1],
    colors: { 0: 0, 1: 5, 2: 3, 3: 1, 4: 2 },
    grid: [
      'G.....',
      '444...',
      '..333.',
      '...222',
      '.111..',
      '000...',
    ],
  }),

  // 11. Kiln Bell — graceful temple bell dome framed by slate stonework
  parseAsciiLevel({
    id: 'lvl_11',
    title: 'Kiln Bell',
    parMoves: 7,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    colors: { 0: 0, 1: 5, 2: 2, 3: 4, 4: 2 },
    grid: [
      '...G..',
      '..444.',
      '..333.',
      '.222##',
      '00111.',
    ],
  }),

  // --- TIER 2a: Counterweight Lever Silhouettes (Levels 12–15) ---

  // 12. Counterweight Gate — cozy stone shrine gate unlocked by a floor lever
  parseAsciiLevel({
    id: 'lvl_12',
    title: 'Counterweight Gate',
    parMoves: 4,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    colors: { 0: 0, 1: 2, 2: 3 },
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

  // 13. Lantern Bridge — aqueduct arch extending via counterweight lever
  parseAsciiLevel({
    id: 'lvl_13',
    title: 'Lantern Bridge',
    parMoves: 6,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    colors: { 0: 5, 1: 1, 2: 2, 3: 0 },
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

  // 14. Twin Wells — terraced garden wells with chained twin counterweight levers
  parseAsciiLevel({
    id: 'lvl_14',
    title: 'Twin Wells',
    parMoves: 5,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    colors: { 0: 0, 1: 3, 2: 1, 3: 2 },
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

  // 15. Grand Sky Spire — crowning multi-tier temple silhouette on the sky island
  parseAsciiLevel({
    id: 'lvl_15',
    title: 'Grand Sky Spire',
    parMoves: 9,
    spawn: [0, 0, 1],
    initialDepths: { 15: 1 },
    colors: { 0: 0, 1: 5, 2: 3, 3: 1, 4: 2 },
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
