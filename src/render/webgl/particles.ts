// Single-draw-call InstancedMesh particle pool:
// Dust puffs, lever sparkles, win confetti, AND ambient biome particles (sakura petals, snow, fireflies).

import * as THREE from 'three';
import type { BiomePalette } from './themes.ts';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
  sway: number;
}

const MAX_PARTICLES = 108;

export class ParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private readonly items: Particle[] = [];
  private cursor = 0;
  private ambientTimer = 0;
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();

  constructor() {
    const geo = new THREE.SphereGeometry(0.13, 7, 6);
    const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.items.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        size: 0.001,
        gravity: 0,
        sway: 0,
      });
      this.tmpPos.set(0, -100, 0);
      this.tmpScale.setScalar(0.0001);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.mesh.setMatrixAt(i, this.tmpMat);
      this.mesh.setColorAt(i, this.tmpColor.set('#FFF8EB'));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    colorHex: string,
    gravity = 0,
    sway = 0,
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    const p = this.items[idx]!;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.gravity = gravity;
    p.sway = sway;
    this.mesh.setColorAt(idx, this.tmpColor.set(colorHex));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitDustBurst(x: number, y: number, z: number, count = 5, spread = 0.9): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = spread * (0.5 + Math.random() * 0.6);
      this.spawn(
        x + (Math.random() - 0.5) * 0.2,
        y + 0.06,
        z + (Math.random() - 0.5) * 0.2,
        Math.cos(ang) * spd,
        0.5 + Math.random() * 0.6,
        Math.sin(ang) * spd,
        0.38 + Math.random() * 0.18,
        0.65 + Math.random() * 0.45,
        '#FFF6E4',
        -1.2,
      );
    }
  }

  emitSparkleBurst(x: number, y: number, z: number, count = 10): void {
    const cols = ['#FFE57A', '#FFF8EB', '#7DE0F5'];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      this.spawn(
        x,
        y + 0.2,
        z,
        Math.cos(ang) * (1.2 + Math.random() * 0.8),
        1.6 + Math.random() * 1.2,
        Math.sin(ang) * (1.2 + Math.random() * 0.8),
        0.55 + Math.random() * 0.25,
        0.55 + Math.random() * 0.35,
        cols[i % cols.length]!,
        -3.2,
      );
    }
  }

  emitWinConfetti(x: number, y: number, z: number): void {
    const cols = ['#F4BC38', '#78D49E', '#5CA9EC', '#F37A58', '#FFF8EB', '#BC82E0'];
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.2;
      this.spawn(
        x,
        y + 0.5,
        z,
        Math.cos(ang) * spd,
        2.6 + Math.random() * 2.4,
        Math.sin(ang) * spd,
        1.2 + Math.random() * 0.7,
        0.6 + Math.random() * 0.5,
        cols[i % cols.length]!,
        -4.5,
      );
    }
  }

  tickAmbient(dtSec: number, levelWidth: number, levelHeight: number, theme: BiomePalette): void {
    if (theme.ambientParticle === 'none') return;
    const interval =
      theme.ambientParticle === 'snow' || theme.ambientParticle === 'petals' ? 0.14 : 0.35;
    this.ambientTimer += dtSec;
    if (this.ambientTimer < interval) return;
    this.ambientTimer = 0;

    const x = -2.2 + Math.random() * (levelWidth + 4.4);
    const z = -1.5 + Math.random() * 6.5;

    if (theme.ambientParticle === 'petals') {
      this.spawn(
        x,
        levelHeight + 3.2,
        z,
        -0.55 - Math.random() * 0.45,
        -0.75 - Math.random() * 0.35,
        0.15,
        4.6,
        0.48 + Math.random() * 0.25,
        Math.random() < 0.5 ? '#FAD0E0' : '#F4A9C4',
        0,
        1.1,
      );
    } else if (theme.ambientParticle === 'snow') {
      this.spawn(
        x,
        levelHeight + 3.5,
        z,
        -0.25 + Math.random() * 0.5,
        -0.85 - Math.random() * 0.45,
        0.05,
        4.8,
        0.42 + Math.random() * 0.24,
        '#FFFFFF',
        0,
        0.7,
      );
    } else if (theme.ambientParticle === 'fireflies') {
      this.spawn(
        x,
        0.4 + Math.random() * (levelHeight + 1.2),
        z,
        (Math.random() - 0.5) * 0.4,
        0.25 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.4,
        3.2,
        0.34,
        '#FFE47A',
        0,
        0.8,
      );
    } else {
      // Gentle sunlit pollen motes
      this.spawn(
        x,
        0.6 + Math.random() * (levelHeight + 1.5),
        z,
        0.18,
        0.15,
        0.05,
        3.6,
        0.26,
        theme.ambientParticleColor,
        0,
        0.5,
      );
    }
  }

  update(dtSec: number, elapsedSec: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.items[i]!;
      if (!p.active) continue;
      p.age += dtSec;
      if (p.age >= p.life) {
        p.active = false;
        this.tmpPos.set(0, -100, 0);
        this.tmpScale.setScalar(0.0001);
        this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.mesh.setMatrixAt(i, this.tmpMat);
        anyDirty = true;
        continue;
      }

      p.vy += p.gravity * dtSec;
      p.x += (p.vx + Math.sin(elapsedSec * 2.4 + i) * p.sway * 0.45) * dtSec;
      p.y += p.vy * dtSec;
      p.z += p.vz * dtSec;

      const t = p.age / p.life;
      const s = p.size * (t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82);
      this.tmpPos.set(p.x, p.y, p.z);
      this.tmpScale.setScalar(Math.max(0.001, s));
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.mesh.setMatrixAt(i, this.tmpMat);
      anyDirty = true;
    }

    if (anyDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
