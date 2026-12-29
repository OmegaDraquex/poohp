// Unified Handcrafted Glazed-Ceramic & Painterly Diorama Textures.
// Zero metal rivets, zero harsh linear gradients; tactile clay grain, organic terrain noise,
// soft exponential radial bloom, contact AO shadows, and translucent tapered waterfalls.

import * as THREE from 'three';
import type { BiomePalette } from './themes.ts';

/** Vibrant matte-glazed ceramic pigments (high contrast against moderated biome scenery). */
export const STORYBOOK_PALETTE = [
  { main: '#EA5E3A', light: '#FB8666', dark: '#C14122' }, // 0: Terracotta Glaze
  { main: '#3893E4', light: '#68B4F8', dark: '#246BAE' }, // 1: Cobalt Glaze
  { main: '#F6C23E', light: '#FFDE78', dark: '#CF961B' }, // 2: Honey Ochre
  { main: '#32BE95', light: '#60DBB7', dark: '#1F8E6E' }, // 3: Celadon Glaze
  { main: '#A664D0', light: '#C890EC', dark: '#7A41A2' }, // 4: Plum Glaze
  { main: '#F5DCB6', light: '#FFF0D8', dark: '#D6B88D' }, // 5: Bisque Clay
  { main: '#7B8594', light: '#99A4B4', dark: '#596372' }, // 6: Fixed Carved Stone
] as const;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * Tactile handcrafted glazed-ceramic front face texture (NO metal rivets, NO harsh metallic gradient).
 */
export function createFrontGlazeTexture(slot: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const p = STORYBOOK_PALETTE[slot] ?? STORYBOOK_PALETTE[0]!;

  // Soft painterly ceramic glaze base (gentle warm center-top lift, subtle clay edge darkening)
  ctx.fillStyle = p.main;
  ctx.fillRect(0, 0, 128, 128);

  const bloom = ctx.createRadialGradient(44, 34, 6, 60, 60, 96);
  bloom.addColorStop(0, p.light);
  bloom.addColorStop(0.55, p.main);
  bloom.addColorStop(1, p.dark);
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalAlpha = 1;

  // Soft hand-thrown stoneware clay speckles
  const rand = seededRand((slot + 1) * 9137);
  for (let i = 0; i < 240; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 0.8 + rand() * 1.4;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255, 250, 238, 0.08)' : 'rgba(42, 34, 48, 0.07)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle kiln-glazed inner chamfer cushion border
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Unstretched extruded side-wall glaze with soft depth-crease AO (darker at z=0 wall, sunlit at front).
 */
export function createSideAoTexture(slot: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const p = STORYBOOK_PALETTE[slot] ?? STORYBOOK_PALETTE[0]!;

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, p.light);
  grad.addColorStop(0.28, p.main);
  grad.addColorStop(0.84, p.dark);
  grad.addColorStop(1, '#312A3A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const rand = seededRand((slot + 11) * 4211);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(255, 250, 240, 0.05)';
    ctx.fillRect(rand() * 64, rand() * 128, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sunlit checkered ceramic walkable top ledges with subtle stoneware grain & back-crease AO.
 */
export function createCheckeredTopTexture(variant: 'sage' | 'butter' | 'sand'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const tones =
    variant === 'sage'
      ? ['#A4DF86', '#83C76B']
      : variant === 'butter'
        ? ['#FDE484', '#EBC454']
        : ['#F6E6C9', '#E4CCAA'];

  const half = 64;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = tones[(row + col) % 2]!;
      ctx.fillRect(col * half, row * half, half, half);
    }
  }

  // Gentle ceramic speckle
  const rand = seededRand(variant === 'sage' ? 101 : variant === 'butter' ? 202 : 303);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,245,0.08)' : 'rgba(40,35,48,0.06)';
    ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }

  // Back-crease AO shadow (z=0 side) + warm sunlit front lip
  const ao = ctx.createLinearGradient(0, 0, 0, 128);
  ao.addColorStop(0, 'rgba(38, 32, 48, 0.34)');
  ao.addColorStop(0.32, 'rgba(38, 32, 48, 0.0)');
  ao.addColorStop(0.86, 'rgba(255, 255, 245, 0.0)');
  ao.addColorStop(1, 'rgba(255, 255, 245, 0.24)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(43, 37, 51, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 125, 125);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Painterly textured organic terrain surface (grass / sand / snow / cliff earth) so nothing looks like raw untextured primitives.
 */
export function createOrganicTerrainTexture(baseHex: string, seed = 42): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  const rand = seededRand(seed);
  // Soft painterly mottling patches
  for (let i = 0; i < 45; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 8 + rand() * 18;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255, 252, 240, 0.06)' : 'rgba(34, 28, 42, 0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine tactile grain
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255, 255, 248, 0.07)' : 'rgba(30, 24, 38, 0.07)';
    ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Textured stone patio pavers tailored to each biome palette. */
export function createCourtyardPaverTexture(theme: BiomePalette): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = theme.paverMain;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = theme.paverInner;
  ctx.fillRect(6, 6, 116, 116);
  ctx.fillStyle = theme.paverMain;
  ctx.fillRect(10, 10, 108, 108);

  // Subtle stone grain so pavers feel handcrafted
  const rand = seededRand(8801);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,252,245,0.08)' : 'rgba(42,36,48,0.07)';
    ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }

  ctx.strokeStyle = theme.paverGrout;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Translucent, softly tapered waterfall sheet texture (no hard stripes — organic foam streaks + faded edges & mist bottom!).
 */
export function createWaterfallTexture(waterHex: string, foamHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 128);

  // Horizontal soft-edge alpha gradient so waterfall sides blend organically
  const hGrad = ctx.createLinearGradient(0, 0, 64, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.18, waterHex);
  hGrad.addColorStop(0.5, foamHex);
  hGrad.addColorStop(0.82, waterHex);
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 64, 128);

  // Soft vertical shimmer wisps
  const rand = seededRand(515);
  for (let i = 0; i < 14; i++) {
    const x = 10 + rand() * 44;
    const y = rand() * 100;
    const h = 18 + rand() * 34;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(x, y, 3, h);
  }

  // Dissolving mist fade at the very bottom (destination-out mask)
  ctx.globalCompositeOperation = 'destination-out';
  const vFade = ctx.createLinearGradient(0, 88, 0, 128);
  vFade.addColorStop(0, 'rgba(0,0,0,0)');
  vFade.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = vFade;
  ctx.fillRect(0, 88, 64, 40);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Smooth exponential-falloff radial glow sprite (ZERO circular sticker edge!).
 */
export function createSoftRadialBloomTexture(hexColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0.0, `rgba(255, 252, 232, 0.92)`);
  grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.56)`);
  grad.addColorStop(0.50, `rgba(${r}, ${g}, ${b}, 0.18)`);
  grad.addColorStop(0.78, `rgba(${r}, ${g}, ${b}, 0.04)`);
  grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft contact/blob shadow texture for grounding characters, trees, bushes, and bridges. */
export function createRadialGlowTexture(innerRgba: string, outerRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.42, innerRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Linear contact AO shadow strip (darkest at wall base z=0, fading smoothly outward). */
export function createWallContactAoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(32, 26, 44, 0.42)');
  g.addColorStop(0.45, 'rgba(32, 26, 44, 0.14)');
  g.addColorStop(1, 'rgba(32, 26, 44, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
