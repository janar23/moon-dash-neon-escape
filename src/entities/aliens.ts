import * as THREE from 'three';
import type { AlienSpawnSpec } from '../levels/types';

export interface AlienUpdateResult {
  caughtPlayer: boolean;
  caughtByAlien: NeonAlien | null;
  unfrozeCount: number;
  closestChaserBehindDist: number;
  closestDangerDist: number;
}

/**
 * Procedural glow-in-the-dark Neon Alien (Wake-up, Chaser, or Spotlight Patrol).
 * Turns into a shimmering glowing ice block when hit by the Freeze Ray.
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

  private readonly bodyGroup = new THREE.Group();
  private readonly iceBlock: THREE.Group;
  private readonly spotlightCone: THREE.Mesh | null = null;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly bobSeed: number;

  constructor(spec: AlienSpawnSpec, index: number) {
    this.spec = spec;
    this.bobSeed = index * 1.7;
    this.position.copy(spec.spawnPos);
    this.group.position.copy(this.position);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: '#181038',
      emissive: '#341d73',
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });

    this.eyeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffee55',
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });

    // Cute-spooky hover-alien silhouette
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 0.85, 8, 16), bodyMat);
    torso.position.y = 1.35;
    this.bodyGroup.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 14), bodyMat);
    head.scale.set(1.08, 0.92, 1.0);
    head.position.y = 2.25;
    this.bodyGroup.add(head);

    // Big expressive glowing eyes
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#0c0820' });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), this.eyeMat);
      eye.scale.set(1, 1.25, 0.65);
      eye.position.set(side * 0.3, 2.32, 0.64);
      this.bodyGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pupilMat);
      pupil.position.set(side * 0.3, 2.32, 0.78);
      this.bodyGroup.add(pupil);

      // Bouncy neon antennae
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 6), accentMat);
      stalk.position.set(side * 0.34, 3.05, 0);
      stalk.rotation.z = -side * 0.28;
      this.bodyGroup.add(stalk);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.eyeMat);
      orb.position.set(side * 0.46, 3.35, 0);
      this.bodyGroup.add(orb);
    }

    // Waving little alien arms
    const armGeo = new THREE.CapsuleGeometry(0.14, 0.55, 4, 8);
    this.leftArm = new THREE.Mesh(armGeo, bodyMat);
    this.leftArm.position.set(-0.85, 1.55, 0.15);
    this.leftArm.rotation.z = 0.5;
    this.bodyGroup.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, bodyMat);
    this.rightArm.position.set(0.85, 1.55, 0.15);
    this.rightArm.rotation.z = -0.5;
    this.bodyGroup.add(this.rightArm);

    // Glowing hover ring beneath alien
    const hoverRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.08, 8, 20),
      new THREE.MeshBasicMaterial({ color: spec.color }),
    );
    hoverRing.rotation.x = Math.PI * 0.5;
    hoverRing.position.y = 0.28;
    this.bodyGroup.add(hoverRing);

    this.group.add(this.bodyGroup);

    // Patrol aliens carry a bright glowing spotlight cone sweeping the moon floor!
    if (spec.kind === 'patrol') {
      const coneGeo = new THREE.ConeGeometry(2.8, 7.6, 18, 1, true);
      coneGeo.translate(0, -3.8, 0);
      coneGeo.rotateX(-Math.PI * 0.38);
      const coneMat = new THREE.MeshBasicMaterial({
        color: '#ffe64d',
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.spotlightCone = new THREE.Mesh(coneGeo, coneMat);
      this.spotlightCone.position.set(0, 2.2, 0.5);
      this.group.add(this.spotlightCone);
    }

    // Shimmering glowing ice block shown when frozen by Freeze Ray
    this.iceBlock = new THREE.Group();
    const iceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 3.5, 2.3),
      new THREE.MeshStandardMaterial({
        color: '#8ffcff',
        emissive: '#1bd8ff',
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.56,
        roughness: 0.08,
      }),
    );
    iceMesh.position.y = 1.75;
    this.iceBlock.add(iceMesh);

    const iceEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.36, 3.56, 2.36)),
      new THREE.LineBasicMaterial({ color: '#e6ffff' }),
    );
    iceEdges.position.y = 1.75;
    this.iceBlock.add(iceEdges);
    this.iceBlock.visible = false;
    this.group.add(this.iceBlock);

    this.reset();
  }

  public get isFrozen(): boolean {
    return this.frozenTimer > 0;
  }

  public get aimCenter(): THREE.Vector3 {
    return new THREE.Vector3(this.position.x, this.position.y + 1.85, this.position.z);
  }

  public reset(): void {
    this.position.copy(this.spec.spawnPos);
    this.group.position.copy(this.position);
    this.frozenTimer = 0;
    this.stunTimer = 0;
    this.wakeAnimTimer = this.spec.kind === 'wakeup' ? 2.1 : 0;
    this.active = this.spec.kind === 'patrol' || this.spec.kind === 'wakeup';
    this.patrolDir = 1;
    this.iceBlock.visible = false;
    if (this.spotlightCone) this.spotlightCone.visible = true;
    this.eyeMat.emissive.set(this.spec.kind === 'wakeup' ? '#ff3a5c' : '#ffee55');
  }

  public freeze(duration = 4.2): boolean {
    const wasAlreadyFrozen = this.frozenTimer > 0;
    this.frozenTimer = Math.max(this.frozenTimer, duration);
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
    this.group.position.copy(this.position);
  }

  public pushBehindZ(safeBehindZ: number): void {
    if (this.spec.kind === 'chaser' || this.spec.kind === 'wakeup') {
      if (this.position.z < safeBehindZ) {
        this.position.z = safeBehindZ;
        this.position.x = THREE.MathUtils.clamp(this.position.x, -4, 4);
        this.group.position.copy(this.position);
      }
      this.stunTimer = Math.max(this.stunTimer, 1.0);
    }
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    getFloorY: (z: number) => number,
    trackHalfWidthAtZ: (z: number) => number,
  ): { unfroze: boolean; hitPlayer: boolean } {
    let unfroze = false;

    // Handle frozen ice-block state
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      if (this.frozenTimer <= 0) {
        this.frozenTimer = 0;
        this.iceBlock.visible = false;
        if (this.spotlightCone) this.spotlightCone.visible = true;
        this.iceBlock.position.set(0, 0, 0);
        unfroze = true;
      } else {
        // Shiver slightly in the last 0.7s before thawing!
        const shiver = this.frozenTimer < 0.7 ? Math.sin(time * 55) * 0.08 : 0;
        this.iceBlock.position.x = shiver;
        this.bodyGroup.position.x = shiver * 0.7;
        return { unfroze: false, hitPlayer: false };
      }
    }

    this.bodyGroup.position.x = 0;

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.bodyGroup.position.y = Math.sin(time * 10 + this.bobSeed) * 0.14;
      return { unfroze, hitPlayer: false };
    }

    // Wake-up alien bounce sequence right at Level 1 start!
    if (this.spec.kind === 'wakeup' && this.wakeAnimTimer > 0) {
      this.wakeAnimTimer = Math.max(0, this.wakeAnimTimer - dt);
      const bounce = Math.abs(Math.sin(time * 9.5)) * 1.35;
      this.bodyGroup.position.y = bounce;
      this.leftArm.rotation.z = 0.7 + Math.sin(time * 16) * 0.55;
      this.rightArm.rotation.z = -0.7 - Math.sin(time * 16) * 0.55;
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
      return { unfroze, hitPlayer: false };
    }

    // Activate chasers when player reaches their trigger Z
    if (this.spec.kind === 'chaser' && !this.active) {
      if (playerPos.z <= (this.spec.activateZ ?? 10)) {
        this.active = true;
        // Spawn behind the player at a dramatic, fair distance
        this.position.z = Math.max(this.position.z, playerPos.z + 20);
        this.position.y = getFloorY(this.position.z);
      } else {
        this.group.visible = false;
        return { unfroze, hitPlayer: false };
      }
    }
    this.group.visible = true;

    // Movement behavior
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

      // Face toward patrol walk direction angled slightly toward approaching player
      const targetYaw = this.patrolDir > 0 ? Math.PI * 0.32 : -Math.PI * 0.32;
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, targetYaw, Math.min(1, dt * 6));
    } else {
      // Chaser & woken-up intro alien pursue the player down the track!
      // Stop chasing once player reaches Escape Pad victory zone
      if (playerPos.z < -502) {
        return { unfroze, hitPlayer: false };
      }

      // Gentle rubber-banding so rear-view mirror always stays thrilling without teleporting on top
      const distBehind = this.position.z - playerPos.z;
      if (distBehind > 44 && playerPos.z > -460) {
        this.position.z = playerPos.z + 32;
      }

      const toX = playerPos.x - this.position.x;
      const toZ = playerPos.z - this.position.z;
      const dist = Math.hypot(toX, toZ) || 1;
      // Slightly faster when far behind, fair pace when close so kids can outrun!
      const dynamicSpeed = distBehind > 18 ? this.spec.speed * 1.12 : this.spec.speed;

      this.position.x += (toX / dist) * dynamicSpeed * dt;
      this.position.z += (toZ / dist) * dynamicSpeed * dt;

      const hw = trackHalfWidthAtZ(this.position.z) - 1.1;
      this.position.x = THREE.MathUtils.clamp(this.position.x, -hw, hw);
      this.position.y = getFloorY(this.position.z);
      this.group.position.copy(this.position);
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
    }

    // Playful bouncy hover + waving arms animation
    this.bodyGroup.position.y = Math.abs(Math.sin(time * 6.5 + this.bobSeed)) * 0.34;
    this.leftArm.rotation.z = 0.55 + Math.sin(time * 9 + this.bobSeed) * 0.35;
    this.rightArm.rotation.z = -0.55 - Math.sin(time * 9 + this.bobSeed) * 0.35;

    // Check direct body bump collision
    const horizDist = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    const vertDist = Math.abs(playerPos.y - this.position.y);
    let hitPlayer = horizDist < 1.38 && vertDist < 2.2;

    // Patrol spotlight cone detection (fair & clearly visible!)
    if (!hitPlayer && this.spec.kind === 'patrol' && vertDist < 1.6) {
      // Spotlight sweeps slightly ahead (+Z toward approaching player) & in patrolDir
      const spotX = this.position.x + Math.sin(this.group.rotation.y) * 3.8;
      const spotZ = this.position.z + Math.cos(this.group.rotation.y) * 3.8;
      const spotDist = Math.hypot(playerPos.x - spotX, playerPos.z - spotZ);
      if (spotDist < 2.05) {
        hitPlayer = true;
      }
    }

    return { unfroze, hitPlayer };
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
      a.pushBehindZ(spawnZ + 18);
    }
  }

  /**
   * Kid-friendly generous aim-assist target finder for Freeze Ray!
   * Finds the closest visible alien within a forgiving cone around the camera aim ray.
   */
  public findFreezeTarget(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxRange = 46,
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

      // Perpendicular distance from aim ray to alien center
      const closestPoint = rayOrigin.clone().addScaledVector(rayDir, forwardDot);
      const perpDist = closestPoint.distanceTo(center);
      // Generous kid/tablet aim radius scales gently with distance
      const hitRadius = 1.9 + dist * 0.065;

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
  ): AlienUpdateResult {
    let caughtPlayer = false;
    let caughtByAlien: NeonAlien | null = null;
    let unfrozeCount = 0;
    let closestChaserBehindDist = Infinity;
    let closestDangerDist = Infinity;

    for (const alien of this.aliens) {
      const res = alien.update(dt, time, playerPos, getFloorY, trackHalfWidthAtZ);
      if (res.unfroze) unfrozeCount += 1;
      if (res.hitPlayer && !caughtPlayer) {
        caughtPlayer = true;
        caughtByAlien = alien;
      }

      if (alien.group.visible && !alien.isFrozen && alien.active) {
        const dist = Math.hypot(playerPos.x - alien.position.x, playerPos.z - alien.position.z);
        if (dist < closestDangerDist) {
          closestDangerDist = dist;
        }
        // Behind player means alien.z > playerPos.z (since track runs along -Z)
        if (alien.position.z > playerPos.z - 1.5 && dist < closestChaserBehindDist) {
          closestChaserBehindDist = dist;
        }
      }
    }

    return {
      caughtPlayer,
      caughtByAlien,
      unfrozeCount,
      closestChaserBehindDist,
      closestDangerDist,
    };
  }
}
