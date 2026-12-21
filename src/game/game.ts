import * as THREE from 'three';
import { SfxEngine } from '../audio/sfx';
import { AlienManager } from '../entities/aliens';
import { GalaxyEmperorBoss, GiantAlienBoss, TwinMiniBossSquad } from '../entities/boss';
import { PickupManager } from '../entities/pickups';
import { VfxManager } from '../entities/vfx';
import { buildNeonSpaceEnvironment, type NeonSpaceEnvironment } from './environment';
import { InputController } from './input';
import { PlayerController } from './player';
import { RoverController } from './rover';
import {
  addCoinsInProgress,
  applyVisorThemeToDocument,
  getUpgradeModifiers,
  loadProgress,
  MAX_LEVEL_NUMBER,
  purchaseUpgradeInProgress,
  recordLevelWin,
  selectLevelInProgress,
  selectVisorInProgress,
  type GameProgressState,
  type LevelNumber,
  type UpgradeId,
  type VisorColorId,
} from './progress';
import { RearViewMirror } from './rearMirror';
import { buildLevelByNumber, disposeLevelObjectTree } from '../levels/index';
import type { BuiltLevel, PowerUpKind } from '../levels/types';
import { HudManager } from '../ui/hud';
import { HowToPlayModal, TutorialCoach, type TutorialStatusSnapshot } from '../ui/tutorial';

export type GameState = 'title' | 'playing' | 'paused' | 'victory';

export interface GameDebugSnapshot {
  state: GameState;
  levelNumber: LevelNumber;
  levelId: string;
  roverMode: boolean;
  roverSpeedKmh: number;
  roverDriftCharge: number;
  roverDrifting: boolean;
  playerPos: { x: number; y: number; z: number };
  finishBarrierZ: number;
  yaw: number;
  pitch: number;
  jetpackFuel: number;
  hasShield: boolean;
  armorCharges: number;
  maxArmorCharges: number;
  speedBoostTimer: number;
  magnetTimer: number;
  timeSlowTimer: number;
  cloakTimer: number;
  tripleFreezeCharges: number;
  stars: number;
  totalStars: number;
  coins: number;
  runCoinsCollected: number;
  aliensFrozen: number;
  activeMeteors: number;
  activeBolts: number;
  bossActive: boolean;
  bossWeakSpotOpen: boolean;
  bossFrozen: boolean;
  bossStuns: number;
  twinBossesActive: boolean;
  twinBossesFrozenCount: number;
  emperorActive: boolean;
  emperorWeakSpotOpen: boolean;
  emperorFrozen: boolean;
  checkpointIndex: number;
  elapsedSec: number;
  touchUiEnabled: boolean;
  muted: boolean;
  rearMirrorRect: { width: number; height: number; top: number; left: number };
  tutorial: TutorialStatusSnapshot;
  howToPlayOpen: boolean;
  howToPlayPage: number;
  howToPlayMode: 'desktop' | 'tablet';
  progress: GameProgressState;
}

const MAGNET_DURATION = 8.0;
const TIMESLOW_DURATION = 4.5;
const CLOAK_DURATION = 6.0;
const TRIPLE_FREEZE_DURATION = 12.0;

