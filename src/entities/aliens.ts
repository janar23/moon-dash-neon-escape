import * as THREE from 'three';
import type { RockObstacle } from '../game/player';
import type { AlienSpawnSpec } from '../levels/types';

export interface AlienUpdateResult {
  caughtPlayer: boolean;
  caughtByAlien: NeonAlien | null;
  unfrozeCount: number;
  spotlightTriggeredNow: boolean;
  closestChaserBehindDist: number;
  closestDangerDist: number;
  closestDroneBehindDist: number;
}

/**
 * Procedural glow-in-the-dark Neon Alien:
 *  - 'wakeup': intro bouncy alien (Level 1)
 *  - 'chaser': fast hover-chaser pursuing down the track
 *  - 'patrol': sweeping spotlight-cone patrol alien (Level 1)
 *  - 'drone': flying alien saucer-drone chasing behind the Moon Rover (Level 2)
 *  - 'cave-patrol': sneaky spotlight cave patrol alien whose cone turns bright magenta
 *    and chases hard when spotting you unless hidden behind crystal pillars! (Level 3)
 */
export class NeonAlien {
  public readonly spec: AlienSpawnSpec;
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();

  public active = false;
  public frozenTimer = 0;
  public stunTimer = 0;
  public wakeAnimTimer = 0;
  public patrolDir = 1;
  public alertChaseTimer = 0;

  private readonly bodyGroup = new THREE.Group();
  private readonly iceBlock: THREE.Group;
  private readonly spotlightCone: THREE.Mesh | null = null;
  private readonly spotlightMat: THREE.MeshBasicMaterial | null = null;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly leftArm: THREE.Mesh | null = null;
  private readonly rightArm: THREE.Mesh | null = null;
  private readonly rotorMeshes: THREE.Mesh[] = [];
  private readonly bobSeed: number;
  private readonly patrolHomeZ: number;

