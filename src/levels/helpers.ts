import * as THREE from 'three';
import type { CoinSpawn } from './types';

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
