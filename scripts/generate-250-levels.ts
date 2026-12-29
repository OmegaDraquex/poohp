// Generates 250 unique, BFS-verified, non-cheese levels across 5 biome chapters (50 per chapter)
// and emits them as an ultra-compact packed table in src/levels/levelBank.ts (~4 KB gzipped!).

import fs from 'node:fs';
import path from 'node:path';
import { parseAsciiLevel, type AsciiLevelSpec } from '../src/core/levelLoader.ts';
import { solveLevelBfs } from '../src/core/solver.ts';
import type { BiomeId, DepthLayer, SwitchSpec } from '../src/core/types.ts';

const BIOMES: readonly BiomeId[] = ['default', 'beach', 'cherry', 'winter', 'halloween'];

interface PackedEntry {
  readonly title: string;
  readonly themeIdx: number;
  readonly w: number;
  readonly h: number;
  readonly sx: number;
  readonly gx: number;
  readonly gy: number;
  readonly par: number;
  readonly gridRle: string;
  readonly fixedDepth: number; // 0 if no fixed blocks, else 1 or 2
  readonly sw: string; // "" or "x,y,gid,d;..."
}

function rleEncodeGrid(rowsTopDown: readonly string[]): string {
  const flat = rowsTopDown.join('');
  let out = '';
  let i = 0;
  while (i < flat.length) {
    const ch = flat[i]!;
    let run = 1;
    while (i + run < flat.length && flat[i + run] === ch && run < 35) run++;
    if (run >= 3) {
      out += `${run.toString(36)}*${ch}`;
    } else {
      out += ch.repeat(run);
    }
    i += run;
  }
  return out;
}

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function idChar(id: number): string {
  if (id < 10) return String(id);
  return id === 10 ? 'A' : 'B';
}

const CHAPTER_TITLES: readonly (readonly string[])[] = [
  // 0: default (Sky-Garden Meadow)
  [
    'Morning Teacup', 'Sprout Bud', 'Garden Arch', 'Cozy Cottage', 'Pond Frog',
    'Ceramic Crown', 'Twin Bridges', 'Kiln Bell', 'Clover Steps', 'Pebble Terrace',
    'Moss Gate', 'Sunlit Well', 'Potter Bench', 'Meadow Alcove', 'Fern Stair',
    'Clay Chimney', 'Willow Arch', 'Dewdrop Rise', 'Stone Planter', 'Honeycomb Step',
    'Acorn Crest', 'Breeze Balcony', 'Lantern Niche', 'Lily Pad Tier', 'Garden Spire',
  ],
  // 1: beach (Sunlit Cove)
  [
    'Sky Sailboat', 'Coral Arch', 'Sandcastle', 'Pearl Cove', 'Tide Pier',
    'Driftwood Steps', 'Reef Terrace', 'Shell Crest', 'Lagoon Bridge', 'Sunlit Jetty',
    'Dune Overhang', 'Seafoam Stair', 'Starfish Shelf', 'Cove Lookout', 'Palm Canopy',
    'Harbor Wall', 'Anchor Steps', 'Breezy Boardwalk', 'Tidepool Rise', 'Surf Crest',
    'Seaglass Arch', 'Atoll Tower', 'Shell Shrine', 'Golden Shoal', 'Lighthouse Base',
  ],
  // 2: cherry (Blossom Shrine)
  [
    'Stone Pagoda', 'Rain Cloud', 'Sakura Gate', 'Tea Pavilion', 'Blossom Bridge',
    'Moss Shrine', 'Petal Terrace', 'Koi Courtyard', 'Cedar Eaves', 'Bamboo Steps',
    'Spring Alcove', 'Lantern Arch', 'Crane Perch', 'Vermilion Wall', 'Cloud Bell',
    'Bonsai Tier', 'Mist Viaduct', 'Shrine Overhang', 'Camellia Rise', 'Jade Garden',
    'Moon Gate', 'Lotus Steps', 'Origami Crest', 'Wind Chime', 'Sakura Spire',
  ],
  // 3: winter (Frost Peak)
  [
    'Counterweight Gate', 'Lantern Bridge', 'Frost Viaduct', 'Snowman Ridge', 'Pine Spire',
    'Glacier Arch', 'Crystal Shelf', 'Igloo Crest', 'Hearth Steps', 'Icicle Gate',
    'Alpine Chalet', 'Snowdrift Rise', 'Aurora Bridge', 'Frozen Well', 'Cedar Lodge',
    'Flurry Terrace', 'Sledway Arch', 'Tundra Wall', 'Frostbite Lever', 'Iceberg Step',
    'Winter Keep', 'Summit Bell', 'Chime Alcove', 'Glacier Spire', 'Starlight Peak',
  ],
  // 4: halloween (Harvest Hollow)
  [
    'Twin Wells', 'Grand Sky Spire', 'Pumpkin Keep', 'Twilight Arch', 'Owl Perch',
    'Cauldron Steps', 'Moon Tower', 'Harvest Gate', 'Cinder Bridge', 'Cobble Crypt',
    'Acorn Lantern', 'Autumn Eaves', 'Bramble Wall', 'Witch Hat', 'Spooky Bell',
    'Gourd Terrace', 'Dusk Viaduct', 'Shadow Alcove', 'Amber Overhang', 'Raven Steps',
    'Flicker Spire', 'Hollow Shrine', 'Candle Keep', 'Midnight Arch', 'Harvest Crown',
  ],
];

