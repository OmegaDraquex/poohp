// Cohesive Handcrafted Storybook Three.js Renderer (Poohp v2.0)
// - 5 Biome Themes (Default Meadow, Beach Cove, Cherry Blossoms, Winter Peak, Halloween Hollow)
// - Real soft directional cast shadows (1024x1024 PCFSoftShadowMap) + patio-base contact AO + warm rim light
// - Handcrafted glazed stoneware polyominoes (ZERO metal rivets!) with refined ink borders & sunlit checkered tops
// - Grounded Goal Pedestal with real warm PointLight & soft exponential radial bloom
// - Smooth continuous invisible board-drag orbit camera (yaw -34°..+34°, el 14°..34°)

import * as THREE from 'three';
import { SUB } from '../../core/constants.ts';
import type { BiomeId, GameState, LevelData, SimEvent } from '../../core/types.ts';
import type { IRenderer, RenderFrameMeta, SafeCorridorInsets } from '../renderer.ts';
import {
  createCheckeredTopTexture,
  createFrontGlazeTexture,
  createSideAoTexture,
  createWallContactAoTexture,
} from './ceramicAtlas.ts';
import { FrogSproutMascot } from './frogMascot.ts';
import { buildGroundedGoalPedestal, type GoalPedestalHandles } from './goalPedestal.ts';
import { ParticlePool } from './particles.ts';
import { buildPolyominoMeshes } from './polyominoGeometry.ts';
import { buildSkyIslandDiorama, type AnimatedIslandHandles } from './skyIsland.ts';
import { BIOME_THEMES, type BiomePalette } from './themes.ts';

interface GroupVisual {
  readonly groupIndex: number;
  readonly bodyMesh: THREE.Mesh;
  readonly inkRibbon: THREE.Mesh;
  readonly grabRim: THREE.Mesh;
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

export class ThreeDioramaRenderer implements IRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(24, 16 / 9, 0.2, 180);

  private hemiLight = new THREE.HemisphereLight('#FFFBF0', '#7B93AC', 1.05);
  private sunLight = new THREE.DirectionalLight('#FFF2D6', 1.25);
  private rimLight = new THREE.DirectionalLight('#FFE5B4', 0.42);

  private levelRoot = new THREE.Group();
  private islandHandles: AnimatedIslandHandles | null = null;
  private goalPedestal: GoalPedestalHandles | null = null;
  private groupVisuals: GroupVisual[] = [];
  private switchVisuals = new Map<string, SwitchVisual>();

  private frontMats: THREE.MeshStandardMaterial[] = [];
  private sideMats: THREE.MeshStandardMaterial[] = [];
  private inkMat: THREE.MeshBasicMaterial | null = null;
  private grabRimMat: THREE.MeshBasicMaterial | null = null;
  private backFrameMat: THREE.MeshStandardMaterial | null = null;
  private wallAoTex: THREE.CanvasTexture | null = null;
  private topTexTemplates: Record<'sage' | 'butter' | 'sand', THREE.CanvasTexture | null> = {
    sage: null,
    butter: null,
    sand: null,
  };

  private mascot = new FrogSproutMascot();
  private particles = new ParticlePool();

  private overshootGroupIndex: number | null = null;
  private overshootTimerSec = 0;

  private currentYawDeg = 12;
  private currentElDeg = 21;
  private lastRenderTime = 0;
  private viewportW = 800;
  private viewportH = 450;
  private currentLevel: LevelData | null = null;
  private currentTheme: BiomePalette = BIOME_THEMES.default;
  private themeOverride: BiomeId | null = null;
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
    this.scene.background = new THREE.Color('#CBE5F4');
    this.scene.fog = new THREE.Fog('#C5E1F2', 26, 70);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Soft grounded directional cast shadows (tight 1024x1024 frustum — mobile-friendly < 1.2 ms)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // 1. Hemisphere + Key Directional (with soft shadows) + Warm Back-Rim Light
    this.scene.add(this.hemiLight);