export class MoonDashGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly mirror: RearViewMirror;
  private readonly environment: NeonSpaceEnvironment;
  private readonly player: PlayerController;
  private readonly rover: RoverController;
  private readonly vfx: VfxManager;
  private readonly sfx: SfxEngine;
  private readonly hud: HudManager;
  private readonly tutorial: TutorialCoach;
  private readonly howToPlay: HowToPlayModal;
  private readonly input: InputController;

  private progress: GameProgressState;
  private activeLevelNumber: LevelNumber = 1;
  private level!: BuiltLevel;
  private aliens!: AlienManager;
  private pickups!: PickupManager;
  private boss: GiantAlienBoss | null = null;
  private twinBosses: TwinMiniBossSquad | null = null;
  private emperorBoss: GalaxyEmperorBoss | null = null;

  private state: GameState = 'title';
  private simTime = 0;
  private hazardTime = 0;
  private runElapsed = 0;
  private victoryElapsed = 0;
  private aliensFrozenCount = 0;
  private bossStunsCount = 0;
  private runCoinsCollected = 0;
  private activeCheckpointIndex = 0;
  private currentSpawn = new THREE.Vector3();
  private lastZoneName = '';
  private respawnFreezeTimer = 0;
  private lastWarningBoopTime = -10;
  private lastDroneBuzzTime = -10;
  private lastRechargeChimeTime = -10;
  private lastBouncePadTime = -10;
  private lastWarpTime = -10;
  private lastBarrierBumpTime = -10;
  private lastConveyorSfxTime = -10;
  private lastFlickerTickTime = -10;
  private lastFrameMs = 0;
  private dangerAmount = 0;
  private cameraShake = 0;
  private inRoverMode = false;
  private spawnInRoverAtCheckpoint = false;

  // 4 New Power-Up active state
  private magnetTimer = 0;
  private timeSlowTimer = 0;
  private cloakTimer = 0;
  private tripleFreezeTimer = 0;
  private tripleFreezeCharges = 0;

  // One-time contextual coach flags per session
  private seenBounceCoach = false;
  private seenMeteorCoach = false;
  private seenWarpCoach = false;
  private seenConveyorCoach = false;
  private seenFlickerCoach = false;
  private seenTwinBossCoach = false;
  private seenEmperorCoach = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      74,
      window.innerWidth / window.innerHeight,
      0.2,
      480,
    );

    this.mirror = new RearViewMirror();
    this.environment = buildNeonSpaceEnvironment(this.scene);

    this.player = new PlayerController();
    this.rover = new RoverController();
    this.vfx = new VfxManager();
    this.scene.add(this.vfx.group);

    this.sfx = new SfxEngine();
    this.progress = loadProgress();
    applyVisorThemeToDocument(this.progress.selectedVisorId);
    this.syncUpgradesToControllers(true);

    this.hud = new HudManager({
      onSelectLevel: (levelNum) => {
        this.progress = selectLevelInProgress(levelNum);
        this.loadLevel(levelNum);
        this.hud.refreshTitleScreen(this.progress);
        this.hud.renderLevelsGrid(this.progress);
      },
      onPlayLevel: (levelNum) => {
        this.sfx.unlock();
        this.progress = selectLevelInProgress(levelNum);
        this.loadLevel(levelNum);
        this.startNewRun(false);
      },
      onSelectVisor: (visorId) => {
        this.sfx.unlock();
        this.progress = selectVisorInProgress(visorId);
        applyVisorThemeToDocument(visorId);
        this.sfx.playVisorUnlockSparkle();
        this.hud.refreshTitleScreen(this.progress);
        this.hud.renderVisorsGrid(this.progress);
      },
      onBuyUpgrade: (upgradeId) => {
        this.sfx.unlock();
        this.buyUpgrade(upgradeId);
      },
    });

    this.tutorial = new TutorialCoach({
      onStepComplete: () => this.sfx.playTutorialStepDone(),
      onTutorialComplete: () => {
        this.sfx.playTutorialComplete();
        this.hud.showBanner(
          "YOU'RE READY! GO ESCAPE! 🚀",
          'Grab Shields, Coins & Stars and dash to the green Escape Airlock!',
          'good',
          3200,
        );
      },
      onEnterBoostStep: () => {
        this.player.manualBoostCooldown = 0;
      },
    });

    this.howToPlay = new HowToPlayModal({
      onPlayWithTutorial: (source) => {
        this.sfx.unlock();
        if (source === 'title') {
          this.loadLevel(1);
          this.progress = selectLevelInProgress(1);
          this.startNewRun(true);
        } else {
          if (this.activeLevelNumber === 1) {
            this.tutorial.start(true);
          }
          this.setPlayingState();
        }
      },
      onClose: (source) => {
        if (source === 'gameplay') {
          this.setPlayingState();
        }
      },
    });

    this.input = new InputController(canvas, {
      onJumpPressed: () => {
        if (this.inRoverMode) this.rover.queueJump();
        else this.player.queueJump();
      },
      onFreezePressed: () => this.fireFreezeRay(),
      onBoostPressed: () => this.triggerManualBoost(),
      onPauseToggle: () => this.togglePause(),
      onPointerLockChange: (locked) => {
        this.hud.setPointerLockHint(locked, this.input.touchUiEnabled, this.inRoverMode);
      },
      onTouchUiChange: (enabled) => {
        this.hud.setTouchToggleState(enabled);
        this.hud.setPointerLockHint(this.input.isPointerLocked, enabled, this.inRoverMode);
        this.tutorial.setTouchUi(enabled);
      },
    });

    this.loadLevel(this.progress.selectedLevelNumber);
    this.bindUiButtons();
    this.hud.refreshTitleScreen(this.progress);
    this.hud.setTouchToggleState(this.input.touchUiEnabled);
    this.tutorial.setTouchUi(this.input.touchUiEnabled);
    this.hud.setMutedState(this.sfx.muted);
    this.hud.showScreen('title');

    window.addEventListener('resize', () => this.onResize());
    this.exposeVerificationApi();

    this.lastFrameMs = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private syncUpgradesToControllers(refillArmor: boolean): void {
    const mods = getUpgradeModifiers(this.progress.upgrades);
    this.player.applyUpgrades(
      mods.armorCharges,
      mods.jetpackCapacityMult,
      mods.jetpackRegenMult,
      mods.speedMult,
      refillArmor,
    );
    this.rover.applyUpgrades(mods.armorCharges, mods.speedMult, refillArmor);
  }

  private buyUpgrade(upgradeId: UpgradeId): boolean {
    const res = purchaseUpgradeInProgress(upgradeId);
    if (!res.success) return false;
    this.progress = res.progress;
    this.syncUpgradesToControllers(true);
    this.sfx.playShopPurchase();
    this.hud.refreshTitleScreen(this.progress);
    this.hud.renderShopGrid(this.progress);
    this.hud.renderLevelsGrid(this.progress);
    return true;
  }

  private unloadCurrentLevel(): void {
    if (this.level) {
      this.scene.remove(this.level.group);
      this.level.dispose?.();
      disposeLevelObjectTree(this.level.group);
    }
    if (this.aliens) {
      this.scene.remove(this.aliens.group);
      disposeLevelObjectTree(this.aliens.group);
    }
    if (this.pickups) {
      this.scene.remove(this.pickups.group);
      disposeLevelObjectTree(this.pickups.group);
    }
    if (this.boss) {
      this.boss.clearShockwaves();
      this.scene.remove(this.boss.group);
      this.scene.remove(this.boss.shockwaveGroup);
      disposeLevelObjectTree(this.boss.group);
      this.boss = null;
    }
    if (this.twinBosses) {
      this.twinBosses.clearHazards();
      this.scene.remove(this.twinBosses.group);
      this.scene.remove(this.twinBosses.hazardGroup);
      disposeLevelObjectTree(this.twinBosses.group);
      this.twinBosses = null;
    }
    if (this.emperorBoss) {
      this.emperorBoss.clearHazards();
      this.scene.remove(this.emperorBoss.group);
      this.scene.remove(this.emperorBoss.hazardGroup);
      disposeLevelObjectTree(this.emperorBoss.group);
      this.emperorBoss = null;
    }
    this.vfx.clear();
  }

  public loadLevel(levelNumber: LevelNumber): void {
    this.unloadCurrentLevel();
    this.activeLevelNumber = levelNumber;
    this.level = buildLevelByNumber(levelNumber);
    this.scene.add(this.level.group);
    this.environment.setTheme(this.level.environmentTheme);

    this.aliens = new AlienManager(this.level.alienSpawns);
    this.scene.add(this.aliens.group);

    this.pickups = new PickupManager(
      this.level.starSpawns,
      this.level.powerUpSpawns,
      this.level.coinSpawns,
    );
    this.scene.add(this.pickups.group);

    if (this.level.bossConfig?.mode === 'emperor-finale') {
      this.twinBosses = new TwinMiniBossSquad(this.level.bossConfig.startZ);
      this.scene.add(this.twinBosses.group);
      this.scene.add(this.twinBosses.hazardGroup);

      this.emperorBoss = new GalaxyEmperorBoss(this.level.bossConfig.hangarZ + 28);
      this.scene.add(this.emperorBoss.group);
      this.scene.add(this.emperorBoss.hazardGroup);
    } else if (this.level.bossConfig) {
      this.boss = new GiantAlienBoss(this.level.bossConfig.startZ);
      this.scene.add(this.boss.group);
      this.scene.add(this.boss.shockwaveGroup);
    }

    this.currentSpawn.copy(this.level.startSpawn);
    this.hud.setProgressCheckpoints(this.level.checkpointMarkerFractions ?? []);
    this.inRoverMode = this.level.mode === 'rover';
    this.hud.setRoverHudMode(this.inRoverMode);
  }

  private bindUiButtons(): void {
    document.getElementById('btn-play')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.closeModals();
      if (this.activeLevelNumber !== this.progress.selectedLevelNumber) {
        this.loadLevel(this.progress.selectedLevelNumber);
      }
      this.startNewRun(false);
    });

    document.getElementById('btn-title-levels')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openLevelsModal(this.progress);
    });

    document.getElementById('btn-title-shop')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openShopModal(this.progress);
    });

    document.getElementById('btn-levels-shop')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openShopModal(this.progress);
    });

    document.getElementById('btn-victory-shop')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openShopModal(this.progress);
    });

    document.getElementById('btn-title-visors')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openVisorsModal(this.progress);
    });

    document.getElementById('btn-levels-visors')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openVisorsModal(this.progress);
    });

    document.getElementById('btn-title-guide')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.howToPlay.open('title', this.input.touchUiEnabled);
    });

    document.getElementById('btn-pause-guide')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.howToPlay.open('pause', this.input.touchUiEnabled);
    });

    document.getElementById('btn-pause-levels')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openLevelsModal(this.progress);
    });

    document.getElementById('btn-victory-levels')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.hud.openLevelsModal(this.progress);
    });

    document.getElementById('btn-next-level')!.addEventListener('click', () => {
      this.sfx.unlock();
      if (this.activeLevelNumber < MAX_LEVEL_NUMBER) {
        const nextNum = (this.activeLevelNumber + 1) as LevelNumber;
        this.progress = selectLevelInProgress(nextNum);
        this.loadLevel(nextNum);
        this.startNewRun(false);
      }
    });

    document.getElementById('btn-hud-help')!.addEventListener('click', () => {
      this.sfx.unlock();
      if (this.state === 'playing') {
        this.state = 'paused';
        this.sfx.stopContinuousLoops();
        this.input.setPlaying(false);
        this.tutorial.setPlayingVisible(false);
        this.howToPlay.open('gameplay', this.input.touchUiEnabled);
      }
    });

    document.getElementById('btn-resume')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.setPlayingState();
    });

    document.getElementById('btn-restart-pause')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.startNewRun(false);
    });

    document.getElementById('btn-play-again')!.addEventListener('click', () => {
      this.sfx.unlock();
      this.startNewRun(false);
    });

    document.getElementById('btn-back-title')!.addEventListener('click', () => {
      this.goToTitle();
    });

    document.getElementById('btn-pause')!.addEventListener('click', () => {
      this.togglePause();
    });

    document.getElementById('btn-mute')!.addEventListener('click', () => {
      this.sfx.unlock();
      const muted = this.sfx.toggleMute();
      this.hud.setMutedState(muted);
    });

    document.getElementById('btn-touch-toggle')!.addEventListener('click', () => {
      const next = !this.input.touchUiEnabled;
      this.input.setTouchUiEnabled(next);
      this.hud.setTouchToggleState(next);
      this.hud.setPointerLockHint(this.input.isPointerLocked, next, this.inRoverMode);
      this.tutorial.setTouchUi(next);
    });
  }

  public startNewRun(forceTutorial = false): void {
    this.hud.closeModals();
    this.progress = loadProgress();
    this.syncUpgradesToControllers(true);

    this.runElapsed = 0;
    this.victoryElapsed = 0;
    this.aliensFrozenCount = 0;
    this.bossStunsCount = 0;
    this.runCoinsCollected = 0;
    this.activeCheckpointIndex = 0;
    this.currentSpawn.copy(this.level.startSpawn);
    this.lastZoneName = this.level.zones[0].name;
    this.respawnFreezeTimer = 0;
    this.dangerAmount = 0;
    this.cameraShake = 0;
    this.magnetTimer = 0;
    this.timeSlowTimer = 0;
    this.cloakTimer = 0;
    this.tripleFreezeTimer = 0;
    this.tripleFreezeCharges = 0;

    this.inRoverMode = this.level.mode === 'rover';
    this.spawnInRoverAtCheckpoint = this.inRoverMode;
    this.hud.setRoverHudMode(this.inRoverMode);

    for (const cp of this.level.checkpoints) {
      cp.reached = false;
      cp.setActivated(false);
    }
    if (this.level.breakableBarricades) {
      for (const bar of this.level.breakableBarricades) bar.reset();
    }

    this.player.resetTo(this.currentSpawn, false);
    this.rover.resetTo(this.currentSpawn, this.getTrackHeadingAtZ(this.currentSpawn.z), false);
    this.aliens.resetAll();
    this.pickups.resetAll();
    this.vfx.clear();
    if (this.boss && this.level.bossConfig) {
      this.boss.reset(this.level.bossConfig.startZ);
    }
    if (this.twinBosses && this.level.bossConfig) {
      this.twinBosses.reset(this.level.bossConfig.startZ);
    }
    if (this.emperorBoss && this.level.bossConfig) {
      this.emperorBoss.reset(this.level.bossConfig.hangarZ + 28);
    }
    if (this.level.parkedRoverMesh) {
      this.level.parkedRoverMesh.visible = true;
    }

    if (this.activeLevelNumber === 1 && (forceTutorial || !this.tutorial.isCompleted())) {
      this.tutorial.start(forceTutorial);
    } else {
      this.tutorial.stop(false);
    }

    this.setPlayingState();
    if (this.activeLevelNumber === 10) {
      this.sfx.playTwinMiniBossRoar();
      const sub = this.input.touchUiEnabled
        ? 'Dodge Twin Mini-Bosses & tap FREEZE when their Cores open!'
        : 'Outrun Twin Mini-Bosses · Click or press F when their Cores open!';
      this.hud.showBanner('👑 GALAXY EMPEROR FINALE!', sub, 'warn', 3700);
    } else if (this.activeLevelNumber === 9) {
      this.sfx.playCrystalChime();
      this.hud.showBanner(
        'ASTEROID SKY-BRIDGE GP 🌌',
        'Time flickering platforms, ride Warp Portals & roar across the Aurora Rover GP!',
        'info',
        3500,
      );
    } else if (this.activeLevelNumber === 8) {
      this.sfx.playConveyorWhoosh(true);
      this.hud.showBanner(
        'LAVA CORE TURBO FACTORY 🌋',
        'Ride green Turbo Conveyors, jump Plasma Pools & race the Lava Bridge Rover!',
        'warn',
        3500,
      );
    } else if (this.activeLevelNumber === 5) {
      this.sfx.playBouncePadBoing();
      this.hud.showBanner(
        'BOUNCY BUBBLE SPEEDWAY 🫧',
        'Hit glowing Spring Bounce Pads, freeze Bouncy Jellies & reach the Rover Hangar!',
        'good',
        3400,
      );
    } else if (this.activeLevelNumber === 6) {
      this.sfx.playRoverEngage();
      this.hud.showBanner(
        'METEOR STORM HIGHWAY ☄️🚙',
        'Dodge glowing Meteor Target Rings · Smash barricades at Turbo/Drift speed!',
        'warn',
        3500,
      );
    } else if (this.activeLevelNumber === 7) {
      this.sfx.playWarpWhoosh();
      this.hud.showBanner(
        'WARP MAZE & ROVER GAUNTLET 🌀',
        'Step into color-coded Warp Portals · Use Invisibility Cloak or Freeze Turrets!',
        'info',
        3500,
      );
    } else if (this.inRoverMode) {
      this.sfx.playRoverEngage();
      const roverSub = this.input.touchUiEnabled
        ? 'Push Stick UP/DOWN to Drive & Reverse · Hold DRIFT on turns!'
        : 'W/S Drive & Reverse · SHIFT + A/D to DRIFT · SPACE Jump!';
      this.hud.showBanner('MOON ROVER ENGAGED! 🚙', roverSub, 'good', 3400);
    } else if (this.activeLevelNumber === 3) {
      this.sfx.playCrystalChime();
      this.hud.showBanner(
        'CRYSTAL LASER CAVES 💎',
        'Hide behind crystal pillars, dodge lasers & jetpack up the shaft!',
        'info',
        3100,
      );
    } else if (this.activeLevelNumber === 4) {
      this.sfx.playBossStomp();
      const bossSub = this.input.touchUiEnabled
        ? 'Jump over shockwave rings · Tap FREEZE when Boss Core opens!'
        : 'Jump over shockwave rings · Click or press F when Boss Core opens!';
      this.hud.showBanner('GIANT ALIEN BOSS ALERT! 👾', bossSub, 'warn', 3600);
    } else {
      this.sfx.playAlienWakeup();
      this.hud.showBanner(
        'WAKE UP! ESCAPE THE ALIENS!',
        'Follow the neon arrows · Grab Gold Coins & check the Rear Cam!',
        'warn',
        2900,
      );
    }
  }

  private setPlayingState(): void {
    this.state = 'playing';
    this.hud.showScreen('playing');
    this.input.setPlaying(true);
    this.tutorial.setPlayingVisible(this.activeLevelNumber === 1);
    this.hud.setPointerLockHint(
      this.input.isPointerLocked,
      this.input.touchUiEnabled,
      this.inRoverMode,
    );
  }

  private togglePause(): void {
    if (
      this.howToPlay.isOpen ||
      this.hud.isLevelsOpen ||
      this.hud.isVisorsOpen ||
      this.hud.isShopOpen
    ) {
      return;
    }
    if (this.state === 'playing') {
      this.state = 'paused';
      this.sfx.stopContinuousLoops();
      this.input.setPlaying(false);
      this.tutorial.setPlayingVisible(false);
      this.hud.refreshPauseScreen(this.activeLevelNumber, this.inRoverMode);
      this.hud.showScreen('paused');
    } else if (this.state === 'paused') {
      this.setPlayingState();
    }
  }

  private goToTitle(): void {
    this.state = 'title';
    this.sfx.stopContinuousLoops();
    this.input.setPlaying(false);
    this.tutorial.setPlayingVisible(false);
    this.hud.closeModals();
    this.progress = loadProgress();
    this.hud.refreshTitleScreen(this.progress);
    this.hud.showScreen('title');
  }

  private triggerVictory(): void {
    if (this.state === 'victory') return;
    this.state = 'victory';
    this.victoryElapsed = 0;
    this.sfx.stopContinuousLoops();
    this.input.setPlaying(false);
    this.tutorial.setPlayingVisible(false);

    const summary = recordLevelWin(
      this.activeLevelNumber,
      this.runElapsed,
      this.pickups.collectedStarsCount,
    );
    this.progress = summary.progress;

    if (this.activeLevelNumber === 10) {
      this.sfx.playSuperTrophyVictoryMelody();
    } else if (this.activeLevelNumber === 4) {
      this.sfx.playBossRocketFinaleJingle();
    } else {
      this.sfx.playVictoryFanfare();
    }
    if (summary.medalUpgraded && summary.medal !== 'none') {
      window.setTimeout(() => this.sfx.playMedalFanfare(), 450);
    }
    if (summary.newlyUnlockedVisors.length > 0) {
      window.setTimeout(() => this.sfx.playVisorUnlockSparkle(), 800);
    }

    this.vfx.spawnBurst(
      this.level.goalPosition.clone().add(new THREE.Vector3(0, 6, 0)),
      '#66ff44',
      36,
      11,
      5,
      true,
    );
    this.hud.showVictoryStats(
      this.activeLevelNumber,
      this.runElapsed,
      this.pickups.collectedStarsCount,
      this.pickups.totalStars,
      this.aliensFrozenCount,
      this.bossStunsCount,
      this.runCoinsCollected,
      summary,
    );
    this.hud.showScreen('victory');
  }

  private getTrackHeadingAtZ(z: number): number {
    if (!this.level.trackCenterXAtZ) return 0;
    const x1 = this.level.trackCenterXAtZ(z);
    const x2 = this.level.trackCenterXAtZ(z - 4);
    return Math.atan2(-(x2 - x1), 4);
  }

  private get activeControllerPos(): THREE.Vector3 {
    return this.inRoverMode ? this.rover.position : this.player.position;
  }

  private grantPowerUp(kind: PowerUpKind, position: THREE.Vector3): void {
    if (kind === 'shield') {
      if (this.inRoverMode) this.rover.hasShield = true;
      else this.player.hasShield = true;
      this.sfx.playShieldPickup();
      this.vfx.spawnRingWave(position, '#2cf4ff', 4.5);
      this.hud.showBanner(
        'NEON SHIELD ACTIVE! 💠',
        'Blocks one alien bump, turret bolt, meteor, or laser hit!',
        'good',
        1800,
      );
    } else if (kind === 'speed') {
      if (this.inRoverMode) this.rover.activateSpeedBoost(4.2, true);
      else this.player.activateSpeedBoost(4.5, true);
      this.sfx.playSpeedBoost();
      this.vfx.spawnRingWave(position, '#66ff44', 5.0);
      this.tutorial.notifyBoostActivated();
      this.hud.showBanner(
        this.inRoverMode ? 'TURBO CELL BOOST! ⚡' : 'SPEED BOOTS TURBO! ⚡',
        this.inRoverMode ? 'Super rover speed engaged!' : 'Super sprint engaged!',
        'good',
        1800,
      );
    } else if (kind === 'magnet') {
      this.magnetTimer = MAGNET_DURATION;
      this.sfx.playMagnetPulse();
      this.vfx.spawnRingWave(position, '#ff4275', 6.5);
      this.hud.showBanner(
        'STAR MAGNET ACTIVE! 🧲',
        'Pulls nearby Moon Stars & Gold Coins right to you for 8s!',
        'good',
        2000,
      );
    } else if (kind === 'timeslow') {
      this.timeSlowTimer = TIMESLOW_DURATION;
      this.sfx.playTimeSlowStart();
      this.vfx.spawnRingWave(position, '#b86bff', 7.5);
      this.hud.showBanner(
        'TIME-SLOW ORB! ⏱',
        'Lasers, meteors, turrets & aliens slowed to 40% speed!',
        'info',
        2000,
      );
    } else if (kind === 'cloak') {
      this.cloakTimer = CLOAK_DURATION;
      this.sfx.playCloakShimmer();
      this.vfx.spawnRingWave(position, '#a8e8ff', 6.0);
      this.hud.showBanner(
        'INVISIBILITY CLOAK! 👻',
        'Laser Turrets & Spotlight Patrols cannot detect you for 6s!',
        'info',
        2100,
      );
    } else if (kind === 'triplefreeze') {
      this.tripleFreezeCharges = 3;
      this.tripleFreezeTimer = TRIPLE_FREEZE_DURATION;
      this.sfx.playTripleFreezeWave();
      this.vfx.spawnRingWave(position, '#38f8ff', 6.8);
      this.hud.showBanner(
        'TRIPLE FREEZE WAVE! ❄❄❄',
        'Next 3 Freeze shots unleash a wide 3-beam frost wave!',
        'good',
        2200,
      );
    }
  }

  private fireFreezeRay(): void {
    const canFire = this.inRoverMode ? this.rover.canFireFreeze() : this.player.canFireFreeze();
    if (this.state !== 'playing' || !canFire) return;
    if (this.inRoverMode) this.rover.consumeFreezeShot();
    else this.player.consumeFreezeShot();
    this.hud.triggerCrosshairKick();
    this.tutorial.notifyFreezeFired();

    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    this.camera.getWorldDirection(dir);

    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const muzzle = origin
      .clone()
      .addScaledVector(dir, 0.7)
      .addScaledVector(right, 0.32)
      .add(new THREE.Vector3(0, -0.22, 0));

    // Empowered TRIPLE FREEZE WAVE (3-beam wide frost fan freezes entire pack!)
    if (this.tripleFreezeCharges > 0 && this.tripleFreezeTimer > 0) {
      this.tripleFreezeCharges -= 1;
      if (this.tripleFreezeCharges <= 0) {
        this.tripleFreezeTimer = 0;
      }
      this.sfx.playTripleFreezeWave();
      this.vfx.spawnTripleFreezeWave(muzzle, dir, 48);

      const hits = this.aliens.findTripleFreezeTargets(origin, dir, 64);
      let newlyFrozenTotal = 0;
      for (const a of hits) {
        const dur = a.spec.kind === 'turret' ? 5.2 : 4.6;
        if (a.freeze(dur)) {
          newlyFrozenTotal += 1;
          this.aliensFrozenCount += 1;
        }
        this.vfx.spawnBurst(a.aimCenter, '#8ffcff', 14, 7.5, 4);
      }

      // Triple Freeze Wave can ALSO stun Level 4 Boss, BOTH Twin Mini-Bosses, or Galaxy Emperor!
      if (this.boss && this.boss.isWeakSpotOpen && this.boss.checkFreezeRayHit(origin, dir, this.activeControllerPos, 80)) {
        if (this.boss.freezeStun(4.4)) {
          this.bossStunsCount += 1;
          newlyFrozenTotal += 1;
          this.sfx.playBossFreezeStun();
          this.vfx.spawnRingWave(this.boss.aimCenter, '#2cf4ff', 10);
          this.vfx.spawnBurst(this.boss.aimCenter, '#8ffcff', 28, 10, 4);
        }
      }
      if (this.twinBosses && this.twinBosses.active) {
        const twinHits = this.twinBosses.findTripleFreezeTargets(origin, dir, this.activeControllerPos, 74);
        let twinsFrozenNow = 0;
        for (const u of twinHits) {
          if (u.weakSpotTimer > 0 && this.twinBosses.freezeUnit(u, 4.4)) {
            this.bossStunsCount += 1;
            twinsFrozenNow += 1;
            newlyFrozenTotal += 1;
            this.vfx.spawnRingWave(u.aimCenter, '#2cf4ff', 8.5);
            this.vfx.spawnBurst(u.aimCenter, '#8ffcff', 22, 9, 4);
          }
        }
        if (twinsFrozenNow > 0) {
          this.sfx.playBossFreezeStun();
          this.hud.showBanner(
            twinsFrozenNow >= 2 ? 'BOTH MINI-BOSSES FROZEN! ❄❄❄' : `MINI-BOSS FROZEN! ❄ STUN x${this.bossStunsCount}`,
            'Pushed back in solid neon ice — DASH AHEAD!',
            'good',
            2000,
          );
          return;
        }
      }
      if (this.emperorBoss && this.emperorBoss.active && this.emperorBoss.isWeakSpotOpen && this.emperorBoss.checkFreezeRayHit(origin, dir, this.activeControllerPos, 90)) {
        if (this.emperorBoss.freezeStun(4.8)) {
          this.bossStunsCount += 1;
          this.sfx.playBossFreezeStun();
          this.vfx.spawnRingWave(this.emperorBoss.aimCenter, '#ffe047', 12);
          this.vfx.spawnBurst(this.emperorBoss.aimCenter, '#8ffcff', 32, 11, 4);
          this.hud.showBanner(
            `👑 EMPEROR FROZEN! ❄ STUN x${this.bossStunsCount}`,
            'Galaxy Emperor iced solid — ROAR TO THE GOLDEN ROCKET!',
            'good',
            2200,
          );
          return;
        }
      }

      if (newlyFrozenTotal > 0) {
        this.sfx.playAlienFrozen();
        this.hud.showBanner(
          `TRIPLE WAVE FROZE ${newlyFrozenTotal}! ❄❄❄`,
          `${this.tripleFreezeCharges} Triple Freeze shots left!`,
          'good',
          1700,
        );
      }
      return;
    }

    this.sfx.playFreezeZap();

    const hitAlien = this.aliens.findFreezeTarget(origin, dir, 56);
    if (hitAlien) {
      const targetPoint = hitAlien.aimCenter;
      this.vfx.spawnFreezeBeam(muzzle, targetPoint);
      const dur = hitAlien.spec.kind === 'turret' ? 5.2 : 4.2;
      const newlyFrozen = hitAlien.freeze(dur);
      this.sfx.playAlienFrozen();
      if (newlyFrozen) {
        this.aliensFrozenCount += 1;
        const label =
          hitAlien.spec.kind === 'turret'
            ? 'TURRET ICED SHUT! ❄'
            : hitAlien.spec.kind === 'meteor-drone'
              ? 'METEOR DRONE FROZEN! ❄'
              : hitAlien.spec.kind === 'jelly'
                ? 'JELLY ALIEN FROZEN! ❄'
                : hitAlien.spec.kind === 'drone'
                  ? 'DRONE FROZEN! ❄'
                  : 'ALIEN FROZEN! ❄';
        this.hud.showBanner(
          label,
          hitAlien.spec.kind === 'turret' ? 'Disabled for 5 seconds!' : '4 seconds of solid neon ice!',
          'info',
          1400,
        );
      }
      return;
    }

    // Check Giant Alien Boss Weak-Spot Freeze-Stun (Level 4)!
    if (this.boss && this.boss.checkFreezeRayHit(origin, dir, this.activeControllerPos, 78)) {
      const targetPoint = this.boss.aimCenter;
      this.vfx.spawnFreezeBeam(muzzle, targetPoint);
      if (this.boss.isWeakSpotOpen) {
        if (this.boss.freezeStun(4.2)) {
          this.bossStunsCount += 1;
          this.sfx.playBossFreezeStun();
          this.vfx.spawnRingWave(targetPoint, '#2cf4ff', 10);
          this.vfx.spawnBurst(targetPoint, '#8ffcff', 28, 10, 4);
          this.hud.showBanner(
            `BOSS FROZEN! ❄ STUN x${this.bossStunsCount}`,
            'Giant Boss frozen solid for 4 seconds — DASH AHEAD!',
            'good',
            2000,
          );
        }
      } else {
        this.vfx.spawnBurst(targetPoint, '#b86bff', 12, 6, 4);
        this.hud.showBanner(
          'BOSS ARMOR DEFLECTED!',
          'Wait for the glowing cyan/gold Weak-Spot Core to open!',
          'info',
          1500,
        );
      }
      return;
    }

    // Check Twin Mini-Bosses Weak-Spot Freeze-Stun (Level 10 Phase 1)!
    if (this.twinBosses && this.twinBosses.active) {
      const hitTwin = this.twinBosses.checkFreezeRayHit(origin, dir, this.activeControllerPos, 74);
      if (hitTwin) {
        this.vfx.spawnFreezeBeam(muzzle, hitTwin.aimCenter);
        if (hitTwin.weakSpotTimer > 0) {
          if (this.twinBosses.freezeUnit(hitTwin, 4.2)) {
            this.bossStunsCount += 1;
            this.sfx.playBossFreezeStun();
            this.vfx.spawnRingWave(hitTwin.aimCenter, '#2cf4ff', 8.5);
            this.vfx.spawnBurst(hitTwin.aimCenter, '#8ffcff', 24, 9.5, 4);
            this.hud.showBanner(
              `${hitTwin.name.toUpperCase()} FROZEN! ❄`,
              `Stun x${this.bossStunsCount} — Knocked back for 4s!`,
              'good',
              1900,
            );
          }
        } else {
          this.vfx.spawnBurst(hitTwin.aimCenter, '#b86bff', 12, 6, 4);
          this.hud.showBanner(
            'TWIN ARMOR DEFLECTED!',
            'Wait for a Twin Mini-Boss Weak-Spot Core to glow gold/cyan!',
            'info',
            1500,
          );
        }
        return;
      }
    }

    // Check Galaxy Emperor Weak-Spot Freeze-Stun (Level 10 Phase 2)!
    if (this.emperorBoss && this.emperorBoss.active) {
      if (this.emperorBoss.checkFreezeRayHit(origin, dir, this.activeControllerPos, 90)) {
        const targetPoint = this.emperorBoss.aimCenter;
        this.vfx.spawnFreezeBeam(muzzle, targetPoint);
        if (this.emperorBoss.isWeakSpotOpen) {
          if (this.emperorBoss.freezeStun(4.5)) {
            this.bossStunsCount += 1;
            this.sfx.playBossFreezeStun();
            this.vfx.spawnRingWave(targetPoint, '#ffe047', 12);
            this.vfx.spawnBurst(targetPoint, '#8ffcff', 32, 11, 4);
            this.hud.showBanner(
              `👑 EMPEROR FROZEN! ❄ STUN x${this.bossStunsCount}`,
              'Galaxy Emperor stunned solid — BLAST TO THE GOLDEN ROCKET!',
              'good',
              2100,
            );
          }
        } else {
          this.vfx.spawnBurst(targetPoint, '#ffe047', 12, 6, 4);
          this.hud.showBanner(
            'EMPEROR SHIELD DEFLECTED!',
            'Wait for the Emperor Gold/Cyan Weak-Spot Core to open!',
            'info',
            1500,
          );
        }
        return;
      }
    }

    const farPoint = origin.clone().addScaledVector(dir, 38);
    this.vfx.spawnFreezeBeam(muzzle, farPoint);
  }

  private triggerManualBoost(): void {
    if (this.state !== 'playing') return;
    const activated = this.inRoverMode
      ? this.rover.activateSpeedBoost(2.6, false)
      : this.player.activateSpeedBoost(2.4, false);
    if (activated) {
      this.sfx.playSpeedBoost();
      this.vfx.spawnRingWave(
        this.activeControllerPos.clone().add(new THREE.Vector3(0, 0.8, 0)),
        '#66ff44',
        4.5,
      );
      this.tutorial.notifyBoostActivated();
    }
  }

  private handleHazardHit(
    source: 'alien' | 'laser' | 'crater' | 'turret' | 'meteor' | 'lava',
    alienRef?: ReturnType<AlienManager['aliens']['at']>,
  ): void {
    const invuln = this.inRoverMode ? this.rover.invulnTimer : this.player.invulnTimer;
    const hasShield = this.inRoverMode ? this.rover.hasShield : this.player.hasShield;
    const armor = this.inRoverMode ? this.rover.armorCharges : this.player.armorCharges;
    if (source !== 'crater' && invuln > 0) return;

    // 1. Shield pickup absorbs first!
    if (source !== 'crater' && hasShield) {
      if (this.inRoverMode) {
        this.rover.hasShield = false;
        this.rover.invulnTimer = 1.65;
      } else {
        this.player.hasShield = false;
        this.player.invulnTimer = 1.65;
      }
      this.sfx.playShieldShatter();
      this.vfx.spawnRingWave(
        this.activeControllerPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        '#2cf4ff',
        6.5,
      );
      this.vfx.spawnBurst(
        this.activeControllerPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        '#6efcff',
        18,
        8,
        5,
      );
      if (alienRef) {
        alienRef.knockbackFrom(this.activeControllerPos, 11.5);
      }
      this.hud.showBanner('SHIELD BLOCKED IT! 💠', 'Keep dashing forward!', 'good', 1500);
      return;
    }

    // 2. Shop Armor Plating absorbs hit next with metallic clink & brief invuln!
    if (source !== 'crater' && armor > 0) {
      if (this.inRoverMode) {
        this.rover.armorCharges -= 1;
        this.rover.invulnTimer = 1.5;
      } else {
        this.player.armorCharges -= 1;
        this.player.invulnTimer = 1.5;
      }
      const left = this.inRoverMode ? this.rover.armorCharges : this.player.armorCharges;
      this.sfx.playArmorHit();
      this.vfx.spawnRingWave(
        this.activeControllerPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        '#ffcf33',
        6.2,
      );
      this.vfx.spawnBurst(
        this.activeControllerPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        '#ffe052',
        16,
        8,
        5,
      );
      if (alienRef) {
        alienRef.knockbackFrom(this.activeControllerPos, 11.0);
      }
      this.hud.showBanner(
        `ARMOR BLOCKED HIT! 🛡 (${left} LEFT)`,
        'Recharges at every Checkpoint!',
        'good',
        1550,
      );
      return;
    }

    // 3. Instant friendly checkpoint respawn (recharges Armor!)
    this.sfx.playRespawnBoing();
    this.sfx.stopContinuousLoops();
    this.hud.triggerRespawnFlash();
    this.inRoverMode = this.spawnInRoverAtCheckpoint;
    this.hud.setRoverHudMode(this.inRoverMode);
    if (this.inRoverMode) {
      this.rover.resetTo(this.currentSpawn, this.getTrackHeadingAtZ(this.currentSpawn.z), true);
    } else {
      this.player.resetTo(this.currentSpawn, true);
    }
    this.aliens.pushChasersBackForRespawn(this.currentSpawn.z);
    if (this.boss) {
      this.boss.pushBehindZ(
        this.currentSpawn.z + 24,
        this.level.getApproxFloorY(this.currentSpawn.z + 24),
        this.level.trackCenterXAtZ ? this.level.trackCenterXAtZ(this.currentSpawn.z + 24) : 0,
      );
    }
    if (this.twinBosses && this.emperorBoss) {
      if (this.inRoverMode) {
        this.twinBosses.setActive(false);
        this.emperorBoss.activateAt(
          this.currentSpawn.z + 28,
          this.level.getApproxFloorY(this.currentSpawn.z + 28),
          this.level.trackCenterXAtZ ? this.level.trackCenterXAtZ(this.currentSpawn.z + 28) : 0,
        );
      } else {
        this.emperorBoss.active = false;
        this.emperorBoss.group.visible = false;
        this.emperorBoss.clearHazards();
        this.twinBosses.setActive(true);
        this.twinBosses.pushBehindZ(
          this.currentSpawn.z + 22,
          this.level.getApproxFloorY(this.currentSpawn.z + 22),
          this.level.trackCenterXAtZ ? this.level.trackCenterXAtZ(this.currentSpawn.z + 22) : 0,
        );
      }
    }
    this.respawnFreezeTimer = 0.36;

    const cpName =
      this.activeCheckpointIndex === 0
        ? 'START PAD'
        : `CHECKPOINT ${this.activeCheckpointIndex}`;
    const reasonText =
      source === 'lava'
        ? 'Jump or Jetpack cleanly over pulsing Plasma Pools!'
        : source === 'meteor'
          ? 'Steer around glowing red Meteor Target Rings or use Time-Slow!'
          : source === 'turret'
            ? 'Freeze Laser Turrets [Click / F] or slip past with Invisibility Cloak!'
            : this.inRoverMode
              ? source === 'crater'
                ? 'Hit the glowing ramps at full speed to soar over fissures!'
                : 'Zap chasing drones & bosses with Freeze Ray [Click / F]!'
              : source === 'crater'
                ? 'Watch those glowing craters! Hold Space for Jetpack!'
                : source === 'laser'
                  ? 'Time the laser gate or jetpack over!'
                  : 'Blast aliens & bosses with Freeze Ray [Click / F]!';

    this.hud.showBanner(`BOING! BACK TO ${cpName}`, reasonText, 'warn', 1750);
  }

  private updatePlaying(dt: number): void {
    this.runElapsed += dt;

    // Tick 4 New Power-Up timers!
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.cloakTimer > 0) this.cloakTimer = Math.max(0, this.cloakTimer - dt);
    if (this.tripleFreezeTimer > 0) {
      this.tripleFreezeTimer = Math.max(0, this.tripleFreezeTimer - dt);
      if (this.tripleFreezeTimer <= 0) this.tripleFreezeCharges = 0;
    }
    const wasTimeSlow = this.timeSlowTimer > 0;
    if (this.timeSlowTimer > 0) {
      this.timeSlowTimer = Math.max(0, this.timeSlowTimer - dt);
      if (wasTimeSlow && this.timeSlowTimer <= 0) {
        this.sfx.playTimeSlowEnd();
      }
    }
    const timeScale = this.timeSlowTimer > 0 ? 0.4 : 1.0;
    this.hazardTime += dt * timeScale;

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    }

    const centerXFn = this.level.trackCenterXAtZ ?? (() => 0);
    const craterKillFn = this.level.getCraterKillY ?? ((z: number) => (z < -430 ? -15.5 : -7.5));

    if (this.respawnFreezeTimer > 0) {
      this.respawnFreezeTimer = Math.max(0, this.respawnFreezeTimer - dt);
      if (this.inRoverMode) {
        this.rover.syncCamera(this.camera, dt);
        this.mirror.syncFromPlayer(
          this.rover.position,
          this.rover.eyeHeight,
          this.rover.headingYaw,
          this.rover.pitch,
        );
      } else {
        this.player.syncCamera(this.camera, dt);
        this.mirror.syncFromPlayer(
          this.player.position,
          this.player.eyeHeight,
          this.player.yaw,
          this.player.pitch,
        );
      }
      this.vfx.update(dt);
      return;
    }

    const look = this.input.sample(dt);

    if (this.inRoverMode) {
      const rEvents = this.rover.update(
        dt,
        this.input.moveX,
        this.input.moveZ,
        look.lookX,
        look.lookY,
        this.input.driftHeld,
        this.level.surfaces,
        this.level.obstacles,
        centerXFn,
        this.level.trackHalfWidthAtZ,
        craterKillFn,
        this.simTime,
        this.level.finishBarrierZ,
      );

      if (rEvents.jumped) this.sfx.playJump();
      if (rEvents.launchedOnRamp) {
        this.sfx.playLaunchPad();
        this.vfx.spawnRingWave(
          this.rover.position.clone().add(new THREE.Vector3(0, 0.4, 0)),
          '#ffcf33',
          6.2,
        );
      }
      if (rEvents.hitTurboPad) {
        this.sfx.playTurboPadWhoosh();
        this.vfx.spawnRingWave(
          this.rover.position.clone().add(new THREE.Vector3(0, 0.4, 0)),
          '#66ff44',
          5.8,
        );
      }
      if (rEvents.driftBoostPopped) {
        this.sfx.playDriftTurboPop();
        this.vfx.spawnRingWave(
          this.rover.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
          '#ff2fe6',
          6.0,
        );
        this.hud.showBanner('DRIFT TURBO! 🔥', 'Sweet power-slide boost!', 'good', 1250);
      }
      if (rEvents.drifting) {
        this.vfx.emitDriftSparks(dt, this.rover.position, this.rover.headingYaw, this.rover.driftCharge);
      }
      if (rEvents.hitFinishBarrier && this.simTime - this.lastBarrierBumpTime > 0.6) {
        this.lastBarrierBumpTime = this.simTime;
        this.sfx.playBarrierBump();
        this.vfx.spawnRingWave(
          this.rover.position.clone().add(new THREE.Vector3(0, 1.4, -1.0)),
          '#2cf4ff',
          7.0,
        );
      }

      this.sfx.setJetpackThruster(false);
      this.sfx.setRoverEngine(true, Math.abs(this.rover.forwardSpeed) / 30, rEvents.drifting);

      if (rEvents.fellInFissure) {
        this.handleHazardHit('crater');
        return;
      }
    } else {
      const prevX = this.player.position.x;
      const prevZ = this.player.position.z;
      const prevYaw = this.player.yaw;
      const prevPitch = this.player.pitch;

      const pEvents = this.player.update(
        dt,
        this.input.moveX,
        this.input.moveZ,
        look.lookX,
        look.lookY,
        this.input.jetpackHeld,
        this.level.surfaces,
        this.level.obstacles,
        this.level.trackHalfWidthAtZ,
        this.simTime,
        centerXFn,
        craterKillFn,
        this.level.finishBarrierZ,
      );

      const movedDist = Math.hypot(this.player.position.x - prevX, this.player.position.z - prevZ);
      const lookChangedRad =
        Math.abs(this.player.yaw - prevYaw) + Math.abs(this.player.pitch - prevPitch);
      this.tutorial.update({
        dt,
        movedDist,
        lookChangedRad,
        jumped: pEvents.jumped || pEvents.launchedOnPad,
        jetpackActive: pEvents.jetpackActive,
      });

      if (pEvents.jumped) this.sfx.playJump();
      if (pEvents.launchedOnPad) {
        this.sfx.playLaunchPad();
        this.vfx.spawnRingWave(
          this.player.position.clone().add(new THREE.Vector3(0, 0.3, 0)),
          '#66ff44',
          5.2,
        );
      }
      if (pEvents.hitFinishBarrier && this.simTime - this.lastBarrierBumpTime > 0.6) {
        this.lastBarrierBumpTime = this.simTime;
        this.sfx.playBarrierBump();
        this.vfx.spawnRingWave(
          this.player.position.clone().add(new THREE.Vector3(0, 1.2, -0.8)),
          '#2cf4ff',
          5.5,
        );
      }

      this.sfx.setRoverEngine(false, 0, false);
      this.sfx.setJetpackThruster(pEvents.jetpackActive);
      if (pEvents.jetpackActive) {
        this.vfx.emitJetpackThruster(dt, this.player.position);
      }

      if (pEvents.fellInCrater) {
        this.handleHazardHit('crater');
        return;
      }
    }

    const activePos = this.activeControllerPos;
    const activeHeight = this.inRoverMode ? this.rover.eyeHeight : this.player.eyeHeight;
    const activeRadius = this.inRoverMode ? this.rover.radius : this.player.radius;

    // Level hazards & moving elements use hazardTime (slowed to 40% during Time-Slow Orb!)
    this.level.update(this.hazardTime, dt * timeScale);

    // Conveyor Belts push force (Levels 8 & 10!)
    if (this.level.conveyorBelts) {
      const grounded = this.inRoverMode ? this.rover.grounded : this.player.grounded;
      if (grounded) {
        for (const belt of this.level.conveyorBelts) {
          if (
            activePos.x >= belt.minX - 0.3 &&
            activePos.x <= belt.maxX + 0.3 &&
            activePos.z >= belt.minZ - 0.3 &&
            activePos.z <= belt.maxZ + 0.3 &&
            Math.abs(activePos.y - belt.y) < 1.15
          ) {
            const cCenterX = centerXFn(activePos.z);
            const cHalfW = this.level.trackHalfWidthAtZ(activePos.z) - activeRadius;
            activePos.x = THREE.MathUtils.clamp(
              activePos.x + belt.pushX * dt,
              cCenterX - cHalfW,
              cCenterX + cHalfW,
            );
            activePos.z = Math.max(
              this.level.finishBarrierZ + activeRadius,
              Math.min(8.5, activePos.z + belt.pushZ * dt),
            );
            if (this.simTime - this.lastConveyorSfxTime > 0.65) {
              this.lastConveyorSfxTime = this.simTime;
              this.sfx.playConveyorWhoosh(belt.isTurboForward);
            }
            if (!this.seenConveyorCoach) {
              this.seenConveyorCoach = true;
              this.hud.showBanner(
                belt.isTurboForward ? 'TURBO CONVEYOR BELT! ⚡' : 'HAZARD CONVEYOR BELT! ⚠',
                'Green belts boost you forward · Amber belts push backward/sideways!',
                belt.isTurboForward ? 'good' : 'warn',
                2100,
              );
            }
            break;
          }
        }
      }
    }

    // Flickering Platforms telegraph tick SFX & contextual coach (Levels 9 & 10!)
    if (this.level.flickerPlatforms && this.level.flickerPlatforms.length > 0) {
      let nearFlickerTelegraph = false;
      let nearAnyFlicker = false;
      for (const fp of this.level.flickerPlatforms) {
        const dZ = Math.abs(activePos.z - fp.mesh.position.z);
        if (dZ < 22) {
          nearAnyFlicker = true;
          if (fp.isTelegraphing) nearFlickerTelegraph = true;
        }
      }
      if (nearFlickerTelegraph && this.simTime - this.lastFlickerTickTime > 0.36) {
        this.lastFlickerTickTime = this.simTime;
        this.sfx.playFlickerTick();
      }
      if (nearAnyFlicker && !this.seenFlickerCoach) {
        this.seenFlickerCoach = true;
        this.hud.showBanner(
          'FLICKERING SKY PLATFORMS! ✨',
          'Platforms blink amber before vanishing for 1.5s — Time-Slow slows them!',
          'info',
          2200,
        );
      }
    }

    // Pulsing Plasma Pools hazard check (Levels 8 & 10!)
    if (this.level.plasmaPools) {
      for (const pool of this.level.plasmaPools) {
        const dXZ = Math.hypot(activePos.x - pool.x, activePos.z - pool.z);
        if (dXZ <= pool.currentRadius + activeRadius * 0.35 && activePos.y < pool.y + 0.92) {
          this.sfx.playLavaSizzle();
          this.handleHazardHit('lava');
          return;
        }
      }
    }

    // Moving Crystal Walls collision (Level 3)
    if (this.level.movingWalls) {
      for (const wall of this.level.movingWalls) {
        wall.resolveCollision(activePos, activeHeight, activeRadius);
      }
    }

    // Spring Bounce Pads (Level 5!)
    if (this.level.bouncePads && this.simTime - this.lastBouncePadTime > 0.4) {
      for (const bp of this.level.bouncePads) {
        const dXZ = Math.hypot(activePos.x - bp.x, activePos.z - bp.z);
        const dY = Math.abs(activePos.y - bp.y);
        if (dXZ <= bp.radius + activeRadius * 0.5 && dY < 1.5) {
          this.lastBouncePadTime = this.simTime;
          if (this.inRoverMode) {
            this.rover.velocity.y = bp.bouncePower;
            this.rover.grounded = false;
          } else {
            this.player.velocity.y = bp.bouncePower;
            if (bp.forwardBoost) {
              this.player.velocity.z = Math.min(this.player.velocity.z, -bp.forwardBoost);
            }
            this.player.grounded = false;
            this.player.jetpackFuel = Math.min(1, this.player.jetpackFuel + 0.45);
          }
          this.sfx.playBouncePadBoing();
          this.vfx.spawnRingWave(new THREE.Vector3(bp.x, bp.y + 0.8, bp.z), '#5effd8', 6.2);
          if (!this.seenBounceCoach) {
            this.seenBounceCoach = true;
            this.hud.showBanner(
              'BOING! SPRING BOUNCE PAD! 🫧',
              'Hold Space in mid-air to glide even further with Jetpack!',
              'good',
              1800,
            );
          }
          break;
        }
      }
    }

    // Color-Coded Warp Portals / Teleporters (Level 7!)
    if (this.level.warpPortals && this.simTime - this.lastWarpTime > 0.9) {
      for (const portal of this.level.warpPortals) {
        const dXZ = Math.hypot(activePos.x - portal.position.x, activePos.z - portal.position.z);
        const dY = Math.abs(activePos.y - portal.position.y);
        if (dXZ <= portal.radius && dY < 2.8) {
          this.lastWarpTime = this.simTime;
          if (this.inRoverMode) {
            this.rover.position.copy(portal.targetPosition);
            if (portal.targetYaw !== undefined) this.rover.headingYaw = portal.targetYaw;
          } else {
            this.player.position.copy(portal.targetPosition);
            this.player.velocity.y = Math.max(0, this.player.velocity.y);
            if (portal.targetYaw !== undefined) this.player.yaw = portal.targetYaw;
          }
          this.sfx.playWarpWhoosh();
          this.hud.triggerRespawnFlash();
          this.vfx.spawnRingWave(portal.targetPosition.clone().add(new THREE.Vector3(0, 1.5, 0)), portal.color, 7.5);
          this.vfx.spawnBurst(portal.targetPosition.clone().add(new THREE.Vector3(0, 1.5, 0)), portal.color, 20, 9, 3);
          this.hud.showBanner(
            `${portal.label} TELEPORT! 🌀`,
            this.seenWarpCoach ? 'Warped cleanly across the station!' : 'Matched color portals warp you across chasms!',
            'info',
            1800,
          );
          this.seenWarpCoach = true;
          break;
        }
      }
    }

    // Breakable Neon Barricades (Levels 6 & 7!)
    if (this.level.breakableBarricades) {
      for (const bar of this.level.breakableBarricades) {
        if (bar.broken) continue;
        if (
          Math.abs(activePos.z - bar.z) < activeRadius + 0.65 &&
          Math.abs(activePos.x - bar.x) < bar.halfW + activeRadius * 0.6 &&
          activePos.y < bar.y + bar.height
        ) {
          const canSmash = this.inRoverMode
            ? this.rover.speedBoostTimer > 0 || this.rover.isDrifting || this.rover.forwardSpeed >= 24
            : this.player.speedBoostTimer > 0;
          if (canSmash) {
            bar.smash();
            this.cameraShake = Math.max(this.cameraShake, 0.35);
            this.sfx.playBarricadeSmash();
            this.vfx.spawnBurst(
              new THREE.Vector3(bar.x, bar.y + 1.4, bar.z),
              '#ffbe2e',
              26,
              11,
              8,
            );
            this.vfx.spawnRingWave(new THREE.Vector3(bar.x, bar.y + 1.0, bar.z), '#ff3de8', 6.5);
            // Bonus +3 Coins for smashing a barricade!
            this.runCoinsCollected += 3;
            this.progress = addCoinsInProgress(3);
            this.hud.showBanner('BARRICADE SMASH! 💥 +3 🪙', 'Turbo power smashed right through!', 'good', 1350);
          } else {
            // Smooth bounce back if hitting slowly without boost
            if (this.inRoverMode) {
              this.rover.position.z = bar.z + activeRadius + 0.7;
              this.rover.forwardSpeed = Math.min(this.rover.forwardSpeed, 4);
            } else {
              this.player.position.z = bar.z + activeRadius + 0.7;
              this.player.velocity.z = Math.max(0, this.player.velocity.z);
            }
            this.sfx.playBarrierBump();
            this.hud.showBanner(
              'SMASH BARRICADES WITH BOOST! ⚡',
              'Hit Turbo Boost [B], Drift Boost, or steer around!',
              'info',
              1400,
            );
          }
        }
      }
    }

    // Jetpack Recharge Pads (Level 3 Vertical Crystal Shaft)
    if (!this.inRoverMode && this.level.rechargePads) {
      for (const pad of this.level.rechargePads) {
        const dXZ = Math.hypot(activePos.x - pad.x, activePos.z - pad.z);
        const dY = Math.abs(activePos.y - pad.y);
        if (dXZ <= pad.radius && dY < 1.6) {
          if (this.player.jetpackFuel < 0.96 && this.simTime - this.lastRechargeChimeTime > 0.6) {
            this.lastRechargeChimeTime = this.simTime;
            this.sfx.playCrystalChime();
            this.vfx.spawnRingWave(new THREE.Vector3(pad.x, pad.y + 0.35, pad.z), '#ffe052', 4.2);
          }
          this.player.jetpackFuel = 1.0;
        }
      }
    }

    for (const gate of this.level.laserGates) {
      if (gate.checkHit(activePos, activeHeight, activeRadius)) {
        this.handleHazardHit('laser');
        return;
      }
    }

    const alienRes = this.aliens.update(
      dt,
      this.hazardTime,
      activePos,
      this.level.getApproxFloorY,
      this.level.trackHalfWidthAtZ,
      centerXFn,
      this.level.obstacles,
      this.level.goalPosition.z,
      timeScale,
      this.cloakTimer > 0,
    );

    if (alienRes.unfrozeCount > 0) {
      this.sfx.playAlienUnfreeze();
    }
    if (alienRes.turretFiredNow) {
      this.sfx.playTurretFire();
    }
    if (alienRes.meteorDroppedNow) {
      this.sfx.playMeteorWhistle();
      if (!this.seenMeteorCoach) {
        this.seenMeteorCoach = true;
        this.hud.showBanner(
          'METEOR DRONE DROP! ☄️',
          'Steer around glowing red target rings or freeze the drone!',
          'warn',
          1900,
        );
      }
    }
    if (alienRes.meteorImpactedPositions.length > 0) {
      this.sfx.playMeteorImpact();
      this.cameraShake = Math.max(this.cameraShake, 0.42);
      for (const imp of alienRes.meteorImpactedPositions) {
        this.vfx.spawnRingWave(imp.clone().add(new THREE.Vector3(0, 0.3, 0)), '#ff6e26', 6.8);
        this.vfx.spawnBurst(imp.clone().add(new THREE.Vector3(0, 0.8, 0)), '#ffbe2e', 18, 9.5, 9);
      }
    }
    if (alienRes.spotlightTriggeredNow) {
      this.sfx.playSpotlightAlert();
      this.hud.showBanner(
        'SPOTTED BY PATROL! 🚨',
        'Hide behind pillars, use Cloak, or blast with Freeze Ray!',
        'warn',
        1600,
      );
    }

    if (alienRes.hitByProjectile) {
      this.handleHazardHit('turret');
      return;
    }
    if (alienRes.hitByMeteor) {
      this.handleHazardHit('meteor');
      return;
    }
    if (alienRes.caughtPlayer && alienRes.caughtByAlien) {
      this.handleHazardHit('alien', alienRes.caughtByAlien);
      return;
    }

    this.dangerAmount = THREE.MathUtils.clamp((17 - alienRes.closestDangerDist) / 13, 0, 1);

    // Hybrid Levels (4, 5, 7): Phase 1 -> Phase 2 Rover Hangar seamless transition!
    if (
      this.level.mode === 'hybrid' &&
      !this.inRoverMode &&
      this.level.roverHangarZ !== undefined &&
      activePos.z <= this.level.roverHangarZ + 1.8
    ) {
      this.inRoverMode = true;
      this.spawnInRoverAtCheckpoint = true;
      const hangarSpawn =
        this.level.roverHangarSpawn ?? new THREE.Vector3(0, 0.1, this.level.roverHangarZ - 4);
      const keepShield = this.player.hasShield;
      this.rover.resetTo(hangarSpawn, this.getTrackHeadingAtZ(hangarSpawn.z), false);
      this.rover.hasShield = keepShield;
      this.rover.forwardSpeed = 16;
      if (this.level.parkedRoverMesh) this.level.parkedRoverMesh.visible = false;
      this.hud.setRoverHudMode(true);
      this.hud.setPointerLockHint(this.input.isPointerLocked, this.input.touchUiEnabled, true);
      this.sfx.playRoverEngage();
      this.vfx.spawnRingWave(hangarSpawn.clone().add(new THREE.Vector3(0, 1.0, 0)), '#66ff44', 9);

      // Level 10 Phase 1 -> Phase 2 Boss Hand-Off: Retire Twin Mini-Bosses & Awaken Galaxy Emperor!
      if (this.twinBosses && this.emperorBoss) {
        this.twinBosses.setActive(false);
        this.emperorBoss.activateAt(hangarSpawn.z + 28, hangarSpawn.y, 0);
        this.sfx.playEmperorFanfare();
        this.hud.showBanner(
          '👑 GALAXY EMPEROR AWAKENS! 🚙🔥',
          'Outrun Shockwaves & Meteors · Freeze the Emperor Core & reach the Golden Rocket!',
          'warn',
          3600,
        );
      } else {
        this.hud.showBanner(
          'MOON ROVER ENGAGED! 🚙🔥',
          this.input.touchUiEnabled
            ? 'Push Stick UP to Drive · Hold DRIFT on curves!'
            : 'SHIFT+A/D to Drift · W/S Drive & Reverse · Space Jump!',
          'good',
          3200,
        );
      }
    }

    // Giant Alien Boss (Level 4), Twin Mini-Bosses (Level 10 P1), & Galaxy Emperor (Level 10 P2)!
    let bossDistBehind = Infinity;
    if (this.boss) {
      const bossRes = this.boss.update(
        dt * timeScale,
        this.hazardTime,
        this.activeControllerPos,
        this.inRoverMode,
        this.level.getApproxFloorY,
        centerXFn,
        this.level.goalPosition.z,
      );
      bossDistBehind = bossRes.distBehind;
      this.dangerAmount = Math.max(this.dangerAmount, bossRes.dangerAmount);

      if (bossRes.stompNow) this.sfx.playBossStomp();
      if (bossRes.shockwaveSpawnedNow) {
        this.sfx.playShockwaveBoom();
      }
      if (bossRes.weakSpotOpenedNow) {
        this.sfx.playBossWeakSpotAlert();
        this.hud.showBanner(
          'BOSS CORE OPEN! ❄ FREEZE IT!',
          this.input.touchUiEnabled
            ? 'Tap FREEZE now to stun the Giant Boss!'
            : 'Click or press F now to freeze-stun the Giant Boss!',
          'warn',
          2200,
        );
      }
      if (bossRes.unfrozeNow) {
        this.sfx.playAlienUnfreeze();
      }
      if (bossRes.caughtPlayer || bossRes.hitByShockwave) {
        this.handleHazardHit('alien');
        return;
      }
    }

    if (this.twinBosses && this.twinBosses.active) {
      const twinRes = this.twinBosses.update(
        dt * timeScale,
        this.hazardTime,
        this.activeControllerPos,
        this.level.getApproxFloorY,
        centerXFn,
      );
      bossDistBehind = Math.min(bossDistBehind, twinRes.distBehind);
      this.dangerAmount = Math.max(this.dangerAmount, twinRes.dangerAmount);

      if (twinRes.roarNow) this.sfx.playTwinMiniBossRoar();
      if (twinRes.attackSpawnedNow) this.sfx.playShockwaveBoom();
      if (twinRes.meteorImpactedPositions.length > 0) {
        this.sfx.playMeteorImpact();
        this.cameraShake = Math.max(this.cameraShake, 0.36);
        for (const imp of twinRes.meteorImpactedPositions) {
          this.vfx.spawnRingWave(imp.clone().add(new THREE.Vector3(0, 0.3, 0)), '#2cf4ff', 6.4);
          this.vfx.spawnBurst(imp.clone().add(new THREE.Vector3(0, 0.8, 0)), '#ffe047', 16, 9, 8);
        }
      }
      if (twinRes.weakSpotOpenedNow) {
        this.sfx.playBossWeakSpotAlert();
        if (!this.seenTwinBossCoach) {
          this.seenTwinBossCoach = true;
          this.hud.showBanner(
            'TWIN MINI-BOSS CORE OPEN! ❄',
            this.input.touchUiEnabled
              ? 'Tap FREEZE now to ice-stun Crimson Warden or Cobalt Mech!'
              : 'Click or press F now to ice-stun Crimson Warden or Cobalt Mech!',
            'warn',
            2200,
          );
        }
      }
      if (twinRes.unfrozeNow) this.sfx.playAlienUnfreeze();
      if (twinRes.caughtPlayer || twinRes.hitByHazard) {
        this.handleHazardHit('alien');
        return;
      }
    }

    if (this.emperorBoss && this.emperorBoss.active) {
      const empRes = this.emperorBoss.update(
        dt * timeScale,
        this.hazardTime,
        this.activeControllerPos,
        this.level.getApproxFloorY,
        centerXFn,
        this.level.goalPosition.z,
      );
      bossDistBehind = Math.min(bossDistBehind, empRes.distBehind);
      this.dangerAmount = Math.max(this.dangerAmount, empRes.dangerAmount);

      if (empRes.stompNow) this.sfx.playEmperorStomp();
      if (empRes.shockwaveSpawnedNow) this.sfx.playShockwaveBoom();
      if (empRes.meteorDroppedNow) this.sfx.playMeteorWhistle();
      if (empRes.meteorImpactedPositions.length > 0) {
        this.sfx.playMeteorImpact();
        this.cameraShake = Math.max(this.cameraShake, 0.45);
        for (const imp of empRes.meteorImpactedPositions) {
          this.vfx.spawnRingWave(imp.clone().add(new THREE.Vector3(0, 0.3, 0)), '#ff3de8', 7.2);
          this.vfx.spawnBurst(imp.clone().add(new THREE.Vector3(0, 0.8, 0)), '#ffe047', 20, 10, 8);
        }
      }
      if (empRes.weakSpotOpenedNow) {
        this.sfx.playBossWeakSpotAlert();
        if (!this.seenEmperorCoach) {
          this.seenEmperorCoach = true;
          this.hud.showBanner(
            '👑 EMPEROR CORE OPEN! ❄ FREEZE IT!',
            this.input.touchUiEnabled
              ? 'Tap FREEZE now to stun the Galaxy Emperor!'
              : 'Click or press F now to stun the Galaxy Emperor!',
            'warn',
            2300,
          );
        }
      }
      if (empRes.unfrozeNow) this.sfx.playAlienUnfreeze();
      if (empRes.caughtPlayer || empRes.hitByShockwave) {
        this.handleHazardHit('alien');
        return;
      }
    }

    if (
      alienRes.closestDroneBehindDist < 16 &&
      this.simTime - this.lastDroneBuzzTime > 1.5
    ) {
      this.lastDroneBuzzTime = this.simTime;
      this.sfx.playDroneBuzz();
    } else if (
      alienRes.closestChaserBehindDist < 12.5 &&
      this.simTime - this.lastWarningBoopTime > 1.35
    ) {
      this.lastWarningBoopTime = this.simTime;
      this.sfx.playAlienWarningBoop();
    }

    // Pickups: Moon Stars, Gold Coins & 6 Power-Ups (with Star Magnet pull!)
    const pUpRes = this.pickups.update(this.simTime, activePos, dt, this.magnetTimer > 0);
    for (const pos of pUpRes.starsCollectedNow) {
      this.sfx.playStarSparkle();
      this.vfx.spawnBurst(pos, '#ffe047', 12, 6, 4);
    }
    if (pUpRes.coinsCollectedNow.length > 0) {
      let gained = 0;
      for (const coin of pUpRes.coinsCollectedNow) {
        gained += coin.value;
        this.vfx.spawnBurst(coin.position, '#ffd633', 9, 5.5, 4);
      }
      this.runCoinsCollected += gained;
      this.progress = addCoinsInProgress(gained);
      this.sfx.playCoinSparkle();
    }
    for (const pu of pUpRes.powerUpsCollectedNow) {
      this.grantPowerUp(pu.kind, pu.position);
    }

    // Checkpoints (also recharge Armor Plating!)
    for (const cp of this.level.checkpoints) {
      if (!cp.reached && activePos.z <= cp.z + 1.4) {
        cp.reached = true;
        cp.setActivated(true);
        this.activeCheckpointIndex = cp.index;
        this.currentSpawn.copy(cp.spawnPos);
        this.spawnInRoverAtCheckpoint = cp.spawnInRover ?? this.inRoverMode;
        this.player.armorCharges = this.player.maxArmorCharges;
        this.rover.armorCharges = this.rover.maxArmorCharges;
        this.sfx.playCheckpoint();
        this.vfx.spawnBurst(
          new THREE.Vector3(cp.spawnPos.x, cp.spawnPos.y + 3.2, cp.z),
          '#66ff44',
          24,
          9,
          6,
          true,
        );
        this.hud.showBanner(
          `${cp.label} REACHED! ✓`,
          this.player.maxArmorCharges > 0
            ? 'Progress saved · Armor recharged!'
            : 'Progress saved · Keep escaping!',
          'good',
          2000,
        );
      }
    }

    const activeZone =
      this.level.zones.find(
        (z) => activePos.z <= z.startZ && activePos.z >= z.endZ,
      ) ?? this.level.zones[this.level.zones.length - 1];
    if (activeZone.name !== this.lastZoneName) {
      this.lastZoneName = activeZone.name;
      if (activeZone.bannerTitle) {
        this.hud.showBanner(
          activeZone.bannerTitle,
          activeZone.bannerSub ?? '',
          activeZone.bannerVariant ?? 'info',
          2200,
        );
      }
    }

    // Goal finish pad check (reliable even at full Rover turbo speed, backed by Solid End Barrier!)
    const goalDist = Math.hypot(
      activePos.x - this.level.goalPosition.x,
      activePos.z - this.level.goalPosition.z,
    );
    const passedFinishLine =
      activePos.z <= this.level.goalPosition.z + 2.5 &&
      Math.abs(activePos.x - this.level.goalPosition.x) <=
        this.level.trackHalfWidthAtZ(this.level.goalPosition.z) + 2;
    if (
      (goalDist <= this.level.goalRadius || passedFinishLine) &&
      activePos.y <= this.level.goalPosition.y + 7.5
    ) {
      this.triggerVictory();
      return;
    }

    if (this.inRoverMode) {
      this.rover.syncCamera(this.camera, dt);
      this.mirror.syncFromPlayer(
        this.rover.position,
        this.rover.eyeHeight,
        this.rover.headingYaw,
        this.rover.pitch,
      );
    } else {
      this.player.syncCamera(this.camera, dt);
      this.mirror.syncFromPlayer(
        this.player.position,
        this.player.eyeHeight,
        this.player.yaw,
        this.player.pitch,
      );
    }
    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.85;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.65;
    }

    this.environment.update(this.simTime, activePos.z);
    this.vfx.update(dt);

    const camOrigin = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    this.camera.getWorldPosition(camOrigin);
    this.camera.getWorldDirection(camDir);
    const bossLocked =
      (this.boss !== null &&
        this.boss.isWeakSpotOpen &&
        this.boss.checkFreezeRayHit(camOrigin, camDir, this.activeControllerPos, 78)) ||
      (this.twinBosses !== null &&
        this.twinBosses.active &&
        this.twinBosses.anyWeakSpotOpen &&
        this.twinBosses.checkFreezeRayHit(camOrigin, camDir, this.activeControllerPos, 74) !== null) ||
      (this.emperorBoss !== null &&
        this.emperorBoss.active &&
        this.emperorBoss.isWeakSpotOpen &&
        this.emperorBoss.checkFreezeRayHit(camOrigin, camDir, this.activeControllerPos, 90));
    const targetLocked =
      bossLocked || this.aliens.findFreezeTarget(camOrigin, camDir, 54) !== null;

    const progress = THREE.MathUtils.clamp(-activePos.z / this.level.totalLength, 0, 1);
    const nearestThreatBehind = Math.min(alienRes.closestChaserBehindDist, bossDistBehind);
    const anyBossOpen =
      Boolean(this.boss && this.boss.isWeakSpotOpen) ||
      Boolean(this.twinBosses && this.twinBosses.active && this.twinBosses.anyWeakSpotOpen) ||
      Boolean(this.emperorBoss && this.emperorBoss.active && this.emperorBoss.isWeakSpotOpen);
    const anyBossPresent =
      Boolean(this.boss && this.boss.active) ||
      Boolean(this.twinBosses && this.twinBosses.active) ||
      Boolean(this.emperorBoss && this.emperorBoss.active);
    const chaserAlertText = anyBossOpen
      ? 'CORE OPEN! ❄'
      : nearestThreatBehind < 14
        ? this.emperorBoss && this.emperorBoss.active
          ? 'EMPEROR CLOSE!'
          : this.twinBosses && this.twinBosses.active
            ? 'TWINS CLOSE!'
            : this.boss
              ? 'BOSS CLOSE!'
              : this.inRoverMode
                ? 'DRONE CLOSE!'
                : 'ALIEN CLOSE!'
        : nearestThreatBehind < 30
          ? `${Math.round(nearestThreatBehind)}m BEHIND`
          : 'CLEAR';

    let bossLabel = 'GIANT BOSS';
    if (this.emperorBoss && this.emperorBoss.active) bossLabel = '👑 GALAXY EMPEROR';
    else if (this.twinBosses && this.twinBosses.active) bossLabel = '⚔ TWIN MINI-BOSSES';

    const bossFrozenNow =
      Boolean(this.boss && this.boss.isFrozen) ||
      Boolean(this.emperorBoss && this.emperorBoss.isFrozen) ||
      Boolean(this.twinBosses && this.twinBosses.active && this.twinBosses.frozenCount > 0);

    this.hud.update({
      levelNumber: this.activeLevelNumber,
      elapsedSec: this.runElapsed,
      stars: this.pickups.collectedStarsCount,
      totalStars: this.pickups.totalStars,
      coins: this.progress.coins,
      aliensFrozen: this.aliensFrozenCount,
      jetpackFuel: this.player.jetpackFuel,
      freezeCooldown: this.inRoverMode ? this.rover.freezeCooldown : this.player.freezeCooldown,
      hasShield: this.inRoverMode ? this.rover.hasShield : this.player.hasShield,
      armorCharges: this.inRoverMode ? this.rover.armorCharges : this.player.armorCharges,
      maxArmorCharges: this.inRoverMode ? this.rover.maxArmorCharges : this.player.maxArmorCharges,
      speedBoostTimer: this.inRoverMode ? this.rover.speedBoostTimer : this.player.speedBoostTimer,
      manualBoostCooldown: this.inRoverMode
        ? this.rover.manualBoostCooldown
        : this.player.manualBoostCooldown,
      magnetTimer: this.magnetTimer,
      magnetMax: MAGNET_DURATION,
      timeSlowTimer: this.timeSlowTimer,
      timeSlowMax: TIMESLOW_DURATION,
      cloakTimer: this.cloakTimer,
      cloakMax: CLOAK_DURATION,
      tripleFreezeTimer: this.tripleFreezeTimer,
      tripleFreezeCharges: this.tripleFreezeCharges,
      distanceRemaining: Math.max(0, this.level.totalLength + activePos.z),
      goalLabel: this.level.goalLabel ?? 'ESCAPE PAD',
      progress,
      zoneLabel: activeZone.name,
      dangerAmount: this.dangerAmount,
      chaserAlertText,
      targetLocked,
      touchUiEnabled: this.input.touchUiEnabled,
      roverMode: this.inRoverMode,
      roverSpeedKmh: this.rover.speedKmh,
      roverReverse: this.rover.isReversing,
      roverDriftCharge: this.rover.driftCharge,
      roverDrifting: this.rover.isDrifting,
      bossActive: anyBossPresent,
      bossWeakSpotOpen: anyBossOpen,
      bossFrozen: bossFrozenNow,
      bossStuns: this.bossStunsCount,
      bossLabel,
    });
  }

  private updateTitleCamera(dt: number): void {
    this.level.update(this.simTime, dt);
    const sweepZ = -32 - Math.sin(this.simTime * 0.25) * 28;
    const centerX = this.level.trackCenterXAtZ ? this.level.trackCenterXAtZ(sweepZ) : 0;
    const sweepX = centerX + Math.sin(this.simTime * 0.45) * 12;
    const floorY = this.level.getApproxFloorY(sweepZ);
    this.camera.position.set(sweepX, floorY + 8.5 + Math.sin(this.simTime * 0.7) * 1.4, sweepZ + 22);
    this.camera.lookAt(centerX, floorY + 2.2, sweepZ - 34);
    this.environment.update(this.simTime, this.camera.position.z);
  }

  private updateVictoryCamera(dt: number): void {
    this.victoryElapsed += dt;
    this.level.update(this.simTime, dt);
    this.level.onVictoryAnimate?.(this.simTime, dt, this.victoryElapsed);
    this.vfx.emitVictoryFireworks(dt, this.level.goalPosition);
    this.vfx.update(dt);

    // Keep celebratory orbit camera cleanly inside/in front of the solid End-of-Level Barrier!
    const orbitAngle = Math.sin(this.simTime * 0.42) * 0.9;
    const radius = 15;
    const camZ = Math.max(
      this.level.finishBarrierZ + 2.2,
      this.level.goalPosition.z + Math.cos(orbitAngle) * radius + 4,
    );
    this.camera.position.set(
      this.level.goalPosition.x + Math.sin(orbitAngle) * radius,
      this.level.goalPosition.y + 8.2,
      camZ,
    );
    this.camera.lookAt(
      this.level.goalPosition.x,
      this.level.goalPosition.y + 5.2,
      this.level.goalPosition.z - 3,
    );
    this.environment.update(this.simTime, this.level.goalPosition.z);
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.state !== 'paused') {
      this.simTime += dt;
    }

    if (this.state === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.state === 'playing') {
      this.updatePlaying(dt);
    } else if (this.state === 'victory') {
      this.updateVictoryCamera(dt);
    }

    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    this.renderer.render(this.scene, this.camera);

    if (this.state === 'playing' || this.state === 'paused') {
      this.mirror.render(
        this.renderer,
        this.scene,
        this.hud.rearMirrorWindow,
        this.dangerAmount,
        this.simTime,
      );
    }
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private exposeVerificationApi(): void {
    const api = {
      getSnapshot: (): GameDebugSnapshot => {
        const r = this.hud.rearMirrorWindow.getBoundingClientRect();
        const pos = this.activeControllerPos;
        return {
          state: this.state,
          levelNumber: this.activeLevelNumber,
          levelId: this.level.id,
          roverMode: this.inRoverMode,
          roverSpeedKmh: Number(this.rover.speedKmh.toFixed(1)),
          roverDriftCharge: Number(this.rover.driftCharge.toFixed(2)),
          roverDrifting: this.rover.isDrifting,
          playerPos: {
            x: Number(pos.x.toFixed(2)),
            y: Number(pos.y.toFixed(2)),
            z: Number(pos.z.toFixed(2)),
          },
          finishBarrierZ: Number(this.level.finishBarrierZ.toFixed(2)),
          yaw: Number((this.inRoverMode ? this.rover.yaw : this.player.yaw).toFixed(3)),
          pitch: Number((this.inRoverMode ? this.rover.pitch : this.player.pitch).toFixed(3)),
          jetpackFuel: Number(this.player.jetpackFuel.toFixed(2)),
          hasShield: this.inRoverMode ? this.rover.hasShield : this.player.hasShield,
          armorCharges: this.inRoverMode ? this.rover.armorCharges : this.player.armorCharges,
          maxArmorCharges: this.inRoverMode ? this.rover.maxArmorCharges : this.player.maxArmorCharges,
          speedBoostTimer: Number(
            (this.inRoverMode ? this.rover.speedBoostTimer : this.player.speedBoostTimer).toFixed(2),
          ),
          magnetTimer: Number(this.magnetTimer.toFixed(2)),
          timeSlowTimer: Number(this.timeSlowTimer.toFixed(2)),
          cloakTimer: Number(this.cloakTimer.toFixed(2)),
          tripleFreezeCharges: this.tripleFreezeCharges,
          stars: this.pickups.collectedStarsCount,
          totalStars: this.pickups.totalStars,
          coins: this.progress.coins,
          runCoinsCollected: this.runCoinsCollected,
          aliensFrozen: this.aliensFrozenCount,
          activeMeteors: this.aliens.activeMeteorCount,
          activeBolts: this.aliens.activeBoltCount,
          bossActive:
            Boolean(this.boss && this.boss.active) ||
            Boolean(this.twinBosses && this.twinBosses.active) ||
            Boolean(this.emperorBoss && this.emperorBoss.active),
          bossWeakSpotOpen:
            Boolean(this.boss && this.boss.isWeakSpotOpen) ||
            Boolean(this.twinBosses && this.twinBosses.active && this.twinBosses.anyWeakSpotOpen) ||
            Boolean(this.emperorBoss && this.emperorBoss.active && this.emperorBoss.isWeakSpotOpen),
          bossFrozen:
            Boolean(this.boss && this.boss.isFrozen) ||
            Boolean(this.emperorBoss && this.emperorBoss.isFrozen) ||
            Boolean(this.twinBosses && this.twinBosses.active && this.twinBosses.frozenCount > 0),
          bossStuns: this.bossStunsCount,
          twinBossesActive: Boolean(this.twinBosses && this.twinBosses.active),
          twinBossesFrozenCount: this.twinBosses ? this.twinBosses.frozenCount : 0,
          emperorActive: Boolean(this.emperorBoss && this.emperorBoss.active),
          emperorWeakSpotOpen: Boolean(this.emperorBoss && this.emperorBoss.isWeakSpotOpen),
          emperorFrozen: Boolean(this.emperorBoss && this.emperorBoss.isFrozen),
          checkpointIndex: this.activeCheckpointIndex,
          elapsedSec: Number(this.runElapsed.toFixed(2)),
          touchUiEnabled: this.input.touchUiEnabled,
          muted: this.sfx.muted,
          rearMirrorRect: {
            width: Math.round(r.width),
            height: Math.round(r.height),
            top: Math.round(r.top),
            left: Math.round(r.left),
          },
          tutorial: this.tutorial.getStatus(),
          howToPlayOpen: this.howToPlay.isOpen,
          howToPlayPage: this.howToPlay.currentPage,
          howToPlayMode: this.howToPlay.currentMode,
          progress: this.progress,
        };
      },
      startLevel: (levelNum: LevelNumber) => {
        this.loadLevel(levelNum);
        this.startNewRun(false);
      },
      selectVisor: (visorId: VisorColorId) => {
        this.progress = selectVisorInProgress(visorId);
        applyVisorThemeToDocument(visorId);
        this.hud.refreshTitleScreen(this.progress);
      },
      addCoins: (amount: number) => {
        this.progress = addCoinsInProgress(amount);
        this.hud.refreshTitleScreen(this.progress);
        this.hud.renderShopGrid(this.progress);
      },
      buyUpgrade: (id: UpgradeId) => this.buyUpgrade(id),
      grantPowerUp: (kind: PowerUpKind) => {
        this.grantPowerUp(kind, this.activeControllerPos.clone());
      },
      teleportTo: (x: number, y: number, z: number) => {
        if (this.inRoverMode) {
          this.rover.position.set(x, y, z);
          this.rover.velocity.set(0, 0, 0);
          this.rover.forwardSpeed = 0;
          this.rover.headingYaw = this.getTrackHeadingAtZ(z);
        } else {
          this.player.position.set(x, y, z);
          this.player.velocity.set(0, 0, 0);
        }
      },
      setRoverTurboForQA: (speed = 46) => {
        if (this.inRoverMode) {
          this.rover.speedBoostTimer = 4.0;
          this.rover.forwardSpeed = speed;
        }
      },
      grantShield: () => {
        if (this.inRoverMode) this.rover.hasShield = true;
        else this.player.hasShield = true;
      },
      triggerHazard: (kind: 'alien' | 'laser' | 'crater' | 'turret' | 'meteor') => {
        if (this.inRoverMode) this.rover.invulnTimer = 0;
        else this.player.invulnTimer = 0;
        this.handleHazardHit(kind, this.aliens.aliens[0]);
      },
      aimAtNearestAlien: () => {
        const pos = this.activeControllerPos;
        const eyeH = this.inRoverMode ? this.rover.eyeHeight : this.player.eyeHeight;
        let best = this.aliens.aliens[0];
        let bestD = Infinity;
        for (const a of this.aliens.aliens) {
          if (!a.group.visible) continue;
          const d = a.position.distanceTo(pos);
          if (d < bestD) {
            bestD = d;
            best = a;
          }
        }
        if (best) {
          const target = best.aimCenter;
          const dx = target.x - pos.x;
          const dy = target.y - (pos.y + eyeH);
          const dz = target.z - pos.z;
          const yaw = Math.atan2(-dx, -dz);
          const pitch = Math.atan2(dy, Math.hypot(dx, dz));
          if (this.inRoverMode) {
            this.rover.headingYaw = yaw;
            this.rover.lookOffsetYaw = 0;
            this.rover.pitch = pitch;
            this.rover.syncCamera(this.camera, 0.016);
          } else {
            this.player.yaw = yaw;
            this.player.pitch = pitch;
            this.player.syncCamera(this.camera, 0.016);
          }
        }
      },
      fireFreeze: () => {
        if (this.inRoverMode) this.rover.freezeCooldown = 0;
        else this.player.freezeCooldown = 0;
        this.fireFreezeRay();
      },
      openBossWeakSpotForQA: () => {
        if (this.boss) {
          this.boss.frozenTimer = 0;
          this.boss.weakSpotTimer = 5.0;
        }
        if (this.twinBosses && this.twinBosses.active) {
          this.twinBosses.openWeakSpotsForQA();
        }
        if (this.emperorBoss && this.emperorBoss.active) {
          this.emperorBoss.frozenTimer = 0;
          this.emperorBoss.weakSpotTimer = 5.5;
        }
      },
      completeCurrentLevelForQA: () => {
        this.triggerVictory();
      },
    };
    (window as unknown as { __MOON_DASH__?: typeof api }).__MOON_DASH__ = api;
  }
}
