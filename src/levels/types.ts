import * as THREE from 'three';
import type { PlatformSurface, RockObstacle } from '../game/player';
import type { LevelNumber } from '../game/progress';

export type LaserGateKind = 'vertical' | 'horizontal' | 'timed' | 'crisscross';

export type EnvironmentTheme =
  | 'space'
  | 'caves'
  | 'mothership'
  | 'bubbles'
  | 'meteor'
  | 'warp'
  | 'lava'
  | 'skybridge'
  | 'citadel';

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

export interface BouncePadRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  bouncePower: number;
  forwardBoost?: number;
  mesh?: THREE.Object3D;
}

export interface WarpPortalRuntime {
  id: string;
  pairId: string;
  color: string;
  label: string;
  position: THREE.Vector3;
  targetPosition: THREE.Vector3;
  targetYaw?: number;
  radius: number;
  mesh: THREE.Group;
}

export interface BreakableBarricadeRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  halfW: number;
  height: number;
  broken: boolean;
  group: THREE.Group;
  reset: () => void;
  smash: () => void;
}

export interface ConveyorBeltRuntime {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  /** Push velocity in world m/s (negative Z pushes forward down track, positive Z pushes backward) */
  pushX: number;
  pushZ: number;
  isTurboForward: boolean;
  texture: THREE.CanvasTexture;
}

export interface FlickerPlatformRuntime {
  id: string;
  surfaceIndex: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseY: number;
  cycleDuration: number;
  phase: number;
  isSolid: boolean;
  isTelegraphing: boolean;
}

export interface PlasmaPoolRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  baseRadius: number;
  pulseAmp: number;
  phase: number;
  currentRadius: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
}

export interface CheckpointRuntime {
  index: number;
  label: string;
  z: number;
  spawnPos: THREE.Vector3;
  /** Optional rover mode state at this checkpoint (for hybrid levels) */
  spawnInRover?: boolean;
  reached: boolean;
  beaconGroup: THREE.Group;
  setActivated: (active: boolean) => void;
}

export interface StarSpawn {
  id: string;
  position: THREE.Vector3;
}

export interface CoinSpawn {
  id: string;
  position: THREE.Vector3;
  value?: number;
}

export type PowerUpKind =
  | 'shield'
  | 'speed'
  | 'magnet'
  | 'timeslow'
  | 'cloak'
  | 'triplefreeze';

export interface PowerUpSpawn {
  id: string;
  kind: PowerUpKind;
  position: THREE.Vector3;
}

export type AlienKind =
  | 'wakeup'
  | 'chaser'
  | 'patrol'
  | 'drone'
  | 'cave-patrol'
  | 'jelly'
  | 'turret'
  | 'meteor-drone';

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
  /** Optional bounce peak height for Bouncy Jelly Aliens */
  bounceHeight?: number;
  /** Optional fire / drop cadence in seconds for Turrets & Meteor Drones */
  fireInterval?: number;
}

export interface ZoneDefinition {
  name: string;
  startZ: number;
  endZ: number;
  bannerTitle?: string;
  bannerSub?: string;
  bannerVariant?: 'info' | 'warn' | 'good';
}

export type BossEncounterMode = 'giant' | 'emperor-finale';

export interface BossLevelConfig {
  mode?: BossEncounterMode;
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
  /** Solid physical neon end-of-level barrier Z limit (player/rover cannot pass z < finishBarrierZ) */
  finishBarrierZ: number;
  totalLength: number;
  zones: ZoneDefinition[];
  surfaces: PlatformSurface[];
  obstacles: RockObstacle[];
  laserGates: LaserGateRuntime[];
  movingWalls?: MovingWallRuntime[];
  rechargePads?: RechargePadRuntime[];
  bouncePads?: BouncePadRuntime[];
  warpPortals?: WarpPortalRuntime[];
  breakableBarricades?: BreakableBarricadeRuntime[];
  conveyorBelts?: ConveyorBeltRuntime[];
  flickerPlatforms?: FlickerPlatformRuntime[];
  plasmaPools?: PlasmaPoolRuntime[];
  checkpoints: CheckpointRuntime[];
  checkpointMarkerFractions?: number[];
  starSpawns: StarSpawn[];
  coinSpawns: CoinSpawn[];
  powerUpSpawns: PowerUpSpawn[];
  alienSpawns: AlienSpawnSpec[];
  /** Optional curved track centerline X(z) for Rover courses */
  trackCenterXAtZ?: (z: number) => number;
  trackHalfWidthAtZ: (z: number) => number;
  getApproxFloorY: (z: number) => number;
  getCraterKillY?: (z: number) => number;
  /** Mid-level Rover Hangar transition trigger (Levels 4, 5, 7) */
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
