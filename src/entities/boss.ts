import * as THREE from 'three';

export interface BossShockwave {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  radius: number;
  maxRadius: number;
  speed: number;
  hitAlready: boolean;
}

export interface BossUpdateResult {
  caughtPlayer: boolean;
  hitByShockwave: boolean;
  stompNow: boolean;
  shockwaveSpawnedNow: boolean;
  weakSpotOpenedNow: boolean;
  unfrozeNow: boolean;
  distBehind: number;
  dangerAmount: number;
}

/**
 * Giant Neon Alien Boss for Level 4 — Mothership Escape.
 *
 * Towering ~9.5m articulated neon creature chasing behind the player (clearly visible
 * in the real-time Rear-View Mirror!) and swooping alongside the Rover Bridge in Phase 2.
 * Launches jumpable expanding ground shockwave rings and periodically exposes its glowing
 * cyan/gold Weak-Spot Core crystal for Freeze Ray stuns!
 */
export class GiantAlienBoss {
  public readonly group = new THREE.Group();
  public readonly shockwaveGroup = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 0, 22);

  public frozenTimer = 0;
  public weakSpotTimer = 0;
  public stunCount = 0;
  public active = true;

  private readonly bodyGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly coreCrystal: THREE.Mesh;
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly coreHalo: THREE.Mesh;
  private readonly iceCage: THREE.Group;
  private readonly hoverRings: THREE.Mesh[] = [];
  private readonly shockwaves: BossShockwave[] = [];

  private cycleTimer = 2.8;
  private slamTelegraphTimer = 0;
  private swoopSide = 1;

  constructor(startZ = 22) {
    this.position.set(0, 0, startZ);
    this.group.position.copy(this.position);

    const armorMat = new THREE.MeshStandardMaterial({
      color: '#5c14a8',
      emissive: '#3e0c80',
      emissiveIntensity: 0.78,
      roughness: 0.28,
    });
    const neonTrimMat = new THREE.MeshStandardMaterial({
      color: '#ff2fe6',
      emissive: '#ff12c8',
      emissiveIntensity: 1.55,
      roughness: 0.18,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffee33',
      emissiveIntensity: 2.1,
      roughness: 0.08,
    });
    const browMat = new THREE.MeshStandardMaterial({
      color: '#ff2468',
      emissive: '#ff1252',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });

    this.coreMat = new THREE.MeshStandardMaterial({
      color: '#7c4dff',
      emissive: '#451499',
      emissiveIntensity: 0.9,
      roughness: 0.12,
    });

    // Towering Armored Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 1.9, 4.4, 12), armorMat);
    torso.position.y = 4.2;
    this.bodyGroup.add(torso);

    // Glowing Neon Shoulder Pauldrons
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), neonTrimMat);
      shoulder.position.set(side * 3.1, 5.9, 0);
      this.bodyGroup.add(shoulder);
    }

    // Chest Weak-Spot Core Crystal (opens bright cyan/gold during Freeze-Stun window!)
    this.coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), this.coreMat);
    this.coreCrystal.position.set(0, 4.5, 2.15);
    this.bodyGroup.add(this.coreCrystal);

    this.coreHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.18, 10, 28),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.92 }),
    );
    this.coreHalo.position.set(0, 4.5, 2.25);
    this.coreHalo.visible = false;
    this.bodyGroup.add(this.coreHalo);

    // Massive Horned Alien Head with Angry Glowing Eyes & Eyebrows
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.15, 18, 16), armorMat);
    head.scale.set(1.12, 0.95, 1.0);
    head.position.y = 7.6;
    this.bodyGroup.add(head);

    const pupilMat = new THREE.MeshBasicMaterial({ color: '#0c0520' });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), eyeMat);
      eye.scale.set(1.1, 1.2, 0.65);
      eye.position.set(side * 0.9, 7.75, 1.78);
      this.bodyGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), pupilMat);
      pupil.position.set(side * 0.9, 7.72, 2.12);
      this.bodyGroup.add(pupil);

      // Angled fierce eyebrows!
      const brow = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.28, 0.35), browMat);
      brow.position.set(side * 0.92, 8.48, 1.92);
      brow.rotation.z = side * 0.34;
      this.bodyGroup.add(brow);

      // Giant glowing neon alien horns
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.3, 6), neonTrimMat);
      horn.position.set(side * 1.45, 9.6, -0.15);
      horn.rotation.z = -side * 0.35;
      this.bodyGroup.add(horn);
    }

    // Glowing Jagged Grin
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 0.4), neonTrimMat);
    jaw.position.set(0, 6.55, 1.95);
    this.bodyGroup.add(jaw);

    // Giant Articulated Arms + Massive Neon Fists!
    const armGeo = new THREE.CapsuleGeometry(0.58, 2.2, 6, 10);
    const fistGeo = new THREE.DodecahedronGeometry(1.18, 0);

    this.leftArmPivot.position.set(-3.4, 5.7, 0);
    const lArm = new THREE.Mesh(armGeo, armorMat);
    lArm.position.set(-0.35, -1.6, 0.5);
    lArm.rotation.x = -0.35;
    const lFist = new THREE.Mesh(fistGeo, neonTrimMat);
    lFist.position.set(-0.45, -3.2, 1.15);
    this.leftArmPivot.add(lArm, lFist);
    this.bodyGroup.add(this.leftArmPivot);

    this.rightArmPivot.position.set(3.4, 5.7, 0);
    const rArm = new THREE.Mesh(armGeo, armorMat);
    rArm.position.set(0.35, -1.6, 0.5);
    rArm.rotation.x = -0.35;
    const rFist = new THREE.Mesh(fistGeo, neonTrimMat);
    rFist.position.set(0.45, -3.2, 1.15);
    this.rightArmPivot.add(rArm, rFist);
    this.bodyGroup.add(this.rightArmPivot);

    // Twin Glowing Hover Thruster Rings
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.8 - i * 0.65, 0.22, 10, 28),
        new THREE.MeshBasicMaterial({ color: i === 0 ? '#ff2fe6' : '#2cf4ff' }),
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 1.1 - i * 0.65;
      this.bodyGroup.add(ring);
      this.hoverRings.push(ring);
    }

    // Bright boss point light so the Boss glows dramatically in the Rear-View Mirror!
    const bossLight = new THREE.PointLight('#ff3de8', 8, 42);
    bossLight.position.set(0, 6.5, 3.5);
    this.bodyGroup.add(bossLight);

    this.group.add(this.bodyGroup);

    // Massive Shimmering Ice Cage shown when Boss is Frozen/Stunned!
    this.iceCage = new THREE.Group();
    const iceBox = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 10.6, 7.6),
      new THREE.MeshStandardMaterial({
        color: '#8ffcff',
        emissive: '#1bd8ff',
        emissiveIntensity: 1.0,
        transparent: true,
        opacity: 0.52,
        roughness: 0.08,
      }),
    );
    iceBox.position.y = 5.3;
    this.iceCage.add(iceBox);

    const iceEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(8.6, 10.8, 7.8)),
      new THREE.LineBasicMaterial({ color: '#ffffff' }),
    );
    iceEdges.position.y = 5.3;
    this.iceCage.add(iceEdges);
    this.iceCage.visible = false;
    this.group.add(this.iceCage);
  }

  public get isFrozen(): boolean {
    return this.frozenTimer > 0;
  }

  public get isWeakSpotOpen(): boolean {
    return this.weakSpotTimer > 0 && this.frozenTimer <= 0;
  }

  public get aimCenter(): THREE.Vector3 {
    return new THREE.Vector3(this.position.x, this.position.y + 5.2, this.position.z);
  }

  public reset(startZ = 22): void {
    this.position.set(0, 0, startZ);
    this.group.position.copy(this.position);
    this.frozenTimer = 0;
    this.weakSpotTimer = 0;
    this.stunCount = 0;
    this.cycleTimer = 2.6;
    this.slamTelegraphTimer = 0;
    this.active = true;
    this.iceCage.visible = false;
    this.coreHalo.visible = false;
    this.clearShockwaves();
  }

  public pushBehindZ(safeBehindZ: number, floorY: number, centerX = 0): void {
    this.position.set(centerX, floorY, Math.max(this.position.z, safeBehindZ));
    this.group.position.copy(this.position);
    this.slamTelegraphTimer = 0;
    this.clearShockwaves();
  }

  public freezeStun(duration = 4.2): boolean {
    if (this.frozenTimer > 0) return false;
    this.frozenTimer = duration;
    this.weakSpotTimer = 0;
    this.slamTelegraphTimer = 0;
    this.stunCount += 1;
    this.iceCage.visible = true;
    this.coreHalo.visible = false;
    this.clearShockwaves();
    // Push boss cleanly back so player feels immediate breathing room!
    this.position.z += 16;
    this.group.position.copy(this.position);
    return true;
  }

  public checkFreezeRayHit(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    playerPos: THREE.Vector3,
    maxRange = 75,
  ): boolean {
    if (!this.active || this.frozenTimer > 0) return false;

    const center = this.aimCenter;
    const toBoss = center.clone().sub(rayOrigin);
    const dist = toBoss.length();
    if (dist > maxRange) return false;

    // 1. Direct aiming check (generous giant hitbox!)
    const forwardDot = toBoss.dot(rayDir);
    if (forwardDot > 0) {
      const closest = rayOrigin.clone().addScaledVector(rayDir, forwardDot);
      const perp = closest.distanceTo(center);
      const hitRad = 4.8 + dist * 0.085;
      if (perp <= hitRad) {
        return true;
      }
    }

    // 2. Smart Kid/Tablet Homing Lock when Weak-Spot Core is open & Boss is close!
    // Allows stunning the Boss reliably on tablet or while sprinting forward!
    if (this.isWeakSpotOpen && playerPos.distanceTo(this.position) <= 38) {
      return true;
    }

    return false;
  }

  private spawnShockwave(floorY: number): void {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.28, 10, 36),
      new THREE.MeshBasicMaterial({
        color: '#ff2fe6',
        transparent: true,
        opacity: 0.95,
      }),
    );
    mesh.rotation.x = Math.PI * 0.5;
    mesh.position.set(this.position.x, floorY + 0.45, this.position.z);
    this.shockwaveGroup.add(mesh);

    this.shockwaves.push({
      mesh,
      origin: new THREE.Vector3(this.position.x, floorY, this.position.z),
      radius: 1.5,
      maxRadius: 34,
      speed: 22,
      hitAlready: false,
    });
  }

  public clearShockwaves(): void {
    for (const sw of this.shockwaves) {
      this.shockwaveGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves.length = 0;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    roverMode: boolean,
    getFloorY: (z: number) => number,
    trackCenterXAtZ: (z: number) => number,
    goalZ: number,
  ): BossUpdateResult {
    let caughtPlayer = false;
    let hitByShockwave = false;
    let stompNow = false;
    let shockwaveSpawnedNow = false;
    let weakSpotOpenedNow = false;
    let unfrozeNow = false;

    // Stop chasing once player reaches Launch Rocket Bay
    if (playerPos.z <= goalZ + 14) {
      this.active = false;
      this.clearShockwaves();
      return {
        caughtPlayer: false,
        hitByShockwave: false,
        stompNow: false,
        shockwaveSpawnedNow: false,
        weakSpotOpenedNow: false,
        unfrozeNow: false,
        distBehind: 99,
        dangerAmount: 0,
      };
    }
    this.active = true;

    // Spin thruster rings
    for (let i = 0; i < this.hoverRings.length; i++) {
      this.hoverRings[i].rotation.z = time * (i === 0 ? 3.5 : -4.2);
    }

    // Update expanding shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.mesh.scale.set(sw.radius, sw.radius, 1);
      const frac = 1 - sw.radius / sw.maxRadius;
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, frac * 0.95);

      if (!sw.hitAlready) {
        const horizDist = Math.hypot(playerPos.x - sw.origin.x, playerPos.z - sw.origin.z);
        const onRing = Math.abs(horizDist - sw.radius) < 1.35;
        const lowEnoughToHit = playerPos.y < sw.origin.y + 0.95;
        if (onRing && lowEnoughToHit) {
          sw.hitAlready = true;
          hitByShockwave = true;
        }
      }

      if (sw.radius >= sw.maxRadius) {
        this.shockwaveGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Frozen state
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      if (this.frozenTimer <= 0) {
        this.frozenTimer = 0;
        this.iceCage.visible = false;
        this.iceCage.position.x = 0;
        this.bodyGroup.position.x = 0;
        this.cycleTimer = 3.2;
        unfrozeNow = true;
      } else {
        const shiver = this.frozenTimer < 0.75 ? Math.sin(time * 50) * 0.14 : 0;
        this.iceCage.position.x = shiver;
        this.bodyGroup.position.x = shiver * 0.6;
        return {
          caughtPlayer: false,
          hitByShockwave,
          stompNow: false,
          shockwaveSpawnedNow: false,
          weakSpotOpenedNow: false,
          unfrozeNow: false,
          distBehind: Math.max(0, this.position.z - playerPos.z),
          dangerAmount: 0.15,
        };
      }
    }

    this.bodyGroup.position.x = 0;

    // Attack & Weak-Spot Cycle
    if (this.slamTelegraphTimer > 0) {
      this.slamTelegraphTimer -= dt;
      // Raise both massive arms overhead to telegraph the Ground Shockwave Slam!
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.leftArmPivot.rotation.x,
        -2.5,
        Math.min(1, dt * 8),
      );
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.rightArmPivot.rotation.x,
        -2.5,
        Math.min(1, dt * 8),
      );

      if (this.slamTelegraphTimer <= 0) {
        // SLAM! Launch expanding floor shockwave + expose Weak-Spot Core!
        this.leftArmPivot.rotation.x = 0.65;
        this.rightArmPivot.rotation.x = 0.65;
        this.spawnShockwave(getFloorY(this.position.z));
        shockwaveSpawnedNow = true;
        this.weakSpotTimer = 4.8;
        weakSpotOpenedNow = true;
        this.swoopSide *= -1;
        this.cycleTimer = 7.4;
      }
    } else {
      this.cycleTimer -= dt;
      if (this.cycleTimer <= 0) {
        this.slamTelegraphTimer = 0.95;
        stompNow = true;
      }
      // Powerful running arm pump
      this.leftArmPivot.rotation.x = Math.sin(time * 5.2) * 0.7;
      this.rightArmPivot.rotation.x = -Math.sin(time * 5.2) * 0.7;
    }

    if (this.weakSpotTimer > 0) {
      this.weakSpotTimer = Math.max(0, this.weakSpotTimer - dt);
    }

    // Visual update of Weak-Spot Core Crystal
    const open = this.isWeakSpotOpen;
    this.coreHalo.visible = open;
    if (open) {
      const pulse = 1.0 + Math.sin(time * 14) * 0.18;
      this.coreCrystal.scale.setScalar(pulse * 1.25);
      this.coreCrystal.rotation.y = time * 4.5;
      this.coreHalo.rotation.z = -time * 3.5;
      this.coreMat.color.set('#ffe854');
      this.coreMat.emissive.set('#2cf4ff');
      this.coreMat.emissiveIntensity = 2.4;
    } else {
      this.coreCrystal.scale.setScalar(0.95);
      this.coreCrystal.rotation.y = time * 1.2;
      this.coreMat.color.set('#6d38cc');
      this.coreMat.emissive.set('#381082');
      this.coreMat.emissiveIntensity = 0.85;
    }

    // Movement: Dramatic chase right behind player (or swoop alongside in Rover Phase 2 during weak-spot!)
    const desiredBehind = roverMode ? (open ? -10 : 22) : 16.5;
    const targetZ = playerPos.z + desiredBehind;
    const center = trackCenterXAtZ(this.position.z);
    const sideOffset = roverMode && open ? this.swoopSide * 10.5 : Math.sin(time * 1.3) * 2.8;
    const targetX = center + sideOffset;

    const distBehind = this.position.z - playerPos.z;
    // Gentle rubber-band so Boss always stays thrillingly framed in the Rear-View Mirror!
    if (distBehind > 44) {
      this.position.z = playerPos.z + 34;
    }

    const chaseSpeed = roverMode ? 28.5 : 11.4;
    const toX = targetX - this.position.x;
    const toZ = targetZ - this.position.z;
    const dist = Math.hypot(toX, toZ) || 1;
    const step = Math.min(dist, chaseSpeed * dt);
    this.position.x += (toX / dist) * step;
    this.position.z += (toZ / dist) * step;

    const targetY = getFloorY(this.position.z);
    this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, dt * 6));
    this.bodyGroup.position.y = Math.abs(Math.sin(time * 5.2)) * 0.65;
    this.group.position.copy(this.position);
    this.group.lookAt(playerPos.x, this.position.y, playerPos.z);

    // Direct catch check (only if Boss really closes right onto player!)
    const horizToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    if (horizToPlayer < 3.4 && Math.abs(playerPos.y - this.position.y) < 3.5) {
      caughtPlayer = true;
    }

    const dangerAmount = THREE.MathUtils.clamp((26 - horizToPlayer) / 18, 0.12, 1);

    return {
      caughtPlayer,
      hitByShockwave,
      stompNow,
      shockwaveSpawnedNow,
      weakSpotOpenedNow,
      unfrozeNow,
      distBehind: Math.max(0, this.position.z - playerPos.z),
      dangerAmount,
    };
  }
}

