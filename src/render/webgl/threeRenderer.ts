// Minimalist Three.js InstancedMesh Renderer (Matte Ceramic / Terracotta Diorama)
// Budget: InstancedMesh chamfered columns, 1 dir + 1 hemi light, ZERO EffectComposer, ZERO dynamic shadow maps.

import * as THREE from 'three';
import {
  CAMERA_EL_DEG,
  CAMERA_FOV_DEG,
  FLOOR_MAX_Z,
  GRAB_OUTLINE_COLOR,
  LANTERN_GLOW_COLOR,
  MASCOT_BODY_COLOR,
  MASCOT_INK_COLOR,
  MASCOT_SCARF_COLOR,
  PEEK_EASE_MS,
  PEEK_YAW_DEG,
  SUB,
  WALL_COLOR,
} from '../../core/constants.ts';
import type { GameState, LevelData } from '../../core/types.ts';
import type { IRenderer, RenderFrameMeta, SafeCorridorInsets } from '../renderer.ts';
import { createCeramicAtlasTexture, createTileTextureFromAtlas } from './ceramicAtlas.ts';

interface CellInstanceRef {
  readonly groupIndex: number;
  readonly cellX: number;
  readonly cellY: number;
  readonly colorSlot: number; // 0..5 movable, 6 fixed
  readonly instanceId: number;
}

/**
 * Creates a chamfered (0.06u bevel) unit block geometry extending along +Z from 0 to 1, centered on X/Y in [0..1].
 */
function createChamferedBlockGeometry(): THREE.ExtrudeGeometry {
  const bevel = 0.06;
  const s = 1 - bevel * 2;
  const shape = new THREE.Shape();
  shape.moveTo(bevel, bevel);
  shape.lineTo(bevel + s, bevel);
  shape.lineTo(bevel + s, bevel + s);
  shape.lineTo(bevel, bevel + s);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1 - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 2,
  });
  // Shift so Z spans [0, 1] cleanly
  geo.translate(0, 0, bevel);
  geo.computeVertexNormals();
  return geo;
}

