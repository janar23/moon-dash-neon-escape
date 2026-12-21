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

/**
 * Test Level 1 — Neon Crater Run
 *
 * 5 distinct glow-in-the-dark zones along -Z (0m to -520m):
 *  1. Launch Pad Straightaway   (0   .. -90)
 *  2. Glowing Crater Canyon     (-90 .. -205)  -> Checkpoint 1
 *  3. Laser Gate Alley          (-205 .. -315) -> Checkpoint 2
 *  4. Alien Ambush Zone         (-315 .. -430)
 *  5. Final Sprint & Escape Pad (-430 .. -525)
 */
export function buildLevel1(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedRocketRings: THREE.Mesh[] = [];

  // Shared procedural textures & neon materials
  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#12c4e8',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff3de8',
    emissive: '#d614bf',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const limeGlowMat = new THREE.MeshStandardMaterial({
    color: '#70ff4d',
    emissive: '#35d61a',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const purpleCrystalMat = new THREE.MeshStandardMaterial({
    color: '#b06bff',
    emissive: '#6e28e0',
    emissiveIntensity: 1.1,
    flatShading: true,
    roughness: 0.25,
  });

  const cyanCrystalMat = new THREE.MeshStandardMaterial({
    color: '#4ef8ff',
    emissive: '#109ec4',
    emissiveIntensity: 1.1,
    flatShading: true,
    roughness: 0.25,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#222b58',
    emissive: '#16285a',
    emissiveIntensity: 0.5,
    flatShading: true,
    roughness: 0.65,
  });

  function trackHalfWidthAtZ(z: number): number {
    if (z > -90) return 9.5;
    if (z > -205) return 10.0;
    if (z > -320) return 9.0;
    if (z > -430) return 11.5;
    return 10.0;
  }

  function getApproxFloorY(z: number): number {
    if (z > -430) return 0;
    if (z > -476) {
      const t = (z - -430) / (-476 - -430);
      return THREE.MathUtils.lerp(0, -6.5, THREE.MathUtils.clamp(t, 0, 1));
    }
    return -6.5;
  }

  // Helper: add solid moon ground segment (flat or sloped)
  function addDeck(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    yStart: number,
    yEnd: number,
    opts?: { isTurbo?: boolean; isLaunchPad?: boolean; launchPower?: number; trimMat?: THREE.Material },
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
    const angle = Math.atan2(dy, length); // positive dy tilts up toward -Z

    const tex = opts?.isTurbo ? turboTex.clone() : moonTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(opts?.isTurbo ? 2 : Math.max(1, width / 10), Math.max(1, slopeLen / 10));

    const mat = opts?.isLaunchPad
      ? new THREE.MeshStandardMaterial({
          color: '#1b4738',
          emissive: '#35e862',
          emissiveIntensity: 0.9,
          roughness: 0.3,
        })
      : new THREE.MeshStandardMaterial({
          map: tex,
          color: opts?.isTurbo ? '#b8ffd6' : '#d6e5ff',
          emissive: opts?.isTurbo ? '#195432' : '#0f1c42',
          emissiveIntensity: opts?.isTurbo ? 0.85 : 0.45,
          roughness: 0.72,
        });

    const thickness = 1.6;
    const deckGeo = new THREE.BoxGeometry(width, thickness, slopeLen);
    const deckMesh = new THREE.Mesh(deckGeo, mat);
    deckMesh.position.set(cx, (yStart + yEnd) * 0.5 - thickness * 0.5, cz);
    deckMesh.rotation.x = angle;
    group.add(deckMesh);

    // Glowing neon curb strips on left & right edges
    const trimMat = opts?.trimMat ?? (opts?.isLaunchPad ? limeGlowMat : cyanGlowMat);
    const curbGeo = new THREE.BoxGeometry(0.28, 0.22, slopeLen);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, trimMat);
      curb.position.set(
        cx + side * (width * 0.5 - 0.14),
        (yStart + yEnd) * 0.5 + 0.08,
        cz,
      );
      curb.rotation.x = angle;
      group.add(curb);
    }
  }

  // Helper: glowing crater pit visual beneath jump gaps
  function addCraterChasm(minZ: number, maxZ: number, width: number, floorY: number): void {
    const length = maxZ - minZ;
    const cz = (minZ + maxZ) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(2, Math.max(1, Math.round(length / 12)));

    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 16, length + 8),
      new THREE.MeshBasicMaterial({
        map: pTex,
        color: '#d27bff',
      }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, floorY, cz);
    group.add(pit);

    // Glowing rim bars at the crater drop-off lips
    for (const zEdge of [maxZ, minZ]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(width, 0.26, 0.36), magentaGlowMat);
      rim.position.set(0, floorY + 8.5, zEdge);
      group.add(rim);
    }
  }

  // Helper: floating neon ring to fly through
  function addFloatingRing(x: number, y: number, z: number, radius: number, colorMat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.16, 12, 32), colorMat);
    ring.position.set(x, y, z);
    group.add(ring);
    animatedRings.push(ring);
  }

  // Helper: neon glowing rock obstacle + decorative crystal
  function addNeonRock(x: number, y: number, z: number, radius: number, height: number, accentMat: THREE.Material): void {
    obstacles.push({ x, y, z, radius, height });

    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 0), rockMat);
    rock.scale.set(1, height / radius, 1);
    rock.position.set(x, y + height * 0.45, z);
    group.add(rock);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.08, 8, 20), accentMat);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.set(x, y + 0.12, z);
    group.add(halo);
  }

  // Helper: glowing crystal cluster along track borders
  function addCrystalCluster(x: number, y: number, z: number, scale = 1, mat = purpleCrystalMat): void {
    const cluster = new THREE.Group();
    cluster.position.set(x, y, z);
    const specs = [
      { ox: 0, h: 2.8, r: 0.42, tiltX: 0.06, tiltZ: -0.08 },
      { ox: 0.45, h: 1.9, r: 0.3, tiltX: -0.1, tiltZ: -0.24 },
      { ox: -0.4, h: 1.6, r: 0.26, tiltX: 0.14, tiltZ: 0.22 },
    ];
    for (const s of specs) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(s.r * scale, s.h * scale, 5), mat);
      shard.position.set(s.ox * scale, s.h * scale * 0.46, 0);
      shard.rotation.set(s.tiltX, 0, s.tiltZ);
      cluster.add(shard);
    }
    group.add(cluster);
  }

  // Helper: neon floor chevron arrows guiding players forward
  function addFloorArrows(zPositions: number[], yFn: (z: number) => number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: arrowTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const geo = new THREE.PlaneGeometry(3.2, 3.2);
    for (const z of zPositions) {
      const arrow = new THREE.Mesh(geo, mat);
      arrow.rotation.x = -Math.PI * 0.5;
      arrow.position.set(0, yFn(z) + 0.06, z);
      group.add(arrow);
    }
  }

  // Helper: Glowing side guide rails so kids never fall off into nowhere
  function addGuideRails(zStart: number, zEnd: number, halfW: number, yStart: number, yEnd: number, railMat: THREE.Material): void {
    const len = zStart - zEnd;
    const dy = yEnd - yStart;
    const slopeLen = Math.hypot(len, dy);
    const angle = Math.atan2(dy, len);
    const cz = (zStart + zEnd) * 0.5;
    const cy = (yStart + yEnd) * 0.5;

    for (const side of [-1, 1]) {
      const railX = side * (halfW + 0.25);
      // Dual glowing rails
      for (const railY of [0.9, 1.75]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, slopeLen), railMat);
        bar.position.set(railX, cy + railY, cz);
        bar.rotation.x = angle;
        group.add(bar);
      }

      // Posts every 14m
      const steps = Math.max(2, Math.floor(len / 14));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pz = THREE.MathUtils.lerp(zStart, zEnd, t);
        const py = THREE.MathUtils.lerp(yStart, yEnd, t);
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.18, 2.2, 6),
          rockMat,
        );
        post.position.set(railX, py + 1.05, pz);
        group.add(post);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), railMat);
        cap.position.set(railX, py + 2.2, pz);
        group.add(cap);
      }
    }
  }

  // Helper: Checkpoint Beacon arch
  function addCheckpointBeacon(index: number, label: string, z: number, halfW: number): void {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, 0, z);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#14a6d9',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const orbMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#2cf4ff',
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 6.2, 8), pillarMat);
      pillar.position.set(side * (halfW - 1.2), 3.1, 0);
      beaconGroup.add(pillar);

      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), orbMat);
      orb.position.set(side * (halfW - 1.2), 6.8, 0);
      beaconGroup.add(orb);
    }

    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry((halfW - 1.2) * 2, 0.45, 0.55),
      pillarMat,
    );
    topBar.position.set(0, 6.1, 0);
    beaconGroup.add(topBar);

    const floorStrip = new THREE.Mesh(
      new THREE.PlaneGeometry((halfW - 1) * 2, 0.48),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.72 }),
    );
    floorStrip.rotation.x = -Math.PI * 0.5;
    floorStrip.position.y = 0.05;
    beaconGroup.add(floorStrip);

    group.add(beaconGroup);

    const checkpoint: CheckpointRuntime = {
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(0, 0.05, z - 1.6),
      reached: false,
      beaconGroup,
      setActivated(active: boolean) {
        const col = active ? '#66ff44' : '#2cf4ff';
        const em = active ? '#32d916' : '#14a6d9';
        pillarMat.color.set(col);
        pillarMat.emissive.set(em);
        orbMat.color.set(col);
        orbMat.emissive.set(col);
        (floorStrip.material as THREE.MeshBasicMaterial).color.set(col);
      },
    };
    checkpoints.push(checkpoint);
  }

  // Helper: Pulsing Laser Gates for Zone 3
  function addLaserGate(
    id: string,
    kind: 'vertical' | 'horizontal' | 'timed',
    z: number,
    halfW: number,
    phase: number,
  ): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);

    // Emitter pylons on both walls
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 1.1), rockMat);
      pylon.position.set(side * (halfW - 0.35), 2.6, 0);
      gateGroup.add(pylon);

      const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.6, 0.42), magentaGlowMat);
      emitter.position.set(side * (halfW - 0.85), 2.6, 0);
      gateGroup.add(emitter);
    }

    const span = (halfW - 0.85) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff2b78',
      emissive: '#ff125d',
      emissiveIntensity: 2.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.95,
    });

    if (kind === 'vertical') {
      // Moves smoothly up and down: jump over when low, run under when high
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, span, 12), beamMat);
      beam.rotation.z = Math.PI * 0.5;
      beam.position.y = 1.5;
      gateGroup.add(beam);

      let beamY = 1.5;
      laserGates.push({
        id,
        kind,
        z,
        group: gateGroup,
        update(time: number) {
          beamY = 2.05 + Math.sin(time * 2.1 + phase) * 1.45; // 0.6m .. 3.5m
          beam.position.y = beamY;
        },
        checkHit(pos: THREE.Vector3, height: number, radius: number) {
          if (Math.abs(pos.z - z) > radius + 0.28) return false;
          return beamY >= pos.y + 0.18 && beamY <= pos.y + height - 0.05;
        },
      });
    } else if (kind === 'horizontal') {
      // Wide vertical laser wall sliding left-to-right across half the track
      const panelWidth = halfW * 0.96;
      const panel = new THREE.Group();
      for (const y of [0.65, 1.55, 2.45, 3.35]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, panelWidth, 10), beamMat);
        bar.rotation.z = Math.PI * 0.5;
        bar.position.y = y;
        panel.add(bar);
      }
      const field = new THREE.Mesh(
        new THREE.PlaneGeometry(panelWidth, 3.1),
        new THREE.MeshBasicMaterial({
          color: '#ff2fe6',
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
        }),
      );
      field.position.y = 2.0;
      panel.add(field);
      gateGroup.add(panel);

      let panelX = 0;
      const travel = halfW - panelWidth * 0.5 - 0.8;
      laserGates.push({
        id,
        kind,
        z,
        group: gateGroup,
        update(time: number) {
          panelX = Math.sin(time * 1.65 + phase) * travel;
          panel.position.x = panelX;
        },
        checkHit(pos: THREE.Vector3, height: number, radius: number) {
          if (Math.abs(pos.z - z) > radius + 0.3) return false;
          if (pos.y > 3.5) return false; // Can jetpack over!
          if (pos.y + height < 0.35) return false;
          return Math.abs(pos.x - panelX) < panelWidth * 0.5 + radius * 0.65;
        },
      });
    } else {
      // Timed pulsing gate: OFF (1.75s) -> AMBER WARNING (0.55s) -> ACTIVE ON (1.3s)
      const bars: THREE.Mesh[] = [];
      for (const y of [0.85, 1.85, 2.85]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, span, 12), beamMat);
        bar.rotation.z = Math.PI * 0.5;
        bar.position.y = y;
        gateGroup.add(bar);
        bars.push(bar);
      }

      let isActive = false;
      const cycle = 3.6;
      laserGates.push({
        id,
        kind,
        z,
        group: gateGroup,
        update(time: number) {
          const t = (time + phase) % cycle;
          if (t < 1.75) {
            isActive = false;
            beamMat.opacity = 0.08;
            beamMat.color.set('#2cf4ff');
            beamMat.emissive.set('#0a5c78');
            for (const b of bars) b.scale.set(0.5, 1, 0.5);
          } else if (t < 2.3) {
            isActive = false;
            const blink = Math.sin(time * 36) > 0 ? 0.72 : 0.25;
            beamMat.opacity = blink;
            beamMat.color.set('#ffbe2e');
            beamMat.emissive.set('#ff8800');
            for (const b of bars) b.scale.set(0.8, 1, 0.8);
          } else {
            isActive = true;
            beamMat.opacity = 0.96;
            beamMat.color.set('#ff2866');
            beamMat.emissive.set('#ff0a48');
            for (const b of bars) b.scale.set(1.15, 1, 1.15);
          }
        },
        checkHit(pos: THREE.Vector3, _height: number, radius: number) {
          if (!isActive) return false;
          if (Math.abs(pos.z - z) > radius + 0.3) return false;
          return pos.y < 3.05; // Jetpack over or time when OFF!
        },
      });
    }

    group.add(gateGroup);
  }

  // =========================================================================
  // ZONE 1: LAUNCH PAD STRAIGHTAWAY (z = +10 .. -90)
  // =========================================================================
  addDeck(-9.5, 9.5, -90, 10, 0, 0, { trimMat: cyanGlowMat });
  addGuideRails(10, -90, 9.5, 0, 0, cyanGlowMat);
  addFloorArrows([-8, -22, -38, -54, -70, -84], () => 0);

  // Sleek glowing Launch Pad ring around player spawn
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(3.1, 3.38, 36),
    new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.65 }),
  );
  padRing.rotation.x = -Math.PI * 0.5;
  padRing.position.set(0, 0.04, 0);
  group.add(padRing);

  // Wake-up alien glowing hover-pod slightly ahead-left
  const alienPod = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.35, 16), magentaGlowMat);
  alienPod.position.set(-4.0, 0.18, -13);
  group.add(alienPod);

  // Low glowing neon rocks to teach jumping!
  addNeonRock(0, 0, -28, 1.65, 1.15, cyanGlowMat);
  addNeonRock(-3.5, 0, -44, 1.55, 1.25, magentaGlowMat);
  addNeonRock(3.2, 0, -44, 1.55, 1.25, magentaGlowMat);
  addNeonRock(0.4, 0, -60, 1.85, 1.35, cyanGlowMat);
  addNeonRock(-2.6, 0, -76, 1.5, 1.2, magentaGlowMat);
  addNeonRock(2.8, 0, -76, 1.5, 1.2, cyanGlowMat);

  // =========================================================================
  // ZONE 2: GLOWING CRATER CANYON (z = -90 .. -205)
  // =========================================================================
  // Approach 1 + Launch Pad 1
  addDeck(-10, 10, -102, -90, 0, 0, { trimMat: magentaGlowMat });
  addDeck(-5.5, 5.5, -101.5, -96.5, 0.08, 0.25, { isLaunchPad: true, launchPower: 11.4 });
  addCraterChasm(-118, -102, 20, -8.5);
  addFloatingRing(0, 3.4, -110, 3.3, cyanGlowMat);

  // Mid-island 1 + Launch Pad 2
  addDeck(-10, 10, -132, -118, 0, 0, { trimMat: cyanGlowMat });
  addDeck(-5.5, 5.5, -131.5, -126.5, 0.08, 0.28, { isLaunchPad: true, launchPower: 12.2 });
  addCraterChasm(-156, -132, 20, -8.5);
  // Optional glowing stepping stone inside Crater 2
  addDeck(-5.2, 0.8, -147, -141, 0.2, 0.2, { trimMat: limeGlowMat });
  addFloatingRing(1.5, 4.1, -144, 3.4, magentaGlowMat);

  // Mid-island 2 + Launch Pad 3
  addDeck(-10, 10, -168, -156, 0, 0, { trimMat: magentaGlowMat });
  addDeck(-5.5, 5.5, -167.5, -162.5, 0.08, 0.3, { isLaunchPad: true, launchPower: 12.8 });
  addCraterChasm(-194, -168, 20, -8.5);
  // Optional glowing stepping stone inside Crater 3
  addDeck(-0.5, 5.3, -184, -178, 0.4, 0.4, { trimMat: limeGlowMat });
  addFloatingRing(-1.2, 3.8, -176, 3.3, cyanGlowMat);
  addFloatingRing(0.8, 4.5, -186, 3.5, limeGlowMat);

  // Landing terrace + Checkpoint Beacon 1
  addDeck(-10, 10, -212, -194, 0, 0, { trimMat: limeGlowMat });
  addGuideRails(-90, -212, 10.0, 0, 0, magentaGlowMat);
  addCheckpointBeacon(1, 'CHECKPOINT 1', -205, 10.0);

  // =========================================================================
  // ZONE 3: LASER GATE ALLEY (z = -212 .. -320)
  // =========================================================================
  addDeck(-9, 9, -320, -212, 0, 0, { trimMat: magentaGlowMat });
  addGuideRails(-212, -320, 9.0, 0, 0, magentaGlowMat);
  addFloorArrows([-218, -254, -290, -308], () => 0);

  // Overhead neon corridor arches
  for (let z = -220; z >= -312; z -= 22) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(9.2, 0.22, 8, 24, Math.PI),
      z % 44 === 0 ? cyanGlowMat : purpleCrystalMat,
    );
    arch.position.set(0, 0, z);
    group.add(arch);
  }

  // 5 Fair, Readable Pulsing Laser Gates
  addLaserGate('laser-1', 'vertical', -228, 9.0, 0);
  addLaserGate('laser-2', 'horizontal', -246, 9.0, 0.5);
  addLaserGate('laser-3', 'timed', -264, 9.0, 0);
  addLaserGate('laser-4', 'horizontal', -282, 9.0, Math.PI * 0.9);
  addLaserGate('laser-5', 'vertical', -298, 9.0, 1.8);

  // Checkpoint Beacon 2
  addCheckpointBeacon(2, 'CHECKPOINT 2', -315, 9.0);

  // =========================================================================
  // ZONE 4: ALIEN AMBUSH ZONE (z = -320 .. -430)
  // =========================================================================
  addDeck(-11.5, 11.5, -430, -320, 0, 0, { trimMat: cyanGlowMat });
  addGuideRails(-320, -430, 11.5, 0, 0, cyanGlowMat);
  addFloorArrows([-332, -364, -396, -422], () => 0);

  // Glowing crystal cover rocks in the arena (fun to weave around & jump over)
  addNeonRock(-5.2, 0, -342, 1.8, 1.5, purpleCrystalMat);
  addNeonRock(5.4, 0, -362, 1.9, 1.6, cyanGlowMat);
  addNeonRock(-4.8, 0, -384, 1.8, 1.5, magentaGlowMat);
  addNeonRock(4.6, 0, -404, 1.9, 1.5, cyanGlowMat);

  // =========================================================================
  // ZONE 5: FINAL SPRINT & ESCAPE PAD (z = -430 .. -528)
  // =========================================================================
  // Downhill neon turbo strip (y: 0 -> -6.5)
  addDeck(-10, 10, -476, -430, 0, -6.5, { isTurbo: true, trimMat: limeGlowMat });
  addGuideRails(-430, -476, 10.0, 0, -6.5, limeGlowMat);

  // Turbo speed arches down the slope
  for (let i = 0; i < 4; i++) {
    const z = -436 - i * 11;
    const y = getApproxFloorY(z);
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(9.6, 0.24, 8, 28, Math.PI),
      i % 2 === 0 ? limeGlowMat : cyanGlowMat,
    );
    arch.position.set(0, y, z);
    group.add(arch);
  }

  // Final mega launch ramp at the lip of the final crater!
  addDeck(-6.2, 6.2, -476, -469.5, -5.6, -5.0, {
    isLaunchPad: true,
    launchPower: 14.0,
    trimMat: limeGlowMat,
  });

  // Dramatic final glowing crater chasm (-476 .. -498)
  addCraterChasm(-498, -476, 20, -16.0);
  addFloatingRing(0, -1.2, -482, 4.0, limeGlowMat);
  addFloatingRing(0, -0.4, -488, 4.4, cyanGlowMat);
  addFloatingRing(0, -1.4, -494, 4.0, magentaGlowMat);
  addGuideRails(-476, -528, 10.0, -6.5, -6.5, limeGlowMat);

  // Escape Airlock / Rocket Landing Pad (-498 .. -528, y = -6.5)
  addDeck(-10.5, 10.5, -528, -498, -6.5, -6.5, { trimMat: limeGlowMat });
  const goalPosition = new THREE.Vector3(0, -6.5, -514);

  // Build towering glowing green Escape Airlock & Launch Rocket
  const escapeGroup = new THREE.Group();
  escapeGroup.position.copy(goalPosition);

  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.2, 0.45, 32), limeGlowMat);
  padBase.position.y = 0.22;
  escapeGroup.add(padBase);

  const padInner = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.2, 0.5, 32),
    new THREE.MeshStandardMaterial({ color: '#0d2e28', emissive: '#147a46', emissiveIntensity: 0.9 }),
  );
  padInner.position.y = 0.26;
  escapeGroup.add(padInner);

  // Towering glowing green airlock portal beam (visible from far away!)
  const beamCol = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 4.8, 38, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#66ff44',
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beamCol.position.y = 19;
  escapeGroup.add(beamCol);

  // Spinning holographic beacon rings
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(5.2 - i * 0.65, 0.16, 10, 32), limeGlowMat);
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 2.4 + i * 3.4;
    escapeGroup.add(r);
    animatedRocketRings.push(r);
  }

  // Stylized Escape Rocket sitting right behind the pad (-6m further)
  const rocket = new THREE.Group();
  rocket.position.set(0, 0.4, -7.2);
  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 2.2, 9.5, 16),
    new THREE.MeshStandardMaterial({ color: '#e6f6ff', emissive: '#225978', emissiveIntensity: 0.45 }),
  );
  hull.position.y = 5.4;
  rocket.add(hull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.6, 16), limeGlowMat);
  nose.position.y = 11.95;
  rocket.add(nose);

  const porthole = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), cyanGlowMat);
  porthole.position.set(0, 7.2, 1.55);
  rocket.add(porthole);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 1.9), magentaGlowMat);
    fin.position.set(Math.sin(a) * 2.2, 2.2, Math.cos(a) * 2.2);
    fin.rotation.y = a;
    rocket.add(fin);
  }
  escapeGroup.add(rocket);

  // Bright green point light on Escape Pad
  const goalLight = new THREE.PointLight('#66ff44', 5, 45);
  goalLight.position.set(0, 8, 0);
  escapeGroup.add(goalLight);

  group.add(escapeGroup);

  // Solid Glowing End-of-Level Force-Field Barrier right behind the Escape Pad!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 10.5, {
    primaryColor: '#2cf4ff',
    accentColor: '#66ff44',
    backOffset: 10.5,
  });

  // Decorative glowing crystal clusters lining the entire moon canyon outside the rails
  for (let z = 0; z >= -510; z -= 18) {
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    const matL = z % 36 === 0 ? cyanCrystalMat : purpleCrystalMat;
    const matR = z % 36 === 0 ? purpleCrystalMat : cyanCrystalMat;
    addCrystalCluster(-(hw + 2.4 + (Math.abs(z) % 5) * 0.4), y, z, 1.15, matL);
    addCrystalCluster(hw + 2.4 + (Math.abs(z + 7) % 5) * 0.4, y, z - 6, 1.25, matR);
  }

  // =========================================================================
  // COLLECTIBLE MOON STARS (20 fun stars along jump arcs & lines!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Zone 1 (4 stars)
    { id: 'star-1', position: new THREE.Vector3(0, 2.5, -28) },
    { id: 'star-2', position: new THREE.Vector3(0, 1.6, -44) },
    { id: 'star-3', position: new THREE.Vector3(0.4, 2.7, -60) },
    { id: 'star-4', position: new THREE.Vector3(0, 2.2, -76) },
    // Zone 2 (5 stars through floating rings!)
    { id: 'star-5', position: new THREE.Vector3(0, 3.4, -110) },
    { id: 'star-6', position: new THREE.Vector3(-2.2, 1.8, -144) },
    { id: 'star-7', position: new THREE.Vector3(1.5, 4.1, -144) },
    { id: 'star-8', position: new THREE.Vector3(-1.2, 3.8, -176) },
    { id: 'star-9', position: new THREE.Vector3(0.8, 4.5, -186) },
    // Zone 3 (4 stars between laser gates)
    { id: 'star-10', position: new THREE.Vector3(0, 2.5, -228) },
    { id: 'star-11', position: new THREE.Vector3(3.5, 1.5, -255) },
    { id: 'star-12', position: new THREE.Vector3(-3.5, 1.5, -273) },
    { id: 'star-13', position: new THREE.Vector3(0, 2.4, -298) },
    // Zone 4 (4 stars in Alien Ambush Zone)
    { id: 'star-14', position: new THREE.Vector3(-4.5, 1.6, -335) },
    { id: 'star-15', position: new THREE.Vector3(4.5, 1.6, -356) },
    { id: 'star-16', position: new THREE.Vector3(0, 1.8, -382) },
    { id: 'star-17', position: new THREE.Vector3(-3.5, 1.8, -410) },
    // Zone 5 (3 stars on turbo ramp & final jump!)
    { id: 'star-18', position: new THREE.Vector3(0, getApproxFloorY(-452) + 1.5, -452) },
    { id: 'star-19', position: new THREE.Vector3(0, -1.2, -482) },
    { id: 'star-20', position: new THREE.Vector3(0, -0.4, -488) },
  ];

  // =========================================================================
  // SPEED BOOTS & SHIELD PICKUPS
  // =========================================================================
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'pu-speed-1', kind: 'speed', position: new THREE.Vector3(-3.2, 1.35, -236) },
    { id: 'pu-shield-1', kind: 'shield', position: new THREE.Vector3(3.2, 1.35, -272) },
    { id: 'pu-shield-2', kind: 'shield', position: new THREE.Vector3(-4.2, 1.35, -346) },
    { id: 'pu-speed-2', kind: 'speed', position: new THREE.Vector3(4.2, 1.35, -390) },
    { id: 'pu-speed-3', kind: 'speed', position: new THREE.Vector3(0, getApproxFloorY(-442) + 1.35, -442) },
  ];

  // =========================================================================
  // NEON ALIENS (Wake-up Intro Alien + Chaser Aliens + Spotlight Patrol Aliens)
  // =========================================================================
  const alienSpawns: AlienSpawnSpec[] = [
    // Intro wake-up alien visible right ahead-left at start, bounces awake and starts chasing!
    {
      id: 'alien-wakeup',
      kind: 'wakeup',
      spawnPos: new THREE.Vector3(-4.0, 0.35, -13),
      activateZ: 10,
      speed: 8.6,
      color: '#72ff44',
    },
    // Rear chaser immediately visible in the Rear-View Mirror in Zone 1!
    {
      id: 'alien-chaser-1',
      kind: 'chaser',
      spawnPos: new THREE.Vector3(1.2, 0, 11),
      activateZ: 10,
      speed: 9.2,
      color: '#ff34e6',
    },
    // Zone 4 fast chaser that wakes up once player enters Ambush Zone
    {
      id: 'alien-chaser-2',
      kind: 'chaser',
      spawnPos: new THREE.Vector3(0, 0, -296),
      activateZ: -316,
      speed: 10.6,
      color: '#ff3870',
    },
    // Zone 4 Patrol Aliens with glowing spotlight cones!
    {
      id: 'alien-patrol-1',
      kind: 'patrol',
      spawnPos: new THREE.Vector3(-5, 0, -348),
      patrolMinX: -8.2,
      patrolMaxX: 8.2,
      speed: 5.4,
      color: '#b44cff',
    },
    {
      id: 'alien-patrol-2',
      kind: 'patrol',
      spawnPos: new THREE.Vector3(5, 0, -376),
      patrolMinX: -8.5,
      patrolMaxX: 8.5,
      speed: 6.0,
      color: '#32f2ff',
    },
    {
      id: 'alien-patrol-3',
      kind: 'patrol',
      spawnPos: new THREE.Vector3(-3, 0, -406),
      patrolMinX: -8.0,
      patrolMaxX: 8.0,
      speed: 6.4,
      color: '#ff42d2',
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'ZONE 1 · LAUNCH PAD', startZ: 10, endZ: -90 },
    {
      name: 'ZONE 2 · CRATER CANYON',
      startZ: -90,
      endZ: -205,
      bannerTitle: 'GLOWING CRATER CANYON',
      bannerSub: 'Hold SPACE or SHIFT to fire Jetpack!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 3 · LASER GATE ALLEY',
      startZ: -205,
      endZ: -315,
      bannerTitle: 'LASER GATE ALLEY',
      bannerSub: 'Dodge pulsing beams & grab Power-Ups!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 4 · ALIEN AMBUSH',
      startZ: -315,
      endZ: -430,
      bannerTitle: 'ALIEN AMBUSH ZONE',
      bannerSub: 'Click or press F to Freeze aliens!',
      bannerVariant: 'warn',
    },
    {
      name: 'ZONE 5 · ESCAPE SPRINT',
      startZ: -430,
      endZ: -528,
      bannerTitle: 'FINAL SPRINT TO ESCAPE PAD! 🚀',
      bannerSub: 'Hit the turbo ramp and soar home!',
      bannerVariant: 'good',
    },
  ];

  const coinSpawns = buildCoinSpawns('l1', [
    [0, 1.3, -12], [0, 1.3, -16], [0, 1.3, -20],
    [-2.5, 1.3, -36], [2.5, 1.3, -52], [0, 1.3, -68],
    [0, 1.3, -95], [0, 1.3, -124], [-2.0, 1.6, -142],
    [2.0, 1.6, -180], [0, 1.3, -199], [-3.2, 1.3, -238],
    [3.2, 1.3, -256], [0, 1.3, -276], [0, 1.3, -308],
    [-4.5, 1.3, -352], [4.5, 1.3, -372], [0, 1.3, -396],
    [0, getApproxFloorY(-444) + 1.3, -444], [0, getApproxFloorY(-460) + 1.3, -460],
  ]);

  return {
    levelNumber: 1,
    id: 'level-1',
    title: 'Neon Crater Run',
    subtitle: 'Jump glowing craters, dodge laser gates & freeze chasing aliens!',
    mode: 'foot',
    environmentTheme: 'space',
    group,
    startSpawn: new THREE.Vector3(0, 0.05, 0),
    goalPosition,
    goalRadius: 6.2,
    goalLabel: 'ESCAPE PAD',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    checkpoints,
    checkpointMarkerFractions: [205 / 514, 315 / 514],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -430 ? -15.5 : -7.5),
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (const gate of laserGates) {
        gate.update(time);
      }
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 0.9 : -0.9);
      }
      for (let i = 0; i < animatedRocketRings.length; i++) {
        animatedRocketRings[i].position.y = 2.2 + i * 3.4 + Math.sin(time * 2.4 + i) * 0.4;
        animatedRocketRings[i].rotation.z = time * (1.2 + i * 0.3);
      }
      // Subtle scrolling glow on turbo strip texture
      turboTex.offset.y -= dt * 1.4;
    },
  };
}
