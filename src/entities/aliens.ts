import * as THREE from 'three';
import type { RockObstacle } from '../game/player';
import type { AlienSpawnSpec } from '../levels/types';

export interface AlienUpdateResult {
  caughtPlayer: boolean;
  caughtByAlien: NeonAlien | null;
  hitByProjectile: boolean;
  hitByMeteor: boolean;
  unfrozeCount: number;
  spotlightTriggeredNow: boolean;
  turretFiredNow: boolean;
  meteorDroppedNow: boolean;
  meteorImpactedPositions: THREE.Vector3[];
  closestChaserBehindDist: number;
  closestDangerDist: number;
  closestDroneBehindDist: number;
}

interface TurretBolt {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface FallingMeteor {
  ringGroup: THREE.Group;
  innerRing: THREE.Mesh;
  rockMesh: THREE.Mesh;
  targetPos: THREE.Vector3;
  timer: number;
  warningDuration: number;
  fallDuration: number;
  impacted: boolean;
  radius: number;
}

/**
 * Procedural glow-in-the-dark Neon Aliens (Levels 1–7):
 *  - 'wakeup': intro bouncy alien (Level 1)
 *  - 'chaser': fast hover-chaser pursuing down the track
 *  - 'patrol': sweeping spotlight-cone patrol alien
 *  - 'drone': flying alien saucer-drone chasing behind the Moon Rover
 *  - 'cave-patrol': sneaky spotlight cave patrol alien (hidden behind pillars OR Invisibility Cloak!)
 *  - 'jelly': Bouncy Jelly Alien — translucent glowing dome & tentacles boinging in tall arcs!
 *  - 'turret': Laser Turret — rotating neon cannon with charging sightline & dodgeable laser bolt (ignores Cloaked players, 5s ice freeze!)
 *  - 'meteor-drone': Meteor Drone — hovering neon saucer dropping telegraphed glowing target rings + falling meteors!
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
  private readonly tentacles: THREE.Mesh[] = [];
  private readonly landingRing: THREE.Mesh | null = null;

  // Turret head + sightline
  private readonly turretHead: THREE.Group | null = null;
  private readonly sightlineMesh: THREE.Mesh | null = null;
  private readonly sightlineMat: THREE.MeshBasicMaterial | null = null;
  private turretCooldown = 1.6;
  private turretChargeTimer = 0;

  // Meteor drone drop timer
  private meteorDropCooldown = 2.0;

  private readonly bobSeed: number;
  private readonly patrolHomeZ: number;
  private jellyPhase = 0;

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

    if (spec.kind === 'drone' || spec.kind === 'meteor-drone') {
      const isMeteor = spec.kind === 'meteor-drone';
      const hull = new THREE.Mesh(new THREE.SphereGeometry(isMeteor ? 1.35 : 1.15, 18, 14), accentMat);
      hull.scale.set(1.35, 0.54, 1.35);
      hull.position.y = 1.1;
      this.bodyGroup.add(hull);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(isMeteor ? 0.88 : 0.75, 16, 12), bodyMat);
      dome.position.y = 1.48;
      this.bodyGroup.add(dome);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), this.eyeMat);
      eye.position.set(0, 1.25, isMeteor ? 1.32 : 1.12);
      this.bodyGroup.add(eye);

      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(isMeteor ? 1.85 : 1.55, 0.14, 8, 28),
        new THREE.MeshBasicMaterial({ color: isMeteor ? '#ff7a1a' : spec.color }),
      );
      outerRing.rotation.x = Math.PI * 0.5;
      outerRing.position.y = 1.05;
      this.bodyGroup.add(outerRing);

      if (isMeteor) {
        // Under-belly glowing meteor launcher core
        const bellyCore = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 12, 10),
          new THREE.MeshBasicMaterial({ color: '#ffbe2e' }),
        );
        bellyCore.position.y = 0.55;
        this.bodyGroup.add(bellyCore);
      }

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.26), accentMat);
        arm.position.set(side * (isMeteor ? 1.8 : 1.55), 1.25, 0);
        this.bodyGroup.add(arm);

        const rotor = new THREE.Mesh(
          new THREE.TorusGeometry(isMeteor ? 0.72 : 0.62, 0.09, 8, 20),
          new THREE.MeshBasicMaterial({ color: isMeteor ? '#ffcf33' : '#2cf4ff' }),
        );
        rotor.rotation.x = Math.PI * 0.5;
        rotor.position.set(side * (isMeteor ? 2.35 : 2.05), 1.35, 0);
        this.bodyGroup.add(rotor);
        this.rotorMeshes.push(rotor);
      }
    } else if (spec.kind === 'jelly') {
      // Glowing Translucent Bouncy Jelly Alien!
      const jellyDomeMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 1.05,
        transparent: true,
        opacity: 0.78,
        roughness: 0.14,
      });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
        jellyDomeMat,
      );
      dome.position.y = 1.55;
      this.bodyGroup.add(dome);

      const coreGlow = new THREE.Mesh(
        new THREE.SphereGeometry(0.58, 14, 12),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.68 }),
      );
      coreGlow.position.y = 1.72;
      this.bodyGroup.add(coreGlow);

      const frillRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.06, 0.12, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }),
      );
      frillRing.rotation.x = Math.PI * 0.5;
      frillRing.position.y = 1.15;
      this.bodyGroup.add(frillRing);

      // Cute big glowing jelly eyes
      const pupilMat = new THREE.MeshBasicMaterial({ color: '#0d0626' });
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), this.eyeMat);
        eye.position.set(side * 0.36, 1.85, 0.94);
        this.bodyGroup.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pupilMat);
        pupil.position.set(side * 0.36, 1.85, 1.12);
        this.bodyGroup.add(pupil);
      }

      // 6 wavy dangling neon tentacles
      const tentGeo = new THREE.CylinderGeometry(0.09, 0.04, 1.05, 6);
      for (let t = 0; t < 6; t++) {
        const a = (t / 6) * Math.PI * 2;
        const tent = new THREE.Mesh(tentGeo, jellyDomeMat);
        tent.position.set(Math.cos(a) * 0.72, 0.62, Math.sin(a) * 0.72);
        this.bodyGroup.add(tent);
        this.tentacles.push(tent);
      }

      // Soft floor landing ring showing where the Jelly Alien bounces!
      this.landingRing = new THREE.Mesh(
        new THREE.RingGeometry(1.05, 1.45, 24),
        new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      this.landingRing.rotation.x = -Math.PI * 0.5;
      this.landingRing.position.y = 0.08;
      this.group.add(this.landingRing);
    } else if (spec.kind === 'turret') {
      // Armored Neon Laser Turret mounted on side pillar/platform!
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.15, 1.15, 10), accentMat);
      base.position.y = 0.58;
      this.bodyGroup.add(base);

      const baseRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.02, 0.1, 8, 24),
        new THREE.MeshBasicMaterial({ color: spec.color }),
      );
      baseRing.rotation.x = Math.PI * 0.5;
      baseRing.position.y = 0.22;
      this.bodyGroup.add(baseRing);

      this.turretHead = new THREE.Group();
      this.turretHead.position.y = 1.65;

      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 1.35), bodyMat);
      this.turretHead.add(pod);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.4, 10), accentMat);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0, 1.0);
      this.turretHead.add(barrel);

      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), this.eyeMat);
      lens.position.set(0, 0, 1.68);
      this.turretHead.add(lens);

      // Thin charging sightline telegraphing where the laser bolt will fire!
      this.sightlineMat = new THREE.MeshBasicMaterial({
        color: '#ff2b78',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sightGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 6);
      sightGeo.rotateX(Math.PI * 0.5);
      sightGeo.translate(0, 0, 0.5);
      this.sightlineMesh = new THREE.Mesh(sightGeo, this.sightlineMat);
      this.sightlineMesh.position.set(0, 0, 1.7);
      this.sightlineMesh.visible = false;
      this.turretHead.add(this.sightlineMesh);

      this.bodyGroup.add(this.turretHead);
    } else {
      // Cute-spooky neon hover-alien silhouette (wakeup, chaser, patrol, cave-patrol)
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

    // Shimmering glowing ice block shown when frozen by Freeze Ray / Triple Freeze Wave
    this.iceBlock = new THREE.Group();
    const iceW =
      spec.kind === 'drone' || spec.kind === 'meteor-drone'
        ? 4.0
        : spec.kind === 'turret'
          ? 2.8
          : 2.5;
    const iceH =
      spec.kind === 'drone' || spec.kind === 'meteor-drone'
        ? 2.6
        : spec.kind === 'turret'
          ? 2.8
          : 3.5;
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
    iceMesh.position.y = iceH * 0.5;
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
    const yOff =
      this.spec.kind === 'drone' || this.spec.kind === 'meteor-drone'
        ? 1.3
        : this.spec.kind === 'turret'
          ? 1.65
          : this.spec.kind === 'jelly'
            ? this.bodyGroup.position.y + 1.5
            : 1.85;
    return new THREE.Vector3(this.position.x, this.position.y + yOff, this.position.z);
  }

  public reset(): void {
    this.position.copy(this.spec.spawnPos);
    this.group.position.copy(this.position);
    this.bodyGroup.position.set(0, 0, 0);
    this.frozenTimer = 0;
    this.stunTimer = 0;
    this.alertChaseTimer = 0;
    this.turretCooldown = 1.2 + (this.bobSeed % 0.9);
    this.turretChargeTimer = 0;
    this.meteorDropCooldown = 1.4 + (this.bobSeed % 0.8);
    this.jellyPhase = this.bobSeed;
    this.wakeAnimTimer = this.spec.kind === 'wakeup' ? 2.1 : 0;
    this.active =
      this.spec.kind === 'patrol' ||
      this.spec.kind === 'cave-patrol' ||
      this.spec.kind === 'wakeup' ||
      this.spec.kind === 'jelly' ||
      this.spec.kind === 'turret';
    this.patrolDir = 1;
    this.iceBlock.visible = false;
    if (this.spotlightCone) this.spotlightCone.visible = true;
    if (this.sightlineMesh) this.sightlineMesh.visible = false;
    if (this.spotlightMat) {
      this.spotlightMat.color.set(this.spec.kind === 'cave-patrol' ? '#38f8ff' : '#ffe64d');
      this.spotlightMat.opacity = this.spec.kind === 'cave-patrol' ? 0.3 : 0.26;
    }
    this.eyeMat.emissive.set(
      this.spec.kind === 'wakeup' || this.spec.kind === 'turret' ? '#ff3a5c' : '#ffee55',
    );
  }

  public freeze(duration = 4.2): boolean {
    const dur = this.spec.kind === 'turret' ? Math.max(duration, 5.2) : duration;
    const wasAlreadyFrozen = this.frozenTimer > 0;
    this.frozenTimer = Math.max(this.frozenTimer, dur);
    this.alertChaseTimer = 0;
    this.turretChargeTimer = 0;
    this.iceBlock.visible = true;
    this.iceBlock.position.y = this.spec.kind === 'jelly' ? this.bodyGroup.position.y : 0;
    if (this.spotlightCone) this.spotlightCone.visible = false;
    if (this.sightlineMesh) this.sightlineMesh.visible = false;
    return !wasAlreadyFrozen;
  }

  public knockbackFrom(origin: THREE.Vector3, distance = 8.5): void {
    if (this.spec.kind === 'turret') {
      this.turretChargeTimer = 0;
      this.turretCooldown = 2.0;
      return;
    }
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
      this.spec.kind === 'drone' ||
      this.spec.kind === 'meteor-drone'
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
    } else if (this.spec.kind === 'turret') {
      this.turretChargeTimer = 0;
      this.turretCooldown = 1.6;
      if (this.sightlineMesh) this.sightlineMesh.visible = false;
    }
  }

  public update(
    dt: number,
    scaledDt: number,
    time: number,
    playerPos: THREE.Vector3,
    getFloorY: (z: number) => number,
    trackHalfWidthAtZ: (z: number) => number,
    trackCenterXAtZ: (z: number) => number,
    obstacles: RockObstacle[],
    goalZ: number,
    cloakActive: boolean,
    spawnTurretBolt: (origin: THREE.Vector3, dir: THREE.Vector3) => void,
    spawnMeteorDrop: (targetPos: THREE.Vector3) => void,
  ): {
    unfroze: boolean;
    hitPlayer: boolean;
    spotlightTriggeredNow: boolean;
    turretFiredNow: boolean;
    meteorDroppedNow: boolean;
  } {
    let unfroze = false;
    let spotlightTriggeredNow = false;
    let turretFiredNow = false;
    let meteorDroppedNow = false;

    // Handle frozen ice-block state (freeze timer ticks at real dt so Time-Slow doesn't shorten freeze!)
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      if (this.spec.kind === 'drone' || this.spec.kind === 'meteor-drone') {
        this.position.z += 11.5 * scaledDt;
        this.bodyGroup.rotation.z = Math.sin(time * 16 + this.bobSeed) * 0.25;
        this.group.position.copy(this.position);
      }
      if (this.frozenTimer <= 0) {
        this.frozenTimer = 0;
        this.iceBlock.visible = false;
        this.iceBlock.position.set(0, 0, 0);
        this.bodyGroup.rotation.z = 0;
        if (this.spotlightCone) this.spotlightCone.visible = true;
        unfroze = true;
      } else {
        const shiver = this.frozenTimer < 0.7 ? Math.sin(time * 55) * 0.08 : 0;
        this.iceBlock.position.x = shiver;
        this.bodyGroup.position.x = shiver * 0.7;
        return {
          unfroze: false,
          hitPlayer: false,
          spotlightTriggeredNow: false,
          turretFiredNow: false,
          meteorDroppedNow: false,
        };
      }
    }

    this.bodyGroup.position.x = 0;
    this.bodyGroup.rotation.z = 0;

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - scaledDt);
      this.bodyGroup.position.y = Math.sin(time * 10 + this.bobSeed) * 0.14;
      return {
        unfroze,
        hitPlayer: false,
        spotlightTriggeredNow: false,
        turretFiredNow: false,
        meteorDroppedNow: false,
      };
    }

    // Wake-up alien bounce sequence (Level 1 start)
    if (this.spec.kind === 'wakeup' && this.wakeAnimTimer > 0) {
      this.wakeAnimTimer = Math.max(0, this.wakeAnimTimer - scaledDt);
      const bounce = Math.abs(Math.sin(time * 9.5)) * 1.35;
      this.bodyGroup.position.y = bounce;
      if (this.leftArm) this.leftArm.rotation.z = 0.7 + Math.sin(time * 16) * 0.55;
      if (this.rightArm) this.rightArm.rotation.z = -0.7 - Math.sin(time * 16) * 0.55;
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
      return {
        unfroze,
        hitPlayer: false,
        spotlightTriggeredNow: false,
        turretFiredNow: false,
        meteorDroppedNow: false,
      };
    }

    // Activate chasers & drones when player reaches trigger Z
    if (
      (this.spec.kind === 'chaser' ||
        this.spec.kind === 'drone' ||
        this.spec.kind === 'meteor-drone') &&
      !this.active
    ) {
      if (playerPos.z <= (this.spec.activateZ ?? 10)) {
        this.active = true;
        const spawnBehind =
          this.spec.kind === 'meteor-drone'
            ? -26 // Meteor drones patrol ahead & overhead so players see them drop meteors!
            : this.spec.kind === 'drone'
              ? 24
              : 20;
        this.position.z =
          this.spec.kind === 'meteor-drone'
            ? playerPos.z + spawnBehind
            : Math.max(this.position.z, playerPos.z + spawnBehind);
        this.position.x = trackCenterXAtZ(this.position.z) + (this.spec.swoopOffsetX ?? 0);
        this.position.y = getFloorY(this.position.z) + (this.spec.hoverHeight ?? 0);
      } else {
        this.group.visible = false;
        return {
          unfroze,
          hitPlayer: false,
          spotlightTriggeredNow: false,
          turretFiredNow: false,
          meteorDroppedNow: false,
        };
      }
    }
    this.group.visible = true;

    // Spin drone rotors
    for (let i = 0; i < this.rotorMeshes.length; i++) {
      this.rotorMeshes[i].rotation.z += scaledDt * (i % 2 === 0 ? 14 : -14);
    }

    // =========================================================================
    // 1. BOUNCY JELLY ALIEN
    // =========================================================================
    if (this.spec.kind === 'jelly') {
      const minX = this.spec.patrolMinX ?? -8;
      const maxX = this.spec.patrolMaxX ?? 8;
      this.position.x += this.patrolDir * this.spec.speed * scaledDt;
      if (this.position.x >= maxX) {
        this.position.x = maxX;
        this.patrolDir = -1;
      } else if (this.position.x <= minX) {
        this.position.x = minX;
        this.patrolDir = 1;
      }

      this.jellyPhase += scaledDt * 2.85;
      const arc = Math.abs(Math.sin(this.jellyPhase));
      const peakH = this.spec.bounceHeight ?? 4.6;
      const bounceY = arc * peakH;

      this.position.y = getFloorY(this.position.z);
      this.group.position.copy(this.position);
      this.bodyGroup.position.y = bounceY;

      // Squish & stretch on bounce!
      const squish = arc < 0.14 ? 1.24 : 0.92 + arc * 0.14;
      this.bodyGroup.scale.set(squish, 2 - squish, squish);

      for (let t = 0; t < this.tentacles.length; t++) {
        this.tentacles[t].rotation.x = Math.sin(time * 6 + t) * 0.25;
      }
      if (this.landingRing) {
        const ringScale = 0.75 + (1 - arc) * 0.55;
        this.landingRing.scale.setScalar(ringScale);
      }

      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);

      const horizDist = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const jellyWorldY = this.position.y + bounceY + 1.4;
      const vertDist = Math.abs(playerPos.y + 1.0 - jellyWorldY);
      const hitPlayer = horizDist < 1.55 && vertDist < 1.65;
      return {
        unfroze,
        hitPlayer,
        spotlightTriggeredNow: false,
        turretFiredNow: false,
        meteorDroppedNow: false,
      };
    }

    // =========================================================================
    // 2. LASER TURRET (Freezable for 5s, Ignores Cloaked Players!)
    // =========================================================================
    if (this.spec.kind === 'turret') {
      const dist = this.position.distanceTo(playerPos);
      const inRange = !cloakActive && dist < 52 && Math.abs(playerPos.y - this.position.y) < 12;

      if (this.turretHead) {
        if (inRange) {
          const aimPos = new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z);
          this.turretHead.lookAt(aimPos);
        } else {
          // Idle sweep when player is out of range OR cloaked!
          this.turretHead.rotation.set(0, Math.sin(time * 0.9 + this.bobSeed) * 1.1, 0);
        }
      }

      if (!inRange) {
        this.turretChargeTimer = 0;
        if (this.sightlineMesh) this.sightlineMesh.visible = false;
        this.eyeMat.emissive.set('#2cf4ff');
      } else {
        if (this.turretChargeTimer > 0) {
          this.turretChargeTimer -= scaledDt;
          const frac = Math.max(0, 1 - this.turretChargeTimer / 1.05);
          this.eyeMat.emissive.set(Math.sin(time * 36) > 0 ? '#ff2468' : '#ffcf33');
          if (this.sightlineMesh && this.sightlineMat) {
            this.sightlineMesh.visible = true;
            this.sightlineMesh.scale.set(1 + frac * 1.3, 1 + frac * 1.3, Math.min(48, dist));
            this.sightlineMat.opacity = 0.3 + frac * 0.55;
            this.sightlineMat.color.set(frac > 0.72 ? '#ffcf33' : '#ff2b78');
          }
          if (this.turretChargeTimer <= 0) {
            // Fire dodgeable neon laser bolt!
            const muzzle = new THREE.Vector3(this.position.x, this.position.y + 1.65, this.position.z);
            const target = new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z);
            const dir = target.sub(muzzle).normalize();
            spawnTurretBolt(muzzle.addScaledVector(dir, 1.5), dir);
            turretFiredNow = true;
            this.turretCooldown = this.spec.fireInterval ?? 2.35;
            if (this.sightlineMesh) this.sightlineMesh.visible = false;
          }
        } else {
          this.turretCooldown -= scaledDt;
          this.eyeMat.emissive.set('#ff3a5c');
          if (this.sightlineMesh) this.sightlineMesh.visible = false;
          if (this.turretCooldown <= 0) {
            this.turretChargeTimer = 1.05;
          }
        }
      }

      return {
        unfroze,
        hitPlayer: false,
        spotlightTriggeredNow: false,
        turretFiredNow,
        meteorDroppedNow: false,
      };
    }

    // =========================================================================
    // 3. METEOR DRONE (Hovering Rover Patrol Dropping Telegraphed Meteors!)
    // =========================================================================
    if (this.spec.kind === 'meteor-drone') {
      if (playerPos.z < goalZ + 18) {
        return {
          unfroze,
          hitPlayer: false,
          spotlightTriggeredNow: false,
          turretFiredNow: false,
          meteorDroppedNow: false,
        };
      }

      // Cruises ahead or slightly behind-overhead so it's visible ahead AND in Rear Cam!
      const desiredZ = playerPos.z - 22 + Math.sin(time * 0.9 + this.bobSeed) * 14;
      const desiredX =
        trackCenterXAtZ(desiredZ) +
        (this.spec.swoopOffsetX ?? 0) +
        Math.sin(time * 1.5 + this.bobSeed) * 7.5;

      this.position.x = THREE.MathUtils.lerp(this.position.x, desiredX, Math.min(1, scaledDt * 3.2));
      this.position.z = THREE.MathUtils.lerp(this.position.z, desiredZ, Math.min(1, scaledDt * 2.8));
      const hoverH = this.spec.hoverHeight ?? 8.5;
      const targetY = getFloorY(this.position.z) + hoverH + Math.sin(time * 3.8 + this.bobSeed) * 0.8;
      this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, scaledDt * 5));
      this.group.position.copy(this.position);
      this.group.lookAt(playerPos.x, this.position.y - 2, playerPos.z);

      this.meteorDropCooldown -= scaledDt;
      if (this.meteorDropCooldown <= 0) {
        this.meteorDropCooldown = this.spec.fireInterval ?? 2.35;
        // Drop telegraphed target ring along the track ahead of the player!
        const dropZ = Math.max(goalZ + 22, playerPos.z - 26 - (Math.abs(Math.sin(time * 3.7 + this.bobSeed)) * 18));
        const hw = Math.max(5, trackHalfWidthAtZ(dropZ) - 3.5);
        const laneOffset = Math.sin(time * 2.3 + this.bobSeed) * hw * 0.72;
        const dropX = trackCenterXAtZ(dropZ) + laneOffset;
        const dropY = getFloorY(dropZ);
        spawnMeteorDrop(new THREE.Vector3(dropX, dropY, dropZ));
        meteorDroppedNow = true;
      }

      return {
        unfroze,
        hitPlayer: false,
        spotlightTriggeredNow: false,
        turretFiredNow: false,
        meteorDroppedNow,
      };
    }

    // =========================================================================
    // 4. FLYING ALIEN DRONE (Levels 2, 5, 6, 7)
    // =========================================================================
    if (this.spec.kind === 'drone') {
      if (playerPos.z < goalZ + 12) {
        return {
          unfroze,
          hitPlayer: false,
          spotlightTriggeredNow: false,
          turretFiredNow: false,
          meteorDroppedNow: false,
        };
      }

      const distBehind = this.position.z - playerPos.z;
      if (distBehind > 46) {
        this.position.z = playerPos.z + 30;
      }

      const swoopPhase = Math.sin(time * 1.4 + this.bobSeed);
      const swoopAhead = swoopPhase > 0.65 && distBehind < 18;
      const targetZ = swoopAhead ? playerPos.z - 8 : playerPos.z + 2.2;
      const desiredOffset = (this.spec.swoopOffsetX ?? 0) + Math.sin(time * 1.9 + this.bobSeed) * 4.5;
      const targetX = trackCenterXAtZ(targetZ) + desiredOffset;

      const toX = targetX - this.position.x;
      const toZ = targetZ - this.position.z;
      const dist = Math.hypot(toX, toZ) || 1;
      const dynSpeed = distBehind > 22 ? this.spec.speed * 1.18 : this.spec.speed;

      this.position.x += (toX / dist) * dynSpeed * scaledDt;
      this.position.z += (toZ / dist) * dynSpeed * scaledDt;

      const center = trackCenterXAtZ(this.position.z);
      const hw = trackHalfWidthAtZ(this.position.z) - 1.4;
      this.position.x = THREE.MathUtils.clamp(this.position.x, center - hw, center + hw);

      const hoverH = this.spec.hoverHeight ?? 1.8;
      const targetY = getFloorY(this.position.z) + hoverH + Math.sin(time * 4.5 + this.bobSeed) * 0.45;
      this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, scaledDt * 6));
      this.group.position.copy(this.position);
      this.group.lookAt(playerPos.x, this.position.y, playerPos.z);

      const horizDist = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const vertDist = Math.abs(playerPos.y + 1.2 - (this.position.y + 1.2));
      const hitPlayer = horizDist < 2.05 && vertDist < 2.2;
      return {
        unfroze,
        hitPlayer,
        spotlightTriggeredNow: false,
        turretFiredNow: false,
        meteorDroppedNow: false,
      };
    }

    // =========================================================================
    // 5. CAVE / STATION SPOTLIGHT PATROL (Ignores Cloaked Players!)
    // =========================================================================
    if (this.spec.kind === 'cave-patrol') {
      const wasAlert = this.alertChaseTimer > 0;
      const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
      const vertDist = Math.abs(playerPos.y - this.position.y);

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
        !cloakActive &&
        !hiddenBehindPillar &&
        vertDist < 2.6 &&
        distToPlayer < 12.5 &&
        (dotFwd > 0.62 || distToPlayer < 3.6);

      if (spotted) {
        this.alertChaseTimer = 3.2;
        if (!wasAlert) spotlightTriggeredNow = true;
      } else if (this.alertChaseTimer > 0) {
        this.alertChaseTimer = Math.max(
          0,
          this.alertChaseTimer - scaledDt * (cloakActive || hiddenBehindPillar ? 3.2 : 1.0),
        );
      }

      const chasing = this.alertChaseTimer > 0 && !cloakActive;
      if (this.spotlightMat) {
        this.spotlightMat.color.set(chasing ? '#ff24a8' : '#38f8ff');
        this.spotlightMat.opacity = chasing ? 0.48 : 0.28;
      }
      this.eyeMat.emissive.set(chasing ? '#ff2478' : '#38f8ff');

      if (chasing) {
        const d = distToPlayer || 1;
        const chaseSpeed = this.spec.speed * 1.65;
        this.position.x += (toPX / d) * chaseSpeed * scaledDt;
        this.position.z += (toPZ / d) * chaseSpeed * scaledDt;
        const center = trackCenterXAtZ(this.position.z);
        const hw = trackHalfWidthAtZ(this.position.z) - 1.1;
        this.position.x = THREE.MathUtils.clamp(this.position.x, center - hw, center + hw);
        this.position.y = getFloorY(this.position.z);
        this.group.position.copy(this.position);
        this.group.lookAt(playerPos.x, this.position.y, playerPos.z);
      } else {
        const minX = this.spec.patrolMinX ?? -8;
        const maxX = this.spec.patrolMaxX ?? 8;
        this.position.x += this.patrolDir * this.spec.speed * scaledDt;
        if (this.position.x >= maxX) {
          this.position.x = maxX;
          this.patrolDir = -1;
        } else if (this.position.x <= minX) {
          this.position.x = minX;
          this.patrolDir = 1;
        }
        this.position.z = THREE.MathUtils.lerp(this.position.z, this.patrolHomeZ, Math.min(1, scaledDt * 2.2));
        this.position.y = getFloorY(this.position.z);
        this.group.position.copy(this.position);

        const sweepYaw = (this.patrolDir > 0 ? 0.42 : -0.42) + Math.sin(time * 1.7 + this.bobSeed) * 0.45;
        this.group.rotation.y = THREE.MathUtils.lerp(
          this.group.rotation.y,
          sweepYaw,
          Math.min(1, scaledDt * 5),
        );
      }

      this.bodyGroup.position.y = Math.abs(Math.sin(time * 6.5 + this.bobSeed)) * 0.3;
      if (this.leftArm) this.leftArm.rotation.z = 0.55 + Math.sin(time * 9 + this.bobSeed) * 0.35;
      if (this.rightArm) this.rightArm.rotation.z = -0.55 - Math.sin(time * 9 + this.bobSeed) * 0.35;

      const hitPlayer = !cloakActive && distToPlayer < 1.4 && vertDist < 2.2;
      return {
        unfroze,
        hitPlayer,
        spotlightTriggeredNow,
        turretFiredNow: false,
        meteorDroppedNow: false,
      };
    }

    // =========================================================================
    // 6. CLASSIC PATROL & CHASER / WAKEUP
    // =========================================================================
    if (this.spec.kind === 'patrol') {
      const minX = this.spec.patrolMinX ?? -7;
      const maxX = this.spec.patrolMaxX ?? 7;
      this.position.x += this.patrolDir * this.spec.speed * scaledDt;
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
        Math.min(1, scaledDt * 6),
      );
    } else {
      if (playerPos.z < goalZ + 12) {
        return {
          unfroze,
          hitPlayer: false,
          spotlightTriggeredNow: false,
          turretFiredNow: false,
          meteorDroppedNow: false,
        };
      }

      const distBehind = this.position.z - playerPos.z;
      if (distBehind > 44 && playerPos.z > goalZ + 50) {
        this.position.z = playerPos.z + 32;
      }

      const toX = playerPos.x - this.position.x;
      const toZ = playerPos.z - this.position.z;
      const dist = Math.hypot(toX, toZ) || 1;
      const dynamicSpeed = distBehind > 18 ? this.spec.speed * 1.12 : this.spec.speed;

      this.position.x += (toX / dist) * dynamicSpeed * scaledDt;
      this.position.z += (toZ / dist) * dynamicSpeed * scaledDt;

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

    if (!hitPlayer && !cloakActive && this.spec.kind === 'patrol' && vertDist < 1.6) {
      const spotX = this.position.x + Math.sin(this.group.rotation.y) * 3.8;
      const spotZ = this.position.z + Math.cos(this.group.rotation.y) * 3.8;
      const spotDist = Math.hypot(playerPos.x - spotX, playerPos.z - spotZ);
      if (spotDist < 2.05) {
        hitPlayer = true;
      }
    }

    return {
      unfroze,
      hitPlayer,
      spotlightTriggeredNow,
      turretFiredNow: false,
      meteorDroppedNow: false,
    };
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
      if (obs.height < 2.0) continue;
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

  private readonly projectileGroup = new THREE.Group();
  private readonly bolts: TurretBolt[] = [];
  private readonly meteors: FallingMeteor[] = [];

  private readonly boltGeo = new THREE.CylinderGeometry(0.18, 0.18, 2.2, 8);
  private readonly boltMat = new THREE.MeshBasicMaterial({ color: '#ff2f88' });
  private readonly meteorGeo = new THREE.DodecahedronGeometry(1.55, 0);
  private readonly meteorMat = new THREE.MeshStandardMaterial({
    color: '#ff6e26',
    emissive: '#ff2f14',
    emissiveIntensity: 1.6,
    flatShading: true,
    roughness: 0.35,
  });

  constructor(specs: AlienSpawnSpec[]) {
    this.boltGeo.rotateX(Math.PI * 0.5);
    specs.forEach((spec, i) => {
      const alien = new NeonAlien(spec, i);
      this.aliens.push(alien);
      this.group.add(alien.group);
    });
    this.group.add(this.projectileGroup);
  }

  public get activeMeteorCount(): number {
    return this.meteors.length;
  }

  public get activeBoltCount(): number {
    return this.bolts.length;
  }

  public clearProjectiles(): void {
    for (const b of this.bolts) {
      this.projectileGroup.remove(b.mesh);
    }
    this.bolts.length = 0;

    for (const m of this.meteors) {
      this.projectileGroup.remove(m.ringGroup);
      this.projectileGroup.remove(m.rockMesh);
    }
    this.meteors.length = 0;
  }

  public resetAll(): void {
    this.clearProjectiles();
    for (const a of this.aliens) {
      a.reset();
    }
  }

  public pushChasersBackForRespawn(spawnZ: number): void {
    this.clearProjectiles();
    for (const a of this.aliens) {
      a.pushBehindZ(spawnZ + 20);
    }
  }

  private spawnTurretBolt(origin: THREE.Vector3, dir: THREE.Vector3): void {
    const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.projectileGroup.add(mesh);
    this.bolts.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(32),
      life: 2.8,
    });
  }

  private spawnMeteorDrop(targetPos: THREE.Vector3): void {
    const radius = 4.2;
    const ringGroup = new THREE.Group();
    ringGroup.position.set(targetPos.x, targetPos.y + 0.14, targetPos.z);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.45, radius, 28),
      new THREE.MeshBasicMaterial({
        color: '#ff344e',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerRing.rotation.x = -Math.PI * 0.5;
    ringGroup.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.1, radius - 0.4, 24),
      new THREE.MeshBasicMaterial({
        color: '#ffbe2e',
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    innerRing.rotation.x = -Math.PI * 0.5;
    innerRing.scale.setScalar(0.15);
    ringGroup.add(innerRing);

    const rockMesh = new THREE.Mesh(this.meteorGeo, this.meteorMat);
    rockMesh.position.set(targetPos.x, targetPos.y + 42, targetPos.z);

    this.projectileGroup.add(ringGroup);
    this.projectileGroup.add(rockMesh);

    this.meteors.push({
      ringGroup,
      innerRing,
      rockMesh,
      targetPos: targetPos.clone(),
      timer: 0,
      warningDuration: 1.15,
      fallDuration: 0.48,
      impacted: false,
      radius,
    });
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
      const extraBonus =
        alien.spec.kind === 'drone' ||
        alien.spec.kind === 'meteor-drone' ||
        alien.spec.kind === 'turret'
          ? 1.15
          : 0.25;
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

  /**
   * Wide 3-beam cone target finder for Triple Freeze Wave power-up!
   */
  public findTripleFreezeTargets(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxRange = 64,
  ): NeonAlien[] {
    const hits: NeonAlien[] = [];
    for (const alien of this.aliens) {
      if (!alien.group.visible) continue;
      const center = alien.aimCenter;
      const toTarget = center.clone().sub(rayOrigin);
      const dist = toTarget.length();
      if (dist > maxRange || dist < 0.8) continue;
      const dirTo = toTarget.clone().divideScalar(dist);
      const dot = dirTo.dot(rayDir);
      // Generous ~32° half-angle fan (cos 32° ≈ 0.848)
      if (dot >= 0.82) {
        hits.push(alien);
      }
    }
    return hits;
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
    timeScale = 1.0,
    cloakActive = false,
  ): AlienUpdateResult {
    const scaledDt = dt * timeScale;
    let caughtPlayer = false;
    let caughtByAlien: NeonAlien | null = null;
    let hitByProjectile = false;
    let hitByMeteor = false;
    let unfrozeCount = 0;
    let spotlightTriggeredNow = false;
    let turretFiredNow = false;
    let meteorDroppedNow = false;
    const meteorImpactedPositions: THREE.Vector3[] = [];
    let closestChaserBehindDist = Infinity;
    let closestDangerDist = Infinity;
    let closestDroneBehindDist = Infinity;

    for (const alien of this.aliens) {
      const res = alien.update(
        dt,
        scaledDt,
        time,
        playerPos,
        getFloorY,
        trackHalfWidthAtZ,
        trackCenterXAtZ,
        obstacles,
        goalZ,
        cloakActive,
        (origin, dir) => this.spawnTurretBolt(origin, dir),
        (target) => this.spawnMeteorDrop(target),
      );
      if (res.unfroze) unfrozeCount += 1;
      if (res.spotlightTriggeredNow) spotlightTriggeredNow = true;
      if (res.turretFiredNow) turretFiredNow = true;
      if (res.meteorDroppedNow) meteorDroppedNow = true;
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
          (alien.spec.kind === 'drone' || alien.spec.kind === 'meteor-drone') &&
          alien.position.z > playerPos.z - 2 &&
          dist < closestDroneBehindDist
        ) {
          closestDroneBehindDist = dist;
        }
      }
    }

    // Update Turret Laser Bolts (slowed by Time-Slow!)
    const playerCenter = new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= scaledDt;
      b.pos.addScaledVector(b.vel, scaledDt);
      b.mesh.position.copy(b.pos);

      if (b.pos.distanceTo(playerCenter) < 1.55) {
        hitByProjectile = true;
        this.projectileGroup.remove(b.mesh);
        this.bolts.splice(i, 1);
        continue;
      }

      if (b.life <= 0) {
        this.projectileGroup.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }

    // Update Falling Meteors & Telegraphed Target Rings (slowed by Time-Slow!)
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.timer += scaledDt;
      const totalDur = m.warningDuration + m.fallDuration;

      if (m.timer < m.warningDuration) {
        const frac = m.timer / m.warningDuration;
        m.innerRing.scale.setScalar(0.15 + frac * 0.85);
        m.rockMesh.position.y = m.targetPos.y + THREE.MathUtils.lerp(46, 26, frac);
        m.rockMesh.rotation.x += scaledDt * 4;
        m.rockMesh.rotation.y += scaledDt * 5;
      } else if (m.timer < totalDur) {
        const f = (m.timer - m.warningDuration) / m.fallDuration;
        m.innerRing.scale.setScalar(1.0);
        m.rockMesh.position.y = m.targetPos.y + THREE.MathUtils.lerp(26, 1.0, f * f);
        m.rockMesh.rotation.x += scaledDt * 8;
        m.rockMesh.rotation.y += scaledDt * 9;
      } else {
        // Meteor Impact!
        meteorImpactedPositions.push(m.targetPos.clone());
        const dXZ = Math.hypot(playerPos.x - m.targetPos.x, playerPos.z - m.targetPos.z);
        const dY = Math.abs(playerPos.y - m.targetPos.y);
        if (dXZ < m.radius && dY < 3.6) {
          hitByMeteor = true;
        }
        this.projectileGroup.remove(m.ringGroup);
        this.projectileGroup.remove(m.rockMesh);
        this.meteors.splice(i, 1);
      }
    }

    return {
      caughtPlayer,
      caughtByAlien,
      hitByProjectile,
      hitByMeteor,
      unfrozeCount,
      spotlightTriggeredNow,
      turretFiredNow,
      meteorDroppedNow,
      meteorImpactedPositions,
      closestChaserBehindDist,
      closestDangerDist,
      closestDroneBehindDist,
    };
  }
}
