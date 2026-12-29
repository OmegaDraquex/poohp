// Cozy Storybook Matte-Ceramic Textures & Sunlit Checkered Ledge Tiles.
// Zero noisy stripes; clean warm-to-cool glazed pigments, depth-crease AO side gradients,
// bright checkered walkable top tiles, courtyard pavers, shimmering waterfalls, and glow halos.

import * as THREE from 'three';

/** Sunny, vivid yet warm-matte CVD-safe storybook ceramic palette (6 core + fixed stone). */
export const STORYBOOK_PALETTE = [
  { main: '#EE623E', light: '#FF8664', dark: '#C84224' }, // 0: Warm Terracotta
  { main: '#3D97E8', light: '#6BB8FA', dark: '#296FB3' }, // 1: Sky Cerulean
  { main: '#F8C644', light: '#FFE07A', dark: '#D69E1F' }, // 2: Honey Ochre
  { main: '#38C49B', light: '#64DFBA', dark: '#239474' }, // 3: Spring Celadon
  { main: '#AA68D4', light: '#CA92EE', dark: '#7E45A6' }, // 4: Plum Glaze
  { main: '#F7DFBA', light: '#FFF1D9', dark: '#DEC096' }, // 5: Warm Bisque
  { main: '#7B8798', light: '#9CA8B8', dark: '#596474' }, // 6: Fixed Slate Stone
] as const;

export function createFrontGlazeTexture(slot: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const p = STORYBOOK_PALETTE[slot] ?? STORYBOOK_PALETTE[0]!;

  // Smooth top-lit ceramic daylight gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, p.light);
  grad.addColorStop(0.35, p.main);
  grad.addColorStop(1, p.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Soft painterly ceramic glaze bloom near top-left
  const bloom = ctx.createRadialGradient(38, 28, 4, 48, 40, 88);
  bloom.addColorStop(0, 'rgba(255, 252, 240, 0.22)');
  bloom.addColorStop(1, 'rgba(255, 252, 240, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 128, 128);

  // Whisper-subtle matte ceramic grain
  let s = (slot + 1) * 7919;
  const next = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 120; i++) ctx.fillRect(next() * 128, next() * 128, 2, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Side-wall ceramic texture: V = 0 (back wall z=0) has warm-indigo crease AO shadow,
 * V = 1 (front lip z=d) catches sunlit highlight. Never stretches front patterns!
 */
export function createSideAoTexture(slot: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const p = STORYBOOK_PALETTE[slot] ?? STORYBOOK_PALETTE[0]!;

  // Note: Canvas Y=0 corresponds to UV V=1 (front), Y=128 corresponds to UV V=0 (back wall crease)
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, p.light);
  grad.addColorStop(0.25, p.main);
  grad.addColorStop(0.85, p.dark);
  grad.addColorStop(1, '#26222E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  // Subtle horizontal step-depth scoring ticks
  ctx.fillStyle = 'rgba(30, 26, 38, 0.14)';
  ctx.fillRect(0, 42, 64, 2);
  ctx.fillRect(0, 84, 64, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bright sunlit checkered top walking ledge texture (inspired by storybook tiled ledges):
 * Crisp alternating sunlit sage-cream / butter-cream ceramic pavers + warm back-crease AO at V=0!
 */
export function createCheckeredTopTexture(variant: 'sage' | 'butter' | 'sand'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const tones =
    variant === 'sage'
      ? ['#9BE27A', '#73C75E']
      : variant === 'butter'
        ? ['#FCE47D', '#EBC44C']
        : ['#F7E6C4', '#E5CBA0'];

  // 2x2 subtle checker per 1x1 block step (crisp, airy, super readable!)
  const half = 64;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = tones[(row + col) % 2]!;
      ctx.fillRect(col * half, row * half, half, half);
    }
  }

  // Soft sunlit front lip highlight (top of canvas = z+ front lip) & warm AO near back crease
  const ao = ctx.createLinearGradient(0, 0, 0, 128);
  ao.addColorStop(0, 'rgba(38, 34, 46, 0.30)'); // Back crease shadow (z=0 side)
  ao.addColorStop(0.32, 'rgba(38, 34, 46, 0.0)');
  ao.addColorStop(0.88, 'rgba(255, 255, 245, 0.0)');
  ao.addColorStop(1, 'rgba(255, 255, 245, 0.25)'); // Crisp sunlit front lip
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle ceramic tile edge line
  ctx.strokeStyle = 'rgba(38, 34, 46, 0.16)';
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

/** Warm sunlit sandstone courtyard paver texture for the walkable floor apron (z = 1..4). */
export function createCourtyardPaverTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#EFE1C8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#DFC9A6';
  ctx.fillRect(6, 6, 116, 116);
  ctx.fillStyle = '#EBD9BC';
  ctx.fillRect(10, 10, 108, 108);

  // Tiny warm mortar groove border
  ctx.strokeStyle = 'rgba(130, 102, 72, 0.35)';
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

/** Shimmering waterfall ribbon texture (scrolled in UVs during render). */
export function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, '#4AB8D8');
  grad.addColorStop(0.5, '#7DE0F5');
  grad.addColorStop(1, '#4AB8D8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  // Soft vertical foam streaks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(10, 8, 6, 46);
  ctx.fillRect(28, 34, 8, 62);
  ctx.fillRect(46, 14, 5, 50);
  ctx.fillRect(18, 82, 6, 36);
  ctx.fillRect(42, 86, 7, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow sprite texture for the kiln-lantern halo & soft contact shadows. */
export function createRadialGlowTexture(innerRgba: string, outerRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.45, innerRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
