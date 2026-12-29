import { describe, expect, it } from 'vitest';
import {
  CODEC_MAGIC,
  CODEC_VERSION,
  CorruptBlueprintError,
  FLAG_V11_WARPS,
  QR_V11_ECM_MAX_CHARS,
  UnsupportedLevelFeatureError,
  crc16Ccitt,
  decodeBlueprintToLevel,
  encodeLevelToBlueprint,
} from '../../src/io/codec.ts';
import { STARTER_LEVELS } from '../../src/levels/starterLevels.ts';

describe('#L= 2-Mode Adaptive Binary Codec + CRC-16/CCITT', () => {
  it('round-trips Mode 0 (NibbleRLE) and Mode 1 (deflate-raw) within QR V11 EC-M budget', async () => {
    for (const lvl of STARTER_LEVELS) {
      const code0 = await encodeLevelToBlueprint(lvl, { forceMode: 0 });
      const code1 = await encodeLevelToBlueprint(lvl, { forceMode: 1 });
      const autoCode = await encodeLevelToBlueprint(lvl);

      expect(autoCode.length).toBeLessThanOrEqual(QR_V11_ECM_MAX_CHARS);

      for (const code of [code0, code1, autoCode]) {
        const decoded = await decodeBlueprintToLevel(`#L=${code}`, lvl.id, lvl.title);
        expect(decoded.width).toBe(lvl.width);
        expect(decoded.height).toBe(lvl.height);
        expect(decoded.parMoves).toBe(lvl.parMoves);
        expect(decoded.spawn).toEqual(lvl.spawn);
        expect(decoded.goal).toEqual(lvl.goal);
        expect(decoded.groups.length).toBe(lvl.groups.length);
        expect(decoded.switches.length).toBe(lvl.switches.length);
      }
    }
  });

  it('rejects corrupted / truncated Blueprint Codes via CRC-16/CCITT', async () => {
    const code = await encodeLevelToBlueprint(STARTER_LEVELS[0]!);
    const flipped = (code[code.length - 1] === 'A' ? 'B' : 'A');
    const corrupted = code.slice(0, -1) + flipped;
    await expect(decodeBlueprintToLevel(corrupted)).rejects.toThrow(CorruptBlueprintError);
  });

  it('throws explicit UnsupportedLevelFeatureError when flags & bit1 (v1.1 warps) is set', async () => {
    const body = new Uint8Array([
      CODEC_MAGIC,
      CODEC_VERSION,
      FLAG_V11_WARPS,
      4, 4, 0, 0, 1, 2, 2, 3, 0, 0, 0,
    ]);
    const crc = crc16Ccitt(body);
    const full = new Uint8Array(body.length + 2);
    full.set(body, 0);
    full[body.length] = (crc >> 8) & 0xff;
    full[body.length + 1] = crc & 0xff;
    const b64 = Buffer.from(full).toString('base64url');
    await expect(decodeBlueprintToLevel(b64)).rejects.toThrow(UnsupportedLevelFeatureError);
  });
});
