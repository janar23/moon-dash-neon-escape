import * as THREE from 'three';

export interface PlatformSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Surface Y at z = maxZ (start edge, closer to 0) */
  yStart: number;
  /** Surface Y at z = minZ (far edge, further along -Z) */
  yEnd: number;
  isTurbo?: boolean;
  isLaunchPad?: boolean;
  launchPower?: number;
}

export interface RockObstacle {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface PlayerUpdateEvents {
  jumped: boolean;
  jetpackActive: boolean;
  launchedOnPad: boolean;
  fellInCrater: boolean;
  hitFinishBarrier: boolean;
}

/**
 * First-person low-gravity astronaut controller.
 * Features floaty moon gravity, coyote time, jump buffering, jetpack with fuel,
 * speed boots boost, shield protection, and smooth ground/obstacle collision.
 */
export class PlayerController {
  public readonly position = new THREE.Vector3(0, 0, 0);
  public readonly velocity = new THREE.Vector3(0, 0, 0);
  public yaw = 0; // 0 looks straight down -Z
  public pitch = -0.04;

  public readonly eyeHeight = 1.75;
  public readonly radius = 0.62;

  public grounded = true;
  public jetpackFuel = 1.0; // 0..1
  public jetpackActive = false;

  // Power-ups & abilities
  public hasShield = false;
  public armorCharges = 0;
  public maxArmorCharges = 0;
  public invulnTimer = 0;
  public speedBoostTimer = 0;
  public manualBoostCooldown = 0;
  public freezeCooldown = 0;

  // Shop upgrade multipliers (set by MoonDashGame from progress.upgrades)
  public speedMult = 1.0;
  public jetpackCapacityMult = 1.0;
  public jetpackRegenMult = 1.0;

  // Responsive jump feel
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jetpackDelayTimer = 0;
  private fuelRegenDelay = 0;
  private walkBobPhase = 0;
  private lastPadBoostTime = -10;

  // Physics constants tuned for joyful kid-friendly moon low-gravity
  private readonly gravity = 14.2; // Floaty lunar feel!
  private readonly jumpVelocity = 9.4;
  private readonly baseSpeed = 12.2;
  private readonly boostSpeed = 18.6;
  private readonly turboStripSpeed = 20.5;
  private readonly jetpackAccel = 22.8;
  private readonly maxJetpackUpVel = 8.4;

  public applyUpgrades(
    armorLevel: number,
    jetpackCapacityMult: number,
    jetpackRegenMult: number,
    speedMult: number,
    refillArmor = false,
  ): void {
    this.maxArmorCharges = Math.max(0, armorLevel);
    this.jetpackCapacityMult = Math.max(1, jetpackCapacityMult);
    this.jetpackRegenMult = Math.max(1, jetpackRegenMult);
    this.speedMult = Math.max(1, speedMult);
    if (refillArmor) {
      this.armorCharges = this.maxArmorCharges;
    } else {
      this.armorCharges = Math.min(this.maxArmorCharges, this.armorCharges);
    }
  }

  public resetTo(spawn: THREE.Vector3, keepPowerups = false): void {
    this.position.copy(spawn);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.04;
    this.grounded = true;
    this.jetpackFuel = 1.0;
    this.jetpackActive = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jetpackDelayTimer = 0;
    this.invulnTimer = 1.25;
    this.armorCharges = this.maxArmorCharges;
    if (!keepPowerups) {
      this.hasShield = false;
      this.speedBoostTimer = 0;
      this.manualBoostCooldown = 0;
      this.freezeCooldown = 0;
    }
  }

  public queueJump(): void {
    this.jumpBufferTimer = 0.16;
  }

  public activateSpeedBoost(duration = 3.2, isPickup = false): boolean {
    if (isPickup) {
      this.speedBoostTimer = Math.max(this.speedBoostTimer, duration);
      this.manualBoostCooldown = 0;
      return true;
    }
    if (this.manualBoostCooldown <= 0) {
      this.speedBoostTimer = Math.max(this.speedBoostTimer, 2.4);
      this.manualBoostCooldown = 6.0;
      return true;
    }
    return false;
  }

  public canFireFreeze(): boolean {
    return this.freezeCooldown <= 0;
  }

  public consumeFreezeShot(): void {
    this.freezeCooldown = 0.72;
  }

