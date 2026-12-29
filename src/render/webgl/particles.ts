// Single-draw-call InstancedMesh particle pool for dust puffs, lever sparkles, and win confetti.

import * as THREE from 'three';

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
}

const MAX_PARTICLES = 72;

export class ParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private readonly items: Particle[] = [];
  private cursor = 0;
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();

  constructor() {
    const geo = new THREE.SphereGeometry(0.14, 7, 6);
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

  update(dtSec: number): void {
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
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.z += p.vz * dtSec;

      const t = p.age / p.life;
      const s = p.size * (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8);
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
