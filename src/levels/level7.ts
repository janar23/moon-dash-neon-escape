import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import {
  createArrowDecalTexture,
  createCraterPlasmaTexture,
  createMoonSurfaceTexture,
  createTurboStripTexture,
} from '../game/textures';
import { addEndOfLevelBarrier, buildCoinSpawns } from './helpers';
import type {
  AlienSpawnSpec,
  BreakableBarricadeRuntime,
  BuiltLevel,
  CheckpointRuntime,
  LaserGateRuntime,
  PowerUpSpawn,
  StarSpawn,
  WarpPortalRuntime,
  ZoneDefinition,
} from './types';

/**
 * Level 7 — Warp Maze & Rover Gauntlet (Stealth + Teleporters + Laser Turrets + Rover Exit Bridge!)
 *
 * Electric-violet / cyan / gold orbital space station (~648m):
 *  1. Cyan Warp Deck            (+10 .. -152) — Laser Turrets, Invisibility Cloak & Cyan Warp Portal (-72 -> -108) -> Checkpoint 1 (-152)
 *  2. Magenta Stealth Corridor  (-152 .. -325) — Spotlight Patrols, Crisscross Lasers, Magenta (-178 -> -216) & Gold (-276 -> -308) Warp Portals -> Rover Hangar Checkpoint 2 (-325)
 *  3. Turret & Drone Rover Bridge (-325 .. -530) — Sweeping Rover highway flanked by Laser Turrets & chased by Meteor Drones!
 *  4. Final Gauntlet Airlock    (-530 .. -672) — Downhill turbo sprint, Breakable Barricades & Mega Ramp into Station Airlock (-648)!
 */
