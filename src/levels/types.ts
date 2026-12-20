import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import type { LevelNumber } from '../game/progress';

export type LaserGateKind = 'vertical' | 'horizontal' | 'timed' | 'crisscross';

export type EnvironmentTheme = 'space' | 'caves' | 'mothership';

export type LevelPlayMode = 'foot' | 'rover' | 'hybrid';

export interface LaserGateRuntime {
  id: string;
  kind: LaserGateKind;
  z: number;
  group: THREE.Group;
  update: (time: number) => void;
  /** Returns true if the player's body intersects an active laser beam */
  checkHit: (playerPos: THREE.Vector3, playerHeight: number, playerRadius: number) => boolean;
}

export interface MovingWallRuntime {
  id: string;
  z: number;
  halfDepth: number;
  minY: number;
  maxY: number;
  update: (time: number) => void;
  /** Pushes player out smoothly or returns true if solid wall blocks position */
  resolveCollision: (playerPos: THREE.Vector3, playerHeight: number, playerRadius: number) => void;
}

export interface RechargePadRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY?: number;
}

export interface CheckpointRuntime {
  index: number;
  label: string;
  z: number;
  spawnPos: THREE.Vector3;
  /** Optional rover mode state at this checkpoint (for hybrid Level 4) */
  spawnInRover?: boolean;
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

export type AlienKind = 'wakeup' | 'chaser' | 'patrol' | 'drone' | 'cave-patrol';

export interface AlienSpawnSpec {
  id: string;
  kind: AlienKind;
  spawnPos: THREE.Vector3;
  /** Z threshold where a chaser/drone activates, or patrol bounds for patrol aliens */
  activateZ?: number;
  patrolMinX?: number;
  patrolMaxX?: number;
  speed: number;
  color: string;
  /** Optional hover height above floor for flying drones */
  hoverHeight?: number;
  /** Optional X offset for swooping drones */
  swoopOffsetX?: number;
}

export interface ZoneDefinition {
  name: string;
  startZ: number;
  endZ: number;
  bannerTitle?: string;
  bannerSub?: string;
  bannerVariant?: 'info' | 'warn' | 'good';
}

export interface BossLevelConfig {
  startZ: number;
  hangarZ: number;
  goalZ: number;
  /** Optional slamming/crumbling pads controlled by the level */
  slammingPads?: Array<{
    surfaceIndex: number;
    mesh: THREE.Mesh;
    baseY: number;
    phase: number;
  }>;
}

export interface BuiltLevel {
  levelNumber: LevelNumber;
  id: string;
  title: string;
  subtitle: string;
  mode: LevelPlayMode;
  environmentTheme: EnvironmentTheme;
  group: THREE.Group;
  startSpawn: THREE.Vector3;
  goalPosition: THREE.Vector3;
  goalRadius: number;
  goalLabel?: string;
  totalLength: number;
  zones: ZoneDefinition[];
  surfaces: PlatformSurface[];
  obstacles: RockObstacle[];
  laserGates: LaserGateRuntime[];
  movingWalls?: MovingWallRuntime[];
  rechargePads?: RechargePadRuntime[];
  checkpoints: CheckpointRuntime[];
  checkpointMarkerFractions?: number[];
  starSpawns: StarSpawn[];
  powerUpSpawns: PowerUpSpawn[];
  alienSpawns: AlienSpawnSpec[];
  /** Optional curved track centerline X(z) for Rover Ridge / Mothership Bridge */
  trackCenterXAtZ?: (z: number) => number;
  trackHalfWidthAtZ: (z: number) => number;
  getApproxFloorY: (z: number) => number;
  getCraterKillY?: (z: number) => number;
  /** Level 4 Hangar transition trigger */
  roverHangarZ?: number;
  roverHangarSpawn?: THREE.Vector3;
  parkedRoverMesh?: THREE.Object3D;
  /** Level 4 Giant Alien Boss config */
  bossConfig?: BossLevelConfig;
  /** Level 4 Launch Rocket + Dancing Aliens celebration hook */
  rocketGroup?: THREE.Group;
  onVictoryAnimate?: (time: number, dt: number, victoryElapsed: number) => void;
  update: (time: number, dt: number) => void;
  dispose?: () => void;
}
