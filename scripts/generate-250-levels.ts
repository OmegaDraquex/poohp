// Generates 250 progressive, BFS-verified, non-cheese levels across 5 biome worlds (50 per world):
// - Levels #1–#5: Friendly curated onboarding tutorials
// - World 1 (Meadow #6–#50): Interlocking L/T/U polyominoes, overhangs & first side-pulls (6x5 -> 8x7)
// - World 2 (Beach #51–#100): Cantilever wells, overhang gambits, gap jumps & push-backs (7x6 -> 9x7)
// - World 3 (Sakura #101–#150): Fixed carved stone vaults + Counterweight Levers (8x7 -> 10x8)
// - World 4 (Winter #151–#200): Paired Conduit Arches (Warps) on 10x9–11x9 split monuments
// - World 5 (Master ★ / Spooky #201–#250): 50-level Grandmaster Gauntlet on 10x9–12x10 twin-arch + lever citadels!

import fs from 'node:fs';
import path from 'node:path';
import { parseAsciiLevel, type AsciiLevelSpec } from '../src/core/levelLoader.ts';
import { solveLevelBfs, type SolveResult } from '../src/core/solver.ts';
import type { DepthLayer, SwitchSpec, WarpSpec } from '../src/core/types.ts';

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
  readonly fixedDepth: number;
  readonly sw: string; // "" or "x,y,gid,d;..."
  readonly wp: string; // "" or "ax,ay,bx,by,pair;..."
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
  // 0: Meadow (#1–#50)
  [
    'Morning Teacup', 'Sprout Bud', 'Garden Arch', 'Cozy Cottage', 'Pond Frog',
    'Ceramic Crown', 'Overhang Gate', 'Kiln Bell', 'Clover Ledge', 'Pebble Terrace',
    'Moss Cantilever', 'Sunlit Well', 'Potter Bench', 'Meadow Alcove', 'Fern Pillar',
    'Clay Chimney', 'Willow Hook', 'Dewdrop Notch', 'Stone Planter', 'Honeycomb Step',
    'Acorn Crest', 'Breeze Balcony', 'Lantern Niche', 'Lily Pad Tier', 'Garden Spire',
  ],
  // 1: Beach (#51–#100)
  [
    'Tidewall Gambit', 'Coral Hook', 'Sandcastle Keep', 'Pearl Overhang', 'Driftwood Lock',
    'Reef Backstep', 'Shell Cantilever', 'Lagoon Arch', 'Sunlit Jetty', 'Dune Pocket',
    'Seafoam Switchback', 'Starfish Shelf', 'Cove Lookout', 'Palm Pillar', 'Harbor Gate',
    'Anchor Notch', 'Breezy Pier', 'Tidepool Well', 'Surf Crest', 'Seaglass Spire',
    'Atoll Vault', 'Shell Shrine', 'Golden Shoal', 'Lighthouse Steps', 'Breaker Wall',
  ],
  // 2: Sakura (#101–#150)
  [
    'Counterweight Gate', 'Sakura Vault', 'Stone Pagoda', 'Tea Pavilion', 'Blossom Lever',
    'Moss Shrine', 'Petal Terrace', 'Koi Courtyard', 'Cedar Eaves', 'Bamboo Lock',
    'Spring Alcove', 'Lantern Bridge', 'Crane Perch', 'Vermilion Wall', 'Cloud Bell',
    'Bonsai Tier', 'Mist Viaduct', 'Shrine Overhang', 'Camellia Switch', 'Jade Garden',
    'Moon Gate', 'Lotus Steps', 'Origami Crest', 'Wind Chime', 'Sakura Spire',
  ],
  // 3: Winter (#151–#200 — Paired Conduit Arches!)
  [
    'Twin Conduit', 'Frost Portal', 'Glacier Vault', 'Snowdrift Arch', 'Pine Conduit',
    'Icicle Bridge', 'Crystal Chamber', 'Igloo Passage', 'Hearth Portal', 'Alpine Gate',
    'Aurora Archway', 'Frozen Well', 'Cedar Conduit', 'Flurry Chamber', 'Sledway Portal',
    'Tundra Spire', 'Frostbite Arch', 'Iceberg Vault', 'Winter Keep', 'Summit Portal',
    'Chime Conduit', 'Glacier Spire', 'Starlight Arch', 'Rime Citadel', 'Solstice Peak',
  ],
  // 4: Master ★ / Spooky (#201–#250 — 50-Level Grandmaster Gauntlet!)
  [
    'Grand Kiln Gate', 'Obsidian Conduit', 'Pumpkin Citadel', 'Twilight Labyrinth', 'Owl Spire',
    'Cauldron Vault', 'Moonlight Gambit', 'Harvest Fortress', 'Cinder Cantilever', 'Cobble Crypt',
    'Acorn Bastion', 'Autumn Keep', 'Bramble Conduit', 'Witch Spire', 'Belfry Vault',
    'Gourd Monument', 'Dusk Viaduct', 'Shadow Crucible', 'Amber Citadel', 'Raven Labyrinth',
    'Flicker Bastion', 'Hollow Cathedral', 'Candle Fortress', 'Midnight Monument', 'Grandmaster Crown',
  ],
];

