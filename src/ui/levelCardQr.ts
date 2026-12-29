// Zero-dependency ISO/IEC 18004 QR Code (Versions 1..11, EC Level M, Byte Mode)
// Emits a single-<path> SVG inside a clean Matte Ceramic Level Card.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]!;
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGeneratorPoly(ecLen: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecLen; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j]! ^= poly[j]!;
      next[j + 1]! ^= gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i]!;
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j]! ^= gfMul(gen[j]!, coef);
      }
    }
  }
  return res.subarray(data.length);
}

// EC Level M table for Versions 1..11:
// [version, totalDataBytes, ecBytesPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCoords]
interface QrVersionSpec {
  readonly ver: number;
  readonly dataBytes: number;
  readonly ecPerBlock: number;
  readonly g1Blocks: number;
  readonly g1Data: number;
  readonly g2Blocks: number;
  readonly g2Data: number;
  readonly align: readonly number[];
}

const EC_M_SPECS: ReadonlyArray<QrVersionSpec> = [
  { ver: 1, dataBytes: 16, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
  { ver: 2, dataBytes: 28, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { ver: 3, dataBytes: 44, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { ver: 4, dataBytes: 64, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { ver: 5, dataBytes: 86, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  { ver: 6, dataBytes: 108, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { ver: 7, dataBytes: 124, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  { ver: 8, dataBytes: 154, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
  { ver: 9, dataBytes: 182, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
  { ver: 10, dataBytes: 216, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] },
  { ver: 11, dataBytes: 254, ecPerBlock: 30, g1Blocks: 1, g1Data: 50, g2Blocks: 4, g2Data: 51, align: [6, 30, 54] },
];

// Precomputed 15-bit format strings for EC Level M (00) + Masks 0..7
const FORMAT_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

// Precomputed 18-bit version info for Versions 7..11
const VERSION_INFO: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
  11: 0x0bbf6,
};

export interface QrMatrix {
  readonly version: number;
  readonly size: number;
  readonly modules: Uint8Array; // 1 = dark, 0 = light
}

export function encodeQrMatrix(text: string): QrMatrix {
  const payload = new TextEncoder().encode(text);
  const spec = EC_M_SPECS.find((s) => {
    const countBits = s.ver >= 10 ? 16 : 8;
    const totalBits = 4 + countBits + payload.length * 8;
    return Math.ceil(totalBits / 8) <= s.dataBytes;
  });

  if (!spec) {
    throw new Error(`QR payload (${payload.length} bytes) exceeds Version 11 EC-M limit (251 bytes).`);
  }

  // 1. Build bit stream (Byte mode 0100)
  const bits: number[] = [];
  const pushBits = (val: number, len: number): void => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, spec.ver >= 10 ? 16 : 8);
  for (let i = 0; i < payload.length; i++) pushBits(payload[i]!, 8);

  const maxBits = spec.dataBytes * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]!;
    dataBytes[i >> 3] = b;
  }
  const padBytes = [0xec, 0x11];
  for (let i = bits.length >> 3, p = 0; i < spec.dataBytes; i++, p++) {
    dataBytes[i] = padBytes[p & 1]!;
  }

  // 2. Split into RS blocks & interleave
  const dBlocks: Uint8Array[] = [];
  const eBlocks: Uint8Array[] = [];
  let off = 0;
  for (let i = 0; i < spec.g1Blocks; i++) {
    const blk = dataBytes.subarray(off, off + spec.g1Data);
    off += spec.g1Data;
    dBlocks.push(blk);
    eBlocks.push(rsEncode(blk, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const blk = dataBytes.subarray(off, off + spec.g2Data);
    off += spec.g2Data;
    dBlocks.push(blk);
    eBlocks.push(rsEncode(blk, spec.ecPerBlock));
  }

  const maxD = Math.max(spec.g1Data, spec.g2Data);
  const codewords: number[] = [];
  for (let i = 0; i < maxD; i++) {
    for (const b of dBlocks) if (i < b.length) codewords.push(b[i]!);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const b of eBlocks) codewords.push(b[i]!);
  }

  // 3. Place function patterns
  const size = spec.ver * 4 + 17;
  const modules = new Uint8Array(size * size);
  const isFunc = new Uint8Array(size * size);

  const setFunc = (x: number, y: number, dark: boolean): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    modules[y * size + x] = dark ? 1 : 0;
    isFunc[y * size + x] = 1;
  };

  const drawFinder = (cx: number, cy: number): void => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        setFunc(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(i, 6, i % 2 === 0);
    setFunc(6, i, i % 2 === 0);
  }

  // Alignment patterns
  const al = spec.align;
  for (let i = 0; i < al.length; i++) {
    for (let j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) {
        continue;
      }
      const ax = al[i]!;
      const ay = al[j]!;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunc(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // Reserve format areas + dark module
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8 * size + i]) setFunc(i, 8, false);
    if (!isFunc[i * size + 8]) setFunc(8, i, false);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(size - 1 - i, 8, false);
    setFunc(8, size - 1 - i, false);
  }
  setFunc(8, size - 8, true);

  // Version info for V7..V11
  const vInfo = VERSION_INFO[spec.ver];
  if (vInfo !== undefined) {
    for (let i = 0; i < 18; i++) {
      const bit = ((vInfo >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // 4. Zig-zag data placement
  let bitIdx = 0;
  const totalCodeBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const y = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (isFunc[y * size + x]) continue;
        let dark = false;
        if (bitIdx < totalCodeBits) {
          dark = ((codewords[bitIdx >> 3]! >> (7 - (bitIdx & 7))) & 1) === 1;
        }
        modules[y * size + x] = dark ? 1 : 0;
        bitIdx++;
      }
    }
  }

  // 5. Apply Mask 0 ((x + y) % 2 === 0) — crisp, deterministic, fast
  const maskId = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isFunc[y * size + x] && (x + y) % 2 === 0) {
        modules[y * size + x]! ^= 1;
      }
    }
  }

  // Write format string for EC-M + Mask 0
  const fmt = FORMAT_M[maskId]!;
  for (let i = 0; i <= 5; i++) setFunc(8, i, ((fmt >> i) & 1) === 1);
  setFunc(8, 7, ((fmt >> 6) & 1) === 1);
  setFunc(8, 8, ((fmt >> 7) & 1) === 1);
  setFunc(7, 8, ((fmt >> 8) & 1) === 1);
  for (let i = 9; i < 15; i++) setFunc(14 - i, 8, ((fmt >> i) & 1) === 1);
  for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, ((fmt >> i) & 1) === 1);
  for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, ((fmt >> i) & 1) === 1);

  return { version: spec.ver, size, modules };
}

