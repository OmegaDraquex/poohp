import * as THREE from 'three';
import { FIXED_BLOCK_COLOR, PALETTE_CORE, WALL_COLOR } from '../../core/constants.ts';

/**
 * Generates a single 512x512 mipmapped matte ceramic texture atlas (8 tiles in a 4x2 grid, 128x128 each):
 *   0..5: 6 Core CVD-safe colors with mandatory low-frequency (>= 2 px) tactile patterns
 *   6:    Fixed frame block (#556070 slate with recessed rivets)
 *   7:    Anchor wall (#2B3340 with recessed grid groove)
 */
export function createCeramicAtlasTexture(): THREE.CanvasTexture {
  const size = 512;
  const tile = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const drawMatteGrain = (ox: number, oy: number, seed: number): void => {
    let s = seed >>> 0;
    const next = () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0x100000000;
    };
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect(ox + next() * tile, oy + next() * tile, 2, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect(ox + next() * tile, oy + next() * tile, 2, 2);
    }
  };

  const drawTileBorder = (ox: number, oy: number): void => {
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.24)';
    ctx.lineWidth = 4;
    ctx.strokeRect(ox + 2, oy + 2, tile - 4, tile - 4);
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 5, oy + 5, tile - 10, tile - 10);
  };

  for (let i = 0; i < 6; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const ox = col * tile;
    const oy = row * tile;

    ctx.fillStyle = PALETTE_CORE[i]!;
    ctx.fillRect(ox, oy, tile, tile);

    // Mandatory low-frequency CVD-safe patterns (>= 3 px strokes for mipmap clarity)
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 8, oy + 8, tile - 16, tile - 16);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 248, 235, 0.26)';
    ctx.fillStyle = 'rgba(255, 248, 235, 0.24)';
    ctx.lineWidth = 4;

    if (i === 0) {
      // Terracotta: warm diagonal flutes
      for (let d = -tile; d < tile * 2; d += 28) {
        ctx.beginPath();
        ctx.moveTo(ox + d, oy);
        ctx.lineTo(ox + d + tile, oy + tile);
        ctx.stroke();
      }
    } else if (i === 1) {
      // Cerulean: gentle horizontal kiln waves
      for (let y = 24; y < tile; y += 32) {
        ctx.beginPath();
        ctx.moveTo(ox + 8, oy + y);
        ctx.quadraticCurveTo(ox + 40, oy + y - 10, ox + 64, oy + y);
        ctx.quadraticCurveTo(ox + 88, oy + y + 10, ox + tile - 8, oy + y);
        ctx.stroke();
      }
    } else if (i === 2) {
      // Ochre: pressed clay dots
      for (let y = 26; y < tile - 12; y += 38) {
        for (let x = 26; x < tile - 12; x += 38) {
          ctx.beginPath();
          ctx.arc(ox + x, oy + y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (i === 3) {
      // Celadon: subtle woven crosshatch
      for (let p = 24; p < tile; p += 32) {
        ctx.beginPath();
        ctx.moveTo(ox + p, oy + 8);
        ctx.lineTo(ox + p, oy + tile - 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox + 8, oy + p);
        ctx.lineTo(ox + tile - 8, oy + p);
        ctx.stroke();
      }
    } else if (i === 4) {
      // Plum glaze: carved chevrons
      for (let y = 28; y < tile; y += 34) {
        ctx.beginPath();
        ctx.moveTo(ox + 16, oy + y + 10);
        ctx.lineTo(ox + 64, oy + y - 10);
        ctx.lineTo(ox + 112, oy + y + 10);
        ctx.stroke();
      }
    } else {
      // Bisque clay: concentric ceramic rings
      ctx.strokeStyle = 'rgba(43, 51, 64, 0.22)';
      for (const r of [18, 36, 54]) {
        ctx.beginPath();
        ctx.arc(ox + 64, oy + 64, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    drawMatteGrain(ox, oy, 100 + i * 31);
    drawTileBorder(ox, oy);
  }

  // Tile 6: Fixed Frame Block (#556070)
  {
    const ox = 2 * tile;
    const oy = 1 * tile;
    ctx.fillStyle = FIXED_BLOCK_COLOR;
    ctx.fillRect(ox, oy, tile, tile);
    ctx.strokeStyle = 'rgba(20, 26, 34, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(ox + 12, oy + 12, tile - 24, tile - 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    for (const [rx, ry] of [[24, 24], [104, 24], [24, 104], [104, 104]] as const) {
      ctx.beginPath();
      ctx.arc(ox + rx, oy + ry, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawMatteGrain(ox, oy, 777);
  }

  // Tile 7: Anchor Wall (#2B3340 with recessed grid groove)
  {
    const ox = 3 * tile;
    const oy = 1 * tile;
    ctx.fillStyle = WALL_COLOR;
    ctx.fillRect(ox, oy, tile, tile);
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.55)';
    ctx.lineWidth = 5;
    ctx.strokeRect(ox + 3, oy + 3, tile - 6, tile - 6);
    drawMatteGrain(ox, oy, 999);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a single 128x128 tile texture for a specific ceramic palette index (0..5) or fixed (6)
 * so each block group color uses clean mipmapped UVs without atlas bleed.
 */
export function createTileTextureFromAtlas(
  atlasCanvas: HTMLCanvasElement,
  tileIndex: number,
  topBrighten = false,
): THREE.CanvasTexture {
  const tile = 128;
  const col = tileIndex % 4;
  const row = Math.floor(tileIndex / 4);
  const c = document.createElement('canvas');
  c.width = tile;
  c.height = tile;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(atlasCanvas, col * tile, row * tile, tile, tile, 0, 0, tile, tile);
  if (topBrighten) {
    // +10% fixed top-face albedo lift (de-glossed matte ceramic readability)
    ctx.fillStyle = 'rgba(255, 252, 245, 0.14)';
    ctx.fillRect(0, 0, tile, tile);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