// Friendly onboarding tutorials preserved verbatim for Levels #1–#5
const TUTORIAL_OPENERS: ReadonlyArray<AsciiLevelSpec> = [
  { id: 'c0_1', title: 'Morning Teacup', parMoves: 5, spawn: [0, 0, 1], grid: ['..G...', '.1112.', '.133.2', '00000.'] },
  { id: 'c0_2', title: 'Sprout Bud', parMoves: 7, spawn: [1, 0, 1], grid: ['....G.', '.22.33', '..223.', '.1111.', '.0000.'] },
  { id: 'c0_3', title: 'Garden Arch', parMoves: 5, spawn: [0, 0, 1], grid: ['..G..', '.222.', '11.33', '00044'] },
  { id: 'c0_4', title: 'Cozy Cottage', parMoves: 7, spawn: [0, 0, 1], grid: ['...G..', '..333.', '.22222', '.1144.', '00044.'] },
  { id: 'c0_5', title: 'Pond Frog', parMoves: 8, spawn: [0, 0, 1], grid: ['..G...', '.33.44', '.22222', '111111', '00000.'] },
];

/**
 * Helper: fills a rectangular or L/U/T polyomino region inside a bottom-up `owner[y][x]` board.
 */
function paintCells(
  owner: number[][],
  cells: ReadonlyArray<readonly [number, number]>,
  gid: number,
): void {
  const h = owner.length;
  const w = owner[0]!.length;
  for (const [x, y] of cells) {
    if (x >= 0 && x < w && y >= 0 && y < h) {
      owner[y]![x] = gid;
    }
  }
}

/**
 * Builds a zig-zagging multi-row interlocking climbable tower (with L/J/U/T overhanging polyominoes!)
 * inside rows [yStart .. yEnd] and columns [xMin .. xMax].
 * Returns { startX, topX, topGid, midCells, nextGid }.
 */
