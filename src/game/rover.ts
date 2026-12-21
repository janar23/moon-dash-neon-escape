import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from './player';

export interface RoverUpdateEvents {
  jumped: boolean;
  launchedOnRamp: boolean;
  hitTurboPad: boolean;
  driftBoostPopped: boolean;
  drifting: boolean;
  fellInFissure: boolean;
  hitFinishBarrier: boolean;
}

/**
 * Kid-friendly Drift Moon Rover Physics Controller.
 *
 * Controls:
 *  - W / Up (or joystick up): Throttle forward
 *  - S / Down (or joystick down): Brake & Manual Reverse
 *  - A / D / Left / Right (or joystick X): Responsive steering
 *  - Shift (or Touch DRIFT) + steer while moving forward: Power-Slide Drift!
 *    Builds glowing Drift Boost meter + tire sparks; releasing pops a mini turbo surge!
 *  - Space (or Touch JUMP): Ramp / gap jump
 *  - B (or Touch BOOST): Manual Speed Boost
 *  - Left Click / F (or Touch FREEZE): Freeze Ray aimed out the windshield
 */
export class RoverController {
  public readonly position = new THREE.Vector3(0, 0, 0);
  public readonly velocity = new THREE.Vector3(0, 0, 0);

  /** Driving heading angle (0 looks straight down -Z) */
  public headingYaw = 0;
  /** Gentle camera glance offset (mouse/touch look), auto-recenters smoothly */
  public lookOffsetYaw = 0;
  public pitch = -0.05;
  public cameraRoll = 0;

  public readonly eyeHeight = 2.0;
  public readonly radius = 1.25;

  public grounded = true;
  public forwardSpeed = 0; // signed m/s (+ forward, - reverse)
  public driftCharge = 0; // 0..1
  public isDrifting = false;
  public driftDir = 0; // -1 left, +1 right, 0 none
  public driftSlipAngle = 0; // visual/velocity slip angle in rad

  // Shared ability & power-up state (mirrors PlayerController for clean game.ts integration)
  public hasShield = false;
  public armorCharges = 0;
  public maxArmorCharges = 0;
  public invulnTimer = 0;
  public speedBoostTimer = 0;
  public manualBoostCooldown = 0;
  public freezeCooldown = 0;
  public speedMult = 1.0;

  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private lastRampTime = -10;
  private lastTurboTime = -10;
  private wasOnTurbo = false;

  // Tuned arcade lunar-drift physics constants (snappy, responsive, never spinny!)
  private readonly gravity = 17.5;
  private readonly jumpVelocity = 11.2;
  private readonly maxForwardSpeed = 29.5;
  private readonly maxReverseSpeed = 14.0;
  private readonly boostTopSpeed = 41.0;
  private readonly forwardAccel = 26.0;
  private readonly reverseAccel = 24.0;
  private readonly coastDrag = 11.5;

  public get yaw(): number {
    return this.headingYaw + this.lookOffsetYaw;
  }

  public get speedKmh(): number {
    return this.forwardSpeed * 3.6;
  }

  public get isReversing(): boolean {
    return this.forwardSpeed < -0.6;
  }

  public applyUpgrades(armorLevel: number, speedMult: number, refillArmor = false): void {
    this.maxArmorCharges = Math.max(0, armorLevel);
    this.speedMult = Math.max(1, speedMult);
    if (refillArmor) {
      this.armorCharges = this.maxArmorCharges;
    } else {
      this.armorCharges = Math.min(this.maxArmorCharges, this.armorCharges);
    }
  }

  public resetTo(spawn: THREE.Vector3, initialHeadingYaw = 0, keepPowerups = false): void {
    this.position.copy(spawn);
    this.velocity.set(0, 0, 0);
    this.headingYaw = initialHeadingYaw;
    this.lookOffsetYaw = 0;
    this.pitch = -0.05;
    this.cameraRoll = 0;
    this.grounded = true;
    this.forwardSpeed = 0;
    this.driftCharge = 0;
    this.isDrifting = false;
    this.driftDir = 0;
    this.driftSlipAngle = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 1.35;
    this.wasOnTurbo = false;
    this.armorCharges = this.maxArmorCharges;
    if (!keepPowerups) {
      this.hasShield = false;
      this.speedBoostTimer = 0;
      this.manualBoostCooldown = 0;
      this.freezeCooldown = 0;
    }
  }

  public queueJump(): void {
    this.jumpBufferTimer = 0.18;
  }

