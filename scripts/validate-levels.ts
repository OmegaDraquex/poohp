import { solveLevelBfs } from '../src/core/solver.ts';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign.ts';

function main(): void {
  const levels = CAMPAIGN_LEVELS;
  let failures = 0;
  let totalStates = 0;
  const start = performance.now();

  console.log(`Validating all ${levels.length} campaign levels with exact canonical BFS...`);
  for (const lvl of levels) {
    const res = solveLevelBfs(lvl, 60000);
    totalStates += res.statesExplored;
    if (!res.solvable || res.errors.length > 0) {
      failures++;
      console.error(`  [FAIL] ${lvl.id} ("${lvl.title}"): ${res.errors.join('; ')}`);
    }
  }

  const ms = (performance.now() - start).toFixed(0);
  if (failures > 0) {
    console.error(`\nLevel validation FAILED (${failures}/${levels.length} levels with errors).`);
    process.exit(1);
  }
  console.log(
    `All ${levels.length} levels PASSED canonical BFS & cheese audit in ${ms} ms (${totalStates.toLocaleString()} states explored).`,
  );
}

main();
