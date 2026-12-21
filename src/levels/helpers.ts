import * as THREE from 'three';
import type { PlatformSurface } from '../game/player';
import { createConveyorTexture } from '../game/textures';
import type {
  CoinSpawn,
  ConveyorBeltRuntime,
  FlickerPlatformRuntime,
  PlasmaPoolRuntime,
} from './types';

/**
 * Generates a glowing translucent hexagonal force-field canvas texture
 * for solid End-of-Level barriers across all levels (1–7).
 */
export function createForceFieldTexture(primaryHex = '#2cf4ff', accentHex = '#66ff44'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Translucent neon energy wash
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `${primaryHex}22`);
  grad.addColorStop(0.5, `${accentHex}44`);
  grad.addColorStop(1, `${primaryHex}66`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Hexagonal force-field grid
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 2.5;
  const r = 20;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 12; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Bright horizontal energy scanlines
  ctx.fillStyle = `${accentHex}55`;
  for (let y = 16; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  return tex;
}

export interface FinishBarrierHandle {
  barrierZ: number;
  group: THREE.Group;
  update: (time: number) => void;
}

/**
 * Adds a solid, unmistakable glowing neon backstop + side-wing force-field barrier
 * right behind any level's finish zone so players/rovers can NEVER zoom off the end!
 */
export function addEndOfLevelBarrier(
  parentGroup: THREE.Group,
  goalPosition: THREE.Vector3,
  halfWidth: number,
  opts?: {
    primaryColor?: string;
    accentColor?: string;
    backOffset?: number;
    height?: number;
  },
): FinishBarrierHandle {
  const primaryColor = opts?.primaryColor ?? '#2cf4ff';
  const accentColor = opts?.accentColor ?? '#66ff44';
  const backOffset = opts?.backOffset ?? 7.5;
  const height = opts?.height ?? 11.5;
  const barrierZ = goalPosition.z - backOffset;
  const wallWidth = halfWidth * 2 + 2.4;

  const barrierGroup = new THREE.Group();
  barrierGroup.position.set(goalPosition.x, goalPosition.y, barrierZ);

  const ffTex = createForceFieldTexture(primaryColor, accentColor);
  const shieldMat = new THREE.MeshBasicMaterial({
    map: ffTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.55,
    roughness: 0.18,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#1b244c',
    emissive: primaryColor,
    emissiveIntensity: 0.7,
    roughness: 0.35,
  });

  // Main rear force-field wall
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(wallWidth, height), shieldMat);
  backWall.position.set(0, height * 0.5, 0);
  barrierGroup.add(backWall);

  // Glowing solid bumper rail & upper emitter bar
  const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(wallWidth + 0.6, 0.75, 0.75), frameMat);
  lowerBar.position.set(0, 0.45, 0);
  barrierGroup.add(lowerBar);

  const midBar = new THREE.Mesh(new THREE.BoxGeometry(wallWidth + 0.4, 0.32, 0.4), frameMat);
  midBar.position.set(0, 3.2, 0);
  barrierGroup.add(midBar);

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(wallWidth + 0.6, 0.55, 0.65), frameMat);
  topBar.position.set(0, height, 0);
  barrierGroup.add(topBar);

  // Heavy neon corner emitter pylons + angled side wing force-field walls
  const wingLen = backOffset + 9.5;
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, height + 1.2, 10), pillarMat);
    pylon.position.set(side * (wallWidth * 0.5), (height + 1.2) * 0.5, 0);
    barrierGroup.add(pylon);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), frameMat);
    orb.position.set(side * (wallWidth * 0.5), height + 1.5, 0);
    barrierGroup.add(orb);

    // Side wing translucent force-field enclosing the finish pad left & right
    const wingWall = new THREE.Mesh(new THREE.PlaneGeometry(wingLen, height * 0.72), shieldMat);
    wingWall.rotation.y = side * Math.PI * 0.5;
    wingWall.position.set(side * (wallWidth * 0.5), height * 0.36, wingLen * 0.5);
    barrierGroup.add(wingWall);

    const wingRail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, wingLen), frameMat);
    wingRail.position.set(side * (wallWidth * 0.5), height * 0.72, wingLen * 0.5);
    barrierGroup.add(wingRail);
  }

  parentGroup.add(barrierGroup);

  return {
    barrierZ: barrierZ + 1.15, // Clamp player/rover cleanly right in front of the glowing wall!
    group: barrierGroup,
    update(time: number) {
      ffTex.offset.y = time * 0.25;
      ffTex.offset.x = Math.sin(time * 0.6) * 0.12;
      shieldMat.opacity = 0.48 + Math.sin(time * 4.2) * 0.1;
    },
  };
}

/**
 * Helper to lay out a neat line/arc of spinning Gold Coins along a level.
 */
export function buildCoinSpawns(
  prefix: string,
  specs: Array<[number, number, number, number?]>,
): CoinSpawn[] {
  return specs.map(([x, y, z, value], idx) => ({
    id: `${prefix}-coin-${idx + 1}`,
    position: new THREE.Vector3(x, y, z),
    value: value ?? 2,
  }));
}