  public activateSpeedBoost(duration = 2.8, isPickup = false): boolean {
    if (isPickup) {
      this.speedBoostTimer = Math.max(this.speedBoostTimer, duration);
      this.manualBoostCooldown = 0;
      this.forwardSpeed = Math.max(this.forwardSpeed, (this.maxForwardSpeed + 8) * this.speedMult);
      return true;
    }
    if (this.manualBoostCooldown <= 0) {
      this.speedBoostTimer = Math.max(this.speedBoostTimer, duration);
      this.manualBoostCooldown = 5.5;
      this.forwardSpeed = Math.max(this.forwardSpeed, (this.maxForwardSpeed + 7) * this.speedMult);
      return true;
    }
    return false;
  }

  public canFireFreeze(): boolean {
    return this.freezeCooldown <= 0;
  }

  public consumeFreezeShot(): void {
    this.freezeCooldown = 0.65;
  }

  public update(
    dt: number,
    steerInput: number, // -1 left, +1 right
    throttleInput: number, // +1 gas, -1 reverse/brake
    lookX: number,
    lookY: number,
    driftHeld: boolean,
    surfaces: PlatformSurface[],
    obstacles: RockObstacle[],
    trackCenterXAtZ: (z: number) => number,
    trackHalfWidthAtZ: (z: number) => number,
    getCraterKillY: (z: number) => number,
    time: number,
    finishBarrierZ = -Infinity,
  ): RoverUpdateEvents {
    const events: RoverUpdateEvents = {
      jumped: false,
      launchedOnRamp: false,
      hitTurboPad: false,
      driftBoostPopped: false,
      drifting: false,
      fellInFissure: false,
      hitFinishBarrier: false,
    };

    // Tick timers
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    if (this.manualBoostCooldown > 0) {
      this.manualBoostCooldown = Math.max(0, this.manualBoostCooldown - dt);
    }
    if (this.freezeCooldown > 0) this.freezeCooldown = Math.max(0, this.freezeCooldown - dt);
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // Optional gentle windshield glance via mouse/touch drag; gently recenters while driving
    const lookSens = 0.0018;
    if (Math.abs(lookX) > 0.01) {
      this.lookOffsetYaw = THREE.MathUtils.clamp(
        this.lookOffsetYaw - lookX * lookSens,
        -0.55,
        0.55,
      );
    } else if (Math.abs(this.forwardSpeed) > 2) {
      this.lookOffsetYaw = THREE.MathUtils.lerp(this.lookOffsetYaw, 0, Math.min(1, dt * 3.2));
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch - lookY * lookSens, -0.45, 0.52);

    // Check current surface for Turbo Pad
    const curSupport = this.findSupportSurface(
      this.position.x,
      this.position.z,
      this.position.y,
      surfaces,
    );
    const onTurbo = this.grounded && Boolean(curSupport?.surface.isTurbo);
    const scaledMaxForward = this.maxForwardSpeed * this.speedMult;
    const scaledBoostTop = this.boostTopSpeed * this.speedMult;

    if (onTurbo && !this.wasOnTurbo && time - this.lastTurboTime > 0.45) {
      this.lastTurboTime = time;
      this.speedBoostTimer = Math.max(this.speedBoostTimer, 1.55);
      this.forwardSpeed = Math.max(this.forwardSpeed, scaledBoostTop - 2);
      events.hitTurboPad = true;
    }
    this.wasOnTurbo = onTurbo;

    // Acceleration / Braking / Manual Reverse
    const topForward = this.speedBoostTimer > 0 ? scaledBoostTop : scaledMaxForward;
    if (throttleInput > 0.05) {
      const boostAccel = this.speedBoostTimer > 0 ? 1.45 : 1.0;
      this.forwardSpeed += throttleInput * this.forwardAccel * this.speedMult * boostAccel * dt;
      if (this.forwardSpeed > topForward) {
        this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, topForward, Math.min(1, dt * 5));
      }
    } else if (throttleInput < -0.05) {
      // Smooth brake when moving forward, then crisp Manual Reverse!
      const brakeMult = this.forwardSpeed > 0.5 ? 1.8 : 1.0;
      this.forwardSpeed += throttleInput * this.reverseAccel * brakeMult * dt;
      if (this.forwardSpeed < -this.maxReverseSpeed) {
        this.forwardSpeed = -this.maxReverseSpeed;
      }
    } else {
      // Gentle lunar coast deceleration
      if (Math.abs(this.forwardSpeed) < 0.3) {
        this.forwardSpeed = 0;
      } else {
        const sign = Math.sign(this.forwardSpeed);
        this.forwardSpeed -= sign * this.coastDrag * dt;
        if (Math.sign(this.forwardSpeed) !== sign) this.forwardSpeed = 0;
      }
    }

