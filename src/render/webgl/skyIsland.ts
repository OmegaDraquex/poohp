// Floating Sky-Garden Island Diorama Environment (100% Clean-Room Storybook Setting).
// Bright sky-blue-to-cream dome, drifting puffy clouds, layered mossy floating cliff island,
// arched wooden footbridges over turquoise water channels, shimmering waterfalls, rounded trees,
// wildflowers, garden lamp-posts, and distant floating mini sky-islets.

import * as THREE from 'three';
import { FLOOR_MAX_Z } from '../../core/constants.ts';
import { createCourtyardPaverTexture, createWaterfallTexture } from './ceramicAtlas.ts';

export interface AnimatedIslandHandles {
  readonly group: THREE.Group;
  readonly update: (elapsedSec: number) => void;
  readonly dispose: () => void;
}

function makeRoundedTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#9C6B46' });
  const leafDark = new THREE.MeshLambertMaterial({ color: '#58A84C' });
  const leafLight = new THREE.MeshLambertMaterial({ color: '#86D162' });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.65, 8), trunkMat);
  trunk.position.y = 0.32;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), leafDark);
  c1.position.set(0, 0.82, 0);
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leafLight);
  c2.position.set(-0.22, 0.96, 0.14);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), leafLight);
  c3.position.set(0.24, 0.9, -0.1);
  const c4 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), leafLight);
  c4.position.set(0.02, 1.15, 0.02);
  g.add(c1, c2, c3, c4);
  g.scale.setScalar(scale);
  return g;
}

function makeBush(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const m1 = new THREE.MeshLambertMaterial({ color: '#59A94E' });
  const m2 = new THREE.MeshLambertMaterial({ color: '#84CF66' });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), m1);
  s1.position.set(0, 0.16, 0);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), m2);
  s2.position.set(0.16, 0.14, 0.08);
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), m2);
  s3.position.set(-0.14, 0.15, -0.06);
  g.add(s1, s2, s3);
  g.scale.setScalar(scale);
  return g;
}

function makeArchedBridge(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: '#C68B53' });
  const postMat = new THREE.MeshLambertMaterial({ color: '#9C6639' });

  // 7 gently arched planks spanning 1.7u along X
  const plankGeo = new THREE.BoxGeometry(0.22, 0.08, 0.95);
  for (let i = -3; i <= 3; i++) {
    const t = i / 3;
    const plank = new THREE.Mesh(plankGeo, woodMat);
    plank.position.set(i * 0.24, (1 - t * t) * 0.22 + 0.04, 0);
    plank.rotation.z = -t * 0.26;
    g.add(plank);
  }

  // Side handrail posts + curved rails
  const postGeo = new THREE.BoxGeometry(0.08, 0.34, 0.08);
  for (const sz of [-0.44, 0.44]) {
    for (const px of [-0.72, 0, 0.72]) {
      const py = px === 0 ? 0.38 : 0.2;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, py, sz);
      g.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.06), postMat);
    rail.position.set(0, 0.44, sz);
    g.add(rail);
  }
  return g;
}

function makeGardenLamp(): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshLambertMaterial({ color: '#39404F' });
  const glow = new THREE.MeshBasicMaterial({ color: '#FFE58F' });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.75, 6), iron);
  post.position.y = 0.38;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 6), glow);
  lamp.position.y = 0.82;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 6), iron);
  cap.position.y = 0.95;
  g.add(post, lamp, cap);
  return g;
}

function makeFence(segments = 2): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#B87D49' });
  const postGeo = new THREE.BoxGeometry(0.08, 0.36, 0.08);
  for (let i = 0; i <= segments; i++) {
    const p = new THREE.Mesh(postGeo, wood);
    p.position.set(i * 0.38, 0.18, 0);
    g.add(p);
  }
  const railGeo = new THREE.BoxGeometry(segments * 0.38, 0.06, 0.05);
  const r1 = new THREE.Mesh(railGeo, wood);
  r1.position.set((segments * 0.38) / 2, 0.27, 0);
  const r2 = new THREE.Mesh(railGeo, wood);
  r2.position.set((segments * 0.38) / 2, 0.13, 0);
  g.add(r1, r2);
  return g;
}

