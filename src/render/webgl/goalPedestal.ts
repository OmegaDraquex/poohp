// Grounded Goal Pedestal — Seated flush ON TOP of the target block's surface (y_local = 0)!
// Replaces the floating hanging lantern so players always know the EXACT platform to stand on.
// Features theme-matched ceramic/stone toppers, matching espresso outlines, soft exponential radial glow,
// and a real warm THREE.PointLight that illuminates the top block bevels right underneath it.

import * as THREE from 'three';
import type { BiomeId } from '../../core/types.ts';
import { createSoftRadialBloomTexture } from './ceramicAtlas.ts';

export interface GoalPedestalHandles {
  readonly root: THREE.Group;
  readonly update: (elapsedSec: number) => void;
  readonly dispose: () => void;
}

const OUTLINE_COLOR = '#2B2533';

function addOutlined(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  inkMat: THREE.Material,
  pos: readonly [number, number, number],
  scale: readonly [number, number, number] = [1, 1, 1],
  outlineMult = 1.09,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);

  const out = new THREE.Mesh(geo, inkMat);
  out.position.copy(m.position);
  out.scale.set(scale[0] * outlineMult, scale[1] * outlineMult, scale[2] * outlineMult);
  parent.add(out);
  return m;
}

export function buildGroundedGoalPedestal(theme: BiomeId, lightHex: string): GoalPedestalHandles {
  const root = new THREE.Group();
  const animTopper = new THREE.Group();
  const disposables: Array<{ dispose(): void }> = [];

  const inkMat = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: theme === 'winter' ? '#DCE8F2' : theme === 'halloween' ? '#8A8496' : '#EFE3CE',
    roughness: 0.82,
    metalness: 0.02,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F7C644',
    emissive: '#E09A1F',
    emissiveIntensity: 0.32,
    roughness: 0.42,
    metalness: 0.15,
  });
  const glowCoreMat = new THREE.MeshBasicMaterial({ color: '#FFF4C2' });
  disposables.push(inkMat, stoneMat, goldMat, glowCoreMat);

  // 1. Seated Stone Base Plinth — sits FLUSH at y = 0 directly on the goal platform!
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.12, 10);
  addOutlined(root, baseGeo, stoneMat, inkMat, [0, 0.06, 0], [1, 1, 1], 1.08);
  disposables.push(baseGeo);

  // Subtle stepped ring collar
  const collarGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.06, 10);
  const collarMat = new THREE.MeshStandardMaterial({
    color: theme === 'beach' ? '#4EBAD0' : theme === 'cherry' ? '#E395B4' : theme === 'halloween' ? '#7D5C82' : '#3588D4',
    roughness: 0.68,
  });
  addOutlined(root, collarGeo, collarMat, inkMat, [0, 0.14, 0], [1, 1, 1], 1.08);
  disposables.push(collarGeo, collarMat);

  root.add(animTopper);
  animTopper.position.y = 0.17;

  // 2. Theme-Matched Grounded Ceramic Topper seated squarely on the plinth
  if (theme === 'beach') {
    // Glowing Golden Pearl inside a scalloped porcelain shell
    const shellGeo = new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
    const shellMat = new THREE.MeshStandardMaterial({ color: '#F5C4A8', roughness: 0.6 });
    addOutlined(animTopper, shellGeo, shellMat, inkMat, [0, 0.16, 0], [1.15, 0.9, 1.0]);
    const pearlGeo = new THREE.SphereGeometry(0.14, 12, 10);
    addOutlined(animTopper, pearlGeo, glowCoreMat, inkMat, [0, 0.19, 0]);
    disposables.push(shellGeo, shellMat, pearlGeo);
  } else if (theme === 'cherry') {
    // Grounded Stone Sakura Garden Lantern (tōrō seated firmly on base)
    const boxGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.22, 6);
    addOutlined(animTopper, boxGeo, glowCoreMat, inkMat, [0, 0.12, 0]);
    const roofGeo = new THREE.ConeGeometry(0.29, 0.15, 6);
    addOutlined(animTopper, roofGeo, stoneMat, inkMat, [0, 0.30, 0]);
    const finialGeo = new THREE.SphereGeometry(0.065, 8, 8);
    addOutlined(animTopper, finialGeo, goldMat, inkMat, [0, 0.40, 0]);
    disposables.push(boxGeo, roofGeo, finialGeo);
  } else if (theme === 'winter') {
    // Grounded Warm Hearth Star Crystal seated on frosted stone
    const crystalGeo = new THREE.OctahedronGeometry(0.21, 0);
    addOutlined(animTopper, crystalGeo, goldMat, inkMat, [0, 0.22, 0], [0.95, 1.25, 0.95]);
    const ringGeo = new THREE.TorusGeometry(0.23, 0.032, 6, 16);
    const ring = new THREE.Mesh(ringGeo, glowCoreMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.18;
    animTopper.add(ring);
    disposables.push(crystalGeo, ringGeo);
  } else if (theme === 'halloween') {
    // Cute Smiling Glowing Gourd-Lantern seated solidly on cobblestone plinth
    const gourdGeo = new THREE.SphereGeometry(0.22, 12, 10);
    const gourdMat = new THREE.MeshStandardMaterial({
      color: '#F28B30',
      emissive: '#E06818',
      emissiveIntensity: 0.4,
      roughness: 0.65,
    });
    addOutlined(animTopper, gourdGeo, gourdMat, inkMat, [0, 0.18, 0], [1.12, 0.92, 1.12]);
    const stemGeo = new THREE.CylinderGeometry(0.03, 0.045, 0.12, 6);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#5D7D44', roughness: 0.8 });
    addOutlined(animTopper, stemGeo, stemMat, inkMat, [0, 0.39, 0]);
    // Cute glowing eyes on front face
    const eyeGeo = new THREE.SphereGeometry(0.038, 6, 6);
    for (const sx of [-0.075, 0.075]) {
      const e = new THREE.Mesh(eyeGeo, glowCoreMat);
      e.position.set(sx, 0.21, 0.21);
      animTopper.add(e);
    }
    disposables.push(gourdGeo, gourdMat, stemGeo, stemMat, eyeGeo);
  } else {
    // Default Meadow: Grounded Golden Ceramic Chime-Bell on Cushion
    const bellGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.28, 12);
    addOutlined(animTopper, bellGeo, goldMat, inkMat, [0, 0.14, 0]);
    const domeGeo = new THREE.SphereGeometry(0.145, 12, 8);
    addOutlined(animTopper, domeGeo, goldMat, inkMat, [0, 0.28, 0]);
    const crownGeo = new THREE.TorusGeometry(0.06, 0.022, 6, 12);
    addOutlined(animTopper, crownGeo, goldMat, inkMat, [0, 0.44, 0]);
    disposables.push(bellGeo, domeGeo, crownGeo);
  }

  // 3. Soft Exponential-Falloff Radial Glow Sprite (NO hard circular sticker edge!)
  const bloomTex = createSoftRadialBloomTexture(lightHex);
  const bloomMat = new THREE.SpriteMaterial({
    map: bloomTex,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bloom = new THREE.Sprite(bloomMat);
  bloom.position.set(0, 0.38, 0);
  bloom.scale.set(1.65, 1.65, 1);
  root.add(bloom);
  disposables.push(bloomTex, bloomMat);

  // 4. Real Warm Point Light — genuinely illuminates the top ceramic bevels & platform underneath!
  const pointLight = new THREE.PointLight(lightHex, 2.2, 4.8, 1.7);
  pointLight.position.set(0, 0.48, 0.15);
  root.add(pointLight);

  // 5. Three tiny warm golden firefly sparks orbiting gently around the seated pedestal
  const ffGeo = new THREE.SphereGeometry(0.036, 6, 6);
  const ffMat = new THREE.MeshBasicMaterial({ color: '#FFF6C8' });
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(ffGeo, ffMat);
    root.add(s);
    sparks.push(s);
  }
  disposables.push(ffGeo, ffMat);

  return {
    root,
    update: (elapsedSec: number) => {
      // Gentle living shimmer while keeping base 100% seated at y=0
      animTopper.rotation.y = Math.sin(elapsedSec * 1.4) * 0.22;
      const pulse = 1 + Math.sin(elapsedSec * 3.2) * 0.06;
      bloom.scale.set(1.65 * pulse, 1.65 * pulse, 1);
      pointLight.intensity = 2.0 + Math.sin(elapsedSec * 3.2) * 0.35;

      for (let i = 0; i < sparks.length; i++) {
        const ang = elapsedSec * (1.7 + i * 0.35) + i * 2.09;
        sparks[i]!.position.set(
          Math.cos(ang) * 0.42,
          0.32 + Math.sin(ang * 1.5) * 0.14,
          Math.sin(ang) * 0.42,
        );
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
