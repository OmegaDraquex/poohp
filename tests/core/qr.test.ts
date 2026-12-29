import { describe, expect, it } from 'vitest';
import { buildLevelCardSvg, encodeQrMatrix } from '../../src/ui/levelCardQr.ts';
import { encodeLevelToBlueprint } from '../../src/io/codec.ts';
import { CAMPAIGN_LEVELS } from '../../src/levels/campaign.ts';

describe('SVG Level Card QR Generator', () => {
  it('encodes Blueprint URLs across all 5 biome chapters (250-level bank) into valid single-<path> SVG Level Cards', async () => {
    expect(CAMPAIGN_LEVELS.length).toBe(250);
    // Sample 25 levels evenly across all 5 chapters (indices 0, 10, 20, ..., 240)
    for (let i = 0; i < CAMPAIGN_LEVELS.length; i += 10) {
      const lvl = CAMPAIGN_LEVELS[i]!;
      const code = await encodeLevelToBlueprint(lvl);
      const url = `https://ajbianchi.com/poohp/#L=${code}`;
      expect(url.length).toBeLessThanOrEqual(251);

      const qr = encodeQrMatrix(url);
      expect(qr.version).toBeGreaterThanOrEqual(1);
      expect(qr.version).toBeLessThanOrEqual(11);

      const svg = buildLevelCardSvg(url, lvl.title, lvl.parMoves);
      expect(svg).toContain('<svg ');
      expect((svg.match(/<path /g) ?? []).length).toBe(1);
      expect(svg).toContain('POOHP LEVEL CARD');
    }
  });
});
