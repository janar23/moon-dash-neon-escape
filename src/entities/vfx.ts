import * as THREE from 'three';

interface BeamEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface RingWave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

/**
 * Lightweight procedural neon VFX system:
 *  - Freeze Ray cyan laser beam
 *  - Jetpack thruster sparks
 *  - Star/Checkpoint bursts & Shield shatter ring
 *  - Escape Pad victory neon fireworks confetti
 */
export class VfxManager {
  public readonly group = new THREE.Group();

  private readonly beams: BeamEffect[] = [];
  private readonly particles: Particle[] = [];
  private readonly rings: RingWave[] = [];

  private readonly particleGeo = new THREE.OctahedronGeometry(0.16, 0);
  private readonly confettiGeo = new THREE.BoxGeometry(0.22, 0.22, 0.05);
  private jetpackEmitAcc = 0;
  private driftEmitAcc = 0;
  private fireworkAcc = 0;

  public spawnFreezeBeam(start: THREE.Vector3, end: THREE.Vector3): void {
    const dir = end.clone().sub(start);
    const len = Math.max(0.5, dir.length());
    const mid = start.clone().addScaledVector(dir, 0.5);

    const geo = new THREE.CylinderGeometry(0.08, 0.14, len, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: '#5cfaff',
      transparent: true,
      opacity: 0.96,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.group.add(mesh);

    this.beams.push({ mesh, life: 0.22, maxLife: 0.22 });
    this.spawnBurst(end, '#6efcff', 14, 7.5, 4);
  }

  public spawnTripleFreezeWave(
    muzzle: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range = 42,
  ): void {
    const up = new THREE.Vector3(0, 1, 0);
    const angles = [-0.26, 0, 0.26];
    for (const a of angles) {
      const fanDir = forwardDir.clone().applyAxisAngle(up, a).normalize();
      const end = muzzle.clone().addScaledVector(fanDir, range);
      this.spawnFreezeBeam(muzzle, end);
    }
    // Expanding neon frost arc wave ahead of the muzzle!
    const arcOrigin = muzzle.clone().addScaledVector(forwardDir, 3.2);
    this.spawnRingWave(arcOrigin, '#6efcff', 8.5);
    this.spawnBurst(arcOrigin, '#b8ffff', 18, 9.5, 3);
  }

  public spawnBurst(
    origin: THREE.Vector3,
    color: string,
    count = 14,
    speed = 7,
    gravity = 9,
    confetti = false,
  ): void {
    const palette = confetti
      ? ['#2cf4ff', '#ff2fe6', '#66ff44', '#ffbe2e', '#b46bff']
      : [color];

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(confetti ? this.confettiGeo : this.particleGeo, mat);
      mesh.position.copy(origin);
      this.group.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.7;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + (confetti ? 4.5 : 1.5),
        Math.sin(phi) * Math.sin(theta) * spd,
      );

      const life = confetti ? 1.4 + Math.random() * 0.8 : 0.45 + Math.random() * 0.35;
      this.particles.push({ mesh, vel, life, maxLife: life, gravity });
    }
  }

  public spawnRingWave(origin: THREE.Vector3, color: string, maxScale = 5.5): void {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.1, 8, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }),
    );
    mesh.position.copy(origin);
    mesh.rotation.x = Math.PI * 0.5;
    this.group.add(mesh);
    this.rings.push({ mesh, life: 0.45, maxLife: 0.45, maxScale });
  }

  public emitJetpackThruster(dt: number, playerPos: THREE.Vector3): void {
    this.jetpackEmitAcc += dt;
    while (this.jetpackEmitAcc > 0.032) {
      this.jetpackEmitAcc -= 0.032;
      const color = Math.random() > 0.45 ? '#ffae2b' : '#2cf4ff';
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(
        playerPos.x + (Math.random() - 0.5) * 0.55,
        playerPos.y + 0.45,
        playerPos.z + 0.35 + (Math.random() - 0.5) * 0.3,
      );
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, -5.5 - Math.random() * 3, (Math.random() - 0.5) * 2.2),
        life: 0.34,
        maxLife: 0.34,
        gravity: 2,
      });
    }
  }

  public emitDriftSparks(
    dt: number,
    roverPos: THREE.Vector3,
    headingYaw: number,
    charge: number,
  ): void {
    this.driftEmitAcc += dt;
    while (this.driftEmitAcc > 0.025) {
      this.driftEmitAcc -= 0.025;
      const color =
        charge > 0.72 ? '#ff2fe6' : charge > 0.35 ? '#ffcf33' : '#2cf4ff';
      const backX = Math.sin(headingYaw);
      const backZ = Math.cos(headingYaw);
      const rightX = Math.cos(headingYaw);
      const rightZ = -Math.sin(headingYaw);

      for (const side of [-1, 1]) {
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
        const mesh = new THREE.Mesh(this.particleGeo, mat);
        mesh.position.set(
          roverPos.x + backX * 1.45 + rightX * side * 1.05,
          roverPos.y + 0.25,
          roverPos.z + backZ * 1.45 + rightZ * side * 1.05,
        );
        this.group.add(mesh);
        this.particles.push({
          mesh,
          vel: new THREE.Vector3(
            backX * (6 + Math.random() * 4) + (Math.random() - 0.5) * 3.5,
            2.4 + Math.random() * 2.5,
            backZ * (6 + Math.random() * 4) + (Math.random() - 0.5) * 3.5,
          ),
          life: 0.32,
          maxLife: 0.32,
          gravity: 9.5,
        });
      }
    }
  }

  public emitVictoryFireworks(dt: number, goalPos: THREE.Vector3): void {
    this.fireworkAcc += dt;
    if (this.fireworkAcc >= 0.42) {
      this.fireworkAcc = 0;
      const burstPos = new THREE.Vector3(
        goalPos.x + (Math.random() - 0.5) * 14,
        goalPos.y + 6 + Math.random() * 8,
        goalPos.z + (Math.random() - 0.5) * 10,
      );
      this.spawnBurst(burstPos, '#66ff44', 24, 9.5, 5.5, true);
    }
  }

  public update(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.group.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      } else {
        const frac = b.life / b.maxLife;
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = frac;
        b.mesh.scale.set(frac, 1, frac);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      } else {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 5;
        p.mesh.rotation.y += dt * 6;
        const frac = p.life / p.maxLife;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac;
        p.mesh.scale.setScalar(0.5 + frac * 0.7);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      } else {
        const t = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(1 + t * r.maxScale);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      }
    }
  }

  public clear(): void {
    for (const b of this.beams) {
      this.group.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.beams.length = 0;

    for (const p of this.particles) {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles.length = 0;

    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings.length = 0;
  }
}