interface BossMeteorDrop {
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

export interface MiniBossUnit {
  id: 'crimson-warden' | 'cobalt-mech';
  name: string;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  coreCrystal: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  coreHalo: THREE.Mesh;
  iceCage: THREE.Group;
  laserBeam: THREE.Mesh | null;
  hoverRing: THREE.Mesh;
  position: THREE.Vector3;
  flankSide: number;
  frozenTimer: number;
  weakSpotTimer: number;
  cycleTimer: number;
  telegraphTimer: number;
  aimCenter: THREE.Vector3;
}

export interface TwinBossUpdateResult {
  caughtPlayer: boolean;
  hitByHazard: boolean;
  roarNow: boolean;
  attackSpawnedNow: boolean;
  weakSpotOpenedNow: boolean;
  unfrozeNow: boolean;
  meteorImpactedPositions: THREE.Vector3[];
  distBehind: number;
  dangerAmount: number;
  anyWeakSpotOpen: boolean;
  frozenCount: number;
}

/**
 * Twin Mini-Bosses for Level 10 Phase 1 (On-Foot Neon Galaxy Citadel Gauntlet):
 *  - Crimson Laser Warden: Magenta-red armored boss with sweeping laser-arm telegraph + floor shockwave
 *  - Cobalt Meteor Mech: Electric-blue armored mech dropping telegraphed meteor target rings + shockwaves
 * Both flank side-by-side behind the player in the Rear-View Mirror and expose glowing Weak-Spot Cores!
 */
export class TwinMiniBossSquad {
  public readonly group = new THREE.Group();
  public readonly hazardGroup = new THREE.Group();
  public readonly units: MiniBossUnit[] = [];
  public active = true;
  public stunCount = 0;