/**
 * Adds a glowing animated Conveyor Belt strip on the floor that pushes players
 * forward (turbo cyan/green) or reverse/sideways (amber/orange hazard belt).
 */
export function addConveyorBelt(
  parentGroup: THREE.Group,
  conveyorBelts: ConveyorBeltRuntime[],
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  y: number,
  direction: 'forward' | 'reverse' | 'left' | 'right',
  speed = 8.5,
): ConveyorBeltRuntime {
  const width = maxX - minX;
  const length = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const isTurboForward = direction === 'forward';

  const tex = createConveyorTexture(direction);
  tex.repeat.set(Math.max(1, Math.round(width / 4.5)), Math.max(1, Math.round(length / 4.5)));

  const beltMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.18, length),
    new THREE.MeshStandardMaterial({
      map: tex,
      color: isTurboForward ? '#c4ffea' : '#ffd8b0',
      emissive: isTurboForward ? '#16967a' : '#b83c10',
      emissiveIntensity: 0.95,
      roughness: 0.25,
    }),
  );
  beltMesh.position.set(cx, y + 0.06, cz);
  parentGroup.add(beltMesh);

  const railMat = new THREE.MeshStandardMaterial({
    color: isTurboForward ? '#5eff9c' : '#ff8c24',
    emissive: isTurboForward ? '#22d97e' : '#ff4d14',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, length), railMat);
    rail.position.set(cx + side * (width * 0.5), y + 0.14, cz);
    parentGroup.add(rail);
  }

  let pushX = 0;
  let pushZ = 0;
  if (direction === 'forward') pushZ = -speed;
  else if (direction === 'reverse') pushZ = speed;
  else if (direction === 'left') pushX = -speed;
  else if (direction === 'right') pushX = speed;

  const runtime: ConveyorBeltRuntime = {
    id,
    minX,
    maxX,
    minZ,
    maxZ,
    y,
    pushX,
    pushZ,
    isTurboForward,
    texture: tex,
  };
  conveyorBelts.push(runtime);
  return runtime;
}

/**
 * Animates Conveyor Belt chevron texture scrolling in the direction of travel.
 */
export function updateConveyorBeltsVisuals(conveyorBelts: ConveyorBeltRuntime[], dt: number): void {
  for (const belt of conveyorBelts) {
    if (belt.pushZ !== 0) {
      // Negative pushZ means moving toward -Z (scroll texture forward!)
      belt.texture.offset.y += (belt.pushZ > 0 ? 1 : -1) * Math.abs(belt.pushZ) * dt * 0.28;
    } else if (belt.pushX !== 0) {
      belt.texture.offset.x += (belt.pushX > 0 ? -1 : 1) * Math.abs(belt.pushX) * dt * 0.28;
    }
  }
}

/**
 * Adds a Disappearing / Flickering Stepping Platform with clear telegraph pulse/blink
 * before fading out for ~1.5s and popping right back in (fair timing, slowed by Time-Slow!).
 */
export function addFlickerPlatform(
  parentGroup: THREE.Group,
  surfaces: PlatformSurface[],
  flickerPlatforms: FlickerPlatformRuntime[],
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  y: number,
  phase = 0,
  cycleDuration = 4.9,
): FlickerPlatformRuntime {
  const surfaceIndex = surfaces.length;
  surfaces.push({
    minX,
    maxX,
    minZ,
    maxZ,
    yStart: y,
    yEnd: y,
  });

  const width = maxX - minX;
  const length = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  const mat = new THREE.MeshStandardMaterial({
    color: '#4cf4ff',
    emissive: '#14b4f0',
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.94,
    roughness: 0.18,
  });

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.95, length), mat);
  mesh.position.set(cx, y - 0.48, cz);

  const wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(width + 0.08, 1.02, length + 0.08)),
    new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }),
  );
  mesh.add(wire);
  parentGroup.add(mesh);

  const runtime: FlickerPlatformRuntime = {
    id,
    surfaceIndex,
    mesh,
    mat,
    baseY: y,
    cycleDuration,
    phase,
    isSolid: true,
    isTelegraphing: false,
  };
  flickerPlatforms.push(runtime);
  return runtime;
}

/**
 * Updates Flickering Platforms using hazardTime (so Time-Slow Orb slows fadeout!).
 * Cycle: 2.5s Solid Cyan -> 0.9s Rapid Amber Blink Telegraph -> 1.5s Ghosted/Vanished -> Pop Back!
 */
