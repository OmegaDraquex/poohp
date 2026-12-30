// 2-mode adaptive binary level codec (#L=<base64url>) + CRC-16/CCITT.
// Mode 0: NibbleRLE (sync fallback for WebView < 103)
// Mode 1: Raw nibbles + native CompressionStream('deflate-raw')

import { FIXED_GROUP_ID, MAX_MOVABLE_GROUPS } from '../core/constants.ts';
import type { DepthLayer, LevelData, SwitchSpec, WarpSpec } from '../core/types.ts';

export const CODEC_MAGIC = 0xb5;
export const CODEC_VERSION = 0x01;
export const FLAG_DEFLATE_RAW = 0x01; // bit 0
export const FLAG_V11_WARPS = 0x02; // bit 1 (reserved for v1.1 Conduit Arches)
export const FLAG_HAS_SWITCHES = 0x04; // bit 2
export const FLAG_PAR_U16 = 0x40; // bit 6
export const QR_V11_ECM_MAX_CHARS = 251;

const EMPTY_NIBBLE = 14;

export class UnsupportedLevelFeatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedLevelFeatureError';
  }
}

export class CorruptBlueprintError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CorruptBlueprintError';
  }
}

export function crc16Ccitt(data: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i]! << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  const b64 =
    typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const clean = str.trim().replace(/^#?L=/i, '');
  if (!/^[A-Za-z0-9_-]+$/.test(clean)) {
    throw new CorruptBlueprintError('Invalid Base64URL characters in Blueprint Code.');
  }
  const pad = (4 - (clean.length % 4)) % 4;
  const b64 = clean.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad);
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

/** Mode 0: NibbleRLE — packs [nibble:4 | (runLen - 1):4] per byte (runLen 1..16). */
export function encodeNibbleRle(nibbles: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < nibbles.length) {
    const val = nibbles[i]! & 0x0f;
    let run = 1;
    while (i + run < nibbles.length && run < 16 && (nibbles[i + run]! & 0x0f) === val) {
      run++;
    }
    out.push((val << 4) | (run - 1));
    i += run;
  }
  return new Uint8Array(out);
}

export function decodeNibbleRle(encoded: Uint8Array, expectedCount: number): Uint8Array {
  const out = new Uint8Array(expectedCount);
  let pos = 0;
  for (let i = 0; i < encoded.length; i++) {
    const byte = encoded[i]!;
    const val = (byte >> 4) & 0x0f;
    const run = (byte & 0x0f) + 1;
    for (let r = 0; r < run && pos < expectedCount; r++) {
      out[pos++] = val;
    }
  }
  if (pos !== expectedCount) {
    throw new CorruptBlueprintError(`NibbleRLE decoded ${pos} cells, expected ${expectedCount}.`);
  }
  return out;
}

function packRawNibbles(nibbles: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(nibbles.length / 2));
  for (let i = 0; i < nibbles.length; i += 2) {
    const hi = nibbles[i]! & 0x0f;
    const lo = i + 1 < nibbles.length ? nibbles[i + 1]! & 0x0f : 0;
    out[i >> 1] = (hi << 4) | lo;
  }
  return out;
}

function unpackRawNibbles(packed: Uint8Array, expectedCount: number): Uint8Array {
  const out = new Uint8Array(expectedCount);
  for (let i = 0; i < expectedCount; i++) {
    const byte = packed[i >> 1] ?? 0;
    out[i] = i % 2 === 0 ? (byte >> 4) & 0x0f : byte & 0x0f;
  }
  return out;
}

async function deflateRawNative(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    await writer.write(new Uint8Array(data));
    await writer.close();
    const chunks: Uint8Array[] = [];
    const reader = cs.readable.getReader();
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    const merged = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      merged.set(c, off);
      off += c.length;
    }
    return merged;
  } catch {
    return null;
  }
}

async function inflateRawNative(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new UnsupportedLevelFeatureError('Browser lacks DecompressionStream("deflate-raw").');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(new Uint8Array(data));
  await writer.close();
  const chunks: Uint8Array[] = [];
  const reader = ds.readable.getReader();
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const merged = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    merged.set(c, off);
    off += c.length;
  }
  return merged;
}

