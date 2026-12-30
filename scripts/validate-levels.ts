import { solveLevelBfs } from '../src/core/solver.ts';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_LEVELS } from '../src/levels/campaign.ts';

function main(): void {
  const levels = CAMPAIGN_LEVELS;
  let failures = 0;
  let totalStates = 0;
  const start = performance.now();

  console.log(`Validating all ${levels.length} campaign levels with exact canonical BFS...`);

  for (const ch of CAMPAIGN_CHAPTERS) {
    let parSum = 0;
    let maxPar = 0;
    let pushSum = 0;
    let sideSum = 0;
    let swCount = 0;
    let wpCount = 0;

    for (let i = ch.startIndex; i < ch.startIndex + ch.count; i++) {
      const lvl = levels[i]!;
      const res = solveLevelBfs(lvl, 60000);
      totalStates += res.statesExplored;
      if (!res.solvable || res.errors.length > 0) {
        failures++;
        console.error(`  [FAIL] ${lvl.id} ("${lvl.title}"): ${res.errors.join('; ')}`);
      }
      parSum += res.minMoves;
      if (res.minMoves > maxPar) maxPar = res.minMoves;
      pushSum += res.pushCount;
      sideSum += res.sidePullCount;
      if (lvl.switches.length > 0) swCount++;
      if ((lvl.warps?.length ?? 0) > 0) wpCount++;
    }

    console.log(
      `  ${ch.label.padEnd(9)} (#${ch.startIndex + 1}–#${ch.startIndex + ch.count}): ` +
        `avgPar=${(parSum / ch.count).toFixed(1)}, maxPar=${maxPar}, ` +
        `pushBacks=${pushSum}, sidePulls=${sideSum}, levers=${swCount}, warps=${wpCount}`,
    );
  }

  const ms = (performance.now() - start).toFixed(0);
  if (failures > 0) {
    console.error(`\nLevel validation FAILED (${failures}/${levels.length} levels with errors).`);
    process.exit(1);
  }
  console.log(
    `\nAll ${levels.length} levels PASSED canonical BFS & cheese audit in ${ms} ms (${totalStates.toLocaleString()} states explored).`,
  );
}

main();
