// Adorable Chubby Glazed Frog / Sprout Sprite Mascot (100% Clean-Room, Strictly Zero Red).
// Plump celadon-mint & cream body, glossy sparkle button eyes + blink, bobbing two-leaf sprout,
// warm peach blush cheeks, cerulean adventurer scarf + tiny pack, webbed hop-waddle boots,
// expressive grab/pull pose, and bouncy squash-and-stretch animations.

import * as THREE from 'three';
import { MASCOT_BODY_COLOR, MASCOT_INK_COLOR, MASCOT_SCARF_COLOR } from '../../core/constants.ts';
import type { GameState } from '../../core/types.ts';
import { createRadialGlowTexture } from './ceramicAtlas.ts';

export class FrogSproutMascot {
  readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly sproutGroup = new THREE.Group();
  private readonly scarfTail = new THREE.Group();
  private readonly leftFoot: THREE.Mesh;
  private readonly rightFoot: THREE.Mesh;
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly leftPupil: THREE.Mesh;
  private readonly rightPupil: THREE.Mesh;
  private readonly contactShadow: THREE.Mesh;

  // Render-only squash-and-stretch spring state
  private squashY = 1;
  private squashVel = 0;
  private blinkTimer = 2.8;
  private blinkElapsed = 0;
  private currentRotY = Math.PI;

  constructor() {
    const celadonMat = new THREE.MeshLambertMaterial({ color: '#78D49E' });
    const bellyMat = new THREE.MeshLambertMaterial({ color: MASCOT_BODY_COLOR });
    const leafMat = new THREE.MeshLambertMaterial({ color: '#59B85E' });
    const scarfMat = new THREE.MeshLambertMaterial({ color: MASCOT_SCARF_COLOR });
    const scarfAccentMat = new THREE.MeshLambertMaterial({ color: '#6BB8F2' });
    const packMat = new THREE.MeshLambertMaterial({ color: '#E8A54B' });
    const bootMat = new THREE.MeshLambertMaterial({ color: '#394658' });
    const blushMat = new THREE.MeshBasicMaterial({ color: '#F6B592' }); // Soft warm peach, zero red
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1E242E' });
    const sparkleMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const inkMat = new THREE.MeshBasicMaterial({ color: MASCOT_INK_COLOR, side: THREE.BackSide });

    this.root.add(this.bodyPivot);

    // 1. Plump Chubby Glazed Frog Body (local -Z is forward facing direction)
    const bodyGeo = new THREE.SphereGeometry(0.32, 16, 14);
    const body = new THREE.Mesh(bodyGeo, celadonMat);
    body.position.set(0, 0.36, 0);
    body.scale.set(1.06, 0.98, 0.96);
    this.bodyPivot.add(body);

    const bodyOutline = new THREE.Mesh(bodyGeo, inkMat);
    bodyOutline.position.copy(body.position);
    bodyOutline.scale.set(1.16, 1.08, 1.06);
    this.bodyPivot.add(bodyOutline);

    // Soft Warm Cream Belly Patch (front -Z side)
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bellyMat);
    belly.position.set(0, 0.31, -0.14);
    belly.scale.set(0.98, 0.9, 0.72);
    this.bodyPivot.add(belly);

    // 2. Perched Cute Frog Eye Domes + Glossy Button Eyes + Sparkle Catchlights
    const domeGeo = new THREE.SphereGeometry(0.125, 12, 10);
    const pupilGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const sparkleGeo = new THREE.SphereGeometry(0.024, 6, 6);