// Curated signature openers per chapter
const CURATED_OPENERS: Record<number, ReadonlyArray<AsciiLevelSpec>> = {
  0: [
    { id: 'c0_1', title: 'Morning Teacup', parMoves: 5, spawn: [0, 0, 1], grid: ['..G...', '.1112.', '.133.2', '00000.'] },
    { id: 'c0_2', title: 'Sprout Bud', parMoves: 7, spawn: [1, 0, 1], grid: ['....G.', '.22.33', '..223.', '.1111.', '.0000.'] },
    { id: 'c0_3', title: 'Garden Arch', parMoves: 5, spawn: [0, 0, 1], grid: ['..G..', '.222.', '11.33', '00044'] },
    { id: 'c0_4', title: 'Cozy Cottage', parMoves: 7, spawn: [0, 0, 1], grid: ['...G..', '..333.', '.22222', '.1144.', '00044.'] },
    { id: 'c0_5', title: 'Pond Frog', parMoves: 8, spawn: [0, 0, 1], grid: ['..G...', '.33.44', '.22222', '111111', '00000.'] },
    { id: 'c0_6', title: 'Ceramic Crown', parMoves: 7, spawn: [0, 0, 1], grid: ['..G..', '3.3.3', '22222', '11.44', '00044'] },
  ],
  1: [
    { id: 'c1_1', title: 'Sky Sailboat', parMoves: 7, spawn: [0, 0, 1], grid: ['...G..', '..33..', '.2222.', '11111.', '000000'] },
    { id: 'c1_2', title: 'Twin Bridges', parMoves: 9, spawn: [0, 0, 1], grid: ['G.....', '444...', '..333.', '...222', '.111..', '000...'] },
  ],
  2: [
    { id: 'c2_1', title: 'Stone Pagoda', parMoves: 10, spawn: [0, 0, 1], initialDepths: { 15: 1 }, grid: ['...G..', '..44..', '.3333#', '..222.', '.1111.', '00000.'] },
    { id: 'c2_2', title: 'Rain Cloud', parMoves: 4, spawn: [0, 0, 1], initialDepths: { 15: 2 }, grid: ['...G..', '..333.', '.222##', '1111..', '0000..'] },
    { id: 'c2_3', title: 'Kiln Bell', parMoves: 7, spawn: [0, 0, 1], initialDepths: { 15: 1 }, grid: ['...G..', '..444.', '..333.', '.222##', '00111.'] },
  ],
  3: [
    {
      id: 'c3_1', title: 'Counterweight Gate', parMoves: 4, spawn: [0, 0, 1], initialDepths: { 15: 1 },
      switches: [{ id: 'sw0', cell: [1, 1], targetGroupId: 2, targetDepth: 3 }],
      grid: ['...G.', '..222', '.1###', '00...'],
    },
    {
      id: 'c3_2', title: 'Lantern Bridge', parMoves: 6, spawn: [0, 0, 1], initialDepths: { 15: 1 },
      switches: [{ id: 'sw0', cell: [1, 2], targetGroupId: 3, targetDepth: 3 }],
      grid: ['....G.', '...333', '.2####', '.11...', '000...'],
    },
  ],
  4: [
    {
      id: 'c4_1', title: 'Twin Wells', parMoves: 5, spawn: [0, 0, 1], initialDepths: { 15: 1 },
      switches: [
        { id: 'sw0', cell: [1, 1], targetGroupId: 2, targetDepth: 3 },
        { id: 'sw1', cell: [3, 2], targetGroupId: 3, targetDepth: 3 },
      ],
      grid: ['....G.', '...333', '..222#', '.1####', '00....'],
    },
    {
      id: 'c4_2', title: 'Grand Sky Spire', parMoves: 9, spawn: [0, 0, 1], initialDepths: { 15: 1 },
      switches: [{ id: 'sw0', cell: [1, 2], targetGroupId: 4, targetDepth: 3 }],
      grid: ['.....G', '...444', '..33##', '.22###', '.11...', '000...'],
    },
  ],
};