  public update(
    dt: number,
    moveX: number,
    moveZ: number,
    lookX: number,
    lookY: number,
    jetpackHeld: boolean,
    surfaces: PlatformSurface[],
    obstacles: RockObstacle[],
    trackHalfWidthAtZ: (z: number) => number,
    time: number,
    trackCenterXAtZ: (z: number) => number = () => 0,
    getCraterKillY?: (z: number) => number,
    finishBarrierZ = -Infinity,
  ): PlayerUpdateEvents {
    const events: PlayerUpdateEvents = {
      jumped: false,
      jetpackActive: false,
      launchedOnPad: false,
      fellInCrater: false,
      hitFinishBarrier: false,
    };

    // Update look angles
    const sensitivity = 0.0024;
    this.yaw -= lookX * sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - lookY * sensitivity, -0.95, 1.05);

    // Tick timers
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    if (this.manualBoostCooldown > 0) {
      this.manualBoostCooldown = Math.max(0, this.manualBoostCooldown - dt);
    }
    if (this.freezeCooldown > 0) this.freezeCooldown = Math.max(0, this.freezeCooldown - dt);
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.jetpackDelayTimer > 0) {
      this.jetpackDelayTimer = Math.max(0, this.jetpackDelayTimer - dt);
    }
    if (this.fuelRegenDelay > 0) {
      this.fuelRegenDelay = Math.max(0, this.fuelRegenDelay - dt);
    }

    // Check surface directly underneath right now to see if on a turbo strip
    const currentSupport = this.findSupportSurface(this.position.x, this.position.z, this.position.y, surfaces);
    const onTurbo = this.grounded && Boolean(currentSupport?.surface.isTurbo);

    const targetSpeed =
      (onTurbo
        ? this.turboStripSpeed
        : this.speedBoostTimer > 0
          ? this.boostSpeed
          : this.baseSpeed) * this.speedMult;

    // World-space movement direction relative to yaw (yaw = 0 faces -Z)
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const wishX = forwardX * moveZ + rightX * moveX;
    const wishZ = forwardZ * moveZ + rightZ * moveX;