function makePuffyCloud(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color: '#FFFFFF',
    emissive: '#DCECF7',
    emissiveIntensity: 0.52,
  });
  const specs: ReadonlyArray<readonly [number, number, number, number]> = [
    [0, 0, 0, 0.95],
    [-0.75, -0.15, 0.1, 0.65],
    [0.78, -0.12, -0.05, 0.7],
    [0.25, 0.35, 0.05, 0.58],
    [-0.35, 0.22, -0.1, 0.52],
  ];
  for (const [x, y, z, r] of specs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.set(scale * 1.25, scale * 0.72, scale * 0.85);
  return g;
}

function makeMiniSkyIslet(waterfallTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const grass = new THREE.MeshLambertMaterial({ color: '#7CCB63' });
  const earth = new THREE.MeshLambertMaterial({ color: '#C68955' });
  const rock = new THREE.MeshLambertMaterial({ color: '#A56A3F' });

  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.48, 0.36, 9), grass);
  top.position.y = 0.18;
  const cliff = new THREE.Mesh(new THREE.ConeGeometry(1.46, 2.2, 8), earth);
  cliff.rotation.x = Math.PI;
  cliff.position.y = -1.1;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.9, 6), rock);
  tip.rotation.x = Math.PI;
  tip.position.set(0.2, -2.0, 0.1);
  g.add(top, cliff, tip);

  const tree = makeRoundedTree(0.95);
  tree.position.set(-0.45, 0.34, -0.1);
  g.add(tree);

  const bush = makeBush(0.85);
  bush.position.set(0.55, 0.34, 0.25);
  g.add(bush);

  const wf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 2.6),
    new THREE.MeshBasicMaterial({ map: waterfallTex, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
  );
  wf.position.set(0.6, -1.0, 1.32);
  g.add(wf);

  return g;
}

/**
 * Builds the entire sunlit Floating Sky-Garden Island diorama sized cleanly around the level.
 */
