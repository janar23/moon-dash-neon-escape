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
  PowerUpSpawn,
  StarSpawn,
  ZoneDefinition,
} from './types';

/**
 * Level 6 — Meteor Storm Highway (Pure High-Speed Drift Moon Rover Race!)
 *
 * Dramatic neon night highway orbiting a ringed storm planet (~680m):
 *  1. Storm Launch Straight      (+10 .. -105) — Turbo launch & first Breakable Barricades
 *  2. Split-Lane Turbo Canyon    (-105 .. -265) — High-risk Turbo/Coin Express Lane vs Wide Drift Lane -> Checkpoint 1 (-260)
 *  3. Meteor Fissure Mega Jumps  (-265 .. -405) — Mega jump ramps + Meteor Drones dropping glowing target rings -> Checkpoint 2 (-400)
 *  4. High-Speed Storm Chicanes  (-405 .. -555) — Split express barricades + tighter drift chicanes + Time-Slow Orb!
 *  5. Highway Escape Gate        (-555 .. -702) — Downhill turbo sprint + mega ramp into solid-barrier Highway Escape Gate (-680)
 */
export function buildLevel6(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const breakableBarricades: BreakableBarricadeRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const animatedGateRings: THREE.Mesh[] = [];
  const skyStreaks: Array<{ mesh: THREE.Mesh; baseZ: number; speed: number }> = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffbe2e',
    emissive: '#ff8800',
    emissiveIntensity: 1.55,
    roughness: 0.18,
  });
  const magentaGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff38d8',
    emissive: '#d614b5',
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#2cf4ff',
    emissive: '#10c4ec',
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const limeGlowMat = new THREE.MeshStandardMaterial({
    color: '#6eff4d',
    emissive: '#32d916',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const highwayDarkMat = new THREE.MeshStandardMaterial({
    color: '#201338',
    emissive: '#32144f',
    emissiveIntensity: 0.55,
    roughness: 0.62,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -105) return 0;
    if (z > -265) {
      const t = (-105 - z) / 160;
      return Math.sin(t * Math.PI * 2) * 18;
    }
    if (z >= -405) return 0; // Straight for Mega Jump Ramps!
    if (z > -555) {
      // Tighter high-speed storm S-chicanes!
      const t = (-405 - z) / 150;
      return -Math.sin(t * Math.PI * 3) * 20;
    }
    return 0;
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -105) return 14.5;
    if (z > -265) return 18.0; // Wide enough for Split Express Lane + Main Drift Lane!
    if (z > -405) return 14.5;
    if (z > -555) return 17.0; // Wide chicane + split express lane!
    return 14.5;
  }

  function getApproxFloorY(z: number): number {
    if (z > -555) return 0;
    if (z > -610) {
      const t = (-555 - z) / 55;
      return THREE.MathUtils.lerp(0, -5.0, THREE.MathUtils.clamp(t, 0, 1));
    }
    return -5.0;
  }

  function addTrackSlice(
    zMax: number,
    zMin: number,
    yStart: number,
    yEnd: number,
    opts?: { trimMat?: THREE.Material; isTurbo?: boolean; splitDivider?: boolean },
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
    tex.repeat.set(opts?.isTurbo ? 2 : 3.0, Math.max(1, slopeLen / 11));

    const slice = new THREE.Group();
    slice.position.set(cx, (yStart + yEnd) * 0.5, zMid);
    slice.rotation.y = yawAngle;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1.8, slopeLen),
      new THREE.MeshStandardMaterial({
        map: tex,
        color: opts?.isTurbo ? '#ffe6a8' : '#e6dcff',
        emissive: opts?.isTurbo ? '#6e3b0e' : '#1f103d',
        emissiveIntensity: opts?.isTurbo ? 0.88 : 0.52,
        roughness: 0.64,
      }),
    );
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trimMat = opts?.trimMat ?? amberGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.16, 0);
      curb.rotation.x = slopeAngle;
      slice.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, slopeLen), trimMat);
      rail.position.set(side * (hw + 0.78), 1.45, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);
    }

    // Glowing lane divider highlighting High-Risk Turbo/Coin Express Lane (+X side) vs Safe Wide Lane (-X side)!
    if (opts?.splitDivider) {
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, slopeLen), amberGlowMat);
      divider.position.set(4.0, 0.22, 0);
      divider.rotation.x = slopeAngle;
      slice.add(divider);
    }

    group.add(slice);
  }

  function addTurboPad(zCenter: number, xOffset = 0, width = 8.0, length = 14): void {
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
      new THREE.MeshStandardMaterial({
        map: tTex,
        color: '#ffe899',
        emissive: '#ff8814',
        emissiveIntensity: 1.05,
      }),
    );
    pad.position.set(cx, y + 0.06, zCenter);
    group.add(pad);
  }

  function addBreakableBarricade(id: string, z: number, xOffset = 0, halfW = 4.6): void {
    const x = trackCenterXAtZ(z) + xOffset;
    const y = getApproxFloorY(z);
    const height = 2.8;

    const barGroup = new THREE.Group();
    barGroup.position.set(x, y, z);

    const frameMat = new THREE.MeshStandardMaterial({
      color: '#ffbe2e',
      emissive: '#ff7a00',
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    const glassMat = new THREE.MeshBasicMaterial({
      color: '#ff3de8',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, height, 0.55), highwayDarkMat);
      post.position.set(side * (halfW - 0.2), height * 0.5, 0);
      barGroup.add(post);
    }
    for (const barY of [0.7, 1.5, 2.3]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.34, 0.32), frameMat);
      slat.position.y = barY;
      barGroup.add(slat);
    }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 1.9, height - 0.3), glassMat);
    glass.position.y = height * 0.5;
    barGroup.add(glass);

    group.add(barGroup);
    const runtime: BreakableBarricadeRuntime = {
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
    };
    breakableBarricades.push(runtime);
  }

  function addJumpRamp(zMax: number, zMin: number, yBase: number, yTop: number, launchPower: number): void {
    const halfW = 10.8;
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
      new THREE.MeshStandardMaterial({
        color: '#ffe070',
        emissive: '#ff7a14',
        emissiveIntensity: 1.0,
      }),
    );
    ramp.position.set(0, (yBase + yTop) * 0.5 - 0.25, cz);
    ramp.rotation.x = angle;
    group.add(ramp);
  }

  function addStormFissure(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(3, Math.max(1, Math.round(length / 12)));

    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 26, length + 10),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#ff7a38' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);

    for (const zEdge of [zMax, zMin]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, 0.6), amberGlowMat);
      rim.position.set(0, pitY + 9.2, zEdge);
      group.add(rim);
    }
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
      emissiveIntensity: 1.3,
    });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 8.6, 8), pillarMat);
      p.position.set(side * (hw - 1.2), 4.3, 0);
      beaconGroup.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((hw - 1.2) * 2, 0.68, 0.8), pillarMat);
    bar.position.set(0, 8.4, 0);
    beaconGroup.add(bar);
    group.add(beaconGroup);

    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(cx, y + 0.1, z - 2.6),
      spawnInRover: true,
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
  // BUILD METEOR STORM HIGHWAY ZONES
  // =========================================================================
  // Zone 1: Storm Launch Straight (+10 .. -105)
  for (let z = 10; z > -105; z -= 20) {
    addTrackSlice(z, z - 20, 0, 0, { trimMat: cyanGlowMat });
  }
  addTurboPad(-34, 0, 10.0, 16);
  addBreakableBarricade('l6-bar-1', -66, 0, 5.2);

  // Zone 2: Split-Lane Turbo Canyon (-105 .. -265)
  for (let z = -105; z > -265; z -= 8) {
    const trim = Math.abs(z) % 16 === 0 ? amberGlowMat : magentaGlowMat;
    addTrackSlice(z, z - 8, 0, 0, { trimMat: trim, splitDivider: z < -118 && z > -250 });
  }
  // High-risk Express Lane (+10 X offset) has Turbo Pads + Smashable Barricades + Coin flood!
  addTurboPad(-138, 10.5, 7.2, 14);
  addBreakableBarricade('l6-bar-2', -168, 10.5, 5.0);
  addTurboPad(-198, 10.5, 7.2, 14);
  addBreakableBarricade('l6-bar-3', -228, 10.5, 5.0);
  addCheckpointArch(1, 'CHECKPOINT 1', -260);

  // Zone 3: Meteor Fissure Mega Jumps (-265 .. -405)
  addTrackSlice(-265, -288, 0, 0, { trimMat: amberGlowMat });
  addJumpRamp(-276, -288, 0, 3.0, 17.2);
  addStormFissure(-288, -320, 29, -9.8);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.25, 12, 32), amberGlowMat);
  ring1.position.set(0, 6.8, -304);
  group.add(ring1);
  animatedRings.push(ring1);

  addTrackSlice(-320, -356, 0, 0, { trimMat: magentaGlowMat });
  addTurboPad(-334, 0, 9.5, 14);
  addJumpRamp(-345, -356, 0, 3.2, 18.2);
  addStormFissure(-356, -390, 29, -9.8);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.25, 12, 32), cyanGlowMat);
  ring2.position.set(0, 7.2, -373);
  group.add(ring2);
  animatedRings.push(ring2);

  addTrackSlice(-390, -405, 0, 0, { trimMat: limeGlowMat });
  addCheckpointArch(2, 'CHECKPOINT 2', -400);

  // Zone 4: High-Speed Storm Chicanes (-405 .. -555)
  for (let z = -405; z > -555; z -= 8) {
    const trim = Math.abs(z) % 16 === 0 ? cyanGlowMat : amberGlowMat;
    addTrackSlice(z, z - 8, 0, 0, { trimMat: trim, splitDivider: z < -418 && z > -540 });
  }
  addTurboPad(-438, 10.0, 7.2, 14);
  addBreakableBarricade('l6-bar-4', -468, 10.0, 5.0);
  addTurboPad(-500, -9.0, 7.5, 14);
  addBreakableBarricade('l6-bar-5', -528, 0, 5.4);

  // Zone 5: Downhill Turbo Sprint & Highway Escape Gate (-555 .. -704)
  for (let z = -555; z > -610; z -= 11) {
    addTrackSlice(z, z - 11, getApproxFloorY(z), getApproxFloorY(z - 11), {
      trimMat: amberGlowMat,
      isTurbo: true,
    });
  }
  addJumpRamp(-598, -610, -4.0, -0.5, 18.8);
  addStormFissure(-610, -646, 29, -15.2);
  for (const [y, z, mat] of [
    [4.4, -622, amberGlowMat],
    [5.0, -631, magentaGlowMat],
    [3.6, -640, cyanGlowMat],
  ] as const) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.25, 12, 32), mat);
    r.position.set(0, y, z);
    group.add(r);
    animatedRings.push(r);
  }

  addTrackSlice(-646, -704, -5.0, -5.0, { trimMat: limeGlowMat });
  const goalPosition = new THREE.Vector3(0, -5.0, -680);

  // Towering Highway Escape Gate
  const finishGate = new THREE.Group();
  finishGate.position.copy(goalPosition);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(10.0, 11.0, 0.55, 36), limeGlowMat);
  base.position.y = 0.25;
  finishGate.add(base);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.82, 12, 36, Math.PI), amberGlowMat);
  arch.position.set(0, 0.3, -2);
  finishGate.add(arch);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(7.6 - i * 0.9, 0.22, 10, 32), cyanGlowMat);
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 2.8 + i * 3.8;
    finishGate.add(r);
    animatedGateRings.push(r);
  }
  const goalLight = new THREE.PointLight('#ffbe2e', 7, 60);
  goalLight.position.set(0, 12, 0);
  finishGate.add(goalLight);
  group.add(finishGate);

  // Solid Glowing End-of-Level Barrier right behind the Highway Escape Gate!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 14.5, {
    primaryColor: '#ffbe2e',
    accentColor: '#6eff4d',
    backOffset: 13.0,
    height: 13.5,
  });

  // Dramatic ambient highway arches & streaking meteor sky trails!
  for (let z = -20; z >= -645; z -= 34) {
    if ((z < -286 && z > -322) || (z < -354 && z > -392) || (z < -608 && z > -648)) continue;
    const cx = trackCenterXAtZ(z);
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    const hArch = new THREE.Mesh(
      new THREE.TorusGeometry(hw + 1.5, 0.36, 8, 28, Math.PI),
      Math.abs(z) % 68 === 0 ? amberGlowMat : magentaGlowMat,
    );
    hArch.position.set(cx, y, z);
    group.add(hArch);
  }

  for (let i = 0; i < 14; i++) {
    const streak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.04, 14, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffae2b' : '#ff38d8' }),
    );
    streak.rotation.z = 0.65;
    streak.rotation.x = 0.45;
    const baseZ = -40 - i * 46;
    streak.position.set((i % 2 === 0 ? -1 : 1) * (36 + (i % 4) * 12), 26 + (i % 3) * 8, baseZ);
    group.add(streak);
    skyStreaks.push({ mesh: streak, baseZ, speed: 18 + (i % 4) * 6 });
  }

  // Floor arrows
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0.9, depthWrite: false });
  const arrowGeo = new THREE.PlaneGeometry(5.0, 5.0);
  for (const z of [-14, -52, -92, -155, -220, -272, -334, -396, -455, -515, -578]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.1, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS & 28 SPINNING GOLD COINS (Express Lanes Rich With Coins!)
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    { id: 'l6-star-1', position: new THREE.Vector3(0, 1.9, -34) },
    { id: 'l6-star-2', position: new THREE.Vector3(0, 1.9, -66) },
    { id: 'l6-star-3', position: new THREE.Vector3(trackCenterXAtZ(-138) + 10.5, 1.9, -138) },
    { id: 'l6-star-4', position: new THREE.Vector3(trackCenterXAtZ(-168) + 10.5, 1.9, -168) },
    { id: 'l6-star-5', position: new THREE.Vector3(trackCenterXAtZ(-198) + 10.5, 1.9, -198) },
    { id: 'l6-star-6', position: new THREE.Vector3(trackCenterXAtZ(-228) + 10.5, 1.9, -228) },
    { id: 'l6-star-7', position: new THREE.Vector3(trackCenterXAtZ(-250), 1.9, -250) },
    { id: 'l6-star-8', position: new THREE.Vector3(0, 6.8, -304) },
    { id: 'l6-star-9', position: new THREE.Vector3(0, 1.9, -334) },
    { id: 'l6-star-10', position: new THREE.Vector3(0, 7.2, -373) },
    { id: 'l6-star-11', position: new THREE.Vector3(trackCenterXAtZ(-428) + 10, 1.9, -428) },
    { id: 'l6-star-12', position: new THREE.Vector3(trackCenterXAtZ(-452) + 10, 1.9, -452) },
    { id: 'l6-star-13', position: new THREE.Vector3(trackCenterXAtZ(-476) + 10, 1.9, -476) },
    { id: 'l6-star-14', position: new THREE.Vector3(trackCenterXAtZ(-500) - 9, 1.9, -500) },
    { id: 'l6-star-15', position: new THREE.Vector3(trackCenterXAtZ(-528), 1.9, -528) },
    { id: 'l6-star-16', position: new THREE.Vector3(0, getApproxFloorY(-570) + 1.9, -570) },
    { id: 'l6-star-17', position: new THREE.Vector3(0, getApproxFloorY(-590) + 1.9, -590) },
    { id: 'l6-star-18', position: new THREE.Vector3(0, 4.4, -622) },
    { id: 'l6-star-19', position: new THREE.Vector3(0, 5.0, -631) },
    { id: 'l6-star-20', position: new THREE.Vector3(0, 3.6, -640) },
  ];

  const coinSpawns = buildCoinSpawns('l6', [
    [0, 1.6, -18], [0, 1.6, -26], [0, 1.6, -46], [0, 1.6, -84],
    // Express Lane Coin Flood (Zone 2)!
    [trackCenterXAtZ(-126) + 10.5, 1.6, -126], [trackCenterXAtZ(-148) + 10.5, 1.6, -148],
    [trackCenterXAtZ(-158) + 10.5, 1.6, -158], [trackCenterXAtZ(-180) + 10.5, 1.6, -180],
    [trackCenterXAtZ(-210) + 10.5, 1.6, -210], [trackCenterXAtZ(-240) + 10.5, 1.6, -240],
    // Safe Lane Coins (Zone 2)
    [trackCenterXAtZ(-152) - 6, 1.6, -152], [trackCenterXAtZ(-202) - 6, 1.6, -202],
    // Zone 3 Jumps
    [0, 1.6, -270], [0, 1.6, -326], [0, 1.6, -340], [0, 1.6, -395],
    // Zone 4 Split Express Lane & Chicanes
    [trackCenterXAtZ(-420) + 10, 1.6, -420], [trackCenterXAtZ(-444) + 10, 1.6, -444],
    [trackCenterXAtZ(-460) + 10, 1.6, -460], [trackCenterXAtZ(-484) + 10, 1.6, -484],
    [trackCenterXAtZ(-496) - 9, 1.6, -496], [trackCenterXAtZ(-512) - 9, 1.6, -512],
    [trackCenterXAtZ(-542), 1.6, -542],
    // Zone 5 Downhill Sprint
    [0, getApproxFloorY(-564) + 1.6, -564], [0, getApproxFloorY(-578) + 1.6, -578],
    [0, getApproxFloorY(-592) + 1.6, -592], [-4, -3.4, -658], [4, -3.4, -658],
  ]);

  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l6-pu-speed-1', kind: 'speed', position: new THREE.Vector3(0, 1.8, -50) },
    { id: 'l6-pu-magnet-1', kind: 'magnet', position: new THREE.Vector3(trackCenterXAtZ(-122) + 10.5, 1.8, -122) },
    { id: 'l6-pu-timeslow-1', kind: 'timeslow', position: new THREE.Vector3(trackCenterXAtZ(-244), 1.8, -244) },
    { id: 'l6-pu-shield-1', kind: 'shield', position: new THREE.Vector3(0, 1.8, -330) },
    { id: 'l6-pu-timeslow-2', kind: 'timeslow', position: new THREE.Vector3(trackCenterXAtZ(-426) - 5, 1.8, -426) },
    { id: 'l6-pu-triple-1', kind: 'triplefreeze', position: new THREE.Vector3(trackCenterXAtZ(-514), 1.8, -514) },
    { id: 'l6-pu-speed-2', kind: 'speed', position: new THREE.Vector3(0, getApproxFloorY(-566) + 1.8, -566) },
  ];

  // Meteor Drones + Fast Chasing Drones!
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l6-meteor-1',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(0, 8.5, -60),
      activateZ: 10,
      speed: 30,
      color: '#ff9614',
      hoverHeight: 8.5,
      fireInterval: 2.15,
    },
    {
      id: 'l6-drone-1',
      kind: 'drone',
      spawnPos: new THREE.Vector3(-4, 2.2, 20),
      activateZ: 10,
      speed: 27.5,
      color: '#ff38d8',
      hoverHeight: 2.0,
      swoopOffsetX: -3.6,
    },
    {
      id: 'l6-meteor-2',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(5, 9.0, -240),
      activateZ: -210,
      speed: 31,
      color: '#ff425e',
      hoverHeight: 9.0,
      swoopOffsetX: 4.5,
      fireInterval: 2.0,
    },
    {
      id: 'l6-drone-2',
      kind: 'drone',
      spawnPos: new THREE.Vector3(4, 2.2, -370),
      activateZ: -392,
      speed: 28.8,
      color: '#2cf4ff',
      hoverHeight: 2.2,
      swoopOffsetX: 4.0,
    },
    {
      id: 'l6-meteor-3',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(-5, 8.8, -460),
      activateZ: -430,
      speed: 32,
      color: '#ffbe2e',
      hoverHeight: 8.8,
      swoopOffsetX: -4.5,
      fireInterval: 1.85,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'ZONE 1 · STORM LAUNCH STRAIGHT', startZ: 12, endZ: -105 },
    {
      name: 'ZONE 2 · SPLIT-LANE TURBO CANYON',
      startZ: -105,
      endZ: -265,
      bannerTitle: 'SPLIT EXPRESS LANE RIGHT! 🪙⚡',
      bannerSub: 'Boost/Drift through glowing barricades for bonus coins, or take the wide left lane!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 3 · METEOR FISSURE JUMPS',
      startZ: -265,
      endZ: -405,
      bannerTitle: 'METEOR STORM INCOMING! ☄️',
      bannerSub: 'Dodge glowing red target rings · Grab Time-Slow Orb to slow meteors!',
      bannerVariant: 'warn',
    },
    {
      name: 'ZONE 4 · HIGH-SPEED STORM CHICANES',
      startZ: -405,
      endZ: -555,
      bannerTitle: 'STORM CHICANES 🔥',
      bannerSub: 'Power-slide drifts + smash barricades at turbo speed!',
      bannerVariant: 'warn',
    },
    {
      name: 'ZONE 5 · HIGHWAY ESCAPE GATE',
      startZ: -555,
      endZ: -704,
      bannerTitle: 'FINAL HIGHWAY MEGA JUMP! 🏁',
      bannerSub: 'Full throttle into the Highway Escape Gate!',
      bannerVariant: 'good',
    },
  ];

  return {
    levelNumber: 6,
    id: 'level-6',
    title: 'Meteor Storm Highway',
    subtitle: 'Pure high-speed Rover race! Split lanes, smashable barricades & Meteor Drones!',
    mode: 'rover',
    environmentTheme: 'meteor',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 10.5,
    goalLabel: 'HIGHWAY ESCAPE GATE',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates: [],
    breakableBarricades,
    checkpoints,
    checkpointMarkerFractions: [260 / 680, 400 / 680],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -600 ? -14.0 : -8.5),
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.25 : -1.25);
      }
      for (let i = 0; i < animatedGateRings.length; i++) {
        animatedGateRings[i].position.y = 2.8 + i * 3.8 + Math.sin(time * 2.5 + i) * 0.45;
        animatedGateRings[i].rotation.z = time * (1.5 + i * 0.3);
      }
      for (const s of skyStreaks) {
        s.mesh.position.y -= s.speed * dt;
        if (s.mesh.position.y < -8) {
          s.mesh.position.y = 42;
        }
      }
      turboTex.offset.y -= dt * 2.4;
    },
  };
}
