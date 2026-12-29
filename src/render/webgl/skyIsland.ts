// Cohesive Handcrafted Floating Sky-Island Diorama supporting all 5 Biome Themes:
// Default (Meadow), Beach (Sunlit Cove), Cherry (Blossom Shrine), Winter (Frost Peak), Halloween (Harvest Hollow).
// Features: tapered irregular rock/earth cliff base, rounded overhanging turf lip, recessed stream beds with banks,
// layered translucent misty waterfalls, asymmetric storybook layout, subtle matching outlines, blob shadows, & hazy sky islets.

import * as THREE from 'three';
import { FLOOR_MAX_Z } from '../../core/constants.ts';
import {
  createCourtyardPaverTexture,
  createOrganicTerrainTexture,
  createRadialGlowTexture,
  createWaterfallTexture,
} from './ceramicAtlas.ts';
import type { BiomePalette } from './themes.ts';

export interface AnimatedIslandHandles {
  readonly group: THREE.Group;
  readonly update: (elapsedSec: number) => void;
  readonly dispose: () => void;
}

const OUTLINE_HEX = '#2B2533';

function addBlobShadow(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  shadowMat: THREE.MeshBasicMaterial,
): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), shadowMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
}

function makeBiomeTree(theme: BiomePalette, inkMat: THREE.Material, scale = 1, castShadows = true): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: theme.treeTrunk });
  const leafDark = new THREE.MeshLambertMaterial({ color: theme.treeLeafDark });
  const leafLight = new THREE.MeshLambertMaterial({ color: theme.treeLeafLight });

  const addOutlined = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    rz = 0,
    cast = castShadows,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, 0, rz);
    m.castShadow = cast;
    m.receiveShadow = false;
    g.add(m);

    const out = new THREE.Mesh(geo, inkMat);
    out.position.copy(m.position);
    out.scale.set(sx * 1.07, sy * 1.07, sz * 1.07);
    out.rotation.copy(m.rotation);
    g.add(out);
  };

  if (theme.treeStyle === 'palm') {
    // Curved tropical palm tree for Beach biome
    addOutlined(new THREE.CylinderGeometry(0.08, 0.14, 0.55, 7), trunkMat, 0, 0.27, 0, 1, 1, 1, 0, 0.12);
    addOutlined(new THREE.CylinderGeometry(0.06, 0.09, 0.58, 7), trunkMat, -0.09, 0.78, 0, 1, 1, 1, 0, 0.24);
    const frondGeo = new THREE.ConeGeometry(0.16, 0.72, 5);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? leafLight : leafDark);
      frond.position.set(-0.16 + Math.cos(ang) * 0.26, 1.05, Math.sin(ang) * 0.26);
      frond.rotation.set(Math.sin(ang) * 1.15, 0, -Math.cos(ang) * 1.15);
      frond.castShadow = castShadows;
      g.add(frond);
    }
  } else if (theme.treeStyle === 'pine') {
    // Frosted alpine pine tree for Winter biome
    addOutlined(new THREE.CylinderGeometry(0.09, 0.13, 0.36, 7), trunkMat, 0, 0.18, 0);
    const snowMat = new THREE.MeshLambertMaterial({ color: '#F2F8FD' });
    addOutlined(new THREE.ConeGeometry(0.46, 0.58, 8), leafDark, 0, 0.58, 0);
    addOutlined(new THREE.ConeGeometry(0.36, 0.50, 8), leafLight, 0, 0.92, 0);
    addOutlined(new THREE.ConeGeometry(0.24, 0.36, 8), snowMat, 0, 1.22, 0);
  } else {
    // Handcrafted rounded storybook tree (Default Meadow, Cherry Blossoms, Halloween Autumn)
    const lean = theme.treeStyle === 'autumn' ? 0.1 : 0;
    addOutlined(new THREE.CylinderGeometry(0.1, 0.15, 0.65, 8), trunkMat, 0, 0.32, 0, 1, 1, 1, 0, lean);
    const sGeo = new THREE.SphereGeometry(0.4, 10, 8);
    addOutlined(sGeo, leafDark, 0, 0.82, 0);
    addOutlined(new THREE.SphereGeometry(0.3, 10, 8), leafLight, -0.22, 0.96, 0.13);
    addOutlined(new THREE.SphereGeometry(0.28, 10, 8), leafLight, 0.23, 0.9, -0.1);
    addOutlined(new THREE.SphereGeometry(0.26, 10, 8), leafLight, 0.02, 1.13, 0.02);

    // Plump glossy red orchard apples nestled in Default Meadow trees!
    if (theme.id === 'default') {
      const appleMat = new THREE.MeshLambertMaterial({ color: '#E03A32' });
      const stemMat = new THREE.MeshLambertMaterial({ color: '#5A3A22' });
      const appleLeafMat = new THREE.MeshLambertMaterial({ color: '#9BE456' });
      const appleGeo = new THREE.SphereGeometry(0.085, 7, 6);
      const stemGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.055, 5);
      const aLeafGeo = new THREE.SphereGeometry(0.04, 6, 5);

      const applePositions: ReadonlyArray<readonly [number, number, number]> = [
        [-0.27, 0.77, 0.27],
        [0.24, 0.75, 0.26],
        [-0.03, 0.96, 0.35],
        [0.31, 0.98, 0.06],
        [-0.29, 1.07, -0.02],
      ];
      for (const [ax, ay, az] of applePositions) {
        addOutlined(appleGeo, appleMat, ax, ay, az, 1.04, 0.96, 1.04, 0, 0, false);
        const st = new THREE.Mesh(stemGeo, stemMat);
        st.position.set(ax, ay + 0.085, az);
        const lf = new THREE.Mesh(aLeafGeo, appleLeafMat);
        lf.position.set(ax + 0.032, ay + 0.09, az + 0.015);
        lf.scale.set(1.3, 0.45, 0.7);
        lf.rotation.z = -0.35;
        g.add(st, lf);
      }
    }
  }

  g.scale.setScalar(scale);
  return g;
}

