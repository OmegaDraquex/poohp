// Cozy Storybook Floating Sky-Garden Island Three.js Renderer
// Seamless merged ink-outlined polyominoes, open sunlit sky behind empty cells,
// sunlit checkered walkable top ledges, Frog/Sprout mascot, glowing lantern + fireflies,
// single-draw-call particle pool, permanent +12° 3/4 diorama camera (-14° / +12° / +28° Peek).
// Strictly zero EffectComposer, zero dynamic shadow maps.

import * as THREE from 'three';
import {
  LANTERN_GLOW_COLOR,
  MASCOT_INK_COLOR,
  PEEK_EASE_MS,
  SUB,
} from '../../core/constants.ts';
import type { GameState, LevelData, SimEvent } from '../../core/types.ts';
import type { IRenderer, RenderFrameMeta, SafeCorridorInsets } from '../renderer.ts';
import {
  createCheckeredTopTexture,
  createFrontGlazeTexture,
  createRadialGlowTexture,
  createSideAoTexture,
} from './ceramicAtlas.ts';
import { FrogSproutMascot } from './frogMascot.ts';
import { ParticlePool } from './particles.ts';
import { buildPolyominoMeshes } from './polyominoGeometry.ts';
import { buildSkyIslandDiorama, type AnimatedIslandHandles } from './skyIsland.ts';

interface GroupVisual {
  readonly groupIndex: number;
  readonly bodyMesh: THREE.Mesh;
  readonly inkRibbon: THREE.Mesh;
  readonly grabRim: THREE.Mesh;
  readonly studsGroup: THREE.Group;
  readonly topLedges: Array<{
    readonly mesh: THREE.Mesh;
    readonly cellX: number;
    readonly cellY: number;
    readonly tex: THREE.CanvasTexture;
  }>;
  readonly disposables: Array<{ dispose(): void }>;
}

interface SwitchVisual {
  readonly pad: THREE.Mesh;
  readonly handlePivot: THREE.Group;
}

const PEEK_YAW_ANGLES: Record<-1 | 0 | 1, number> = {
  [-1]: -14,
  [0]: 12, // Permanent subtle +12° 3/4 diorama showcase angle
  [1]: 28,
};

