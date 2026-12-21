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
  addPlasmaPool,
  buildCoinSpawns,
  updateConveyorBeltsVisuals,
  updatePlasmaPools,
} from './helpers';
import type {
  AlienSpawnSpec,
  BouncePadRuntime,
  BreakableBarricadeRuntime,
  BuiltLevel,
  CheckpointRuntime,
  ConveyorBeltRuntime,
  LaserGateRuntime,
  PlasmaPoolRuntime,
  PowerUpSpawn,
  StarSpawn,
  ZoneDefinition,
} from './types';

/**
 * Level 8 — Lava Core Turbo Factory (Hybrid: Conveyor Belts & Plasma Pools + Lava Bridge Drift Rover Race!)
 *
 * Glowing volcanic obsidian / magenta-orange-amber neon industrial core (~660m):
 *  Phase 1 — On-Foot Lava Factory (+12 .. -298):
 *   - Zone 1: Lava Conveyor Foundry (+12 .. -152) — Forward turbo & reverse/sideways conveyor belts, pulsing Plasma Pools, Bounce Pads, Jelly Aliens -> Checkpoint 1 (-150)
 *   - Zone 2: Plasma Core Catwalks (-152 .. -298) — Split conveyor belts, rotating/moving lasers, Laser Turrets, Bounce chasm -> Rover Hangar Checkpoint 2 (-295)
 *  Phase 2 — Drift Moon Rover Lava Bridge Race (-298 .. -678):
 *   - Zone 3: Lava Bridge Drift Race (-298 .. -495) — Sweeping volcanic drift highway, Split Express Barricade lane vs Wide Drift lane, Meteor Drones!
 *   - Zone 4: Volcanic Mega Jump & Core Escape Bay (-495 .. -678) — Downhill turbo sprint, Breakable Barricades, Mega Lava River Jump -> Core Escape Bay (-660)!
 */