function generateCandidate(
  chapterIdx: number,
  indexInChapter: number,
  rand: () => number,
): AsciiLevelSpec {
  const tier = chapterIdx; // 0..4
  const progress = indexInChapter / 50; // 0..1

  const w = 5 + Math.floor(rand() * (tier >= 2 ? 3 : 2)); // 5..7
  const h = 4 + Math.floor(rand() * (progress > 0.45 ? 3 : 2)); // 4..6 (including top G row)
  const blockRows = h - 1; // y = 0 .. blockRows - 1

  const grid: string[][] = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  let nextGroupId = 0;
  let fixedDepth = 0;
  const switches: SwitchSpec[] = [];

  const wantLever = (tier === 3 && indexInChapter % 2 === 0) || (tier === 4 && indexInChapter % 3 !== 2);
  const wantFixed = tier >= 2 || wantLever;

  // Build stepped climbable layers from bottom (y=0) up to top (y=blockRows-1)
  let prevStart = Math.floor(rand() * 2);
  let prevEnd = Math.min(w - 1, prevStart + 2 + Math.floor(rand() * (w - prevStart - 1)));
  const spawnX = prevStart;

  const layerRanges: Array<{ start: number; end: number; mainGid: number }> = [];

  for (let y = 0; y < blockRows; y++) {
    const rowIdx = h - 1 - y;
    const isTopBlockRow = y === blockRows - 1;
    const gid = nextGroupId++;
    const ch = idChar(gid);

    // Choose horizontal span overlapping or within 1-gap of previous layer
    let start = Math.max(0, Math.min(w - 2, prevStart + (rand() < 0.55 ? 1 : rand() < 0.7 ? 0 : -1)));
    let span = Math.max(2, Math.min(w - start, 2 + Math.floor(rand() * Math.max(2, w - start))));
    let end = Math.min(w - 1, start + span - 1);

    // Guarantee overlap with previous row so player can pull/climb
    if (end < prevStart) end = Math.min(w - 1, prevStart + 1);
    if (start > prevEnd) start = Math.max(0, prevEnd - 1);
    if (end - start < 1) {
      if (end + 1 < w) end++;
      else if (start > 0) start--;
    }

    for (let x = start; x <= end; x++) {
      grid[rowIdx]![x] = ch;
    }

    // Occasionally split a wide lower/middle row into 2 distinct polyomino groups or add a decorative flanking group/arch gap
    if (!isTopBlockRow && nextGroupId < 10 && rand() < 0.55) {
      const splitMode = rand();
      if (splitMode < 0.4 && end - start >= 3) {
        // Split into 2 adjacent groups with an optional arch window gap
        const mid = start + 1 + Math.floor(rand() * (end - start - 1));
        const g2 = idChar(nextGroupId++);
        for (let x = mid; x <= end; x++) grid[rowIdx]![x] = g2;
        if (y > 0 && rand() < 0.45 && mid > start + 1) {
          grid[rowIdx]![mid - 1] = '.'; // Cute open sky arch window!
        }
      } else if (splitMode < 0.75 && start >= 2) {
        // Add flanking block on left
        const g2 = idChar(nextGroupId++);
        grid[rowIdx]![0] = g2;
        if (rand() < 0.5) grid[rowIdx]![1] = g2;
      } else if (end <= w - 3) {
        // Add flanking block on right
        const g2 = idChar(nextGroupId++);
        grid[rowIdx]![w - 1] = g2;
        if (rand() < 0.5) grid[rowIdx]![w - 2] = g2;
      }
    }

    // Add fixed slate stone '#' ledges on higher chapters (leaves at least 1 movable cell for climbing)
    if (wantFixed && y > 0 && y === blockRows - 2) {
      fixedDepth = 1;
      const anchorSide = rand() < 0.5 ? 'right' : 'left';
      if (anchorSide === 'right' && end - start >= 1) {
        // Make right portion fixed '#' so top layer over '#' requires a Counterweight Lever!
        for (let x = Math.min(w - 1, start + 1); x < w; x++) {
          if (x <= end + 1) grid[rowIdx]![x] = '#';
        }
        if (wantLever) {
          switches.push({
            id: `sw_${y}`,
            cell: [start, y],
            targetGroupId: nextGroupId, // targets the top layer created next!
            targetDepth: 3,
          });
        }
      } else if (anchorSide === 'left' && end - start >= 1) {
        for (let x = 0; x < end; x++) {
          if (x >= start - 1) grid[rowIdx]![x] = '#';
        }
        if (wantLever) {
          switches.push({
            id: `sw_${y}`,
            cell: [end, y],
            targetGroupId: nextGroupId,
            targetDepth: 3,
          });
        }
      }
    }

    // If a lever was placed on row y-1 targeting this top row, make sure this top row sits above '#' so it's unpullable without the lever!
    if (isTopBlockRow && switches.length > 0) {
      const sw = switches[0]!;
      const [swX] = sw.cell;
      // Clear row first and place target group shifted over the '#' section
      for (let x = 0; x < w; x++) grid[rowIdx]![x] = '.';
      if (swX <= Math.floor(w / 2)) {
        start = Math.min(w - 2, swX + 1);
        end = Math.min(w - 1, start + 2);
      } else {
        end = Math.max(1, swX - 1);
        start = Math.max(0, end - 2);
      }
      for (let x = start; x <= end; x++) grid[rowIdx]![x] = ch;
    }

    layerRanges.push({ start, end, mainGid: gid });
    prevStart = start;
    prevEnd = end;
  }

  // Place Goal G directly above a cell of the top block row
  const topLayer = layerRanges[layerRanges.length - 1]!;
  const goalX = topLayer.start + Math.floor(rand() * (topLayer.end - topLayer.start + 1));
  grid[0]![goalX] = 'G';

  const titles = CHAPTER_TITLES[chapterIdx]!;
  const baseTitle = titles[indexInChapter % titles.length]!;
  const suffix = indexInChapter >= titles.length ? ` ${Math.floor(indexInChapter / titles.length) + 1}` : '';

  return {
    id: `lvl_${String(chapterIdx * 50 + indexInChapter + 1).padStart(3, '0')}`,
    title: `${baseTitle}${suffix}`,
    parMoves: 5,
    spawn: [spawnX, 0, 1],
    initialDepths: fixedDepth > 0 ? { 15: fixedDepth as DepthLayer } : undefined,
    switches: switches.length > 0 ? switches : undefined,
    grid: grid.map((r) => r.join('')),
  };
}