function makeBushOrProp(theme: BiomePalette, scale = 1): THREE.Group {
  const g = new THREE.Group();
  if (theme.id === 'halloween') {
    const pMat = new THREE.MeshLambertMaterial({ color: '#E88332' });
    const stemMat = new THREE.MeshLambertMaterial({ color: '#587842' });
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 8), pMat);
    p1.position.set(0, 0.13, 0);
    p1.scale.set(1.15, 0.85, 1.15);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.08, 5), stemMat);
    st.position.set(0, 0.28, 0);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 7), pMat);
    p2.position.set(0.2, 0.09, 0.08);
    p2.scale.set(1.1, 0.85, 1.1);
    g.add(p1, st, p2);
  } else if (theme.id === 'beach') {
    const rockMat = new THREE.MeshLambertMaterial({ color: '#C9BFA9' });
    const shellMat = new THREE.MeshLambertMaterial({ color: '#F5C4A8' });
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), rockMat);
    r.position.set(0, 0.1, 0);
    r.scale.set(1.2, 0.7, 1.0);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), shellMat);
    sh.position.set(0.18, 0.06, 0.12);
    sh.scale.set(1.2, 0.55, 1.0);
    g.add(r, sh);
  } else {
    const m1 = new THREE.MeshLambertMaterial({ color: theme.treeLeafDark });
    const m2 = new THREE.MeshLambertMaterial({ color: theme.treeLeafLight });
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), m1);
    s1.position.set(0, 0.14, 0);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), m2);
    s2.position.set(0.15, 0.12, 0.07);
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), m2);
    s3.position.set(-0.13, 0.13, -0.05);
    g.add(s1, s2, s3);
  }
  g.scale.setScalar(scale);
  return g;
}

