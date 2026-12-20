import * as THREE from 'three';

/**
 * Procedural canvas textures for the glow-in-the-dark neon moon aesthetic.
 * Zero external image dependencies so the game runs reliably offline and fast.
 */

export function createMoonSurfaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich indigo-slate moon base (bright enough to read clearly, dark enough for neon pop)
  ctx.fillStyle = '#141933';
  ctx.fillRect(0, 0, size, size);

  // Subtle hex/grid glow lines for depth & speed perception
  ctx.strokeStyle = 'rgba(44, 244, 255, 0.22)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Painted moon craters with soft glowing cyan/purple rims
  const craters = [
    { x: 96, y: 110, r: 42, c: 'rgba(157, 92, 255, 0.35)' },
    { x: 340, y: 84, r: 30, c: 'rgba(44, 244, 255, 0.32)' },
    { x: 220, y: 270, r: 58, c: 'rgba(44, 244, 255, 0.28)' },
    { x: 420, y: 310, r: 36, c: 'rgba(255, 47, 230, 0.26)' },
    { x: 110, y: 410, r: 46, c: 'rgba(157, 92, 255, 0.32)' },
    { x: 380, y: 450, r: 24, c: 'rgba(44, 244, 255, 0.35)' },
  ];

  for (const cr of craters) {
    const grad = ctx.createRadialGradient(cr.x, cr.y, cr.r * 0.2, cr.x, cr.y, cr.r);
    grad.addColorStop(0, '#0a0e20');
    grad.addColorStop(0.75, '#121833');
    grad.addColorStop(0.92, cr.c);
    grad.addColorStop(1, 'rgba(20, 25, 51, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny luminescent mineral speckles
  for (let i = 0; i < 160; i++) {
    const x = (i * 197) % size;
    const y = (i * 313) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(44, 244, 255, 0.28)' : 'rgba(195, 160, 255, 0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createTurboStripTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1b30';
  ctx.fillRect(0, 0, 256, 512);

  // Bright neon speed chevrons pointing toward -Z (top of texture)
  for (let y = 32; y < 512; y += 96) {
    ctx.strokeStyle = '#66ff44';
    ctx.lineWidth = 16;
    ctx.shadowColor = '#66ff44';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(32, y + 48);
    ctx.lineTo(128, y);
    ctx.lineTo(224, y + 48);
    ctx.stroke();

    ctx.strokeStyle = '#2cf4ff';
    ctx.lineWidth = 6;
    ctx.shadowColor = '#2cf4ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(54, y + 66);
    ctx.lineTo(128, y + 26);
    ctx.lineTo(202, y + 66);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCraterPlasmaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, '#ff2fe6');
  grad.addColorStop(0.45, '#5916b8');
  grad.addColorStop(0.8, '#17236b');
  grad.addColorStop(1, '#09102c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(44, 244, 255, 0.5)';
  ctx.lineWidth = 4;
  for (let r = 28; r <= 120; r += 28) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vibrant ocean base
  const ocean = ctx.createLinearGradient(0, 0, 0, 256);
  ocean.addColorStop(0, '#1aa7ff');
  ocean.addColorStop(0.5, '#0c52c9');
  ocean.addColorStop(1, '#1289e8');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 512, 256);

  // Stylized glowing continents
  ctx.fillStyle = '#3ef28c';
  const blobs = [
    [95, 95, 55, 34],
    [150, 150, 32, 48],
    [285, 85, 68, 38],
    [310, 148, 42, 44],
    [420, 125, 45, 30],
  ];
  for (const [x, y, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft swirling clouds
  ctx.fillStyle = 'rgba(235, 252, 255, 0.45)';
  for (let i = 0; i < 16; i++) {
    const cx = (i * 73 + 25) % 512;
    const cy = (i * 41 + 20) % 220 + 16;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 10, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArrowDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = '#2cf4ff';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#2cf4ff';
  ctx.shadowBlur = 16;

  ctx.beginPath();
  ctx.moveTo(22, 92);
  ctx.lineTo(64, 34);
  ctx.lineTo(106, 92);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
