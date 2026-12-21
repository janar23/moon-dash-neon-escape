import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import {
  createArrowDecalTexture,
  createCraterPlasmaTexture,
  createMoonSurfaceTexture,
  createTurboStripTexture,
} from '../game/textures';
import {
  addConveyorBelt,
  addEndOfLevelBarrier,
  addFlickerPlatform,
  addPlasmaPool,
  buildCoinSpawns,
  updateConveyorBeltsVisuals,
  updateFlickerPlatforms,
  updatePlasmaPools,
} from './helpers';
import type {
  AlienSpawnSpec,
  BouncePadRuntime,
  BreakableBarricadeRuntime,
  BuiltLevel,
  CheckpointRuntime,
  ConveyorBeltRuntime,
  FlickerPlatformRuntime,
  LaserGateRuntime,
  PlasmaPoolRuntime,
  PowerUpSpawn,
  StarSpawn,
  WarpPortalRuntime,
  ZoneDefinition,
} from './types';

/**
 * Level 10 — Galaxy Emperor Finale (Twin Mini-Bosses + Galaxy Emperor Boss + Hyper-Rover Escape + Mega Parade!)
 *
 * Regal electric-gold, royal-violet & cyan Neon Galaxy Citadel (~708m):
 *  Phase 1 — On-Foot Twin Mini-Boss Gauntlet (+12 .. -325):
 *   - Chased by BOTH Twin Mini-Bosses (Crimson Laser Warden & Cobalt Meteor Mech)!
 *   - Zone 1: Citadel Royal Promenade (+12 .. -166) — Turbo conveyor strips, crisp lasers, Bounce Pad, Plasma Pool, Triple Freeze Wave -> Checkpoint 1 (-164)
 *   - Zone 2: Twin Warden Gauntlet (-166 .. -325) — Flickering center bridge (with solid side bypasses), Royal Cyan Warp Shortcut (-218 -> -254) -> Citadel Rover Hangar Checkpoint 2 (-322)
 *  Phase 2 — Hyper-Rover Escape vs Galaxy Emperor Boss (-325 .. -736):
 *   - Towering Crowned Galaxy Emperor Boss awakens behind you!
 *   - Zone 3: Citadel Launch Bridge (-325 .. -535) — Sweeping golden-violet banked turns, Breakable Barricades, Turbo Pads, Shield & Time-Slow!
 *   - Zone 4: Golden Escape Rocket Bay (-535 .. -736) — Downhill royal turbo runway, Mega Jump Ramp -> Golden Galaxy Escape Rocket (-708) + Rainbow Fireworks + Mega Dancing Alien Parade + 👑 Super Galaxy Trophy!
 */
