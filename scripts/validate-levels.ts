import { solveLevelBfs } from '../src/core/solver.ts';
import { STARTER_LEVELS } from '../src/levels/starterLevels.ts';
import type { LevelData } from '../src/core/types.ts';

async function loadLevels(): Promise<ReadonlyArray<LevelData>> {
  try {
    const mod = await import('../src/levels/campaign.ts');
    if (Array.isArray(mod.CAMPAIGN_LEVELS) && mod.CAMPAIGN_LEVELS.length > 0) {
      return mod.CAMPAIGN_LEVELS;
    }
  } catch {
    // Campaign is authored in Milestone 4; fall back to starter levels during Milestones 1-3.
  }
  return STARTER_LEVELS;
}

async function main(): Promise<void> {
  const levels = await loadLevels();
  let failures = 0;

  console.log(`Validating ${levels.length} level(s) with exact canonical BFS...`);
  for (const lvl of levels) {
    const res = solveLevelBfs(lvl);
    const status = res.solvable && res.errors.length === 0 ? 'PASS' : 'FAIL';
    console.log(
      `  [${status}] ${lvl.id} ("${lvl.title}") | minMoves=${res.minMoves} (par=${lvl.parMoves}) | states=${res.statesExplored}`,
    );
    if (res.errors.length > 0) {
      failures++;
      for (const err of res.errors) {
        console.error(`         -> ${err}`);
      }
    }
  }

  if (failures > 0) {
    console.error(`\nLevel validation FAILED (${failures} level(s) with errors).`);
    process.exit(1);
  }
  console.log(`\nAll ${levels.length} level(s) PASSED canonical BFS & cheese audit.`);
}

main();