  private readonly shockwaves: BossShockwave[] = [];
  private readonly meteors: BossMeteorDrop[] = [];

  constructor(startZ = 18) {
    this.units.push(this.createUnit('crimson-warden', 'Crimson Laser Warden', -1, startZ));
    this.units.push(this.createUnit('cobalt-mech', 'Cobalt Meteor Mech', 1, startZ + 3));
    for (const u of this.units) {
      this.group.add(u.group);
    }
  }

  private createUnit(
    id: 'crimson-warden' | 'cobalt-mech',
    name: string,
    flankSide: number,
    startZ: number,
  ): MiniBossUnit {
    const isCrimson = id === 'crimson-warden';
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const armorMat = new THREE.MeshStandardMaterial({
      color: isCrimson ? '#9e104c' : '#1246a8',
      emissive: isCrimson ? '#6b0834' : '#0b2c78',
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isCrimson ? '#ff3385' : '#2cf4ff',
      emissive: isCrimson ? '#ff1472' : '#10c4ff',
      emissiveIntensity: 1.65,
      roughness: 0.16,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: isCrimson ? '#ffdf4d' : '#6effe0',
      emissiveIntensity: 2.1,
      roughness: 0.08,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#8866ff',
      emissive: '#4d1cb8',
      emissiveIntensity: 0.9,
      roughness: 0.12,
    });

    // Agile ~6.5m Armored Mini-Boss Body
    const torso = new THREE.Mesh(
      isCrimson
        ? new THREE.CylinderGeometry(1.55, 1.15, 2.9, 10)
        : new THREE.BoxGeometry(2.8, 2.8, 2.2),
      armorMat,
    );
    torso.position.y = 3.0;
    bodyGroup.add(torso);

    // Distinct silhouette: Crimson Warden has sleek blade pauldrons; Cobalt Mech has twin meteor shoulder pods!
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(
        isCrimson
          ? new THREE.ConeGeometry(0.95, 2.0, 6)
          : new THREE.CylinderGeometry(0.68, 0.78, 1.7, 10),
        trimMat,
      );
      shoulder.position.set(side * 2.05, 4.35, 0);
      if (isCrimson) shoulder.rotation.z = -side * 0.48;
      bodyGroup.add(shoulder);
    }

