import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import {
  createArrowDecalTexture,
  createMoonSurfaceTexture,
  createTurboStripTexture,
} from '../game/textures';
import type {
  AlienSpawnSpec,
  BuiltLevel,
  CheckpointRuntime,
  LaserGateRuntime,
  MovingWallRuntime,
  PowerUpSpawn,
  RechargePadRuntime,
  StarSpawn,
  ZoneDefinition,
} from './types';
import { addEndOfLevelBarrier, buildCoinSpawns } from './helpers';

/**
 * Level 3 — Crystal Laser Caves
 *
 * Underground glow-in-the-dark neon crystal caverns (~542m path + 20m vertical climb):
 *  1. Emerald Crystal Entry       (+10 .. -95, y=0)     — Moving Crystal Walls
 *  2. Spotlight Stealth Cavern    (-95 .. -225, y=0)    — Sneaky Spotlight Patrol Aliens + Crystal Cover Pillars -> Checkpoint 1 (-220)
 *  3. Crisscross Laser Vault      (-225 .. -355, y=0)   — Crisscrossing Laser Grids + Moving Walls -> Checkpoint 2 (-350)
 *  4. Vertical Crystal Shaft      (-355 .. -465, y=0..20) — Multi-tier Vertical Jetpack Crystal Climb + Recharge Pads
 *  5. Upper Bridge & Airlock Exit (-465 .. -558, y=20)  — Elevator Airlock piercing through starry skylight (-542)
 */