function buildInterlockingSubtower(
  owner: number[][],
  yStart: number,
  yEnd: number,
  xMin: number,
  xMax: number,
  startGid: number,
  rand: () => number,
  dirBias: -1 | 1,
): {
  entryX: number;
  topX: number;
  topGid: number;
  groupIds: number[];
  nextGid: number;
} {
  let gid = startGid;
  const groupIds: number[] = [];
  const spanW = xMax - xMin + 1;
  let curDir: -1 | 1 = dirBias;
  let curX = curDir > 0 ? xMin + Math.floor(rand() * Math.min(2, spanW - 2)) : xMax - Math.floor(rand() * Math.min(2, spanW - 2));
  const entryX = curX;

  for (let y = yStart; y <= yEnd; y++) {
    const g = gid++;
    groupIds.push(g);
    const barLen = Math.max(2, Math.min(spanW - 1, 2 + Math.floor(rand() * Math.min(4, spanW - 1))));
    const bx0 = curDir > 0 ? Math.max(xMin, curX) : Math.max(xMin, curX - barLen + 1);
    const bx1 = Math.min(xMax, bx0 + barLen - 1);

    // Paint horizontal step ledge on row y
    for (let x = bx0; x <= bx1; x++) {
      owner[y]![x] = g;
    }

    // Add vertical coupling (L / J / U / T interlocking arm!) extending UP 1–2 rows on the flank
    // so pulling this group creates real overhangs & remote scaffolding!
    if (y < yEnd) {
      const armX = curDir > 0 ? bx0 : bx1;
      const armH = y + 2 <= yEnd && rand() < 0.55 ? 2 : 1;
      for (let dy = 1; dy <= armH; dy++) {
        owner[y + dy]![armX] = g;
      }
      // Occasional top overhang hook (makes a C / inverted-L canopy!)
      if (armH === 2 && rand() < 0.5) {
        const hookX = armX + curDir;
        if (hookX >= xMin && hookX <= xMax) {
          owner[y + 2]![hookX] = g;
        }
      }
    }

    // Advance zig-zag to opposite side (with optional 1-block gap jump!)
    const gap = rand() < 0.45 ? 1 : 0;
    const nextAnchor = curDir > 0 ? Math.min(xMax - 1, bx1 + gap) : Math.max(xMin + 1, bx0 - gap);
    curX = nextAnchor;
    if (rand() < 0.65 || curX <= xMin + 1 || curX >= xMax - 2) {
      curDir = (curDir * -1) as -1 | 1;
    }
  }

  // Find a valid top cell on yEnd
  const topCandidates: number[] = [];
  for (let x = xMin; x <= xMax; x++) {
    if (owner[yEnd]![x]! >= 0) topCandidates.push(x);
  }
  const topX = topCandidates.length > 0 ? topCandidates[Math.floor(rand() * topCandidates.length)]! : Math.floor((xMin + xMax) / 2);
  const topGid = owner[yEnd]![topX]!;
  return { entryX, topX, topGid, groupIds, nextGid: gid };
}

/**
 * Generates an architectural puzzle tailored to the world's mechanics & board scale:
 * - Worlds 1–2: Interlocking multi-row L/J/U/T towers + flanking overhang pillars (6x5 -> 9x7)
 * - World 3: Interlocking tower + Fixed Stone vault + Counterweight Lever(s) (8x7 -> 10x8)
 * - World 4: Sprawling 10x9–11x9 Split-Sanctuary Monument with Paired Conduit Arches + safe landing balcony!
 * - World 5 (Master ★): Sprawling 10x9–12x10 Grandmaster Citadel combining Twin/Single Conduit Arches,
 *   Counterweight Levers, Fixed Stone barriers, and interlocking overhangs!
 */