    const makeEye = (side: -1 | 1): THREE.Mesh => {
      const dome = new THREE.Mesh(domeGeo, celadonMat);
      dome.position.set(side * 0.16, 0.66, -0.06);
      this.bodyPivot.add(dome);

      const domeOut = new THREE.Mesh(domeGeo, inkMat);
      domeOut.position.copy(dome.position);
      domeOut.scale.setScalar(1.18);
      this.bodyPivot.add(domeOut);

      const white = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), bellyMat);
      white.position.set(side * 0.16, 0.66, -0.115);
      this.bodyPivot.add(white);

      const pupil = new THREE.Mesh(pupilGeo, eyeMat);
      pupil.position.set(side * 0.16, 0.665, -0.165);
      this.bodyPivot.add(pupil);

      const spark = new THREE.Mesh(sparkleGeo, sparkleMat);
      spark.position.set(side * 0.135, 0.695, -0.22);
      this.bodyPivot.add(spark);

      return pupil;
    };
    this.leftPupil = makeEye(-1);
    this.rightPupil = makeEye(1);

    // Soft Warm Peach Blush Cheeks + Sweet Smile
    const blushGeo = new THREE.SphereGeometry(0.065, 8, 8);
    for (const side of [-1, 1] as const) {
      const cheek = new THREE.Mesh(blushGeo, blushMat);
      cheek.position.set(side * 0.21, 0.49, -0.23);
      cheek.scale.set(1.2, 0.7, 0.5);
      this.bodyPivot.add(cheek);
    }

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.016, 6, 12, Math.PI),
      eyeMat,
    );
    smile.position.set(0, 0.51, -0.285);
    smile.rotation.z = Math.PI;
    this.bodyPivot.add(smile);

    // 3. Cute Bobbing Two-Leaf Sprout on Head!
    this.sproutGroup.position.set(0, 0.67, 0.02);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.16, 6), leafMat);
    stem.position.y = 0.07;
    const leafGeo = new THREE.SphereGeometry(0.095, 8, 6);
    const leafL = new THREE.Mesh(leafGeo, leafMat);
    leafL.position.set(-0.08, 0.16, 0);
    leafL.scale.set(1.3, 0.45, 0.75);
    leafL.rotation.z = 0.45;
    const leafR = new THREE.Mesh(leafGeo, leafMat);
    leafR.position.set(0.08, 0.17, 0.02);
    leafR.scale.set(1.2, 0.45, 0.7);
    leafR.rotation.z = -0.5;
    this.sproutGroup.add(stem, leafL, leafR);
    this.bodyPivot.add(this.sproutGroup);

    // 4. Cerulean Adventurer Scarf + Trailing Tail + Tiny Woven Explorer Pack
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.062, 8, 18), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.43, 0);
    this.bodyPivot.add(collar);

    this.scarfTail.position.set(0.11, 0.42, 0.24);
    const tailSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.22), scarfMat);
    tailSeg1.position.set(0, -0.02, 0.1);
    const tailSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.16), scarfAccentMat);
    tailSeg2.position.set(0.02, -0.06, 0.26);
    this.scarfTail.add(tailSeg1, tailSeg2);
    this.bodyPivot.add(this.scarfTail);

    const packGeo = new THREE.BoxGeometry(0.26, 0.24, 0.16);
    const pack = new THREE.Mesh(packGeo, packMat);
    pack.position.set(0, 0.36, 0.28);
    const packOutline = new THREE.Mesh(packGeo, inkMat);
    packOutline.position.copy(pack.position);
    packOutline.scale.set(1.14, 1.14, 1.18);
    const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.18), scarfMat);
    packFlap.position.set(0, 0.45, 0.28);
    this.bodyPivot.add(pack, packOutline, packFlap);

    // 5. Cute Articulated Arms & Webbed Boots
    const armGeo = new THREE.SphereGeometry(0.095, 10, 8);
    this.leftArm = new THREE.Mesh(armGeo, celadonMat);
    this.leftArm.scale.set(0.95, 0.85, 1.25);
    this.leftArm.position.set(-0.32, 0.34, -0.06);

    this.rightArm = new THREE.Mesh(armGeo, celadonMat);
    this.rightArm.scale.set(0.95, 0.85, 1.25);
    this.rightArm.position.set(0.32, 0.34, -0.06);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    const footGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.leftFoot = new THREE.Mesh(footGeo, bootMat);
    this.leftFoot.scale.set(0.95, 0.58, 1.35);
    this.leftFoot.position.set(-0.14, 0.065, -0.04);

    this.rightFoot = new THREE.Mesh(footGeo, bootMat);
    this.rightFoot.scale.set(0.95, 0.58, 1.35);
    this.rightFoot.position.set(0.14, 0.065, -0.04);
    this.bodyPivot.add(this.leftFoot, this.rightFoot);

    // 6. Soft Radial Contact Shadow Disc
    const shadowTex = createRadialGlowTexture('rgba(28, 30, 44, 0.42)', 'rgba(28, 30, 44, 0)');
    const shadowGeo = new THREE.PlaneGeometry(0.82, 0.82);
    shadowGeo.rotateX(-Math.PI / 2);
    this.contactShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    this.contactShadow.position.y = 0.015;
    this.root.add(this.contactShadow);
  }

  triggerJumpStretch(): void {
    this.squashY = 1.22;
    this.squashVel = 0.5;
  }

  triggerLandSquash(): void {
    this.squashY = 0.76;
    this.squashVel = -0.6;
  }

  update(state: GameState, px: number, py: number, pz: number, elapsedSec: number, dtSec: number): void {
    this.root.position.set(px, py, pz);

    // Smooth yaw turn toward facing direction (local -Z is forward, so atan2(-fx, -fz))
    const targetYaw = Math.atan2(-state.facingX, -state.facingZ);
    let diff = targetYaw - this.currentRotY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentRotY += diff * Math.min(1, dtSec * 16);
    this.bodyPivot.rotation.y = this.currentRotY;

    // Spring-damper squash-and-stretch recovery toward 1.0
    const force = (1.0 - this.squashY) * 140 - this.squashVel * 14;
    this.squashVel += force * dtSec;
    this.squashY = THREE.MathUtils.clamp(this.squashY + this.squashVel * dtSec, 0.68, 1.32);

    // Idle gentle cozy breathing + Walk hop-waddle + Pull effort + Win celebration
    let extraBreath = 0;
    let rollZ = 0;
    let pitchX = 0;
    let hopY = 0;

    if (state.fsm === 'Win') {
      hopY = Math.abs(Math.sin(elapsedSec * 7.5)) * 0.28;
      this.bodyPivot.rotation.y = elapsedSec * 5.2;
      extraBreath = Math.sin(elapsedSec * 15) * 0.06;
    } else if (state.fsm === 'Walk') {
      const cycle = elapsedSec * 15;
      hopY = Math.abs(Math.sin(cycle)) * 0.07;
      rollZ = Math.sin(cycle) * 0.14;
      this.leftFoot.position.y = 0.065 + Math.max(0, Math.sin(cycle)) * 0.08;
      this.rightFoot.position.y = 0.065 + Math.max(0, -Math.sin(cycle)) * 0.08;
      this.leftFoot.position.z = -0.04 + Math.cos(cycle) * 0.06;
      this.rightFoot.position.z = -0.04 - Math.cos(cycle) * 0.06;
    } else {
      extraBreath = Math.sin(elapsedSec * 3.8) * 0.028;
      this.leftFoot.position.set(-0.14, 0.065, -0.04);
      this.rightFoot.position.set(0.14, 0.065, -0.04);
    }

    // Expressive Grab / Pull / Push arm bracing & effort lean
    const isGrabbing =
      state.fsm === 'GrabIdle' ||
      state.fsm === 'PullStep' ||
      state.fsm === 'PushStep' ||
      state.fsm === 'SideStep';

    if (isGrabbing) {
      this.leftArm.position.set(-0.24, 0.4, -0.28);
      this.rightArm.position.set(0.24, 0.4, -0.28);
      if (state.fsm === 'PullStep') {
        pitchX = 0.22; // Lean back pulling!
        rollZ = Math.sin(elapsedSec * 28) * 0.06;
      } else if (state.fsm === 'PushStep') {
        pitchX = -0.22; // Lean forward pushing!
      }
    } else {
      this.leftArm.position.set(-0.32, 0.34, -0.06);
      this.rightArm.position.set(0.32, 0.34, -0.06);
    }

    const sy = this.squashY + extraBreath;
    const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
    this.bodyPivot.scale.set(sxz, sy, sxz);
    this.bodyPivot.position.y = hopY;
    this.bodyPivot.rotation.z = rollZ;
    this.bodyPivot.rotation.x = pitchX;

    // Sprout & Scarf playful secondary motion
    this.sproutGroup.rotation.z = Math.sin(elapsedSec * 4.2) * 0.14 - rollZ * 1.4;
    this.sproutGroup.rotation.x = Math.cos(elapsedSec * 3.1) * 0.08;
    this.scarfTail.rotation.y =
      state.fsm === 'Walk' ? Math.sin(elapsedSec * 15) * 0.32 : Math.sin(elapsedSec * 3.2) * 0.1;
    this.scarfTail.rotation.x = -0.18 + Math.sin(elapsedSec * 4.5) * 0.08;

    // Periodic cute eye blink
    this.blinkTimer -= dtSec;
    if (this.blinkTimer <= 0) {
      this.blinkElapsed += dtSec;
      const blinkScale = this.blinkElapsed < 0.07 ? 0.15 : 1;
      this.leftPupil.scale.y = blinkScale;
      this.rightPupil.scale.y = blinkScale;
      if (this.blinkElapsed >= 0.14) {
        this.blinkElapsed = 0;
        this.blinkTimer = 2.6 + Math.random() * 2.5;
        this.leftPupil.scale.y = 1;
        this.rightPupil.scale.y = 1;
      }
    }

    this.contactShadow.visible = state.grounded;
  }
}
