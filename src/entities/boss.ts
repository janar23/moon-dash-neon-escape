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
