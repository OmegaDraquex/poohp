import { describe, expect, it } from 'vitest';
import { parseAsciiLevel } from '../../src/core/levelLoader.ts';
import { solveLevelBfs } from '../../src/core/solver.ts';
import { STARTER_LEVELS } from '../../src/levels/starterLevels.ts';

describe('Canonical BFS Solver & Cheese Audit', () => {
  it('solves all 3 starter levels with parMoves >= 3 and zero switch cheese', () => {
    for (const lvl of STARTER_LEVELS) {
      const res = solveLevelBfs(lvl);
      expect(res.errors).toEqual([]);
      expect(res.solvable).toBe(true);
      expect(res.minMoves).toBeGreaterThanOrEqual(3);
      expect(res.switchBypassCheese).toBe(false);
    }
  });

  it('catches impossible Δy=2 ledges as unsolvable', () => {
    const impossible = parseAsciiLevel({
      id: 'impossible_dy2',
      title: 'Too Tall',
      parMoves: 3,
      spawn: [0, 0, 1],
      grid: [
        '..G',
        '..0',
        '...',
        '...',
      ],
    });
    const res = solveLevelBfs(impossible);
    expect(res.solvable).toBe(false);
  });

  it('flags Par < 3 cheese levels', () => {
    const trivial = parseAsciiLevel({
      id: 'cheese_1move',
      title: 'Too Easy',
      parMoves: 1,
      spawn: [0, 0, 1],
      grid: [
        'G..',
        '0..',
      ],
    });
    const res = solveLevelBfs(trivial);
    expect(res.solvable).toBe(true);
    expect(res.minMoves).toBeLessThan(3);
    expect(res.errors.length).toBeGreaterThan(0);
  });
});