function generateArchitecturalCandidate(
  world: number,
  idxInWorld: number,
  rand: () => number,
): AsciiLevelSpec {
  const t = idxInWorld / 49;

  // Board dimensions: World 1 (6x5–8x7), World 2 (7x6–9x7), World 3 (8x7–10x8),
  // World 4 (10x9–11x9), World 5 (10x9–12x10 sprawling monuments!)
  let w: number;
  let h: number;
  if (world === 0) {
    w = 6 + Math.floor(rand() * (t > 0.5 ? 3 : 2)); // 6..8
    h = 5 + Math.floor(rand() * (t > 0.4 ? 3 : 2)); // 5..7
  } else if (world === 1) {
    w = 7 + Math.floor(rand() * 3); // 7..9
    h = 6 + Math.floor(rand() * 2); // 6..7
  } else if (world === 2) {
    w = 8 + Math.floor(rand() * 3); // 8..10
    h = 7 + Math.floor(rand() * 2); // 7..8
  } else if (world === 3) {
    w = 10 + Math.floor(rand() * 2); // 10..11
    h = 9;
  } else {
    w = 10 + Math.floor(rand() * 3); // 10..12
    h = 9 + Math.floor(rand() * 2); // 9..10
  }

  const blockRows = h - 1; // y = 0..blockRows-1
  const owner: number[][] = Array.from({ length: blockRows }, () => Array<number>(w).fill(-1));
  const switches: SwitchSpec[] = [];
  const warps: WarpSpec[] = [];
  let fixedDepth = 0;

  const flip: -1 | 1 = rand() < 0.5 ? 1 : -1;
  let spawnX = 0;
  let goalX = Math.floor(w / 2);

  if (world >= 3) {
    // === WORLDS 4 & 5: SPRAWLING 10x9–12x10 SPLIT-CHAMBER CONDUIT ARCH MONUMENTS ===
    // Lower Monument (y = 0..lowerTop) separated by a 2-row open sky chasm from Upper Sanctuary (y = upperBase..blockRows-1).
    // Arch B lands on a Fixed Stone (#, depth 2) landing balcony so you can ALWAYS walk, pull & side-pull in the upper room!
    const lowerTop = Math.max(2, Math.floor(blockRows / 2) - 2); // e.g., 2 or 3
    const upperBase = lowerTop + 3; // 2 full open rows of sky chasm (lowerTop+1, lowerTop+2)!
    fixedDepth = 2;

    // 1. Lower Monument interlocking subtower (uses 3–4 movable groups)
    const lower = buildInterlockingSubtower(owner, 0, lowerTop, 0, w - 1, 0, rand, flip);
    spawnX = lower.entryX;

    // Add a flanking interlocking L-block in the lower monument for extra depth
    if (lower.nextGid < 7) {
      const flG = lower.nextGid;
      const fx = lower.topX < w / 2 ? w - 1 : 0;
      const fx2 = lower.topX < w / 2 ? w - 2 : 1;
      paintCells(owner, [[fx, 0], [fx2, 0], [fx, 1], [fx, 2]], flG);
    }

    // Place Arch A at the TOP of the Lower Monument (must climb Lower Monument to reach portal!)
    const archAX = lower.topX;
    const archAY = lowerTop;

    // 2. Upper Sanctuary (rows upperBase..blockRows-1) with Fixed Stone '#' balcony at y = upperBase - 1
    // Wait: placing a 3-wide Fixed Stone '#' balcony directly under Arch B at y = upperBase - 1
    // STILL leaves a 1-row chasm (lowerTop+1) + 2-block sheer vertical jump (Δy=2 from lowerTop to upperBase-1 = IMPOSSIBLE to jump!)
    const upperSideLeft = archAX >= w / 2;
    const uMin = upperSideLeft ? 0 : Math.floor(w * 0.2);
    const uMax = upperSideLeft ? Math.floor(w * 0.8) : w - 1;
    const upperStartGid = Math.min(6, lower.nextGid + 1);
    const upper = buildInterlockingSubtower(
      owner,
      upperBase,
      blockRows - 1,
      uMin,
      uMax,
      upperStartGid,
      rand,
      (flip * -1) as -1 | 1,
    );

    const archBX = upper.entryX;
    const archBY = upperBase;

    // Fixed Stone '#' landing balcony (3 wide, depth 2) directly beneath Arch B so you can step out & pull/side-pull!
    for (let dx = -1; dx <= 1; dx++) {
      const bx = archBX + dx;
      if (bx >= 0 && bx < w) {
        owner[upperBase - 1]![bx] = 15; // Fixed carved stone balcony!
      }
    }

    warps.push({
      id: 'wp_0',
      pairIndex: 0,
      cellA: [archAX, archAY],
      cellB: [archBX, archBY],
    });

    goalX = upper.topX;

    // World 5 (Master ★): Add Counterweight Lever(s) OR a 2nd Conduit Arch Pair on ~65% of levels!
    if (world === 4 && idxInWorld % 2 === 0 && upper.topGid >= 0 && upper.topGid < 12) {
      // Place a Counterweight Lever in the Lower Monument (or mid-Upper) targeting the final Goal block!
      // Make the block beneath the goal Fixed Stone '#' so the lever is strictly required!
      const leverX = Math.max(0, Math.min(w - 1, archAX + (archAX > 1 ? -2 : 2)));
      if (owner[lowerTop]![leverX]! >= 0 && owner[lowerTop]![leverX] !== 15 && leverX !== archAX) {
        for (let dx = -1; dx <= 1; dx++) {
          const fx = goalX + dx;
          if (fx >= 0 && fx < w && blockRows - 2 >= upperBase && owner[blockRows - 2]![fx] !== upper.topGid) {
            owner[blockRows - 2]![fx] = 15;
          }
        }
        switches.push({
          id: 'sw_0',
          cell: [leverX, lowerTop],
          targetGroupId: upper.topGid,
          targetDepth: 3,
        });
      }
    } else if (world === 4 && idxInWorld % 3 === 1 && w >= 11 && rand() < 0.7) {
      // Twin-Portal Citadel! Add a 2nd isolated side-tower + Mystic Violet Pair 1 Conduit Arch!
      // Place wp_1.cellA on the upperBase row (standing cleanly on the Fixed Stone balcony!)
      // at the opposite end of the upper chamber so it's always reachable & enters cleanly.
      const sideX = upperSideLeft ? w - 2 : 1;
      const sideG = Math.min(10, upper.nextGid);
      const wp1AX = upperSideLeft ? Math.max(0, archBX - 1) : Math.min(w - 1, archBX + 1);
      if (sideG <= 11 && wp1AX !== archBX && owner[upperBase]![wp1AX]! >= 0) {
        // Carve 2-column vertical gap isolating the side crown tower
        const sepX = upperSideLeft ? w - 4 : 3;
        for (let y = upperBase - 1; y < blockRows; y++) {
          owner[y]![sepX] = -1;
          owner[y]![sepX + (upperSideLeft ? 1 : -1)] = -1;
        }
        // Build isolated 2-wide side crown tower with fixed balcony
        owner[upperBase - 1]![sideX] = 15;
        owner[upperBase - 1]![sideX + (upperSideLeft ? 1 : -1)] = 15;
        const sideG2 = Math.min(11, sideG + 1);
        for (let y = upperBase; y < blockRows - 1; y++) {
          owner[y]![sideX] = sideG;
          owner[y]![sideX + (upperSideLeft ? 1 : -1)] = sideG;
        }
        owner[blockRows - 1]![sideX] = sideG2;
        owner[blockRows - 1]![sideX + (upperSideLeft ? 1 : -1)] = sideG2;

        // Place wp_1.cellA at an upper-chamber ledge with guaranteed footing underneath
        const wp1AY = Math.min(blockRows - 2, upperBase + 1);
        owner[wp1AY - 1]![wp1AX] = 15;
        if (owner[wp1AY]![wp1AX] === -1) owner[wp1AY]![wp1AX] = upper.topGid >= 0 ? upper.topGid : 0;

        warps.push({
          id: 'wp_1',
          pairIndex: 1,
          cellA: [wp1AX, wp1AY],
          cellB: [sideX, upperBase],
        });
        goalX = sideX;
      }
    }
  } else {
    // === WORLDS 1, 2, 3: INTERLOCKING MULTI-ROW L/J/U/T TOWERS + OVERHANGS + LEVERS ===
    const tower = buildInterlockingSubtower(owner, 0, blockRows - 1, 0, w - 1, 0, rand, flip);
    spawnX = tower.entryX;
    goalX = tower.topX;

    // Add 1–2 interlocking flanking L / U overhang blocks (spanning 2–4 rows!) so pulling/pushing interacts vertically
    let nextG = tower.nextGid;
    const flankCount = world >= 1 ? 2 : 1;
    for (let f = 0; f < flankCount && nextG <= 10; f++) {
      const fx = f % 2 === 0 ? (flip > 0 ? w - 1 : 0) : (flip > 0 ? 0 : w - 1);
      const inDir = fx === 0 ? 1 : -1;
      const g = nextG++;
      const y0 = Math.floor(rand() * Math.max(1, blockRows - 3));
      const heightSpan = Math.min(blockRows - 1 - y0, 2 + Math.floor(rand() * 2));
      for (let dy = 0; dy <= heightSpan; dy++) {
        if (owner[y0 + dy]![fx] === -1) owner[y0 + dy]![fx] = g;
      }
      // Foot & overhang canopy arm
      if (owner[y0]![fx + inDir] === -1) owner[y0]![fx + inDir] = g;
      if (owner[y0 + heightSpan]![fx + inDir] === -1) owner[y0 + heightSpan]![fx + inDir] = g;
    }

    // World 3 (Sakura): Fixed Stone '#' chambers + Counterweight Levers (75% of levels)
    if (world === 2 && idxInWorld % 4 !== 3 && tower.topGid >= 0 && tower.topGid < 12) {
      fixedDepth = 1;
      // Place Fixed Stone '#' under the goal row so the goal block is unpullable without the lever!
      for (let dx = -1; dx <= 1; dx++) {
        const fx = goalX + dx;
        if (fx >= 0 && fx < w && blockRows >= 3 && owner[blockRows - 2]![fx] !== tower.topGid) {
          owner[blockRows - 2]![fx] = 15;
        }
      }
      // Place Counterweight Lever on an accessible mid-height block
      const leverY = Math.max(1, blockRows - 3);
      const leverXs: number[] = [];
      for (let x = 0; x < w; x++) {
        const g = owner[leverY]![x]!;
        if (g >= 0 && g !== 15 && g !== tower.topGid) leverXs.push(x);
      }
      if (leverXs.length > 0) {
        const lx = leverXs[Math.floor(rand() * leverXs.length)]!;
        // Ensure standing clearance directly above lever cell
        if (leverY + 1 < blockRows) owner[leverY + 1]![lx] = -1;
        switches.push({
          id: 'sw_0',
          cell: [lx, leverY],
          targetGroupId: tower.topGid,
          targetDepth: 3,
        });
      }
    }
  }

  // Remap group IDs cleanly to 0..K-1 (<= 11 movable) so we never exceed MAX_MOVABLE_GROUPS = 12
  const usedMovables = new Set<number>();
  for (let y = 0; y < blockRows; y++) {
    for (let x = 0; x < w; x++) {
      const g = owner[y]![x]!;
      if (g >= 0 && g < 15) usedMovables.add(g);
    }
  }
  const sortedIds = Array.from(usedMovables).sort((a, b) => a - b);
  const remap = new Map<number, number>();
  sortedIds.forEach((oldId, i) => remap.set(oldId, Math.min(11, i)));

  const grid: string[][] = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  for (let y = 0; y < blockRows; y++) {
    const rowIdx = h - 1 - y;
    for (let x = 0; x < w; x++) {
      const g = owner[y]![x]!;
      if (g === 15) {
        grid[rowIdx]![x] = '#';
      } else if (g >= 0) {
        grid[rowIdx]![x] = idChar(remap.get(g)!);
      }
    }
  }
  grid[0]![goalX] = 'G';

  const remappedSwitches: SwitchSpec[] = switches
    .filter((s) => remap.has(s.targetGroupId))
    .map((s) => ({
      ...s,
      targetGroupId: remap.get(s.targetGroupId)!,
    }));

  return {
    id: `w${world}_${idxInWorld}`,
    title: 'Candidate',
    parMoves: 8,
    spawn: [spawnX, 0, 1],
    initialDepths: fixedDepth > 0 ? { 15: fixedDepth as DepthLayer } : undefined,
    switches: remappedSwitches,
    warps,
    grid: grid.map((r) => r.join('')),
  };
}