export function buildLevel8(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const bouncePads: BouncePadRuntime[] = [];
  const conveyorBelts: ConveyorBeltRuntime[] = [];
  const plasmaPools: PlasmaPoolRuntime[] = [];
  const breakableBarricades: BreakableBarricadeRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedBayRings: THREE.Mesh[] = [];
  const lavaPillars: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffae2b',
    emissive: '#ff6e14',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff3da8',
    emissive: '#e0147a',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#3cf4ff',
    emissive: '#10c4ec',
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const limeGlowMat = new THREE.MeshStandardMaterial({
    color: '#6eff4d',
    emissive: '#32d916',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: '#231434',
    emissive: '#3b1548',
    emissiveIntensity: 0.52,
    roughness: 0.55,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -316) return 0;
    if (z > -495) {
      const t = (-316 - z) / 179;
      return Math.sin(t * Math.PI * 2) * 24;
    }
    return 0;
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -298) return 11.5;
    if (z > -495) return 16.5; // Wide split-lane Lava Bridge!
    return 15.0;
  }

  function getApproxFloorY(z: number): number {
    if (z > -495) return 0;
    if (z > -560) {
      const t = (-495 - z) / 65;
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
      new THREE.BoxGeometry(width, 1.7, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#d2ffe6' : '#f2d6ff',
        emissive: opts?.isTurbo ? '#195c46' : '#30113d',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.56,
        roughness: 0.58,
      }),
    );
    deck.position.set(cx, (yStart + yEnd) * 0.5 - 0.85, cz);
    deck.rotation.x = angle;
    group.add(deck);

    const trimMat = opts?.trimMat ?? amberGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, slopeLen), trimMat);
      curb.position.set(cx + side * (width * 0.5 - 0.18), (yStart + yEnd) * 0.5 + 0.12, cz);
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
        color: opts?.isTurbo ? '#d2ffe6' : '#f2d6ff',
        emissive: opts?.isTurbo ? '#195c46' : '#30113d',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.56,
        roughness: 0.58,
      }),
    );
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trimMat = opts?.trimMat ?? amberGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.16, 0);
      curb.rotation.x = slopeAngle;
      slice.add(curb);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, slopeLen), magentaGlowMat);
      rail.position.set(side * (hw + 0.72), 1.42, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);
    }
    group.add(slice);
  }

  function addBouncePad(id: string, x: number, y: number, z: number, bouncePower = 15.8, forwardBoost = 15): void {
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.45, 22), obsidianMat);
    base.position.y = 0.22;
    padGroup.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.28, 22), limeGlowMat);
    top.position.y = 0.58;
    padGroup.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.14, 8, 26), cyanGlowMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.72;
    padGroup.add(ring);
    group.add(padGroup);

    bouncePads.push({ id, x, y, z, radius: 2.55, bouncePower, forwardBoost, mesh: padGroup });
  }

  function addFactoryArch(z: number, halfW: number, yBase: number, mat: THREE.Material): void {
    const cx = trackCenterXAtZ(z);
    const arch = new THREE.Group();
    arch.position.set(cx, yBase, z);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.5, 1.8), obsidianMat);
      col.position.set(side * (halfW + 0.8), 5.75, 0);
      arch.add(col);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 10.5, 0.35), mat);
      strip.position.set(side * (halfW + 0.1), 5.5, 0.75);
      arch.add(strip);
      lavaPillars.push(strip);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry((halfW + 1.5) * 2, 1.1, 1.6), obsidianMat);
    header.position.y = 11.5;
    arch.add(header);
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry((halfW + 0.6) * 2, 0.35, 0.45), mat);
    neonBar.position.set(0, 10.85, 0.65);
    arch.add(neonBar);
    group.add(arch);
  }

  function addLavaRiver(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(3.2, Math.max(1, Math.round(length / 10)));
    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 32, length + 10),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#ff6622' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);
  }

  function addLaserGate(id: string, z: number, halfW: number, phase: number, isDouble = false): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);
    const span = (halfW - 0.8) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff2478',
      emissive: '#ff1258',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.95,
    });
    const hBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, span, 10), beamMat);
    hBeam.rotation.z = Math.PI * 0.5;
    gateGroup.add(hBeam);

    let vBeam: THREE.Mesh | null = null;
    if (isDouble) {
      vBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 10), beamMat);
      vBeam.position.y = 2.6;
      gateGroup.add(vBeam);
    }

    let beamY = 1.6;
    let beamX = 0;
    laserGates.push({
      id,
      kind: isDouble ? 'crisscross' : 'vertical',
      z,
      group: gateGroup,
      update(time: number) {
        beamY = 2.0 + Math.sin(time * 2.4 + phase) * 1.45;
        hBeam.position.y = beamY;
        if (vBeam) {
          beamX = Math.sin(time * 2.0 + phase * 1.3) * (halfW - 2.2);
          vBeam.position.x = beamX;
        }
      },
      checkHit(pos: THREE.Vector3, height: number, radius: number) {
        if (Math.abs(pos.z - z) > radius + 0.3) return false;
        const hitH = beamY >= pos.y + 0.18 && beamY <= pos.y + height - 0.05;
        const hitV = vBeam !== null && Math.abs(pos.x - beamX) < radius + 0.35 && pos.y < 5.0;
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
      const slat = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.34, 0.32), amberGlowMat);
      slat.position.y = barY;
      barGroup.add(slat);
    }
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 1.9, height - 0.3),
      new THREE.MeshBasicMaterial({ color: '#ff3da8', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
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

  function addTurboPad(zCenter: number, xOffset = 0, width = 8.2, length = 14): void {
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

  function addFloatingRing(x: number, y: number, z: number, radius: number, mat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.26, 10, 32), mat);
    ring.position.set(x, y, z);
    group.add(ring);
    animatedRings.push(ring);
  }

  function addCheckpointArch(index: number, label: string, z: number, halfW: number, spawnInRover = false): void {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, 0, z);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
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
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.75 }),
    );
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.y = 0.07;
    beaconGroup.add(strip);
    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(0, 0.1, z - 2.0),
      spawnInRover,
      reached: false,
      beaconGroup,
      setActivated(active: boolean) {
        const col = active ? '#66ff44' : '#2cf4ff';
        const em = active ? '#32d916' : '#14a6d9';
        pillarMat.color.set(col);
        pillarMat.emissive.set(em);
        (strip.material as THREE.MeshBasicMaterial).color.set(col);
      },
    });
  }

  // =========================================================================
  // PHASE 1: LAVA CONVEYOR FOUNDRY & PLASMA CORE CATWALKS (+12 .. -298)
  // =========================================================================
  addDeck(-11.5, 11.5, -162, 12, 0, 0, { trimMat: amberGlowMat });

  // Intro Turbo Forward Conveyor Belt! (Immediate fun feedback!)
  addConveyorBelt(group, conveyorBelts, 'l8-conv-1', -4.2, 4.2, -44, -14, 0, 'forward', 9.2);

  // Split Reverse & Forward Conveyor Pair + Pulsing Plasma Pool!
  addConveyorBelt(group, conveyorBelts, 'l8-conv-2a', -10.0, -3.2, -82, -52, 0, 'reverse', 7.2);
  addConveyorBelt(group, conveyorBelts, 'l8-conv-2b', 3.2, 10.0, -82, -52, 0, 'forward', 8.8);
  addPlasmaPool(group, plasmaPools, 'l8-pool-1', 0, 0, -68, 2.8, 0.45, 0);

  // Sideways Push Conveyor + Pulsing Plasma Pools + Laser Gate!
  addConveyorBelt(group, conveyorBelts, 'l8-conv-3', -9.8, 9.8, -112, -92, 0, 'right', 6.8);
  addLaserGate('l8-laser-1', -104, 11.5, 0);
  addPlasmaPool(group, plasmaPools, 'l8-pool-2', -5.2, 0, -128, 3.0, 0.5, 1.1);
  addPlasmaPool(group, plasmaPools, 'l8-pool-3', 5.2, 0, -138, 3.0, 0.5, 2.4);
  addBouncePad('l8-bp-1', 0, 0, -122, 14.5, 13);

  addCheckpointArch(1, 'CHECKPOINT 1', -150, 11.5, false);

  // Lava River Chasm 1 (-162 .. -186) with Spring Bounce Pad Launch!
  addBouncePad('l8-bp-2', 0, 0, -159, 16.5, 16);
  addLavaRiver(-162, -186, 26, -10.0);
  addFloatingRing(0, 4.6, -174, 3.8, amberGlowMat);

  // Zone 2: Plasma Core Catwalks (-186 .. -312)
  addDeck(-11.5, 11.5, -280, -186, 0, 0, { trimMat: magentaGlowMat });
  addConveyorBelt(group, conveyorBelts, 'l8-conv-4', -4.4, 4.4, -222, -194, 0, 'reverse', 7.5);
  addConveyorBelt(group, conveyorBelts, 'l8-conv-5', -10.2, -4.8, -226, -196, 0, 'forward', 9.0);
  addConveyorBelt(group, conveyorBelts, 'l8-conv-6', 4.8, 10.2, -226, -196, 0, 'forward', 9.0);
  addLaserGate('l8-laser-2', -212, 11.5, 0.8, true);

  addPlasmaPool(group, plasmaPools, 'l8-pool-4', 0, 0, -242, 3.4, 0.55, 0.5);
  addConveyorBelt(group, conveyorBelts, 'l8-conv-7', -9.8, 9.8, -270, -250, 0, 'left', 7.0);
  addLaserGate('l8-laser-3', -260, 11.5, 1.8);

  // Core Rover Hangar (-280 .. -316)
  addDeck(-16.5, 16.5, -316, -280, 0, 0, { trimMat: limeGlowMat });
  addCheckpointArch(2, 'CORE ROVER HANGAR', -295, 16.5, true);

  // Glowing Parked Drift Moon Rover on volcanic turntable!
  const parkedRover = new THREE.Group();
  parkedRover.position.set(0, 0.25, -295);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 5.2), amberGlowMat);
  chassis.position.y = 1.0;
  parkedRover.add(chassis);
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.05, 2.4),
    new THREE.MeshStandardMaterial({ color: '#9cfaff', emissive: '#2cf4ff', emissiveIntensity: 1.0, transparent: true, opacity: 0.75 }),
  );
  canopy.position.set(0, 1.9, 0.2);
  parkedRover.add(canopy);
  for (const wx of [-1.8, 1.8]) {
    for (const wz of [-1.7, 1.7]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.55, 14), magentaGlowMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.7, wz);
      parkedRover.add(wheel);
    }
  }
  const hangarRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.22, 10, 32), limeGlowMat);
  hangarRing.rotation.x = Math.PI * 0.5;
  hangarRing.position.y = 0.15;
  parkedRover.add(hangarRing);
  group.add(parkedRover);

  // Industrial volcanic arches along Phase 1
  for (let z = -10; z >= -280; z -= 34) {
    addFactoryArch(z, 11.5, 0, z % 68 === 0 ? amberGlowMat : magentaGlowMat);
  }

  // =========================================================================
  // PHASE 2: LAVA BRIDGE DRIFT ROVER RACE (-316 .. -678)
  // =========================================================================
  for (let z = -316; z > -495; z -= 8) {
    addBridgeSlice(z, z - 8, 0, 0, { trimMat: Math.abs(z) % 16 === 0 ? amberGlowMat : cyanGlowMat });
  }

  // Split Lane Divider + Express Turbo/Barricade Lane vs Wide Drift Lane!
  for (const dz of [-350, -372, -394, -416, -438]) {
    const cx = trackCenterXAtZ(dz);
    const divider = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 12), obsidianMat);
    divider.position.set(cx, 0.8, dz);
    group.add(divider);
    const topLight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 12), amberGlowMat);
    topLight.position.set(cx, 1.72, dz);
    group.add(topLight);
    obstacles.push({ x: cx, y: 0, z: dz, radius: 0.9, height: 1.8 });
  }

  addTurboPad(-336, -6.5, 7.2, 13);
  addBreakableBarricade('l8-bar-1', -362, -7.2, 4.6);
  addTurboPad(-388, 6.8, 7.2, 13);
  addBreakableBarricade('l8-bar-2', -414, 7.2, 4.6);
  addBreakableBarricade('l8-bar-3', -448, -6.8, 4.6);
  addTurboPad(-472, 0, 9.5, 14);

  for (let z = -332; z >= -476; z -= 48) {
    addFactoryArch(z, 16.5, 0, amberGlowMat);
  }

  // Downhill Volcanic Turbo Runway (-495 .. -560) + Breakable Barricades + Mega Jump Ramp!
  for (let z = -495; z > -560; z -= 10) {
    addBridgeSlice(z, z - 10, getApproxFloorY(z), getApproxFloorY(z - 10), {
      trimMat: limeGlowMat,
      isTurbo: true,
    });
  }
  addBreakableBarricade('l8-bar-4', -518, -5.0, 4.8);
  addBreakableBarricade('l8-bar-5', -542, 5.0, 4.8);

  // Mega Jump Ramp over massive Lava River (-572 .. -616)!
  addDeck(-11.5, 11.5, -572, -560, -4.4, -0.4, {
    isLaunchPad: true,
    launchPower: 19.2,
    trimMat: amberGlowMat,
  });
  addLavaRiver(-572, -618, 34, -15.5);
  addFloatingRing(0, 5.2, -584, 6.0, amberGlowMat);
  addFloatingRing(0, 6.0, -596, 6.4, magentaGlowMat);
  addFloatingRing(0, 4.5, -608, 6.0, limeGlowMat);

  // Core Escape Bay (-618 .. -682, y = -4.5)
  addDeck(-16.5, 16.5, -682, -618, -4.5, -4.5, { trimMat: limeGlowMat });
  const goalPosition = new THREE.Vector3(0, -4.5, -660);

  const bayGroup = new THREE.Group();
  bayGroup.position.copy(goalPosition);
  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(10.0, 11.2, 0.6, 36), limeGlowMat);
  padBase.position.y = 0.25;
  bayGroup.add(padBase);
  const padBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 7.6, 44, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#66ff44',
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  padBeam.position.y = 22;
  bayGroup.add(padBeam);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(6.8 - i * 1.4, 0.2, 10, 32),
      i === 0 ? amberGlowMat : i === 1 ? cyanGlowMat : limeGlowMat,
    );
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 1.6 + i * 2.1;
    bayGroup.add(r);
    animatedBayRings.push(r);
  }
  const bayLight = new THREE.PointLight('#66ff44', 7, 60);
  bayLight.position.set(0, 12, 0);
  bayGroup.add(bayLight);
  group.add(bayGroup);

  // Solid Glowing End-of-Level Barrier right behind the Core Escape Bay!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 15.0, {
    primaryColor: '#ffae2b',
    accentColor: '#66ff44',
    backOffset: 10.5,
    height: 12.5,
  });

  // Floor Guide Arrows
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0.9, depthWrite: false });
  const arrowGeo = new THREE.PlaneGeometry(4.0, 4.0);
  for (const z of [-8, -48, -88, -142, -190, -234, -276, -326, -378, -430, -482, -528]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.12, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS (10 Phase 1 + 10 Phase 2 Rover Race!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Phase 1 (10)
    { id: 'l8-star-1', position: new THREE.Vector3(0, 1.8, -28) },
    { id: 'l8-star-2', position: new THREE.Vector3(6.6, 1.8, -68) },
    { id: 'l8-star-3', position: new THREE.Vector3(0, 3.0, -104) },
    { id: 'l8-star-4', position: new THREE.Vector3(0, 4.2, -132) },
    { id: 'l8-star-5', position: new THREE.Vector3(0, 4.6, -174) },
    { id: 'l8-star-6', position: new THREE.Vector3(-7.4, 1.8, -210) },
    { id: 'l8-star-7', position: new THREE.Vector3(7.4, 1.8, -210) },
    { id: 'l8-star-8', position: new THREE.Vector3(0, 3.4, -242) },
    { id: 'l8-star-9', position: new THREE.Vector3(0, 2.4, -260) },
    { id: 'l8-star-10', position: new THREE.Vector3(0, 1.9, -284) },
    // Phase 2 Rover Bridge (10)
    { id: 'l8-star-11', position: new THREE.Vector3(trackCenterXAtZ(-336) - 6.5, 1.9, -336) },
    { id: 'l8-star-12', position: new THREE.Vector3(trackCenterXAtZ(-362) - 7.0, 1.9, -362) },
    { id: 'l8-star-13', position: new THREE.Vector3(trackCenterXAtZ(-388) + 6.8, 1.9, -388) },
    { id: 'l8-star-14', position: new THREE.Vector3(trackCenterXAtZ(-414) + 7.0, 1.9, -414) },
    { id: 'l8-star-15', position: new THREE.Vector3(trackCenterXAtZ(-448) - 6.8, 1.9, -448) },
    { id: 'l8-star-16', position: new THREE.Vector3(0, getApproxFloorY(-508) + 1.9, -508) },
    { id: 'l8-star-17', position: new THREE.Vector3(0, getApproxFloorY(-542) + 1.9, -542) },
    { id: 'l8-star-18', position: new THREE.Vector3(0, 5.2, -584) },
    { id: 'l8-star-19', position: new THREE.Vector3(0, 6.0, -596) },
    { id: 'l8-star-20', position: new THREE.Vector3(0, 4.5, -608) },
  ];

  // Generous Gold Coins (26 coins!)
  const coinSpawns = buildCoinSpawns('l8', [
    [0, 1.5, -18], [0, 1.5, -36], [6.6, 1.5, -58], [6.6, 1.5, -76],
    [-4.5, 1.5, -98], [4.5, 1.5, -112], [0, 1.5, -145],
    [-7.4, 1.5, -200], [7.4, 1.5, -220], [-5.0, 1.5, -242], [5.0, 1.5, -242],
    [0, 1.5, -274],
    [trackCenterXAtZ(-328) - 6.5, 1.7, -328], [trackCenterXAtZ(-352) - 7.0, 1.7, -352],
    [trackCenterXAtZ(-376) + 6.8, 1.7, -376], [trackCenterXAtZ(-402) + 7.0, 1.7, -402],
    [trackCenterXAtZ(-428) - 6.8, 1.7, -428], [trackCenterXAtZ(-456) - 6.8, 1.7, -456],
    [trackCenterXAtZ(-476), 1.7, -476],
    [-5.0, getApproxFloorY(-512) + 1.7, -512], [-5.0, getApproxFloorY(-524) + 1.7, -524],
    [5.0, getApproxFloorY(-536) + 1.7, -536], [5.0, getApproxFloorY(-548) + 1.7, -548],
    [-4.5, -2.8, -628], [4.5, -2.8, -628], [0, -2.8, -642],
  ]);

  // All 6 Power-Ups thoughtfully placed!
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l8-pu-magnet-1', kind: 'magnet', position: new THREE.Vector3(0, 1.5, -20) },
    { id: 'l8-pu-shield-1', kind: 'shield', position: new THREE.Vector3(-6.2, 1.5, -86) },
    { id: 'l8-pu-timeslow-1', kind: 'timeslow', position: new THREE.Vector3(0, 1.5, -190) },
    { id: 'l8-pu-triple-1', kind: 'triplefreeze', position: new THREE.Vector3(0, 1.5, -230) },
    { id: 'l8-pu-speed-1', kind: 'speed', position: new THREE.Vector3(trackCenterXAtZ(-346) + 6.5, 1.8, -346) },
    { id: 'l8-pu-shield-2', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-422) - 6.5, 1.8, -422) },
    { id: 'l8-pu-timeslow-2', kind: 'timeslow', position: new THREE.Vector3(0, getApproxFloorY(-500) + 1.8, -500) },
  ];

  // Escalating Enemy Roster: Bouncy Jellies, Laser Turrets & Meteor Drones!
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l8-jelly-1',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(-4.5, 0, -56),
      patrolMinX: -9,
      patrolMaxX: 9,
      speed: 5.5,
      color: '#ff6ae6',
      bounceHeight: 3.4,
    },
    {
      id: 'l8-turret-1',
      kind: 'turret',
      spawnPos: new THREE.Vector3(9.4, 0, -118),
      speed: 0,
      color: '#ffae2b',
      fireInterval: 2.5,
    },
    {
      id: 'l8-jelly-2',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(4.5, 0, -205),
      patrolMinX: -9,
      patrolMaxX: 9,
      speed: 6.2,
      color: '#ff8a24',
      bounceHeight: 3.6,
    },
    {
      id: 'l8-turret-2',
      kind: 'turret',
      spawnPos: new THREE.Vector3(-9.4, 0, -248),
      speed: 0,
      color: '#ff3da8',
      fireInterval: 2.3,
    },
    {
      id: 'l8-chaser-1',
      kind: 'chaser',
      spawnPos: new THREE.Vector3(0, 0, -210),
      activateZ: -215,
      speed: 10.6,
      color: '#ff2478',
    },
    // Phase 2 Rover Race: Meteor Drones & Chaser Drone!
    {
      id: 'l8-meteor-1',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(0, 6.2, -320),
      activateZ: -315,
      speed: 25.0,
      color: '#ff7a24',
      hoverHeight: 6.2,
      swoopOffsetX: -4.5,
      fireInterval: 3.1,
    },
    {
      id: 'l8-meteor-2',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(0, 6.8, -420),
      activateZ: -412,
      speed: 26.5,
      color: '#ff3da8',
      hoverHeight: 6.8,
      swoopOffsetX: 4.5,
      fireInterval: 2.9,
    },
    {
      id: 'l8-drone-1',
      kind: 'drone',
      spawnPos: new THREE.Vector3(0, 4.5, -350),
      activateZ: -340,
      speed: 24.5,
      color: '#2cf4ff',
      hoverHeight: 4.2,
      swoopOffsetX: 0,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'PHASE 1 · LAVA CONVEYOR FOUNDRY', startZ: 12, endZ: -150 },
    {
      name: 'PHASE 1 · PLASMA CORE CATWALKS',
      startZ: -150,
      endZ: -295,
      bannerTitle: 'PLASMA CORE CATWALKS! 🌋',
      bannerSub: 'Ride green Turbo Conveyors, dodge Plasma Pools & reach the Rover Hangar!',
      bannerVariant: 'warn',
    },
    {
      name: 'PHASE 2 · LAVA BRIDGE DRIFT RACE',
      startZ: -295,
      endZ: -495,
      bannerTitle: 'LAVA BRIDGE ROVER RACE! 🚙🔥',
      bannerSub: 'Take Split Barricade Lanes for bonus coins & dodge Meteor Drones!',
      bannerVariant: 'good',
    },
    {
      name: 'PHASE 2 · CORE ESCAPE BAY',
      startZ: -495,
      endZ: -682,
      bannerTitle: 'VOLCANIC MEGA JUMP AHEAD! 🚀',
      bannerSub: 'Smash through barricades and soar across the lava river!',
      bannerVariant: 'good',
    },
  ];

  return {
    levelNumber: 8,
    id: 'level-8',
    title: 'Lava Core Turbo Factory',
    subtitle: 'Turbo & hazard Conveyor Belts, pulsing Plasma Pools & a Lava Bridge Rover Drift Race!',
    mode: 'hybrid',
    environmentTheme: 'lava',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 10.5,
    goalLabel: 'CORE ESCAPE BAY',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    bouncePads,
    conveyorBelts,
    plasmaPools,
    breakableBarricades,
    checkpoints,
    checkpointMarkerFractions: [150 / 660, 295 / 660],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -550 ? -14.5 : -9.0),
    roverHangarZ: -295,
    roverHangarSpawn: new THREE.Vector3(0, 0.1, -300),
    parkedRoverMesh: parkedRover,
    update(time: number, dt: number) {
      finishBarrier.update(time);
      updateConveyorBeltsVisuals(conveyorBelts, dt);
      updatePlasmaPools(plasmaPools, time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.2 : -1.2);
      }
      for (let i = 0; i < animatedBayRings.length; i++) {
        animatedBayRings[i].rotation.z = time * (1.4 + i * 0.5);
      }
      if (parkedRover.visible) {
        parkedRover.rotation.y = time * 0.75;
      }
      // Subtle volcanic pulse on factory wall strips
      const glow = 1.2 + Math.sin(time * 3.5) * 0.35;
      amberGlowMat.emissiveIntensity = glow;
      turboTex.offset.y -= dt * 2.1;
      void lavaPillars;
    },
  };
}