export function buildLevel10(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const bouncePads: BouncePadRuntime[] = [];
  const conveyorBelts: ConveyorBeltRuntime[] = [];
  const flickerPlatforms: FlickerPlatformRuntime[] = [];
  const plasmaPools: PlasmaPoolRuntime[] = [];
  const warpPortals: WarpPortalRuntime[] = [];
  const breakableBarricades: BreakableBarricadeRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedPortalRings: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe047',
    emissive: '#ffaa14',
    emissiveIntensity: 1.6,
    roughness: 0.16,
    metalness: 0.2,
  });
  const royalVioletMat = new THREE.MeshStandardMaterial({
    color: '#a64dff',
    emissive: '#6e18e6',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#10c4ec',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff3de8',
    emissive: '#d614bf',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const citadelStoneMat = new THREE.MeshStandardMaterial({
    color: '#1f124a',
    emissive: '#361672',
    emissiveIntensity: 0.58,
    roughness: 0.48,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -342) return 0;
    if (z > -535) {
      const t = (-342 - z) / 193;
      return Math.sin(t * Math.PI * 2) * 25;
    }
    return 0;
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -325) return 12.0;
    if (z > -535) return 16.5;
    return 15.5;
  }

  function getApproxFloorY(z: number): number {
    if (z > -535) return 0;
    if (z > -602) {
      const t = (-535 - z) / 67;
      return THREE.MathUtils.lerp(0, -4.5, THREE.MathUtils.clamp(t, 0, 1));
    }
    return -4.5;
  }

  function addDeck(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    yStart: number,
    yEnd: number,
    opts?: { trimMat?: THREE.Material; isTurbo?: boolean; isLaunchPad?: boolean; launchPower?: number },
  ): void {
    surfaces.push({
      minX,
      maxX,
      minZ,
      maxZ,
      yStart,
      yEnd,
      isTurbo: opts?.isTurbo,
      isLaunchPad: opts?.isLaunchPad,
      launchPower: opts?.launchPower,
    });
    const width = maxX - minX;
    const length = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const dy = yEnd - yStart;
    const slopeLen = Math.hypot(length, dy);
    const angle = Math.atan2(dy, length);

    const tex = opts?.isTurbo ? turboTex.clone() : moonTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(opts?.isTurbo ? 2 : Math.max(1, width / 10), Math.max(1, slopeLen / 10));

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1.8, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#fff2b8' : '#e8dcff',
        emissive: opts?.isTurbo ? '#4c380e' : '#261458',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.56,
        roughness: 0.55,
      }),
    );
    deck.position.set(cx, (yStart + yEnd) * 0.5 - 0.9, cz);
    deck.rotation.x = angle;
    group.add(deck);

    const trimMat = opts?.trimMat ?? goldGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, slopeLen), trimMat);
      curb.position.set(cx + side * (width * 0.5 - 0.19), (yStart + yEnd) * 0.5 + 0.12, cz);
      curb.rotation.x = angle;
      group.add(curb);
    }
  }

  function addBridgeSlice(
    zMax: number,
    zMin: number,
    yStart: number,
    yEnd: number,
    opts?: { trimMat?: THREE.Material; isTurbo?: boolean },
  ): void {
    const zMid = (zMax + zMin) * 0.5;
    const cx = trackCenterXAtZ(zMid);
    const hw = trackHalfWidthAtZ(zMid);
    const length = zMax - zMin;

    surfaces.push({
      minX: cx - hw - 1.2,
      maxX: cx + hw + 1.2,
      minZ: zMin - 0.6,
      maxZ: zMax + 0.6,
      yStart,
      yEnd,
      isTurbo: opts?.isTurbo,
    });

    const width = hw * 2 + 1.4;
    const dy = yEnd - yStart;
    const slopeLen = Math.hypot(length + 0.9, dy);
    const slopeAngle = Math.atan2(dy, length);
    const yawAngle = Math.atan2(-(trackCenterXAtZ(zMin) - trackCenterXAtZ(zMax)), length);

    const tex = opts?.isTurbo ? turboTex.clone() : moonTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(opts?.isTurbo ? 2 : 2.8, Math.max(1, slopeLen / 11));

    const slice = new THREE.Group();
    slice.position.set(cx, (yStart + yEnd) * 0.5, zMid);
    slice.rotation.y = yawAngle;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1.8, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#fff2b8' : '#e8dcff',
        emissive: opts?.isTurbo ? '#4c380e' : '#261458',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.56,
        roughness: 0.55,
      }),
    );
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trimMat = opts?.trimMat ?? goldGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.16, 0);
      curb.rotation.x = slopeAngle;
      slice.add(curb);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, slopeLen), cyanGlowMat);
      rail.position.set(side * (hw + 0.72), 1.45, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);
    }
    group.add(slice);
  }

  function addCitadelArch(z: number, halfW: number, yBase: number, mat: THREE.Material): void {
    const cx = trackCenterXAtZ(z);
    const arch = new THREE.Group();
    arch.position.set(cx, yBase, z);

    for (const side of [-1, 1]) {
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.6, 13.5, 2.0), citadelStoneMat);
      monolith.position.set(side * (halfW + 1.1), 6.75, 0);
      arch.add(monolith);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 12.2, 0.4), mat);
      trim.position.set(side * (halfW + 0.25), 6.6, 0.85);
      arch.add(trim);
    }

    const crownArc = new THREE.Mesh(new THREE.TorusGeometry(halfW + 1.0, 0.34, 8, 28, Math.PI), mat);
    crownArc.position.y = 4.5;
    arch.add(crownArc);
    group.add(arch);
  }

  function addBouncePad(id: string, x: number, y: number, z: number, bouncePower = 15.8, forwardBoost = 15): void {
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.45, 22), citadelStoneMat);
    base.position.y = 0.22;
    padGroup.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.28, 22), cyanGlowMat);
    top.position.y = 0.58;
    padGroup.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.14, 8, 26), goldGlowMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.72;
    padGroup.add(ring);
    group.add(padGroup);

    bouncePads.push({ id, x, y, z, radius: 2.55, bouncePower, forwardBoost, mesh: padGroup });
  }

  function addWarpPortalPair(
    pairId: string,
    label: string,
    colorHex: string,
    entryPos: THREE.Vector3,
    exitPos: THREE.Vector3,
  ): void {
    const portalMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.65,
      roughness: 0.15,
    });
    const vortexMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
    });

    const buildGate = (pos: THREE.Vector3, isEntry: boolean): THREE.Group => {
      const g = new THREE.Group();
      g.position.copy(pos);
      const outer = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.24, 12, 32), portalMat);
      outer.position.y = 2.4;
      g.add(outer);
      animatedPortalRings.push(outer);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(2.15, 28), vortexMat);
      inner.position.y = 2.4;
      g.add(inner);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 0.28, 24), portalMat);
      base.position.y = 0.14;
      g.add(base);
      if (isEntry) {
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldGlowMat);
        beacon.position.y = 5.3;
        g.add(beacon);
      }
      group.add(g);
      return g;
    };

    const entryMesh = buildGate(entryPos, true);
    buildGate(exitPos, false);
    warpPortals.push({
      id: `${pairId}-entry`,
      pairId,
      color: colorHex,
      label,
      position: entryPos.clone(),
      targetPosition: exitPos.clone().add(new THREE.Vector3(0, 0.12, -2.6)),
      targetYaw: 0,
      radius: 2.7,
      mesh: entryMesh,
    });
  }

  function addRoyalChasm(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(3.2, Math.max(1, Math.round(length / 10)));
    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 32, length + 10),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#9c4dff' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);
  }

  function addLaserGate(id: string, z: number, halfW: number, phase: number): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);
    const span = (halfW - 0.8) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff2f92',
      emissive: '#ff1272',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.95,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, span, 10), beamMat);
    beam.rotation.z = Math.PI * 0.5;
    gateGroup.add(beam);

    let beamY = 1.6;
    laserGates.push({
      id,
      kind: 'vertical',
      z,
      group: gateGroup,
      update(time: number) {
        beamY = 2.0 + Math.sin(time * 2.3 + phase) * 1.45;
        beam.position.y = beamY;
      },
      checkHit(pos: THREE.Vector3, height: number, radius: number) {
        if (Math.abs(pos.z - z) > radius + 0.3) return false;
        return beamY >= pos.y + 0.18 && beamY <= pos.y + height - 0.05;
      },
    });
    group.add(gateGroup);
  }

  function addBreakableBarricade(id: string, z: number, xOffset = 0, halfW = 4.8): void {
    const x = trackCenterXAtZ(z) + xOffset;
    const y = getApproxFloorY(z);
    const height = 2.8;
    const barGroup = new THREE.Group();
    barGroup.position.set(x, y, z);
    for (const barY of [0.7, 1.5, 2.3]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.34, 0.32), goldGlowMat);
      slat.position.y = barY;
      barGroup.add(slat);
    }
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 1.9, height - 0.3),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.46, side: THREE.DoubleSide }),
    );
    glass.position.y = height * 0.5;
    barGroup.add(glass);
    group.add(barGroup);

    breakableBarricades.push({
      id,
      x,
      y,
      z,
      halfW,
      height,
      broken: false,
      group: barGroup,
      reset() {
        this.broken = false;
        barGroup.visible = true;
      },
      smash() {
        this.broken = true;
        barGroup.visible = false;
      },
    });
  }

  function addTurboPad(zCenter: number, xOffset = 0, width = 9.0, length = 14): void {
    const cx = trackCenterXAtZ(zCenter) + xOffset;
    const y = getApproxFloorY(zCenter);
    surfaces.push({
      minX: cx - width * 0.5,
      maxX: cx + width * 0.5,
      minZ: zCenter - length * 0.5,
      maxZ: zCenter + length * 0.5,
      yStart: y + 0.08,
      yEnd: y + 0.08,
      isTurbo: true,
    });
    const tTex = turboTex.clone();
    tTex.needsUpdate = true;
    tTex.repeat.set(1.5, 2.2);
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.16, length),
      new THREE.MeshStandardMaterial({ map: tTex, color: '#fff4c2', emissive: '#d69c14', emissiveIntensity: 1.0 }),
    );
    pad.position.set(cx, y + 0.05, zCenter);
    group.add(pad);
  }

  function addFloatingRing(x: number, y: number, z: number, radius: number, mat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.28, 10, 32), mat);
    ring.position.set(x, y, z);
    group.add(ring);
    animatedRings.push(ring);
  }

  function addCheckpointArch(index: number, label: string, z: number, halfW: number, spawnInRover = false): void {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, 0, z);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#ffe047',
      emissive: '#ffaa14',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.82, 8.0, 8), pillarMat);
      p.position.set(side * (halfW - 1.2), 4.0, 0);
      beaconGroup.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((halfW - 1.2) * 2, 0.58, 0.72), pillarMat);
    bar.position.y = 7.8;
    beaconGroup.add(bar);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry((halfW - 1) * 2, 0.7),
      new THREE.MeshBasicMaterial({ color: '#ffe047', transparent: true, opacity: 0.78 }),
    );
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.y = 0.07;
    beaconGroup.add(strip);
    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(0, 0.12, z - 2.0),
      spawnInRover,
      reached: false,
      beaconGroup,
      setActivated(active: boolean) {
        const col = active ? '#66ff44' : '#ffe047';
        const em = active ? '#32d916' : '#ffaa14';
        pillarMat.color.set(col);
        pillarMat.emissive.set(em);
        (strip.material as THREE.MeshBasicMaterial).color.set(col);
      },
    });
  }

  // =========================================================================
  // PHASE 1: NEON GALAXY CITADEL — TWIN MINI-BOSS GAUNTLET (+12 .. -325)
  // =========================================================================
  addDeck(-12, 12, -172, 12, 0, 0, { trimMat: goldGlowMat });
  addConveyorBelt(group, conveyorBelts, 'l10-conv-1', -4.2, 4.2, -52, -22, 0, 'forward', 9.0);
  addLaserGate('l10-laser-1', -78, 12, 0);
  addPlasmaPool(group, plasmaPools, 'l10-pool-1', 0, 0, -104, 3.0, 0.5, 0);
  addBouncePad('l10-bp-1', 0, 0, -126, 15.2, 14);
  addLaserGate('l10-laser-2', -144, 12, 1.4);
  addCheckpointArch(1, 'CHECKPOINT 1', -164, 12, false);

  // Flickering Center Bridge + Solid Side Bypasses (-172 .. -206)
  addDeck(-12, -5.2, -206, -172, 0, 0, { trimMat: cyanGlowMat });
  addDeck(5.2, 12, -206, -172, 0, 0, { trimMat: cyanGlowMat });
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l10-fp-1', -4.8, 4.8, -188, -174, 0, 0, 5.2);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l10-fp-2', -4.8, 4.8, -204, -190, 0, 2.2, 5.2);
  addRoyalChasm(-172, -206, 26, -10.5);

  // Warp Shortcut Plaza (-206 .. -302)
  addDeck(-12, 12, -302, -206, 0, 0, { trimMat: royalVioletMat });
  addWarpPortalPair(
    'l10-shortcut-warp',
    'CITADEL WARP SHORTCUT',
    '#2cf4ff',
    new THREE.Vector3(-6.2, 0, -218),
    new THREE.Vector3(0, 0, -254),
  );
  addLaserGate('l10-laser-3', -236, 12, 0.8);
  addConveyorBelt(group, conveyorBelts, 'l10-conv-2', -4.2, 4.2, -292, -264, 0, 'forward', 9.2);

  // Citadel Hyper-Rover Hangar (-302 .. -342)
  addDeck(-16.5, 16.5, -342, -302, 0, 0, { trimMat: goldGlowMat });
  addCheckpointArch(2, 'CITADEL HYPER-ROVER HANGAR', -322, 16.5, true);

  // Gleaming Parked Golden-Cyan Hyper-Rover!
  const parkedRover = new THREE.Group();
  parkedRover.position.set(0, 0.25, -322);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 5.4), goldGlowMat);
  chassis.position.y = 1.02;
  parkedRover.add(chassis);
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.1, 2.5),
    new THREE.MeshStandardMaterial({ color: '#a8ffff', emissive: '#2cf4ff', emissiveIntensity: 1.1, transparent: true, opacity: 0.78 }),
  );
  canopy.position.set(0, 1.95, 0.2);
  parkedRover.add(canopy);
  for (const wx of [-1.9, 1.9]) {
    for (const wz of [-1.8, 1.8]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.58, 14), cyanGlowMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.72, wz);
      parkedRover.add(wheel);
    }
  }
  const hangarRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.24, 10, 32), goldGlowMat);
  hangarRing.rotation.x = Math.PI * 0.5;
  hangarRing.position.y = 0.16;
  parkedRover.add(hangarRing);
  group.add(parkedRover);

  for (let z = -12; z >= -300; z -= 36) {
    addCitadelArch(z, 12, 0, z % 72 === 0 ? goldGlowMat : cyanGlowMat);
  }

  // =========================================================================
  // PHASE 2: HYPER-ROVER ESCAPE — CITADEL LAUNCH BRIDGE (-342 .. -738)
  // =========================================================================
  for (let z = -342; z > -535; z -= 8) {
    addBridgeSlice(z, z - 8, 0, 0, { trimMat: Math.abs(z) % 16 === 0 ? goldGlowMat : royalVioletMat });
  }
  addTurboPad(-368, 0, 9.2, 14);
  addBreakableBarricade('l10-bar-1', -400, -5.5, 4.8);
  addTurboPad(-436, 0, 9.2, 14);
  addBreakableBarricade('l10-bar-2', -468, 5.5, 4.8);
  addTurboPad(-502, 0, 9.5, 14);

  for (let z = -356; z >= -516; z -= 40) {
    addCitadelArch(z, 16.5, 0, goldGlowMat);
  }

  // Downhill Royal Turbo Runway (-535 .. -602) + Final Mega Jump Ramp!
  for (let z = -535; z > -602; z -= 10) {
    addBridgeSlice(z, z - 10, getApproxFloorY(z), getApproxFloorY(z - 10), {
      trimMat: goldGlowMat,
      isTurbo: true,
    });
  }
  addBreakableBarricade('l10-bar-3', -558, -5.0, 4.8);
  addBreakableBarricade('l10-bar-4', -584, 5.0, 4.8);

  // Royal Mega Jump Ramp over Citadel Abyss (-614 .. -660)!
  addDeck(-11.5, 11.5, -614, -602, -4.4, -0.2, {
    isLaunchPad: true,
    launchPower: 19.4,
    trimMat: goldGlowMat,
  });
  addRoyalChasm(-614, -662, 34, -16.0);
  addFloatingRing(0, 5.5, -626, 6.2, goldGlowMat);
  addFloatingRing(0, 6.4, -638, 6.6, cyanGlowMat);
  addFloatingRing(0, 4.8, -650, 6.2, magentaGlowMat);

  // =========================================================================
  // GOLDEN GALAXY ESCAPE ROCKET BAY + MEGA DANCING PARADE (-662 .. -742)
  // =========================================================================
  addDeck(-17.5, 17.5, -742, -662, -4.5, -4.5, { trimMat: goldGlowMat });
  const goalPosition = new THREE.Vector3(0, -4.5, -708);

  const launchBay = new THREE.Group();
  launchBay.position.copy(goalPosition);

  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 12.6, 0.65, 40), goldGlowMat);
  padBase.position.y = 0.28;
  launchBay.add(padBase);

  const padBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(6.0, 8.8, 52, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#ffe047',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  padBeam.position.y = 26;
  launchBay.add(padBeam);

  // Gleaming GOLDEN GALAXY ESCAPE ROCKET!
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, 0.65, -7.2);

  const goldenHullMat = new THREE.MeshStandardMaterial({
    color: '#ffe45c',
    emissive: '#d68a0a',
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.35,
  });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 15.2, 22), goldenHullMat);
  hull.position.y = 8.2;
  rocketGroup.add(hull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.8, 22), cyanGlowMat);
  nose.position.y = 18.6;
  rocketGroup.add(nose);

  const royalBand = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.05, 2.4, 22), royalVioletMat);
  royalBand.position.y = 10.6;
  rocketGroup.add(royalBand);

  const windowMesh = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 12), cyanGlowMat);
  windowMesh.position.set(0, 11.4, 2.45);
  rocketGroup.add(windowMesh);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.8, 2.9), magentaGlowMat);
    fin.position.set(Math.sin(a) * 3.3, 3.0, Math.cos(a) * 3.3);
    fin.rotation.y = a;
    rocketGroup.add(fin);
  }

  // Golden-Cyan Rocket Exhaust Flames (ignite on Victory blastoff!)
  const exhaustCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 10.5, 16),
    new THREE.MeshBasicMaterial({ color: '#ffe047', transparent: true, opacity: 0.94 }),
  );
  exhaustCone.rotation.x = Math.PI;
  exhaustCone.position.y = -4.5;
  exhaustCone.visible = false;
  rocketGroup.add(exhaustCone);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 7.2, 14),
    new THREE.MeshBasicMaterial({ color: '#2cf4ff' }),
  );
  innerFlame.rotation.x = Math.PI;
  innerFlame.position.y = -3.0;
  innerFlame.visible = false;
  rocketGroup.add(innerFlame);

  launchBay.add(rocketGroup);

  // MEGA VICTORY PARADE: Classic Dancing Aliens + Bouncy Jellies + Goofy Wobbling Mini-Bosses + Rainbow Rings!
  const dancePartyGroup = new THREE.Group();
  const classicDancers: Array<{ root: THREE.Group; lArm: THREE.Mesh; rArm: THREE.Mesh; phase: number; angle: number }> = [];
  const jellyDancers: Array<{ root: THREE.Group; phase: number; angle: number }> = [];
  const goofyTwins: Array<{ root: THREE.Group; lArm: THREE.Mesh; rArm: THREE.Mesh; side: number }> = [];
  const rainbowRings: THREE.Mesh[] = [];
  const paradeColors = ['#2cf4ff', '#66ff44', '#ff3de8', '#ffe047', '#b46bff'];

  // 5 Classic Neon Aliens
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const dRoot = new THREE.Group();
    dRoot.position.set(Math.cos(angle) * 7.2, 0.55, Math.sin(angle) * 7.2 + 1.5);
    const dMat = new THREE.MeshStandardMaterial({
      color: paradeColors[i],
      emissive: paradeColors[i],
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.8, 6, 12), dMat);
    torso.position.y = 1.25;
    dRoot.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 12), dMat);
    head.position.y = 2.15;
    dRoot.add(head);
    const happyEyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), happyEyeMat);
      eye.position.set(s * 0.28, 2.22, 0.58);
      dRoot.add(eye);
    }
    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.55, 4, 8), dMat);
    lArm.position.set(-0.82, 1.55, 0);
    const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.55, 4, 8), dMat);
    rArm.position.set(0.82, 1.55, 0);
    dRoot.add(lArm, rArm);
    dancePartyGroup.add(dRoot);
    classicDancers.push({ root: dRoot, lArm, rArm, phase: i * 1.1, angle });
  }

  // 3 Bouncy Jelly Alien Dancers
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    const jRoot = new THREE.Group();
    const jMat = new THREE.MeshStandardMaterial({
      color: i === 0 ? '#5effd8' : i === 1 ? '#ff72ec' : '#ffe047',
      emissive: i === 0 ? '#18d4a8' : i === 1 ? '#e024c0' : '#ffaa14',
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.78,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), jMat);
    dome.position.y = 1.25;
    jRoot.add(dome);
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.6, 4, 6), jMat);
      tent.position.set(Math.cos(a) * 0.45, 0.55, Math.sin(a) * 0.45);
      jRoot.add(tent);
    }
    dancePartyGroup.add(jRoot);
    jellyDancers.push({ root: jRoot, phase: i * 1.8, angle });
  }

  // 2 Goofy Wobbling Mini-Bosses cheering in defeat! (Crimson Warden & Cobalt Mech)
  for (const side of [-1, 1]) {
    const gRoot = new THREE.Group();
    gRoot.position.set(side * 9.5, 0.6, -2.0);
    const col = side < 0 ? '#ff3385' : '#2cf4ff';
    const gMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.0, 1.4), gMat);
    body.position.y = 1.6;
    gRoot.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), gMat);
    head.position.y = 3.2;
    gRoot.add(head);
    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.9, 4, 8), goldGlowMat);
    lArm.position.set(-1.25, 2.2, 0);
    const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.9, 4, 8), goldGlowMat);
    rArm.position.set(1.25, 2.2, 0);
    gRoot.add(lArm, rArm);
    dancePartyGroup.add(gRoot);
    goofyTwins.push({ root: gRoot, lArm, rArm, side });
  }

  // 4 Spinning Rainbow Victory Star-Rings
  for (let i = 0; i < 4; i++) {
    const rRing = new THREE.Mesh(
      new THREE.TorusGeometry(5.2 + i * 2.2, 0.22, 10, 40),
      new THREE.MeshBasicMaterial({ color: paradeColors[i % paradeColors.length] }),
    );
    rRing.rotation.x = Math.PI * 0.5;
    rRing.position.y = 0.8 + i * 0.7;
    dancePartyGroup.add(rRing);
    rainbowRings.push(rRing);
  }
  dancePartyGroup.visible = false;
  launchBay.add(dancePartyGroup);

  const padLight = new THREE.PointLight('#ffe047', 9, 72);
  padLight.position.set(0, 14, 0);
  launchBay.add(padLight);
  group.add(launchBay);

  // Solid Glowing Golden-Cyan End-of-Level Barrier right behind the Golden Escape Rocket Bay!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 15.5, {
    primaryColor: '#ffe047',
    accentColor: '#2cf4ff',
    backOffset: 14.5,
    height: 14.0,
  });

  // Floor Guide Arrows
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0.9, depthWrite: false });
  const arrowGeo = new THREE.PlaneGeometry(4.0, 4.0);
  for (const z of [-12, -62, -116, -154, -210, -258, -306, -356, -418, -482, -544, -592]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.12, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS (10 Phase 1 Citadel Gauntlet + 10 Phase 2 Emperor Hyper-Rover!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Phase 1 (10)
    { id: 'l10-star-1', position: new THREE.Vector3(0, 1.8, -36) },
    { id: 'l10-star-2', position: new THREE.Vector3(0, 2.8, -78) },
    { id: 'l10-star-3', position: new THREE.Vector3(0, 3.6, -104) },
    { id: 'l10-star-4', position: new THREE.Vector3(0, 4.2, -134) },
    { id: 'l10-star-5', position: new THREE.Vector3(0, 2.2, -182) },
    { id: 'l10-star-6', position: new THREE.Vector3(0, 2.2, -198) },
    { id: 'l10-star-7', position: new THREE.Vector3(-6.2, 2.0, -214) },
    { id: 'l10-star-8', position: new THREE.Vector3(0, 2.6, -236) },
    { id: 'l10-star-9', position: new THREE.Vector3(0, 1.9, -278) },
    { id: 'l10-star-10', position: new THREE.Vector3(0, 1.9, -308) },
    // Phase 2 Hyper-Rover Escape (10)
    { id: 'l10-star-11', position: new THREE.Vector3(trackCenterXAtZ(-368), 1.9, -368) },
    { id: 'l10-star-12', position: new THREE.Vector3(trackCenterXAtZ(-400) - 5.5, 1.9, -400) },
    { id: 'l10-star-13', position: new THREE.Vector3(trackCenterXAtZ(-436), 1.9, -436) },
    { id: 'l10-star-14', position: new THREE.Vector3(trackCenterXAtZ(-468) + 5.5, 1.9, -468) },
    { id: 'l10-star-15', position: new THREE.Vector3(trackCenterXAtZ(-502), 1.9, -502) },
    { id: 'l10-star-16', position: new THREE.Vector3(-5.0, getApproxFloorY(-558) + 1.9, -558) },
    { id: 'l10-star-17', position: new THREE.Vector3(5.0, getApproxFloorY(-584) + 1.9, -584) },
    { id: 'l10-star-18', position: new THREE.Vector3(0, 5.5, -626) },
    { id: 'l10-star-19', position: new THREE.Vector3(0, 6.4, -638) },
    { id: 'l10-star-20', position: new THREE.Vector3(0, 4.8, -650) },
  ];

  // Generous Royal Gold Coins (28 coins!)
  const coinSpawns = buildCoinSpawns('l10', [
    [0, 1.5, -24], [0, 1.5, -48], [-5.5, 1.5, -92], [5.5, 1.5, -92],
    [0, 1.5, -120], [0, 1.5, -156], [-8.0, 1.5, -184], [8.0, 1.5, -196],
    [5.5, 1.5, -222], [0, 1.5, -264], [0, 1.5, -288], [0, 1.5, -314],
    [trackCenterXAtZ(-354), 1.7, -354], [trackCenterXAtZ(-384) - 5.0, 1.7, -384],
    [trackCenterXAtZ(-418), 1.7, -418], [trackCenterXAtZ(-452) + 5.0, 1.7, -452],
    [trackCenterXAtZ(-486), 1.7, -486], [trackCenterXAtZ(-520), 1.7, -520],
    [-5.0, getApproxFloorY(-548) + 1.7, -548], [-5.0, getApproxFloorY(-568) + 1.7, -568],
    [5.0, getApproxFloorY(-576) + 1.7, -576], [5.0, getApproxFloorY(-594) + 1.7, -594],
    [-6.0, -2.8, -674], [6.0, -2.8, -674], [-4.0, -2.8, -686], [4.0, -2.8, -686],
    [0, -2.8, -692], [0, -2.8, -698],
  ]);

  // All 6 Power-Ups strategically placed to make Twin Mini-Bosses & Emperor thrilling & fair!
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l10-pu-shield-1', kind: 'shield', position: new THREE.Vector3(-4.5, 1.5, -28) },
    { id: 'l10-pu-triple-1', kind: 'triplefreeze', position: new THREE.Vector3(4.5, 1.5, -66) },
    { id: 'l10-pu-magnet-1', kind: 'magnet', position: new THREE.Vector3(0, 1.5, -118) },
    { id: 'l10-pu-timeslow-1', kind: 'timeslow', position: new THREE.Vector3(0, 1.5, -168) },
    { id: 'l10-pu-triple-2', kind: 'triplefreeze', position: new THREE.Vector3(5.5, 1.5, -258) },
    { id: 'l10-pu-speed-1', kind: 'speed', position: new THREE.Vector3(0, 1.5, -296) },
    { id: 'l10-pu-shield-2', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-382), 1.8, -382) },
    { id: 'l10-pu-timeslow-2', kind: 'timeslow', position: new THREE.Vector3(trackCenterXAtZ(-452), 1.8, -452) },
    { id: 'l10-pu-triple-3', kind: 'triplefreeze', position: new THREE.Vector3(trackCenterXAtZ(-512), 1.8, -512) },
    { id: 'l10-pu-speed-2', kind: 'speed', position: new THREE.Vector3(0, getApproxFloorY(-544) + 1.8, -544) },
  ];

  // Supporting Citadel Guardians (in addition to the Twin Mini-Bosses & Galaxy Emperor!)
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l10-jelly-1',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(4.5, 0, -90),
      patrolMinX: -9,
      patrolMaxX: 9,
      speed: 5.5,
      color: '#ff6ae6',
      bounceHeight: 3.3,
    },
    {
      id: 'l10-turret-1',
      kind: 'turret',
      spawnPos: new THREE.Vector3(9.6, 0, -242),
      speed: 0,
      color: '#ffe047',
      fireInterval: 2.5,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'PHASE 1 · TWIN MINI-BOSS PROMENADE', startZ: 12, endZ: -164 },
    {
      name: 'PHASE 1 · CITADEL WARP GAUNTLET',
      startZ: -164,
      endZ: -322,
      bannerTitle: 'REACH THE CITADEL HANGAR! 🚙',
      bannerSub: 'Freeze-stun the Twin Mini-Bosses & grab the Cyan Warp Shortcut!',
      bannerVariant: 'warn',
    },
    {
      name: 'PHASE 2 · GALAXY EMPEROR LAUNCH BRIDGE',
      startZ: -322,
      endZ: -535,
      bannerTitle: '👑 GALAXY EMPEROR AWAKENS!',
      bannerSub: 'Outrun Shockwaves & Meteors · Freeze its glowing Gold/Cyan Core!',
      bannerVariant: 'warn',
    },
    {
      name: 'PHASE 2 · GOLDEN ESCAPE ROCKET BAY',
      startZ: -535,
      endZ: -742,
      bannerTitle: 'GOLDEN ESCAPE ROCKET AHEAD! 🚀👑',
      bannerSub: 'Soar off the Royal Mega Ramp to claim the Super Galaxy Trophy!',
      bannerVariant: 'good',
    },
  ];

  return {
    levelNumber: 10,
    id: 'level-10',
    title: 'Galaxy Emperor Finale',
    subtitle: 'Beat the Twin Mini-Bosses & outrun the Galaxy Emperor in Hyper-Rover to the Golden Rocket!',
    mode: 'hybrid',
    environmentTheme: 'citadel',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 11.5,
    goalLabel: 'GOLDEN ROCKET',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    bouncePads,
    conveyorBelts,
    flickerPlatforms,
    plasmaPools,
    warpPortals,
    breakableBarricades,
    checkpoints,
    checkpointMarkerFractions: [164 / 708, 322 / 708],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -600 ? -14.5 : -9.0),
    roverHangarZ: -322,
    roverHangarSpawn: new THREE.Vector3(0, 0.12, -327),
    parkedRoverMesh: parkedRover,
    bossConfig: {
      mode: 'emperor-finale',
      startZ: 18,
      hangarZ: -322,
      goalZ: goalPosition.z,
    },
    rocketGroup,
    onVictoryAnimate(time: number, _dt: number, victoryElapsed: number) {
      // Golden Escape Rocket Ignition & Grand Blastoff!
      exhaustCone.visible = true;
      innerFlame.visible = true;
      const flicker = 0.85 + Math.sin(time * 40) * 0.24;
      exhaustCone.scale.set(1, flicker, 1);
      innerFlame.scale.set(1, flicker * 1.15, 1);
      const liftY = Math.min(76, Math.pow(Math.max(0, victoryElapsed - 0.35), 2.0) * 4.0);
      rocketGroup.position.y = 0.65 + liftY;
      rocketGroup.rotation.y = victoryElapsed * 0.5;

      // Mega Dancing Alien Troupe Parade!
      dancePartyGroup.visible = true;
      for (const d of classicDancers) {
        const orbit = d.angle + time * 0.9;
        d.root.position.x = Math.cos(orbit) * 7.2;
        d.root.position.z = Math.sin(orbit) * 7.2 + 1.5;
        d.root.position.y = 0.55 + Math.abs(Math.sin(time * 8.4 + d.phase)) * 1.55;
        d.root.rotation.y = -orbit + Math.sin(time * 6 + d.phase) * 0.85;
        d.lArm.rotation.z = 1.6 + Math.sin(time * 13 + d.phase) * 0.9;
        d.rArm.rotation.z = -1.6 - Math.sin(time * 13 + d.phase) * 0.9;
      }
      for (const j of jellyDancers) {
        const orbit = j.angle - time * 0.7;
        j.root.position.x = Math.cos(orbit) * 4.6;
        j.root.position.z = Math.sin(orbit) * 4.6 + 2.2;
        j.root.position.y = 0.6 + Math.abs(Math.sin(time * 6.5 + j.phase)) * 2.1;
        j.root.scale.set(1 + Math.sin(time * 12 + j.phase) * 0.14, 1 - Math.sin(time * 12 + j.phase) * 0.14, 1);
      }
      for (const g of goofyTwins) {
        g.root.rotation.z = Math.sin(time * 7.5 + g.side) * 0.24;
        g.root.position.y = 0.6 + Math.abs(Math.sin(time * 6.0 + g.side)) * 1.1;
        g.lArm.rotation.z = 1.8 + Math.sin(time * 11 + g.side) * 0.75;
        g.rArm.rotation.z = -1.8 - Math.sin(time * 11 + g.side) * 0.75;
      }
      for (let i = 0; i < rainbowRings.length; i++) {
        rainbowRings[i].rotation.z = time * (i % 2 === 0 ? 2.6 : -3.0);
        rainbowRings[i].position.y = 0.8 + i * 0.75 + Math.sin(time * 4.2 + i) * 0.35;
        rainbowRings[i].scale.setScalar(1 + Math.sin(time * 3.4 + i) * 0.09);
      }
    },
    update(time: number, dt: number) {
      finishBarrier.update(time);
      updateConveyorBeltsVisuals(conveyorBelts, dt);
      updateFlickerPlatforms(surfaces, flickerPlatforms, time);
      updatePlasmaPools(plasmaPools, time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.2 : -1.2);
      }
      for (const pRing of animatedPortalRings) {
        pRing.rotation.z = time * 2.5;
      }
      if (parkedRover.visible) {
        parkedRover.rotation.y = time * 0.8;
      }
      turboTex.offset.y -= dt * 2.2;
    },
  };
}
