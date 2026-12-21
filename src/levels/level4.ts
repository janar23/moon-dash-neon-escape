import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import {
  createArrowDecalTexture,
  createCraterPlasmaTexture,
  createMoonSurfaceTexture,
  createTurboStripTexture,
} from '../game/textures';
import type {
  AlienSpawnSpec,
  BuiltLevel,
  CheckpointRuntime,
  LaserGateRuntime,
  PowerUpSpawn,
  StarSpawn,
  ZoneDefinition,
} from './types';
import { addEndOfLevelBarrier, buildCoinSpawns } from './helpers';

interface SlammingPad {
  surfaceIndex: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseY: number;
  phase: number;
}

/**
 * Level 4 — Mothership Escape (Giant Alien Boss Finale!)
 *
 * Two thrilling phases leading to the Launch Rocket & Dancing Aliens Finale:
 *  Phase 1 — On-Foot Mothership Corridor (+10 .. -288):
 *   - Zone 1: Mothership Escape Deck (+10 .. -145) — Boss Shockwaves, Slamming Hazard Tiles, Lasers -> Checkpoint 1 (-142)
 *   - Zone 2: Reactor Chasm & Hangar Approach (-145 .. -288) — Jetpack gaps, Lasers -> Checkpoint 2 / Rover Hangar (-285)
 *  Phase 2 — Drift Moon Rover Final Sprint (-288 .. -655):
 *   - Zone 3: Launch Bridge Drift Sprint (-288 .. -475) — Wide sweeping neon curves, Turbo Pads, Boss swooping alongside!
 *   - Zone 4: Final Mega Jump & Launch Rocket Bay (-475 .. -655) — Soar into Launch Rocket (-636) -> Rocket Blastoff + Dancing Aliens!
 */