    this.sunLight.position.set(9, 16, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 42;
    this.sunLight.shadow.camera.left = -8.5;
    this.sunLight.shadow.camera.right = 8.5;
    this.sunLight.shadow.camera.top = 8.5;
    this.sunLight.shadow.camera.bottom = -8.5;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight.position.set(-10, 8, -10);
    this.scene.add(this.rimLight);

    this.initMaterials();
    this.scene.add(this.levelRoot);
    this.scene.add(this.mascot.root);
    this.scene.add(this.particles.mesh);
  }

  setThemeOverride(theme: BiomeId | null): void {
    this.themeOverride = theme;
    if (this.currentLevel && this.lastState) {
      this.loadLevel(this.currentLevel, this.lastState);
    }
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

    // Tactile matte-glazed ceramic clay (soft specular bevel sheen, ZERO metal rivets!)
    for (let slot = 0; slot < 7; slot++) {
      this.frontMats.push(
        new THREE.MeshStandardMaterial({
          map: createFrontGlazeTexture(slot),
          roughness: 0.74,
          metalness: 0.02,
        }),
      );
      this.sideMats.push(
        new THREE.MeshStandardMaterial({
          map: createSideAoTexture(slot),
          roughness: 0.8,
          metalness: 0.02,
        }),
      );
    }

    this.inkMat?.dispose();
    this.inkMat = new THREE.MeshBasicMaterial({
      color: '#2B2533',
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

    this.backFrameMat?.dispose();
    this.backFrameMat = new THREE.MeshStandardMaterial({
      color: '#D9CEBD',
      roughness: 0.88,
      metalness: 0.02,
    });

    this.wallAoTex?.dispose();
    this.wallAoTex = createWallContactAoTexture();

    this.topTexTemplates.sage?.dispose();
    this.topTexTemplates.butter?.dispose();
    this.topTexTemplates.sand?.dispose();
    this.topTexTemplates.sage = createCheckeredTopTexture('sage');
    this.topTexTemplates.butter = createCheckeredTopTexture('butter');
    this.topTexTemplates.sand = createCheckeredTopTexture('sand');
  }

  private clearLevelVisuals(): void {
    for (const gv of this.groupVisuals) {
      for (const d of gv.disposables) d.dispose();
    }
    this.groupVisuals = [];
    this.islandHandles?.dispose();
    this.islandHandles = null;
    this.goalPedestal?.dispose();
    this.goalPedestal = null;
    this.switchVisuals.clear();
    this.levelRoot.clear();
  }

  loadLevel(level: LevelData, state: GameState): void {
    this.currentLevel = level;
    this.lastState = state;
    this.clearLevelVisuals();

    const biomeId: BiomeId = this.themeOverride ?? level.theme ?? 'default';
    const theme = BIOME_THEMES[biomeId];
    this.currentTheme = theme;

    // Apply biome atmosphere, fog & sunlit/twilight lighting
    this.scene.background = new THREE.Color(theme.skyHorizon);
    this.scene.fog = new THREE.Fog(theme.fogColor, 26, 68);
    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.sunLight.color.set(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.sunLight.target.position.set(level.width / 2, level.height / 2, 1);
    this.sunLight.position.set(level.width / 2 + 7, level.height + 13, 11);
    this.rimLight.color.set(theme.rimColor);

    // 1. Handcrafted Tapered Asymmetric Floating Island for active Biome
    this.islandHandles = buildSkyIslandDiorama(level.width, level.height, theme);
    this.levelRoot.add(this.islandHandles.group);

    // 2. Soft Contact AO Strip along the patio base where the puzzle meets the floor (z = 0..0.9)
    if (this.wallAoTex) {
      const aoPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(level.width, 0.85),
        new THREE.MeshBasicMaterial({ map: this.wallAoTex, transparent: true, depthWrite: false }),
      );
      aoPlane.rotation.x = -Math.PI / 2;
      aoPlane.position.set(level.width / 2, 0.008, 0.42);
      this.levelRoot.add(aoPlane);
    }

    // 3. Tight-fitting sculptural limestone back-plate ONLY behind occupied puzzle cells (z = -0.36..-0.18)
    const allOccupiedCells: Array<readonly [number, number]> = [];
    for (const g of state.groups) {
      for (const c of g.cells) allOccupiedCells.push(c);
    }
    if (allOccupiedCells.length > 0 && this.backFrameMat) {
      const silhouette = buildPolyominoMeshes(allOccupiedCells);
      const backMesh = new THREE.Mesh(silhouette.extrudeGeo, this.backFrameMat);
      backMesh.scale.set(1, 1, 0.18);
      backMesh.position.set(0, 0, -0.36);
      backMesh.castShadow = true;
      backMesh.receiveShadow = true;
      this.levelRoot.add(backMesh);

      const backInk = new THREE.Mesh(silhouette.inkRibbonGeo, this.inkMat!);
      backInk.position.set(0, 0, -1.185);
      this.levelRoot.add(backInk);
    }

    // 4. Seamless Glazed Ceramic Polyominoes (NO metal corner studs!)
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

      const bodyMesh = new THREE.Mesh(built.extrudeGeo, [
        this.frontMats[slot]!,
        this.sideMats[slot]!,
      ]);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      this.levelRoot.add(bodyMesh);

      const inkRibbon = new THREE.Mesh(built.inkRibbonGeo, this.inkMat!);
      inkRibbon.renderOrder = 4;
      this.levelRoot.add(inkRibbon);

      const grabRim = new THREE.Mesh(built.grabRimGeo, this.grabRimMat!);
      grabRim.renderOrder = 20;
      grabRim.visible = false;
      this.levelRoot.add(grabRim);

      const topVariant: 'sage' | 'butter' | 'sand' =
        g.fixed ? 'sand' : slot === 2 || slot === 5 ? 'butter' : slot === 3 ? 'sand' : 'sage';
      const baseTex = this.topTexTemplates[topVariant]!;
      const topLedges: GroupVisual['topLedges'] = [];

      for (const [cx, cy] of built.topCells) {
        const tex = baseTex.clone();
        tex.needsUpdate = true;
        const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.02 });
        const mesh = new THREE.Mesh(topGeo, mat);
        mesh.receiveShadow = true;
        this.levelRoot.add(mesh);
        topLedges.push({ mesh, cellX: cx, cellY: cy, tex });
        disposables.push(tex, mat);
      }

      this.groupVisuals.push({
        groupIndex: gi,
        bodyMesh,
        inkRibbon,
        grabRim,
        topLedges,
        disposables,
      });
    }