function main(): void {
  const entries: PackedEntry[] = [];
  const seenKeys = new Set<string>();
  const rand = lcg(0x20260250);

  for (let ch = 0; ch < 5; ch++) {
    let count = 0;

    // 1. Add curated signature openers first
    for (const spec of CURATED_OPENERS[ch] ?? []) {
      const parsed = parseAsciiLevel(spec);
      const res = solveLevelBfs(parsed, 60000);
      if (!res.solvable || res.errors.length > 0) {
        throw new Error(`Curated opener "${spec.title}" failed BFS: ${res.errors.join('; ')}`);
      }
      const rle = rleEncodeGrid(spec.grid);
      const swStr = (spec.switches ?? [])
        .map((s) => `${s.cell[0]},${s.cell[1]},${s.targetGroupId},${s.targetDepth}`)
        .join(';');
      const key = `${parsed.width}x${parsed.height}|${rle}|${swStr}`;
      seenKeys.add(key);
      entries.push({
        title: spec.title,
        themeIdx: ch,
        w: parsed.width,
        h: parsed.height,
        sx: parsed.spawn[0],
        gx: parsed.goal[0],
        gy: parsed.goal[1],
        par: res.minMoves,
        gridRle: rle,
        fixedDepth: spec.initialDepths?.[15] ?? 0,
        sw: swStr,
      });
      count++;
    }

    // 2. Generate remaining levels up to 50 per chapter, strictly gated by exact canonical BFS
    let attempts = 0;
    while (count < 50 && attempts++ < 8000) {
      const spec = generateCandidate(ch, count, rand);
      const rle = rleEncodeGrid(spec.grid);
      const swStr = (spec.switches ?? [])
        .map((s) => `${s.cell[0]},${s.cell[1]},${s.targetGroupId},${s.targetDepth}`)
        .join(';');
      const key = `${spec.grid[0]!.length}x${spec.grid.length}|${rle}|${swStr}`;
      if (seenKeys.has(key)) continue;

      let parsed;
      try {
        parsed = parseAsciiLevel(spec);
      } catch {
        continue;
      }

      const res = solveLevelBfs(parsed, 18000);
      if (!res.solvable || res.errors.length > 0 || res.minMoves < 3) continue;
      // Ensure higher chapters trend slightly deeper
      if (ch >= 2 && res.minMoves < 4) continue;

      seenKeys.add(key);
      entries.push({
        title: spec.title,
        themeIdx: ch,
        w: parsed.width,
        h: parsed.height,
        sx: parsed.spawn[0],
        gx: parsed.goal[0],
        gy: parsed.goal[1],
        par: res.minMoves,
        gridRle: rle,
        fixedDepth: spec.initialDepths?.[15] ?? 0,
        sw: swStr,
      });
      count++;
    }

    if (count < 50) {
      throw new Error(`Chapter ${ch} (${BIOMES[ch]}) only generated ${count}/50 levels!`);
    }
    console.log(`Chapter ${ch + 1} (${BIOMES[ch]}): 50/50 unique BFS-verified levels generated.`);
  }

  const lines: string[] = [
    '// Auto-generated by scripts/generate-250-levels.ts — 250 unique BFS-verified levels (~4 KB gzipped).',
    '// Tuple: [title, themeIdx, width, height, spawnX, goalX, goalY, parMoves, gridRle, fixedDepth, switches]',
    'export type PackedLevelTuple = readonly [string, number, number, number, number, number, number, number, string, number, string];',
    '',
    'export const PACKED_LEVEL_BANK: ReadonlyArray<PackedLevelTuple> = [',
  ];

  for (const e of entries) {
    lines.push(
      `  [${JSON.stringify(e.title)},${e.themeIdx},${e.w},${e.h},${e.sx},${e.gx},${e.gy},${e.par},${JSON.stringify(e.gridRle)},${e.fixedDepth},${JSON.stringify(e.sw)}],`,
    );
  }
  lines.push('];', '');

  const outPath = path.join(process.cwd(), 'src', 'levels', 'levelBank.ts');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`Wrote ${entries.length} compact levels to ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB raw).`);
}

main();