export function buildLevel3(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const movingWalls: MovingWallRuntime[] = [];
  const rechargePads: RechargePadRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedPadRings: THREE.Mesh[] = [];
  const animatedExitRings: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const arrowTex = createArrowDecalTexture();

  const emeraldMat = new THREE.MeshStandardMaterial({
    color: '#28ffb8',
    emissive: '#0ac785',
    emissiveIntensity: 1.35,
    flatShading: true,
    roughness: 0.2,
  });
  const violetMat = new THREE.MeshStandardMaterial({
    color: '#c26bff',
    emissive: '#8124e8',
    emissiveIntensity: 1.25,
    flatShading: true,
    roughness: 0.22,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#10b4dc',
    emissiveIntensity: 1.35,
    flatShading: true,
    roughness: 0.2,
  });
  const magentaMat = new THREE.MeshStandardMaterial({
    color: '#ff3de8',
    emissive: '#d614bf',
    emissiveIntensity: 1.4,
    flatShading: true,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffe052',
    emissive: '#ffaa14',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const caveStoneMat = new THREE.MeshStandardMaterial({
    color: '#1b1742',
    emissive: '#221759',
    emissiveIntensity: 0.55,
    flatShading: true,
    roughness: 0.72,
  });

  function trackHalfWidthAtZ(z: number): number {
    if (z > -95) return 9.5;
    if (z > -225) return 13.5; // Wide stealth cavern with crystal cover pillars
    if (z > -355) return 9.5; // Laser vault
    if (z > -465) return 13.0; // Vertical crystal shaft
    return 10.5; // Upper crystal bridge
  }

  function getApproxFloorY(z: number): number {
    if (z > -362) return 0;
    if (z > -465) {
      const t = (-362 - z) / 103;
      return THREE.MathUtils.lerp(0, 20, THREE.MathUtils.clamp(t, 0, 1));
    }
    return 20;
  }

  // Helper: add solid cavern deck or floating crystal platform
  function addDeck(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    yStart: number,
    yEnd: number,
    opts?: { trimMat?: THREE.Material; isTurbo?: boolean; isLaunchPad?: boolean; launchPower?: number; floatingCrystal?: boolean },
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
    tex.repeat.set(Math.max(1, width / 9), Math.max(1, slopeLen / 9));

    const deckMat = opts?.isLaunchPad
      ? new THREE.MeshStandardMaterial({
          color: '#195446',
          emissive: '#28ffb8',
          emissiveIntensity: 0.95,
          roughness: 0.25,
        })
      : new THREE.MeshStandardMaterial({
          map: tex,
          color: opts?.floatingCrystal ? '#b8f8ff' : opts?.isTurbo ? '#b8ffd6' : '#cfd6ff',
          emissive: opts?.floatingCrystal ? '#2d1c74' : opts?.isTurbo ? '#175431' : '#181448',
          emissiveIntensity: opts?.floatingCrystal ? 0.78 : 0.52,
          roughness: 0.62,
        });

    const thickness = opts?.floatingCrystal ? 1.25 : 1.7;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, slopeLen), deckMat);
    mesh.position.set(cx, (yStart + yEnd) * 0.5 - thickness * 0.5, cz);
    mesh.rotation.x = angle;
    group.add(mesh);

    const trim = opts?.trimMat ?? emeraldMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, slopeLen), trim);
      curb.position.set(cx + side * (width * 0.5 - 0.16), (yStart + yEnd) * 0.5 + 0.08, cz);
      curb.rotation.x = angle;
      group.add(curb);
    }

    if (opts?.floatingCrystal) {
      // Glowing crystal underside spire so floating ledges look magical in the vertical shaft!
      const under = new THREE.Mesh(
        new THREE.ConeGeometry(Math.min(width, length) * 0.36, 3.2, 6),
        trim,
      );
      under.rotation.x = Math.PI;
      under.position.set(cx, yStart - 2.3, cz);
      group.add(under);
    }
  }

  // Helper: Glowing Cave Ceiling Arches + Hanging Crystal Stalactites (bright & atmospheric!)
  function addCaveArch(z: number, halfW: number, floorY: number, archH: number, mat: THREE.Material): void {
    const archGroup = new THREE.Group();
    archGroup.position.set(0, floorY, z);

    // Outer stone cavern rib
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(halfW + 1.2, 1.35, 7, 18, Math.PI),
      caveStoneMat,
    );
    rib.scale.set(1, archH / (halfW + 1.2), 1);
    archGroup.add(rib);

    // Inner glowing crystal vein rib
    const vein = new THREE.Mesh(
      new THREE.TorusGeometry(halfW + 0.15, 0.24, 8, 24, Math.PI),
      mat,
    );
    vein.scale.set(1, (archH - 0.8) / (halfW + 0.15), 1);
    archGroup.add(vein);

    // Hanging glowing stalactites along ceiling
    for (const xFrac of [-0.48, 0, 0.48]) {
      const sx = xFrac * halfW;
      const topY = archH - Math.abs(xFrac) * 2.2;
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 5), mat);
      stal.rotation.x = Math.PI;
      stal.position.set(sx, topY - 1.1, 0);
      archGroup.add(stal);
    }

    // Glowing side crystal walls outside play area
    for (const side of [-1, 1]) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.8, 5), mat);
      shard.position.set(side * (halfW + 1.4), 2.2, 0);
      shard.rotation.z = side * 0.18;
      archGroup.add(shard);
    }

    group.add(archGroup);
  }

  // Helper: Tall Glowing Crystal Cover Pillar (blocks Spotlight Patrol line-of-sight!)
  function addCrystalCoverPillar(x: number, y: number, z: number, mat: THREE.Material): void {
    const radius = 1.65;
    const height = 4.6;
    obstacles.push({ x, y, z, radius, height });

    const pillar = new THREE.Group();
    pillar.position.set(x, y, z);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.55, height, 6), mat);
    core.position.y = height * 0.5;
    pillar.add(core);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.8, 6), cyanMat);
    cap.position.y = height + 0.85;
    pillar.add(cap);

    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.15, 0.1, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#28ffb8' }),
    );
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.12;
    pillar.add(baseRing);

    group.add(pillar);
  }

  // Helper: Moving Crystal Wall (two giant glowing crystal slabs sliding open/closed smoothly!)
  function addMovingCrystalWall(
    id: string,
    z: number,
    yBase: number,
    halfW: number,
    phase: number,
    speed = 1.55,
  ): void {
    const wallGroup = new THREE.Group();
    wallGroup.position.set(0, yBase, z);

    const slabW = halfW * 0.88;
    const slabH = 5.4;
    const slabD = 1.25;

    const leftSlab = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD), violetMat);
    const rightSlab = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD), emeraldMat);
    leftSlab.position.y = slabH * 0.5;
    rightSlab.position.y = slabH * 0.5;

    // Bright edge trim so the opening gap is unmistakably readable!
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, slabH, slabD + 0.06), edgeMat);
    leftTrim.position.x = slabW * 0.5;
    leftSlab.add(leftTrim);

    const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, slabH, slabD + 0.06), edgeMat);
    rightTrim.position.x = -slabW * 0.5;
    rightSlab.add(rightTrim);

    wallGroup.add(leftSlab, rightSlab);
    group.add(wallGroup);

    let gapHalf = 2.8;
    movingWalls.push({
      id,
      z,
      halfDepth: slabD * 0.5,
      minY: yBase,
      maxY: yBase + slabH,
      update(time: number) {
        // Oscillates smoothly from narrow (0.9m half-gap) to wide open (4.6m half-gap)!
        const openFrac = 0.5 + 0.5 * Math.sin(time * speed + phase);
        gapHalf = 0.75 + openFrac * 3.95;
        leftSlab.position.x = -(gapHalf + slabW * 0.5);
        rightSlab.position.x = gapHalf + slabW * 0.5;
      },
      resolveCollision(pos: THREE.Vector3, height: number, radius: number) {
        if (pos.y > yBase + slabH || pos.y + height < yBase) return;
        const dz = pos.z - z;
        const limitZ = slabD * 0.5 + radius;
        if (Math.abs(dz) >= limitZ) return;
        // Inside the clear open center gap?
        if (Math.abs(pos.x) <= gapHalf - radius * 0.85) return;

        // Smooth push-out so player never gets trapped inside moving crystal!
        const pushSign = dz >= 0 ? 1 : -1;
        pos.z = z + pushSign * (limitZ + 0.05);
      },
    });
  }

  // Helper: Crisscrossing Laser Grids (Horizontal + Vertical + Pulsing X-Beams!)
  function addCrisscrossLaser(
    id: string,
    z: number,
    yBase: number,
    halfW: number,
    phase: number,
    variant: 'hv' | 'xgrid',
  ): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, yBase, z);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.6, 1.1), caveStoneMat);
      pylon.position.set(side * (halfW - 0.35), 2.8, 0);
      gateGroup.add(pylon);
      const emit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.0, 0.45), magentaMat);
      emit.position.set(side * (halfW - 0.85), 2.8, 0);
      gateGroup.add(emit);
    }

    const span = (halfW - 0.85) * 2;
    const beamMatA = new THREE.MeshStandardMaterial({
      color: '#ff2b78',
      emissive: '#ff125d',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.95,
    });
    const beamMatB = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#00d8ff',
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.95,
    });

    if (variant === 'hv') {
      // One horizontal beam sweeping up/down + one vertical beam sweeping left/right!
      const hBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, span, 10), beamMatA);
      hBeam.rotation.z = Math.PI * 0.5;
      gateGroup.add(hBeam);

      const vBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 5.2, 10), beamMatB);
      vBeam.position.y = 2.6;
      gateGroup.add(vBeam);

      let hY = 1.6;
      let vX = 0;
      const travelX = halfW - 1.6;
      laserGates.push({
        id,
        kind: 'crisscross',
        z,
        group: gateGroup,
        update(time: number) {
          hY = yBase + 2.0 + Math.sin(time * 2.05 + phase) * 1.4;
          vX = Math.sin(time * 1.45 + phase * 1.3) * travelX;
          hBeam.position.y = hY - yBase;
          vBeam.position.x = vX;
        },
        checkHit(pos: THREE.Vector3, height: number, radius: number) {
          if (Math.abs(pos.z - z) > radius + 0.28) return false;
          const hitH = hY >= pos.y + 0.18 && hY <= pos.y + height - 0.05;
          const hitV =
            Math.abs(pos.x - vX) < radius + 0.24 && pos.y < yBase + 5.0 && pos.y + height > yBase;
          return hitH || hitV;
        },
      });
    } else {
      // Timed Pulsing Crisscross X-Grid (OFF -> AMBER WARNING -> ACTIVE ON!)
      const diagLen = Math.hypot(span, 4.6);
      const diag1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, diagLen, 10), beamMatA);
      diag1.position.y = 2.5;
      diag1.rotation.z = Math.atan2(span, 4.6);
      gateGroup.add(diag1);

      const diag2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, diagLen, 10), beamMatA);
      diag2.position.y = 2.5;
      diag2.rotation.z = -Math.atan2(span, 4.6);
      gateGroup.add(diag2);

      const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, span, 10), beamMatA);
      midBar.rotation.z = Math.PI * 0.5;
      midBar.position.y = 1.5;
      gateGroup.add(midBar);

      let active = false;
      const cycle = 3.8;
      laserGates.push({
        id,
        kind: 'crisscross',
        z,
        group: gateGroup,
        update(time: number) {
          const t = (time + phase) % cycle;
          if (t < 1.9) {
            active = false;
            beamMatA.opacity = 0.09;
            beamMatA.color.set('#28ffb8');
            beamMatA.emissive.set('#0a7858');
          } else if (t < 2.45) {
            active = false;
            beamMatA.opacity = Math.sin(time * 38) > 0 ? 0.72 : 0.24;
            beamMatA.color.set('#ffcf33');
            beamMatA.emissive.set('#ff9900');
          } else {
            active = true;
            beamMatA.opacity = 0.96;
            beamMatA.color.set('#ff2478');
            beamMatA.emissive.set('#ff0a48');
          }
        },
        checkHit(pos: THREE.Vector3, _height: number, radius: number) {
          if (!active) return false;
          if (Math.abs(pos.z - z) > radius + 0.3) return false;
          return pos.y >= yBase - 0.5 && pos.y < yBase + 3.8;
        },
      });
    }

    group.add(gateGroup);
  }

  // Helper: Jetpack Recharge Pad for Vertical Crystal Shaft climbs!
  function addJetpackRechargePad(id: string, x: number, y: number, z: number, boostY = 0): void {
    rechargePads.push({ id, x, y, z, radius: 2.5, boostY });

    const padGroup = new THREE.Group();
    padGroup.position.set(x, y + 0.06, z);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.18, 24), goldMat);
    padGroup.add(disc);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.12, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff' }),
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.35;
    padGroup.add(ring);
    animatedPadRings.push(ring);

    const pillarGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.9, 3.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ffe052',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    pillarGlow.position.y = 1.6;
    padGroup.add(pillarGlow);

    group.add(padGroup);
  }

  function addFloatingRing(x: number, y: number, z: number, radius: number, mat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.18, 10, 28), mat);
    ring.position.set(x, y, z);
    ring.rotation.x = Math.PI * 0.28; // Tilted slightly upward for climbing!
    group.add(ring);
    animatedRings.push(ring);
  }

  function addCheckpointArch(index: number, label: string, z: number, y: number, halfW: number): void {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, y, z);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#14a6d9',
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 6.2, 8), pillarMat);
      p.position.set(side * (halfW - 1.2), 3.1, 0);
      beaconGroup.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((halfW - 1.2) * 2, 0.45, 0.55), pillarMat);
    bar.position.y = 6.1;
    beaconGroup.add(bar);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry((halfW - 1) * 2, 0.5),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.72 }),
    );
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.y = 0.06;
    beaconGroup.add(strip);

    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(0, y + 0.08, z - 1.8),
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
  // ZONE 1: EMERALD CRYSTAL ENTRY (+10 .. -95, y = 0)
  // =========================================================================
  addDeck(-9.5, 9.5, -95, 10, 0, 0, { trimMat: emeraldMat });
  for (let z = 4; z >= -90; z -= 18) {
    addCaveArch(z, 9.5, 0, 11.5, z % 36 === 0 ? emeraldMat : violetMat);
  }
  addMovingCrystalWall('wall-1', -32, 0, 9.5, 0, 1.5);
  addMovingCrystalWall('wall-2', -58, 0, 9.5, Math.PI * 0.75, 1.65);
  addMovingCrystalWall('wall-3', -82, 0, 9.5, Math.PI * 1.4, 1.75);

  // =========================================================================
  // ZONE 2: SPOTLIGHT STEALTH CAVERN (-95 .. -225, y = 0)
  // =========================================================================
  addDeck(-13.5, 13.5, -225, -95, 0, 0, { trimMat: cyanMat });
  for (let z = -104; z >= -220; z -= 22) {
    addCaveArch(z, 13.5, 0, 14.5, z % 44 === 0 ? cyanMat : violetMat);
  }

  // Tall glowing crystal cover pillars to hide behind from Spotlight Patrol Aliens!
  addCrystalCoverPillar(-5.5, 0, -116, emeraldMat);
  addCrystalCoverPillar(5.2, 0, -124, violetMat);
  addCrystalCoverPillar(-4.8, 0, -146, cyanMat);
  addCrystalCoverPillar(5.8, 0, -158, emeraldMat);
  addCrystalCoverPillar(0.2, 0, -172, violetMat);
  addCrystalCoverPillar(-6.0, 0, -188, cyanMat);
  addCrystalCoverPillar(5.4, 0, -198, emeraldMat);
  addCrystalCoverPillar(-2.5, 0, -210, violetMat);

  addCheckpointArch(1, 'CHECKPOINT 1', -220, 0, 13.5);

  // =========================================================================
  // ZONE 3: CRISSCROSS LASER VAULT (-225 .. -355, y = 0)
  // =========================================================================
  addDeck(-9.5, 9.5, -355, -225, 0, 0, { trimMat: magentaMat });
  for (let z = -234; z >= -350; z -= 18) {
    addCaveArch(z, 9.5, 0, 11.5, z % 36 === 0 ? magentaMat : cyanMat);
  }

  addCrisscrossLaser('cc-laser-1', -244, 0, 9.5, 0, 'hv');
  addMovingCrystalWall('wall-4', -266, 0, 9.5, 0.5, 1.7);
  addCrisscrossLaser('cc-laser-2', -288, 0, 9.5, 0.4, 'xgrid');
  addCrisscrossLaser('cc-laser-3', -312, 0, 9.5, 1.8, 'hv');
  addCrisscrossLaser('cc-laser-4', -334, 0, 9.5, 2.2, 'xgrid');

  addCheckpointArch(2, 'CHECKPOINT 2', -350, 0, 9.5);

  // =========================================================================
  // ZONE 4: VERTICAL JETPACK CRYSTAL SHAFT (-355 .. -465, y = 0 -> +20)
  // =========================================================================
  // Safe base floor beneath entire shaft so falling is a quick bounce, NEVER frustrating!
  addDeck(-13, 13, -465, -355, 0, 0, { trimMat: emeraldMat });
  // Base Launch Pad + Recharge Pad to kick off the vertical climb!
  addDeck(-5.5, 5.5, -369, -361, 0.08, 0.25, { isLaunchPad: true, launchPower: 13.5, trimMat: emeraldMat });
  addJetpackRechargePad('pad-base', 0, 0, -358, 0);

  // Towering crystal cavern shaft arches reaching y = +34!
  for (let z = -364; z >= -460; z -= 20) {
    addCaveArch(z, 13.5, 0, 34, z % 40 === 0 ? emeraldMat : violetMat);
  }

  // Multi-tier wide floating crystal stepping platforms spiraling upward (+20m total climb!)
  // Tier 1 (y = 3.8)
  addDeck(-9.5, 2.5, -384, -372, 3.8, 3.8, { trimMat: cyanMat, floatingCrystal: true });
  addJetpackRechargePad('pad-1', -3.5, 3.8, -378, 0);
  addFloatingRing(-3.5, 6.4, -385, 3.4, cyanMat);

  // Tier 2 (y = 7.6)
  addDeck(-2.5, 9.5, -402, -389, 7.6, 7.6, { trimMat: emeraldMat, floatingCrystal: true });
  addJetpackRechargePad('pad-2', 3.5, 7.6, -395, 0);
  addFloatingRing(3.2, 10.4, -403, 3.4, emeraldMat);

  // Tier 3 (y = 11.6)
  addDeck(-9.5, 2.5, -420, -407, 11.6, 11.6, { trimMat: violetMat, floatingCrystal: true });
  addJetpackRechargePad('pad-3', -3.5, 11.6, -413, 0);
  addFloatingRing(-2.8, 14.4, -421, 3.4, violetMat);

  // Tier 4 (y = 15.8)
  addDeck(-2.5, 9.5, -438, -425, 15.8, 15.8, { trimMat: magentaMat, floatingCrystal: true });
  addJetpackRechargePad('pad-4', 3.5, 15.8, -431, 0);
  addFloatingRing(1.5, 18.6, -441, 3.6, goldMat);

  // Tier 5 (y = 18.6) bridging right into Upper Crystal Bridge (y = 20)!
  addDeck(-6.5, 6.5, -456, -444, 18.6, 19.6, { trimMat: cyanMat, floatingCrystal: true });
  addJetpackRechargePad('pad-5', 0, 19.1, -450, 0);

  // Extra floor rescue bounce pads under mid-shaft so falling anywhere bounces you right back up!
  addDeck(-4.5, 4.5, -412, -404, 0.08, 0.25, { isLaunchPad: true, launchPower: 14.8, trimMat: goldMat });
  addDeck(-4.5, 4.5, -445, -437, 0.08, 0.25, { isLaunchPad: true, launchPower: 16.5, trimMat: goldMat });

  // =========================================================================
  // ZONE 5: UPPER CRYSTAL BRIDGE & SURFACE AIRLOCK EXIT (-465 .. -560, y = +20)
  // =========================================================================
  addDeck(-10.5, 10.5, -560, -460, 20, 20, { trimMat: emeraldMat });
  addDeck(-5.5, 5.5, -525, -496, 20.05, 20.05, { isTurbo: true, trimMat: emeraldMat });
  for (let z = -470; z >= -526; z -= 18) {
    addCaveArch(z, 10.5, 20, 12.5, z % 36 === 0 ? emeraldMat : cyanMat);
  }
  addMovingCrystalWall('wall-5', -484, 20, 10.5, 1.2, 1.65);

  const goalPosition = new THREE.Vector3(0, 20, -542);

  // Towering Glowing Elevator Airlock / Surface Exit piercing into starry sky!
  const exitGroup = new THREE.Group();
  exitGroup.position.copy(goalPosition);

  const exitBase = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.6, 0.5, 32), emeraldMat);
  exitBase.position.y = 0.24;
  exitGroup.add(exitBase);

  const exitBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 5.4, 46, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#28ffb8',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  exitBeam.position.y = 23;
  exitGroup.add(exitBeam);

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.8 - i * 0.5, 0.2, 10, 32), cyanMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 2.5 + i * 3.8;
    exitGroup.add(ring);
    animatedExitRings.push(ring);
  }

  const exitLight = new THREE.PointLight('#28ffb8', 7, 55);
  exitLight.position.set(0, 10, 0);
  exitGroup.add(exitLight);
  group.add(exitGroup);

  // Solid Glowing End-of-Level Barrier right behind the Surface Airlock!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 10.5, {
    primaryColor: '#2cf4ff',
    accentColor: '#28ffb8',
    backOffset: 10.0,
  });

  // Bright cave floor guide arrows
  const arrowMat = new THREE.MeshBasicMaterial({
    map: arrowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const arrowGeo = new THREE.PlaneGeometry(3.2, 3.2);
  for (const z of [-12, -45, -72, -104, -140, -180, -210, -234, -276, -322, -472, -512]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(0, z <= -460 ? 20.08 : 0.08, z);
    group.add(arr);
  }

  // Soft extra cavern point lights so crystals sparkle vividly (never dark or muddy!)
  for (const [x, y, z, col] of [
    [0, 8, -45, '#28ffb8'],
    [0, 10, -155, '#2cf4ff'],
    [0, 9, -290, '#ff3de8'],
    [0, 14, -405, '#c26bff'],
    [0, 26, -495, '#28ffb8'],
  ] as const) {
    const pt = new THREE.PointLight(col, 4.5, 95);
    pt.position.set(x, y, z);
    group.add(pt);
  }

  // =========================================================================
  // 20 MOON STARS (Stealth Paths, Laser Vault & High Crystal Ledges!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Zone 1 (3 stars)
    { id: 'l3-star-1', position: new THREE.Vector3(0, 1.8, -22) },
    { id: 'l3-star-2', position: new THREE.Vector3(0, 1.8, -46) },
    { id: 'l3-star-3', position: new THREE.Vector3(0, 1.8, -70) },
    // Zone 2 Stealth paths behind pillars (5 stars)
    { id: 'l3-star-4', position: new THREE.Vector3(-8.2, 1.7, -118) },
    { id: 'l3-star-5', position: new THREE.Vector3(8.0, 1.7, -134) },
    { id: 'l3-star-6', position: new THREE.Vector3(-7.6, 1.7, -154) },
    { id: 'l3-star-7', position: new THREE.Vector3(7.8, 1.7, -176) },
    { id: 'l3-star-8', position: new THREE.Vector3(-5.8, 1.7, -202) },
    // Zone 3 Laser Vault (4 stars)
    { id: 'l3-star-9', position: new THREE.Vector3(0, 2.4, -244) },
    { id: 'l3-star-10', position: new THREE.Vector3(3.2, 1.7, -276) },
    { id: 'l3-star-11', position: new THREE.Vector3(-3.2, 1.7, -300) },
    { id: 'l3-star-12', position: new THREE.Vector3(0, 2.3, -334) },
    // Zone 4 Vertical Crystal Shaft ledges (5 stars!)
    { id: 'l3-star-13', position: new THREE.Vector3(-3.5, 5.6, -378) },
    { id: 'l3-star-14', position: new THREE.Vector3(3.5, 9.4, -395) },
    { id: 'l3-star-15', position: new THREE.Vector3(-3.5, 13.4, -413) },
    { id: 'l3-star-16', position: new THREE.Vector3(3.5, 17.6, -431) },
    { id: 'l3-star-17', position: new THREE.Vector3(0, 21.0, -450) },
    // Zone 5 Upper Bridge (3 stars)
    { id: 'l3-star-18', position: new THREE.Vector3(0, 21.8, -484) },
    { id: 'l3-star-19', position: new THREE.Vector3(-3.2, 21.8, -508) },
    { id: 'l3-star-20', position: new THREE.Vector3(3.2, 21.8, -522) },
  ];

  // Shield & Speed Boots pickups
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l3-pu-shield-1', kind: 'shield', position: new THREE.Vector3(-7.0, 1.5, -108) },
    { id: 'l3-pu-speed-1', kind: 'speed', position: new THREE.Vector3(7.0, 1.5, -166) },
    { id: 'l3-pu-shield-2', kind: 'shield', position: new THREE.Vector3(0, 1.5, -256) },
    { id: 'l3-pu-speed-2', kind: 'speed', position: new THREE.Vector3(0, 1.5, -322) },
    { id: 'l3-pu-shield-3', kind: 'shield', position: new THREE.Vector3(0, 21.5, -470) },
  ];

  // Sneaky Spotlight Patrol Aliens + Rear Chaser!
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l3-patrol-1',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(4, 0, -134),
      patrolMinX: -10.5,
      patrolMaxX: 10.5,
      speed: 4.8,
      color: '#28ffb8',
    },
    {
      id: 'l3-patrol-2',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(-5, 0, -168),
      patrolMinX: -10.5,
      patrolMaxX: 10.5,
      speed: 5.2,
      color: '#c26bff',
    },
    {
      id: 'l3-patrol-3',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(4, 0, -200),
      patrolMinX: -10.5,
      patrolMaxX: 10.5,
      speed: 5.5,
      color: '#34f5ff',
    },
    {
      id: 'l3-chaser-1',
      kind: 'chaser',
      spawnPos: new THREE.Vector3(0, 0, -220),
      activateZ: -240,
      speed: 9.8,
      color: '#ff3de8',
    },
    {
      id: 'l3-patrol-upper',
      kind: 'cave-patrol',
      spawnPos: new THREE.Vector3(-3, 20, -504),
      patrolMinX: -7.5,
      patrolMaxX: 7.5,
      speed: 5.4,
      color: '#ffbe2e',
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'ZONE 1 · EMERALD CRYSTAL ENTRY', startZ: 10, endZ: -95 },
    {
      name: 'ZONE 2 · SPOTLIGHT STEALTH CAVERN',
      startZ: -95,
      endZ: -225,
      bannerTitle: 'SPOTLIGHT STEALTH CAVERN 👀',
      bannerSub: 'Hide behind glowing crystal pillars OR blast aliens with Freeze Ray!',
      bannerVariant: 'warn',
    },
    {
      name: 'ZONE 3 · CRISSCROSS LASER VAULT',
      startZ: -225,
      endZ: -355,
      bannerTitle: 'CRISSCROSS LASER VAULT ⚡',
      bannerSub: 'Weave through sweeping laser grids and moving crystal gates!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 4 · VERTICAL CRYSTAL SHAFT',
      startZ: -355,
      endZ: -465,
      bannerTitle: 'VERTICAL JETPACK CLIMB! 🚀',
      bannerSub: 'Hop on golden Recharge Pads to refill your Jetpack all the way up!',
      bannerVariant: 'good',
    },
    {
      name: 'ZONE 5 · SURFACE AIRLOCK EXIT',
      startZ: -465,
      endZ: -560,
      bannerTitle: 'ELEVATOR AIRLOCK AHEAD! 💎',
      bannerSub: 'Dash into the emerald exit beam to reach the surface!',
      bannerVariant: 'good',
    },
  ];

  const coinSpawns = buildCoinSpawns('l3', [
    [0, 1.3, -14], [0, 1.3, -34], [0, 1.3, -58], [0, 1.3, -82],
    [-6.2, 1.3, -112], [6.2, 1.3, -134], [-5.5, 1.3, -162], [6.0, 1.3, -190],
    [0, 1.3, -212], [0, 1.3, -236], [3.5, 1.3, -258], [-3.5, 1.3, -278],
    [0, 1.3, -304], [0, 1.3, -326], [-3.5, 5.1, -378], [3.5, 8.9, -395],
    [-3.5, 12.9, -413], [3.5, 17.1, -431], [0, 21.3, -478], [0, 21.3, -514],
  ]);

  return {
    levelNumber: 3,
    id: 'level-3',
    title: 'Crystal Laser Caves',
    subtitle: 'Sneak past spotlight aliens, crisscross lasers & jetpack up crystal shafts!',
    mode: 'foot',
    environmentTheme: 'caves',
    group,
    startSpawn: new THREE.Vector3(0, 0.08, 0),
    goalPosition,
    goalRadius: 6.8,
    goalLabel: 'SURFACE AIRLOCK',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    movingWalls,
    rechargePads,
    checkpoints,
    checkpointMarkerFractions: [220 / 542, 350 / 542],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: () => -12.0,
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (const wall of movingWalls) wall.update(time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.0 : -1.0);
      }
      for (let i = 0; i < animatedPadRings.length; i++) {
        animatedPadRings[i].position.y = 0.35 + Math.sin(time * 3.6 + i) * 0.2;
      }
      for (let i = 0; i < animatedExitRings.length; i++) {
        animatedExitRings[i].position.y = 2.5 + i * 3.8 + Math.sin(time * 2.4 + i) * 0.45;
        animatedExitRings[i].rotation.z = time * (1.2 + i * 0.25);
      }
      turboTex.offset.y -= dt * 1.6;
    },
  };
}