export async function encodeLevelToBlueprint(
  level: LevelData,
  options?: { forceMode?: 0 | 1 },
): Promise<string> {
  const cellCount = level.width * level.height;
  const nibbles = new Uint8Array(cellCount);
  nibbles.fill(EMPTY_NIBBLE);

  let fixedMask = 0;
  for (const g of level.groups) {
    if (g.fixed) fixedMask |= 1 << (g.id & 0x0f);
    for (const [cx, cy] of g.cells) {
      nibbles[cy * level.width + cx] = g.id & 0x0f;
    }
  }

  const rlePayload = encodeNibbleRle(nibbles);
  let useDeflate = false;
  let gridPayload = rlePayload;

  if (options?.forceMode !== 0) {
    const rawPacked = packRawNibbles(nibbles);
    const deflated = await deflateRawNative(rawPacked);
    if (deflated && (options?.forceMode === 1 || deflated.length < rlePayload.length)) {
      useDeflate = true;
      gridPayload = deflated;
    }
  }

  let flags = 0;
  if (useDeflate) flags |= FLAG_DEFLATE_RAW;
  if ((level.warps?.length ?? 0) > 0) flags |= FLAG_V11_WARPS;
  if (level.switches.length > 0) flags |= FLAG_HAS_SWITCHES;
  const parU16 = level.parMoves > 255;
  if (parU16) flags |= FLAG_PAR_U16;

  const bytes: number[] = [
    CODEC_MAGIC,
    CODEC_VERSION,
    flags,
    level.width & 0xff,
    level.height & 0xff,
    level.spawn[0] & 0xff,
    level.spawn[1] & 0xff,
    level.spawn[2] & 0xff,
    level.goal[0] & 0xff,
    level.goal[1] & 0xff,
  ];

  if (parU16) {
    bytes.push((level.parMoves >> 8) & 0xff, level.parMoves & 0xff);
  } else {
    bytes.push(level.parMoves & 0xff);
  }

  // fixedMask (2 B, big-endian)
  bytes.push((fixedMask >> 8) & 0xff, fixedMask & 0xff);

  // Group metadata: count (1 B), then 2 B per group: [id:4 | color:4], [initDepth:2 | minD:2 | maxD:2 | fixed:1 | 0]
  bytes.push(level.groups.length & 0xff);
  for (const g of level.groups) {
    bytes.push(((g.id & 0x0f) << 4) | (g.colorIndex & 0x0f));
    bytes.push(
      ((g.initialDepth & 0x03) << 6) |
        ((g.minDepth & 0x03) << 4) |
        ((g.maxDepth & 0x03) << 2) |
        (g.fixed ? 0x02 : 0x00),
    );
  }

  // Optional Switches (2 B each)
  if (level.switches.length > 0) {
    bytes.push(level.switches.length & 0xff);
    for (const sw of level.switches) {
      bytes.push(((sw.cell[0] & 0x0f) << 4) | (sw.cell[1] & 0x0f));
      bytes.push(((sw.targetGroupId & 0x0f) << 4) | (sw.targetDepth & 0x0f));
    }
  }

  // Optional Paired Conduit Arches (3 B each)
  const warps = level.warps ?? [];
  if (warps.length > 0) {
    bytes.push(warps.length & 0xff);
    for (const w of warps) {
      bytes.push(((w.cellA[0] & 0x0f) << 4) | (w.cellA[1] & 0x0f));
      bytes.push(((w.cellB[0] & 0x0f) << 4) | (w.cellB[1] & 0x0f));
      bytes.push(w.pairIndex & 0x03);
    }
  }

  for (let i = 0; i < gridPayload.length; i++) {
    bytes.push(gridPayload[i]!);
  }

  const body = new Uint8Array(bytes);
  const crc = crc16Ccitt(body);
  const full = new Uint8Array(body.length + 2);
  full.set(body, 0);
  full[body.length] = (crc >> 8) & 0xff;
  full[body.length + 1] = crc & 0xff;

  return toBase64Url(full);
}