    // Drift state: hold Shift (or Touch DRIFT) while moving forward & steering!
    const canDrift = this.grounded && this.forwardSpeed > 9.5 && driftHeld;
    if (canDrift && (Math.abs(steerInput) > 0.12 || this.isDrifting)) {
      if (!this.isDrifting) {
        this.isDrifting = true;
        this.driftDir = steerInput !== 0 ? Math.sign(steerInput) : 0;
      } else if (Math.abs(steerInput) > 0.2) {
        this.driftDir = Math.sign(steerInput);
      }
      this.driftCharge = Math.min(1, this.driftCharge + dt * 0.78);
      events.drifting = true;
    } else if (this.isDrifting) {
      // Release drift -> pop Mini-Turbo Boost if charged >= 35%!
      if (this.driftCharge >= 0.35) {
        const bonusDur = (1.15 + this.driftCharge * 1.1) * (1 + (this.speedMult - 1) * 0.6);
        this.speedBoostTimer = Math.max(this.speedBoostTimer, bonusDur);
        this.forwardSpeed = Math.min(
          scaledBoostTop,
          Math.max(this.forwardSpeed + 8.5 * this.speedMult, 34 * this.speedMult),
        );
        events.driftBoostPopped = true;
      }
      this.isDrifting = false;
      this.driftDir = 0;
      this.driftCharge = 0;
    } else {
      this.driftCharge = Math.max(0, this.driftCharge - dt * 1.5);
    }

