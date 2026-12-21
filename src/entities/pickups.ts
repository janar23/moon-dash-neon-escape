import * as THREE from 'three';
import type { CoinSpawn, PowerUpKind, PowerUpSpawn, StarSpawn } from '../levels/types';

interface StarRuntime {
  spec: StarSpawn;
  mesh: THREE.Group;
  collected: boolean;
}

interface CoinRuntime {
  spec: CoinSpawn;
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
  coinsCollectedNow: { value: number; position: THREE.Vector3 }[];
  powerUpsCollectedNow: { kind: PowerUpKind; position: THREE.Vector3 }[];
}

/**
 * Collectible glowing Moon Stars, spinning Gold Coins, and 6 Neon Power-Ups:
 *  - shield, speed
 *  - magnet (Star & Coin Magnet), timeslow (Time-Slow Orb),
 *    cloak (Invisibility Cloak), triplefreeze (Triple Freeze Wave)
 */
export class PickupManager {
  public readonly group = new THREE.Group();
  public readonly totalStars: number;
  public readonly totalCoins: number;
  public collectedStarsCount = 0;
  public collectedCoinsValue = 0;

  private readonly stars: StarRuntime[] = [];
  private readonly coins: CoinRuntime[] = [];
  private readonly powerUps: PowerUpRuntime[] = [];

  constructor(
    starSpawns: StarSpawn[],
    powerUpSpawns: PowerUpSpawn[],
    coinSpawns: CoinSpawn[] = [],
  ) {
    this.totalStars = starSpawns.length;
    this.totalCoins = coinSpawns.length;

    // 1. Moon Stars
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

    // 2. Spinning Glowing Gold Coins
    const coinGoldMat = new THREE.MeshStandardMaterial({
      color: '#ffd633',
      emissive: '#ff9d00',
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.55,
    });
    const coinRimMat = new THREE.MeshBasicMaterial({
      color: '#fff2a6',
      transparent: true,
      opacity: 0.85,
    });
    const coinGeo = new THREE.CylinderGeometry(0.64, 0.64, 0.18, 20);
    coinGeo.rotateX(Math.PI * 0.5);
    const coinRimGeo = new THREE.TorusGeometry(0.68, 0.06, 8, 20);

    for (const c of coinSpawns) {
      const holder = new THREE.Group();
      holder.position.copy(c.position);

      const disc = new THREE.Mesh(coinGeo, coinGoldMat);
      holder.add(disc);

      const rim = new THREE.Mesh(coinRimGeo, coinRimMat);
      holder.add(rim);

      const innerGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      );
      innerGem.scale.set(0.9, 1.2, 0.55);
      holder.add(innerGem);

      this.group.add(holder);
      this.coins.push({ spec: c, mesh: holder, collected: false });
    }