export function buildLevel4(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];
  const slammingPads: SlammingPad[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const cyanMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#10b8e6',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const magentaMat = new THREE.MeshStandardMaterial({
    color: '#ff3de8',
    emissive: '#d614bf',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const limeMat = new THREE.MeshStandardMaterial({
    color: '#6eff4d',
    emissive: '#32d916',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: '#ffcf33',
    emissive: '#ff9614',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const hullMat = new THREE.MeshStandardMaterial({
    color: '#19133d',
    emissive: '#221459',
    emissiveIntensity: 0.55,
    roughness: 0.55,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -300) return 0; // Phase 1 corridor & Rover Hangar straight
    if (z > -475) {
      // Sweeping Launch Bridge curves for Rover Drift Sprint!
      const t = (-300 - z) / 175;
      return Math.sin(t * Math.PI * 2) * 24;
    }
    return 0; // Straight into Final Mega Ramp & Launch Rocket Bay!
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -288) return 11.0;
    if (z > -475) return 15.5;
    return 14.5;
  }

  function getApproxFloorY(z: number): number {
    if (z > -475) return 0;
    if (z > -545) {
      const t = (-475 - z) / 70;
      return THREE.MathUtils.lerp(0, -4.0, THREE.MathUtils.clamp(t, 0, 1));
    }
    return -4.0;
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
    tex.repeat.set(Math.max(1, width / 10), Math.max(1, slopeLen / 10));

    const mat = opts?.isLaunchPad
      ? new THREE.MeshStandardMaterial({
          color: '#1b4738',
          emissive: '#35e862',
          emissiveIntensity: 0.95,
          roughness: 0.25,
        })
      : new THREE.MeshStandardMaterial({
          map: tex,
          color: opts?.isTurbo ? '#b8ffd6' : '#d8dcff',
          emissive: opts?.isTurbo ? '#175431' : '#1b1148',
          emissiveIntensity: opts?.isTurbo ? 0.9 : 0.52,
          roughness: 0.62,
        });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 1.8, slopeLen), mat);
    mesh.position.set(cx, (yStart + yEnd) * 0.5 - 0.9, cz);
    mesh.rotation.x = angle;
    group.add(mesh);

    const trim = opts?.trimMat ?? magentaMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, slopeLen), trim);
      curb.position.set(cx + side * (width * 0.5 - 0.18), (yStart + yEnd) * 0.5 + 0.1, cz);
      curb.rotation.x = angle;
      group.add(curb);
    }
  }

  // Helper: Slamming/Crumbling Neon Floor Pad (drops briefly & returns on readable amber rhythm!)
  function addSlammingPad(minX: number, maxX: number, minZ: number, maxZ: number, phase: number): void {
    const idx = surfaces.length;
    surfaces.push({
      minX,
      maxX,
      minZ,
      maxZ,
      yStart: 0,
      yEnd: 0,
    });
    const width = maxX - minX;
    const length = maxZ - minZ;
    const mat = new THREE.MeshStandardMaterial({
      color: '#ff9a2e',
      emissive: '#ff5514',
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 1.1, length), mat);
    mesh.position.set((minX + maxX) * 0.5, -0.55, (minZ + maxZ) * 0.5);
    group.add(mesh);

    slammingPads.push({ surfaceIndex: idx, mesh, mat, baseY: 0, phase });
  }

  // Helper: Curved Launch Bridge slice (Phase 2)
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
    tex.repeat.set(opts?.isTurbo ? 2 : 2.5, Math.max(1, slopeLen / 10));

    const slice = new THREE.Group();
    slice.position.set(cx, (yStart + yEnd) * 0.5, zMid);
    slice.rotation.y = yawAngle;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1.8, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#b8ffd6' : '#d6e2ff',
        emissive: opts?.isTurbo ? '#175431' : '#1b114c',
        emissiveIntensity: opts?.isTurbo ? 0.92 : 0.5,
        roughness: 0.6,
      }),
    );
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trim = opts?.trimMat ?? cyanMat;
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, slopeLen), trim);
      rail.position.set(side * (hw - 0.1), 0.16, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, slopeLen), magentaMat);
      guard.position.set(side * (hw + 0.7), 1.35, 0);
      guard.rotation.x = slopeAngle;
      slice.add(guard);
    }

    group.add(slice);
  }

  function addMothershipRib(z: number, halfW: number, yBase: number, mat: THREE.Material): void {
    const cx = trackCenterXAtZ(z);
    const ribGroup = new THREE.Group();
    ribGroup.position.set(cx, yBase, z);

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(halfW + 1.4, 0.9, 6, 18, Math.PI),
      hullMat,
    );
    ribGroup.add(outer);

    const neon = new THREE.Mesh(
      new THREE.TorusGeometry(halfW + 0.5, 0.22, 8, 22, Math.PI),
      mat,
    );
    ribGroup.add(neon);
    group.add(ribGroup);
  }

  function addReactorChasm(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(3, Math.max(1, Math.round(length / 10)));

    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 24, length + 8),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#ff52e8' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);
  }

  function addFloatingRing(x: number, y: number, z: number, radius: number, mat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.24, 10, 30), mat);
    ring.position.set(x, y, z);
    group.add(ring);
    animatedRings.push(ring);
  }

  function addLaserBarrier(id: string, z: number, halfW: number, phase: number): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);
    const span = (halfW - 0.8) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff2478',
      emissive: '#ff0a48',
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
        beamY = 2.0 + Math.sin(time * 2.2 + phase) * 1.45;
        beam.position.y = beamY;
      },
      checkHit(pos: THREE.Vector3, height: number, radius: number) {
        if (Math.abs(pos.z - z) > radius + 0.3) return false;
        return beamY >= pos.y + 0.18 && beamY <= pos.y + height - 0.05;
      },
    });
    group.add(gateGroup);
  }

  function addCheckpointArch(
    index: number,
    label: string,
    z: number,
    halfW: number,
    spawnInRover = false,
  ): void {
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
  // PHASE 1: ON-FOOT MOTHERSHIP ESCAPE CORRIDOR (+10 .. -288)
  // =========================================================================
  addDeck(-11, 11, -52, 12, 0, 0, { trimMat: magentaMat });
  // Slamming hazard section 1 (-52 .. -72): solid side lanes + pulsing center tile
  addDeck(-11, -4.5, -72, -52, 0, 0, { trimMat: cyanMat });
  addDeck(4.5, 11, -72, -52, 0, 0, { trimMat: cyanMat });
  addSlammingPad(-4.5, 4.5, -72, -52, 0);
  addReactorChasm(-52, -72, 22, -9.5);

  addDeck(-11, 11, -148, -72, 0, 0, { trimMat: cyanMat });
  addLaserBarrier('l4-laser-1', -96, 11, 0);
  addLaserBarrier('l4-laser-2', -122, 11, 1.7);
  addCheckpointArch(1, 'CHECKPOINT 1', -142, 11, false);

  // Reactor Chasm 1 (-162 .. -184) with Launch Pad!
  addDeck(-11, 11, -162, -148, 0, 0, { trimMat: magentaMat });
  addDeck(-5.5, 5.5, -161.5, -155.5, 0.08, 0.3, { isLaunchPad: true, launchPower: 12.6, trimMat: limeMat });
  addReactorChasm(-162, -184, 22, -9.5);
  addFloatingRing(0, 3.8, -173, 3.6, cyanMat);

  // Mid Reactor Deck + Slamming Pad 2 (-184 .. -230)
  addDeck(-11, 11, -206, -184, 0, 0, { trimMat: cyanMat });
  addLaserBarrier('l4-laser-3', -196, 11, 0.9);
  addDeck(-11, -4.5, -226, -206, 0, 0, { trimMat: magentaMat });
  addDeck(4.5, 11, -226, -206, 0, 0, { trimMat: magentaMat });
  addSlammingPad(-4.5, 4.5, -226, -206, Math.PI * 0.7);
  addReactorChasm(-206, -226, 22, -9.5);

  // Approach & Mothership Rover Hangar (-226 .. -302)
  addDeck(-11, 11, -274, -226, 0, 0, { trimMat: cyanMat });
  addDeck(-15.5, 15.5, -302, -274, 0, 0, { trimMat: limeMat });
  addCheckpointArch(2, 'ROVER HANGAR', -285, 15.5, true);

  // Glowing 3D Parked Moon Rover waiting in the Hangar on a rotating turntable!
  const parkedRover = new THREE.Group();
  parkedRover.position.set(0, 0.25, -285);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 5.2), cyanMat);
  chassis.position.y = 1.0;
  parkedRover.add(chassis);
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.05, 2.4),
    new THREE.MeshStandardMaterial({ color: '#9cfaff', emissive: '#2cf4ff', emissiveIntensity: 1.0, transparent: true, opacity: 0.72 }),
  );
  canopy.position.set(0, 1.9, 0.2);
  parkedRover.add(canopy);
  for (const wx of [-1.8, 1.8]) {
    for (const wz of [-1.7, 1.7]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.55, 14), magentaMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.7, wz);
      parkedRover.add(wheel);
    }
  }
  const hangarRing = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.2, 10, 32), limeMat);
  hangarRing.rotation.x = Math.PI * 0.5;
  hangarRing.position.y = 0.15;
  parkedRover.add(hangarRing);
  group.add(parkedRover);

  // Overhead Mothership Reactor Ribs throughout Phase 1!
  for (let z = 0; z >= -285; z -= 22) {
    addMothershipRib(z, trackHalfWidthAtZ(z), 0, z % 44 === 0 ? magentaMat : cyanMat);
  }

  // =========================================================================
  // PHASE 2: DRIFT MOON ROVER LAUNCH BRIDGE SPRINT (-302 .. -660)
  // =========================================================================
  for (let z = -302; z > -475; z -= 8) {
    addBridgeSlice(z, z - 8, 0, 0, { trimMat: Math.abs(z) % 16 === 0 ? cyanMat : magentaMat });
  }
  // Turbo Pads along the sweeping Launch Bridge!
  for (const tz of [-338, -412, -456]) {
    const cx = trackCenterXAtZ(tz);
    addDeck(cx - 4.8, cx + 4.8, tz - 7, tz + 7, 0.08, 0.08, { isTurbo: true, trimMat: limeMat });
  }
  for (let z = -318; z >= -462; z -= 36) {
    addMothershipRib(z, 15.5, 0, amberMat);
  }

  // Downhill Turbo Runway (-475 .. -545) + Final Mega Jump Ramp (-545 .. -556)
  for (let z = -475; z > -545; z -= 10) {
    addBridgeSlice(z, z - 10, getApproxFloorY(z), getApproxFloorY(z - 10), {
      trimMat: limeMat,
      isTurbo: true,
    });
  }
  // Mega Launch Ramp over Final Chasm (-556 .. -592)!
  addDeck(-10.5, 10.5, -556, -545, -3.5, -0.2, {
    isLaunchPad: true,
    launchPower: 18.6,
    trimMat: amberMat,
  });
  addReactorChasm(-556, -594, 30, -14.5);
  addFloatingRing(0, 4.8, -568, 5.8, limeMat);
  addFloatingRing(0, 5.4, -578, 6.2, cyanMat);
  addFloatingRing(0, 4.0, -588, 5.8, amberMat);

  // =========================================================================
  // LAUNCH ROCKET BAY + DANCING ALIENS FINALE (-594 .. -666, y = -4.0)
  // =========================================================================
  addDeck(-16, 16, -666, -594, -4.0, -4.0, { trimMat: limeMat });
  const goalPosition = new THREE.Vector3(0, -4.0, -634);

  const launchBay = new THREE.Group();
  launchBay.position.copy(goalPosition);

  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 11.4, 0.6, 36), limeMat);
  padBase.position.y = 0.25;
  launchBay.add(padBase);

  const padBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(5.5, 7.8, 46, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#66ff44',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  padBeam.position.y = 23;
  launchBay.add(padBeam);

  // Towering Gleaming Escape Launch Rocket (blasts off into space on Victory!)
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, 0.6, -6.5);

  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 3.0, 13.5, 20),
    new THREE.MeshStandardMaterial({ color: '#eef9ff', emissive: '#225978', emissiveIntensity: 0.5 }),
  );
  hull.position.y = 7.4;
  rocketGroup.add(hull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.3, 5.0, 20), amberMat);
  nose.position.y = 16.6;
  rocketGroup.add(nose);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 2.2, 20), cyanMat);
  stripe.position.y = 9.8;
  rocketGroup.add(stripe);

  const windowMesh = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), cyanMat);
  windowMesh.position.set(0, 10.6, 2.15);
  rocketGroup.add(windowMesh);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 2.6), magentaMat);
    fin.position.set(Math.sin(a) * 3.0, 2.8, Math.cos(a) * 3.0);
    fin.rotation.y = a;
    rocketGroup.add(fin);
  }

  // Glowing Rocket Exhaust Flame Cone (ignites on Victory blastoff!)
  const exhaustCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.4, 9.0, 16),
    new THREE.MeshBasicMaterial({
      color: '#ffcf33',
      transparent: true,
      opacity: 0.92,
    }),
  );
  exhaustCone.rotation.x = Math.PI;
  exhaustCone.position.y = -3.8;
  exhaustCone.visible = false;
  rocketGroup.add(exhaustCone);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 6.4, 14),
    new THREE.MeshBasicMaterial({ color: '#2cf4ff' }),
  );
  innerFlame.rotation.x = Math.PI;
  innerFlame.position.y = -2.6;
  innerFlame.visible = false;
  rocketGroup.add(innerFlame);

  launchBay.add(rocketGroup);

  // 5 Funny Neon Dancing Aliens + Spinning Rainbow Rings for the Boss Victory Celebration!
  const dancePartyGroup = new THREE.Group();
  const dancers: { root: THREE.Group; lArm: THREE.Mesh; rArm: THREE.Mesh; phase: number; angle: number }[] = [];
  const rainbowRings: THREE.Mesh[] = [];
  const dancerColors = ['#2cf4ff', '#66ff44', '#ff3de8', '#ffcf33', '#b46bff'];

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const dRoot = new THREE.Group();
    dRoot.position.set(Math.cos(angle) * 6.8, 0.5, Math.sin(angle) * 6.8 + 1.5);

    const dMat = new THREE.MeshStandardMaterial({
      color: dancerColors[i],
      emissive: dancerColors[i],
      emissiveIntensity: 1.15,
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
    dancers.push({ root: dRoot, lArm, rArm, phase: i * 1.1, angle });
  }

  for (let i = 0; i < 3; i++) {
    const rRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.8 + i * 2.1, 0.18, 10, 36),
      new THREE.MeshBasicMaterial({ color: dancerColors[i * 2 % dancerColors.length] }),
    );
    rRing.rotation.x = Math.PI * 0.5;
    rRing.position.y = 0.75 + i * 0.6;
    dancePartyGroup.add(rRing);
    rainbowRings.push(rRing);
  }
  dancePartyGroup.visible = false;
  launchBay.add(dancePartyGroup);

  const padLight = new THREE.PointLight('#66ff44', 7, 65);
  padLight.position.set(0, 12, 0);
  launchBay.add(padLight);
  group.add(launchBay);

  // Solid Glowing End-of-Level Barrier right behind the Launch Rocket Bay!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 14.5, {
    primaryColor: '#ff3de8',
    accentColor: '#66ff44',
    backOffset: 14.0,
    height: 13.0,
  });

  // Floor Arrows
  const arrowMat = new THREE.MeshBasicMaterial({
    map: arrowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const arrowGeo = new THREE.PlaneGeometry(4.0, 4.0);
  for (const z of [-14, -40, -84, -130, -190, -248, -270, -320, -370, -420, -470, -510]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.1, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS (10 Phase 1 On-Foot + 10 Phase 2 Rover Bridge!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Phase 1 (10 stars)
    { id: 'l4-star-1', position: new THREE.Vector3(0, 1.8, -26) },
    { id: 'l4-star-2', position: new THREE.Vector3(-6.8, 1.8, -62) },
    { id: 'l4-star-3', position: new THREE.Vector3(0, 2.5, -96) },
    { id: 'l4-star-4', position: new THREE.Vector3(0, 2.5, -122) },
    { id: 'l4-star-5', position: new THREE.Vector3(0, 3.8, -173) },
    { id: 'l4-star-6', position: new THREE.Vector3(0, 2.4, -196) },
    { id: 'l4-star-7', position: new THREE.Vector3(6.8, 1.8, -216) },
    { id: 'l4-star-8', position: new THREE.Vector3(-4.0, 1.8, -242) },
    { id: 'l4-star-9', position: new THREE.Vector3(4.0, 1.8, -260) },
    { id: 'l4-star-10', position: new THREE.Vector3(0, 1.9, -278) },
    // Phase 2 Rover Launch Bridge (10 stars)
    { id: 'l4-star-11', position: new THREE.Vector3(trackCenterXAtZ(-325), 1.9, -325) },
    { id: 'l4-star-12', position: new THREE.Vector3(trackCenterXAtZ(-352), 1.9, -352) },
    { id: 'l4-star-13', position: new THREE.Vector3(trackCenterXAtZ(-382), 1.9, -382) },
    { id: 'l4-star-14', position: new THREE.Vector3(trackCenterXAtZ(-415), 1.9, -415) },
    { id: 'l4-star-15', position: new THREE.Vector3(trackCenterXAtZ(-445), 1.9, -445) },
    { id: 'l4-star-16', position: new THREE.Vector3(0, getApproxFloorY(-495) + 1.9, -495) },
    { id: 'l4-star-17', position: new THREE.Vector3(0, getApproxFloorY(-525) + 1.9, -525) },
    { id: 'l4-star-18', position: new THREE.Vector3(0, 4.8, -568) },
    { id: 'l4-star-19', position: new THREE.Vector3(0, 5.4, -578) },
    { id: 'l4-star-20', position: new THREE.Vector3(0, 4.0, -588) },
  ];

  // Shield & Speed Boots / Turbo pickups
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l4-pu-shield-1', kind: 'shield', position: new THREE.Vector3(-4.5, 1.5, -36) },
    { id: 'l4-pu-speed-1', kind: 'speed', position: new THREE.Vector3(4.5, 1.5, -108) },
    { id: 'l4-pu-shield-2', kind: 'shield', position: new THREE.Vector3(0, 1.5, -238) },
    { id: 'l4-pu-speed-2', kind: 'speed', position: new THREE.Vector3(trackCenterXAtZ(-366), 1.8, -366) },
    { id: 'l4-pu-shield-3', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-435), 1.8, -435) },
  ];

  // Mini alien helpers along Phase 1 corridor (in addition to the Giant Boss!)
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l4-mini-1',
      kind: 'patrol',
      spawnPos: new THREE.Vector3(-4, 0, -110),
      patrolMinX: -8.5,
      patrolMaxX: 8.5,
      speed: 5.5,
      color: '#ff3de8',
    },
    {
      id: 'l4-mini-2',
      kind: 'patrol',
      spawnPos: new THREE.Vector3(4, 0, -252),
      patrolMinX: -8.5,
      patrolMaxX: 8.5,
      speed: 6.0,
      color: '#2cf4ff',
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'PHASE 1 · MOTHERSHIP ESCAPE DECK', startZ: 12, endZ: -145 },
    {
      name: 'PHASE 1 · REACTOR CHASM TO HANGAR',
      startZ: -145,
      endZ: -285,
      bannerTitle: 'REACH THE ROVER HANGAR! 🚙',
      bannerSub: 'Jump shockwaves, stun the Boss & hop in the Moon Rover!',
      bannerVariant: 'warn',
    },
    {
      name: 'PHASE 2 · ROVER LAUNCH BRIDGE',
      startZ: -285,
      endZ: -475,
      bannerTitle: 'PHASE 2: FINAL ROVER SPRINT! 🔥',
      bannerSub: 'Drift the Launch Bridge & freeze the Boss when its Core opens!',
      bannerVariant: 'good',
    },
    {
      name: 'PHASE 2 · LAUNCH ROCKET BAY',
      startZ: -475,
      endZ: -666,
      bannerTitle: 'LAUNCH ROCKET STRAIGHT AHEAD! 🚀',
      bannerSub: 'Hit the mega ramp and blast off to victory!',
      bannerVariant: 'good',
    },
  ];

  const coinSpawns = buildCoinSpawns('l4', [
    [0, 1.4, -14], [0, 1.4, -38], [-6.5, 1.4, -56], [6.5, 1.4, -74],
    [0, 1.4, -104], [0, 1.4, -132], [0, 1.4, -152], [0, 1.4, -198],
    [6.5, 1.4, -222], [0, 1.4, -248], [0, 1.4, -270],
    [trackCenterXAtZ(-312), 1.6, -312], [trackCenterXAtZ(-340), 1.6, -340],
    [trackCenterXAtZ(-370), 1.6, -370], [trackCenterXAtZ(-400), 1.6, -400],
    [trackCenterXAtZ(-430), 1.6, -430], [trackCenterXAtZ(-460), 1.6, -460],
    [0, getApproxFloorY(-490) + 1.6, -490], [0, getApproxFloorY(-515) + 1.6, -515],
    [0, getApproxFloorY(-540) + 1.6, -540],
  ]);

  return {
    levelNumber: 4,
    id: 'level-4',
    title: 'Mothership Escape',
    subtitle: 'Outrun & freeze-stun the Giant Alien Boss, then rover-sprint to the Launch Rocket!',
    mode: 'hybrid',
    environmentTheme: 'mothership',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 10.5,
    goalLabel: 'LAUNCH ROCKET',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    checkpoints,
    checkpointMarkerFractions: [142 / 634, 285 / 634],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -540 ? -13.5 : -8.5),
    roverHangarZ: -285,
    roverHangarSpawn: new THREE.Vector3(0, 0.1, -289),
    parkedRoverMesh: parkedRover,
    bossConfig: {
      startZ: 20,
      hangarZ: -285,
      goalZ: goalPosition.z,
    },
    rocketGroup,
    onVictoryAnimate(time: number, _dt: number, victoryElapsed: number) {
      // Ignite Launch Rocket & blast off smoothly into space!
      exhaustCone.visible = true;
      innerFlame.visible = true;
      const flicker = 0.85 + Math.sin(time * 38) * 0.22;
      exhaustCone.scale.set(1, flicker, 1);
      innerFlame.scale.set(1, flicker * 1.1, 1);
      const liftY = Math.min(68, Math.pow(Math.max(0, victoryElapsed - 0.35), 2.0) * 3.8);
      rocketGroup.position.y = 0.6 + liftY;
      rocketGroup.rotation.y = victoryElapsed * 0.45;

      // Funny Neon Dancing Aliens party around the launch pad with spinning rainbow rings!
      dancePartyGroup.visible = true;
      for (const d of dancers) {
        const orbit = d.angle + time * 0.85;
        d.root.position.x = Math.cos(orbit) * 6.6;
        d.root.position.z = Math.sin(orbit) * 6.6 + 1.5;
        d.root.position.y = 0.5 + Math.abs(Math.sin(time * 8.0 + d.phase)) * 1.45;
        d.root.rotation.y = -orbit + Math.sin(time * 6 + d.phase) * 0.8;
        d.lArm.rotation.z = 1.6 + Math.sin(time * 12 + d.phase) * 0.85;
        d.rArm.rotation.z = -1.6 - Math.sin(time * 12 + d.phase) * 0.85;
      }
      for (let i = 0; i < rainbowRings.length; i++) {
        rainbowRings[i].rotation.z = time * (i % 2 === 0 ? 2.4 : -2.8);
        rainbowRings[i].position.y = 0.75 + i * 0.7 + Math.sin(time * 4 + i) * 0.3;
        rainbowRings[i].scale.setScalar(1 + Math.sin(time * 3 + i) * 0.08);
      }
    },
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.1 : -1.1);
      }
      if (parkedRover.visible) {
        parkedRover.rotation.y = time * 0.7;
      }
      // Update slamming/crumbling neon tiles (SOLID -> AMBER SHAKE -> DROP -> RETURN)
      const cycle = 5.0;
      for (const pad of slammingPads) {
        const t = (time + pad.phase) % cycle;
        const surf = surfaces[pad.surfaceIndex];
        if (t < 2.6) {
          pad.mesh.position.y = pad.baseY - 0.55;
          surf.yStart = pad.baseY;
          surf.yEnd = pad.baseY;
          pad.mat.color.set('#38d8ff');
          pad.mat.emissive.set('#1466b8');
        } else if (t < 3.45) {
          // Warning rumble before drop!
          const shake = Math.sin(time * 50) * 0.08;
          pad.mesh.position.y = pad.baseY - 0.55 + shake;
          surf.yStart = pad.baseY;
          surf.yEnd = pad.baseY;
          pad.mat.color.set('#ffcf33');
          pad.mat.emissive.set('#ff7b00');
        } else {
          // Dropped! Jump or take the glowing side lanes!
          pad.mesh.position.y = pad.baseY - 7.5;
          surf.yStart = -50;
          surf.yEnd = -50;
          pad.mat.color.set('#ff2478');
          pad.mat.emissive.set('#b80a48');
        }
      }
      turboTex.offset.y -= dt * 2.0;
    },
  };
}
