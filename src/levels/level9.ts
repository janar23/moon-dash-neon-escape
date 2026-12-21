import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import {
  createArrowDecalTexture,
  createCraterPlasmaTexture,
  createMoonSurfaceTexture,
  createTurboStripTexture,
} from '../game/textures';
import {
  addEndOfLevelBarrier,
  addFlickerPlatform,
  buildCoinSpawns,
  updateFlickerPlatforms,
} from './helpers';
import type {
  AlienSpawnSpec,
  BouncePadRuntime,
  BreakableBarricadeRuntime,
  BuiltLevel,
  CheckpointRuntime,
  FlickerPlatformRuntime,
  LaserGateRuntime,
  PowerUpSpawn,
  StarSpawn,
  WarpPortalRuntime,
  ZoneDefinition,
} from './types';

/**
 * Level 9 — Asteroid Sky-Bridge GP (Mega Jetpack + Flickering Platforms + Warp Portals + Orbital Rover GP!)
 *
 * High-altitude deep-indigo aurora nebula sky-bridge orbiting a ringed planet & asteroid silhouettes (~676m):
 *  Phase 1 — On-Foot Orbital Sky Gauntlet (+12 .. -315):
 *   - Zone 1: Flickering Sky-Steps (+12 .. -162) — Disappearing/flickering stepping platforms (fair pulse telegraph, slowed by Time-Slow!), Bounce Pads, Cyan Warp Portal (-106 -> -144), Spotlight Patrol -> Checkpoint 1 (-160)
 *   - Zone 2: Orbital Turret & Warp Spire (-162 .. -315) — Elevated flickering bridges, Laser Turrets, Invisibility Cloak, Gold Warp Portal (-244 -> -282) -> Sky Hangar Checkpoint 2 (-312)
 *  Phase 2 — High-Altitude Drift Moon Rover GP (-315 .. -696):
 *   - Zone 3: Aurora Sky-Ramp GP (-315 .. -525) — Sweeping banked neon drift curves, Breakable Barricades, Turbo Pads, Meteor Drones!
 *   - Zone 4: Twin Mega Gap Jumps & Citadel Dock (-525 .. -696) — Two soaring orbital mega jumps through floating aurora rings -> Citadel Dock (-676)!
 */
