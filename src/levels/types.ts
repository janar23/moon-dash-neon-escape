import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';

export type LaserGateKind = 'vertical' | 'horizontal' | 'timed';

export interface LaserGateRuntime {
  id: string;
  kind: LaserGateKind;
  z: number;
  group: THREE.Group;
  update: (time: number) => void;
  /** Returns true if the player's body intersects an active laser beam */
  checkHit: (playerPos: THREE.Vector3, playerHeight: number, playerRadius: number) => boolean;
}

export interface CheckpointRuntime {
  index: number;
  label: string;
  z: number;
  spawnPos: THREE.Vector3;
  reached: boolean;
  beaconGroup: THREE.Group;
  setActivated: (active: boolean) => void;
}

export interface StarSpawn {
  id: string;
  position: THREE.Vector3;
}

export type PowerUpKind = 'shield' | 'speed';

export interface PowerUpSpawn {
  id: string;
  kind: PowerUpKind;
  position: THREE.Vector3;
}

export interface AlienSpawnSpec {
  id: string;
  kind: 'wakeup' | 'chaser' | 'patrol';
  spawnPos: THREE.Vector3;
  /** Z threshold where a chaser activates, or patrol bounds for patrol aliens */
  activateZ?: number;
  patrolMinX?: number;
  patrolMaxX?: number;
  speed: number;
  color: string;
}

export interface ZoneDefinition {
  name: string;
  startZ: number;
  endZ: number;
}

export interface BuiltLevel {
  id: string;
  title: string;
  group: THREE.Group;
  startSpawn: THREE.Vector3;
  goalPosition: THREE.Vector3;
  goalRadius: number;
  totalLength: number;
  zones: ZoneDefinition[];
  surfaces: PlatformSurface[];
  obstacles: RockObstacle[];
  laserGates: LaserGateRuntime[];
  checkpoints: CheckpointRuntime[];
  starSpawns: StarSpawn[];
  powerUpSpawns: PowerUpSpawn[];
  alienSpawns: AlienSpawnSpec[];
  trackHalfWidthAtZ: (z: number) => number;
  getApproxFloorY: (z: number) => number;
  update: (time: number, dt: number) => void;
}
