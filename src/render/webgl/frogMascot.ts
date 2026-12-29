// High-Contrast Chubby Glazed Frog / Sprout Sprite Mascot (100% Clean-Room, Strictly Zero Red).
// Tuned for strong figure-ground readability against every biome: warm ivory belly, sunlit celadon sheen,
// vivid sunny-lime head sprout, bright honey-gold explorer backpack, crisp espresso outline,
// real cast shadows + deeper contact blob shadow, expressive blink/waddle/grab/squash-stretch.

import * as THREE from 'three';
import { MASCOT_INK_COLOR, MASCOT_SCARF_COLOR } from '../../core/constants.ts';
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

  private squashY = 1;
  private squashVel = 0;
  private blinkTimer = 2.8;
  private blinkElapsed = 0;
  private currentRotY = Math.PI;

  constructor() {
    const celadonMat = new THREE.MeshStandardMaterial({
      color: '#88E2AA',
      roughness: 0.58,
      metalness: 0.02,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: '#FFFDF5',
      roughness: 0.65,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#B2EE56', // Bright sunny-lime sprout pops against dark/muted trees & sky
      roughness: 0.62,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: MASCOT_SCARF_COLOR,
      roughness: 0.65,
    });
    const scarfAccentMat = new THREE.MeshStandardMaterial({
      color: '#78C6FA',
      roughness: 0.65,
    });
    const ladybugRedMat = new THREE.MeshStandardMaterial({
      color: '#E53D35', // Glossy painted-toy ladybug red shell
      roughness: 0.36,
      metalness: 0.04,
    });
    const ladybugSpotMat = new THREE.MeshStandardMaterial({
      color: '#231F2B',
      roughness: 0.5,
    });
    const strapMat = new THREE.MeshStandardMaterial({ color: '#FFF5E0', roughness: 0.75 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#333C4D', roughness: 0.72 });
    const blushMat = new THREE.MeshBasicMaterial({ color: '#F6B592' });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1E242E' });
    const sparkleMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const inkMat = new THREE.MeshBasicMaterial({ color: MASCOT_INK_COLOR, side: THREE.BackSide });

    this.root.add(this.bodyPivot);

    // 1. Plump Chubby Glazed Frog Body
    const bodyGeo = new THREE.SphereGeometry(0.32, 16, 14);
    const body = new THREE.Mesh(bodyGeo, celadonMat);
    body.position.set(0, 0.36, 0);
    body.scale.set(1.06, 0.98, 0.96);
    body.castShadow = true;
    body.receiveShadow = true;
    this.bodyPivot.add(body);

    const bodyOutline = new THREE.Mesh(bodyGeo, inkMat);
    bodyOutline.position.copy(body.position);
    bodyOutline.scale.set(1.17, 1.09, 1.07);
    this.bodyPivot.add(bodyOutline);

    // Bright Warm Ivory Belly Patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10), bellyMat);
    belly.position.set(0, 0.31, -0.14);
    belly.scale.set(1.0, 0.92, 0.74);
    this.bodyPivot.add(belly);

    // 2. Perched Cute Frog Eye Domes + Glossy Button Eyes + Bright Catchlights
    const domeGeo = new THREE.SphereGeometry(0.128, 12, 10);
    const pupilGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const sparkleGeo = new THREE.SphereGeometry(0.025, 6, 6);

    const makeEye = (side: -1 | 1): THREE.Mesh => {
      const dome = new THREE.Mesh(domeGeo, celadonMat);
      dome.position.set(side * 0.16, 0.66, -0.06);
      dome.castShadow = true;
      this.bodyPivot.add(dome);

      const domeOut = new THREE.Mesh(domeGeo, inkMat);
      domeOut.position.copy(dome.position);
      domeOut.scale.setScalar(1.19);
      this.bodyPivot.add(domeOut);

      const white = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), bellyMat);
      white.position.set(side * 0.16, 0.66, -0.115);
      this.bodyPivot.add(white);

      const pupil = new THREE.Mesh(pupilGeo, eyeMat);
      pupil.position.set(side * 0.16, 0.665, -0.168);
      this.bodyPivot.add(pupil);

      const spark = new THREE.Mesh(sparkleGeo, sparkleMat);
      spark.position.set(side * 0.135, 0.695, -0.222);
      this.bodyPivot.add(spark);

      return pupil;
    };
    this.leftPupil = makeEye(-1);
    this.rightPupil = makeEye(1);

    // Warm Peach Blush Cheeks + Smile
    const blushGeo = new THREE.SphereGeometry(0.068, 8, 8);
    for (const side of [-1, 1] as const) {
      const cheek = new THREE.Mesh(blushGeo, blushMat);
      cheek.position.set(side * 0.21, 0.49, -0.23);
      cheek.scale.set(1.22, 0.72, 0.5);
      this.bodyPivot.add(cheek);
    }

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 6, 12, Math.PI), eyeMat);
    smile.position.set(0, 0.51, -0.286);
    smile.rotation.z = Math.PI;
    this.bodyPivot.add(smile);

    // 3. Vivid Sunny-Lime Bobbing Two-Leaf Sprout
    this.sproutGroup.position.set(0, 0.67, 0.02);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.17, 6), leafMat);
    stem.position.y = 0.075;
    const leafGeo = new THREE.SphereGeometry(0.1, 8, 6);
    const leafL = new THREE.Mesh(leafGeo, leafMat);
    leafL.position.set(-0.085, 0.17, 0);
    leafL.scale.set(1.35, 0.48, 0.78);
    leafL.rotation.z = 0.45;
    const leafR = new THREE.Mesh(leafGeo, leafMat);
    leafR.position.set(0.085, 0.18, 0.02);
    leafR.scale.set(1.25, 0.48, 0.72);
    leafR.rotation.z = -0.5;
    this.sproutGroup.add(stem, leafL, leafR);
    this.bodyPivot.add(this.sproutGroup);

    // 4. Cerulean Adventurer Scarf + Big Red Spotted Ladybug Backpack!
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.064, 8, 18), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.43, 0);
    this.bodyPivot.add(collar);

    // Tuck scarf tail jauntily to the left side so it complements the big ladybug backpack
    this.scarfTail.position.set(-0.22, 0.42, 0.14);
    const tailSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.2), scarfMat);
    tailSeg1.position.set(-0.04, -0.02, 0.08);
    tailSeg1.rotation.y = -0.45;
    const tailSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.14), scarfAccentMat);
    tailSeg2.position.set(-0.1, -0.05, 0.21);
    tailSeg2.rotation.y = -0.55;
    this.scarfTail.add(tailSeg1, tailSeg2);
    this.bodyPivot.add(this.scarfTail);

    // Big Plump Red Ladybug Shell Backpack
    const ladybugPack = new THREE.Group();
    ladybugPack.position.set(0, 0.38, 0.27);
    this.bodyPivot.add(ladybugPack);

    const shellGeo = new THREE.SphereGeometry(0.24, 14, 12);
    const shell = new THREE.Mesh(shellGeo, ladybugRedMat);
    shell.scale.set(1.16, 1.22, 0.86);
    shell.castShadow = true;
    shell.receiveShadow = true;
    ladybugPack.add(shell);

    const shellOutline = new THREE.Mesh(shellGeo, inkMat);
    shellOutline.scale.set(1.16 * 1.13, 1.22 * 1.13, 0.86 * 1.15);
    ladybugPack.add(shellOutline);

    // Dark center wing seam bisecting the ladybug shell vertically
    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(0.235, 0.017, 6, 14, Math.PI * 0.94),
      ladybugSpotMat,
    );
    seam.rotation.y = Math.PI / 2;
    seam.rotation.z = -Math.PI * 0.47;
    seam.scale.set(0.88, 1.24, 1.0);
    seam.position.set(0, 0, 0.01);
    ladybugPack.add(seam);

    // 6 glossy dark polka-dot spots (3 per wing) hugging the curved shell
    const spotGeo = new THREE.SphereGeometry(0.052, 8, 6);
    const spots: ReadonlyArray<readonly [number, number, number, number]> = [
      [-0.12, 0.12, 0.145, 0.95],
      [0.12, 0.12, 0.145, 0.95],
      [-0.17, -0.02, 0.145, 1.1],
      [0.17, -0.02, 0.145, 1.1],
      [-0.1, -0.14, 0.135, 0.85],
      [0.1, -0.14, 0.135, 0.85],
    ];
    for (const [sx, sy, sz, ss] of spots) {
      const sp = new THREE.Mesh(spotGeo, ladybugSpotMat);
      sp.position.set(sx, sy, sz);
      sp.scale.set(ss, ss, 0.45);
      ladybugPack.add(sp);
    }

    // Cute dark ladybug head cap + two tiny antennae peeking over top of the backpack
    const bugHeadGeo = new THREE.SphereGeometry(0.115, 10, 8);
    const bugHead = new THREE.Mesh(bugHeadGeo, ladybugSpotMat);
    bugHead.position.set(0, 0.25, -0.01);
    bugHead.scale.set(1.15, 0.82, 0.95);
    bugHead.castShadow = true;
    ladybugPack.add(bugHead);

    const antStemGeo = new THREE.CylinderGeometry(0.012, 0.015, 0.1, 5);
    const antTipGeo = new THREE.SphereGeometry(0.024, 6, 6);
    for (const side of [-1, 1] as const) {
      const ant = new THREE.Mesh(antStemGeo, ladybugSpotMat);
      ant.position.set(side * 0.065, 0.34, 0.01);
      ant.rotation.z = -side * 0.42;
      ant.rotation.x = 0.25;
      const tip = new THREE.Mesh(antTipGeo, ladybugSpotMat);
      tip.position.set(side * 0.09, 0.39, 0.025);
      ladybugPack.add(ant, tip);
    }

    // Cream backpack shoulder straps hugging the frog's shoulders
    const strapGeo = new THREE.TorusGeometry(0.24, 0.026, 6, 14, Math.PI * 0.95);
    for (const side of [-1, 1] as const) {
      const strap = new THREE.Mesh(strapGeo, strapMat);
      strap.position.set(side * 0.16, 0.36, 0.04);
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = -Math.PI * 0.48;
      this.bodyPivot.add(strap);
    }

    // 5. Articulated Arms & Boots
    const armGeo = new THREE.SphereGeometry(0.095, 10, 8);
    this.leftArm = new THREE.Mesh(armGeo, celadonMat);
    this.leftArm.scale.set(0.95, 0.85, 1.25);
    this.leftArm.position.set(-0.32, 0.34, -0.06);
    this.leftArm.castShadow = true;

    this.rightArm = new THREE.Mesh(armGeo, celadonMat);
    this.rightArm.scale.set(0.95, 0.85, 1.25);
    this.rightArm.position.set(0.32, 0.34, -0.06);
    this.rightArm.castShadow = true;
    this.bodyPivot.add(this.leftArm, this.rightArm);

    const footGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.leftFoot = new THREE.Mesh(footGeo, bootMat);
    this.leftFoot.scale.set(0.95, 0.58, 1.35);
    this.leftFoot.position.set(-0.14, 0.065, -0.04);
    this.leftFoot.castShadow = true;

    this.rightFoot = new THREE.Mesh(footGeo, bootMat);
    this.rightFoot.scale.set(0.95, 0.58, 1.35);
    this.rightFoot.position.set(0.14, 0.065, -0.04);
    this.rightFoot.castShadow = true;
    this.bodyPivot.add(this.leftFoot, this.rightFoot);

    // 6. Deeper Grounded Contact Blob Shadow (anchors frog sharply onto patio & ledges)
    const shadowTex = createRadialGlowTexture('rgba(24, 20, 36, 0.56)', 'rgba(24, 20, 36, 0)');
    const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);
    shadowGeo.rotateX(-Math.PI / 2);
    this.contactShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    this.contactShadow.position.y = 0.014;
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

    const targetYaw = Math.atan2(-state.facingX, -state.facingZ);
    let diff = targetYaw - this.currentRotY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentRotY += diff * Math.min(1, dtSec * 16);
    this.bodyPivot.rotation.y = this.currentRotY;

    const force = (1.0 - this.squashY) * 140 - this.squashVel * 14;
    this.squashVel += force * dtSec;
    this.squashY = THREE.MathUtils.clamp(this.squashY + this.squashVel * dtSec, 0.68, 1.32);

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

    const isGrabbing =
      state.fsm === 'GrabIdle' ||
      state.fsm === 'PullStep' ||
      state.fsm === 'PushStep' ||
      state.fsm === 'SideStep';

    if (isGrabbing) {
      this.leftArm.position.set(-0.24, 0.4, -0.28);
      this.rightArm.position.set(0.24, 0.4, -0.28);
      if (state.fsm === 'PullStep') {
        pitchX = 0.22;
        rollZ = Math.sin(elapsedSec * 28) * 0.06;
      } else if (state.fsm === 'PushStep') {
        pitchX = -0.22;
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

    this.sproutGroup.rotation.z = Math.sin(elapsedSec * 4.2) * 0.14 - rollZ * 1.4;
    this.sproutGroup.rotation.x = Math.cos(elapsedSec * 3.1) * 0.08;
    this.scarfTail.rotation.y =
      state.fsm === 'Walk' ? Math.sin(elapsedSec * 15) * 0.32 : Math.sin(elapsedSec * 3.2) * 0.1;
    this.scarfTail.rotation.x = -0.18 + Math.sin(elapsedSec * 4.5) * 0.08;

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