function makeArchedBridge(theme: BiomePalette, inkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: theme.bridgeWood });
  const postMat = new THREE.MeshLambertMaterial({ color: theme.bridgeTrim });

  const plankGeo = new THREE.BoxGeometry(0.22, 0.08, 0.92);
  for (let i = -3; i <= 3; i++) {
    const t = i / 3;
    const plank = new THREE.Mesh(plankGeo, woodMat);
    plank.position.set(i * 0.24, (1 - t * t) * 0.22 + 0.04, 0);
    plank.rotation.z = -t * 0.25;
    g.add(plank);
  }

  const postGeo = new THREE.BoxGeometry(0.08, 0.34, 0.08);
  const railGeo = new THREE.BoxGeometry(1.56, 0.06, 0.06);
  for (const sz of [-0.42, 0.42]) {
    for (const px of [-0.72, 0, 0.72]) {
      const py = px === 0 ? 0.37 : 0.2;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, py, sz);
      g.add(post);
    }
    const rail = new THREE.Mesh(railGeo, postMat);
    rail.position.set(0, 0.43, sz);
    const railOut = new THREE.Mesh(railGeo, inkMat);
    railOut.position.copy(rail.position);
    railOut.scale.set(1.03, 1.35, 1.35);
    g.add(rail, railOut);
  }
  return g;
}

function makeGardenLamp(theme: BiomePalette): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshLambertMaterial({ color: '#39404F' });
  const glow = new THREE.MeshBasicMaterial({ color: theme.goalLightColor });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.72, 6), iron);
  post.position.y = 0.36;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.16, 6), glow);
  lamp.position.y = 0.78;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.09, 6), iron);
  cap.position.y = 0.90;
  g.add(post, lamp, cap);
  return g;
}

function makePuffyCloud(theme: BiomePalette, scale = 1, opacity = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color: theme.cloudColor,
    emissive: theme.cloudEmissive,
    emissiveIntensity: 0.55,
    transparent: opacity < 1,
    opacity,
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
  g.scale.set(scale * 1.25, scale * 0.7, scale * 0.85);
  return g;
}

function makeMiniSkyIslet(theme: BiomePalette, waterfallTex: THREE.CanvasTexture, inkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const grass = new THREE.MeshLambertMaterial({ color: theme.turfTop });
  const earth = new THREE.MeshLambertMaterial({ color: theme.earthUpper });
  const rock = new THREE.MeshLambertMaterial({ color: theme.earthLower });

  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.44, 0.34, 9), grass);
  top.position.y = 0.17;
  const cliff = new THREE.Mesh(new THREE.ConeGeometry(1.42, 2.15, 8), earth);
  cliff.rotation.x = Math.PI;
  cliff.position.y = -1.08;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.85, 6), rock);
  tip.rotation.x = Math.PI;
  tip.position.set(0.18, -1.95, 0.1);
  g.add(top, cliff, tip);

  const tree = makeBiomeTree(theme, inkMat, 0.88, false);
  tree.position.set(-0.42, 0.33, -0.1);
  g.add(tree);

  const prop = makeBushOrProp(theme, 0.8);
  prop.position.set(0.5, 0.33, 0.22);
  g.add(prop);

  const wf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 2.5),
    new THREE.MeshBasicMaterial({ map: waterfallTex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
  );
  wf.position.set(0.55, -0.95, 1.28);
  g.add(wf);
  return g;
}

/**
 * Builds the handcrafted, tapered, asymmetric Floating Sky-Island Diorama for the given BiomePalette.
 */