function serializeLevel(
  spec: AsciiLevelSpec,
  themeIdx: number,
  solvedMinMoves: number,
  title: string,
): PackedEntry {
  const parsed = parseAsciiLevel(spec);
  const fixedGroup = parsed.groups.find((g) => g.fixed);
  const swStr = parsed.switches
    .map((s) => `${s.cell[0]},${s.cell[1]},${s.targetGroupId},${s.targetDepth}`)
    .join(';');
  const wpStr = (parsed.warps ?? [])
    .map((w) => `${w.cellA[0]},${w.cellA[1]},${w.cellB[0]},${w.cellB[1]},${w.pairIndex}`)
    .join(';');

  return {
    title,
    themeIdx,
    w: parsed.width,
    h: parsed.height,
    sx: parsed.spawn[0],
    gx: parsed.goal[0],
    gy: parsed.goal[1],
    par: solvedMinMoves,
    gridRle: rleEncodeGrid(spec.grid),
    fixedDepth: fixedGroup ? fixedGroup.initialDepth : 0,
    sw: swStr,
    wp: wpStr,
  };
}

function main(): void {
  const start = performance.now();
  const entries: PackedEntry[] = [];
  const seenGrids = new Set<string>();

  for (let world = 0; world < 5; world++) {
    const rand = lcg(20261230 + world * 81919);
    const titles = CHAPTER_TITLES[world]!;
    let worldParSum = 0;
    let worldMaxPar = 0;
    let worldPushSum = 0;
    let worldSideSum = 0;
    let worldWarpCount = 0;
    let worldSwitchCount = 0;

    for (let idx = 0; idx < 50; idx++) {
      const baseTitle = titles[idx % titles.length]!;
      const title = idx < titles.length ? baseTitle : `${baseTitle} II`;

      // Keep Levels #1–#5 as friendly curated tutorials
      if (world === 0 && idx < TUTORIAL_OPENERS.length) {
        const op = TUTORIAL_OPENERS[idx]!;
        const parsed = parseAsciiLevel(op);
        const res = solveLevelBfs(parsed, 40000);
        if (!res.solvable) throw new Error(`Tutorial opener ${op.id} failed BFS!`);
        const entry = serializeLevel(op, world, res.minMoves, op.title);
        seenGrids.add(`${entry.w}x${entry.h}:${entry.gridRle}`);
        entries.push(entry);
        worldParSum += res.minMoves;
        if (res.minMoves > worldMaxPar) worldMaxPar = res.minMoves;
        worldPushSum += res.pushCount;
        worldSideSum += res.sidePullCount;
        continue;
      }

      const t = idx / 49;
      const targetPar =
        world === 0
          ? Math.round(7 + t * 4)
          : world === 1
            ? Math.round(9 + t * 5)
            : world === 2
              ? Math.round(10 + t * 5)
              : world === 3
                ? Math.round(11 + t * 5)
                : Math.round(13 + t * 7);

      let best: { spec: AsciiLevelSpec; res: SolveResult; key: string; score: number } | null = null;
      const attempts = world >= 3 ? 12 : 12;
      const budget = world >= 3 ? 1800 : 1200;

      for (let a = 0; a < attempts; a++) {
        const cand = generateArchitecturalCandidate(world, idx, rand);
        let parsed: ReturnType<typeof parseAsciiLevel>;
        try {
          parsed = parseAsciiLevel(cand);
        } catch {
          continue;
        }
        const key = `${parsed.width}x${parsed.height}:${rleEncodeGrid(cand.grid)}:${cand.warps?.length ?? 0}`;
        if (seenGrids.has(key)) continue;

        const res = solveLevelBfs(parsed, budget);
        if (!res.solvable || res.errors.length > 0 || res.switchBypassCheese || res.warpBypassCheese) {
          continue;
        }

        const score =
          res.minMoves * 12 +
          res.pushCount * 35 +
          res.sidePullCount * 16 +
          res.switchCount * 18 +
          (parsed.warps?.length ?? 0) * 20 +
          Math.min(res.statesExplored, 600) * 0.1;

        if (!best || score > best.score) {
          best = { spec: cand, res, key, score };
        }
        // Early accept when we hit an awesome high-par, mechanically rich puzzle!
        if (
          res.minMoves >= targetPar &&
          res.sidePullCount >= 1 &&
          (world < 4 || res.minMoves >= targetPar + 1)
        ) {
          break;
        }
      }

      // Safety fallback if needed
      let guard = 0;
      while (!best && guard++ < 60) {
        // Fallback to single-arch or interlocking tower if twin-portal was tight
        const fallbackWorld = guard > 25 ? (world === 4 ? 3 : world) : world;
        const cand = generateArchitecturalCandidate(fallbackWorld, idx, rand);
        try {
          const parsed = parseAsciiLevel(cand);
          const key = `${parsed.width}x${parsed.height}:${rleEncodeGrid(cand.grid)}:${guard}`;
          const res = solveLevelBfs(parsed, 3500);
          if (res.solvable && res.errors.length === 0 && !res.switchBypassCheese && !res.warpBypassCheese) {
            best = { spec: cand, res, key, score: res.minMoves };
          }
        } catch {
          continue;
        }
      }

      if (!best) throw new Error(`Failed to generate world ${world} idx ${idx}`);

      seenGrids.add(best.key);
      const entry = serializeLevel(best.spec, world, best.res.minMoves, title);
      entries.push(entry);

      worldParSum += best.res.minMoves;
      if (best.res.minMoves > worldMaxPar) worldMaxPar = best.res.minMoves;
      worldPushSum += best.res.pushCount;
      worldSideSum += best.res.sidePullCount;
      if (entry.wp.length > 0) worldWarpCount++;
      if (entry.sw.length > 0) worldSwitchCount++;
    }

    console.log(
      `World ${world + 1}: 50 levels | avgPar=${(worldParSum / 50).toFixed(1)} (max ${worldMaxPar}) | ` +
        `pushBacks=${worldPushSum} | sidePulls=${worldSideSum} | levers=${worldSwitchCount} | warps=${worldWarpCount}`,
    );
  }

  const lines: string[] = [
    '// Auto-generated by scripts/generate-250-levels.ts — 250 progressive, BFS-verified levels across 5 worlds.',
    '// Tuple: [title, themeIdx, w, h, spawnX, goalX, goalY, parMoves, gridRle, fixedDepth, switchStr, warpStr]',
    '',
    'export type PackedLevelTuple = readonly [',
    '  string, number, number, number, number, number, number, number, string, number, string, string,',
    '];',
    '',
    'export const PACKED_LEVEL_BANK: ReadonlyArray<PackedLevelTuple> = [',
  ];

  for (const e of entries) {
    lines.push(
      `  [${JSON.stringify(e.title)},${e.themeIdx},${e.w},${e.h},${e.sx},${e.gx},${e.gy},${e.par},${JSON.stringify(e.gridRle)},${e.fixedDepth},${JSON.stringify(e.sw)},${JSON.stringify(e.wp)}],`,
    );
  }
  lines.push('];', '');

  const outPath = path.resolve(process.cwd(), 'src/levels/levelBank.ts');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(
    `\nWrote ${entries.length} progressive challenge levels to src/levels/levelBank.ts (${kb} KB raw) in ${((performance.now() - start) / 1000).toFixed(1)}s.`,
  );
}

main();