export async function decodeBlueprintToLevel(
  code: string,
  id = 'custom',
  title = 'Blueprint Level',
): Promise<LevelData> {
  const full = fromBase64Url(code);
  if (full.length < 15) {
    throw new CorruptBlueprintError('Blueprint Code is too short.');
  }

  const body = full.subarray(0, full.length - 2);
  const expectedCrc = (full[full.length - 2]! << 8) | full[full.length - 1]!;
  const actualCrc = crc16Ccitt(body);
  if (expectedCrc !== actualCrc) {
    throw new CorruptBlueprintError('Blueprint Code checksum mismatch (link may be truncated).');
  }

  let off = 0;
  const magic = body[off++]!;
  if (magic !== CODEC_MAGIC) {
    throw new CorruptBlueprintError(`Invalid Blueprint magic byte: 0x${magic.toString(16)}.`);
  }
  const version = body[off++]!;
  if (version !== CODEC_VERSION) {
    throw new UnsupportedLevelFeatureError(`Unsupported Blueprint version: ${version}.`);
  }

  const flags = body[off++]!;

  const width = body[off++]!;
  const height = body[off++]!;
  const spawnX = body[off++]!;
  const spawnY = body[off++]!;
  const spawnZ = body[off++]!;
  const goalX = body[off++]!;
  const goalY = body[off++]!;

  const parMoves =
    (flags & FLAG_PAR_U16) !== 0
      ? (body[off++]! << 8) | body[off++]!
      : body[off++]!;

  const fixedMask = (body[off++]! << 8) | body[off++]!;
  const groupCount = body[off++]!;

  const groupMeta = new Map<
    number,
    {
      id: number;
      colorIndex: number;
      fixed: boolean;
      initialDepth: DepthLayer;
      minDepth: DepthLayer;
      maxDepth: DepthLayer;
      cells: Array<readonly [number, number]>;
    }
  >();

  for (let i = 0; i < groupCount; i++) {
    const b0 = body[off++]!;
    const b1 = body[off++]!;
    const gid = (b0 >> 4) & 0x0f;
    const colorIndex = b0 & 0x0f;
    const initialDepth = ((b1 >> 6) & 0x03) as DepthLayer;
    const minDepth = ((b1 >> 4) & 0x03) as DepthLayer;
    const maxDepth = ((b1 >> 2) & 0x03) as DepthLayer;
    const fixed = ((b1 & 0x02) !== 0) || ((fixedMask & (1 << gid)) !== 0) || gid === FIXED_GROUP_ID;
    groupMeta.set(gid, {
      id: gid,
      colorIndex,
      fixed,
      initialDepth,
      minDepth,
      maxDepth,
      cells: [],
    });
  }

  const switches: SwitchSpec[] = [];
  if ((flags & FLAG_HAS_SWITCHES) !== 0) {
    const swCount = body[off++]!;
    for (let i = 0; i < swCount; i++) {
      const b0 = body[off++]!;
      const b1 = body[off++]!;
      switches.push({
        id: `sw_${i}`,
        cell: [(b0 >> 4) & 0x0f, b0 & 0x0f],
        targetGroupId: (b1 >> 4) & 0x0f,
        targetDepth: (b1 & 0x03) as DepthLayer,
      });
    }
  }

  const warps: WarpSpec[] = [];
  if ((flags & FLAG_V11_WARPS) !== 0) {
    const warpCount = body[off++]!;
    for (let i = 0; i < warpCount; i++) {
      const b0 = body[off++]!;
      const b1 = body[off++]!;
      const b2 = body[off++]!;
      warps.push({
        id: `wp_${i}`,
        pairIndex: (b2 & 0x01) as 0 | 1,
        cellA: [(b0 >> 4) & 0x0f, b0 & 0x0f],
        cellB: [(b1 >> 4) & 0x0f, b1 & 0x0f],
      });
    }
  }

  const gridBytes = body.subarray(off);
  const cellCount = width * height;
  let nibbles: Uint8Array;
  if ((flags & FLAG_DEFLATE_RAW) !== 0) {
    const raw = await inflateRawNative(gridBytes);
    nibbles = unpackRawNibbles(raw, cellCount);
  } else {
    nibbles = decodeNibbleRle(gridBytes, cellCount);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const val = nibbles[y * width + x]!;
      if (val === EMPTY_NIBBLE) continue;
      const meta = groupMeta.get(val);
      if (meta) {
        meta.cells.push([x, y]);
      }
    }
  }

  const groups = Array.from(groupMeta.values()).filter((g) => g.cells.length > 0);
  const movableCount = groups.filter((g) => !g.fixed).length;
  if (movableCount > MAX_MOVABLE_GROUPS) {
    throw new CorruptBlueprintError(`Movable group count ${movableCount} exceeds cap ${MAX_MOVABLE_GROUPS}.`);
  }

  return {
    id,
    title,
    width,
    height,
    parMoves,
    spawn: [spawnX, spawnY, spawnZ],
    goal: [goalX, goalY],
    groups,
    switches,
    warps,
  };
}
