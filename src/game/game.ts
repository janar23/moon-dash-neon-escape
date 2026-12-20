import * as THREE from 'three';
import { SfxEngine } from '../audio/sfx';
import { AlienManager } from '../entities/aliens';
import { GiantAlienBoss } from '../entities/boss';
import { PickupManager } from '../entities/pickups';
import { VfxManager } from '../entities/vfx';
import { buildNeonSpaceEnvironment, type NeonSpaceEnvironment } from './environment';
import { InputController } from './input';
import { PlayerController } from './player';
import { RoverController } from './rover';
import {
  applyVisorThemeToDocument,
  loadProgress,
  recordLevelWin,
  selectLevelInProgress,
  selectVisorInProgress,
  type GameProgressState,
  type LevelNumber,
  type VisorColorId,
} from './progress';
import { RearViewMirror } from './rearMirror';
import { buildLevelByNumber, disposeLevelObjectTree } from '../levels/index';
import type { BuiltLevel } from '../levels/types';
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
  yaw: number;
  pitch: number;
  jetpackFuel: number;
  hasShield: boolean;
  speedBoostTimer: number;
  stars: number;
  totalStars: number;
  aliensFrozen: number;
  bossActive: boolean;
  bossWeakSpotOpen: boolean;
  bossFrozen: boolean;
  bossStuns: number;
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

  private state: GameState = 'title';
  private simTime = 0;
  private runElapsed = 0;
  private victoryElapsed = 0;
  private aliensFrozenCount = 0;
  private bossStunsCount = 0;
  private activeCheckpointIndex = 0;
  private currentSpawn = new THREE.Vector3();
  private lastZoneName = '';
  private respawnFreezeTimer = 0;
  private lastWarningBoopTime = -10;
  private lastDroneBuzzTime = -10;
  private lastRechargeChimeTime = -10;
  private lastFrameMs = 0;
  private dangerAmount = 0;
  private inRoverMode = false;
  private spawnInRoverAtCheckpoint = false;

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
    });

    this.tutorial = new TutorialCoach({
      onStepComplete: () => this.sfx.playTutorialStepDone(),
      onTutorialComplete: () => {
        this.sfx.playTutorialComplete();
        this.hud.showBanner(
          "YOU'RE READY! GO ESCAPE! 🚀",
          'Grab Shields & Stars and dash to the green Escape Airlock!',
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

    this.pickups = new PickupManager(this.level.starSpawns, this.level.powerUpSpawns);
    this.scene.add(this.pickups.group);

    if (this.level.bossConfig) {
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
      if (this.activeLevelNumber < 4) {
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
    this.runElapsed = 0;
    this.victoryElapsed = 0;
    this.aliensFrozenCount = 0;
    this.bossStunsCount = 0;
    this.activeCheckpointIndex = 0;
    this.currentSpawn.copy(this.level.startSpawn);
    this.lastZoneName = this.level.zones[0].name;
    this.respawnFreezeTimer = 0;
    this.dangerAmount = 0;
    this.inRoverMode = this.level.mode === 'rover';
    this.spawnInRoverAtCheckpoint = this.inRoverMode;
    this.hud.setRoverHudMode(this.inRoverMode);

    for (const cp of this.level.checkpoints) {
      cp.reached = false;
      cp.setActivated(false);
    }

    this.player.resetTo(this.currentSpawn, false);
    this.rover.resetTo(this.currentSpawn, this.getTrackHeadingAtZ(this.currentSpawn.z), false);
    this.aliens.resetAll();
    this.pickups.resetAll();
    this.vfx.clear();
    if (this.boss && this.level.bossConfig) {
      this.boss.reset(this.level.bossConfig.startZ);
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
    if (this.inRoverMode) {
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
        'Follow the neon arrows · Check the Rear Cam!',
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
    if (this.howToPlay.isOpen || this.hud.isLevelsOpen || this.hud.isVisorsOpen) return;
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

    if (this.activeLevelNumber === 4) {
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

  private fireFreezeRay(): void {
    const canFire = this.inRoverMode ? this.rover.canFireFreeze() : this.player.canFireFreeze();
    if (this.state !== 'playing' || !canFire) return;
    if (this.inRoverMode) this.rover.consumeFreezeShot();
    else this.player.consumeFreezeShot();
    this.sfx.playFreezeZap();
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

    const hitAlien = this.aliens.findFreezeTarget(origin, dir, 56);
    if (hitAlien) {
      const targetPoint = hitAlien.aimCenter;
      this.vfx.spawnFreezeBeam(muzzle, targetPoint);
      const newlyFrozen = hitAlien.freeze(4.2);
      this.sfx.playAlienFrozen();
      if (newlyFrozen) {
        this.aliensFrozenCount += 1;
        this.hud.showBanner(
          hitAlien.spec.kind === 'drone' ? 'DRONE FROZEN! ❄' : 'ALIEN FROZEN! ❄',
          '4 seconds of solid neon ice!',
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
    source: 'alien' | 'laser' | 'crater',
    alienRef?: ReturnType<AlienManager['aliens']['at']>,
  ): void {
    const invuln = this.inRoverMode ? this.rover.invulnTimer : this.player.invulnTimer;
    const hasShield = this.inRoverMode ? this.rover.hasShield : this.player.hasShield;
    if (source !== 'crater' && invuln > 0) return;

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
      this.hud.showBanner('SHIELD BLOCKED IT! 🛡', 'Keep dashing forward!', 'good', 1500);
      return;
    }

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
    this.respawnFreezeTimer = 0.36;

    const cpName =
      this.activeCheckpointIndex === 0
        ? 'START PAD'
        : `CHECKPOINT ${this.activeCheckpointIndex}`;
    const reasonText = this.inRoverMode
      ? source === 'crater'
        ? 'Hit the orange ramps at full speed to soar over fissures!'
        : 'Zap chasing drones with Freeze Ray [Click / F]!'
      : source === 'crater'
        ? 'Watch those glowing craters! Hold Space for Jetpack!'
        : source === 'laser'
          ? 'Time the laser gate or jetpack over!'
          : 'Blast aliens with Freeze Ray [Click / F]!';

    this.hud.showBanner(`BOING! BACK TO ${cpName}`, reasonText, 'warn', 1750);
  }

  private updatePlaying(dt: number): void {
    this.runElapsed += dt;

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

    this.level.update(this.simTime, dt);

    // Moving Crystal Walls collision (Level 3)
    if (this.level.movingWalls) {
      for (const wall of this.level.movingWalls) {
        wall.resolveCollision(activePos, activeHeight, activeRadius);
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
      this.simTime,
      activePos,
      this.level.getApproxFloorY,
      this.level.trackHalfWidthAtZ,
      centerXFn,
      this.level.obstacles,
      this.level.goalPosition.z,
    );

    if (alienRes.unfrozeCount > 0) {
      this.sfx.playAlienUnfreeze();
    }
    if (alienRes.spotlightTriggeredNow) {
      this.sfx.playSpotlightAlert();
      this.hud.showBanner(
        'SPOTTED BY PATROL! 🚨',
        'Hide behind crystal pillars or blast with Freeze Ray!',
        'warn',
        1600,
      );
    }

    if (alienRes.caughtPlayer && alienRes.caughtByAlien) {
      this.handleHazardHit('alien', alienRes.caughtByAlien);
      return;
    }

    this.dangerAmount = THREE.MathUtils.clamp((17 - alienRes.closestDangerDist) / 13, 0, 1);

    // Level 4 Phase 1 -> Phase 2 Rover Hangar seamless transition!
    if (
      this.level.mode === 'hybrid' &&
      !this.inRoverMode &&
      this.level.roverHangarZ !== undefined &&
      activePos.z <= this.level.roverHangarZ + 1.8
    ) {
      this.inRoverMode = true;
      this.spawnInRoverAtCheckpoint = true;
      const hangarSpawn = this.level.roverHangarSpawn ?? new THREE.Vector3(0, 0.1, this.level.roverHangarZ - 4);
      const keepShield = this.player.hasShield;
      this.rover.resetTo(hangarSpawn, this.getTrackHeadingAtZ(hangarSpawn.z), false);
      this.rover.hasShield = keepShield;
      this.rover.forwardSpeed = 16;
      if (this.level.parkedRoverMesh) this.level.parkedRoverMesh.visible = false;
      this.hud.setRoverHudMode(true);
      this.hud.setPointerLockHint(this.input.isPointerLocked, this.input.touchUiEnabled, true);
      this.sfx.playRoverEngage();
      this.vfx.spawnRingWave(hangarSpawn.clone().add(new THREE.Vector3(0, 1.0, 0)), '#66ff44', 9);
      this.hud.showBanner(
        'MOON ROVER ENGAGED! 🚙🔥',
        this.input.touchUiEnabled
          ? 'Drift the Launch Bridge & tap FREEZE when Boss Core opens!'
          : 'SHIFT+A/D to Drift · W/S Drive & Reverse · Freeze the Boss!',
        'good',
        3200,
      );
    }

    // Giant Alien Boss AI, Shockwave Slams & Weak-Spot Core (Level 4)!
    let bossDistBehind = Infinity;
    if (this.boss) {
      const bossRes = this.boss.update(
        dt,
        this.simTime,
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

    const pUpRes = this.pickups.update(this.simTime, activePos);
    for (const pos of pUpRes.starsCollectedNow) {
      this.sfx.playStarSparkle();
      this.vfx.spawnBurst(pos, '#ffe047', 12, 6, 4);
    }
    for (const pu of pUpRes.powerUpsCollectedNow) {
      if (pu.kind === 'shield') {
        if (this.inRoverMode) this.rover.hasShield = true;
        else this.player.hasShield = true;
        this.sfx.playShieldPickup();
        this.vfx.spawnRingWave(pu.position, '#2cf4ff', 4.5);
        this.hud.showBanner(
          'NEON SHIELD ACTIVE! 🛡',
          'Blocks one alien bump or laser hit!',
          'good',
          1800,
        );
      } else {
        if (this.inRoverMode) this.rover.activateSpeedBoost(4.2, true);
        else this.player.activateSpeedBoost(4.5, true);
        this.sfx.playSpeedBoost();
        this.vfx.spawnRingWave(pu.position, '#66ff44', 5.0);
        this.tutorial.notifyBoostActivated();
        this.hud.showBanner(
          this.inRoverMode ? 'TURBO CELL BOOST! ⚡' : 'SPEED BOOTS TURBO! ⚡',
          this.inRoverMode ? 'Super rover speed engaged!' : 'Super sprint engaged!',
          'good',
          1800,
        );
      }
    }

    for (const cp of this.level.checkpoints) {
      if (!cp.reached && activePos.z <= cp.z + 1.4) {
        cp.reached = true;
        cp.setActivated(true);
        this.activeCheckpointIndex = cp.index;
        this.currentSpawn.copy(cp.spawnPos);
        this.spawnInRoverAtCheckpoint = cp.spawnInRover ?? this.inRoverMode;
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
          'Progress saved · Keep escaping!',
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

    const goalDist = Math.hypot(
      activePos.x - this.level.goalPosition.x,
      activePos.z - this.level.goalPosition.z,
    );
    if (
      goalDist <= this.level.goalRadius &&
      activePos.y <= this.level.goalPosition.y + 6.5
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
    this.environment.update(this.simTime, activePos.z);
    this.vfx.update(dt);

    const camOrigin = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    this.camera.getWorldPosition(camOrigin);
    this.camera.getWorldDirection(camDir);
    const bossLocked =
      this.boss !== null &&
      this.boss.isWeakSpotOpen &&
      this.boss.checkFreezeRayHit(camOrigin, camDir, this.activeControllerPos, 78);
    const targetLocked =
      bossLocked || this.aliens.findFreezeTarget(camOrigin, camDir, 54) !== null;

    const progress = THREE.MathUtils.clamp(-activePos.z / this.level.totalLength, 0, 1);
    const nearestThreatBehind = Math.min(alienRes.closestChaserBehindDist, bossDistBehind);
    const chaserAlertText =
      this.boss && this.boss.isWeakSpotOpen
        ? 'CORE OPEN! ❄'
        : nearestThreatBehind < 14
          ? this.boss
            ? 'BOSS CLOSE!'
            : this.inRoverMode
              ? 'DRONE CLOSE!'
              : 'ALIEN CLOSE!'
          : nearestThreatBehind < 30
            ? `${Math.round(nearestThreatBehind)}m BEHIND`
            : 'CLEAR';

    this.hud.update({
      levelNumber: this.activeLevelNumber,
      elapsedSec: this.runElapsed,
      stars: this.pickups.collectedStarsCount,
      totalStars: this.pickups.totalStars,
      aliensFrozen: this.aliensFrozenCount,
      jetpackFuel: this.player.jetpackFuel,
      freezeCooldown: this.inRoverMode ? this.rover.freezeCooldown : this.player.freezeCooldown,
      hasShield: this.inRoverMode ? this.rover.hasShield : this.player.hasShield,
      speedBoostTimer: this.inRoverMode ? this.rover.speedBoostTimer : this.player.speedBoostTimer,
      manualBoostCooldown: this.inRoverMode
        ? this.rover.manualBoostCooldown
        : this.player.manualBoostCooldown,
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
      bossActive: Boolean(this.boss && this.boss.active),
      bossWeakSpotOpen: Boolean(this.boss && this.boss.isWeakSpotOpen),
      bossFrozen: Boolean(this.boss && this.boss.isFrozen),
      bossStuns: this.bossStunsCount,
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

    const orbitAngle = this.simTime * 0.45;
    const radius = 16;
    this.camera.position.set(
      this.level.goalPosition.x + Math.sin(orbitAngle) * radius,
      this.level.goalPosition.y + 8.5,
      this.level.goalPosition.z + Math.cos(orbitAngle) * radius + 2,
    );
    this.camera.lookAt(
      this.level.goalPosition.x,
      this.level.goalPosition.y + 5.5,
      this.level.goalPosition.z - 4,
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
          yaw: Number((this.inRoverMode ? this.rover.yaw : this.player.yaw).toFixed(3)),
          pitch: Number((this.inRoverMode ? this.rover.pitch : this.player.pitch).toFixed(3)),
          jetpackFuel: Number(this.player.jetpackFuel.toFixed(2)),
          hasShield: this.inRoverMode ? this.rover.hasShield : this.player.hasShield,
          speedBoostTimer: Number(
            (this.inRoverMode ? this.rover.speedBoostTimer : this.player.speedBoostTimer).toFixed(2),
          ),
          stars: this.pickups.collectedStarsCount,
          totalStars: this.pickups.totalStars,
          aliensFrozen: this.aliensFrozenCount,
          bossActive: Boolean(this.boss && this.boss.active),
          bossWeakSpotOpen: Boolean(this.boss && this.boss.isWeakSpotOpen),
          bossFrozen: Boolean(this.boss && this.boss.isFrozen),
          bossStuns: this.bossStunsCount,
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
      grantShield: () => {
        if (this.inRoverMode) this.rover.hasShield = true;
        else this.player.hasShield = true;
      },
      triggerHazard: (kind: 'alien' | 'laser' | 'crater') => {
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
      },
      completeCurrentLevelForQA: () => {
        this.triggerVictory();
      },
    };
    (window as unknown as { __MOON_DASH__?: typeof api }).__MOON_DASH__ = api;
  }
}