/**
 * Generates a single-<path> SVG Level Card (Matte Ceramic palette) for OS camera scanning.
 */
export function buildLevelCardSvg(url: string, title: string, parMoves: number): string {
  const qr = encodeQrMatrix(url);
  const quiet = 4;
  const totalMod = qr.size + quiet * 2;
  const qrPx = 240;
  const cell = qrPx / totalMod;
  const ox = 40;
  const oy = 76;

  // Build single <path> with run-length merged horizontal spans
  const parts: string[] = [];
  for (let y = 0; y < qr.size; y++) {
    let x = 0;
    while (x < qr.size) {
      if (qr.modules[y * qr.size + x] === 1) {
        let run = 1;
        while (x + run < qr.size && qr.modules[y * qr.size + x + run] === 1) run++;
        const px = (ox + (x + quiet) * cell).toFixed(2);
        const py = (oy + (y + quiet) * cell).toFixed(2);
        const w = (run * cell + 0.04).toFixed(2);
        const h = (cell + 0.04).toFixed(2);
        parts.push(`M${px},${py}h${w}v${h}h-${w}z`);
        x += run;
      } else {
        x++;
      }
    }
  }

  const safeTitle = title.replace(/[<>&"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 384" width="320" height="384">
  <rect width="320" height="384" rx="22" fill="#2B3340"/>
  <rect x="12" y="12" width="296" height="360" rx="16" fill="#FAF6EE"/>
  <text x="160" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="700" letter-spacing="2" fill="#D94F2A">POOHP LEVEL CARD</text>
  <text x="160" y="64" text-anchor="middle" font-family="system-ui,sans-serif" font-size="17" font-weight="700" fill="#1E242E">${safeTitle}</text>
  <rect x="${ox}" y="${oy}" width="${qrPx}" height="${qrPx}" rx="8" fill="#FFFFFF"/>
  <path d="${parts.join('')}" fill="#1E242E"/>
  <text x="160" y="340" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#2C7EC9">Par: ${parMoves} moves  •  QR V${qr.version} EC-M</text>
  <text x="160" y="358" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" fill="#556070">Scan with your phone camera to play</text>
</svg>`;
}