export function buildSkyIslandDiorama(levelWidth: number, levelHeight: number): AnimatedIslandHandles {
  const group = new THREE.Group();
  const disposables: Array<{ dispose(): void }> = [];

  // 1. Sunlit Gradient Sky Dome (tuned for El=21° downward camera so upper sky is bright cheerful sky-blue!)
  const skyGeo = new THREE.SphereGeometry(72, 24, 16);
  const pos = skyGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBottom = new THREE.Color('#FFF1DC'); // Soft warm sunlit cloud-mist below island
  const cHorizon = new THREE.Color('#D5F0FD'); // Bright airy sky mist behind island
  const cMid = new THREE.Color('#95D4F7'); // Cheerful storybook sky-blue
  const cZenith = new THREE.Color('#63B5EC'); // Crisp azure zenith
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 72; // -1..1 (camera at El=21° sees roughly ny in [-0.45..+0.25])
    if (ny < -0.22) {
      tmpCol.lerpColors(cHorizon, cBottom, Math.min(1, (-ny - 0.22) / 0.45));
    } else if (ny < 0.02) {
      tmpCol.lerpColors(cHorizon, cMid, (ny + 0.22) / 0.24);
    } else {
      tmpCol.lerpColors(cMid, cZenith, Math.min(1, (ny - 0.02) / 0.45));
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(levelWidth / 2, levelHeight / 2, 0);
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Drifting Puffy Clouds
  const clouds: Array<{ mesh: THREE.Group; baseX: number; speed: number; phase: number }> = [];
  const cx = levelWidth / 2;
  const cloudPlacements: ReadonlyArray<readonly [number, number, number, number]> = [
    [cx - 8.5, levelHeight + 3.0, -14, 1.3],
    [cx + 7.5, levelHeight + 2.4, -12, 1.5],
    [cx - 2.0, levelHeight + 4.8, -18, 1.6],
    [cx + 12.5, levelHeight - 0.5, -16, 1.2],
    [cx - 12.0, -1.2, -13, 1.35],
    [cx + 1.5, -3.4, -9, 1.1],
  ];
  cloudPlacements.forEach(([x, y, z, s], idx) => {
    const cl = makePuffyCloud(s);
    cl.position.set(x, y, z);
    group.add(cl);
    clouds.push({ mesh: cl, baseX: x, speed: 0.18 + idx * 0.04, phase: idx * 1.3 });
  });

  // 3. Playable Sunlit Sandstone Checkered Courtyard Floor (exact z_world in [0..FLOOR_MAX_Z] matching gz=1..4)
  const paverTex = createCourtyardPaverTexture();
  paverTex.repeat.set(levelWidth, FLOOR_MAX_Z);
  disposables.push(paverTex);

  const floorGeo = new THREE.BoxGeometry(levelWidth, 0.36, FLOOR_MAX_Z);
  const floorMat = new THREE.MeshLambertMaterial({ map: paverTex });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(cx, -0.18, FLOOR_MAX_Z / 2);
  group.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // Warm sand path border hugging front & sides
  const islandW = levelWidth + 5.4;
  const islandD = FLOOR_MAX_Z + 4.2;
  const islandZ = FLOOR_MAX_Z / 2 - 0.3;

  // 4. Floating Sky-Garden Grass Meadow Rim & Tapered Earth/Rock Cliff Underbelly
  const grassTopMat = new THREE.MeshLambertMaterial({ color: '#7ECC62' });
  const grassRimMat = new THREE.MeshLambertMaterial({ color: '#5DA94E' });
  const earthMat = new THREE.MeshLambertMaterial({ color: '#C68954' });
  const rockMat = new THREE.MeshLambertMaterial({ color: '#AEB8C2' });
  const waterMat = new THREE.MeshLambertMaterial({ color: '#58C8E0', transparent: true, opacity: 0.9 });
  disposables.push(grassTopMat, grassRimMat, earthMat, rockMat, waterMat);

  // Grass meadow deck slightly below paver surface (-0.08) so courtyard pavers sit crisp on top!
  const meadow = new THREE.Mesh(new THREE.BoxGeometry(islandW, 0.42, islandD), grassTopMat);
  meadow.position.set(cx, -0.29, islandZ);
  group.add(meadow);

  // Soft grass lip skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(islandW + 0.24, 0.2, islandD + 0.24), grassRimMat);
  skirt.position.set(cx, -0.44, islandZ);
  group.add(skirt);

  // Layered warm earth cliff underbelly with sculpted rounded rock strata
  const cliff1 = new THREE.Mesh(new THREE.BoxGeometry(islandW - 0.55, 1.15, islandD - 0.55), earthMat);
  cliff1.position.set(cx, -1.06, islandZ);
  const cliff2 = new THREE.Mesh(new THREE.BoxGeometry(islandW - 2.0, 1.1, islandD - 1.75), earthMat);
  cliff2.position.set(cx, -2.05, islandZ);
  const cliff3 = new THREE.Mesh(new THREE.ConeGeometry(Math.max(2.7, islandW * 0.3), 1.9, 7), earthMat);
  cliff3.rotation.x = Math.PI;
  cliff3.position.set(cx, -3.35, islandZ);
  group.add(cliff1, cliff2, cliff3);

  // Chunky stone boulders wedged into cliff corners & front face for rich storybook silhouette
  const boulderGeo = new THREE.DodecahedronGeometry(0.65, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const b = new THREE.Mesh(boulderGeo, rockMat);
      b.position.set(cx + sx * (islandW / 2 - 0.42), -0.95, islandZ + sz * (islandD / 2 - 0.42));
      b.scale.set(1.15, 0.88, 1.0);
      b.rotation.set(sx * 0.4, sz * 0.6, 0.2);
      group.add(b);
    }
  }
  for (const fx of [-1.8, 0, 1.8]) {
    const b = new THREE.Mesh(boulderGeo, rockMat);
    b.position.set(cx + fx, -1.35, islandZ + islandD / 2 - 0.32);
    b.scale.set(1.25, 0.72, 0.75);
    b.rotation.set(0.3, fx * 0.4, 0.2);
    group.add(b);
  }

  // 5. Flanking Turquoise Water Channels + Arched Wooden Footbridges + Shimmering Waterfalls!
  const waterfallTex = createWaterfallTexture();
  disposables.push(waterfallTex);
  const wfMat = new THREE.MeshBasicMaterial({
    map: waterfallTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  disposables.push(wfMat);

  const waterLeftX = -1.1;
  const waterRightX = levelWidth + 1.1;
  const moatGeo = new THREE.BoxGeometry(1.5, 0.14, islandD - 0.1);
  for (const wx of [waterLeftX, waterRightX]) {
    const moat = new THREE.Mesh(moatGeo, waterMat);
    moat.position.set(wx, -0.1, islandZ);
    group.add(moat);

    // Arched wooden footbridge spanning the water channel!
    const bridge = makeArchedBridge();
    bridge.position.set(wx, -0.08, FLOOR_MAX_Z * 0.56);
    group.add(bridge);

    // Shimmering waterfall cascading off the front cliff edge!
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.6), wfMat);
    wf.position.set(wx, -1.9, islandZ + islandD / 2 + 0.04);
    group.add(wf);

    // Frothy white mist puffs at waterfall crest
    const foamMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 });
    for (let f = -1; f <= 1; f++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), foamMat);
      puff.position.set(wx + f * 0.32, -0.16, islandZ + islandD / 2 + 0.02);
      group.add(puff);
    }
  }

  // 6. Storybook Trees, Bushes, Fences, Wildflowers & Garden Lamp-Posts
  const treeL = makeRoundedTree(1.25);
  treeL.position.set(-2.15, -0.08, 0.4);
  const treeR = makeRoundedTree(1.18);
  treeR.position.set(levelWidth + 2.15, -0.08, 0.6);
  group.add(treeL, treeR);

  const bushPositions: ReadonlyArray<readonly [number, number, number]> = [
    [-2.1, -0.08, FLOOR_MAX_Z + 0.7],
    [levelWidth + 2.0, -0.08, FLOOR_MAX_Z + 0.6],
    [cx - 1.6, -0.08, FLOOR_MAX_Z + 0.85],
    [cx + 1.7, -0.08, FLOOR_MAX_Z + 0.85],
  ];
  for (const [bx, by, bz] of bushPositions) {
    const b = makeBush(1.0);
    b.position.set(bx, by, bz);
    group.add(b);
  }

  const fenceL = makeFence(2);
  fenceL.position.set(-2.4, -0.08, FLOOR_MAX_Z + 0.95);
  const fenceR = makeFence(2);
  fenceR.position.set(levelWidth + 1.55, -0.08, FLOOR_MAX_Z + 0.95);
  group.add(fenceL, fenceR);

  const lampL = makeGardenLamp();
  lampL.position.set(-1.95, -0.08, 1.55);
  const lampR = makeGardenLamp();
  lampR.position.set(levelWidth + 1.95, -0.08, 1.55);
  group.add(lampL, lampR);

  // Tiny scattered pastel wildflowers (cream, butter, peach — strictly zero harsh red)
  const flowerColors = ['#FFF8EB', '#FCE068', '#F6B592', '#8CD5F8'];
  const flowerGeo = new THREE.SphereGeometry(0.07, 6, 6);
  const flowerSpots: ReadonlyArray<readonly [number, number]> = [
    [-2.0, 2.8], [-1.85, 3.2], [levelWidth + 1.9, 2.7], [levelWidth + 2.1, 3.3],
    [0.5, FLOOR_MAX_Z + 0.65], [levelWidth - 0.6, FLOOR_MAX_Z + 0.72],
    [cx - 0.5, FLOOR_MAX_Z + 0.82], [cx + 0.7, FLOOR_MAX_Z + 0.68],
  ];
  flowerSpots.forEach(([fx, fz], idx) => {
    const fm = new THREE.MeshBasicMaterial({ color: flowerColors[idx % flowerColors.length]! });
    const fl = new THREE.Mesh(flowerGeo, fm);
    fl.position.set(fx, -0.02, fz);
    group.add(fl);
  });

  // 7. Two Distant Floating Mini Sky-Islets bobbing peacefully in the sky!
  const isletLeft = makeMiniSkyIslet(waterfallTex);
  isletLeft.position.set(cx - Math.max(8.0, levelWidth + 3.2), levelHeight * 0.55 + 1.2, -9.5);
  isletLeft.scale.setScalar(0.88);
  const isletRight = makeMiniSkyIslet(waterfallTex);
  isletRight.position.set(cx + Math.max(8.2, levelWidth + 3.4), levelHeight * 0.45 + 0.8, -10.5);
  isletRight.scale.setScalar(0.95);
  group.add(isletLeft, isletRight);

  return {
    group,
    update: (elapsedSec: number) => {
      // Shimmering downward waterfall scroll
      waterfallTex.offset.y = (elapsedSec * 0.95) % 1;
      // Gentle cloud drift & bob
      for (const c of clouds) {
        c.mesh.position.x = c.baseX + Math.sin(elapsedSec * c.speed + c.phase) * 0.9;
        c.mesh.position.y += Math.sin(elapsedSec * 0.7 + c.phase) * 0.0008;
      }
      // Peaceful bobbing mini sky-islets
      isletLeft.position.y = levelHeight * 0.55 + 1.2 + Math.sin(elapsedSec * 0.85) * 0.22;
      isletRight.position.y = levelHeight * 0.45 + 0.8 + Math.sin(elapsedSec * 0.75 + 2.1) * 0.25;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