    // Chest Weak-Spot Core Crystal
    const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), coreMat);
    coreCrystal.position.set(0, 3.15, 1.48);
    bodyGroup.add(coreCrystal);

    const coreHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.14, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe047', transparent: true, opacity: 0.95 }),
    );
    coreHalo.position.set(0, 3.15, 1.56);
    coreHalo.visible = false;
    bodyGroup.add(coreHalo);

    // Expressive Head / Visor
    const head = new THREE.Mesh(
      isCrimson ? new THREE.SphereGeometry(1.35, 16, 14) : new THREE.OctahedronGeometry(1.45, 1),
      armorMat,
    );
    head.position.y = 5.25;
    bodyGroup.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 0.5), eyeMat);
    visor.position.set(0, 5.3, 1.18);
    bodyGroup.add(visor);

    // Crest / Antennae
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.55, 6), trimMat);
    crest.position.set(0, 6.75, 0);
    bodyGroup.add(crest);

    // Articulated Arms
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-2.25, 3.9, 0);
    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.5, 6, 8), armorMat);
    lArm.position.set(-0.2, -1.0, 0.35);
    const lFist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), trimMat);
    lFist.position.set(-0.25, -2.05, 0.75);
    leftArmPivot.add(lArm, lFist);
    bodyGroup.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(2.25, 3.9, 0);
    const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.5, 6, 8), armorMat);
    rArm.position.set(0.2, -1.0, 0.35);
    const rFist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), trimMat);
    rFist.position.set(0.25, -2.05, 0.75);
    rightArmPivot.add(rArm, rFist);
    bodyGroup.add(rightArmPivot);

    // Sweeping Laser Beam Telegraph attached to Crimson Warden's right arm!
    let laserBeam: THREE.Mesh | null = null;
    if (isCrimson) {
      laserBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.34, 18, 10),
        new THREE.MeshBasicMaterial({
          color: '#ff2f88',
          transparent: true,
          opacity: 0.88,
        }),
      );
      laserBeam.rotation.x = Math.PI * 0.5;
      laserBeam.position.set(0.25, -2.0, 9.6);
      laserBeam.visible = false;
      rightArmPivot.add(laserBeam);
    }

    // Hover Thruster Ring
    const hoverRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.18, 8, 26),
      new THREE.MeshBasicMaterial({ color: isCrimson ? '#ff3385' : '#2cf4ff' }),
    );
    hoverRing.rotation.x = Math.PI * 0.5;
    hoverRing.position.y = 0.75;
    bodyGroup.add(hoverRing);

    const light = new THREE.PointLight(isCrimson ? '#ff2f88' : '#2cf4ff', 6, 30);
    light.position.set(0, 4.5, 2.2);
    bodyGroup.add(light);

    // Neon Ice Cage for Freeze-Stun!
    const iceCage = new THREE.Group();
    const iceBox = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 7.6, 5.2),
      new THREE.MeshStandardMaterial({
        color: '#8ffcff',
        emissive: '#1bd8ff',
        emissiveIntensity: 1.05,
        transparent: true,
        opacity: 0.54,
        roughness: 0.08,
      }),
    );
    iceBox.position.y = 3.8;
    iceCage.add(iceBox);
    const iceEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(5.75, 7.75, 5.35)),
      new THREE.LineBasicMaterial({ color: '#ffffff' }),
    );
    iceEdges.position.y = 3.8;
    iceCage.add(iceEdges);
    iceCage.visible = false;
    root.add(iceCage);

    const pos = new THREE.Vector3(flankSide * 4.5, 0, startZ);
    root.position.copy(pos);

    return {
      id,
      name,
      group: root,
      bodyGroup,
      leftArmPivot,
      rightArmPivot,
      coreCrystal,
      coreMat,
      coreHalo,
      iceCage,
      laserBeam,
      hoverRing,
      position: pos,
      flankSide,
      frozenTimer: 0,
      weakSpotTimer: 0,
      cycleTimer: isCrimson ? 2.1 : 4.1,
      telegraphTimer: 0,
      aimCenter: new THREE.Vector3(pos.x, pos.y + 3.4, pos.z),
    };
  }

  public get anyWeakSpotOpen(): boolean {
    return this.active && this.units.some((u) => u.weakSpotTimer > 0 && u.frozenTimer <= 0);
  }

  public get frozenCount(): number {
    return this.units.filter((u) => u.frozenTimer > 0).length;
  }

  public setActive(on: boolean): void {
    this.active = on;
    this.group.visible = on;
    if (!on) {
      this.clearHazards();
    }
  }

  public reset(startZ = 18): void {
    this.active = true;
    this.group.visible = true;
    this.stunCount = 0;
    this.clearHazards();
    this.units.forEach((u, idx) => {
      u.position.set(u.flankSide * 4.5, 0, startZ + idx * 3);
      u.group.position.copy(u.position);
      u.aimCenter.set(u.position.x, u.position.y + 3.4, u.position.z);
      u.frozenTimer = 0;
      u.weakSpotTimer = 0;
      u.telegraphTimer = 0;
      u.cycleTimer = idx === 0 ? 2.0 : 4.0;
      u.iceCage.visible = false;
      u.coreHalo.visible = false;
      if (u.laserBeam) u.laserBeam.visible = false;
    });
  }

  public pushBehindZ(safeBehindZ: number, floorY: number, centerX = 0): void {
    this.clearHazards();
    this.units.forEach((u, idx) => {
      u.position.set(centerX + u.flankSide * 4.4, floorY, Math.max(u.position.z, safeBehindZ + idx * 3));
      u.group.position.copy(u.position);
      u.telegraphTimer = 0;
      if (u.laserBeam) u.laserBeam.visible = false;
    });
  }

  public openWeakSpotsForQA(): void {
    for (const u of this.units) {
      u.frozenTimer = 0;
      u.iceCage.visible = false;
      u.weakSpotTimer = 5.5;
    }
  }

  public freezeUnit(unit: MiniBossUnit, duration = 4.2): boolean {
    if (unit.frozenTimer > 0) return false;
    unit.frozenTimer = duration;
    unit.weakSpotTimer = 0;
    unit.telegraphTimer = 0;
    unit.iceCage.visible = true;
    unit.coreHalo.visible = false;
    if (unit.laserBeam) unit.laserBeam.visible = false;
    unit.position.z += 15;
    unit.group.position.copy(unit.position);
    this.stunCount += 1;
    return true;
  }

  public checkFreezeRayHit(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    playerPos: THREE.Vector3,
    maxRange = 70,
  ): MiniBossUnit | null {
    if (!this.active) return null;

    let directBest: MiniBossUnit | null = null;
    let directBestScore = Infinity;

    for (const u of this.units) {
      if (u.frozenTimer > 0) continue;
      const toU = u.aimCenter.clone().sub(rayOrigin);
      const dist = toU.length();
      if (dist > maxRange) continue;
      const dot = toU.dot(rayDir);
      if (dot > 0) {
        const closest = rayOrigin.clone().addScaledVector(rayDir, dot);
        const perp = closest.distanceTo(u.aimCenter);
        const hitRad = 4.0 + dist * 0.085;
        if (perp <= hitRad) {
          const score = perp - (u.weakSpotTimer > 0 ? 2.5 : 0);
          if (score < directBestScore) {
            directBestScore = score;
            directBest = u;
          }
        }
      }
    }
    if (directBest) return directBest;

    // Smart Kid/Tablet Homing Lock when a Twin's Weak-Spot Core is open and nearby!
    let openNearest: MiniBossUnit | null = null;
    let openDist = Infinity;
    for (const u of this.units) {
      if (u.frozenTimer > 0 || u.weakSpotTimer <= 0) continue;
      const d = playerPos.distanceTo(u.position);
      if (d <= 40 && d < openDist) {
        openDist = d;
        openNearest = u;
      }
    }
    return openNearest;
  }

  public findTripleFreezeTargets(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    playerPos: THREE.Vector3,
    maxRange = 72,
  ): MiniBossUnit[] {
    if (!this.active) return [];
    const results: MiniBossUnit[] = [];
    for (const u of this.units) {
      if (u.frozenTimer > 0) continue;
      const d = playerPos.distanceTo(u.position);
      if (d > maxRange) continue;
      const toU = u.aimCenter.clone().sub(rayOrigin).normalize();
      if (toU.dot(rayDir) > 0.35 || (u.weakSpotTimer > 0 && d <= 44)) {
        results.push(u);
      }
    }
    return results;
  }

  private spawnShockwave(origin: THREE.Vector3, color: string): void {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.25, 10, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.94 }),
    );
    mesh.rotation.x = Math.PI * 0.5;
    mesh.position.set(origin.x, origin.y + 0.42, origin.z);
    this.hazardGroup.add(mesh);
    this.shockwaves.push({
      mesh,
      origin: origin.clone(),
      radius: 1.4,
      maxRadius: 28,
      speed: 20,
      hitAlready: false,
    });
  }

  private spawnMeteorDrop(targetPos: THREE.Vector3, color: string): void {
    const radius = 3.2;
    const ringGroup = new THREE.Group();
    ringGroup.position.set(targetPos.x, targetPos.y + 0.14, targetPos.z);

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.18, 8, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.94 }),
    );
    outer.rotation.x = Math.PI * 0.5;
    ringGroup.add(outer);

    const innerRing = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.92, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe047', transparent: true, opacity: 0.36 }),
    );
    innerRing.rotation.x = -Math.PI * 0.5;
    innerRing.scale.setScalar(0.15);
    ringGroup.add(innerRing);
    this.hazardGroup.add(ringGroup);

    const rockMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.25, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    rockMesh.position.set(targetPos.x, targetPos.y + 34, targetPos.z);
    this.hazardGroup.add(rockMesh);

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

  public clearHazards(): void {
    for (const sw of this.shockwaves) {
      this.hazardGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves.length = 0;

    for (const m of this.meteors) {
      this.hazardGroup.remove(m.ringGroup);
      this.hazardGroup.remove(m.rockMesh);
      m.rockMesh.geometry.dispose();
      (m.rockMesh.material as THREE.Material).dispose();
    }
    this.meteors.length = 0;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    getFloorY: (z: number) => number,
    trackCenterXAtZ: (z: number) => number,
  ): TwinBossUpdateResult {
    const res: TwinBossUpdateResult = {
      caughtPlayer: false,
      hitByHazard: false,
      roarNow: false,
      attackSpawnedNow: false,
      weakSpotOpenedNow: false,
      unfrozeNow: false,
      meteorImpactedPositions: [],
      distBehind: 99,
      dangerAmount: 0,
      anyWeakSpotOpen: false,
      frozenCount: 0,
    };
    if (!this.active) return res;

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.mesh.scale.set(sw.radius, sw.radius, 1);
      const frac = 1 - sw.radius / sw.maxRadius;
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, frac * 0.94);

      if (!sw.hitAlready) {
        const horizDist = Math.hypot(playerPos.x - sw.origin.x, playerPos.z - sw.origin.z);
        if (Math.abs(horizDist - sw.radius) < 1.25 && playerPos.y < sw.origin.y + 0.95) {
          sw.hitAlready = true;
          res.hitByHazard = true;
        }
      }
      if (sw.radius >= sw.maxRadius) {
        this.hazardGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Update falling meteors
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.timer += dt;
      const total = m.warningDuration + m.fallDuration;
      if (m.timer < m.warningDuration) {
        const frac = m.timer / m.warningDuration;
        m.innerRing.scale.setScalar(0.15 + frac * 0.85);
        m.rockMesh.position.y = m.targetPos.y + 34 - frac * 6;
        m.rockMesh.rotation.x += dt * 4;
        m.rockMesh.rotation.y += dt * 5;
      } else if (m.timer < total) {
        const fallFrac = (m.timer - m.warningDuration) / m.fallDuration;
        m.rockMesh.position.y = THREE.MathUtils.lerp(m.targetPos.y + 28, m.targetPos.y + 0.8, fallFrac);
        m.rockMesh.rotation.x += dt * 10;
      } else if (!m.impacted) {
        m.impacted = true;
        res.meteorImpactedPositions.push(m.targetPos.clone());
        const dXZ = Math.hypot(playerPos.x - m.targetPos.x, playerPos.z - m.targetPos.z);
        if (dXZ <= m.radius + 0.7 && Math.abs(playerPos.y - m.targetPos.y) < 2.6) {
          res.hitByHazard = true;
        }
        this.hazardGroup.remove(m.ringGroup);
        this.hazardGroup.remove(m.rockMesh);
        m.rockMesh.geometry.dispose();
        (m.rockMesh.material as THREE.Material).dispose();
        this.meteors.splice(i, 1);
      }
    }

    let minDistBehind = 99;
    let maxDanger = 0;

    for (const u of this.units) {
      u.hoverRing.rotation.z = time * (u.flankSide * 4.2);

      if (u.frozenTimer > 0) {
        u.frozenTimer -= dt;
        res.frozenCount += 1;
        if (u.frozenTimer <= 0) {
          u.frozenTimer = 0;
          u.iceCage.visible = false;
          u.iceCage.position.x = 0;
          u.bodyGroup.position.x = 0;
          u.cycleTimer = 2.8;
          res.unfrozeNow = true;
        } else {
          const shiver = u.frozenTimer < 0.75 ? Math.sin(time * 50) * 0.12 : 0;
          u.iceCage.position.x = shiver;
          u.bodyGroup.position.x = shiver * 0.6;
          minDistBehind = Math.min(minDistBehind, Math.max(0, u.position.z - playerPos.z));
          maxDanger = Math.max(maxDanger, 0.14);
          continue;
        }
      }

      u.bodyGroup.position.x = 0;

      // Attack / Telegraph / Weak-Spot Core cycle
      if (u.telegraphTimer > 0) {
        u.telegraphTimer -= dt;
        if (u.id === 'crimson-warden') {
          u.rightArmPivot.rotation.x = -1.25;
          u.rightArmPivot.rotation.y = Math.sin(time * 12) * 0.65;
          if (u.laserBeam) u.laserBeam.visible = true;
        } else {
          u.leftArmPivot.rotation.x = -2.3;
          u.rightArmPivot.rotation.x = -2.3;
        }

        if (u.telegraphTimer <= 0) {
          if (u.laserBeam) u.laserBeam.visible = false;
          u.rightArmPivot.rotation.y = 0;
          if (u.id === 'crimson-warden') {
            this.spawnShockwave(
              new THREE.Vector3(u.position.x, getFloorY(u.position.z), u.position.z),
              '#ff2f88',
            );
          } else {
            const dropZ = playerPos.z - 9.5;
            const dropX = THREE.MathUtils.clamp(
              playerPos.x + (Math.random() - 0.5) * 4,
              trackCenterXAtZ(dropZ) - 7.5,
              trackCenterXAtZ(dropZ) + 7.5,
            );
            this.spawnMeteorDrop(
              new THREE.Vector3(dropX, getFloorY(dropZ), dropZ),
              '#2cf4ff',
            );
            this.spawnShockwave(
              new THREE.Vector3(u.position.x, getFloorY(u.position.z), u.position.z),
              '#2cf4ff',
            );
          }
          res.attackSpawnedNow = true;
          u.weakSpotTimer = 4.6;
          res.weakSpotOpenedNow = true;
          u.cycleTimer = 6.6;
        }
      } else {
        u.cycleTimer -= dt;
        if (u.cycleTimer <= 0) {
          u.telegraphTimer = 0.95;
          res.roarNow = true;
        }
        u.leftArmPivot.rotation.x = Math.sin(time * 6.0 + u.flankSide) * 0.65;
        u.rightArmPivot.rotation.x = -Math.sin(time * 6.0 + u.flankSide) * 0.65;
        u.rightArmPivot.rotation.y = 0;
      }

      if (u.weakSpotTimer > 0) {
        u.weakSpotTimer = Math.max(0, u.weakSpotTimer - dt);
      }

      const open = u.weakSpotTimer > 0;
      if (open) res.anyWeakSpotOpen = true;
      u.coreHalo.visible = open;
      if (open) {
        const pulse = 1.05 + Math.sin(time * 15) * 0.2;
        u.coreCrystal.scale.setScalar(pulse * 1.28);
        u.coreCrystal.rotation.y = time * 5.0;
        u.coreHalo.rotation.z = -time * 4.0;
        u.coreMat.color.set('#ffe854');
        u.coreMat.emissive.set('#2cf4ff');
        u.coreMat.emissiveIntensity = 2.4;
      } else {
        u.coreCrystal.scale.setScalar(0.95);
        u.coreCrystal.rotation.y = time * 1.4;
        u.coreMat.color.set('#7a4cff');
        u.coreMat.emissive.set('#381082');
        u.coreMat.emissiveIntensity = 0.85;
      }

      // Flanking chase formation right behind the player!
      const desiredBehind = u.id === 'crimson-warden' ? 14.5 : 17.5;
      const targetZ = playerPos.z + desiredBehind;
      const center = trackCenterXAtZ(u.position.z);
      const targetX = center + u.flankSide * (4.4 + Math.sin(time * 1.9 + u.flankSide) * 1.6);

      if (u.position.z - playerPos.z > 40) {
        u.position.z = playerPos.z + 30;
      }

      const chaseSpeed = 12.2;
      const toX = targetX - u.position.x;
      const toZ = targetZ - u.position.z;
      const dist = Math.hypot(toX, toZ) || 1;
      const step = Math.min(dist, chaseSpeed * dt);
      u.position.x += (toX / dist) * step;
      u.position.z += (toZ / dist) * step;

      const targetY = getFloorY(u.position.z);
      u.position.y = THREE.MathUtils.lerp(u.position.y, targetY, Math.min(1, dt * 6));
      u.bodyGroup.position.y = Math.abs(Math.sin(time * 6.0 + u.flankSide)) * 0.55;
      u.group.position.copy(u.position);
      u.group.lookAt(playerPos.x, u.position.y, playerPos.z);
      u.aimCenter.set(u.position.x, u.position.y + 3.4, u.position.z);

      const horizToPlayer = Math.hypot(playerPos.x - u.position.x, playerPos.z - u.position.z);
      if (horizToPlayer < 2.6 && Math.abs(playerPos.y - u.position.y) < 3.0) {
        res.caughtPlayer = true;
      }
      minDistBehind = Math.min(minDistBehind, Math.max(0, u.position.z - playerPos.z));
      maxDanger = Math.max(maxDanger, THREE.MathUtils.clamp((24 - horizToPlayer) / 16, 0.14, 1));
    }

    res.distBehind = minDistBehind;
    res.dangerAmount = maxDanger;
    return res;
  }
}

