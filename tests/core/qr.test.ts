import { describe, expect, it } from 'vitest';
import { buildLevelCardSvg, encodeQrMatrix } from '../../src/ui/levelCardQr.ts';
import { encodeLevelToBlueprint } from '../../src/io/codec.ts';
import { CAMPAIGN_LEVELS } from '../../src/levels/campaign.ts';

describe('SVG Level Card QR Generator', () => {
  it('encodes all 15 campaign Blueprint URLs into valid single-<path> SVG Level Cards', async () => {
    for (const lvl of CAMPAIGN_LEVELS) {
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