export class ThreeDioramaRenderer implements IRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(24, 16 / 9, 0.2, 180);

  private levelRoot = new THREE.Group();
  private islandHandles: AnimatedIslandHandles | null = null;
  private groupVisuals: GroupVisual[] = [];
  private switchVisuals = new Map<string, SwitchVisual>();

  private frontMats: THREE.MeshLambertMaterial[] = [];
  private sideMats: THREE.MeshLambertMaterial[] = [];
  private inkMat: THREE.MeshBasicMaterial | null = null;
  private grabRimMat: THREE.MeshBasicMaterial | null = null;
  private studMat: THREE.MeshLambertMaterial | null = null;
  private backFrameMat: THREE.MeshLambertMaterial | null = null;
  private topTexTemplates: Record<'sage' | 'butter' | 'sand', THREE.CanvasTexture | null> = {
    sage: null,
    butter: null,
    sand: null,
  };

  private mascot = new FrogSproutMascot();
  private particles = new ParticlePool();

  private lanternRoot = new THREE.Group();
  private lanternPivot = new THREE.Group();
  private fireflies: THREE.Mesh[] = [];

  private overshootGroupIndex: number | null = null;
  private overshootTimerSec = 0;

  private currentYawDeg = 12;
  private lastRenderTime = 0;
  private viewportW = 800;
  private viewportH = 450;
  private currentLevel: LevelData | null = null;
  private lastState: GameState | null = null;
  private contextLost = false;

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

  init(container: HTMLElement): void {
    this.scene.background = new THREE.Color('#CBEAF8');

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // Warm sunlit daylight lighting (1 hemisphere + 1 key directional, zero dynamic shadow maps)
    const hemi = new THREE.HemisphereLight('#FFFDF5', '#8DA5C4', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF3DC', 1.15);
    sun.position.set(10, 18, 14);
    this.scene.add(sun);

    this.initMaterials();
    this.scene.add(this.levelRoot);
    this.scene.add(this.mascot.root);
    this.scene.add(this.particles.mesh);
    this.buildLantern();
    this.scene.add(this.lanternRoot);
  }

  private initMaterials(): void {
    for (const m of this.frontMats) {
      m.map?.dispose();
      m.dispose();
    }
    for (const m of this.sideMats) {
      m.map?.dispose();
      m.dispose();
    }
    this.frontMats = [];
    this.sideMats = [];

    for (let slot = 0; slot < 7; slot++) {
      this.frontMats.push(new THREE.MeshLambertMaterial({ map: createFrontGlazeTexture(slot) }));
      this.sideMats.push(new THREE.MeshLambertMaterial({ map: createSideAoTexture(slot) }));
    }

    this.inkMat?.dispose();
    this.inkMat = new THREE.MeshBasicMaterial({
      color: '#26222E',
      side: THREE.DoubleSide,
    });

    this.grabRimMat?.dispose();
    this.grabRimMat = new THREE.MeshBasicMaterial({
      color: '#FFF6CC',
      depthTest: false,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });

    this.studMat?.dispose();
    this.studMat = new THREE.MeshLambertMaterial({ color: '#FFF6E6' });

    this.backFrameMat?.dispose();
    this.backFrameMat = new THREE.MeshLambertMaterial({ color: '#DDD1BE' });

    this.topTexTemplates.sage?.dispose();
    this.topTexTemplates.butter?.dispose();
    this.topTexTemplates.sand?.dispose();
    this.topTexTemplates.sage = createCheckeredTopTexture('sage');
    this.topTexTemplates.butter = createCheckeredTopTexture('butter');
    this.topTexTemplates.sand = createCheckeredTopTexture('sand');
  }

  private buildLantern(): void {
    this.lanternRoot.clear();
    this.lanternPivot.clear();
    this.fireflies = [];

    const bronze = new THREE.MeshLambertMaterial({ color: '#39404F' });
    const glowMat = new THREE.MeshBasicMaterial({ color: LANTERN_GLOW_COLOR });
    const inkMat = new THREE.MeshBasicMaterial({ color: MASCOT_INK_COLOR, side: THREE.BackSide });

    this.lanternPivot.position.y = 1.05;
    this.lanternRoot.add(this.lanternPivot);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), bronze);
    cord.position.y = -0.21;
    this.lanternPivot.add(cord);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.18, 6), bronze);
    roof.position.y = -0.44;
    this.lanternPivot.add(roof);

    const bodyGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.36, 6);
    const body = new THREE.Mesh(bodyGeo, glowMat);
    body.position.y = -0.68;
    const bodyOut = new THREE.Mesh(bodyGeo, inkMat);
    bodyOut.position.copy(body.position);
    bodyOut.scale.set(1.12, 1.06, 1.12);
    this.lanternPivot.add(body, bodyOut);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.09, 6), bronze);
    base.position.y = -0.88;
    this.lanternPivot.add(base);

    // Warm additive glow halo sprite
    const haloTex = createRadialGlowTexture('rgba(255, 232, 130, 0.72)', 'rgba(255, 232, 130, 0)');
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(0, -0.68, 0.05);
    halo.scale.set(1.55, 1.55, 1);
    this.lanternPivot.add(halo);

    // 4 tiny orbiting golden firefly motes
    const ffGeo = new THREE.SphereGeometry(0.045, 6, 6);
    const ffMat = new THREE.MeshBasicMaterial({ color: '#FFF5B8' });
    for (let i = 0; i < 4; i++) {
      const ff = new THREE.Mesh(ffGeo, ffMat);
      this.lanternRoot.add(ff);
      this.fireflies.push(ff);
    }
  }

  private clearLevelVisuals(): void {
    for (const gv of this.groupVisuals) {
      for (const d of gv.disposables) d.dispose();
    }
    this.groupVisuals = [];
    this.islandHandles?.dispose();
    this.islandHandles = null;
    this.switchVisuals.clear();
    this.levelRoot.clear();
  }

  loadLevel(level: LevelData, state: GameState): void {
    this.currentLevel = level;
    this.lastState = state;
    this.clearLevelVisuals();

    // 1. Floating Sky-Garden Island Environment (open sky behind empty cells!)
    this.islandHandles = buildSkyIslandDiorama(level.width, level.height);
    this.levelRoot.add(this.islandHandles.group);

    // 2. Tight-fitting sculptural limestone back-plate ONLY behind occupied puzzle cells (z = -0.22..0.0)
    // Never covers empty '.' cells, so every silhouette reads crisply against the sunlit sky!
    const allOccupiedCells: Array<readonly [number, number]> = [];
    for (const g of state.groups) {
      for (const c of g.cells) allOccupiedCells.push(c);
    }
    if (allOccupiedCells.length > 0 && this.backFrameMat) {
      const silhouette = buildPolyominoMeshes(allOccupiedCells);
      const backMesh = new THREE.Mesh(silhouette.extrudeGeo, this.backFrameMat);
      backMesh.scale.set(1, 1, 0.18);
      backMesh.position.set(0, 0, -0.36);
      this.levelRoot.add(backMesh);

      // Bold espresso silhouette border behind the entire monument
      const backInk = new THREE.Mesh(silhouette.inkRibbonGeo, this.inkMat!);
      backInk.position.set(0, 0, -1.185);
      this.levelRoot.add(backInk);
    }

    // 3. Seamless Merged Polyomino Sculpture for each BlockGroup
    const studGeo = new THREE.SphereGeometry(0.042, 8, 6);
    const topGeo = new THREE.PlaneGeometry(0.96, 1.0);
    topGeo.rotateX(-Math.PI / 2);

    for (let gi = 0; gi < state.groups.length; gi++) {
      const g = state.groups[gi]!;
      const slot = g.fixed ? 6 : g.colorIndex % 6;
      const built = buildPolyominoMeshes(g.cells);
      const disposables: Array<{ dispose(): void }> = [
        built.extrudeGeo,
        built.inkRibbonGeo,
        built.grabRimGeo,
      ];

      // ExtrudeGeometry uses material index 0 for front/back caps and index 1 for side walls!
      const bodyMesh = new THREE.Mesh(built.extrudeGeo, [
        this.frontMats[slot]!,
        this.sideMats[slot]!,
      ]);
      this.levelRoot.add(bodyMesh);

      const inkRibbon = new THREE.Mesh(built.inkRibbonGeo, this.inkMat!);
      inkRibbon.renderOrder = 4;
      this.levelRoot.add(inkRibbon);

      const grabRim = new THREE.Mesh(built.grabRimGeo, this.grabRimMat!);
      grabRim.renderOrder = 20;
      grabRim.visible = false;
      this.levelRoot.add(grabRim);

      // Subtle glazed corner studs at convex polyomino corners
      const studsGroup = new THREE.Group();
      for (const [sx, sy] of built.cornerStuds) {
        const stud = new THREE.Mesh(studGeo, this.studMat!);
        stud.position.set(sx, sy, 0.004);
        stud.scale.set(1, 1, 0.45);
        studsGroup.add(stud);
      }
      this.levelRoot.add(studsGroup);

      // Bright sunlit checkered top walking ledges on exposed top cells of this group
      const topVariant: 'sage' | 'butter' | 'sand' =
        g.fixed ? 'sand' : slot === 2 || slot === 5 ? 'butter' : slot === 3 ? 'sand' : 'sage';
      const baseTex = this.topTexTemplates[topVariant]!;
      const topLedges: GroupVisual['topLedges'] = [];

      for (const [cx, cy] of built.topCells) {
        const tex = baseTex.clone();
        tex.needsUpdate = true;
        const mat = new THREE.MeshLambertMaterial({ map: tex });
        const mesh = new THREE.Mesh(topGeo, mat);
        this.levelRoot.add(mesh);
        topLedges.push({ mesh, cellX: cx, cellY: cy, tex });
        disposables.push(tex, mat);
      }

      this.groupVisuals.push({
        groupIndex: gi,
        bodyMesh,
        inkRibbon,
        grabRim,
        studsGroup,
        topLedges,
        disposables,
      });
    }

    // 4. Cozy Brass-and-Ceramic Counterweight Levers
    const padMat = new THREE.MeshLambertMaterial({ color: '#F4BC38' });
    const ringMat = new THREE.MeshLambertMaterial({ color: '#39404F' });
    const knobMat = new THREE.MeshLambertMaterial({ color: '#2C7EC9' });
    for (const sw of level.switches) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.1, 12), padMat);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 16), ringMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.02;
      pad.add(rim);

      const handlePivot = new THREE.Group();
      handlePivot.position.y = 0.05;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 8), ringMat);
      rod.position.y = 0.16;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), knobMat);
      knob.position.y = 0.34;
      handlePivot.add(rod, knob);
      pad.add(handlePivot);

      this.levelRoot.add(pad);
      this.switchVisuals.set(sw.id, { pad, handlePivot });
    }
  }

  notifyPullComplete(groupIndex: number): void {
    this.overshootGroupIndex = groupIndex;
    this.overshootTimerSec = 0.05; // Render-only 50 ms cubic-out overshoot (1.06 -> 1.00)
  }

  notifySimEvent(ev: SimEvent, state: GameState): void {
    const px = state.px / SUB;
    const py = state.py / SUB;
    // Sim Z cell gz=1 starts at pz/SUB = 1.0, which maps to world Z = 0.0 (flush anchor wall plane)
    const pz = state.pz / SUB - 1;

    switch (ev.type) {
      case 'Footstep':
        this.particles.emitDustBurst(px, py, pz, 2, 0.35);
        break;
      case 'Jump':
        this.mascot.triggerJumpStretch();
        this.particles.emitDustBurst(px, py, pz, 5, 0.85);
        break;
      case 'Land':
        this.mascot.triggerLandSquash();
        this.particles.emitDustBurst(px, py, pz, 7, 1.1);
        break;
      case 'PullComplete':
      case 'PushComplete':
        this.particles.emitDustBurst(px, py, pz - 0.3, 6, 0.95);
        break;
      case 'SwitchActivated':
        this.particles.emitSparkleBurst(px, py, pz, 12);
        break;
      case 'Win':
        this.particles.emitWinConfetti(state.goal[0] + 0.5, state.goal[1] + 0.4, Math.max(0.5, pz));
        break;
    }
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

    if (state.activeStep && state.activeStep.groupIndex === gi) {
      const prog = 1 - state.activeStep.ticksRemaining / state.activeStep.totalTicks;
      const eased = 1 - (1 - prog) * (1 - prog);
      depth += state.activeStep.deltaDepth * eased;
    }

    if (this.overshootGroupIndex === gi && this.overshootTimerSec > 0 && depth > 0) {
      const t = this.overshootTimerSec / 0.05;
      depth += 0.06 * t * t * t;
    }

    return depth;
  }

  private updateCamera(state: GameState, meta: RenderFrameMeta, dtSec: number): void {
    const targetYawDeg = PEEK_YAW_ANGLES[meta.peekIndex];
    const k = Math.min(1, (dtSec / (PEEK_EASE_MS / 1000)) * 3.5);
    this.currentYawDeg += (targetYawDeg - this.currentYawDeg) * k;

    const w = state.width;
    const h = state.height;
    const cx = w / 2;
    const cy = h / 2 + 0.15;
    const cz = 1.25;

    const insets: SafeCorridorInsets = meta.insets;
    const safeW = Math.max(120, this.viewportW - insets.left - insets.right);
    const safeH = Math.max(120, this.viewportH - insets.top - insets.bottom);

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfFov = Math.tan(fovRad / 2);

    // Frame both the sculpture AND the charming floating island edges cleanly
    const fitH = Math.min(h + 3.4, 12.2);
    const fitW = Math.min(w + 4.4, 14.5);
    const fracH = safeH / this.viewportH;
    const fracW = safeW / this.viewportW;

    const distH = fitH / (2 * tanHalfFov * fracH);
    const distW = fitW / (2 * tanHalfFov * this.camera.aspect * fracW);
    const dist = Math.max(distH, distW, 13.5);

    const offsetXFrac = (insets.right - insets.left) / (2 * this.viewportW);
    const offsetYFrac = (insets.bottom - insets.top) / (2 * this.viewportH);
    const visibleH = 2 * dist * tanHalfFov;
    const visibleW = visibleH * this.camera.aspect;

    let targetX = cx + offsetXFrac * visibleW;
    let targetY = cy - offsetYFrac * visibleH;

    if (w > 12) targetX = THREE.MathUtils.lerp(cx, state.px / SUB, 0.45) + offsetXFrac * visibleW;
    if (h > 10) targetY = THREE.MathUtils.lerp(cy, state.py / SUB, 0.45) - offsetYFrac * visibleH;

    const yawRad = THREE.MathUtils.degToRad(this.currentYawDeg);
    const elRad = THREE.MathUtils.degToRad(21);

    this.camera.position.set(
      targetX + Math.sin(yawRad) * Math.cos(elRad) * dist,
      targetY + Math.sin(elRad) * dist,
      cz + Math.cos(yawRad) * Math.cos(elRad) * dist,
    );
    this.camera.lookAt(targetX, targetY, cz);
  }

  render(state: GameState, meta: RenderFrameMeta): void {
    if (!this.renderer || this.contextLost) return;
    this.lastState = state;

    const dtSec =
      this.lastRenderTime > 0 ? Math.min(0.05, meta.elapsedSec - this.lastRenderTime) : 1 / 60;
    this.lastRenderTime = meta.elapsedSec;
    if (this.overshootTimerSec > 0) {
      this.overshootTimerSec = Math.max(0, this.overshootTimerSec - dtSec);
      if (this.overshootTimerSec === 0) this.overshootGroupIndex = null;
    }

    // 1. Update Floating Sky-Garden Island (waterfalls, clouds, bobbing mini-islets)
    this.islandHandles?.update(meta.elapsedSec);

    // 2. Update Seamless Polyomino Sculptures, Bold Ink Outlines & Checkered Sunlit Tops
    // Every block spans z_world in [-0.18, depth] so its front face sits at EXACT z_world = depth (0, 1, 2, 3),
    // matching collision solid cells gz in [1..depth] (z_sim in [1, depth + 1) -> z_world in [0, depth)).
    for (let i = 0; i < this.groupVisuals.length; i++) {
      const gv = this.groupVisuals[i]!;
      const depth = this.getEffectiveGroupDepth(state, gv.groupIndex);
      const backRecess = 0.18;

      gv.bodyMesh.position.z = -backRecess;
      gv.bodyMesh.scale.set(1, 1, depth + backRecess);
      // Ink ribbon was built at z = 1.006, so translate by (depth - 1.0) to sit flush on exact front face!
      gv.inkRibbon.position.z = depth - 1.0;
      gv.studsGroup.position.z = depth;

      const isGrabbed = state.grabbedGroupIndex === gv.groupIndex;
      gv.grabRim.visible = isGrabbed;
      if (isGrabbed && this.grabRimMat) {
        gv.grabRim.position.z = depth - 1.0;
        this.grabRimMat.opacity = 0.78 + Math.sin(meta.elapsedSec * 9) * 0.2;
      }

      for (const tl of gv.topLedges) {
        if (depth > 0.05) {
          tl.mesh.visible = true;
          tl.mesh.position.set(tl.cellX + 0.5, tl.cellY + 1.004, depth / 2);
          tl.mesh.scale.set(1, 1, Math.max(0.05, depth));
          tl.tex.repeat.set(1, Math.max(1, Math.round(depth)));
        } else {
          tl.mesh.visible = false;
        }
      }
    }

    // 3. Update Counterweight Levers
    for (const sw of state.switches) {
      const vis = this.switchVisuals.get(sw.id);
      if (!vis) continue;
      const gi = state.wallGroups[sw.cell[1] * state.width + sw.cell[0]] ?? -1;
      const d = gi >= 0 ? this.getEffectiveGroupDepth(state, gi) : 1;
      const pressed = state.activatedSwitches.has(sw.id);
      vis.pad.position.set(sw.cell[0] + 0.5, sw.cell[1] + 1.04, Math.max(0.5, d - 0.5));
      vis.handlePivot.rotation.z = pressed ? -0.68 : 0.45;
    }

    // 4. Update Chubby Frog/Sprout Mascot (z_world = z_sim - 1.0 aligns 1:1 with blocks & floor pavers)
    let px = state.px / SUB;
    let py = state.py / SUB;
    let pz = state.pz / SUB - 1;
    if (state.activeStep) {
      const p = 1 - state.activeStep.ticksRemaining / state.activeStep.totalTicks;
      const e = 1 - (1 - p) * (1 - p);
      px = (state.activeStep.startPx + (state.activeStep.endPx - state.activeStep.startPx) * e) / SUB;
      py = (state.activeStep.startPy + (state.activeStep.endPy - state.activeStep.startPy) * e) / SUB;
      pz = (state.activeStep.startPz + (state.activeStep.endPz - state.activeStep.startPz) * e) / SUB - 1;
    }
    this.mascot.update(state, px, py, pz, meta.elapsedSec, dtSec);

    // 5. Update Glowing Kiln-Lantern & Orbiting Golden Fireflies
    const [gx, gy] = state.goal;
    const goalBelowGi = gy > 0 ? (state.wallGroups[(gy - 1) * state.width + gx] ?? -1) : -1;
    const goalZ = goalBelowGi >= 0 ? Math.max(0.5, this.getEffectiveGroupDepth(state, goalBelowGi) - 0.5) : 0.5;
    this.lanternRoot.position.set(
      gx + 0.5,
      gy + 0.14,
      goalZ,
    );
    this.lanternPivot.rotation.z = Math.sin(meta.elapsedSec * 2.4) * 0.08;
    this.lanternPivot.rotation.y = meta.elapsedSec * 0.65;

    for (let i = 0; i < this.fireflies.length; i++) {
      const ff = this.fireflies[i]!;
      const ang = meta.elapsedSec * (1.8 + i * 0.35) + i * 1.57;
      ff.position.set(
        Math.cos(ang) * 0.46,
        0.38 + Math.sin(ang * 1.6) * 0.18,
        Math.sin(ang) * 0.46,
      );
    }

    // 6. Update Particles & Camera
    this.particles.update(dtSec);
    this.updateCamera(state, meta, dtSec);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.clearLevelVisuals();
    this.particles.dispose();
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }
}