    const accel = this.grounded ? 14 : 7.5;
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, wishX * targetSpeed, Math.min(1, accel * dt));
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, wishZ * targetSpeed, Math.min(1, accel * dt));

    // Jump with Coyote Time & Jump Buffering
    if (this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      this.velocity.y = this.jumpVelocity;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jetpackDelayTimer = 0.16; // Small delay so tapping Space feels like a crisp jump before jetpack engages
      events.jumped = true;
    }

    // Low-Gravity Jetpack (hold Space in air or Shift anytime!)
    this.jetpackActive = false;
    if (jetpackHeld && this.jetpackFuel > 0.02 && (!this.grounded || this.jetpackDelayTimer <= 0)) {
      const wantsLift = !this.grounded && this.jetpackDelayTimer <= 0;
      if (wantsLift) {
        this.velocity.y = Math.min(
          this.maxJetpackUpVel,
          this.velocity.y + this.jetpackAccel * dt,
        );
        this.jetpackFuel = Math.max(0, this.jetpackFuel - (dt * 0.44) / this.jetpackCapacityMult);
        this.fuelRegenDelay = 0.32;
        this.jetpackActive = true;
        events.jetpackActive = true;
      }
    }

    // Recharge jetpack fuel fast when grounded, slow trickle in air after brief pause
    if (!this.jetpackActive) {
      if (this.grounded) {
        this.jetpackFuel = Math.min(1, this.jetpackFuel + dt * 0.68 * this.jetpackRegenMult);
      } else if (this.fuelRegenDelay <= 0) {
        this.jetpackFuel = Math.min(1, this.jetpackFuel + dt * 0.1 * this.jetpackRegenMult);
      }
    }

    // Gravity
    this.velocity.y -= this.gravity * dt;
    this.velocity.y = Math.max(this.velocity.y, -24);

    // Move horizontally first, resolve obstacles & neon guide rails
    const prevY = this.position.y;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // Soft side guide rails keep players safely inside the track corridor
    const centerX = trackCenterXAtZ(this.position.z);
    const halfW = trackHalfWidthAtZ(this.position.z) - this.radius;
    if (this.position.x < centerX - halfW) {
      this.position.x = centerX - halfW;
      if (this.velocity.x < 0) this.velocity.x = 0;
    } else if (this.position.x > centerX + halfW) {
      this.position.x = centerX + halfW;
      if (this.velocity.x > 0) this.velocity.x = 0;
    }

    // Back boundary behind Launch Pad
    if (this.position.z > 8.5) {
      this.position.z = 8.5;
      if (this.velocity.z > 0) this.velocity.z = 0;
    }

    // Solid End-of-Level Barrier clamp (player can NEVER zoom off past the finish!)
    if (Number.isFinite(finishBarrierZ) && this.position.z < finishBarrierZ + this.radius) {
      this.position.z = finishBarrierZ + this.radius;
      if (this.velocity.z < 0) {
        this.velocity.z = Math.max(0, -this.velocity.z * 0.25);
        events.hitFinishBarrier = true;
      }
    }

    // Rock obstacle push-out or jump-over landing
    let rockTopY = -Infinity;
    for (const rock of obstacles) {
      const dx = this.position.x - rock.x;
      const dz = this.position.z - rock.z;
      const dist = Math.hypot(dx, dz);
      const minDist = rock.radius + this.radius;
      if (dist < minDist) {
        const top = rock.y + rock.height;
        if (prevY >= top - 0.35) {
          // Player is high enough to stand on / clear the rock
          rockTopY = Math.max(rockTopY, top);
        } else {
          // Smooth radial push-out so kids don't get snagged
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          this.position.x = rock.x + nx * minDist;
          this.position.z = rock.z + nz * minDist;
        }
      }
    }

    // Move vertically and resolve ground / crater surfaces
    this.position.y += this.velocity.y * dt;

    const support = this.findSupportSurface(this.position.x, this.position.z, prevY, surfaces);
    const floorY = Math.max(support ? support.y : -Infinity, rockTopY);

    if (floorY > -900 && this.position.y <= floorY + 0.08 && this.velocity.y <= 0.6) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.grounded = true;
      this.coyoteTimer = 0.15;

      // Launch Pad auto-boost across wide craters!
      if (support?.surface.isLaunchPad && time - this.lastPadBoostTime > 0.6) {
        this.lastPadBoostTime = time;
        this.velocity.y = support.surface.launchPower ?? 12.6;
        this.velocity.z = Math.min(this.velocity.z, -16.5);
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jetpackFuel = Math.min(1, this.jetpackFuel + 0.35);
        events.launchedOnPad = true;
      }
    } else {
      if (this.grounded) {
        this.coyoteTimer = 0.15;
      }
      this.grounded = false;
    }

    // Fell into a glowing crater chasm?
    const craterKillY = getCraterKillY
      ? getCraterKillY(this.position.z)
      : this.position.z < -430
        ? -15.5
        : -7.5;
    if (this.position.y < craterKillY) {
      events.fellInCrater = true;
    }

    // Walk bob animation phase
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.grounded && horizSpeed > 0.8) {
      this.walkBobPhase += dt * horizSpeed * 0.72;
    }

    return events;
  }

  public syncCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const bobOffset = this.grounded && horizSpeed > 1.2 ? Math.sin(this.walkBobPhase) * 0.065 : 0;

    camera.position.set(
      this.position.x,
      this.position.y + this.eyeHeight + bobOffset,
      this.position.z,
    );
    camera.rotation.order = 'YXZ';
    camera.rotation.set(this.pitch, this.yaw, 0);

    // Dynamic FOV kick during speed boost or jetpack flight
    const targetFov = this.speedBoostTimer > 0 ? 84 : this.jetpackActive ? 79 : 74;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 8));
      camera.updateProjectionMatrix();
    }
  }

  private findSupportSurface(
    x: number,
    z: number,
    prevY: number,
    surfaces: PlatformSurface[],
  ): { surface: PlatformSurface; y: number } | null {
    let best: { surface: PlatformSurface; y: number } | null = null;
    for (const s of surfaces) {
      if (x >= s.minX - 0.35 && x <= s.maxX + 0.35 && z >= s.minZ - 0.35 && z <= s.maxZ + 0.35) {
        const span = Math.max(0.001, s.maxZ - s.minZ);
        const t = THREE.MathUtils.clamp((s.maxZ - z) / span, 0, 1);
        const y = THREE.MathUtils.lerp(s.yStart, s.yEnd, t);
        // Only land on surfaces below or slightly above feet (step-up allowance 0.65m)
        if (y <= prevY + 0.75) {
          if (!best || y > best.y) {
            best = { surface: s, y };
          }
        }
      }
    }
    return best;
  }
}
