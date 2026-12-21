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
  PowerUpSpawn,
  StarSpawn,
  ZoneDefinition,
} from './types';
import { addEndOfLevelBarrier, buildCoinSpawns } from './helpers';

/**
 * Level 2 — Rover Ridge
 *
 * Wide (~28m) dramatic neon lunar canyon drift racing course (~640m):
 *  1. Rover Launch Straight     (+10 .. -95)
 *  2. Drift Canyon Curves       (-95 .. -245)  -> Checkpoint 1 (-240)
 *  3. Plasma Fissure Jumps      (-245 .. -385) -> Checkpoint 2 (-380)
 *  4. Drone Chase Hairpins      (-385 .. -520)
 *  5. Mega Ramp Finish Bay      (-520 .. -654) -> Rover Finish Bay (-638)
 */
export function buildLevel2(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const checkpoints: CheckpointRuntime[] = [];
  const animatedRings: THREE.Mesh[] = [];
  const animatedGateRings: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#10c8ec',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff3de8',
    emissive: '#d614bf',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffcf33',
    emissive: '#ff9614',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const limeGlowMat = new THREE.MeshStandardMaterial({
    color: '#6eff4d',
    emissive: '#32d916',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const canyonRockMat = new THREE.MeshStandardMaterial({
    color: '#1b234d',
    emissive: '#221b5c',
    emissiveIntensity: 0.55,
    flatShading: true,
    roughness: 0.65,
  });

  // Smooth sweeping canyon centerline X(z) with straight sections on launch, fissure jumps & finish bay!
  function trackCenterXAtZ(z: number): number {
    if (z >= -90) return 0;
    if (z > -240) {
      // Sweeping S-turn drift canyon (Zone 2)
      const t = (-90 - z) / 150; // 0..1
      return Math.sin(t * Math.PI * 2) * 22;
    }
    if (z >= -385) return 0; // Straight for Plasma Fissure Jump Ramps!
    if (z > -525) {
      // Wide Drone Chase Hairpin S-curve (Zone 4)
      const t = (-385 - z) / 140; // 0..1
      return -Math.sin(t * Math.PI * 2) * 26;
    }
    return 0; // Straight for Final Mega Ramp & Rover Finish Bay!
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -95) return 13.5;
    if (z > -245) return 15.0; // Extra wide for joyful power-slide drifting!
    if (z > -385) return 14.0;
    if (z > -525) return 15.5;
    return 14.0;
  }

  function getApproxFloorY(z: number): number {
    if (z > -525) return 0;
    if (z > -575) {
      const t = (-525 - z) / 50;
      return THREE.MathUtils.lerp(0, -4.5, THREE.MathUtils.clamp(t, 0, 1));
    }
    return -4.5;
  }

  // Helper: add a curved or straight road strip slice with neon guardrails & canyon ridges
  function addTrackSlice(
    zMax: number,
    zMin: number,
    yStart: number,
    yEnd: number,
    opts?: { trimMat?: THREE.Material; isTurbo?: boolean; bankedSide?: number },
  ): void {
    const zMid = (zMax + zMin) * 0.5;
    const cx = trackCenterXAtZ(zMid);
    const hw = trackHalfWidthAtZ(zMid);
    const length = zMax - zMin;

    // Slight overlap on X/Z bounds guarantees smooth physics across curved slices!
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

    const xStart = trackCenterXAtZ(zMax);
    const xEnd = trackCenterXAtZ(zMin);
    const yawAngle = Math.atan2(-(xEnd - xStart), length);

    const tex = opts?.isTurbo ? turboTex.clone() : moonTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(opts?.isTurbo ? 2 : 2.6, Math.max(1, slopeLen / 11));

    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: opts?.isTurbo ? '#b8ffd6' : '#d8e6ff',
      emissive: opts?.isTurbo ? '#175431' : '#121f4b',
      emissiveIntensity: opts?.isTurbo ? 0.9 : 0.48,
      roughness: 0.68,
    });

    const sliceGroup = new THREE.Group();
    sliceGroup.position.set(cx, (yStart + yEnd) * 0.5, zMid);
    sliceGroup.rotation.y = yawAngle;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 1.8, slopeLen), deckMat);
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    sliceGroup.add(deck);

    // Glowing neon curbs & angled banked canyon guardrails
    const trimMat = opts?.trimMat ?? cyanGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.14, 0);
      curb.rotation.x = slopeAngle;
      sliceGroup.add(curb);

      // Angled neon barrier rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, slopeLen), trimMat);
      rail.position.set(side * (hw + 0.75), 1.35, 0);
      rail.rotation.x = slopeAngle;
      sliceGroup.add(rail);

      const bankedWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.5, slopeLen),
        canyonRockMat,
      );
      bankedWall.position.set(side * (hw + 1.1), 0.55, 0);
      bankedWall.rotation.z = side * 0.28;
      bankedWall.rotation.x = slopeAngle;
      sliceGroup.add(bankedWall);
    }

    group.add(sliceGroup);
  }

  // Helper: build a glowing Turbo Pad right on top of the road surface
  function addTurboPad(zCenter: number, xOffset = 0, width = 8.5, length = 14): void {
    const cx = trackCenterXAtZ(zCenter) + xOffset;
    const y = getApproxFloorY(zCenter);
    const zMax = zCenter + length * 0.5;
    const zMin = zCenter - length * 0.5;

    surfaces.push({
      minX: cx - width * 0.5,
      maxX: cx + width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: y + 0.08,
      yEnd: y + 0.08,
      isTurbo: true,
    });

    const tTex = turboTex.clone();
    tTex.needsUpdate = true;
    tTex.repeat.set(1.5, 2.2);

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.16, length),
      new THREE.MeshStandardMaterial({
        map: tTex,
        color: '#c8ffdc',
        emissive: '#22c94c',
        emissiveIntensity: 1.0,
        roughness: 0.25,
      }),
    );
    const xStart = trackCenterXAtZ(zMax);
    const xEnd = trackCenterXAtZ(zMin);
    pad.rotation.y = Math.atan2(-(xEnd - xStart), length);
    pad.position.set(cx, y + 0.05, zCenter);
    group.add(pad);
  }

  // Helper: dramatic Jump Ramp sending the Moon Rover soaring across glowing plasma fissures!
  function addJumpRamp(
    zMax: number,
    zMin: number,
    yBase: number,
    yTop: number,
    launchPower: number,
    halfW = 9.5,
  ): void {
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

    const tTex = turboTex.clone();
    tTex.needsUpdate = true;
    tTex.repeat.set(2, 1.5);

    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, 0.7, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tTex,
        color: '#ffe88a',
        emissive: '#ff8a14',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
    );
    rampMesh.position.set(0, (yBase + yTop) * 0.5 - 0.25, cz);
    rampMesh.rotation.x = angle;
    group.add(rampMesh);

    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, slopeLen), amberGlowMat);
      strip.position.set(side * (halfW - 0.2), (yBase + yTop) * 0.5 + 0.2, cz);
      strip.rotation.x = angle;
      group.add(strip);
    }
  }

  // Helper: glowing plasma fissure beneath a rover jump gap
  function addPlasmaFissure(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(3, Math.max(1, Math.round(length / 12)));

    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 26, length + 10),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#ff70f0' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);

    for (const zEdge of [zMax, zMin]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, 0.55), magentaGlowMat);
      rim.position.set(0, pitY + 9.2, zEdge);
      group.add(rim);
    }
  }

  function addFloatingRing(x: number, y: number, z: number, radius: number, mat: THREE.Material): void {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.24, 12, 32), mat);
    ring.position.set(x, y, z);
    group.add(ring);
    animatedRings.push(ring);
  }

  function addCheckpointArch(index: number, label: string, z: number): void {
    const cx = trackCenterXAtZ(z);
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(cx, y, z);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#2cf4ff',
      emissive: '#14a6d9',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 8.2, 8), pillarMat);
      pillar.position.set(side * (hw - 1.2), 4.1, 0);
      beaconGroup.add(pillar);
    }

    const arch = new THREE.Mesh(
      new THREE.BoxGeometry((hw - 1.2) * 2, 0.65, 0.8),
      pillarMat,
    );
    arch.position.set(0, 8.0, 0);
    beaconGroup.add(arch);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry((hw - 1) * 2, 0.7),
      new THREE.MeshBasicMaterial({ color: '#2cf4ff', transparent: true, opacity: 0.75 }),
    );
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.y = 0.06;
    beaconGroup.add(strip);

    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(cx, y + 0.1, z - 2.4),
      spawnInRover: true,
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
  // BUILD THE 5 ZONES OF ROVER RIDGE
  // =========================================================================
  // Zone 1: Rover Launch Straight (+10 .. -90)
  for (let z = 10; z > -90; z -= 20) {
    addTrackSlice(z, z - 20, 0, 0, { trimMat: cyanGlowMat });
  }
  addTurboPad(-44, 0, 9.5, 16);

  // Zone 2: Sweeping Drift Canyon Curves (-90 .. -246)
  for (let z = -90; z > -246; z -= 8) {
    const trim = Math.abs(z) % 16 === 0 ? amberGlowMat : magentaGlowMat;
    addTrackSlice(z, z - 8, 0, 0, { trimMat: trim });
  }
  addTurboPad(-128, 12, 8.5, 14);
  addTurboPad(-204, -12, 8.5, 14);
  addCheckpointArch(1, 'CHECKPOINT 1', -240);

  // Zone 3: Plasma Fissure Jumps (-246 .. -385)
  // Approach 1 + Jump Ramp 1 over Fissure 1 (-266 .. -292)
  addTrackSlice(-246, -266, 0, 0, { trimMat: cyanGlowMat });
  addJumpRamp(-255, -266, 0, 2.6, 15.8, 10.5);
  addPlasmaFissure(-266, -292, 28, -9.5);
  addFloatingRing(0, 6.2, -279, 5.2, amberGlowMat);

  // Mid Island + Turbo Pad + Jump Ramp 2 over Fissure 2 (-328 .. -360)
  addTrackSlice(-292, -328, 0, 0, { trimMat: magentaGlowMat });
  addTurboPad(-306, 0, 9.5, 14);
  addJumpRamp(-317, -328, 0, 3.0, 17.5, 10.5);
  addPlasmaFissure(-328, -360, 28, -9.5);
  addFloatingRing(0, 6.8, -340, 5.4, cyanGlowMat);
  addFloatingRing(0, 6.4, -351, 5.4, limeGlowMat);

  // Landing deck + Checkpoint 2
  addTrackSlice(-360, -385, 0, 0, { trimMat: limeGlowMat });
  addCheckpointArch(2, 'CHECKPOINT 2', -380);

  // Zone 4: Drone Chase Hairpins (-385 .. -525)
  for (let z = -385; z > -525; z -= 8) {
    const trim = Math.abs(z) % 16 === 0 ? cyanGlowMat : magentaGlowMat;
    addTrackSlice(z, z - 8, 0, 0, { trimMat: trim });
  }
  addTurboPad(-420, -16, 9, 14);
  addTurboPad(-490, 16, 9, 14);

  // Zone 5: Downhill Turbo Sprint & Final Mega Ramp to Rover Finish Bay (-525 .. -658)
  for (let z = -525; z > -575; z -= 10) {
    addTrackSlice(z, z - 10, getApproxFloorY(z), getApproxFloorY(z - 10), {
      trimMat: limeGlowMat,
      isTurbo: true,
    });
  }
  addJumpRamp(-564, -575, -3.6, -0.4, 18.2, 11.0);
  addPlasmaFissure(-575, -608, 28, -14.5);
  addFloatingRing(0, 4.4, -585, 5.8, limeGlowMat);
  addFloatingRing(0, 5.0, -594, 6.0, cyanGlowMat);
  addFloatingRing(0, 3.6, -603, 5.6, amberGlowMat);

  // Rover Finish Bay Deck (-608 .. -660, y = -4.5)
  addTrackSlice(-608, -660, -4.5, -4.5, { trimMat: limeGlowMat });
  const goalPosition = new THREE.Vector3(0, -4.5, -638);

  // Towering Glowing Rover Finish Bay / Escape Gate
  const finishBay = new THREE.Group();
  finishBay.position.copy(goalPosition);

  const gateBase = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.5, 0.55, 36), limeGlowMat);
  gateBase.position.y = 0.25;
  finishBay.add(gateBase);

  const gateArch = new THREE.Mesh(
    new THREE.TorusGeometry(11.5, 0.75, 12, 36, Math.PI),
    limeGlowMat,
  );
  gateArch.position.set(0, 0.3, -2);
  finishBay.add(gateArch);

  const gateBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 7.2, 42, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#66ff44',
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  gateBeam.position.y = 21;
  finishBay.add(gateBeam);

  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(7.2 - i * 0.9, 0.2, 10, 32), cyanGlowMat);
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 2.8 + i * 3.6;
    finishBay.add(r);
    animatedGateRings.push(r);
  }

  const goalLight = new THREE.PointLight('#66ff44', 6, 55);
  goalLight.position.set(0, 10, 0);
  finishBay.add(goalLight);
  group.add(finishBay);

  // Solid Glowing End-of-Level Barrier right behind the Rover Finish Bay!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 14.0, {
    primaryColor: '#2cf4ff',
    accentColor: '#66ff44',
    backOffset: 12.0,
    height: 12.5,
  });

  // Neon canyon chevron floor arrows & towering scenic canyon peaks along both sides
  const arrowMat = new THREE.MeshBasicMaterial({
    map: arrowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const arrowGeo = new THREE.PlaneGeometry(5.0, 5.0);
  for (let z = -12; z >= -555; z -= 26) {
    if ((z < -265 && z > -293) || (z < -327 && z > -361)) continue;
    const cx = trackCenterXAtZ(z);
    const y = getApproxFloorY(z);
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(cx, y + 0.1, z);
    group.add(arr);
  }

  for (let z = 0; z >= -640; z -= 24) {
    const cx = trackCenterXAtZ(z);
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    for (const side of [-1, 1]) {
      const h = 14 + ((Math.abs(z) + (side > 0 ? 7 : 2)) % 18);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(6.5, h, 5), canyonRockMat);
      peak.position.set(cx + side * (hw + 11.5), y + h * 0.42 - 2, z);
      group.add(peak);

      // Glowing neon crystal spire next to ridge
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 5.5, 5),
        (z + side) % 2 === 0 ? cyanGlowMat : magentaGlowMat,
      );
      spire.position.set(cx + side * (hw + 3.6), y + 2.4, z - 6);
      group.add(spire);
    }
  }

  // Overhead neon speed arches down Zone 5
  for (let i = 0; i < 4; i++) {
    const z = -530 - i * 11;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(13.5, 0.32, 8, 28, Math.PI),
      i % 2 === 0 ? limeGlowMat : amberGlowMat,
    );
    arch.position.set(0, getApproxFloorY(z), z);
    group.add(arch);
  }

  // =========================================================================
  // 20 MOON STARS ALONG DRIFT CORNERS & JUMP ARCS
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    // Zone 1 (3 stars)
    { id: 'l2-star-1', position: new THREE.Vector3(0, 1.8, -32) },
    { id: 'l2-star-2', position: new THREE.Vector3(0, 1.8, -56) },
    { id: 'l2-star-3', position: new THREE.Vector3(0, 1.8, -80) },
    // Zone 2 Drift Canyon apex stars (5 stars)
    { id: 'l2-star-4', position: new THREE.Vector3(trackCenterXAtZ(-118), 1.8, -118) },
    { id: 'l2-star-5', position: new THREE.Vector3(trackCenterXAtZ(-136), 1.8, -136) },
    { id: 'l2-star-6', position: new THREE.Vector3(trackCenterXAtZ(-165), 1.8, -165) },
    { id: 'l2-star-7', position: new THREE.Vector3(trackCenterXAtZ(-196), 1.8, -196) },
    { id: 'l2-star-8', position: new THREE.Vector3(trackCenterXAtZ(-218), 1.8, -218) },
    // Zone 3 Jump Arc stars (4 stars)
    { id: 'l2-star-9', position: new THREE.Vector3(0, 6.2, -279) },
    { id: 'l2-star-10', position: new THREE.Vector3(0, 1.9, -306) },
    { id: 'l2-star-11', position: new THREE.Vector3(0, 6.8, -340) },
    { id: 'l2-star-12', position: new THREE.Vector3(0, 6.4, -351) },
    // Zone 4 Drone Chase Hairpin stars (5 stars)
    { id: 'l2-star-13', position: new THREE.Vector3(trackCenterXAtZ(-410), 1.8, -410) },
    { id: 'l2-star-14', position: new THREE.Vector3(trackCenterXAtZ(-434), 1.8, -434) },
    { id: 'l2-star-15', position: new THREE.Vector3(trackCenterXAtZ(-458), 1.8, -458) },
    { id: 'l2-star-16', position: new THREE.Vector3(trackCenterXAtZ(-486), 1.8, -486) },
    { id: 'l2-star-17', position: new THREE.Vector3(trackCenterXAtZ(-506), 1.8, -506) },
    // Zone 5 Mega Ramp stars (3 stars)
    { id: 'l2-star-18', position: new THREE.Vector3(0, 4.4, -585) },
    { id: 'l2-star-19', position: new THREE.Vector3(0, 5.0, -594) },
    { id: 'l2-star-20', position: new THREE.Vector3(0, 3.6, -603) },
  ];

  // Shield & Turbo Cell pickups
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l2-pu-speed-1', kind: 'speed', position: new THREE.Vector3(trackCenterXAtZ(-150), 1.7, -150) },
    { id: 'l2-pu-shield-1', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-232), 1.7, -232) },
    { id: 'l2-pu-speed-2', kind: 'speed', position: new THREE.Vector3(0, 1.7, -372) },
    { id: 'l2-pu-shield-2', kind: 'shield', position: new THREE.Vector3(trackCenterXAtZ(-448), 1.7, -448) },
    { id: 'l2-pu-speed-3', kind: 'speed', position: new THREE.Vector3(0, getApproxFloorY(-542) + 1.7, -542) },
  ];

  // Flying Alien Drones chasing your bumper (visible right in the Rear-View Mirror!)
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l2-drone-1',
      kind: 'drone',
      spawnPos: new THREE.Vector3(-4, 2.0, 18),
      activateZ: 10,
      speed: 24.0,
      color: '#ff34e6',
      hoverHeight: 1.9,
      swoopOffsetX: -3.2,
    },
    {
      id: 'l2-drone-2',
      kind: 'drone',
      spawnPos: new THREE.Vector3(4, 2.2, -145),
      activateZ: -170,
      speed: 25.5,
      color: '#34f5ff',
      hoverHeight: 2.2,
      swoopOffsetX: 3.4,
    },
    {
      id: 'l2-drone-3',
      kind: 'drone',
      spawnPos: new THREE.Vector3(-5, 2.1, -340),
      activateZ: -368,
      speed: 26.8,
      color: '#ffbe2e',
      hoverHeight: 2.0,
      swoopOffsetX: -4.0,
    },
    {
      id: 'l2-drone-4',
      kind: 'drone',
      spawnPos: new THREE.Vector3(5, 2.3, -395),
      activateZ: -420,
      speed: 27.4,
      color: '#ff3870',
      hoverHeight: 2.4,
      swoopOffsetX: 4.0,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'ZONE 1 · ROVER LAUNCH STRAIGHT', startZ: 10, endZ: -95 },
    {
      name: 'ZONE 2 · DRIFT CANYON CURVES',
      startZ: -95,
      endZ: -245,
      bannerTitle: 'DRIFT CANYON CURVES 🔥',
      bannerSub: 'Hold SHIFT + A/D around corners, release for Drift Turbo!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 3 · PLASMA FISSURE JUMPS',
      startZ: -245,
      endZ: -385,
      bannerTitle: 'PLASMA FISSURE JUMPS 🚀',
      bannerSub: 'Hit the orange jump ramps at full speed!',
      bannerVariant: 'good',
    },
    {
      name: 'ZONE 4 · DRONE CHASE HAIRPINS',
      startZ: -385,
      endZ: -525,
      bannerTitle: 'DRONE SWARM INCOMING! 🛸',
      bannerSub: 'Check REAR CAM & zap swooping drones with Freeze Ray!',
      bannerVariant: 'warn',
    },
    {
      name: 'ZONE 5 · MEGA RAMP FINISH BAY',
      startZ: -525,
      endZ: -660,
      bannerTitle: 'FINAL MEGA RAMP! 🏁',
      bannerSub: 'Full throttle into the Rover Finish Bay!',
      bannerVariant: 'good',
    },
  ];

  const coinSpawns = buildCoinSpawns('l2', [
    [0, 1.5, -18], [0, 1.5, -24], [0, 1.5, -42], [0, 1.5, -66],
    [trackCenterXAtZ(-108), 1.5, -108], [trackCenterXAtZ(-126), 1.5, -126],
    [trackCenterXAtZ(-148), 1.5, -148], [trackCenterXAtZ(-180), 1.5, -180],
    [trackCenterXAtZ(-208), 1.5, -208], [trackCenterXAtZ(-230), 1.5, -230],
    [0, 1.5, -254], [0, 1.5, -300], [0, 1.5, -314], [0, 1.5, -370],
    [trackCenterXAtZ(-402), 1.5, -402], [trackCenterXAtZ(-424), 1.5, -424],
    [trackCenterXAtZ(-448), 1.5, -448], [trackCenterXAtZ(-474), 1.5, -474],
    [trackCenterXAtZ(-498), 1.5, -498], [0, getApproxFloorY(-545) + 1.5, -545],
  ]);

  return {
    levelNumber: 2,
    id: 'level-2',
    title: 'Rover Ridge',
    subtitle: 'Drift the Moon Rover over ramps, turbo pads & outrun alien drones!',
    mode: 'rover',
    environmentTheme: 'space',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 9.8,
    goalLabel: 'ROVER FINISH BAY',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates: [],
    checkpoints,
    checkpointMarkerFractions: [240 / 638, 380 / 638],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -560 ? -13.5 : -8.5),
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.1 : -1.1);
      }
      for (let i = 0; i < animatedGateRings.length; i++) {
        animatedGateRings[i].position.y = 2.6 + i * 3.6 + Math.sin(time * 2.5 + i) * 0.45;
        animatedGateRings[i].rotation.z = time * (1.4 + i * 0.3);
      }
      turboTex.offset.y -= dt * 2.1;
    },
  };
}