  constructor(spec: AlienSpawnSpec, index: number) {
    this.spec = spec;
    this.bobSeed = index * 1.7;
    this.patrolHomeZ = spec.spawnPos.z;
    this.position.copy(spec.spawnPos);
    this.group.position.copy(this.position);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.92,
      roughness: 0.24,
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: '#181038',
      emissive: '#341d73',
      emissiveIntensity: 0.5,
      roughness: 0.35,
    });

    this.eyeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffee55',
      emissiveIntensity: 1.85,
      roughness: 0.1,
    });

    if (spec.kind === 'drone') {
      // Sleek flying alien saucer-drone with twin spinning neon rotors!
      const hull = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 14), accentMat);
      hull.scale.set(1.35, 0.52, 1.35);
      hull.position.y = 1.1;
      this.bodyGroup.add(hull);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), bodyMat);
      dome.position.y = 1.45;
      this.bodyGroup.add(dome);

      // Glowing cyclops scanner eye looking forward (+Z in local lookAt)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), this.eyeMat);
      eye.position.set(0, 1.25, 1.12);
      this.bodyGroup.add(eye);

      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.12, 8, 28),
        new THREE.MeshBasicMaterial({ color: spec.color }),
      );
      outerRing.rotation.x = Math.PI * 0.5;
      outerRing.position.y = 1.05;
      this.bodyGroup.add(outerRing);

      // Twin side spinning neon thrusters
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.24), accentMat);
        arm.position.set(side * 1.55, 1.25, 0);
        this.bodyGroup.add(arm);

        const rotor = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.09, 8, 20),
          new THREE.MeshBasicMaterial({ color: '#2cf4ff' }),
        );
        rotor.rotation.x = Math.PI * 0.5;
        rotor.position.set(side * 2.05, 1.35, 0);
        this.bodyGroup.add(rotor);
        this.rotorMeshes.push(rotor);
      }
    } else {
      // Cute-spooky neon hover-alien silhouette
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 0.85, 8, 16), bodyMat);
      torso.position.y = 1.35;
      this.bodyGroup.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 14), bodyMat);
      head.scale.set(1.08, 0.92, 1.0);
      head.position.y = 2.25;
      this.bodyGroup.add(head);

      const pupilMat = new THREE.MeshBasicMaterial({ color: '#0c0820' });
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), this.eyeMat);
        eye.scale.set(1, 1.25, 0.65);
        eye.position.set(side * 0.3, 2.32, 0.64);
        this.bodyGroup.add(eye);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pupilMat);
        pupil.position.set(side * 0.3, 2.32, 0.78);
        this.bodyGroup.add(pupil);

        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 6), accentMat);
        stalk.position.set(side * 0.34, 3.05, 0);
        stalk.rotation.z = -side * 0.28;
        this.bodyGroup.add(stalk);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.eyeMat);
        orb.position.set(side * 0.46, 3.35, 0);
        this.bodyGroup.add(orb);
      }

      const armGeo = new THREE.CapsuleGeometry(0.14, 0.55, 4, 8);
      this.leftArm = new THREE.Mesh(armGeo, bodyMat);
      this.leftArm.position.set(-0.85, 1.55, 0.15);
      this.leftArm.rotation.z = 0.5;
      this.bodyGroup.add(this.leftArm);

      this.rightArm = new THREE.Mesh(armGeo, bodyMat);
      this.rightArm.position.set(0.85, 1.55, 0.15);
      this.rightArm.rotation.z = -0.5;
      this.bodyGroup.add(this.rightArm);

      const hoverRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.82, 0.08, 8, 20),
        new THREE.MeshBasicMaterial({ color: spec.color }),
      );
      hoverRing.rotation.x = Math.PI * 0.5;
      hoverRing.position.y = 0.28;
      this.bodyGroup.add(hoverRing);
    }

    this.group.add(this.bodyGroup);

    // Patrol & Cave-Patrol aliens carry a bright glowing spotlight cone!
    if (spec.kind === 'patrol' || spec.kind === 'cave-patrol') {
      const coneLen = spec.kind === 'cave-patrol' ? 11.5 : 7.6;
      const coneRad = spec.kind === 'cave-patrol' ? 3.8 : 2.8;
      const coneGeo = new THREE.ConeGeometry(coneRad, coneLen, 20, 1, true);
      coneGeo.translate(0, -coneLen * 0.5, 0);
      coneGeo.rotateX(-Math.PI * 0.41);
      this.spotlightMat = new THREE.MeshBasicMaterial({
        color: spec.kind === 'cave-patrol' ? '#38f8ff' : '#ffe64d',
        transparent: true,
        opacity: spec.kind === 'cave-patrol' ? 0.3 : 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.spotlightCone = new THREE.Mesh(coneGeo, this.spotlightMat);
      this.spotlightCone.position.set(0, 2.25, 0.55);
      this.group.add(this.spotlightCone);
    }

    // Shimmering glowing ice block shown when frozen by Freeze Ray
    this.iceBlock = new THREE.Group();
    const iceW = spec.kind === 'drone' ? 3.8 : 2.3;
    const iceH = spec.kind === 'drone' ? 2.4 : 3.5;
    const iceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(iceW, iceH, iceW),
      new THREE.MeshStandardMaterial({
        color: '#8ffcff',
        emissive: '#1bd8ff',
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.58,
        roughness: 0.08,
      }),
    );
    iceMesh.position.y = spec.kind === 'drone' ? 1.25 : 1.75;
    this.iceBlock.add(iceMesh);

    const iceEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(iceW + 0.08, iceH + 0.08, iceW + 0.08)),
      new THREE.LineBasicMaterial({ color: '#e6ffff' }),
    );
    iceEdges.position.y = iceMesh.position.y;
    this.iceBlock.add(iceEdges);
    this.iceBlock.visible = false;
    this.group.add(this.iceBlock);

    this.reset();
  }

  public get isFrozen(): boolean {
    return this.frozenTimer > 0;
  }

  public get aimCenter(): THREE.Vector3 {
    const yOff = this.spec.kind === 'drone' ? 1.25 : 1.85;
    return new THREE.Vector3(this.position.x, this.position.y + yOff, this.position.z);
  }

  public reset(): void {
    this.position.copy(this.spec.spawnPos);
    this.group.position.copy(this.position);
    this.frozenTimer = 0;
    this.stunTimer = 0;
    this.alertChaseTimer = 0;
    this.wakeAnimTimer = this.spec.kind === 'wakeup' ? 2.1 : 0;
    this.active =
      this.spec.kind === 'patrol' ||
      this.spec.kind === 'cave-patrol' ||
      this.spec.kind === 'wakeup';
    this.patrolDir = 1;
    this.iceBlock.visible = false;
    if (this.spotlightCone) this.spotlightCone.visible = true;
    if (this.spotlightMat) {
      this.spotlightMat.color.set(this.spec.kind === 'cave-patrol' ? '#38f8ff' : '#ffe64d');
      this.spotlightMat.opacity = this.spec.kind === 'cave-patrol' ? 0.3 : 0.26;
    }
    this.eyeMat.emissive.set(this.spec.kind === 'wakeup' ? '#ff3a5c' : '#ffee55');
  }

  public freeze(duration = 4.2): boolean {
    const wasAlreadyFrozen = this.frozenTimer > 0;
    this.frozenTimer = Math.max(this.frozenTimer, duration);
    this.alertChaseTimer = 0;
    this.iceBlock.visible = true;
    if (this.spotlightCone) this.spotlightCone.visible = false;
    return !wasAlreadyFrozen;
  }

  public knockbackFrom(origin: THREE.Vector3, distance = 8.5): void {
    const dx = this.position.x - origin.x;
    const dz = this.position.z - origin.z;
    const len = Math.hypot(dx, dz) || 1;
    this.position.x += (dx / len) * distance * 0.5;
    this.position.z += Math.max(distance * 0.85, (dz / len) * distance);
    this.stunTimer = 1.3;
    this.alertChaseTimer = 0;
    this.group.position.copy(this.position);
  }

  public pushBehindZ(safeBehindZ: number): void {
    if (
      this.spec.kind === 'chaser' ||
      this.spec.kind === 'wakeup' ||
      this.spec.kind === 'drone'
    ) {
      if (this.position.z < safeBehindZ) {
        this.position.z = safeBehindZ;
        this.group.position.copy(this.position);
      }
      this.stunTimer = Math.max(this.stunTimer, 1.1);
    } else if (this.spec.kind === 'cave-patrol') {
      this.alertChaseTimer = 0;
      this.position.z = this.patrolHomeZ;
      this.group.position.copy(this.position);
    }
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    getFloorY: (z: number) => number,
    trackHalfWidthAtZ: (z: number) => number,
    trackCenterXAtZ: (z: number) => number,
    obstacles: RockObstacle[],
    goalZ: number,
  ): { unfroze: boolean; hitPlayer: boolean; spotlightTriggeredNow: boolean } {
    let unfroze = false;
    let spotlightTriggeredNow = false;

    // Handle frozen ice-block state
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      if (this.spec.kind === 'drone') {
        // Frozen drones wobble & drop safely behind the Rover!
        this.position.z += 11.5 * dt;
        this.bodyGroup.rotation.z = Math.sin(time * 16 + this.bobSeed) * 0.25;
        this.group.position.copy(this.position);
      }
      if (this.frozenTimer <= 0) {
        this.frozenTimer = 0;
        this.iceBlock.visible = false;
        this.bodyGroup.rotation.z = 0;
        if (this.spotlightCone) this.spotlightCone.visible = true;
        this.iceBlock.position.set(0, 0, 0);
        unfroze = true;
      } else {
        const shiver = this.frozenTimer < 0.7 ? Math.sin(time * 55) * 0.08 : 0;
        this.iceBlock.position.x = shiver;
        this.bodyGroup.position.x = shiver * 0.7;
        return { unfroze: false, hitPlayer: false, spotlightTriggeredNow: false };
      }
    }

    this.bodyGroup.position.x = 0;
    this.bodyGroup.rotation.z = 0;

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.bodyGroup.position.y = Math.sin(time * 10 + this.bobSeed) * 0.14;
      return { unfroze, hitPlayer: false, spotlightTriggeredNow: false };
    }

    // Wake-up alien bounce sequence (Level 1 start)
    if (this.spec.kind === 'wakeup' && this.wakeAnimTimer > 0) {
      this.wakeAnimTimer = Math.max(0, this.wakeAnimTimer - dt);
      const bounce = Math.abs(Math.sin(time * 9.5)) * 1.35;
      this.bodyGroup.position.y = bounce;
      if (this.leftArm) this.leftArm.rotation.z = 0.7 + Math.sin(time * 16) * 0.55;
      if (this.rightArm) this.rightArm.rotation.z = -0.7 - Math.sin(time * 16) * 0.55;
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
      return { unfroze, hitPlayer: false, spotlightTriggeredNow: false };
    }

    // Activate chasers & drones when player reaches trigger Z
    if ((this.spec.kind === 'chaser' || this.spec.kind === 'drone') && !this.active) {
      if (playerPos.z <= (this.spec.activateZ ?? 10)) {
        this.active = true;
        const spawnBehind = this.spec.kind === 'drone' ? 24 : 20;
        this.position.z = Math.max(this.position.z, playerPos.z + spawnBehind);
        this.position.x = trackCenterXAtZ(this.position.z) + (this.spec.swoopOffsetX ?? 0);
        this.position.y = getFloorY(this.position.z) + (this.spec.hoverHeight ?? 0);
      } else {
        this.group.visible = false;
        return { unfroze, hitPlayer: false, spotlightTriggeredNow: false };
      }
    }
    this.group.visible = true;

    // Spin drone rotors
    for (let i = 0; i < this.rotorMeshes.length; i++) {
      this.rotorMeshes[i].rotation.z = time * (i % 2 === 0 ? 12 : -12);
    }

    if (this.spec.kind === 'drone') {
      // Flying Alien Drone chases behind the Moon Rover bumper & swoops alongside!
      if (playerPos.z < goalZ + 12) {
        return { unfroze, hitPlayer: false, spotlightTriggeredNow: false };
      }

      const distBehind = this.position.z - playerPos.z;
      // Keep drones thrillingly visible in the Rear-View Mirror without teleporting onto player
      if (distBehind > 46) {
        this.position.z = playerPos.z + 30;
      }

      // Swoop side-to-side so kids can either see them in Rear Cam OR blast them when they swing alongside!
      const swoopPhase = Math.sin(time * 1.4 + this.bobSeed);
      const swoopAhead = swoopPhase > 0.65 && distBehind < 18;
      const targetZ = swoopAhead ? playerPos.z - 8 : playerPos.z + 2.2;
      const desiredOffset = (this.spec.swoopOffsetX ?? 0) + Math.sin(time * 1.9 + this.bobSeed) * 4.5;
      const targetX = trackCenterXAtZ(targetZ) + desiredOffset;

      const toX = targetX - this.position.x;
      const toZ = targetZ - this.position.z;
      const dist = Math.hypot(toX, toZ) || 1;
      const dynSpeed = distBehind > 22 ? this.spec.speed * 1.18 : this.spec.speed;

      this.position.x += (toX / dist) * dynSpeed * dt;
      this.position.z += (toZ / dist) * dynSpeed * dt;

      const center = trackCenterXAtZ(this.position.z);
      const hw = trackHalfWidthAtZ(this.position.z) - 1.4;
      this.position.x = THREE.MathUtils.clamp(this.position.x, center - hw, center + hw);

      const hoverH = this.spec.hoverHeight ?? 1.8;
      const targetY = getFloorY(this.position.z) + hoverH + Math.sin(time * 4.5 + this.bobSeed) * 0.45;
      this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, dt * 6));
      this.group.position.copy(this.position);
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);

      const horizDist = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const vertDist = Math.abs(playerPos.y + 1.2 - (this.position.y + 1.2));
      const hitPlayer = horizDist < 2.05 && vertDist < 2.2;
      return { unfroze, hitPlayer, spotlightTriggeredNow: false };
    }

    if (this.spec.kind === 'cave-patrol') {
      // Sneaky Spotlight Patrol Alien (Level 3):
      // Sweeps cyan searchlight cone; turns bright magenta & chases hard when it spots you
      // UNLESS a crystal pillar blocks its line of sight!
      const wasAlert = this.alertChaseTimer > 0;
      const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const vertDist = Math.abs(playerPos.y - this.position.y);

      // Compute spotlight forward direction
      const spotDirX = Math.sin(this.group.rotation.y);
      const spotDirZ = Math.cos(this.group.rotation.y);
      const toPX = playerPos.x - this.position.x;
      const toPZ = playerPos.z - this.position.z;
      const dotFwd = distToPlayer > 0.01 ? (toPX * spotDirX + toPZ * spotDirZ) / distToPlayer : 0;

      const hiddenBehindPillar = this.isLineBlockedByObstacle(
        this.position.x,
        this.position.z,
        playerPos.x,
        playerPos.z,
        obstacles,
      );

      const spotted =
        !hiddenBehindPillar &&
        vertDist < 2.6 &&
        distToPlayer < 12.5 &&
        (dotFwd > 0.62 || distToPlayer < 3.6);

      if (spotted) {
        this.alertChaseTimer = 3.2;
        if (!wasAlert) spotlightTriggeredNow = true;
      } else if (this.alertChaseTimer > 0) {
        this.alertChaseTimer = Math.max(0, this.alertChaseTimer - dt * (hiddenBehindPillar ? 2.2 : 1.0));
      }

      const chasing = this.alertChaseTimer > 0;
      if (this.spotlightMat) {
        this.spotlightMat.color.set(chasing ? '#ff24a8' : '#38f8ff');
        this.spotlightMat.opacity = chasing ? 0.48 : 0.28;
      }
      this.eyeMat.emissive.set(chasing ? '#ff2478' : '#38f8ff');

      if (chasing) {
        const d = distToPlayer || 1;
        const chaseSpeed = this.spec.speed * 1.65;
        this.position.x += (toPX / d) * chaseSpeed * dt;
        this.position.z += (toPZ / d) * chaseSpeed * dt;
        const center = trackCenterXAtZ(this.position.z);
        const hw = trackHalfWidthAtZ(this.position.z) - 1.1;
        this.position.x = THREE.MathUtils.clamp(this.position.x, center - hw, center + hw);
        this.position.y = getFloorY(this.position.z);
        this.group.position.copy(this.position);
        this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
      } else {
        // Return gently to patrol Z & sweep across cavern
        const minX = this.spec.patrolMinX ?? -8;
        const maxX = this.spec.patrolMaxX ?? 8;
        this.position.x += this.patrolDir * this.spec.speed * dt;
        if (this.position.x >= maxX) {
          this.position.x = maxX;
          this.patrolDir = -1;
        } else if (this.position.x <= minX) {
          this.position.x = minX;
          this.patrolDir = 1;
        }
        this.position.z = THREE.MathUtils.lerp(this.position.z, this.patrolHomeZ, Math.min(1, dt * 2.2));
        this.position.y = getFloorY(this.position.z);
        this.group.position.copy(this.position);

        const sweepYaw = (this.patrolDir > 0 ? 0.42 : -0.42) + Math.sin(time * 1.7 + this.bobSeed) * 0.45;
        this.group.rotation.y = THREE.MathUtils.lerp(
          this.group.rotation.y,
          sweepYaw,
          Math.min(1, dt * 5),
        );
      }

      this.bodyGroup.position.y = Math.abs(Math.sin(time * 6.5 + this.bobSeed)) * 0.3;
      if (this.leftArm) this.leftArm.rotation.z = 0.55 + Math.sin(time * 9 + this.bobSeed) * 0.35;
      if (this.rightArm) this.rightArm.rotation.z = -0.55 - Math.sin(time * 9 + this.bobSeed) * 0.35;

      const hitPlayer = distToPlayer < 1.4 && vertDist < 2.2;
      return { unfroze, hitPlayer, spotlightTriggeredNow };
    }

    if (this.spec.kind === 'patrol') {
      const minX = this.spec.patrolMinX ?? -7;
      const maxX = this.spec.patrolMaxX ?? 7;
      this.position.x += this.patrolDir * this.spec.speed * dt;
      if (this.position.x >= maxX) {
        this.position.x = maxX;
        this.patrolDir = -1;
      } else if (this.position.x <= minX) {
        this.position.x = minX;
        this.patrolDir = 1;
      }
      this.position.y = getFloorY(this.position.z);
      this.group.position.copy(this.position);

      const targetYaw = this.patrolDir > 0 ? Math.PI * 0.32 : -Math.PI * 0.32;
      this.group.rotation.y = THREE.MathUtils.lerp(
        this.group.rotation.y,
        targetYaw,
        Math.min(1, dt * 6),
      );
    } else {
      // Chaser & woken-up intro alien pursue player down the track
      if (playerPos.z < goalZ + 12) {
        return { unfroze, hitPlayer: false, spotlightTriggeredNow: false };
      }

      const distBehind = this.position.z - playerPos.z;
      if (distBehind > 44 && playerPos.z > goalZ + 50) {
        this.position.z = playerPos.z + 32;
      }

      const toX = playerPos.x - this.position.x;
      const toZ = playerPos.z - this.position.z;
      const dist = Math.hypot(toX, toZ) || 1;
      const dynamicSpeed = distBehind > 18 ? this.spec.speed * 1.12 : this.spec.speed;

      this.position.x += (toX / dist) * dynamicSpeed * dt;
      this.position.z += (toZ / dist) * dynamicSpeed * dt;

      const center = trackCenterXAtZ(this.position.z);
      const hw = trackHalfWidthAtZ(this.position.z) - 1.1;
      this.position.x = THREE.MathUtils.clamp(this.position.x, center - hw, center + hw);
      this.position.y = getFloorY(this.position.z);
      this.group.position.copy(this.position);
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
    }

    this.bodyGroup.position.y = Math.abs(Math.sin(time * 6.5 + this.bobSeed)) * 0.34;
    if (this.leftArm) this.leftArm.rotation.z = 0.55 + Math.sin(time * 9 + this.bobSeed) * 0.35;
    if (this.rightArm) this.rightArm.rotation.z = -0.55 - Math.sin(time * 9 + this.bobSeed) * 0.35;

    const horizDist = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    const vertDist = Math.abs(playerPos.y - this.position.y);
    let hitPlayer = horizDist < 1.38 && vertDist < 2.2;

    if (!hitPlayer && this.spec.kind === 'patrol' && vertDist < 1.6) {
      const spotX = this.position.x + Math.sin(this.group.rotation.y) * 3.8;
      const spotZ = this.position.z + Math.cos(this.group.rotation.y) * 3.8;
      const spotDist = Math.hypot(playerPos.x - spotX, playerPos.z - spotZ);
      if (spotDist < 2.05) {
        hitPlayer = true;
      }
    }

    return { unfroze, hitPlayer, spotlightTriggeredNow };
  }

  private isLineBlockedByObstacle(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    obstacles: RockObstacle[],
  ): boolean {
    const abx = bx - ax;
    const abz = bz - az;
    const abLenSq = abx * abx + abz * abz;
    if (abLenSq < 0.01) return false;

    for (const obs of obstacles) {
      if (obs.height < 2.0) continue; // Only tall crystal pillars provide stealth cover!
      const t = THREE.MathUtils.clamp(
        ((obs.x - ax) * abx + (obs.z - az) * abz) / abLenSq,
        0.05,
        0.95,
      );
      const px = ax + abx * t;
      const pz = az + abz * t;
      const dist = Math.hypot(obs.x - px, obs.z - pz);
      if (dist < obs.radius + 0.45) {
        return true;
      }
    }
    return false;
  }
}