export class ThreeDioramaRenderer implements IRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 16 / 9, 0.2, 160);

  private levelRoot = new THREE.Group();
  private atlasTex: THREE.CanvasTexture | null = null;
  private sideMats: THREE.MeshLambertMaterial[] = [];
  private topMats: THREE.MeshLambertMaterial[] = [];
  private wallMat: THREE.MeshLambertMaterial | null = null;
  private blockGeo: THREE.ExtrudeGeometry | null = null;
  private topCapGeo: THREE.PlaneGeometry | null = null;

  /** Per-color InstancedMeshes (at most 7 draw calls for all blocks + 7 top-cap albedo-lift planes). */
  private blockMeshes: Array<THREE.InstancedMesh | null> = [];
  private topCapMeshes: Array<THREE.InstancedMesh | null> = [];
  private cellRefs: CellInstanceRef[] = [];

  /** depthTest: false perimeter outline for grabbed connected polyomino. */
  private grabOutline: THREE.LineSegments | null = null;
  private lastGrabbedGroupIndex: number | null = null;
  private lastGrabbedDepth = -1;

  /** Mascot hierarchy (strictly zero red: #FFF8EB body, #2C7EC9 cerulean scarf, #1E242E inverted-hull outline). */
  private mascotRoot = new THREE.Group();
  private scarfMesh: THREE.Mesh | null = null;
  private contactShadow: THREE.Mesh | null = null;

  /** Suspended kiln-lantern goal beacon. */
  private lanternRoot = new THREE.Group();

  /** Counterweight Lever meshes keyed by switch id. */
  private switchMeshes = new Map<string, THREE.Mesh>();

  /** Render-only final-3-tick (50 ms) cubic-out pull overshoot state. */
  private overshootGroupIndex: number | null = null;
  private overshootTimerSec = 0;

  /** Camera state. */
  private currentYawDeg = 0;
  private targetYawDeg = 0;
  private lastRenderTime = 0;
  private viewportW = 800;
  private viewportH = 450;
  private currentLevel: LevelData | null = null;
  private contextLost = false;

  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.initMaterials();
    if (this.currentLevel && this.lastState) {
      this.loadLevel(this.currentLevel, this.lastState);
    }
  };

  private lastState: GameState | null = null;

  init(container: HTMLElement): void {
    this.scene.background = new THREE.Color('#1D232C');

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false; // Strictly zero dynamic shadow maps
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // Exactly 1 directional + 1 hemisphere light
    const hemi = new THREE.HemisphereLight('#FFF6E8', '#2A3342', 0.95);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight('#FFF1DC', 1.15);
    dir.position.set(8, 14, 12);
    this.scene.add(dir);

    this.initMaterials();
    this.blockGeo = createChamferedBlockGeometry();
    this.topCapGeo = new THREE.PlaneGeometry(0.92, 0.92);
    this.topCapGeo.rotateX(-Math.PI / 2);

    this.scene.add(this.levelRoot);
    this.buildMascot();
    this.scene.add(this.mascotRoot);
    this.buildLantern();
    this.scene.add(this.lanternRoot);
  }

  private initMaterials(): void {
    this.atlasTex?.dispose();
    this.atlasTex = createCeramicAtlasTexture();
    const atlasCanvas = this.atlasTex.image as HTMLCanvasElement;

    for (const m of this.sideMats) m.dispose();
    for (const m of this.topMats) m.dispose();
    this.sideMats = [];
    this.topMats = [];

    for (let slot = 0; slot < 7; slot++) {
      const sideTex = createTileTextureFromAtlas(atlasCanvas, slot, false);
      const topTex = createTileTextureFromAtlas(atlasCanvas, slot, true);
      this.sideMats.push(new THREE.MeshLambertMaterial({ map: sideTex }));
      this.topMats.push(new THREE.MeshLambertMaterial({ map: topTex }));
    }

    const wallTex = createTileTextureFromAtlas(atlasCanvas, 7, false);
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    this.wallMat?.dispose();
    this.wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
  }

  private buildMascot(): void {
    this.mascotRoot.clear();
    const bodyMat = new THREE.MeshLambertMaterial({ color: MASCOT_BODY_COLOR });
    const scarfMat = new THREE.MeshLambertMaterial({ color: MASCOT_SCARF_COLOR });
    const inkMat = new THREE.MeshBasicMaterial({ color: MASCOT_INK_COLOR, side: THREE.BackSide });
    const gloveMat = new THREE.MeshLambertMaterial({ color: MASCOT_INK_COLOR });

    // Asymmetric taller porcelain torso (non-spherical capsule-like tapered body)
    const torsoGeo = new THREE.CylinderGeometry(0.21, 0.27, 0.56, 14);
    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    torso.position.y = 0.32;
    this.mascotRoot.add(torso);

    // Inverted-hull ink outline (~2.5 px visual silhouette)
    const torsoOutline = new THREE.Mesh(torsoGeo, inkMat);
    torsoOutline.position.copy(torso.position);
    torsoOutline.scale.set(1.13, 1.08, 1.13);
    this.mascotRoot.add(torsoOutline);

    // Head + tilted ceramic cap/stem
    const headGeo = new THREE.SphereGeometry(0.2, 14, 12);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.set(0, 0.67, 0);
    this.mascotRoot.add(head);

    const headOutline = new THREE.Mesh(headGeo, inkMat);
    headOutline.position.copy(head.position);
    headOutline.scale.setScalar(1.13);
    this.mascotRoot.add(headOutline);

    // Tilted kiln-cap stem (asymmetric silhouette)
    const capGeo = new THREE.ConeGeometry(0.16, 0.2, 10);
    const cap = new THREE.Mesh(capGeo, bodyMat);
    cap.position.set(0.05, 0.87, -0.02);
    cap.rotation.z = -0.28;
    this.mascotRoot.add(cap);

    const capOutline = new THREE.Mesh(capGeo, inkMat);
    capOutline.position.copy(cap.position);
    capOutline.rotation.copy(cap.rotation);
    capOutline.scale.setScalar(1.15);
    this.mascotRoot.add(capOutline);

    // Cerulean #2C7EC9 collar & flowing scarf tail (strictly zero red)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.54;
    this.mascotRoot.add(collar);

    const tailGeo = new THREE.BoxGeometry(0.11, 0.05, 0.36);
    tailGeo.translate(0, 0, 0.16);
    const scarf = new THREE.Mesh(tailGeo, scarfMat);
    scarf.position.set(0.08, 0.52, 0.12);
    scarf.rotation.x = -0.25;
    this.mascotRoot.add(scarf);
    this.scarfMesh = scarf;

    // Climbing gloves (#1E242E)
    const gloveGeo = new THREE.SphereGeometry(0.085, 8, 8);
    const leftGlove = new THREE.Mesh(gloveGeo, gloveMat);
    leftGlove.position.set(-0.26, 0.36, -0.08);
    const rightGlove = new THREE.Mesh(gloveGeo, gloveMat);
    rightGlove.position.set(0.26, 0.36, -0.08);
    this.mascotRoot.add(leftGlove, rightGlove);

    // Soft contact shadow disc
    const shadowGeo = new THREE.CircleGeometry(0.32, 16);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#0D1117',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.015;
    this.mascotRoot.add(shadow);
    this.contactShadow = shadow;
  }

  private buildLantern(): void {
    this.lanternRoot.clear();
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6),
      new THREE.MeshLambertMaterial({ color: '#1E242E' }),
    );
    cord.position.y = 0.85;
    this.lanternRoot.add(cord);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.16, 6),
      new THREE.MeshLambertMaterial({ color: '#39424E' }),
    );
    cap.position.y = 0.56;
    this.lanternRoot.add(cap);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.17, 0.36, 6),
      new THREE.MeshBasicMaterial({ color: LANTERN_GLOW_COLOR }),
    );
    body.position.y = 0.34;
    this.lanternRoot.add(body);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.08, 6),
      new THREE.MeshLambertMaterial({ color: '#39424E' }),
    );
    base.position.y = 0.14;
    this.lanternRoot.add(base);
  }

  loadLevel(level: LevelData, state: GameState): void {
    this.currentLevel = level;
    this.lastState = state;
    this.levelRoot.clear();
    this.cellRefs = [];
    this.blockMeshes = new Array(7).fill(null);
    this.topCapMeshes = new Array(7).fill(null);
    this.switchMeshes.clear();
    this.grabOutline = null;
    this.lastGrabbedGroupIndex = null;
    this.lastGrabbedDepth = -1;

    // 1. Anchor Wall (#2B3340) at z = 0 with recessed grid grooves
    const wallW = level.width;
    const wallH = level.height;
    if (this.wallMat?.map) {
      this.wallMat.map.repeat.set(wallW, wallH);
    }
    const wallMesh = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 0.5, wallH + 0.5, 0.45),
      this.wallMat ?? new THREE.MeshLambertMaterial({ color: WALL_COLOR }),
    );
    wallMesh.position.set(wallW / 2, wallH / 2, -0.225);
    this.levelRoot.add(wallMesh);

    // 2. Walkable Courtyard Apron (z = 0..FLOOR_MAX_Z)
    const floorMat = new THREE.MeshLambertMaterial({ color: '#374151' });
    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(wallW + 1.2, 0.4, FLOOR_MAX_Z + 0.8),
      floorMat,
    );
    floorMesh.position.set(wallW / 2, -0.2, FLOOR_MAX_Z / 2 + 0.15);
    this.levelRoot.add(floorMesh);

    // Subtle tile lines on floor apron so depth steps (z=1..4) read immediately
    const gridLines: number[] = [];
    for (let z = 1; z <= FLOOR_MAX_Z; z++) {
      gridLines.push(0, 0.008, z, wallW, 0.008, z);
    }
    for (let x = 0; x <= wallW; x++) {
      gridLines.push(x, 0.008, 0, x, 0.008, FLOOR_MAX_Z);
    }
    const floorLineGeo = new THREE.BufferGeometry();
    floorLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridLines, 3));
    const floorLines = new THREE.LineSegments(
      floorLineGeo,
      new THREE.LineBasicMaterial({ color: '#505C6E', transparent: true, opacity: 0.45 }),
    );
    this.levelRoot.add(floorLines);

    // 3. Bucket all block cells by color slot (0..5 movable, 6 fixed) into InstancedMeshes
    const counts = new Array<number>(7).fill(0);
    for (let gi = 0; gi < state.groups.length; gi++) {
      const g = state.groups[gi]!;
      const slot = g.fixed ? 6 : g.colorIndex % 6;
      counts[slot]! += g.cells.length;
    }

    const cursors = new Array<number>(7).fill(0);
    for (let slot = 0; slot < 7; slot++) {
      const c = counts[slot]!;
      if (c === 0 || !this.blockGeo || !this.topCapGeo) continue;
      const mesh = new THREE.InstancedMesh(this.blockGeo, this.sideMats[slot]!, c);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.levelRoot.add(mesh);
      this.blockMeshes[slot] = mesh;

      const capMesh = new THREE.InstancedMesh(this.topCapGeo, this.topMats[slot]!, c);
      capMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.levelRoot.add(capMesh);
      this.topCapMeshes[slot] = capMesh;
    }

    for (let gi = 0; gi < state.groups.length; gi++) {
      const g = state.groups[gi]!;
      const slot = g.fixed ? 6 : g.colorIndex % 6;
      for (const [cx, cy] of g.cells) {
        const idx = cursors[slot]!++;
        this.cellRefs.push({
          groupIndex: gi,
          cellX: cx,
          cellY: cy,
          colorSlot: slot,
          instanceId: idx,
        });
      }
    }

    // 4. Counterweight Lever indicators on switch cells
    const leverMat = new THREE.MeshLambertMaterial({ color: '#F0B429' });
    for (const sw of level.switches) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.16, 10), leverMat);
      this.levelRoot.add(post);
      this.switchMeshes.set(sw.id, post);
    }

    // 5. Position kiln-lantern at goal cell
    const [gx, gy] = level.goal;
    this.lanternRoot.position.set(gx + 0.5, gy + 0.1, 1.5);
  }

  notifyPullComplete(groupIndex: number): void {
    this.overshootGroupIndex = groupIndex;
    this.overshootTimerSec = 0.05; // Final-3-tick (50 ms) render-only cubic-out overshoot (1.06 -> 1.00)
  }

  resize(width: number, height: number): void {
    this.viewportW = Math.max(1, width);
    this.viewportH = Math.max(1, height);
    this.camera.aspect = this.viewportW / this.viewportH;
    this.camera.updateProjectionMatrix();
    this.renderer?.setSize(this.viewportW, this.viewportH, false);
  }

  private getEffectiveGroupDepth(state: GameState, gi: number): number {
    let depth: number = state.groups[gi]!.depth;

    // Smoothly interpolate active PullStep / PushStep / SideStep
    if (state.activeStep && state.activeStep.groupIndex === gi) {
      const prog = 1 - state.activeStep.ticksRemaining / state.activeStep.totalTicks;
      const eased = 1 - (1 - prog) * (1 - prog);
      depth += state.activeStep.deltaDepth * eased;
    }

    // Render-only 50 ms cubic-out overshoot (1.06 -> 1.00) on pull completion
    if (this.overshootGroupIndex === gi && this.overshootTimerSec > 0 && depth > 0) {
      const t = this.overshootTimerSec / 0.05; // 1 -> 0
      const boost = 0.06 * t * t * t;
      depth += boost;
    }

    return depth;
  }

  private rebuildGrabOutline(state: GameState, gi: number, depth: number): void {
    if (this.grabOutline) {
      this.levelRoot.remove(this.grabOutline);
      this.grabOutline.geometry.dispose();
      this.grabOutline = null;
    }
    const g = state.groups[gi];
    if (!g) return;

    const cellSet = new Set(g.cells.map(([x, y]) => `${x},${y}`));
    const zFace = Math.max(0.06, depth) + 0.015;
    const pts: number[] = [];

    for (const [cx, cy] of g.cells) {
      // Only emit exterior perimeter edges of the connected polyomino
      if (!cellSet.has(`${cx},${cy + 1}`)) {
        pts.push(cx, cy + 1, zFace, cx + 1, cy + 1, zFace);
      }
      if (!cellSet.has(`${cx},${cy - 1}`)) {
        pts.push(cx, cy, zFace, cx + 1, cy, zFace);
      }
      if (!cellSet.has(`${cx - 1},${cy}`)) {
        pts.push(cx, cy, zFace, cx, cy + 1, zFace);
      }
      if (!cellSet.has(`${cx + 1},${cy}`)) {
        pts.push(cx + 1, cy, zFace, cx + 1, cy + 1, zFace);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: GRAB_OUTLINE_COLOR,
      depthTest: false, // Spec: always readable through overlapping stepped blocks
      transparent: true,
      opacity: 0.95,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.renderOrder = 20;
    this.levelRoot.add(lines);
    this.grabOutline = lines;
  }

  private updateCamera(state: GameState, meta: RenderFrameMeta, dtSec: number): void {
    this.targetYawDeg = meta.peekIndex * PEEK_YAW_DEG;
    const k = Math.min(1, dtSec / (PEEK_EASE_MS / 1000) * 3.5);
    this.currentYawDeg += (this.targetYawDeg - this.currentYawDeg) * k;

    const w = state.width;
    const h = state.height;
    const cx = w / 2;
    const cy = h / 2;
    const cz = 1.2;

    const insets: SafeCorridorInsets = meta.insets;
    const safeW = Math.max(120, this.viewportW - insets.left - insets.right);
    const safeH = Math.max(120, this.viewportH - insets.top - insets.bottom);

    const fovRad = THREE.MathUtils.degToRad(CAMERA_FOV_DEG);
    const tanHalfFov = Math.tan(fovRad / 2);

    // Fit up to 12x10 inside the dynamic safe corridor; above 12x10, cap fit span and follow player
    const fitH = Math.min(h + 1.8, 11.5);
    const fitW = Math.min(w + 2.2, 13.5);
    const fracH = safeH / this.viewportH;
    const fracW = safeW / this.viewportW;

    const distH = fitH / (2 * tanHalfFov * fracH);
    const distW = fitW / (2 * tanHalfFov * this.camera.aspect * fracW);
    const dist = Math.max(distH, distW, 11);

    // Shift look-at target slightly so puzzle centers inside the safe corridor (away from HUD controls)
    const offsetXFrac = (insets.right - insets.left) / (2 * this.viewportW);
    const offsetYFrac = (insets.bottom - insets.top) / (2 * this.viewportH);
    const visibleH = 2 * dist * tanHalfFov;
    const visibleW = visibleH * this.camera.aspect;

    let targetX = cx + offsetXFrac * visibleW;
    let targetY = cy - offsetYFrac * visibleH;

    // Gentle player follow for walls larger than 12x10
    if (w > 12) {
      targetX = THREE.MathUtils.lerp(cx, state.px / SUB, 0.45) + offsetXFrac * visibleW;
    }
    if (h > 10) {
      targetY = THREE.MathUtils.lerp(cy, state.py / SUB, 0.45) - offsetYFrac * visibleH;
    }

    const yawRad = THREE.MathUtils.degToRad(this.currentYawDeg);
    const elRad = THREE.MathUtils.degToRad(CAMERA_EL_DEG);

    const camX = targetX + Math.sin(yawRad) * Math.cos(elRad) * dist;
    const camY = targetY + Math.sin(elRad) * dist;
    const camZ = cz + Math.cos(yawRad) * Math.cos(elRad) * dist;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(targetX, targetY, cz);
  }

  render(state: GameState, meta: RenderFrameMeta): void {
    if (!this.renderer || this.contextLost) return;
    this.lastState = state;

    const dtSec = this.lastRenderTime > 0 ? Math.min(0.05, meta.elapsedSec - this.lastRenderTime) : 1 / 60;
    this.lastRenderTime = meta.elapsedSec;
    if (this.overshootTimerSec > 0) {
      this.overshootTimerSec = Math.max(0, this.overshootTimerSec - dtSec);
      if (this.overshootTimerSec === 0) this.overshootGroupIndex = null;
    }

    // 1. Update InstancedMesh transforms for all blocks
    const dirtySlots = new Set<number>();
    for (let i = 0; i < this.cellRefs.length; i++) {
      const ref = this.cellRefs[i]!;
      const depth = this.getEffectiveGroupDepth(state, ref.groupIndex);
      const visDepth = Math.max(0.08, depth); // Depth 0 sits slightly proud (0.08u) of anchor wall so color/pattern reads clearly

      const mesh = this.blockMeshes[ref.colorSlot];
      if (mesh) {
        this.tmpPos.set(ref.cellX, ref.cellY, 0);
        this.tmpScale.set(1, 1, visDepth);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        mesh.setMatrixAt(ref.instanceId, this.tmpMatrix);
        dirtySlots.add(ref.colorSlot);
      }

      const cap = this.topCapMeshes[ref.colorSlot];
      if (cap) {
        if (depth > 0.05) {
          this.tmpPos.set(ref.cellX + 0.5, ref.cellY + 1.003, visDepth / 2);
          this.tmpScale.set(1, 1, visDepth);
        } else {
          this.tmpPos.set(0, -100, 0);
          this.tmpScale.set(0.001, 0.001, 0.001);
        }
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        cap.setMatrixAt(ref.instanceId, this.tmpMatrix);
      }
    }

    for (const slot of dirtySlots) {
      if (this.blockMeshes[slot]) this.blockMeshes[slot]!.instanceMatrix.needsUpdate = true;
      if (this.topCapMeshes[slot]) this.topCapMeshes[slot]!.instanceMatrix.needsUpdate = true;
    }

    // 2. Update Grabbed-Group perimeter outline
    if (state.grabbedGroupIndex !== null) {
      const depth = this.getEffectiveGroupDepth(state, state.grabbedGroupIndex);
      if (
        this.lastGrabbedGroupIndex !== state.grabbedGroupIndex ||
        Math.abs(this.lastGrabbedDepth - depth) > 0.005
      ) {
        this.rebuildGrabOutline(state, state.grabbedGroupIndex, depth);
        this.lastGrabbedGroupIndex = state.grabbedGroupIndex;
        this.lastGrabbedDepth = depth;
      }
    } else if (this.grabOutline) {
      this.levelRoot.remove(this.grabOutline);
      this.grabOutline.geometry.dispose();
      this.grabOutline = null;
      this.lastGrabbedGroupIndex = null;
      this.lastGrabbedDepth = -1;
    }

    // 3. Update Counterweight Lever positions
    for (const sw of state.switches) {
      const mesh = this.switchMeshes.get(sw.id);
      if (!mesh) continue;
      const gi = state.wallGroups[sw.cell[1] * state.width + sw.cell[0]] ?? -1;
      const d = gi >= 0 ? this.getEffectiveGroupDepth(state, gi) : 1;
      const pressed = state.activatedSwitches.has(sw.id);
      mesh.position.set(sw.cell[0] + 0.5, sw.cell[1] + 1 + (pressed ? 0.03 : 0.08), Math.max(0.5, d - 0.5));
      mesh.scale.y = pressed ? 0.35 : 1;
    }

    // 4. Update Mascot position (with smooth step interpolation)
    let px = state.px / SUB;
    let py = state.py / SUB;
    let pz = state.pz / SUB;
    if (state.activeStep) {
      const p = 1 - state.activeStep.ticksRemaining / state.activeStep.totalTicks;
      const e = 1 - (1 - p) * (1 - p);
      px = (state.activeStep.startPx + (state.activeStep.endPx - state.activeStep.startPx) * e) / SUB;
      py = (state.activeStep.startPy + (state.activeStep.endPy - state.activeStep.startPy) * e) / SUB;
      pz = (state.activeStep.startPz + (state.activeStep.endPz - state.activeStep.startPz) * e) / SUB;
    }
    this.mascotRoot.position.set(px, py, pz);

    const targetRotY = Math.atan2(state.facingX, state.facingZ) + Math.PI;
    this.mascotRoot.rotation.y = targetRotY;

    if (this.scarfMesh) {
      const sway = state.fsm === 'Walk' ? Math.sin(meta.elapsedSec * 14) * 0.25 : Math.sin(meta.elapsedSec * 3) * 0.06;
      this.scarfMesh.rotation.y = sway;
    }
    if (this.contactShadow) {
      this.contactShadow.visible = state.grounded;
    }

    // 5. Animate Kiln-Lantern Goal Beacon
    const [gx, gy] = state.goal;
    const goalBelowGi = gy > 0 ? (state.wallGroups[(gy - 1) * state.width + gx] ?? -1) : -1;
    const goalZ = goalBelowGi >= 0 ? Math.max(1.0, this.getEffectiveGroupDepth(state, goalBelowGi)) - 0.5 : 1.0;
    this.lanternRoot.position.set(
      gx + 0.5,
      gy + 0.14 + Math.sin(meta.elapsedSec * 2.8) * 0.06,
      Math.max(0.55, goalZ),
    );
    this.lanternRoot.rotation.y = meta.elapsedSec * 0.9;

    // 6. Camera & Render
    this.updateCamera(state, meta, dtSec);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.atlasTex?.dispose();
    this.blockGeo?.dispose();
    this.topCapGeo?.dispose();
    for (const m of this.sideMats) m.dispose();
    for (const m of this.topMats) m.dispose();
    this.wallMat?.dispose();
  }
}