    // 3. Power-Ups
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
    const magnetRedMat = new THREE.MeshStandardMaterial({
      color: '#ff3666',
      emissive: '#ff124a',
      emissiveIntensity: 1.5,
      roughness: 0.18,
    });
    const magnetTipMat = new THREE.MeshStandardMaterial({
      color: '#99f8ff',
      emissive: '#2cf4ff',
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    const timeSlowMat = new THREE.MeshStandardMaterial({
      color: '#b86bff',
      emissive: '#7e2cff',
      emissiveIntensity: 1.65,
      transparent: true,
      opacity: 0.9,
      roughness: 0.12,
    });
    const cloakMat = new THREE.MeshStandardMaterial({
      color: '#c9e8ff',
      emissive: '#64d2ff',
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.62,
      roughness: 0.1,
    });
    const tripleFreezeMat = new THREE.MeshStandardMaterial({
      color: '#88ffff',
      emissive: '#14e4ff',
      emissiveIntensity: 1.8,
      roughness: 0.1,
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
      } else if (p.kind === 'speed') {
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
      } else if (p.kind === 'magnet') {
        // Neon Horseshoe Star Magnet!
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.22, 10, 20, Math.PI),
          magnetRedMat,
        );
        arc.position.y = 0.12;
        holder.add(arc);
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 10), magnetRedMat);
          leg.position.set(side * 0.62, -0.18, 0);
          holder.add(leg);
          const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 10), magnetTipMat);
          tip.position.set(side * 0.62, -0.55, 0);
          holder.add(tip);
        }
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(1.22, 0.07, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#ff6699' }),
        );
        halo.rotation.x = Math.PI * 0.5;
        holder.add(halo);
      } else if (p.kind === 'timeslow') {
        // Glowing Violet-Cyan Time-Slow Hourglass Orb!
        const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.72, 8), timeSlowMat);
        topCone.rotation.x = Math.PI;
        topCone.position.y = 0.38;
        holder.add(topCone);
        const botCone = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.72, 8), timeSlowMat);
        botCone.position.y = -0.38;
        holder.add(botCone);
        const ring1 = new THREE.Mesh(
          new THREE.TorusGeometry(1.18, 0.07, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#2cf4ff' }),
        );
        ring1.rotation.x = Math.PI * 0.32;
        holder.add(ring1);
        const ring2 = new THREE.Mesh(
          new THREE.TorusGeometry(1.02, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#e08aff' }),
        );
        ring2.rotation.y = Math.PI * 0.4;
        holder.add(ring2);
      } else if (p.kind === 'cloak') {
        // Shimmering Translucent Stealth Cloak Prism!
        const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), cloakMat);
        diamond.scale.set(0.85, 1.25, 0.85);
        holder.add(diamond);
        const inner = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.52, 0),
          new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true }),
        );
        holder.add(inner);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.18, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#a896ff' }),
        );
        ring.rotation.x = Math.PI * 0.5;
        holder.add(ring);
      } else {
        // Triple Freeze Wave: 3-Crystal Ice Fan!
        for (const angle of [-0.46, 0, 0.46]) {
          const shard = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 5), tripleFreezeMat);
          shard.position.set(Math.sin(angle) * 0.58, Math.cos(angle) * 0.1, 0);
          shard.rotation.z = -angle;
          holder.add(shard);
        }
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.22, 0.09, 8, 24),
          new THREE.MeshBasicMaterial({ color: '#99ffff' }),
        );
        holder.add(ring);
      }

      this.group.add(holder);
      this.powerUps.push({ spec: p, mesh: holder, collected: false });
    }
  }

  public resetAll(): void {
    this.collectedStarsCount = 0;
    this.collectedCoinsValue = 0;
    for (const s of this.stars) {
      s.collected = false;
      s.mesh.visible = true;
      s.mesh.position.copy(s.spec.position);
    }
    for (const c of this.coins) {
      c.collected = false;
      c.mesh.visible = true;
      c.mesh.position.copy(c.spec.position);
    }
    for (const p of this.powerUps) {
      p.collected = false;
      p.mesh.visible = true;
      p.mesh.position.copy(p.spec.position);
    }
  }

  public update(
    time: number,
    playerPos: THREE.Vector3,
    dt = 0.016,
    magnetActive = false,
  ): PickupEvents {
    const events: PickupEvents = {
      starsCollectedNow: [],
      coinsCollectedNow: [],
      powerUpsCollectedNow: [],
    };
    const playerCenterY = playerPos.y + 1.1;
    const magnetRadius = 21.0;

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (s.collected) continue;

      s.mesh.rotation.y = time * 2.4 + i;
      if (magnetActive) {
        const dx = playerPos.x - s.mesh.position.x;
        const dy = playerCenterY - s.mesh.position.y;
        const dz = playerPos.z - s.mesh.position.z;
        const distToPlayer = Math.hypot(dx, dy, dz);
        if (distToPlayer < magnetRadius && distToPlayer > 0.05) {
          const pullSpeed = 26 + (magnetRadius - distToPlayer) * 1.4;
          const step = Math.min(distToPlayer, pullSpeed * dt);
          s.mesh.position.x += (dx / distToPlayer) * step;
          s.mesh.position.y += (dy / distToPlayer) * step;
          s.mesh.position.z += (dz / distToPlayer) * step;
        } else {
          s.mesh.position.y = s.spec.position.y + Math.sin(time * 3.2 + i) * 0.25;
        }
      } else {
        s.mesh.position.y = s.spec.position.y + Math.sin(time * 3.2 + i) * 0.25;
      }

      const dist = Math.hypot(
        playerPos.x - s.mesh.position.x,
        playerCenterY - s.mesh.position.y,
        playerPos.z - s.mesh.position.z,
      );
      if (dist < 2.35) {
        s.collected = true;
        s.mesh.visible = false;
        this.collectedStarsCount += 1;
        events.starsCollectedNow.push(s.mesh.position.clone());
      }
    }

    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (c.collected) continue;

      c.mesh.rotation.y = time * 3.2 + i * 0.6;
      if (magnetActive) {
        const dx = playerPos.x - c.mesh.position.x;
        const dy = playerCenterY - c.mesh.position.y;
        const dz = playerPos.z - c.mesh.position.z;
        const distToPlayer = Math.hypot(dx, dy, dz);
        if (distToPlayer < magnetRadius && distToPlayer > 0.05) {
          const pullSpeed = 28 + (magnetRadius - distToPlayer) * 1.5;
          const step = Math.min(distToPlayer, pullSpeed * dt);
          c.mesh.position.x += (dx / distToPlayer) * step;
          c.mesh.position.y += (dy / distToPlayer) * step;
          c.mesh.position.z += (dz / distToPlayer) * step;
        } else {
          c.mesh.position.y = c.spec.position.y + Math.sin(time * 3.6 + i) * 0.22;
        }
      } else {
        c.mesh.position.y = c.spec.position.y + Math.sin(time * 3.6 + i) * 0.22;
      }

      const dist = Math.hypot(
        playerPos.x - c.mesh.position.x,
        playerCenterY - c.mesh.position.y,
        playerPos.z - c.mesh.position.z,
      );
      if (dist < 2.3) {
        c.collected = true;
        c.mesh.visible = false;
        const val = c.spec.value ?? 2;
        this.collectedCoinsValue += val;
        events.coinsCollectedNow.push({ value: val, position: c.mesh.position.clone() });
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
      if (dist < 2.45) {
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
