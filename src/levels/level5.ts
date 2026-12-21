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
  BouncePadRuntime,
  BuiltLevel,
  CheckpointRuntime,
  LaserGateRuntime,
  PowerUpSpawn,
  StarSpawn,
  ZoneDefinition,
} from './types';

/**
 * Level 5 — Bouncy Bubble Speedway (Hybrid: On-Foot Bounce Pads + Mid-Level Drift Moon Rover!)
 *
 * Giant pastel-neon translucent Bubble Dome atmosphere (~618m):
 *  1. Spring Bounce Plaza      (+10 .. -135) — Giant glowing Spring Bounce Pads + Bouncy Jelly Aliens -> Checkpoint 1 (-135)
 *  2. Bubble Laser Arcade      (-135 .. -265) — Denser moving lasers, Jelly Aliens, Magnet & Triple Freeze -> Rover Hangar Checkpoint 2 (-265)
 *  3. Bubble Drift Canyon      (-265 .. -450) — Wide curved Rover canyon with bouncing Jellies & Turbo Pads
 *  4. Bubble Jump Gauntlet     (-450 .. -634) — Rover jump ramps, Drones, Meteor Drone -> Bubble Finish Bay (-618)
 */
export function buildLevel5(): BuiltLevel {
  const group = new THREE.Group();
  const surfaces: PlatformSurface[] = [];
  const obstacles: RockObstacle[] = [];
  const laserGates: LaserGateRuntime[] = [];
  const bouncePads: BouncePadRuntime[] = [];
  const checkpoints: CheckpointRuntime[] = [];

  const animatedRings: THREE.Mesh[] = [];
  const floatingBubbles: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; speed: number }> = [];
  const animatedBayRings: THREE.Mesh[] = [];

  const moonTex = createMoonSurfaceTexture();
  const turboTex = createTurboStripTexture();
  const plasmaTex = createCraterPlasmaTexture();
  const arrowTex = createArrowDecalTexture();

  const mintGlowMat = new THREE.MeshStandardMaterial({
    color: '#5effd8',
    emissive: '#16e0b4',
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const pinkGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff6ae6',
    emissive: '#e624c8',
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#3cf4ff',
    emissive: '#14c4ec',
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe052',
    emissive: '#ffaa14',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const bubbleMat = new THREE.MeshStandardMaterial({
    color: '#a8f8ff',
    emissive: '#ff6ae6',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.15,
  });
  const baseDarkMat = new THREE.MeshStandardMaterial({
    color: '#201f52',
    emissive: '#2e1d6e',
    emissiveIntensity: 0.55,
    roughness: 0.55,
  });

  function trackCenterXAtZ(z: number): number {
    if (z >= -295) return 0;
    if (z > -465) {
      const t = (-295 - z) / 170;
      return Math.sin(t * Math.PI * 2) * 24;
    }
    return 0;
  }

  function trackHalfWidthAtZ(z: number): number {
    if (z > -135) return 10.5;
    if (z > -265) return 10.5;
    if (z > -465) return 15.0; // Wide Rover Drift Bubble Canyon!
    return 14.0;
  }

  function getApproxFloorY(z: number): number {
    if (z > -505) return 0;
    if (z > -555) {
      const t = (-505 - z) / 50;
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

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: opts?.isTurbo ? '#c4ffe8' : '#e0f0ff',
      emissive: opts?.isTurbo ? '#126654' : '#1b205c',
      emissiveIntensity: opts?.isTurbo ? 0.9 : 0.52,
      roughness: 0.62,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 1.6, slopeLen), mat);
    deck.position.set(cx, (yStart + yEnd) * 0.5 - 0.8, cz);
    deck.rotation.x = angle;
    group.add(deck);

    const trimMat = opts?.trimMat ?? mintGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, slopeLen), trimMat);
      curb.position.set(cx + side * (width * 0.5 - 0.16), (yStart + yEnd) * 0.5 + 0.1, cz);
      curb.rotation.x = angle;
      group.add(curb);
    }
  }

  function addCurvedRoverSlice(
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
        color: opts?.isTurbo ? '#c8ffe8' : '#e2f2ff',
        emissive: opts?.isTurbo ? '#126b54' : '#1b205c',
        emissiveIntensity: opts?.isTurbo ? 0.9 : 0.52,
        roughness: 0.65,
      }),
    );
    deck.position.y = -0.9;
    deck.rotation.x = slopeAngle;
    slice.add(deck);

    const trimMat = opts?.trimMat ?? pinkGlowMat;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, slopeLen), trimMat);
      curb.position.set(side * (hw - 0.1), 0.14, 0);
      curb.rotation.x = slopeAngle;
      slice.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, slopeLen), trimMat);
      rail.position.set(side * (hw + 0.72), 1.35, 0);
      rail.rotation.x = slopeAngle;
      slice.add(rail);
    }
    group.add(slice);
  }

  function addSpringBouncePad(
    id: string,
    x: number,
    y: number,
    z: number,
    bouncePower = 15.2,
    forwardBoost = 15.0,
    radius = 2.6,
  ): void {
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.35, 0.35, 24), baseDarkMat);
    base.position.y = 0.18;
    padGroup.add(base);

    const coil = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.16, 8, 24), pinkGlowMat);
    coil.rotation.x = Math.PI * 0.5;
    coil.position.y = 0.48;
    padGroup.add(coil);

    const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.22, 24), mintGlowMat);
    topDisc.position.y = 0.72;
    padGroup.add(topDisc);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.25, 0.1, 8, 28), cyanGlowMat);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.y = 0.9;
    padGroup.add(halo);
    animatedRings.push(halo);

    group.add(padGroup);
    bouncePads.push({ id, x, y, z, radius: radius + 0.4, bouncePower, forwardBoost, mesh: topDisc });
  }

  function addBubbleDomeArch(z: number, hw: number, yBase: number, mat: THREE.Material): void {
    const cx = trackCenterXAtZ(z);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(hw + 1.4, 0.32, 10, 32, Math.PI), mat);
    arch.position.set(cx, yBase, z);
    group.add(arch);

    // Translucent bubble shell accents hovering around the arch
    for (const side of [-1, 1]) {
      const r = 2.4 + ((Math.abs(z) + (side > 0 ? 3 : 1)) % 3) * 0.9;
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), bubbleMat);
      const baseY = yBase + 6.5 + (Math.abs(z) % 5);
      b.position.set(cx + side * (hw + 4.5), baseY, z);
      group.add(b);
      floatingBubbles.push({ mesh: b, baseY, phase: z * 0.15 + side, speed: 1.2 + (Math.abs(z) % 3) * 0.25 });
    }
  }

  function addBubbleChasm(zMax: number, zMin: number, width: number, pitY: number): void {
    const length = zMax - zMin;
    const cz = (zMax + zMin) * 0.5;
    const pTex = plasmaTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(2.5, Math.max(1, Math.round(length / 12)));

    const pit = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 22, length + 8),
      new THREE.MeshBasicMaterial({ map: pTex, color: '#ff8ef4' }),
    );
    pit.rotation.x = -Math.PI * 0.5;
    pit.position.set(0, pitY, cz);
    group.add(pit);

    for (const zEdge of [zMax, zMin]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(width, 0.35, 0.45), pinkGlowMat);
      rim.position.set(0, pitY + 9.2, zEdge);
      group.add(rim);
    }
  }

  function addLaserGate(
    id: string,
    kind: 'vertical' | 'horizontal' | 'timed',
    z: number,
    halfW: number,
    phase: number,
  ): void {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, z);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.4, 1.1), baseDarkMat);
      pylon.position.set(side * (halfW - 0.35), 2.7, 0);
      gateGroup.add(pylon);
      const em = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.8, 0.42), pinkGlowMat);
      em.position.set(side * (halfW - 0.85), 2.7, 0);
      gateGroup.add(em);
    }
    const span = (halfW - 0.85) * 2;
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#ff2b88',
      emissive: '#ff1268',
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.95,
    });

    if (kind === 'vertical') {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, span, 12), beamMat);
      beam.rotation.z = Math.PI * 0.5;
      gateGroup.add(beam);
      let beamY = 1.6;
      laserGates.push({
        id,
        kind,
        z,
        group: gateGroup,
        update(time: number) {
          beamY = 2.0 + Math.sin(time * 2.55 + phase) * 1.5;
          beam.position.y = beamY;
        },
        checkHit(pos: THREE.Vector3, height: number, radius: number) {
          if (Math.abs(pos.z - z) > radius + 0.3) return false;
          return beamY >= pos.y + 0.18 && beamY <= pos.y + height - 0.05;
        },
      });
    } else if (kind === 'horizontal') {
      const panelW = halfW * 1.05;
      const panel = new THREE.Group();
      for (const y of [0.65, 1.6, 2.55, 3.5]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, panelW, 10), beamMat);
        bar.rotation.z = Math.PI * 0.5;
        bar.position.y = y;
        panel.add(bar);
      }
      gateGroup.add(panel);
      let panelX = 0;
      const travel = halfW - panelW * 0.5 - 0.7;
      laserGates.push({
        id,
        kind,
        z,
        group: gateGroup,
        update(time: number) {
          panelX = Math.sin(time * 2.05 + phase) * travel;
          panel.position.x = panelX;
        },
        checkHit(pos: THREE.Vector3, height: number, radius: number) {
          if (Math.abs(pos.z - z) > radius + 0.3) return false;
          if (pos.y > 3.6 || pos.y + height < 0.35) return false;
          return Math.abs(pos.x - panelX) < panelW * 0.5 + radius * 0.65;
        },
      });
    } else {
      const bars: THREE.Mesh[] = [];
      for (const y of [0.85, 1.9, 2.95]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, span, 12), beamMat);
        b.rotation.z = Math.PI * 0.5;
        b.position.y = y;
        gateGroup.add(b);
        bars.push(b);
      }
      let active = false;
      laserGates.push({
        id,
        kind,
        z,
        group: gateGroup,
        update(time: number) {
          const t = (time + phase) % 3.1;
          if (t < 1.35) {
            active = false;
            beamMat.opacity = 0.08;
            beamMat.color.set('#5effd8');
          } else if (t < 1.85) {
            active = false;
            beamMat.opacity = Math.sin(time * 38) > 0 ? 0.75 : 0.25;
            beamMat.color.set('#ffbe2e');
          } else {
            active = true;
            beamMat.opacity = 0.96;
            beamMat.color.set('#ff2870');
          }
        },
        checkHit(pos: THREE.Vector3, _h: number, radius: number) {
          if (!active) return false;
          if (Math.abs(pos.z - z) > radius + 0.3) return false;
          return pos.y < 3.15;
        },
      });
    }
    group.add(gateGroup);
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
      new THREE.MeshStandardMaterial({
        map: tTex,
        color: '#c8ffdc',
        emissive: '#1ee0a8',
        emissiveIntensity: 1.0,
      }),
    );
    pad.position.set(cx, y + 0.05, zCenter);
    group.add(pad);
  }

  function addJumpRamp(zMax: number, zMin: number, yBase: number, yTop: number, launchPower: number): void {
    const halfW = 10.2;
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
      new THREE.BoxGeometry(halfW * 2, 0.7, slopeLen),
      new THREE.MeshStandardMaterial({
        color: '#ff96f4',
        emissive: '#ff3de8',
        emissiveIntensity: 0.9,
      }),
    );
    ramp.position.set(0, (yBase + yTop) * 0.5 - 0.25, cz);
    ramp.rotation.x = angle;
    group.add(ramp);
  }

  function addCheckpointArch(index: number, label: string, z: number, spawnInRover = false): void {
    const cx = trackCenterXAtZ(z);
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(cx, y, z);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#5effd8',
      emissive: '#14c4a8',
      emissiveIntensity: 1.3,
    });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 7.6, 8), pillarMat);
      p.position.set(side * (hw - 1.2), 3.8, 0);
      beaconGroup.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry((hw - 1.2) * 2, 0.55, 0.7), pillarMat);
    bar.position.set(0, 7.4, 0);
    beaconGroup.add(bar);

    group.add(beaconGroup);
    checkpoints.push({
      index,
      label,
      z,
      spawnPos: new THREE.Vector3(cx, y + 0.1, z - 2.2),
      spawnInRover,
      reached: false,
      beaconGroup,
      setActivated(active: boolean) {
        const col = active ? '#66ff44' : '#5effd8';
        pillarMat.color.set(col);
        pillarMat.emissive.set(active ? '#2ad914' : '#14c4a8');
      },
    });
  }

  // =========================================================================
  // ZONE 1: SPRING BOUNCE PLAZA (+10 .. -135)
  // =========================================================================
  addDeck(-10.5, 10.5, -42, 10, 0, 0, { trimMat: mintGlowMat });
  addSpringBouncePad('l5-bp-1', 0, 0, -35, 14.8, 16.5);
  addBubbleChasm(-42, -64, 21, -9.2);
  addDeck(-10.5, 10.5, -94, -64, 0, 0, { trimMat: pinkGlowMat });
  addSpringBouncePad('l5-bp-2', -3.2, 0, -86, 15.4, 17.0);
  addSpringBouncePad('l5-bp-3', 3.2, 0, -86, 15.4, 17.0);
  addBubbleChasm(-94, -118, 21, -9.2);
  addDeck(-10.5, 10.5, -142, -118, 0, 0, { trimMat: cyanGlowMat });

  // Floating bubble rings over chasms!
  for (const [x, y, z] of [
    [0, 5.2, -53],
    [0, 5.8, -106],
  ]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.2, 12, 32), pinkGlowMat);
    r.position.set(x, y, z);
    group.add(r);
    animatedRings.push(r);
  }
  addCheckpointArch(1, 'CHECKPOINT 1', -135, false);

  // =========================================================================
  // ZONE 2: BUBBLE LASER ARCADE (-142 .. -265) -> BUBBLE ROVER HANGAR
  // =========================================================================
  addDeck(-10.5, 10.5, -278, -142, 0, 0, { trimMat: pinkGlowMat });
  addSpringBouncePad('l5-bp-4', 0, 0, -162, 13.8, 14.0);
  addLaserGate('l5-laser-1', 'vertical', -176, 10.5, 0);
  addLaserGate('l5-laser-2', 'horizontal', -194, 10.5, 0.8);
  addLaserGate('l5-laser-3', 'timed', -212, 10.5, 0.2);
  addLaserGate('l5-laser-4', 'horizontal', -230, 10.5, 2.4);
  addLaserGate('l5-laser-5', 'vertical', -246, 10.5, 1.3);

  // Parked glowing Moon Rover at Hangar Checkpoint 2 (-265)
  const parkedRover = new THREE.Group();
  parkedRover.position.set(0, 0.4, -265);
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 5.0), cyanGlowMat);
  rBody.position.y = 1.05;
  parkedRover.add(rBody);
  const rCab = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), bubbleMat);
  rCab.scale.set(1.1, 0.72, 1.3);
  rCab.position.set(0, 1.9, 0.2);
  parkedRover.add(rCab);
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-1.65, 1.65]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.52, 14), pinkGlowMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(sx, 0.68, sz);
      parkedRover.add(wheel);
    }
  }
  group.add(parkedRover);
  addCheckpointArch(2, 'BUBBLE ROVER HANGAR', -265, true);

  // =========================================================================
  // ZONE 3: BUBBLE DRIFT CANYON (ROVER PHASE 2: -278 .. -470)
  // =========================================================================
  for (let z = -278; z > -470; z -= 8) {
    const trim = Math.abs(z) % 16 === 0 ? mintGlowMat : pinkGlowMat;
    addCurvedRoverSlice(z, z - 8, 0, 0, { trimMat: trim });
  }
  addTurboPad(-322, 12, 9.0, 14);
  addTurboPad(-398, -12, 9.0, 14);

  // =========================================================================
  // ZONE 4: BUBBLE JUMP GAUNTLET & FINISH BAY (-470 .. -638)
  // =========================================================================
  addCurvedRoverSlice(-470, -505, 0, 0, { trimMat: cyanGlowMat });
  for (let z = -505; z > -555; z -= 10) {
    addCurvedRoverSlice(z, z - 10, getApproxFloorY(z), getApproxFloorY(z - 10), {
      trimMat: mintGlowMat,
      isTurbo: true,
    });
  }
  addJumpRamp(-544, -555, -3.5, -0.4, 18.4);
  addBubbleChasm(-555, -588, 28, -14.2);

  for (const [y, z, mat] of [
    [4.6, -565, mintGlowMat],
    [5.2, -574, pinkGlowMat],
    [3.8, -583, cyanGlowMat],
  ] as const) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.24, 12, 32), mat);
    r.position.set(0, y, z);
    group.add(r);
    animatedRings.push(r);
  }

  // Bubble Finish Bay (-588 .. -640, y = -4.5)
  addCurvedRoverSlice(-588, -640, -4.5, -4.5, { trimMat: mintGlowMat });
  const goalPosition = new THREE.Vector3(0, -4.5, -618);

  const finishBay = new THREE.Group();
  finishBay.position.copy(goalPosition);
  const bayBase = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.5, 0.55, 36), mintGlowMat);
  bayBase.position.y = 0.25;
  finishBay.add(bayBase);
  const bayDome = new THREE.Mesh(
    new THREE.SphereGeometry(11.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    bubbleMat,
  );
  bayDome.position.y = 0.3;
  finishBay.add(bayDome);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(7.2 - i * 0.9, 0.22, 10, 32), pinkGlowMat);
    r.rotation.x = Math.PI * 0.5;
    r.position.y = 2.6 + i * 3.4;
    finishBay.add(r);
    animatedBayRings.push(r);
  }
  const goalLight = new THREE.PointLight('#5effd8', 6.5, 55);
  goalLight.position.set(0, 10, 0);
  finishBay.add(goalLight);
  group.add(finishBay);

  // Solid End-of-Level Barrier right behind Bubble Finish Bay!
  const finishBarrier = addEndOfLevelBarrier(group, goalPosition, 14.0, {
    primaryColor: '#ff6ae6',
    accentColor: '#5effd8',
    backOffset: 12.0,
    height: 12.5,
  });

  // Giant translucent pastel bubble dome arches along the whole course!
  for (let z = -10; z >= -600; z -= 26) {
    const hw = trackHalfWidthAtZ(z);
    const y = getApproxFloorY(z);
    addBubbleDomeArch(z, hw, y, Math.abs(z) % 52 === 0 ? mintGlowMat : pinkGlowMat);
  }

  // Floor guide arrows
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0.9, depthWrite: false });
  const arrowGeo = new THREE.PlaneGeometry(4.2, 4.2);
  for (const z of [-14, -74, -126, -152, -204, -254, -298, -356, -424, -488, -525]) {
    const arr = new THREE.Mesh(arrowGeo, arrowMat);
    arr.rotation.x = -Math.PI * 0.5;
    arr.position.set(trackCenterXAtZ(z), getApproxFloorY(z) + 0.1, z);
    group.add(arr);
  }

  // =========================================================================
  // 20 MOON STARS & 24 SPINNING GOLD COINS
  // =========================================================================
  const starSpawns: StarSpawn[] = [
    { id: 'l5-star-1', position: new THREE.Vector3(0, 5.2, -53) },
    { id: 'l5-star-2', position: new THREE.Vector3(-4, 1.8, -76) },
    { id: 'l5-star-3', position: new THREE.Vector3(0, 5.8, -106) },
    { id: 'l5-star-4', position: new THREE.Vector3(0, 1.8, -128) },
    { id: 'l5-star-5', position: new THREE.Vector3(0, 4.2, -170) },
    { id: 'l5-star-6', position: new THREE.Vector3(-4.5, 1.8, -186) },
    { id: 'l5-star-7', position: new THREE.Vector3(4.5, 1.8, -204) },
    { id: 'l5-star-8', position: new THREE.Vector3(0, 2.2, -222) },
    { id: 'l5-star-9', position: new THREE.Vector3(-4.2, 1.8, -238) },
    { id: 'l5-star-10', position: new THREE.Vector3(0, 1.8, -256) },
    { id: 'l5-star-11', position: new THREE.Vector3(trackCenterXAtZ(-312), 1.9, -312) },
    { id: 'l5-star-12', position: new THREE.Vector3(trackCenterXAtZ(-340), 1.9, -340) },
    { id: 'l5-star-13', position: new THREE.Vector3(trackCenterXAtZ(-370), 1.9, -370) },
    { id: 'l5-star-14', position: new THREE.Vector3(trackCenterXAtZ(-402), 1.9, -402) },
    { id: 'l5-star-15', position: new THREE.Vector3(trackCenterXAtZ(-434), 1.9, -434) },
    { id: 'l5-star-16', position: new THREE.Vector3(0, 1.9, -482) },
    { id: 'l5-star-17', position: new THREE.Vector3(0, getApproxFloorY(-522) + 1.9, -522) },
    { id: 'l5-star-18', position: new THREE.Vector3(0, 4.6, -565) },
    { id: 'l5-star-19', position: new THREE.Vector3(0, 5.2, -574) },
    { id: 'l5-star-20', position: new THREE.Vector3(0, 3.8, -583) },
  ];

  const coinSpawns = buildCoinSpawns('l5', [
    [0, 1.4, -14], [0, 1.4, -22], [0, 3.8, -48], [0, 3.8, -58],
    [3.5, 1.4, -74], [-3.5, 1.4, -74], [0, 4.4, -101], [0, 4.4, -111],
    [-4, 1.4, -152], [4, 1.4, -152], [0, 1.4, -184], [0, 1.4, -204],
    [0, 1.4, -240], [trackCenterXAtZ(-296), 1.6, -296],
    [trackCenterXAtZ(-328) + 4, 1.6, -328], [trackCenterXAtZ(-355) - 4, 1.6, -355],
    [trackCenterXAtZ(-385), 1.6, -385], [trackCenterXAtZ(-418) + 4, 1.6, -418],
    [trackCenterXAtZ(-448) - 4, 1.6, -448], [0, 1.6, -475],
    [0, 1.6, -496], [0, getApproxFloorY(-515) + 1.6, -515],
    [0, getApproxFloorY(-535) + 1.6, -535], [0, -3.0, -598],
  ]);

  // Showcase NEW Star Magnet & Triple Freeze Wave + Shield & Speed!
  const powerUpSpawns: PowerUpSpawn[] = [
    { id: 'l5-pu-magnet-1', kind: 'magnet', position: new THREE.Vector3(0, 1.6, -24) },
    { id: 'l5-pu-triple-1', kind: 'triplefreeze', position: new THREE.Vector3(0, 1.6, -148) },
    { id: 'l5-pu-shield-1', kind: 'shield', position: new THREE.Vector3(4.5, 1.5, -218) },
    { id: 'l5-pu-magnet-2', kind: 'magnet', position: new THREE.Vector3(trackCenterXAtZ(-304), 1.8, -304) },
    { id: 'l5-pu-triple-2', kind: 'triplefreeze', position: new THREE.Vector3(trackCenterXAtZ(-380), 1.8, -380) },
    { id: 'l5-pu-speed-1', kind: 'speed', position: new THREE.Vector3(0, 1.8, -486) },
  ];

  // Bouncy Jelly Aliens + Chasers + Rover Drones + Meteor Drone!
  const alienSpawns: AlienSpawnSpec[] = [
    {
      id: 'l5-jelly-1',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(-4, 0, -76),
      patrolMinX: -7.5,
      patrolMaxX: 7.5,
      speed: 5.2,
      color: '#ff6ae6',
      bounceHeight: 4.4,
    },
    {
      id: 'l5-jelly-2',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(4, 0, -184),
      patrolMinX: -8.0,
      patrolMaxX: 8.0,
      speed: 5.8,
      color: '#5effd8',
      bounceHeight: 4.8,
    },
    {
      id: 'l5-jelly-3',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(-4, 0, -220),
      patrolMinX: -8.0,
      patrolMaxX: 8.0,
      speed: 6.2,
      color: '#3cf4ff',
      bounceHeight: 4.6,
    },
    {
      id: 'l5-chaser-1',
      kind: 'chaser',
      spawnPos: new THREE.Vector3(0, 0, 14),
      activateZ: 10,
      speed: 9.8,
      color: '#ff3de8',
    },
    // Phase 2 Rover Canyon: Bouncing Jellies + Chasing Drones + Meteor Drone!
    {
      id: 'l5-jelly-4',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(trackCenterXAtZ(-348), 0, -348),
      patrolMinX: trackCenterXAtZ(-348) - 10,
      patrolMaxX: trackCenterXAtZ(-348) + 10,
      speed: 6.8,
      color: '#ff6ae6',
      bounceHeight: 5.2,
    },
    {
      id: 'l5-jelly-5',
      kind: 'jelly',
      spawnPos: new THREE.Vector3(trackCenterXAtZ(-428), 0, -428),
      patrolMinX: trackCenterXAtZ(-428) - 10,
      patrolMaxX: trackCenterXAtZ(-428) + 10,
      speed: 7.2,
      color: '#5effd8',
      bounceHeight: 5.2,
    },
    {
      id: 'l5-drone-1',
      kind: 'drone',
      spawnPos: new THREE.Vector3(-4, 2.2, -250),
      activateZ: -272,
      speed: 26.5,
      color: '#ff3de8',
      hoverHeight: 2.0,
      swoopOffsetX: -3.8,
    },
    {
      id: 'l5-drone-2',
      kind: 'drone',
      spawnPos: new THREE.Vector3(4, 2.4, -365),
      activateZ: -390,
      speed: 27.6,
      color: '#3cf4ff',
      hoverHeight: 2.3,
      swoopOffsetX: 3.8,
    },
    {
      id: 'l5-meteor-1',
      kind: 'meteor-drone',
      spawnPos: new THREE.Vector3(0, 8.5, -460),
      activateZ: -445,
      speed: 28,
      color: '#ffae2b',
      hoverHeight: 8.5,
      fireInterval: 2.5,
    },
  ];

  const zones: ZoneDefinition[] = [
    { name: 'ZONE 1 · SPRING BOUNCE PLAZA', startZ: 12, endZ: -135 },
    {
      name: 'ZONE 2 · BUBBLE LASER ARCADE',
      startZ: -135,
      endZ: -265,
      bannerTitle: 'BUBBLE LASER ARCADE 🫧',
      bannerSub: 'Grab Triple Freeze Wave to ice whole packs of Bouncy Jellies!',
      bannerVariant: 'info',
    },
    {
      name: 'ZONE 3 · BUBBLE DRIFT CANYON',
      startZ: -265,
      endZ: -470,
      bannerTitle: 'PHASE 2: BUBBLE ROVER CANYON! 🚙',
      bannerSub: 'Drift the curves, dodge Bouncy Jellies & zap drones!',
      bannerVariant: 'good',
    },
    {
      name: 'ZONE 4 · BUBBLE FINISH BAY',
      startZ: -470,
      endZ: -640,
      bannerTitle: 'FINAL BUBBLE JUMP! 🏁',
      bannerSub: 'Watch for falling meteors & hit the mega ramp!',
      bannerVariant: 'warn',
    },
  ];

  // Keep reference to goldGlowMat for visual highlight
  void goldGlowMat;

  return {
    levelNumber: 5,
    id: 'level-5',
    title: 'Bouncy Bubble Speedway',
    subtitle: 'Spring bounce pads, Bouncy Jelly Aliens & mid-level Drift Moon Rover bubble canyon!',
    mode: 'hybrid',
    environmentTheme: 'bubbles',
    group,
    startSpawn: new THREE.Vector3(0, 0.1, 0),
    goalPosition,
    goalRadius: 10.2,
    goalLabel: 'BUBBLE FINISH BAY',
    finishBarrierZ: finishBarrier.barrierZ,
    totalLength: Math.abs(goalPosition.z),
    zones,
    surfaces,
    obstacles,
    laserGates,
    bouncePads,
    checkpoints,
    checkpointMarkerFractions: [135 / 618, 265 / 618],
    starSpawns,
    coinSpawns,
    powerUpSpawns,
    alienSpawns,
    trackCenterXAtZ,
    trackHalfWidthAtZ,
    getApproxFloorY,
    getCraterKillY: (z: number) => (z < -540 ? -13.5 : -8.5),
    roverHangarZ: -265,
    roverHangarSpawn: new THREE.Vector3(0, 0.1, -269),
    parkedRoverMesh: parkedRover,
    update(time: number, dt: number) {
      finishBarrier.update(time);
      for (const gate of laserGates) gate.update(time);
      for (let i = 0; i < animatedRings.length; i++) {
        animatedRings[i].rotation.z = time * (i % 2 === 0 ? 1.15 : -1.15);
      }
      for (const b of floatingBubbles) {
        b.mesh.position.y = b.baseY + Math.sin(time * b.speed + b.phase) * 1.4;
      }
      for (let i = 0; i < animatedBayRings.length; i++) {
        animatedBayRings[i].position.y = 2.6 + i * 3.4 + Math.sin(time * 2.5 + i) * 0.4;
        animatedBayRings[i].rotation.z = time * (1.3 + i * 0.25);
      }
      if (parkedRover.visible) {
        parkedRover.rotation.y = time * 0.75;
      }
      turboTex.offset.y -= dt * 2.1;
    },
  };
}