export function buildLevel9(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const bouncePads: BouncePadRuntime[] = [];
  const flickerPlatforms: FlickerPlatformRuntime[] = [];
  const warpPortals: WarpPortalRuntime[] = [];
  const breakableBarricades: BreakableBarricadeRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedPortalRings: THREE.Mesh[] = [];
  const animatedDockRings: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const auroraCyanMat = new THREE.MeshStandardMaterial({
    color: '#4cf8ff',
    emissive: '#10d4ec',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const auroraMintMat = new THREE.MeshStandardMaterial({
    color: '#5effc8',
    emissive: '#18db96',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: '#c46eff',
    emissive: '#8f24f2',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe047',
    emissive: '#ffaa14',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const skyDeckMatBase = new THREE.MeshStandardMaterial({
    color: '#1b1d52',
    emissive: '#29226e',
    emissiveIntensity: 0.55,
    roughness: 0.52,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -336) return 0;
    if (z > -525) {
      const t = (-336 - z) / 189;
      return Math.sin(t * Math.PI * 2.2) * 26;
    }
    return 0;
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -315) return 11.5;
    if (z > -525) return 16.0;
    return 15.0;
  }

  function getApproxFloorY(z: number): number {
    if (z > -160) return 0;
    if (z > -315) return 2.4;
    if (z > -525) return 2.4;
    if (z > -570) {
      const t = (-525 - z) / 45;
      return THREE.MathUtils.lerp(2.4, -1.5, THREE.MathUtils.clamp(t, 0, 1));
    }
    return -1.5;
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
      new THREE.BoxGeometry(width, 1.6, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#ccfff0' : '#dceeff',
        emissive: opts?.isTurbo ? '#12685a' : '#182462',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.54,
        roughness: 0.58,
      }),
    );
    deck.position.set(cx, (yStart + yEnd) * 0.5 - 0.8, cz);
    deck.rotation.x = angle;
    group.add(deck);

    const trimMat = opts?.trimMat ?? auroraCyanMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, slopeLen), trimMat);
      curb.position.set(cx + side * (width * 0.5 - 0.17), (yStart + yEnd) * 0.5 + 0.12, cz);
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
      new THREE.BoxGeometry(width, 1.7, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#ccfff0' : '#dceeff',
        emissive: opts?.isTurbo ? '#12685a' : '#182462',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.54,
        roughness: 0.58,
      }),
    );
    deck.position.y = -0.85;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trimMat = opts?.trimMat ?? auroraCyanMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.16, 0);
      curb.rotation.x = slopeAngle;
      slice.add(curb);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, slopeLen), violetGlowMat);
      rail.position.set(side * (hw + 0.72), 1.45, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);
    }
    group.add(slice);
  }

  function addBouncePad(id: string, x: number, y: number, z: number, bouncePower = 15.8, forwardBoost = 15): void {
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.45, 22), skyDeckMatBase);
    base.position.y = 0.22;
    padGroup.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.28, 22), auroraMintMat);
    top.position.y = 0.58;
    padGroup.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.14, 8, 26), auroraCyanMat);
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
      targetPosition: exitPos.clone().add(new THREE.Vector3(0, 0.14, -2.6)),
      targetYaw: 0,
      radius: 2.7,
      mesh: entryMesh,
    });
  }

  function addSkyArch(z: number, halfW: number, yBase: number, mat: THREE.Material): void {
    const cx = trackCenterXAtZ(z);
    const arch = new THREE.Group();
    arch.position.set(cx, yBase, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(halfW + 1.2, 0.3, 8, 28, Math.PI), mat);
    arch.add(ring);
    group.add(arch);
  }

  function addNebulaChasm(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(3, Math.max(1, Math.round(length / 12)));
    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 32, length + 10),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#4c7dff' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);
  }

  function addCoverPillar(x: number, y: number, z: number): void {
    obstacles.push({ x, y, z, radius: 1.35, height: 3.8 });
    const p = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 3.8, 8), skyDeckMatBase);
    p.position.set(x, y + 1.9, z);
    group.add(p);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.14, 8, 20), auroraMintMat);
    band.rotation.x = Math.PI * 0.5;
    band.position.set(x, y + 2.4, z);
    group.add(band);
  }

  function addLaserGate(id: string, z: number, yBase: number, halfW: number, phase: number): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, yBase, z);
    const span = (halfW - 0.8) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff3de8',
      emissive: '#e014c8',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.95,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, span, 10), beamMat);
    beam.rotation.z = Math.PI * 0.5;
    gateGroup.add(beam);

    let beamY = yBase + 1.8;
    laserGates.push({
      id,
      kind: 'vertical',
      z,
      group: gateGroup,
      update(time: number) {
        const localY = 2.0 + Math.sin(time * 2.3 + phase) * 1.45;
        beam.position.y = localY;
        beamY = yBase + localY;
      },
      checkHit(pos: THREE.Vector3, height: number, radius: number) {
        if (Math.abs(pos.z - z) > radius + 0.3) return false;
        return beamY >= pos.y + 0.18 && beamY <= pos.y + height - 0.05;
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
      const slat = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.34, 0.32), auroraCyanMat);
      slat.position.y = barY;
      barGroup.add(slat);
    }
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 1.9, height - 0.3),
      new THREE.MeshBasicMaterial({ color: '#c46eff', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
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

  function addTurboPad(zCenter: number, xOffset = 0, width = 8.4, length = 14): void {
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
      new THREE.MeshStandardMaterial({ map: tTex, color: '#c8fff2', emissive: '#18c896', emissiveIntensity: 1.0 }),
    );
    pad.position.set(cx, y + 0.05, zCenter);
    group.add(pad);
  }

  function addFloatingRing(x: number, y: number, z: number, radius: number, mat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.26, 10, 32), mat);
    ring.position.set(x, y, z);
    group.add(ring);
    animatedRings.push(ring);
  }

  function addCheckpointArch(
    index: number,
    label: string,
    z: number,
    yBase: number,
    halfW: number,
    spawnInRover = false,
  ): void {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, yBase, z);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#4cf8ff',
      emissive: '#14a6d9',
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 7.6, 8), pillarMat);
      p.position.set(side * (halfW - 1.2), 3.8, 0);
      beaconGroup.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((halfW - 1.2) * 2, 0.55, 0.7), pillarMat);
    bar.position.y = 7.4;
    beaconGroup.add(bar);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry((halfW - 1) * 2, 0.65),
      new THREE.MeshBasicMaterial({ color: '#4cf8ff', transparent: true, opacity: 0.75 }),
    );
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.y = 0.07;
    beaconGroup.add(strip);
    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(0, yBase + 0.12, z - 2.0),
      spawnInRover,
      reached: false,
      beaconGroup,
      setActivated(active: boolean) {
        const col = active ? '#66ff44' : '#4cf8ff';
        const em = active ? '#32d916' : '#14a6d9';
        pillarMat.color.set(col);
        pillarMat.emissive.set(em);
        (strip.material as THREE.MeshBasicMaterial).color.set(col);
      },
    });
  }

  // =========================================================================
  // PHASE 1: ORBITAL SKY-BRIDGE GAUNTLET (+12 .. -315)
  // =========================================================================
  // Launch Deck (+12 .. -34)
  addDeck(-11.5, 11.5, -34, 12, 0, 0, { trimMat: auroraCyanMat });

  // Flickering Stepping Platform Gauntlet 1 (-34 .. -82) — alternating phased glowing pads over nebula abyss!
  addNebulaChasm(-34, -84, 28, -11.0);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-1', -4.8, 4.8, -46, -36, 0.2, 0.0, 5.2);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-2', -8.8, -0.5, -58, -48, 0.5, 1.4, 5.2);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-3', 0.5, 8.8, -58, -48, 0.5, 3.6, 5.2);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-4', -4.8, 4.8, -71, -60, 0.8, 2.2, 5.2);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-5', -5.4, 5.4, -82, -73, 0.4, 0.6, 5.2);

  // Mid Sky Plaza (-82 .. -112) with Spotlight Patrol + Cover Pillars + Cyan Warp Portal!
  addDeck(-11.5, 11.5, -114, -82, 0, 0, { trimMat: violetGlowMat });
  addCoverPillar(-4.8, 0, -94);
  addCoverPillar(4.8, 0, -100);
  addNebulaChasm(-114, -142, 26, -11.0);

  // Elevated Sky Spire Deck (-142 .. -184, y = 2.4) reached via Cyan Warp Portal!
  addDeck(-11.5, 11.5, -184, -142, 2.4, 2.4, { trimMat: auroraMintMat });
  addWarpPortalPair(
    'l9-cyan-warp',
    'CYAN SKY WARP',
    '#2cf4ff',
    new THREE.Vector3(0, 0, -108),
    new THREE.Vector3(0, 2.4, -146),
  );
  addCheckpointArch(1, 'CHECKPOINT 1', -160, 2.4, 11.5, false);

  // Zone 2: Elevated Flickering Sky-Steps + Bounce Pad + Turrets (-184 .. -250)
  addNebulaChasm(-184, -220, 28, -9.5);
  addBouncePad('l9-bp-1', 0, 2.4, -180, 15.2, 14);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-6', -5.2, 5.2, -198, -188, 2.6, 0.5, 5.0);
  addFlickerPlatform(group, surfaces, flickerPlatforms, 'l9-fp-7', -5.2, 5.2, -212, -202, 2.8, 2.6, 5.0);

  addDeck(-11.5, 11.5, -252, -220, 2.4, 2.4, { trimMat: violetGlowMat });
  addLaserGate('l9-laser-1', -232, 2.4, 11.5, 0.6);
  addNebulaChasm(-252, -280, 28, -9.5);

  // Sky Rover Hangar (-280 .. -336, y = 2.4) reached via Gold Warp Portal!
  addDeck(-16.0, 16.0, -336, -280, 2.4, 2.4, { trimMat: goldGlowMat });
  addWarpPortalPair(
    'l9-gold-warp',
    'GOLD HANGAR WARP',
    '#ffe047',
    new THREE.Vector3(0, 2.4, -246),
    new THREE.Vector3(0, 2.4, -284),
  );
  addCheckpointArch(2, 'SKY ROVER HANGAR', -312, 2.4, 16.0, true);

  // Parked Aurora Drift Moon Rover in the Sky Hangar!
  const parkedRover = new THREE.Group();
  parkedRover.position.set(0, 2.65, -312);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 5.2), auroraCyanMat);
  chassis.position.y = 1.0;
  parkedRover.add(chassis);
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.05, 2.4),
    new THREE.MeshStandardMaterial({ color: '#e6d4ff', emissive: '#c46eff', emissiveIntensity: 1.0, transparent: true, opacity: 0.78 }),
  );
  canopy.position.set(0, 1.9, 0.2);
  parkedRover.add(canopy);
  for (const wx of [-1.8, 1.8]) {
    for (const wz of [-1.7, 1.7]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.55, 14), auroraMintMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.7, wz);
      parkedRover.add(wheel);
    }
  }
  const hangarRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.22, 10, 32), goldGlowMat);
  hangarRing.rotation.x = Math.PI * 0.5;
  hangarRing.position.y = 0.15;
  parkedRover.add(hangarRing);
  group.add(parkedRover);

  for (let z = -16; z >= -300; z -= 44) {
    addSkyArch(z, 11.5, getApproxFloorY(z), z % 88 === 0 ? auroraCyanMat : violetGlowMat);
  }

  // =========================================================================
  // PHASE 2: ORBITAL SKY-RAMP DRIFT MOON ROVER GP (-336 .. -696)
  // =========================================================================
  for (let z = -336; z > -525; z -= 8) {
    addBridgeSlice(z, z - 8, 2.4, 2.4, { trimMat: Math.abs(z) % 16 === 0 ? auroraCyanMat : auroraMintMat });
  }
  addTurboPad(-358, 0, 8.8, 14);
  addBreakableBarricade('l9-bar-1', -386, -5.5, 4.8);
  addTurboPad(-420, 0, 8.8, 14);
  addBreakableBarricade('l9-bar-2', -452, 5.5, 4.8);
  addTurboPad(-488, 0, 9.2, 14);

  for (let z = -352; z >= -508; z -= 52) {
    addSkyArch(z, 16.0, 2.4, auroraMintMat);
  }

  // Downhill GP Runway (-525 .. -570) + Twin Mega Gap Jumps!
  for (let z = -525; z > -570; z -= 9) {
    addBridgeSlice(z, z - 9, getApproxFloorY(z), getApproxFloorY(z - 9), {
      trimMat: auroraMintMat,
      isTurbo: true,
    });
  }
  addBreakableBarricade('l9-bar-3', -546, 0, 5.2);

  // Mega Jump 1 (-578 .. -612) -> Sky Landing Island (-612 .. -634) -> Mega Jump 2 (-634 .. -654) -> Citadel Dock!
  addDeck(-11.5, 11.5, -578, -568, -1.4, 2.0, {
    isLaunchPad: true,
    launchPower: 18.8,
    trimMat: goldGlowMat,
  });
  addNebulaChasm(-578, -612, 34, -14.5);
  addFloatingRing(0, 7.2, -590, 5.8, auroraCyanMat);
  addFloatingRing(0, 6.8, -602, 6.0, violetGlowMat);

  addDeck(-14.5, 14.5, -636, -612, -1.5, -1.5, { trimMat: auroraCyanMat, isTurbo: true });
  addDeck(-11.0, 11.0, -644, -634, -1.4, 1.4, {
    isLaunchPad: true,
    launchPower: 16.5,
    trimMat: auroraMintMat,
  });
  addNebulaChasm(-644, -658, 34, -14.5);
  addFloatingRing(0, 5.6, -651, 5.8, goldGlowMat);

  // Citadel Dock Finish Pad (-658 .. -702, y = -1.5)
  addDeck(-16.5, 16.5, -702, -658, -1.5, -1.5, { trimMat: auroraMintMat });
  const goalPosition = new THREE.Vector3(0, -1.5, -676);

  const dockGroup = new THREE.Group();
  dockGroup.position.copy(goalPosition);
  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(10.0, 11.2, 0.6, 36), auroraMintMat);
  padBase.position.y = 0.25;
  dockGroup.add(padBase);
  const padBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 7.6, 44, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#5effc8',
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  padBeam.position.y = 22;
  dockGroup.add(padBeam);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(6.8 - i * 1.4, 0.2, 10, 32),
      i === 0 ? goldGlowMat : i === 1 ? auroraCyanMat : violetGlowMat,
    );
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 1.6 + i * 2.1;
    dockGroup.add(r);
    animatedDockRings.push(r);
  }
  const dockLight = new THREE.PointLight('#5effc8', 7, 62);
  dockLight.position.set(0, 12, 0);
  dockGroup.add(dockLight);
  group.add(dockGroup);

  // Solid Glowing End-of-Level Barrier right behind the Citadel Dock!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 15.0, {
    primaryColor: '#4cf8ff',
    accentColor: '#ffe047',
    backOffset: 10.5,
    height: 12.5,
  });

  // Floor Guide Arrows
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0.9, depthWrite: false });
  const arrowGeo = new THREE.PlaneGeometry(4.0, 4.0);
  for (const z of [-12, -90, -152, -172, -226, -296, -346, -402, -468, -514, -554, -624]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.12, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS (10 Phase 1 + 10 Phase 2 Sky-Ramp GP!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Phase 1 (10)
    { id: 'l9-star-1', position: new THREE.Vector3(0, 2.0, -41) },
    { id: 'l9-star-2', position: new THREE.Vector3(-4.5, 2.3, -53) },
    { id: 'l9-star-3', position: new THREE.Vector3(0, 2.6, -65) },
    { id: 'l9-star-4', position: new THREE.Vector3(0, 1.8, -96) },
    { id: 'l9-star-5', position: new THREE.Vector3(0, 4.2, -154) },
    { id: 'l9-star-6', position: new THREE.Vector3(0, 4.8, -193) },
    { id: 'l9-star-7', position: new THREE.Vector3(0, 4.8, -207) },
    { id: 'l9-star-8', position: new THREE.Vector3(0, 4.6, -232) },
    { id: 'l9-star-9', position: new THREE.Vector3(-5.0, 4.2, -294) },
    { id: 'l9-star-10', position: new THREE.Vector3(5.0, 4.2, -294) },
    // Phase 2 Sky-Ramp GP (10)
    { id: 'l9-star-11', position: new THREE.Vector3(trackCenterXAtZ(-358), 4.3, -358) },
    { id: 'l9-star-12', position: new THREE.Vector3(trackCenterXAtZ(-386) - 5.5, 4.3, -386) },
    { id: 'l9-star-13', position: new THREE.Vector3(trackCenterXAtZ(-420), 4.3, -420) },
    { id: 'l9-star-14', position: new THREE.Vector3(trackCenterXAtZ(-452) + 5.5, 4.3, -452) },
    { id: 'l9-star-15', position: new THREE.Vector3(trackCenterXAtZ(-488), 4.3, -488) },
    { id: 'l9-star-16', position: new THREE.Vector3(0, getApproxFloorY(-546) + 1.9, -546) },
    { id: 'l9-star-17', position: new THREE.Vector3(0, 7.2, -590) },
    { id: 'l9-star-18', position: new THREE.Vector3(0, 6.8, -602) },
    { id: 'l9-star-19', position: new THREE.Vector3(0, 0.5, -624) },
    { id: 'l9-star-20', position: new THREE.Vector3(0, 5.6, -651) },
  ];

  // Generous Gold Coins (26 coins!)
  const coinSpawns = buildCoinSpawns('l9', [
    [0, 1.5, -18], [0, 1.5, -28], [4.5, 2.1, -53], [0, 2.1, -77],
    [-4.8, 1.5, -88], [4.8, 1.5, -104], [0, 4.0, -168],
    [0, 4.2, -225], [0, 4.2, -240], [0, 4.0, -298],
    [trackCenterXAtZ(-346), 4.1, -346], [trackCenterXAtZ(-372) - 4.5, 4.1, -372],
    [trackCenterXAtZ(-402), 4.1, -402], [trackCenterXAtZ(-434) + 4.5, 4.1, -434],
    [trackCenterXAtZ(-468), 4.1, -468], [trackCenterXAtZ(-504), 4.1, -504],
    [-4.5, getApproxFloorY(-536) + 1.7, -536], [4.5, getApproxFloorY(-536) + 1.7, -536],
    [0, getApproxFloorY(-558) + 1.7, -558],
    [-5.0, 0.4, -618], [5.0, 0.4, -618], [0, 0.4, -630],
    [-4.5, 0.4, -664], [4.5, 0.4, -664], [0, 0.4, -668], [0, 0.4, -672],
  ]);

  // All 6 Power-Ups!
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l9-pu-timeslow-1', kind: 'timeslow', position: new THREE.Vector3(0, 1.5, -26) },
    { id: 'l9-pu-cloak-1', kind: 'cloak', position: new THREE.Vector3(-4.5, 1.5, -86) },
    { id: 'l9-pu-magnet-1', kind: 'magnet', position: new THREE.Vector3(0, 3.9, -152) },
    { id: 'l9-pu-triple-1', kind: 'triplefreeze', position: new THREE.Vector3(0, 3.9, -224) },
    { id: 'l9-pu-shield-1', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-366), 4.2, -366) },
    { id: 'l9-pu-speed-1', kind: 'speed', position: new THREE.Vector3(trackCenterXAtZ(-438), 4.2, -438) },
    { id: 'l9-pu-timeslow-2', kind: 'timeslow', position: new THREE.Vector3(trackCenterXAtZ(-502), 4.2, -502) },
  ];

  // Orbital Enemy Roster: Spotlight Patrols, Laser Turrets & Meteor Drones!
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l9-patrol-1',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(0, 0, -98),
      patrolMinX: -8.5,
      patrolMaxX: 8.5,
      speed: 5.5,
      color: '#ff42e8',
    },
    {
      id: 'l9-turret-1',
      kind: 'turret',
      spawnPos: new THREE.Vector3(-9.2, 2.4, -172),
      speed: 0,
      color: '#4cf8ff',
      fireInterval: 2.4,
    },
    {
      id: 'l9-turret-2',
      kind: 'turret',
      spawnPos: new THREE.Vector3(9.2, 2.4, -238),
      speed: 0,
      color: '#ffe047',
      fireInterval: 2.3,
    },
    {
      id: 'l9-patrol-2',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(0, 2.4, -296),
      patrolMinX: -9.5,
      patrolMaxX: 9.5,
      speed: 6.2,
      color: '#c46eff',
    },
    // Phase 2 Orbital Rover GP: Meteor Drones & Fast Swoop Drone!
    {
      id: 'l9-meteor-1',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(0, 8.6, -340),
      activateZ: -332,
      speed: 26.0,
      color: '#ff6ae6',
      hoverHeight: 6.4,
      swoopOffsetX: -4.8,
      fireInterval: 3.0,
    },
    {
      id: 'l9-meteor-2',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(0, 8.8, -445),
      activateZ: -435,
      speed: 27.0,
      color: '#ffe047',
      hoverHeight: 6.8,
      swoopOffsetX: 4.8,
      fireInterval: 2.8,
    },
    {
      id: 'l9-drone-1',
      kind: 'drone',
      spawnPos: new THREE.Vector3(0, 6.8, -380),
      activateZ: -370,
      speed: 25.5,
      color: '#4cf8ff',
      hoverHeight: 4.4,
      swoopOffsetX: 0,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'PHASE 1 · FLICKERING SKY-STEPS', startZ: 12, endZ: -160 },
    {
      name: 'PHASE 1 · ORBITAL TURRET & WARP SPIRE',
      startZ: -160,
      endZ: -312,
      bannerTitle: 'ORBITAL WARP SPIRE! 🌌',
      bannerSub: 'Time flickering platforms, freeze Turrets & warp to the Sky Hangar!',
      bannerVariant: 'info',
    },
    {
      name: 'PHASE 2 · AURORA SKY-RAMP GP',
      startZ: -312,
      endZ: -525,
      bannerTitle: 'ASTEROID SKY-BRIDGE GP! 🚙✨',
      bannerSub: 'Drift banked aurora curves & dodge Meteor Drones!',
      bannerVariant: 'good',
    },
    {
      name: 'PHASE 2 · TWIN MEGA JUMPS TO CITADEL DOCK',
      startZ: -525,
      endZ: -702,
      bannerTitle: 'TWIN MEGA JUMPS AHEAD! 🚀',
      bannerSub: 'Fly through the aurora boost rings straight into the Citadel Dock!',
      bannerVariant: 'good',
    },
  ];

  return {
    levelNumber: 9,
    id: 'level-9',
    title: 'Asteroid Sky-Bridge GP',
    subtitle: 'Flickering sky platforms, Warp Portals & an orbital aurora Drift Moon Rover Grand Prix!',
    mode: 'hybrid',
    environmentTheme: 'skybridge',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 10.5,
    goalLabel: 'CITADEL DOCK',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    bouncePads,
    flickerPlatforms,
    warpPortals,
    breakableBarricades,
    checkpoints,
    checkpointMarkerFractions: [160 / 676, 312 / 676],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -560 ? -13.5 : -9.0),
    roverHangarZ: -312,
    roverHangarSpawn: new THREE.Vector3(0, 2.52, -317),
    parkedRoverMesh: parkedRover,
    update(time: number, dt: number) {
      finishBarrier.update(time);
      updateFlickerPlatforms(surfaces, flickerPlatforms, time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.2 : -1.2);
      }
      for (const pRing of animatedPortalRings) {
        pRing.rotation.z = time * 2.4;
      }
      for (let i = 0; i < animatedDockRings.length; i++) {
        animatedDockRings[i].rotation.z = time * (1.4 + i * 0.5);
      }
      if (parkedRover.visible) {
        parkedRover.rotation.y = time * 0.75;
      }
      turboTex.offset.y -= dt * 2.1;
    },
  };
}
