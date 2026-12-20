import * as THREE from 'three';
import type { PowerUpKind, PowerUpSpawn, StarSpawn } from '../levels/types';

interface StarRuntime {
  spec: StarSpawn;
  mesh: THREE.Group;
  collected: boolean;
}

interface PowerUpRuntime {
  spec: PowerUpSpawn;
  mesh: THREE.Group;
  collected: boolean;
}

export interface PickupEvents {
  starsCollectedNow: THREE.Vector3[];
  powerUpsCollectedNow: { kind: PowerUpKind; position: THREE.Vector3 }[];
}

/**
 * Collectible glowing Moon Stars, Speed Boots, and Shield power-up orbs.
 */
export class PickupManager {
  public readonly group = new THREE.Group();
  public readonly totalStars: number;
  public collectedStarsCount = 0;

  private readonly stars: StarRuntime[] = [];
  private readonly powerUps: PowerUpRuntime[] = [];

  constructor(starSpawns: StarSpawn[], powerUpSpawns: PowerUpSpawn[]) {
    this.totalStars = starSpawns.length;

    const starMat = new THREE.MeshStandardMaterial({
      color: '#ffe047',
      emissive: '#ffaa14',
      emissiveIntensity: 1.6,
      roughness: 0.15,
      metalness: 0.2,
    });
    const starHaloMat = new THREE.MeshBasicMaterial({
      color: '#fff199',
      transparent: true,
      opacity: 0.5,
    });

    for (const s of starSpawns) {
      const holder = new THREE.Group();
      holder.position.copy(s.position);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), starMat);
      core.scale.set(1, 1.25, 0.5);
      holder.add(core);

      const cross = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), starMat);
      cross.rotation.z = Math.PI * 0.25;
      cross.scale.set(1.15, 0.55, 0.5);
      holder.add(cross);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 8, 20), starHaloMat);
      holder.add(halo);

      this.group.add(holder);
      this.stars.push({ spec: s, mesh: holder, collected: false });
    }

    const shieldMat = new THREE.MeshStandardMaterial({
      color: '#34f5ff',
      emissive: '#14c8ff',
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.85,
      roughness: 0.1,
    });
    const speedMat = new THREE.MeshStandardMaterial({
      color: '#72ff4d',
      emissive: '#38e61c',
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });

    for (const p of powerUpSpawns) {
      const holder = new THREE.Group();
      holder.position.copy(p.position);

      if (p.kind === 'shield') {
        const bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 1), shieldMat);
        holder.add(bubble);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.08, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#99ffff' }),
        );
        ring.rotation.x = Math.PI * 0.35;
        holder.add(ring);
      } else {
        // Stylized Speed Boots / Lightning Orb
        const boltTop = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 4), speedMat);
        boltTop.position.set(0.12, 0.32, 0);
        boltTop.rotation.z = -0.35;
        holder.add(boltTop);

        const boltBot = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 4), speedMat);
        boltBot.position.set(-0.12, -0.28, 0);
        boltBot.rotation.z = Math.PI - 0.35;
        holder.add(boltBot);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.1, 0.08, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#b4ff99' }),
        );
        holder.add(ring);
      }

      this.group.add(holder);
      this.powerUps.push({ spec: p, mesh: holder, collected: false });
    }
  }

  public resetAll(): void {
    this.collectedStarsCount = 0;
    for (const s of this.stars) {
      s.collected = false;
      s.mesh.visible = true;
    }
    for (const p of this.powerUps) {
      p.collected = false;
      p.mesh.visible = true;
    }
  }

  public update(time: number, playerPos: THREE.Vector3): PickupEvents {
    const events: PickupEvents = {
      starsCollectedNow: [],
      powerUpsCollectedNow: [],
    };
    const playerCenterY = playerPos.y + 1.1;

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (s.collected) continue;

      s.mesh.rotation.y = time * 2.4 + i;
      s.mesh.position.y = s.spec.position.y + Math.sin(time * 3.2 + i) * 0.25;

      const dist = Math.hypot(
        playerPos.x - s.spec.position.x,
        playerCenterY - s.mesh.position.y,
        playerPos.z - s.spec.position.z,
      );
      if (dist < 2.25) {
        s.collected = true;
        s.mesh.visible = false;
        this.collectedStarsCount += 1;
        events.starsCollectedNow.push(s.mesh.position.clone());
      }
    }

    for (let i = 0; i < this.powerUps.length; i++) {
      const p = this.powerUps[i];
      if (p.collected) continue;

      p.mesh.rotation.y = time * 2.1 + i;
      p.mesh.position.y = p.spec.position.y + Math.sin(time * 3.0 + i * 1.4) * 0.26;

      const dist = Math.hypot(
        playerPos.x - p.spec.position.x,
        playerCenterY - p.mesh.position.y,
        playerPos.z - p.spec.position.z,
      );
      if (dist < 2.35) {
        p.collected = true;
        p.mesh.visible = false;
        events.powerUpsCollectedNow.push({
          kind: p.spec.kind,
          position: p.mesh.position.clone(),
        });
      }
    }

    return events;
  }
}