export class AlienManager {
  public readonly group = new THREE.Group();
  public readonly aliens: NeonAlien[] = [];

  constructor(specs: AlienSpawnSpec[]) {
    specs.forEach((spec, i) => {
      const alien = new NeonAlien(spec, i);
      this.aliens.push(alien);
      this.group.add(alien.group);
    });
  }

  public resetAll(): void {
    for (const a of this.aliens) {
      a.reset();
    }
  }

  public pushChasersBackForRespawn(spawnZ: number): void {
    for (const a of this.aliens) {
      a.pushBehindZ(spawnZ + 20);
    }
  }

  /**
   * Kid-friendly generous aim-assist target finder for Freeze Ray!
   */
  public findFreezeTarget(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxRange = 54,
  ): NeonAlien | null {
    let best: NeonAlien | null = null;
    let bestScore = Infinity;

    for (const alien of this.aliens) {
      if (!alien.group.visible) continue;
      const center = alien.aimCenter;
      const toTarget = center.clone().sub(rayOrigin);
      const dist = toTarget.length();
      if (dist > maxRange || dist < 1.0) continue;

      const forwardDot = toTarget.dot(rayDir);
      if (forwardDot <= 0) continue;

      const closestPoint = rayOrigin.clone().addScaledVector(rayDir, forwardDot);
      const perpDist = closestPoint.distanceTo(center);
      const extraBonus = alien.spec.kind === 'drone' ? 1.0 : 0;
      const hitRadius = 1.95 + extraBonus + dist * 0.068;

      if (perpDist <= hitRadius) {
        const score = perpDist + dist * 0.04;
        if (score < bestScore) {
          bestScore = score;
          best = alien;
        }
      }
    }
    return best;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    getFloorY: (z: number) => number,
    trackHalfWidthAtZ: (z: number) => number,
    trackCenterXAtZ: (z: number) => number = () => 0,
    obstacles: RockObstacle[] = [],
    goalZ = -514,
  ): AlienUpdateResult {
    let caughtPlayer = false;
    let caughtByAlien: NeonAlien | null = null;
    let unfrozeCount = 0;
    let spotlightTriggeredNow = false;
    let closestChaserBehindDist = Infinity;
    let closestDangerDist = Infinity;
    let closestDroneBehindDist = Infinity;

    for (const alien of this.aliens) {
      const res = alien.update(
        dt,
        time,
        playerPos,
        getFloorY,
        trackHalfWidthAtZ,
        trackCenterXAtZ,
        obstacles,
        goalZ,
      );
      if (res.unfroze) unfrozeCount += 1;
      if (res.spotlightTriggeredNow) spotlightTriggeredNow = true;
      if (res.hitPlayer && !caughtPlayer) {
        caughtPlayer = true;
        caughtByAlien = alien;
      }

      if (alien.group.visible && !alien.isFrozen && alien.active) {
        const dist = Math.hypot(playerPos.x - alien.position.x, playerPos.z - alien.position.z);
        if (dist < closestDangerDist) {
          closestDangerDist = dist;
        }
        if (alien.position.z > playerPos.z - 1.5 && dist < closestChaserBehindDist) {
          closestChaserBehindDist = dist;
        }
        if (
          alien.spec.kind === 'drone' &&
          alien.position.z > playerPos.z - 2 &&
          dist < closestDroneBehindDist
        ) {
          closestDroneBehindDist = dist;
        }
      }
    }

    return {
      caughtPlayer,
      caughtByAlien,
      unfrozeCount,
      spotlightTriggeredNow,
      closestChaserBehindDist,
      closestDangerDist,
      closestDroneBehindDist,
    };
  }
}