    // 5. Grounded Goal Pedestal seated solidly on the goal block surface!
    this.goalPedestal = buildGroundedGoalPedestal(biomeId, theme.goalLightColor);
    this.levelRoot.add(this.goalPedestal.root);

    // 6. Counterweight Levers
    const padMat = new THREE.MeshStandardMaterial({ color: '#F4BC38', roughness: 0.6 });
    const ringMat = new THREE.MeshStandardMaterial({ color: '#39404F', roughness: 0.75 });
    const knobMat = new THREE.MeshStandardMaterial({ color: '#2C7EC9', roughness: 0.55 });
    for (const sw of level.switches) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.1, 12), padMat);
      pad.castShadow = true;
      pad.receiveShadow = true;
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
    this.overshootTimerSec = 0.05;
  }

  notifySimEvent(ev: SimEvent, state: GameState): void {
    const px = state.px / SUB;
    const py = state.py / SUB;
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
    const k = Math.min(1, dtSec * 14);
    this.currentYawDeg += (meta.cameraYawDeg - this.currentYawDeg) * k;
    this.currentElDeg += (meta.cameraElDeg - this.currentElDeg) * k;

    const w = state.width;
    const h = state.height;
    const cx = w / 2;
    const cy = h / 2 - 0.1;
    const cz = 1.25;

    const insets: SafeCorridorInsets = meta.insets;
    const safeW = Math.max(120, this.viewportW - insets.left - insets.right);
    const safeH = Math.max(120, this.viewportH - insets.top - insets.bottom);

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfFov = Math.tan(fovRad / 2);

    // Generous breathing room so left/right island trees & waterfalls never clip on narrow portrait screens
    const fitH = Math.min(h + 4.2, 13.0);
    const fitW = Math.min(w + 5.8, 15.6);
    const fracH = safeH / this.viewportH;
    const fracW = safeW / this.viewportW;

    const distH = fitH / (2 * tanHalfFov * fracH);
    const distW = fitW / (2 * tanHalfFov * this.camera.aspect * fracW);
    const dist = Math.max(distH, distW, 14.2);

    const offsetXFrac = (insets.right - insets.left) / (2 * this.viewportW);
    const offsetYFrac = (insets.bottom - insets.top) / (2 * this.viewportH);
    const visibleH = 2 * dist * tanHalfFov;
    const visibleW = visibleH * this.camera.aspect;

    let targetX = cx + offsetXFrac * visibleW;
    let targetY = cy - offsetYFrac * visibleH;

    if (w > 12) targetX = THREE.MathUtils.lerp(cx, state.px / SUB, 0.45) + offsetXFrac * visibleW;
    if (h > 10) targetY = THREE.MathUtils.lerp(cy, state.py / SUB, 0.45) - offsetYFrac * visibleH;

    const yawRad = THREE.MathUtils.degToRad(this.currentYawDeg);
    const elRad = THREE.MathUtils.degToRad(this.currentElDeg);

    this.camera.position.set(
      targetX + Math.sin(yawRad) * Math.cos(elRad) * dist,
      targetY + Math.sin(elRad) * dist,
      cz + Math.cos(yawRad) * Math.cos(elRad) * dist,
    );
    this.camera.lookAt(targetX, targetY, cz);

    // Keep the main island 100% crisp at any portrait/landscape camera distance;
    // apply gentle atmospheric haze ONLY to distant floating mini sky-islets & background clouds!
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = dist + 6;
      this.scene.fog.far = dist + 36;
    }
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

    // 1. Update Floating Sky-Island (waterfalls, clouds, mist, mini-islets)
    this.islandHandles?.update(meta.elapsedSec);

    // 2. Update Seamless Glazed Ceramic Polyominoes & Checkered Tops (exact z_world = depth)
    for (let i = 0; i < this.groupVisuals.length; i++) {
      const gv = this.groupVisuals[i]!;
      const depth = this.getEffectiveGroupDepth(state, gv.groupIndex);
      const backRecess = 0.18;

      gv.bodyMesh.position.z = -backRecess;
      gv.bodyMesh.scale.set(1, 1, depth + backRecess);
      gv.inkRibbon.position.z = depth - 1.0;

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

    // 4. Update Grounded Goal Pedestal — seated FLUSH at y = goalY directly on top of the goal block!
    if (this.goalPedestal) {
      const [gx, gy] = state.goal;
      const goalBelowGi = gy > 0 ? (state.wallGroups[(gy - 1) * state.width + gx] ?? -1) : -1;
      const goalDepth = goalBelowGi >= 0 ? this.getEffectiveGroupDepth(state, goalBelowGi) : 0;
      // When goal block is at depth 0, pedestal perches flush on its top crest (z=0.0);
      // as the block is pulled out (depth 1..3), pedestal rides cleanly centered on its pulled platform!
      const goalZ = goalDepth > 0.25 ? Math.max(0.35, goalDepth - 0.5) : -0.05;
      this.goalPedestal.root.position.set(gx + 0.5, gy, goalZ);
      this.goalPedestal.update(meta.elapsedSec);
    }

    // 5. Update Chubby Frog/Sprout Mascot (exact z_world = z_sim - 1.0)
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

    // 6. Ambient Biome Particles (sakura petals / snow / fireflies / sunlit motes) + Burst Particles
    this.particles.tickAmbient(dtSec, state.width, state.height, this.currentTheme);
    this.particles.update(dtSec, meta.elapsedSec);

    // 7. Camera & Render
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