export function updateFlickerPlatforms(
  surfaces: PlatformSurface[],
  flickerPlatforms: FlickerPlatformRuntime[],
  hazardTime: number,
): boolean {
  let anyJustStartedTelegraph = false;
  for (const fp of flickerPlatforms) {
    const cycle = fp.cycleDuration;
    const t = ((hazardTime + fp.phase) % cycle + cycle) % cycle;
    const vanishDur = 1.5;
    const telegraphDur = 0.9;
    const solidEnd = Math.max(1.2, cycle - vanishDur - telegraphDur);
    const telegraphEnd = solidEnd + telegraphDur;

    const surf = surfaces[fp.surfaceIndex];
    const wasTelegraphing = fp.isTelegraphing;

    if (t < solidEnd) {
      fp.isSolid = true;
      fp.isTelegraphing = false;
      surf.yStart = fp.baseY;
      surf.yEnd = fp.baseY;
      fp.mesh.visible = true;
      fp.mat.color.set('#58f4ff');
      fp.mat.emissive.set('#14b4f0');
      fp.mat.emissiveIntensity = 1.05;
      fp.mat.opacity = 0.94;
      fp.mesh.scale.set(1, 1, 1);
    } else if (t < telegraphEnd) {
      fp.isSolid = true;
      fp.isTelegraphing = true;
      if (!wasTelegraphing) anyJustStartedTelegraph = true;
      surf.yStart = fp.baseY;
      surf.yEnd = fp.baseY;
      fp.mesh.visible = true;
      const blink = Math.sin(hazardTime * 36) > 0;
      fp.mat.color.set(blink ? '#ffe052' : '#ff5a9c');
      fp.mat.emissive.set(blink ? '#ff9e14' : '#ff2478');
      fp.mat.emissiveIntensity = blink ? 1.85 : 0.7;
      fp.mat.opacity = blink ? 0.92 : 0.42;
      fp.mesh.scale.set(1, 1, 1);
    } else {
      // Vanished for 1.5s — show a faint ghost wireframe outline so kids know where it returns!
      fp.isSolid = false;
      fp.isTelegraphing = false;
      surf.yStart = -80;
      surf.yEnd = -80;
      fp.mesh.visible = true;
      fp.mat.color.set('#8066ff');
      fp.mat.emissive.set('#4422a8');
      fp.mat.emissiveIntensity = 0.4;
      fp.mat.opacity = 0.14;
      fp.mesh.scale.set(0.94, 0.55, 0.94);
    }
  }
  return anyJustStartedTelegraph;
}

/**
 * Adds a bright Pulsing Plasma Pool hazard ring on the floor.
 * Players jump or jetpack cleanly over it; touching triggers instant friendly respawn!
 */
export function addPlasmaPool(
  parentGroup: THREE.Group,
  plasmaPools: PlasmaPoolRuntime[],
  id: string,
  x: number,
  y: number,
  z: number,
  baseRadius = 3.2,
  pulseAmp = 0.55,
  phase = 0,
): PlasmaPoolRuntime {
  const poolGroup = new THREE.Group();
  poolGroup.position.set(x, y + 0.08, z);

  const coreMesh = new THREE.Mesh(
    new THREE.CircleGeometry(baseRadius * 0.92, 28),
    new THREE.MeshBasicMaterial({
      color: '#ff521a',
      transparent: true,
      opacity: 0.85,
    }),
  );
  coreMesh.rotation.x = -Math.PI * 0.5;
  poolGroup.add(coreMesh);

  const innerHot = new THREE.Mesh(
    new THREE.CircleGeometry(baseRadius * 0.52, 24),
    new THREE.MeshBasicMaterial({
      color: '#ffe047',
      transparent: true,
      opacity: 0.92,
    }),
  );
  innerHot.rotation.x = -Math.PI * 0.5;
  innerHot.position.y = 0.03;
  poolGroup.add(innerHot);

  const ringMesh = new THREE.Mesh(
    new THREE.TorusGeometry(baseRadius, 0.24, 10, 32),
    new THREE.MeshBasicMaterial({
      color: '#ff2f92',
      transparent: true,
      opacity: 0.95,
    }),
  );
  ringMesh.rotation.x = Math.PI * 0.5;
  ringMesh.position.y = 0.16;
  poolGroup.add(ringMesh);

  parentGroup.add(poolGroup);

  const runtime: PlasmaPoolRuntime = {
    id,
    x,
    y,
    z,
    baseRadius,
    pulseAmp,
    phase,
    currentRadius: baseRadius,
    group: poolGroup,
    ringMesh,
    coreMesh,
  };
  plasmaPools.push(runtime);
  return runtime;
}

/**
 * Animates pulsing Plasma Pools and updates their active hazard radius.
 */
export function updatePlasmaPools(plasmaPools: PlasmaPoolRuntime[], hazardTime: number): void {
  for (const pool of plasmaPools) {
    const pulse = Math.sin(hazardTime * 3.1 + pool.phase);
    pool.currentRadius = pool.baseRadius + pulse * pool.pulseAmp;
    const scale = pool.currentRadius / pool.baseRadius;
    pool.ringMesh.scale.set(scale, scale, 1);
    pool.coreMesh.scale.set(scale * 0.98, scale * 0.98, 1);
    pool.ringMesh.position.y = 0.18 + Math.max(0, pulse) * 0.24;
  }
}