export function buildLevel7(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const warpPortals: WarpPortalRuntime[] = [];
  const breakableBarricades: BreakableBarricadeRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedPortalRings: THREE.Mesh[] = [];
  const animatedExitRings: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: '#b866ff',
    emissive: '#8124e8',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#10c4ec',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffcf33',
    emissive: '#ff9614',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff3de8',
    emissive: '#d614bf',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const limeGlowMat = new THREE.MeshStandardMaterial({
    color: '#6eff4d',
    emissive: '#32d916',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const stationHullMat = new THREE.MeshStandardMaterial({
    color: '#18143b',
    emissive: '#27175c',
    emissiveIntensity: 0.55,
    roughness: 0.55,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -345) return 0;
    if (z > -525) {
      const t = (-345 - z) / 180;
      return Math.sin(t * Math.PI * 2) * 24;
    }
    return 0;
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -325) return 11.5;
    if (z > -525) return 15.0; // Wide Rover Exit Bridge!
    return 14.5;
  }

  function getApproxFloorY(z: number): number {
    if (z > -525) return 0;
    if (z > -578) {
      const t = (-525 - z) / 53;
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
    opts?: { trimMat?: THREE.Material; isTurbo?: boolean },
  ): void {
    surfaces.push({ minX, maxX, minZ, maxZ, yStart, yEnd, isTurbo: opts?.isTurbo });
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
      new THREE.BoxGeometry(width, 1.6, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#d8ffe8' : '#e0e4ff',
        emissive: opts?.isTurbo ? '#195442' : '#1b1448',
        emissiveIntensity: opts?.isTurbo ? 0.9 : 0.52,
        roughness: 0.62,
      }),
    );
    deck.position.set(cx, (yStart + yEnd) * 0.5 - 0.8, cz);
    deck.rotation.x = angle;
    group.add(deck);

    const trimMat = opts?.trimMat ?? violetGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, slopeLen), trimMat);
      curb.position.set(cx + side * (width * 0.5 - 0.16), (yStart + yEnd) * 0.5 + 0.1, cz);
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
    tex.repeat.set(opts?.isTurbo ? 2 : 2.6, Math.max(1, slopeLen / 11));

    const slice = new THREE.Group();
    slice.position.set(cx, (yStart + yEnd) * 0.5, zMid);
    slice.rotation.y = yawAngle;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1.8, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#d8ffe8' : '#e0e4ff',
        emissive: opts?.isTurbo ? '#195442' : '#1b1448',
        emissiveIntensity: opts?.isTurbo ? 0.9 : 0.52,
        roughness: 0.62,
      }),
    );
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trimMat = opts?.trimMat ?? cyanGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.14, 0);
      curb.rotation.x = slopeAngle;
      slice.add(curb);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, slopeLen), trimMat);
      rail.position.set(side * (hw + 0.72), 1.4, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);
    }
    group.add(slice);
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
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), portalMat);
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

  function addCoverPillar(x: number, y: number, z: number, mat: THREE.Material): void {
    obstacles.push({ x, y, z, radius: 1.35, height: 3.8 });
    const p = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 3.8, 8), stationHullMat);
    p.position.set(x, y + 1.9, z);
    group.add(p);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.12, 8, 20), mat);
    band.rotation.x = Math.PI * 0.5;
    band.position.set(x, y + 2.4, z);
    group.add(band);
  }

  function addTurretPedestal(x: number, y: number, z: number, mat: THREE.Material): void {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 0.6, 10), stationHullMat);
    ped.position.set(x, y + 0.3, z);
    group.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.1, 8, 20), mat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(x, y + 0.62, z);
    group.add(ring);
  }

  function addCrisscrossLaser(id: string, z: number, halfW: number, phase: number): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.5, 1.1), stationHullMat);
      pylon.position.set(side * (halfW - 0.35), 2.75, 0);
      gateGroup.add(pylon);
    }
    const span = (halfW - 0.85) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff2b88',
      emissive: '#ff1268',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.96,
    });
    const hBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, span, 10), beamMat);
    hBeam.rotation.z = Math.PI * 0.5;
    gateGroup.add(hBeam);

    const vBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 10), beamMat);
    vBeam.position.y = 2.6;
    gateGroup.add(vBeam);

    let beamY = 1.6;
    let beamX = 0;
    laserGates.push({
      id,
      kind: 'crisscross',
      z,
      group: gateGroup,
      update(time: number) {
        beamY = 2.0 + Math.sin(time * 2.5 + phase) * 1.45;
        beamX = Math.sin(time * 2.1 + phase * 1.3) * (halfW - 2.0);
        hBeam.position.y = beamY;
        vBeam.position.x = beamX;
      },
      checkHit(pos: THREE.Vector3, height: number, radius: number) {
        if (Math.abs(pos.z - z) > radius + 0.3) return false;
        const hitH = beamY >= pos.y + 0.15 && beamY <= pos.y + height - 0.05;
        const hitV = Math.abs(pos.x - beamX) < radius + 0.35 && pos.y < 5.0;
        return hitH || hitV;
      },
    });
    group.add(gateGroup);
  }

  function addBreakableBarricade(id: string, z: number, xOffset = 0, halfW = 4.6): void {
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
      new THREE.MeshBasicMaterial({ color: '#b866ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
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

  function addTurboPad(zCenter: number, xOffset = 0, width = 8.5, length = 14): void {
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
      new THREE.MeshStandardMaterial({ map: tTex, color: '#c8ffdc', emissive: '#22c988', emissiveIntensity: 1.0 }),
    );
    pad.position.set(cx, y + 0.05, zCenter);
    group.add(pad);
  }

  function addJumpRamp(zMax: number, zMin: number, yBase: number, yTop: number, launchPower: number): void {
    const halfW = 10.5;
    const len = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const dy = yTop - yBase;
    const slopeLen = Math.hypot(len, dy);
    const angle = Math.atan2(dy, len);
    surfaces.push({
      minX: -halfW,
      maxX: halfW,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase + 0.05,
      yEnd: yTop,
      isLaunchPad: true,
      launchPower,
    });
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, 0.72, slopeLen),
      new THREE.MeshStandardMaterial({ color: '#ffe070', emissive: '#ffaa14', emissiveIntensity: 1.0 }),
    );
    ramp.position.set(0, (yBase + yTop) * 0.5 - 0.25, cz);
    ramp.rotation.x = angle;
    group.add(ramp);
  }

  function addVoidChasm(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(2.5, Math.max(1, Math.round(length / 12)));
    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 24, length + 8),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#9c5cff' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);
  }

  function addCheckpointArch(index: number, label: string, z: number, spawnInRover = false): void {
    const cx = trackCenterXAtZ(z);
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(cx, y, z);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#14a6d9',
      emissiveIntensity: 1.3,
    });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 7.8, 8), pillarMat);
      p.position.set(side * (hw - 1.2), 3.9, 0);
      beaconGroup.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((hw - 1.2) * 2, 0.6, 0.75), pillarMat);
    bar.position.set(0, 7.6, 0);
    beaconGroup.add(bar);
    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(cx, y + 0.1, z - 2.4),
      spawnInRover,
      reached: false,
      beaconGroup,
      setActivated(active: boolean) {
        const col = active ? '#66ff44' : '#2cf4ff';
        pillarMat.color.set(col);
        pillarMat.emissive.set(active ? '#32d916' : '#14a6d9');
      },
    });
  }

  // =========================================================================
  // PHASE 1: WARP MAZE & TURRET STEALTH CORRIDORS (+10 .. -325)
  // =========================================================================
  // Deck 1A (+10 .. -78) -> Cyan Warp Portal (-72) leaps across deep space chasm to Deck 1B (-104)!
  addDeck(-11.5, 11.5, -78, 10, 0, 0, { trimMat: cyanGlowMat });
  addCoverPillar(-4.5, 0, -28, cyanGlowMat);
  addCoverPillar(4.5, 0, -48, violetGlowMat);
  addTurretPedestal(-8.8, 0, -38, magentaGlowMat);
  addTurretPedestal(8.8, 0, -60, magentaGlowMat);

  addVoidChasm(-78, -104, 24, -10);
  addDeck(-11.5, 11.5, -184, -104, 0, 0, { trimMat: violetGlowMat });

  // Matched CYAN Warp Portal Pair!
  addWarpPortalPair(
    'warp-cyan',
    'CYAN WARP',
    '#2cf4ff',
    new THREE.Vector3(0, 0, -72),
    new THREE.Vector3(0, 0, -108),
  );

  addCrisscrossLaser('l7-cc-1', -132, 11.5, 0);
  addCheckpointArch(1, 'CHECKPOINT 1', -152, false);

  // Deck 2A (-152 .. -184) -> Magenta Warp Portal (-178) warps across laser bulkhead to Deck 2B (-212)!
  addCoverPillar(-4.2, 0, -166, goldGlowMat);
  addVoidChasm(-184, -212, 24, -10);
  addDeck(-11.5, 11.5, -282, -212, 0, 0, { trimMat: magentaGlowMat });

  // Matched MAGENTA Warp Portal Pair!
  addWarpPortalPair(
    'warp-magenta',
    'MAGENTA WARP',
    '#ff3de8',
    new THREE.Vector3(0, 0, -178),
    new THREE.Vector3(0, 0, -216),
  );

  // Stealth & Turret Vault (-216 .. -278)
  addCoverPillar(5.0, 0, -230, cyanGlowMat);
  addCoverPillar(-5.0, 0, -248, goldGlowMat);
  addTurretPedestal(-9.0, 0, -236, goldGlowMat);
  addTurretPedestal(9.0, 0, -262, goldGlowMat);
  addCrisscrossLaser('l7-cc-2', -254, 11.5, 1.4);

  addVoidChasm(-282, -304, 24, -10);
  addDeck(-11.5, 11.5, -338, -304, 0, 0, { trimMat: goldGlowMat });

  // Matched GOLD Warp Portal Pair -> Directly into Station Rover Hangar!
  addWarpPortalPair(
    'warp-gold',
    'GOLD WARP',
    '#ffcf33',
    new THREE.Vector3(0, 0, -276),
    new THREE.Vector3(0, 0, -308),
  );

  // Parked glowing Moon Rover at Station Hangar (-325)
  const parkedRover = new THREE.Group();
  parkedRover.position.set(0, 0.4, -325);
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 5.0), violetGlowMat);
  rBody.position.y = 1.05;
  parkedRover.add(rBody);
  const rCab = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), cyanGlowMat);
  rCab.scale.set(1.1, 0.72, 1.3);
  rCab.position.set(0, 1.9, 0.2);
  parkedRover.add(rCab);
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-1.65, 1.65]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.52, 14), goldGlowMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(sx, 0.68, sz);
      parkedRover.add(wheel);
    }
  }
  group.add(parkedRover);
  addCheckpointArch(2, 'STATION ROVER HANGAR', -325, true);

  // =========================================================================
  // PHASE 2: HIGH-SPEED DRIFT MOON ROVER EXIT BRIDGE (-338 .. -672)
  // =========================================================================
  for (let z = -338; z > -525; z -= 8) {
    const trim = Math.abs(z) % 16 === 0 ? violetGlowMat : cyanGlowMat;
    addBridgeSlice(z, z - 8, 0, 0, { trimMat: trim });
  }
  addTurboPad(-372, 10, 8.5, 14);
  addBreakableBarricade('l7-bar-1', -406, 0, 5.2);
  addTurboPad(-450, -10, 8.5, 14);
  addBreakableBarricade('l7-bar-2', -488, 0, 5.2);

  // Flanking Laser Turret platforms along the Rover Exit Bridge!
  addTurretPedestal(trackCenterXAtZ(-390) - 12.2, 0, -390, magentaGlowMat);
  addTurretPedestal(trackCenterXAtZ(-468) + 12.2, 0, -468, goldGlowMat);

  // Downhill Turbo Sprint + Mega Jump into Station Airlock (-525 .. -672)
  for (let z = -525; z > -578; z -= 11) {
    addBridgeSlice(z, z - 11, getApproxFloorY(z), getApproxFloorY(z - 11), {
      trimMat: goldGlowMat,
      isTurbo: true,
    });
  }
  addJumpRamp(-566, -578, -3.5, -0.4, 18.6);
  addVoidChasm(-578, -612, 29, -15.0);

  for (const [y, z, mat] of [
    [4.6, -589, violetGlowMat],
    [5.2, -598, cyanGlowMat],
    [3.8, -607, goldGlowMat],
  ] as const) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.24, 12, 32), mat);
    r.position.set(0, y, z);
    group.add(r);
    animatedRings.push(r);
  }

  addBridgeSlice(-612, -672, -4.5, -4.5, { trimMat: limeGlowMat });
  const goalPosition = new THREE.Vector3(0, -4.5, -648);

  // Towering Orbital Station Airlock
  const airlock = new THREE.Group();
  airlock.position.copy(goalPosition);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 10.8, 0.55, 36), limeGlowMat);
  base.position.y = 0.25;
  airlock.add(base);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.78, 12, 36, Math.PI), violetGlowMat);
  arch.position.set(0, 0.3, -2);
  airlock.add(arch);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(7.2 - i * 0.9, 0.22, 10, 32), goldGlowMat);
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 2.8 + i * 3.6;
    airlock.add(r);
    animatedExitRings.push(r);
  }
  const goalLight = new THREE.PointLight('#6eff4d', 7, 60);
  goalLight.position.set(0, 12, 0);
  airlock.add(goalLight);
  group.add(airlock);

  // Solid Glowing End-of-Level Barrier right behind Station Airlock!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 14.5, {
    primaryColor: '#b866ff',
    accentColor: '#6eff4d',
    backOffset: 13.0,
    height: 13.5,
  });

  // Electric-violet orbital corridor arches
  for (let z = -12; z >= -570; z -= 28) {
    if ((z < -76 && z > -106) || (z < -182 && z > -214) || (z < -280 && z > -306)) continue;
    const cx = trackCenterXAtZ(z);
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    const sArch = new THREE.Mesh(
      new THREE.TorusGeometry(hw + 1.2, 0.34, 8, 28, Math.PI),
      Math.abs(z) % 56 === 0 ? violetGlowMat : cyanGlowMat,
    );
    sArch.position.set(cx, y, z);
    group.add(sArch);
  }

  // Floor guide arrows
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0.9, depthWrite: false });
  const arrowGeo = new THREE.PlaneGeometry(4.2, 4.2);
  for (const z of [-14, -46, -120, -162, -234, -264, -318, -366, -432, -498, -548]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.1, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS & 26 SPINNING GOLD COINS
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    { id: 'l7-star-1', position: new THREE.Vector3(0, 1.8, -20) },
    { id: 'l7-star-2', position: new THREE.Vector3(4.5, 1.8, -38) },
    { id: 'l7-star-3', position: new THREE.Vector3(-4.5, 1.8, -58) },
    { id: 'l7-star-4', position: new THREE.Vector3(0, 1.8, -120) },
    { id: 'l7-star-5', position: new THREE.Vector3(0, 2.4, -142) },
    { id: 'l7-star-6', position: new THREE.Vector3(4.0, 1.8, -166) },
    { id: 'l7-star-7', position: new THREE.Vector3(-4.5, 1.8, -228) },
    { id: 'l7-star-8', position: new THREE.Vector3(4.5, 1.8, -246) },
    { id: 'l7-star-9', position: new THREE.Vector3(0, 2.2, -264) },
    { id: 'l7-star-10', position: new THREE.Vector3(0, 1.8, -316) },
    { id: 'l7-star-11', position: new THREE.Vector3(trackCenterXAtZ(-366), 1.9, -366) },
    { id: 'l7-star-12', position: new THREE.Vector3(trackCenterXAtZ(-398), 1.9, -398) },
    { id: 'l7-star-13', position: new THREE.Vector3(trackCenterXAtZ(-430), 1.9, -430) },
    { id: 'l7-star-14', position: new THREE.Vector3(trackCenterXAtZ(-464), 1.9, -464) },
    { id: 'l7-star-15', position: new THREE.Vector3(trackCenterXAtZ(-496), 1.9, -496) },
    { id: 'l7-star-16', position: new THREE.Vector3(0, getApproxFloorY(-540) + 1.9, -540) },
    { id: 'l7-star-17', position: new THREE.Vector3(0, getApproxFloorY(-558) + 1.9, -558) },
    { id: 'l7-star-18', position: new THREE.Vector3(0, 4.6, -589) },
    { id: 'l7-star-19', position: new THREE.Vector3(0, 5.2, -598) },
    { id: 'l7-star-20', position: new THREE.Vector3(0, 3.8, -607) },
  ];

  const coinSpawns = buildCoinSpawns('l7', [
    [0, 1.4, -12], [-4.5, 1.4, -32], [4.5, 1.4, -52], [0, 1.4, -66],
    [0, 1.4, -114], [-4, 1.4, -138], [4, 1.4, -162], [0, 1.4, -172],
    [0, 1.4, -222], [-5, 1.4, -238], [5, 1.4, -256], [0, 1.4, -270],
    [0, 1.4, -312],
    [trackCenterXAtZ(-352), 1.6, -352], [trackCenterXAtZ(-378) + 6, 1.6, -378],
    [trackCenterXAtZ(-406), 1.6, -406], [trackCenterXAtZ(-422) - 5, 1.6, -422],
    [trackCenterXAtZ(-448) - 8, 1.6, -448], [trackCenterXAtZ(-476) + 5, 1.6, -476],
    [trackCenterXAtZ(-492), 1.6, -492], [trackCenterXAtZ(-512), 1.6, -512],
    [0, getApproxFloorY(-534) + 1.6, -534], [0, getApproxFloorY(-550) + 1.6, -550],
    [0, getApproxFloorY(-564) + 1.6, -564], [-4, -3.0, -626], [4, -3.0, -626],
  ]);

  // All 4 NEW Power-Ups featured in Level 7!
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l7-pu-cloak-1', kind: 'cloak', position: new THREE.Vector3(0, 1.6, -24) },
    { id: 'l7-pu-timeslow-1', kind: 'timeslow', position: new THREE.Vector3(0, 1.6, -122) },
    { id: 'l7-pu-cloak-2', kind: 'cloak', position: new THREE.Vector3(0, 1.6, -222) },
    { id: 'l7-pu-magnet-1', kind: 'magnet', position: new THREE.Vector3(trackCenterXAtZ(-356), 1.8, -356) },
    { id: 'l7-pu-triple-1', kind: 'triplefreeze', position: new THREE.Vector3(trackCenterXAtZ(-418), 1.8, -418) },
    { id: 'l7-pu-shield-1', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-478), 1.8, -478) },
    { id: 'l7-pu-speed-1', kind: 'speed', position: new THREE.Vector3(0, getApproxFloorY(-536) + 1.8, -536) },
  ];

  // Laser Turrets + Spotlight Patrols + Meteor Drones & Rover Drones!
  const alienSpawns: AlienSpawnSpec[] = [
    // Phase 1 Turrets & Spotlight Patrols
    {
      id: 'l7-turret-1',
      kind: 'turret',
      spawnPos: new THREE.Vector3(-8.8, 0.6, -38),
      speed: 0,
      color: '#ff3de8',
      fireInterval: 2.3,
    },
    {
      id: 'l7-turret-2',
      kind: 'turret',
      spawnPos: new THREE.Vector3(8.8, 0.6, -60),
      speed: 0,
      color: '#2cf4ff',
      fireInterval: 2.4,
    },
    {
      id: 'l7-patrol-1',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(-4, 0, -142),
      patrolMinX: -8.5,
      patrolMaxX: 8.5,
      speed: 5.8,
      color: '#ff3de8',
    },
    {
      id: 'l7-turret-3',
      kind: 'turret',
      spawnPos: new THREE.Vector3(-9.0, 0.6, -236),
      speed: 0,
      color: '#ffcf33',
      fireInterval: 2.2,
    },
    {
      id: 'l7-patrol-2',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(4, 0, -248),
      patrolMinX: -8.5,
      patrolMaxX: 8.5,
      speed: 6.2,
      color: '#2cf4ff',
    },
    {
      id: 'l7-turret-4',
      kind: 'turret',
      spawnPos: new THREE.Vector3(9.0, 0.6, -262),
      speed: 0,
      color: '#b866ff',
      fireInterval: 2.1,
    },
    // Phase 2 Rover Exit Bridge: Flanking Turrets + Meteor Drones + Chasing Drone!
    {
      id: 'l7-turret-5',
      kind: 'turret',
      spawnPos: new THREE.Vector3(trackCenterXAtZ(-390) - 12.2, 0.6, -390),
      speed: 0,
      color: '#ff3de8',
      fireInterval: 2.1,
    },
    {
      id: 'l7-turret-6',
      kind: 'turret',
      spawnPos: new THREE.Vector3(trackCenterXAtZ(-468) + 12.2, 0.6, -468),
      speed: 0,
      color: '#ffcf33',
      fireInterval: 2.0,
    },
    {
      id: 'l7-drone-1',
      kind: 'drone',
      spawnPos: new THREE.Vector3(-4, 2.2, -310),
      activateZ: -332,
      speed: 28.5,
      color: '#ff3de8',
      hoverHeight: 2.1,
      swoopOffsetX: -3.8,
    },
    {
      id: 'l7-meteor-1',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(4, 8.8, -370),
      activateZ: -342,
      speed: 31,
      color: '#ffbe2e',
      hoverHeight: 8.8,
      swoopOffsetX: 4.0,
      fireInterval: 2.05,
    },
    {
      id: 'l7-meteor-2',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(-4, 9.0, -490),
      activateZ: -455,
      speed: 32,
      color: '#ff425e',
      hoverHeight: 9.0,
      swoopOffsetX: -4.2,
      fireInterval: 1.95,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'ZONE 1 · CYAN WARP DECK', startZ: 12, endZ: -152 },
    {
      name: 'ZONE 2 · MAGENTA STEALTH CORRIDOR',
      startZ: -152,
      endZ: -325,
      bannerTitle: 'STEALTH & WARP CORRIDOR 🌀',
      bannerSub: 'Grab Invisibility Cloak to slip past Turrets & Spotlights, or freeze them!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 3 · ROVER GAUNTLET BRIDGE',
      startZ: -325,
      endZ: -525,
      bannerTitle: 'PHASE 2: ROVER EXIT GAUNTLET! 🚙🔥',
      bannerSub: 'Outrun Meteor Drones & freeze flanking Laser Turrets!',
      bannerVariant: 'warn',
    },
    {
      name: 'ZONE 4 · STATION AIRLOCK EXIT',
      startZ: -525,
      endZ: -672,
      bannerTitle: 'STATION AIRLOCK AHEAD! 🏁',
      bannerSub: 'Hit the mega jump straight into the Orbital Airlock!',
      bannerVariant: 'good',
    },
  ];

  return {
    levelNumber: 7,
    id: 'level-7',
    title: 'Warp Maze & Rover Gauntlet',
    subtitle: 'Color-coded Warp Portals, Laser Turrets, Invisibility Cloak & Rover Exit Bridge!',
    mode: 'hybrid',
    environmentTheme: 'warp',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 10.5,
    goalLabel: 'STATION AIRLOCK',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    warpPortals,
    breakableBarricades,
    checkpoints,
    checkpointMarkerFractions: [152 / 648, 325 / 648],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -560 ? -14.0 : -8.5),
    roverHangarZ: -325,
    roverHangarSpawn: new THREE.Vector3(0, 0.1, -329),
    parkedRoverMesh: parkedRover,
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.2 : -1.2);
      }
      for (let i = 0; i < animatedPortalRings.length; i++) {
        animatedPortalRings[i].rotation.z = time * (i % 2 === 0 ? 2.2 : -2.2);
      }
      for (let i = 0; i < animatedExitRings.length; i++) {
        animatedExitRings[i].position.y = 2.8 + i * 3.6 + Math.sin(time * 2.4 + i) * 0.45;
        animatedExitRings[i].rotation.z = time * (1.4 + i * 0.25);
      }
      if (parkedRover.visible) {
        parkedRover.rotation.y = time * 0.75;
      }
      turboTex.offset.y -= dt * 2.2;
    },
  };
}