    // Steering (responsive at all speeds, sharper & super controllable while drifting!)
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.forwardSpeed) / 14, 0.35, 1.0);
    const reverseFlip = this.forwardSpeed < -0.5 ? -1 : 1;
    const baseTurnRate = this.isDrifting ? 2.35 : 1.75;
    const steerDelta = -steerInput * baseTurnRate * speedFactor * reverseFlip * dt;
    this.headingYaw += steerDelta;

    // Keep heading within a forgiving forward arc when moving fast so kids never spin backward by accident
    // (still allows turning up to ±135° freely, and full reverse with S!)
    const trackSlopeYaw = this.estimateTrackHeadingAtZ(this.position.z, trackCenterXAtZ);
    const relYaw = this.wrapAngle(this.headingYaw - trackSlopeYaw);
    if (Math.abs(relYaw) > 1.75) {
      this.headingYaw = trackSlopeYaw + Math.sign(relYaw) * 1.75;
    }

    // Controlled drift slip angle (makes corners feel like Mario Kart / arcade moon buggy!)
    const targetSlip = this.isDrifting ? -this.driftDir * 0.24 : 0;
    this.driftSlipAngle = THREE.MathUtils.lerp(this.driftSlipAngle, targetSlip, Math.min(1, dt * 8));

    // Horizontal velocity follows heading + gentle drift slip
    const travelYaw = this.headingYaw + this.driftSlipAngle * 0.55;
    const targetVx = -Math.sin(travelYaw) * this.forwardSpeed;
    const targetVz = -Math.cos(travelYaw) * this.forwardSpeed;
    const grip = this.grounded ? (this.isDrifting ? 6.2 : 11.5) : 2.8;
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, Math.min(1, grip * dt));
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, Math.min(1, grip * dt));

    // Jump with coyote time & jump buffer
    if (this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      this.velocity.y = this.jumpVelocity;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      events.jumped = true;
    }

    // Gravity
    this.velocity.y -= this.gravity * dt;
    this.velocity.y = Math.max(this.velocity.y, -28);

    // Move horizontally
    const prevY = this.position.y;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // Curved neon canyon guardrails: smooth wall-slide bounce (never gets stuck!)
    const centerX = trackCenterXAtZ(this.position.z);
    const halfW = trackHalfWidthAtZ(this.position.z) - this.radius;
    const offsetFromCenter = this.position.x - centerX;
    if (offsetFromCenter < -halfW) {
      this.position.x = centerX - halfW;
      this.velocity.x = Math.max(this.velocity.x, 3.5);
      this.headingYaw = THREE.MathUtils.lerp(this.headingYaw, trackSlopeYaw, Math.min(1, dt * 6));
      this.forwardSpeed *= 0.96;
    } else if (offsetFromCenter > halfW) {
      this.position.x = centerX + halfW;
      this.velocity.x = Math.min(this.velocity.x, -3.5);
      this.headingYaw = THREE.MathUtils.lerp(this.headingYaw, trackSlopeYaw, Math.min(1, dt * 6));
      this.forwardSpeed *= 0.96;
    }

    // Back boundary
    if (this.position.z > 9.5) {
      this.position.z = 9.5;
      if (this.velocity.z > 0) this.velocity.z = 0;
      if (this.forwardSpeed < 0) this.forwardSpeed = 0;
    }

    // Solid End-of-Level Barrier clamp (Rover can NEVER zoom past the finish pad even at full turbo!)
    if (Number.isFinite(finishBarrierZ) && this.position.z < finishBarrierZ + this.radius) {
      this.position.z = finishBarrierZ + this.radius;
      if (this.velocity.z < 0) {
        this.velocity.z = 0;
      }
      if (this.forwardSpeed > 0) {
        this.forwardSpeed = 0;
        events.hitFinishBarrier = true;
      }
    }

    // Smooth rock obstacle push-out
    let rockTopY = -Infinity;
    for (const rock of obstacles) {
      const dx = this.position.x - rock.x;
      const dz = this.position.z - rock.z;
      const dist = Math.hypot(dx, dz);
      const minDist = rock.radius + this.radius;
      if (dist < minDist) {
        const top = rock.y + rock.height;
        if (prevY >= top - 0.4) {
          rockTopY = Math.max(rockTopY, top);
        } else {
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          this.position.x = rock.x + nx * minDist;
          this.position.z = rock.z + nz * minDist;
          this.forwardSpeed *= 0.85;
        }
      }
    }

    // Move vertically & resolve surfaces / jump ramps
    this.position.y += this.velocity.y * dt;
    const support = this.findSupportSurface(this.position.x, this.position.z, prevY, surfaces);
    const floorY = Math.max(support ? support.y : -Infinity, rockTopY);

    if (floorY > -900 && this.position.y <= floorY + 0.14 && this.velocity.y <= 1.2) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.grounded = true;
      this.coyoteTimer = 0.18;

      if (support?.surface.isLaunchPad && time - this.lastRampTime > 0.55) {
        this.lastRampTime = time;
        this.velocity.y = support.surface.launchPower ?? 16.5;
        this.forwardSpeed = Math.max(this.forwardSpeed, 31.5);
        this.velocity.x = -Math.sin(this.headingYaw) * this.forwardSpeed;
        this.velocity.z = -Math.cos(this.headingYaw) * this.forwardSpeed;
        this.grounded = false;
        this.coyoteTimer = 0;
        events.launchedOnRamp = true;
      }
    } else {
      if (this.grounded) this.coyoteTimer = 0.18;
      this.grounded = false;
    }

    // Fissure / chasm fall check
    if (this.position.y < getCraterKillY(this.position.z)) {
      events.fellInFissure = true;
    }

    // Dynamic camera roll into corners & drifts
    const targetRoll = -steerInput * 0.045 - (this.isDrifting ? this.driftDir * 0.055 : 0);
    this.cameraRoll = THREE.MathUtils.lerp(this.cameraRoll, targetRoll, Math.min(1, dt * 8));

    return events;
  }

  public syncCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const bounce = this.grounded
      ? Math.sin(this.position.z * 0.45) * Math.min(0.05, Math.abs(this.forwardSpeed) * 0.0018)
      : 0;

    camera.position.set(
      this.position.x,
      this.position.y + this.eyeHeight + bounce,
      this.position.z,
    );
    camera.rotation.order = 'YXZ';
    const visualYaw = this.headingYaw + this.lookOffsetYaw + this.driftSlipAngle * 0.4;
    const airPitch = this.grounded ? 0 : THREE.MathUtils.clamp(this.velocity.y * 0.014, -0.18, 0.18);
    camera.rotation.set(this.pitch + airPitch, visualYaw, this.cameraRoll);

    const speedRatio = THREE.MathUtils.clamp(Math.abs(this.forwardSpeed) / 36, 0, 1);
    const targetFov = 76 + speedRatio * 10 + (this.speedBoostTimer > 0 ? 7 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 8));
      camera.updateProjectionMatrix();
    }
  }

  private estimateTrackHeadingAtZ(z: number, centerXFn: (z: number) => number): number {
    const xHere = centerXFn(z);
    const xAhead = centerXFn(z - 4);
    return Math.atan2(-(xAhead - xHere), 4);
  }

  private wrapAngle(a: number): number {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  private findSupportSurface(
    x: number,
    z: number,
    prevY: number,
    surfaces: PlatformSurface[],
  ): { surface: PlatformSurface; y: number } | null {
    let best: { surface: PlatformSurface; y: number } | null = null;
    for (const s of surfaces) {
      if (x >= s.minX - 0.65 && x <= s.maxX + 0.65 && z >= s.minZ - 0.65 && z <= s.maxZ + 0.65) {
        const span = Math.max(0.001, s.maxZ - s.minZ);
        const t = THREE.MathUtils.clamp((s.maxZ - z) / span, 0, 1);
        const y = THREE.MathUtils.lerp(s.yStart, s.yEnd, t);
        if (y <= prevY + 1.15) {
          if (!best || y > best.y) {
            best = { surface: s, y };
          }
        }
      }
    }
    return best;
  }
}