export function buildSkyIslandDiorama(
  levelWidth: number,
  levelHeight: number,
  theme: BiomePalette,
): AnimatedIslandHandles {
  const group = new THREE.Group();
  const disposables: Array<{ dispose(): void }> = [];

  const inkMat = new THREE.MeshBasicMaterial({ color: OUTLINE_HEX, side: THREE.BackSide });
  const shadowTex = createRadialGlowTexture('rgba(28, 24, 42, 0.38)', 'rgba(28, 24, 42, 0)');
  const blobShadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  disposables.push(inkMat, shadowTex, blobShadowMat);

  // 1. Atmospheric Gradient Sky Dome (deepened lower horizon tint so waterfalls & left stick pop!)
  const skyGeo = new THREE.SphereGeometry(76, 24, 16);
  const pos = skyGeo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBottom = new THREE.Color(theme.skyBottom);
  const cHorizon = new THREE.Color(theme.skyHorizon);
  const cMid = new THREE.Color(theme.skyMid);
  const cZenith = new THREE.Color(theme.skyZenith);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 76;
    if (ny < -0.22) {
      tmpCol.lerpColors(cHorizon, cBottom, Math.min(1, (-ny - 0.22) / 0.42));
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
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(levelWidth / 2, levelHeight / 2, 0);
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Layered Drifting Clouds (foreground + faint distant atmospheric bank behind island)
  const clouds: Array<{ mesh: THREE.Group; baseX: number; speed: number; phase: number }> = [];
  const cx = levelWidth / 2;
  const cloudPlacements: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [cx - 8.2, levelHeight + 3.2, -16, 1.25, 0.95],
    [cx + 7.6, levelHeight + 2.5, -14, 1.4, 0.95],
    [cx - 1.5, levelHeight + 5.0, -20, 1.55, 0.85],
    [cx + 12.0, levelHeight - 0.8, -19, 1.15, 0.7],
    [cx - 11.5, -1.6, -15, 1.3, 0.72],
    [cx + 2.4, -3.5, -12, 1.2, 0.65],
  ];
  cloudPlacements.forEach(([x, y, z, s, op], idx) => {
    const cl = makePuffyCloud(theme, s, op);
    cl.position.set(x, y, z);
    group.add(cl);
    clouds.push({ mesh: cl, baseX: x, speed: 0.16 + idx * 0.035, phase: idx * 1.4 });
  });

  // 3. Playable Handcrafted Stone Courtyard Pavers (exact [0..levelWidth] x [0..FLOOR_MAX_Z])
  const paverTex = createCourtyardPaverTexture(theme);
  paverTex.repeat.set(levelWidth, FLOOR_MAX_Z);
  const floorGeo = new THREE.BoxGeometry(levelWidth, 0.34, FLOOR_MAX_Z);
  const floorMat = new THREE.MeshLambertMaterial({ map: paverTex });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(cx, -0.17, FLOOR_MAX_Z / 2);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  disposables.push(paverTex, floorGeo, floorMat);

  // 4. Tapered, Sculpted, Overhanging Floating Island Base (NO boxy brown rectangle!)
  const turfTex = createOrganicTerrainTexture(theme.turfTop, 17);
  turfTex.repeat.set(4, 3);
  const earthTex = createOrganicTerrainTexture(theme.earthUpper, 39);
  earthTex.repeat.set(3, 2);
  const earthDarkTex = createOrganicTerrainTexture(theme.earthLower, 71);
  const turfTopMat = new THREE.MeshLambertMaterial({ map: turfTex });
  const turfLipMat = new THREE.MeshLambertMaterial({ color: theme.turfLip });
  const earthMat = new THREE.MeshLambertMaterial({ map: earthTex });
  const earthDarkMat = new THREE.MeshLambertMaterial({ map: earthDarkTex });
  const rockMat = new THREE.MeshLambertMaterial({ color: theme.rockColor });
  disposables.push(turfTex, earthTex, earthDarkTex, turfTopMat, turfLipMat, earthMat, earthDarkMat, rockMat);

  const islandW = levelWidth + 5.2;
  const islandD = FLOOR_MAX_Z + 3.8;
  const islandZ = FLOOR_MAX_Z / 2 - 0.25;
  const rx = islandW * 0.56;
  const rz = islandD * 0.58;

  // Rounded overhanging sculpted meadow cap (12-sided organic oval deck!)
  const capGeo = new THREE.CylinderGeometry(1.0, 0.97, 0.38, 12);
  const capMesh = new THREE.Mesh(capGeo, turfTopMat);
  capMesh.scale.set(rx, 1, rz);
  capMesh.position.set(cx, -0.27, islandZ);
  capMesh.receiveShadow = true;
  group.add(capMesh);

  // Overhanging rounded turf lip skirt
  const lipGeo = new THREE.CylinderGeometry(1.02, 0.94, 0.24, 12);
  const lipMesh = new THREE.Mesh(lipGeo, turfLipMat);
  lipMesh.scale.set(rx, 1, rz);
  lipMesh.position.set(cx, -0.46, islandZ);
  lipMesh.receiveShadow = true;
  group.add(lipMesh);

  // 3 stepped irregular tapering rock/earth strata underneath (handcrafted floating island silhouette!)
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.91, 0.74, 1.05, 10), earthMat);
  tier1.scale.set(rx, 1, rz);
  tier1.rotation.y = 0.22;
  tier1.position.set(cx, -1.04, islandZ);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.44, 1.15, 9), earthDarkMat);
  tier2.scale.set(rx, 1, rz);
  tier2.rotation.y = -0.35;
  tier2.position.set(cx + 0.15, -2.05, islandZ - 0.1);

  const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.55, 7), rockMat);
  tier3.scale.set(rx, 1, rz);
  tier3.rotation.x = Math.PI;
  tier3.rotation.y = 0.5;
  tier3.position.set(cx - 0.12, -3.28, islandZ + 0.08);
  group.add(tier1, tier2, tier3);

  // Sculpted asymmetric stone rock ledges tucked naturally into the upper cliff overhang
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rockLedges: ReadonlyArray<readonly [number, number, number, number]> = [
    [cx - rx * 0.68, -0.88, islandZ + rz * 0.52, 1.15],
    [cx + rx * 0.62, -0.96, islandZ + rz * 0.55, 0.95],
    [cx - 0.55, -1.25, islandZ + rz * 0.72, 1.1],
    [cx + 1.35, -1.55, islandZ + rz * 0.62, 0.85],
  ];
  for (const [bx, by, bz, bs] of rockLedges) {
    const b = new THREE.Mesh(rockGeo, rockMat);
    b.position.set(bx, by, bz);
    b.scale.set(bs * 1.2, bs * 0.72, bs * 0.9);
    b.rotation.set(0.3, bx * 0.5, 0.2);
    group.add(b);
  }
  disposables.push(capGeo, lipGeo, rockGeo);

  // 5. Recessed Stream Channels with Raised Banks + Layered Translucent Misty Waterfalls (Asymmetric!)
  const waterfallTex = createWaterfallTexture(theme.waterColor, theme.waterFoam);
  const wfMat = new THREE.MeshBasicMaterial({
    map: waterfallTex,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterMat = new THREE.MeshLambertMaterial({
    color: theme.waterColor,
    transparent: true,
    opacity: 0.9,
  });
  const bankMat = new THREE.MeshLambertMaterial({ color: theme.earthUpper });
  disposables.push(waterfallTex, wfMat, waterMat, bankMat);

  const mistPuffs: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  const mistMat = new THREE.MeshBasicMaterial({ color: theme.waterFoam, transparent: true, opacity: 0.55, depthWrite: false });
  disposables.push(mistMat);

  const streamConfigs: ReadonlyArray<{ x: number; width: number }> = [
    { x: -1.05, width: 1.15 }, // Left main stream (wider, curved bridge)
    { x: levelWidth + 1.0, width: 0.85 }, // Right narrower brook (stepping stones!)
  ];

  const bedUnderlayMat = new THREE.MeshLambertMaterial({ color: theme.earthLower });
  disposables.push(bedUnderlayMat);

  for (const sc of streamConfigs) {
    // Compute exact front/back Z coordinates where this stream meets the curved oval island edge
    // so the water channel & waterfall NEVER clip into the grass deck or earth cliff!
    const dxNorm = Math.min(0.92, Math.abs(sc.x - cx) / rx);
    const halfChordZ = rz * Math.sqrt(Math.max(0.12, 1 - dxNorm * dxNorm));
    const zBack = islandZ - halfChordZ * 0.72;
    const zFront = islandZ + halfChordZ * 0.98;
    const streamLen = Math.max(2.2, zFront - zBack);
    const streamMidZ = (zBack + zFront) / 2;

    // Raised dirt/stone banks framing the stream channel (sit cleanly above grass top y=-0.08)
    const bankGeo = new THREE.BoxGeometry(0.18, 0.12, streamLen);
    const bankL = new THREE.Mesh(bankGeo, bankMat);
    bankL.position.set(sc.x - sc.width / 2 - 0.07, -0.03, streamMidZ);
    const bankR = new THREE.Mesh(bankGeo, bankMat);
    bankR.position.set(sc.x + sc.width / 2 + 0.07, -0.03, streamMidZ);
    group.add(bankL, bankR);

    // Dark recessed riverbed underlay seated cleanly above capMesh (y=-0.08) to prevent any Z-fighting
    const underlay = new THREE.Mesh(new THREE.BoxGeometry(sc.width, 0.018, streamLen), bedUnderlayMat);
    underlay.position.set(sc.x, -0.068, streamMidZ);
    group.add(underlay);

    // Translucent water surface floating cleanly above the riverbed (top at y=-0.042, well above grass -0.08)
    const bed = new THREE.Mesh(new THREE.BoxGeometry(sc.width, 0.026, streamLen + 0.08), waterMat);
    bed.position.set(sc.x, -0.055, streamMidZ + 0.04);
    bed.receiveShadow = true;
    group.add(bed);

    // Layered tapered translucent waterfall sheet spilling cleanly OUTSIDE the front turf lip
    const lipZ = zFront + 0.09;
    const wfOuter = new THREE.Mesh(new THREE.PlaneGeometry(sc.width * 0.96, 3.3), wfMat);
    wfOuter.position.set(sc.x, -1.70, lipZ);
    const wfInner = new THREE.Mesh(new THREE.PlaneGeometry(sc.width * 0.58, 2.9), wfMat);
    wfInner.position.set(sc.x, -1.54, lipZ + 0.05);
    group.add(wfOuter, wfInner);

    // Soft lip foam bridging the water edge over the grass overhang & dissolving mist at waterfall base
    for (let k = 0; k < 3; k++) {
      const lipFoam = new THREE.Mesh(new THREE.SphereGeometry(0.16 + k * 0.02, 7, 6), mistMat);
      lipFoam.scale.set(1.2, 0.55, 0.9);
      lipFoam.position.set(sc.x + (k - 1) * (sc.width * 0.28), -0.07, lipZ - 0.02);
      group.add(lipFoam);

      const botMist = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), mistMat);
      botMist.scale.set(1.3, 0.7, 1.0);
      botMist.position.set(sc.x + (k - 1) * 0.25, -3.12, lipZ + 0.06);
      group.add(botMist);
      mistPuffs.push({ mesh: botMist, baseY: -3.12, phase: k * 2.1 + sc.x });
    }
  }

  // 6. Asymmetric Storybook Scenery (breaks mirror symmetry + grounded blob shadows!)
  // LEFT SIDE: Curved wooden bridge + tall biome tree + cozy garden lamp
  const bridgeL = makeArchedBridge(theme, inkMat);
  bridgeL.position.set(-1.05, -0.05, FLOOR_MAX_Z * 0.58);
  group.add(bridgeL);
  addBlobShadow(group, -1.05, -0.038, FLOOR_MAX_Z * 0.58, 0.85, blobShadowMat);

  const treeL = makeBiomeTree(theme, inkMat, 1.22);
  treeL.position.set(-2.05, -0.08, 0.65);
  group.add(treeL);
  addBlobShadow(group, -2.05, -0.072, 0.65, 0.72, blobShadowMat);

  // Two cute fallen orchard apples resting in the grass under the left Meadow tree!
  if (theme.id === 'default') {
    const fallenAppleMat = new THREE.MeshLambertMaterial({ color: '#E03A32' });
    const fallenGeo = new THREE.SphereGeometry(0.08, 7, 6);
    for (const [fx, fz] of [[-1.72, 0.98], [-2.26, 1.12]] as const) {
      const fa = new THREE.Mesh(fallenGeo, fallenAppleMat);
      fa.position.set(fx, -0.01, fz);
      fa.scale.set(1.05, 0.95, 1.05);
      const faOut = new THREE.Mesh(fallenGeo, inkMat);
      faOut.position.copy(fa.position);
      faOut.scale.set(1.2, 1.12, 1.2);
      group.add(fa, faOut);
    }
  }

  const lampL = makeGardenLamp(theme);
  lampL.position.set(-1.82, -0.08, 1.72);
  group.add(lampL);

  // RIGHT SIDE: Weathered stepping stones across brook + shorter asymmetric tree + sculpted rockery & props!
  const stepStoneMat = new THREE.MeshLambertMaterial({ color: theme.paverMain });
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.08, 7), stepStoneMat);
    st.position.set(levelWidth + 0.65 + s * 0.36, -0.03, FLOOR_MAX_Z * 0.42 + (s === 1 ? 0.1 : -0.04));
    st.receiveShadow = true;
    group.add(st);
  }

  const treeR = makeBiomeTree(theme, inkMat, 0.96);
  treeR.position.set(levelWidth + 1.85, -0.08, 0.35);
  group.add(treeR);
  addBlobShadow(group, levelWidth + 1.85, -0.072, 0.35, 0.6, blobShadowMat);

  const propPositions: ReadonlyArray<readonly [number, number, number, number]> = [
    [-1.95, -0.08, FLOOR_MAX_Z + 0.35, 0.95],
    [levelWidth + 1.75, -0.08, FLOOR_MAX_Z * 0.72, 1.1],
    [cx - 1.5, -0.08, FLOOR_MAX_Z + 0.48, 0.85],
    [cx + 1.9, -0.08, FLOOR_MAX_Z + 0.42, 0.92],
  ];
  for (const [px, py, pz, ps] of propPositions) {
    const pr = makeBushOrProp(theme, ps);
    pr.position.set(px, py, pz);
    group.add(pr);
    addBlobShadow(group, px, py + 0.008, pz, 0.34 * ps, blobShadowMat);
  }

  // Scattered theme wildflowers / shells / snow-tufts
  const flowerGeo = new THREE.SphereGeometry(0.065, 6, 6);
  const flowerSpots: ReadonlyArray<readonly [number, number]> = [
    [-1.85, 2.55], [-1.7, 3.05], [levelWidth + 1.65, 2.1], [levelWidth + 1.9, 2.85],
    [0.55, FLOOR_MAX_Z + 0.42], [levelWidth - 0.65, FLOOR_MAX_Z + 0.5],
    [cx - 0.25, FLOOR_MAX_Z + 0.56],
  ];
  flowerSpots.forEach(([fx, fz], idx) => {
    const fm = new THREE.MeshBasicMaterial({ color: theme.flowerColors[idx % theme.flowerColors.length]! });
    const fl = new THREE.Mesh(flowerGeo, fm);
    fl.position.set(fx, -0.02, fz);
    group.add(fl);
  });

  // 7. Distant Atmospheric Floating Mini Sky-Islets (recede softly via scene fog!)
  const isletLeft = makeMiniSkyIslet(theme, waterfallTex, inkMat);
  isletLeft.position.set(cx - Math.max(8.4, levelWidth + 3.4), levelHeight * 0.58 + 1.3, -12.5);
  isletLeft.scale.setScalar(0.84);
  const isletRight = makeMiniSkyIslet(theme, waterfallTex, inkMat);
  isletRight.position.set(cx + Math.max(8.8, levelWidth + 3.8), levelHeight * 0.44 + 0.9, -14.0);
  isletRight.scale.setScalar(0.92);
  group.add(isletLeft, isletRight);

  return {
    group,
    update: (elapsedSec: number) => {
      waterfallTex.offset.y = (elapsedSec * 0.88) % 1;
      for (const c of clouds) {
        c.mesh.position.x = c.baseX + Math.sin(elapsedSec * c.speed + c.phase) * 0.85;
      }
      for (const mp of mistPuffs) {
        const s = 0.85 + Math.sin(elapsedSec * 2.6 + mp.phase) * 0.22;
        mp.mesh.scale.set(1.3 * s, 0.7 * s, 1.0 * s);
        mp.mesh.position.y = mp.baseY + Math.sin(elapsedSec * 1.9 + mp.phase) * 0.12;
      }
      isletLeft.position.y = levelHeight * 0.58 + 1.3 + Math.sin(elapsedSec * 0.85) * 0.2;
      isletRight.position.y = levelHeight * 0.44 + 0.9 + Math.sin(elapsedSec * 0.75 + 2.1) * 0.22;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