export interface EmperorUpdateResult extends BossUpdateResult {
  meteorDroppedNow: boolean;
  meteorImpactedPositions: THREE.Vector3[];
}

/**
 * Towering Crowned Galaxy Emperor Boss for Level 10 Phase 2 (Hyper-Rover Escape Finale!).
 *
 * ~11.5m regal neon alien overlord featuring:
 *  - Gleaming Golden Crown + floating neon jewels
 *  - Orbiting Energy Shield Rings
 *  - Giant Shockwave Fists + Meteor Barrage drops
 *  - Pulsing Gold/Cyan Weak-Spot Core crystal for Freeze-Stuns!
 */
export class GalaxyEmperorBoss {
  public readonly group = new THREE.Group();
  public readonly hazardGroup = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 0, -295);

  public active = false;
  public frozenTimer = 0;
  public weakSpotTimer = 0;
  public stunCount = 0;

  private readonly bodyGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly coreCrystal: THREE.Mesh;
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly coreHalo: THREE.Mesh;
  private readonly iceCage: THREE.Group;
  private readonly shieldRings: THREE.Mesh[] = [];
  private readonly crownGroup = new THREE.Group();
  private readonly shockwaves: BossShockwave[] = [];
  private readonly meteors: BossMeteorDrop[] = [];

  private cycleTimer = 2.4;
  private slamTelegraphTimer = 0;
  private meteorCooldown = 3.2;
  private swoopSide = 1;

  constructor(startZ = -295) {
    this.position.set(0, 0, startZ);
    this.group.position.copy(this.position);
    this.group.visible = false;

    const royalMat = new THREE.MeshStandardMaterial({
      color: '#48108f',
      emissive: '#350a75',
      emissiveIntensity: 0.85,
      roughness: 0.24,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffe047',
      emissive: '#ffaa14',
      emissiveIntensity: 1.65,
      roughness: 0.16,
      metalness: 0.25,
    });
    const cyanTrimMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#10c4ff',
      emissiveIntensity: 1.6,
      roughness: 0.16,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffdf33',
      emissiveIntensity: 2.3,
      roughness: 0.06,
    });

    this.coreMat = new THREE.MeshStandardMaterial({
      color: '#ffd24d',
      emissive: '#8f4cff',
      emissiveIntensity: 1.0,
      roughness: 0.1,
    });

    // Massive Regal Emperor Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.2, 5.2, 12), royalMat);
    torso.position.y = 4.9;
    this.bodyGroup.add(torso);

    // Royal Gold Cape / Wing Mantle
    const mantle = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 5.4, 0.45),
      new THREE.MeshStandardMaterial({
        color: '#8818c4',
        emissive: '#ff2fe6',
        emissiveIntensity: 0.55,
        roughness: 0.35,
      }),
    );
    mantle.position.set(0, 5.1, -2.05);
    mantle.rotation.x = 0.18;
    this.bodyGroup.add(mantle);

    // Armored Golden Shoulder Pauldrons
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 0), goldMat);
      shoulder.position.set(side * 3.8, 6.8, 0);
      this.bodyGroup.add(shoulder);
    }

    // Pulsing Chest Weak-Spot Core Crystal
    this.coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), this.coreMat);
    this.coreCrystal.position.set(0, 5.2, 2.65);
    this.bodyGroup.add(this.coreCrystal);

    this.coreHalo = new THREE.Mesh(
      new THREE.TorusGeometry(2.25, 0.22, 10, 30),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.95 }),
    );
    this.coreHalo.position.set(0, 5.2, 2.75);
    this.coreHalo.visible = false;
    this.bodyGroup.add(this.coreHalo);

    // Towering Emperor Head + Fierce Glowing Eyes + Gleaming Golden Crown!
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 16), royalMat);
    head.scale.set(1.1, 0.98, 1.02);
    head.position.y = 8.9;
    this.bodyGroup.add(head);

    const pupilMat = new THREE.MeshBasicMaterial({ color: '#14052c' });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 12), eyeMat);
      eye.scale.set(1.15, 1.2, 0.65);
      eye.position.set(side * 1.0, 9.05, 2.02);
      this.bodyGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), pupilMat);
      pupil.position.set(side * 1.0, 9.02, 2.4);
      this.bodyGroup.add(pupil);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.4), goldMat);
      brow.position.set(side * 1.02, 9.85, 2.15);
      brow.rotation.z = side * 0.34;
      this.bodyGroup.add(brow);
    }

    // Gleaming 5-Point Golden Crown with Neon Gems!
    this.crownGroup.position.set(0, 10.7, 0);
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.95, 0.9, 16), goldMat);
    this.crownGroup.add(crownBand);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 6), goldMat);
      spike.position.set(Math.sin(a) * 1.75, 1.35, Math.cos(a) * 1.75);
      this.crownGroup.add(spike);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        i % 2 === 0 ? cyanTrimMat : new THREE.MeshBasicMaterial({ color: '#ff3de8' }),
      );
      gem.position.set(Math.sin(a) * 2.08, 0.1, Math.cos(a) * 2.08);
      this.crownGroup.add(gem);
    }
    this.bodyGroup.add(this.crownGroup);

    // Giant Articulated Shockwave Arms & Golden Fists
    const armGeo = new THREE.CapsuleGeometry(0.68, 2.5, 6, 10);
    const fistGeo = new THREE.DodecahedronGeometry(1.42, 0);

    this.leftArmPivot.position.set(-4.1, 6.6, 0);
    const lArm = new THREE.Mesh(armGeo, royalMat);
    lArm.position.set(-0.4, -1.8, 0.55);
    lArm.rotation.x = -0.35;
    const lFist = new THREE.Mesh(fistGeo, goldMat);
    lFist.position.set(-0.55, -3.6, 1.25);
    this.leftArmPivot.add(lArm, lFist);
    this.bodyGroup.add(this.leftArmPivot);

    this.rightArmPivot.position.set(4.1, 6.6, 0);
    const rArm = new THREE.Mesh(armGeo, royalMat);
    rArm.position.set(0.4, -1.8, 0.55);
    rArm.rotation.x = -0.35;
    const rFist = new THREE.Mesh(fistGeo, goldMat);
    rFist.position.set(0.55, -3.6, 1.25);
    this.rightArmPivot.add(rArm, rFist);
    this.bodyGroup.add(this.rightArmPivot);

    // Orbiting Energy Shield Rings!
    const ringColors = ['#ffe047', '#2cf4ff', '#ff3de8'];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.6 + i * 0.75, 0.22, 10, 36),
        new THREE.MeshBasicMaterial({
          color: ringColors[i],
          transparent: true,
          opacity: 0.85,
        }),
      );
      ring.position.y = 5.4;
      ring.rotation.x = Math.PI * (0.32 + i * 0.18);
      ring.rotation.y = i * 0.7;
      this.bodyGroup.add(ring);
      this.shieldRings.push(ring);
    }

    const emperorLight = new THREE.PointLight('#ffe047', 10, 56);
    emperorLight.position.set(0, 8.5, 4.0);
    this.bodyGroup.add(emperorLight);

    this.group.add(this.bodyGroup);

    // Massive Shimmering Ice Cage when Frozen!
    this.iceCage = new THREE.Group();
    const iceBox = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 13.0, 9.0),
      new THREE.MeshStandardMaterial({
        color: '#8ffcff',
        emissive: '#1bd8ff',
        emissiveIntensity: 1.05,
        transparent: true,
        opacity: 0.52,
        roughness: 0.08,
      }),
    );
    iceBox.position.y = 6.5;
    this.iceCage.add(iceBox);
    const iceEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(10.4, 13.2, 9.2)),
      new THREE.LineBasicMaterial({ color: '#ffffff' }),
    );
    iceEdges.position.y = 6.5;
    this.iceCage.add(iceEdges);
    this.iceCage.visible = false;
    this.group.add(this.iceCage);
  }

  public get isFrozen(): boolean {
    return this.frozenTimer > 0;
  }

  public get isWeakSpotOpen(): boolean {
    return this.active && this.weakSpotTimer > 0 && this.frozenTimer <= 0;
  }

  public get aimCenter(): THREE.Vector3 {
    return new THREE.Vector3(this.position.x, this.position.y + 6.0, this.position.z);
  }

  public activateAt(z: number, floorY: number, centerX = 0): void {
    this.active = true;
    this.group.visible = true;
    this.position.set(centerX, floorY, z);
    this.group.position.copy(this.position);
    this.frozenTimer = 0;
    this.weakSpotTimer = 0;
    this.cycleTimer = 2.0;
    this.slamTelegraphTimer = 0;
    this.meteorCooldown = 3.0;
    this.iceCage.visible = false;
    this.coreHalo.visible = false;
    this.clearHazards();
  }

  public reset(startZ = -295): void {
    this.active = false;
    this.group.visible = false;
    this.position.set(0, 0, startZ);
    this.group.position.copy(this.position);
    this.frozenTimer = 0;
    this.weakSpotTimer = 0;
    this.stunCount = 0;
    this.cycleTimer = 2.2;
    this.slamTelegraphTimer = 0;
    this.meteorCooldown = 3.0;
    this.iceCage.visible = false;
    this.coreHalo.visible = false;
    this.clearHazards();
  }

  public pushBehindZ(safeBehindZ: number, floorY: number, centerX = 0): void {
    this.position.set(centerX, floorY, Math.max(this.position.z, safeBehindZ));
    this.group.position.copy(this.position);
    this.slamTelegraphTimer = 0;
    this.clearHazards();
  }

  public freezeStun(duration = 4.5): boolean {
    if (!this.active || this.frozenTimer > 0) return false;
    this.frozenTimer = duration;
    this.weakSpotTimer = 0;
    this.slamTelegraphTimer = 0;
    this.stunCount += 1;
    this.iceCage.visible = true;
    this.coreHalo.visible = false;
    this.clearHazards();
    this.position.z += 22;
    this.group.position.copy(this.position);
    return true;
  }

  public checkFreezeRayHit(
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    playerPos: THREE.Vector3,
    maxRange = 88,
  ): boolean {
    if (!this.active || this.frozenTimer > 0) return false;
    const center = this.aimCenter;
    const toBoss = center.clone().sub(rayOrigin);
    const dist = toBoss.length();
    if (dist > maxRange) return false;

    const forwardDot = toBoss.dot(rayDir);
    if (forwardDot > 0) {
      const closest = rayOrigin.clone().addScaledVector(rayDir, forwardDot);
      const perp = closest.distanceTo(center);
      const hitRad = 5.6 + dist * 0.095;
      if (perp <= hitRad) return true;
    }

    // Generous kid/tablet homing lock when Emperor's Weak-Spot Core is open!
    if (this.isWeakSpotOpen && playerPos.distanceTo(this.position) <= 48) {
      return true;
    }
    return false;
  }

  private spawnShockwave(floorY: number): void {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.34, 10, 40),
      new THREE.MeshBasicMaterial({
        color: '#ffe047',
        transparent: true,
        opacity: 0.96,
      }),
    );
    mesh.rotation.x = Math.PI * 0.5;
    mesh.position.set(this.position.x, floorY + 0.5, this.position.z);
    this.hazardGroup.add(mesh);
    this.shockwaves.push({
      mesh,
      origin: new THREE.Vector3(this.position.x, floorY, this.position.z),
      radius: 1.8,
      maxRadius: 42,
      speed: 25,
      hitAlready: false,
    });
  }

  private spawnMeteorDrop(targetPos: THREE.Vector3): void {
    const radius = 3.5;
    const ringGroup = new THREE.Group();
    ringGroup.position.set(targetPos.x, targetPos.y + 0.16, targetPos.z);

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.22, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#ff3de8', transparent: true, opacity: 0.95 }),
    );
    outer.rotation.x = Math.PI * 0.5;
    ringGroup.add(outer);

    const innerRing = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.92, 24),
      new THREE.MeshBasicMaterial({ color: '#ffe047', transparent: true, opacity: 0.38 }),
    );
    innerRing.rotation.x = -Math.PI * 0.5;
    innerRing.scale.setScalar(0.15);
    ringGroup.add(innerRing);
    this.hazardGroup.add(ringGroup);

    const rockMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.45, 0),
      new THREE.MeshStandardMaterial({
        color: '#ffe047',
        emissive: '#ff42b0',
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    rockMesh.position.set(targetPos.x, targetPos.y + 38, targetPos.z);
    this.hazardGroup.add(rockMesh);

    this.meteors.push({
      ringGroup,
      innerRing,
      rockMesh,
      targetPos: targetPos.clone(),
      timer: 0,
      warningDuration: 1.25,
      fallDuration: 0.5,
      impacted: false,
      radius,
    });
  }

  public clearHazards(): void {
    for (const sw of this.shockwaves) {
      this.hazardGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves.length = 0;

    for (const m of this.meteors) {
      this.hazardGroup.remove(m.ringGroup);
      this.hazardGroup.remove(m.rockMesh);
      m.rockMesh.geometry.dispose();
      (m.rockMesh.material as THREE.Material).dispose();
    }
    this.meteors.length = 0;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    getFloorY: (z: number) => number,
    trackCenterXAtZ: (z: number) => number,
    goalZ: number,
  ): EmperorUpdateResult {
    const result: EmperorUpdateResult = {
      caughtPlayer: false,
      hitByShockwave: false,
      stompNow: false,
      shockwaveSpawnedNow: false,
      weakSpotOpenedNow: false,
      unfrozeNow: false,
      meteorDroppedNow: false,
      meteorImpactedPositions: [],
      distBehind: 99,
      dangerAmount: 0,
    };

    if (!this.active) return result;

    // Stop chasing once player enters Golden Escape Rocket Bay!
    if (playerPos.z <= goalZ + 16) {
      this.active = false;
      this.clearHazards();
      return result;
    }

    // Spin orbiting energy shield rings & crown shimmer
    for (let i = 0; i < this.shieldRings.length; i++) {
      this.shieldRings[i].rotation.z = time * (i % 2 === 0 ? 2.4 : -2.9);
      this.shieldRings[i].rotation.y = time * (0.9 + i * 0.45);
    }
    this.crownGroup.position.y = 10.7 + Math.sin(time * 4.5) * 0.14;

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.mesh.scale.set(sw.radius, sw.radius, 1);
      const frac = 1 - sw.radius / sw.maxRadius;
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, frac * 0.96);

      if (!sw.hitAlready) {
        const horizDist = Math.hypot(playerPos.x - sw.origin.x, playerPos.z - sw.origin.z);
        if (Math.abs(horizDist - sw.radius) < 1.45 && playerPos.y < sw.origin.y + 1.05) {
          sw.hitAlready = true;
          result.hitByShockwave = true;
        }
      }
      if (sw.radius >= sw.maxRadius) {
        this.hazardGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Update meteor barrage drops
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.timer += dt;
      const total = m.warningDuration + m.fallDuration;
      if (m.timer < m.warningDuration) {
        const frac = m.timer / m.warningDuration;
        m.innerRing.scale.setScalar(0.15 + frac * 0.85);
        m.rockMesh.position.y = m.targetPos.y + 38 - frac * 7;
        m.rockMesh.rotation.x += dt * 4.5;
        m.rockMesh.rotation.y += dt * 5.2;
      } else if (m.timer < total) {
        const fallFrac = (m.timer - m.warningDuration) / m.fallDuration;
        m.rockMesh.position.y = THREE.MathUtils.lerp(m.targetPos.y + 31, m.targetPos.y + 0.9, fallFrac);
        m.rockMesh.rotation.x += dt * 11;
      } else if (!m.impacted) {
        m.impacted = true;
        result.meteorImpactedPositions.push(m.targetPos.clone());
        const dXZ = Math.hypot(playerPos.x - m.targetPos.x, playerPos.z - m.targetPos.z);
        if (dXZ <= m.radius + 0.8 && Math.abs(playerPos.y - m.targetPos.y) < 2.8) {
          result.hitByShockwave = true;
        }
        this.hazardGroup.remove(m.ringGroup);
        this.hazardGroup.remove(m.rockMesh);
        m.rockMesh.geometry.dispose();
        (m.rockMesh.material as THREE.Material).dispose();
        this.meteors.splice(i, 1);
      }
    }

    // Frozen state!
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      if (this.frozenTimer <= 0) {
        this.frozenTimer = 0;
        this.iceCage.visible = false;
        this.iceCage.position.x = 0;
        this.bodyGroup.position.x = 0;
        this.cycleTimer = 2.6;
        result.unfrozeNow = true;
      } else {
        const shiver = this.frozenTimer < 0.8 ? Math.sin(time * 52) * 0.16 : 0;
        this.iceCage.position.x = shiver;
        this.bodyGroup.position.x = shiver * 0.6;
        result.distBehind = Math.max(0, this.position.z - playerPos.z);
        result.dangerAmount = 0.16;
        return result;
      }
    }

    this.bodyGroup.position.x = 0;

    // Periodic Meteor Barrage ahead of the Hyper-Rover!
    this.meteorCooldown -= dt;
    if (this.meteorCooldown <= 0 && playerPos.z > goalZ + 55) {
      this.meteorCooldown = 4.2;
      const dropZ1 = playerPos.z - 34;
      const dropZ2 = playerPos.z - 46;
      const cx1 = trackCenterXAtZ(dropZ1);
      const cx2 = trackCenterXAtZ(dropZ2);
      this.spawnMeteorDrop(new THREE.Vector3(cx1 - 5.5, getFloorY(dropZ1), dropZ1));
      this.spawnMeteorDrop(new THREE.Vector3(cx2 + 5.5, getFloorY(dropZ2), dropZ2));
      result.meteorDroppedNow = true;
    }

    // Shockwave Slam & Weak-Spot Core cycle
    if (this.slamTelegraphTimer > 0) {
      this.slamTelegraphTimer -= dt;
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.leftArmPivot.rotation.x,
        -2.6,
        Math.min(1, dt * 8),
      );
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.rightArmPivot.rotation.x,
        -2.6,
        Math.min(1, dt * 8),
      );
      if (this.slamTelegraphTimer <= 0) {
        this.leftArmPivot.rotation.x = 0.7;
        this.rightArmPivot.rotation.x = 0.7;
        this.spawnShockwave(getFloorY(this.position.z));
        result.shockwaveSpawnedNow = true;
        this.weakSpotTimer = 5.2;
        result.weakSpotOpenedNow = true;
        this.swoopSide *= -1;
        this.cycleTimer = 6.8;
      }
    } else {
      this.cycleTimer -= dt;
      if (this.cycleTimer <= 0) {
        this.slamTelegraphTimer = 0.95;
        result.stompNow = true;
      }
      this.leftArmPivot.rotation.x = Math.sin(time * 5.0) * 0.7;
      this.rightArmPivot.rotation.x = -Math.sin(time * 5.0) * 0.7;
    }

    if (this.weakSpotTimer > 0) {
      this.weakSpotTimer = Math.max(0, this.weakSpotTimer - dt);
    }

    // Update Weak-Spot Core Crystal visuals
    const open = this.isWeakSpotOpen;
    this.coreHalo.visible = open;
    if (open) {
      const pulse = 1.05 + Math.sin(time * 15) * 0.2;
      this.coreCrystal.scale.setScalar(pulse * 1.32);
      this.coreCrystal.rotation.y = time * 4.8;
      this.coreHalo.rotation.z = -time * 3.8;
      this.coreMat.color.set('#ffe854');
      this.coreMat.emissive.set('#2cf4ff');
      this.coreMat.emissiveIntensity = 2.6;
    } else {
      this.coreCrystal.scale.setScalar(0.96);
      this.coreCrystal.rotation.y = time * 1.4;
      this.coreMat.color.set('#9e52ff');
      this.coreMat.emissive.set('#5514a8');
      this.coreMat.emissiveIntensity = 0.95;
    }

    // Relentless Hyper-Rover chase + dramatic flank swoop when Core opens!
    const desiredBehind = open ? -12 : 24;
    const targetZ = playerPos.z + desiredBehind;
    const center = trackCenterXAtZ(this.position.z);
    const sideOffset = open ? this.swoopSide * 11.5 : Math.sin(time * 1.4) * 3.2;
    const targetX = center + sideOffset;

    if (this.position.z - playerPos.z > 48) {
      this.position.z = playerPos.z + 36;
    }

    const chaseSpeed = 30.5;
    const toX = targetX - this.position.x;
    const toZ = targetZ - this.position.z;
    const dist = Math.hypot(toX, toZ) || 1;
    const step = Math.min(dist, chaseSpeed * dt);
    this.position.x += (toX / dist) * step;
    this.position.z += (toZ / dist) * step;

    const targetY = getFloorY(this.position.z);
    this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, dt * 6));
    this.bodyGroup.position.y = Math.abs(Math.sin(time * 4.8)) * 0.72;
    this.group.position.copy(this.position);
    this.group.lookAt(playerPos.x, this.position.y, playerPos.z);

    const horizToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    if (horizToPlayer < 3.6 && Math.abs(playerPos.y - this.position.y) < 3.8) {
      result.caughtPlayer = true;
    }

    result.distBehind = Math.max(0, this.position.z - playerPos.z);
    result.dangerAmount = THREE.MathUtils.clamp((28 - horizToPlayer) / 18, 0.14, 1);
    return result;
  }
}
