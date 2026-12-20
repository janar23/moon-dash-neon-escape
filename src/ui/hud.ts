import {
  applyVisorThemeToDocument,
  formatShortTarget,
  formatTime,
  getLevelMeta,
  getMaxPossibleStars,
  getTotalStars,
  getVisorColor,
  isVisorUnlocked,
  LEVEL_METADATA,
  medalIcon,
  medalLabel,
  VISOR_COLORS,
  type GameProgressState,
  type LevelNumber,
  type LevelWinSummary,
  type VisorColorId,
} from '../game/progress';

export { formatTime };

export interface HudSnapshot {
  levelNumber: LevelNumber;
  elapsedSec: number;
  stars: number;
  totalStars: number;
  aliensFrozen: number;
  jetpackFuel: number; // 0..1 (or drift charge 0..1 in rover mode)
  freezeCooldown: number; // 0..0.72
  hasShield: boolean;
  speedBoostTimer: number;
  manualBoostCooldown: number;
  distanceRemaining: number;
  goalLabel: string;
  progress: number; // 0..1
  zoneLabel: string;
  dangerAmount: number; // 0..1
  chaserAlertText: string;
  targetLocked: boolean;
  touchUiEnabled: boolean;
  // Rover mode fields
  roverMode: boolean;
  roverSpeedKmh: number;
  roverReverse: boolean;
  roverDriftCharge: number; // 0..1
  roverDrifting: boolean;
  // Boss HUD fields (Level 4)
  bossActive: boolean;
  bossWeakSpotOpen: boolean;
  bossFrozen: boolean;
  bossStuns: number;
}

export interface HudCallbacks {
  onSelectLevel: (levelNum: LevelNumber) => void;
  onPlayLevel: (levelNum: LevelNumber) => void;
  onSelectVisor: (visorId: VisorColorId) => void;
}

export class HudManager {
  public readonly rearMirrorWindow: HTMLElement;
  private readonly rearMirrorShell: HTMLElement;
  private readonly rearMirrorAlert: HTMLElement;

  private readonly visorLayer: HTMLElement;
  private readonly hudLayer: HTMLElement;
  private readonly titleOverlay: HTMLElement;
  private readonly pauseOverlay: HTMLElement;
  private readonly victoryOverlay: HTMLElement;
  private readonly levelsOverlay: HTMLElement;
  private readonly visorsOverlay: HTMLElement;

  private readonly roverCockpitFrame: HTMLElement;
  private readonly roverSpeedReadout: HTMLElement;
  private readonly roverGearPill: HTMLElement;
  private readonly driftGlow: HTMLElement;
  private readonly primaryMeterLabel: HTMLElement;

  private readonly bossHudPill: HTMLElement;
  private readonly bossHudText: HTMLElement;
  private readonly bossStunCounter: HTMLElement;

  private readonly timerEl: HTMLElement;
  private readonly starsEl: HTMLElement;
  private readonly frozenEl: HTMLElement;
  private readonly medalTargetIcon: HTMLElement;
  private readonly medalTargetTime: HTMLElement;
  private readonly zoneEl: HTMLElement;
  private readonly distanceEl: HTMLElement;
  private readonly progressFill: HTMLElement;
  private readonly progressMarkers: HTMLElement;

  private readonly jetpackPct: HTMLElement;
  private readonly jetpackFill: HTMLElement;
  private readonly freezeState: HTMLElement;
  private readonly freezeFill: HTMLElement;

  private readonly badgeShield: HTMLElement;
  private readonly badgeSpeed: HTMLElement;
  private readonly badgeSpeedText: HTMLElement;

  private readonly dangerGlow: HTMLElement;
  private readonly shieldGlow: HTMLElement;
  private readonly speedGlow: HTMLElement;
  private readonly respawnFlash: HTMLElement;
  private readonly crosshair: HTMLElement;
  private readonly lookHint: HTMLElement;

  private readonly bannerToast: HTMLElement;
  private readonly bannerTitle: HTMLElement;
  private readonly bannerSub: HTMLElement;

  private readonly touchToggleBtn: HTMLButtonElement;
  private readonly muteBtn: HTMLButtonElement;

  private readonly touchDriftBtn: HTMLElement;
  private readonly touchJoyLabel: HTMLElement;
  private readonly touchJumpText: HTMLElement;

  private readonly callbacks: HudCallbacks;

  private bannerTimeout: number | null = null;
  private respawnTimeout: number | null = null;
  private crosshairTimeout: number | null = null;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;

    this.rearMirrorWindow = document.getElementById('rear-mirror-window')!;
    this.rearMirrorShell = document.getElementById('rear-mirror-shell')!;
    this.rearMirrorAlert = document.getElementById('rear-mirror-alert')!;

    this.visorLayer = document.getElementById('visor-layer')!;
    this.hudLayer = document.getElementById('hud-layer')!;
    this.titleOverlay = document.getElementById('title-overlay')!;
    this.pauseOverlay = document.getElementById('pause-overlay')!;
    this.victoryOverlay = document.getElementById('victory-overlay')!;
    this.levelsOverlay = document.getElementById('levels-overlay')!;
    this.visorsOverlay = document.getElementById('visors-overlay')!;

    this.roverCockpitFrame = document.getElementById('rover-cockpit-frame')!;
    this.roverSpeedReadout = document.getElementById('rover-speed-readout')!;
    this.roverGearPill = document.getElementById('rover-gear-pill')!;
    this.driftGlow = document.getElementById('drift-glow')!;
    this.primaryMeterLabel = document.getElementById('hud-primary-meter-label')!;

    this.bossHudPill = document.getElementById('boss-hud-pill')!;
    this.bossHudText = document.getElementById('boss-hud-text')!;
    this.bossStunCounter = document.getElementById('boss-stun-counter')!;

    this.timerEl = document.getElementById('hud-timer')!;
    this.starsEl = document.getElementById('hud-stars')!;
    this.frozenEl = document.getElementById('hud-frozen')!;
    this.medalTargetIcon = document.getElementById('hud-medal-icon')!;
    this.medalTargetTime = document.getElementById('hud-medal-time')!;
    this.zoneEl = document.getElementById('hud-zone')!;
    this.distanceEl = document.getElementById('hud-distance')!;
    this.progressFill = document.getElementById('hud-progress-fill')!;
    this.progressMarkers = document.getElementById('hud-progress-markers')!;

    this.jetpackPct = document.getElementById('hud-jetpack-pct')!;
    this.jetpackFill = document.getElementById('hud-jetpack-fill')!;
    this.freezeState = document.getElementById('hud-freeze-state')!;
    this.freezeFill = document.getElementById('hud-freeze-fill')!;

    this.badgeShield = document.getElementById('badge-shield')!;
    this.badgeSpeed = document.getElementById('badge-speed')!;
    this.badgeSpeedText = document.getElementById('badge-speed-text')!;

    this.dangerGlow = document.getElementById('danger-glow')!;
    this.shieldGlow = document.getElementById('shield-glow')!;
    this.speedGlow = document.getElementById('speed-glow')!;
    this.respawnFlash = document.getElementById('respawn-flash')!;
    this.crosshair = document.getElementById('crosshair')!;
    this.lookHint = document.getElementById('look-hint')!;

    this.bannerToast = document.getElementById('banner-toast')!;
    this.bannerTitle = document.getElementById('banner-title')!;
    this.bannerSub = document.getElementById('banner-sub')!;

    this.touchToggleBtn = document.getElementById('btn-touch-toggle') as HTMLButtonElement;
    this.muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;

    this.touchDriftBtn = document.getElementById('touch-drift')!;
    this.touchJoyLabel = document.getElementById('touch-joy-label')!;
    this.touchJumpText = document.getElementById('touch-jump-text')!;

    this.bindModalCloseHandlers();
  }

  private bindModalCloseHandlers(): void {
    document.getElementById('btn-levels-close')?.addEventListener('click', () => this.closeModals());
    document.getElementById('btn-levels-close-x')?.addEventListener('click', () => this.closeModals());
    document.getElementById('btn-visors-close')?.addEventListener('click', () => this.closeModals());
    document.getElementById('btn-visors-close-x')?.addEventListener('click', () => this.closeModals());

    this.levelsOverlay.addEventListener('click', (e) => {
      if (e.target === this.levelsOverlay) this.closeModals();
    });
    this.visorsOverlay.addEventListener('click', (e) => {
      if (e.target === this.visorsOverlay) this.closeModals();
    });
  }

  public get isLevelsOpen(): boolean {
    return !this.levelsOverlay.classList.contains('hidden');
  }

  public get isVisorsOpen(): boolean {
    return !this.visorsOverlay.classList.contains('hidden');
  }

  public openLevelsModal(progress: GameProgressState): void {
    this.visorsOverlay.classList.add('hidden');
    this.renderLevelsGrid(progress);
    this.levelsOverlay.classList.remove('hidden');
  }

  public openVisorsModal(progress: GameProgressState): void {
    this.levelsOverlay.classList.add('hidden');
    this.renderVisorsGrid(progress);
    this.visorsOverlay.classList.remove('hidden');
  }

  public closeModals(): void {
    this.levelsOverlay.classList.add('hidden');
    this.visorsOverlay.classList.add('hidden');
  }

  public showScreen(mode: 'title' | 'playing' | 'paused' | 'victory'): void {
    this.titleOverlay.classList.toggle('hidden', mode !== 'title');
    this.pauseOverlay.classList.toggle('hidden', mode !== 'paused');
    this.victoryOverlay.classList.toggle('hidden', mode !== 'victory');

    const showGameplayUi = mode === 'playing' || mode === 'paused';
    this.visorLayer.classList.toggle('hidden', !showGameplayUi);
    this.hudLayer.classList.toggle('hidden', !showGameplayUi);
  }

  public setRoverHudMode(active: boolean): void {
    document.body.classList.toggle('rover-mode', active);
    this.roverCockpitFrame.classList.toggle('hidden', !active);
    this.touchDriftBtn.classList.toggle('hidden', !active);
    this.touchJoyLabel.textContent = active ? 'DRIVE / REV' : 'MOVE';
    this.touchJumpText.textContent = active ? 'JUMP' : 'JUMP / JET';
    this.primaryMeterLabel.textContent = active ? '🔥 DRIFT BOOST' : '🚀 JETPACK';
    this.jetpackFill.classList.toggle('drift-fill', active);
    this.jetpackFill.classList.toggle('jetpack-fill', !active);
    if (!active) {
      this.driftGlow.style.opacity = '0';
    }
  }

  public setProgressCheckpoints(fractions: number[]): void {
    this.progressMarkers.innerHTML = fractions
      .map(
        (f, i) =>
          `<div class="progress-marker" style="left: ${(f * 100).toFixed(1)}%" title="Checkpoint ${i + 1}"></div>`,
      )
      .join('');
  }

  public refreshTitleScreen(progress: GameProgressState): void {
    applyVisorThemeToDocument(progress.selectedVisorId);
    const meta = getLevelMeta(progress.selectedLevelNumber);
    const rec = progress.levels[progress.selectedLevelNumber];
    const totalStars = getTotalStars(progress);
    const maxStars = getMaxPossibleStars();
    const visorDef = getVisorColor(progress.selectedVisorId);

    document.getElementById('title-level-tag')!.textContent =
      `LEVEL ${meta.levelNumber} · ${meta.title.toUpperCase()}`;
    document.getElementById('title-tagline')!.textContent = meta.subtitle;
    document.getElementById('title-total-stars')!.textContent = `${totalStars} / ${maxStars}`;
    document.getElementById('title-visor-name')!.textContent = visorDef.name;
    document.getElementById('title-trophy-badge')!.classList.toggle('hidden', !progress.bossTrophyEarned);

    const playBtn = document.getElementById('btn-play')!;
    playBtn.textContent = `PLAY LEVEL ${meta.levelNumber}`;

    const bestChip = document.getElementById('title-best-chip')!;
    if (rec.bestTime !== null) {
      bestChip.classList.remove('hidden');
      document.getElementById('title-best-time')!.textContent = formatTime(rec.bestTime);
      document.getElementById('title-best-medal')!.textContent =
        rec.bestMedal !== 'none' ? medalIcon(rec.bestMedal) : '';
    } else {
      bestChip.classList.add('hidden');
    }
  }

  public refreshPauseScreen(levelNumber: LevelNumber, roverMode: boolean): void {
    const meta = getLevelMeta(levelNumber);
    document.getElementById('pause-level-tag')!.textContent =
      `LEVEL ${meta.levelNumber} · ${meta.title.toUpperCase()}`;
    document.getElementById('pause-medals-strip')!.innerHTML = `
      <span class="medal-chip gold">🥇 ≤ ${formatShortTarget(meta.medals.gold)}</span>
      <span class="medal-chip silver">🥈 ≤ ${formatShortTarget(meta.medals.silver)}</span>
      <span class="medal-chip bronze">🥉 ≤ ${formatShortTarget(meta.medals.bronze)}</span>
    `;
    const chips = document.getElementById('pause-control-chips')!;
    if (roverMode) {
      chips.innerHTML = `
        <div class="chip"><span class="chip-key">W / S</span> Gas &amp; Reverse</div>
        <div class="chip"><span class="chip-key">A / D</span> Steer Rover</div>
        <div class="chip"><span class="chip-key">SHIFT + Turn</span> Drift Boost</div>
        <div class="chip"><span class="chip-key">Space</span> Ramp Jump</div>
        <div class="chip"><span class="chip-key">Click / F</span> Freeze Ray</div>
        <div class="chip"><span class="chip-key">B</span> Turbo Boost</div>
      `;
    } else {
      chips.innerHTML = `
        <div class="chip"><span class="chip-key">WASD / Arrows</span> Move</div>
        <div class="chip"><span class="chip-key">Mouse / Drag / Q-E</span> Look</div>
        <div class="chip"><span class="chip-key">Space / Shift</span> Jump &amp; Jetpack</div>
        <div class="chip"><span class="chip-key">Click / F</span> Freeze Ray</div>
        <div class="chip"><span class="chip-key">B</span> Speed Boost</div>
      `;
    }
  }

  public renderLevelsGrid(progress: GameProgressState): void {
    const totalStars = getTotalStars(progress);
    const maxStars = getMaxPossibleStars();
    document.getElementById('levels-total-stars')!.textContent = `${totalStars} / ${maxStars}`;

    const grid = document.getElementById('levels-grid')!;
    grid.innerHTML = '';

    for (const meta of LEVEL_METADATA) {
      const unlocked = meta.levelNumber <= progress.highestUnlockedLevel;
      const selected = meta.levelNumber === progress.selectedLevelNumber;
      const rec = progress.levels[meta.levelNumber];

      const card = document.createElement('div');
      card.className = `level-card ${unlocked ? 'unlocked' : 'locked'} ${selected ? 'selected' : ''}`;
      card.dataset.level = String(meta.levelNumber);

      const medalHtml =
        rec.bestMedal !== 'none'
          ? `<span class="level-card-medal ${rec.bestMedal}">${medalLabel(rec.bestMedal)}</span>`
          : unlocked
            ? `<span class="level-card-medal none">${meta.modeLabel}</span>`
            : `<span class="level-card-medal locked">🔒 LOCKED</span>`;

      const trophyHtml =
        meta.levelNumber === 4 && progress.bossTrophyEarned
          ? `<span class="level-card-trophy">🏆 TROPHY</span>`
          : '';

      const statsHtml = unlocked
        ? `
          <div class="level-card-stats">
            <span>⏱ ${rec.bestTime !== null ? formatTime(rec.bestTime) : '--:--.-'}</span>
            <span>★ ${rec.bestStars}/${meta.totalStars}</span>
          </div>
          <div class="level-card-targets">
            🥇${formatShortTarget(meta.medals.gold)} · 🥈${formatShortTarget(meta.medals.silver)} · 🥉${formatShortTarget(meta.medals.bronze)}
          </div>
          <button class="level-card-play" type="button">
            ${rec.completed ? 'PLAY AGAIN' : 'PLAY LEVEL ' + meta.levelNumber}
          </button>
        `
        : `
          <div class="level-card-lock-note">
            🔒 Beat Level ${meta.levelNumber - 1} to unlock
          </div>
        `;

      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-card-icon">${meta.icon}</span>
          <div class="level-card-badges">${medalHtml}${trophyHtml}</div>
        </div>
        <div class="level-card-num">LEVEL ${meta.levelNumber}</div>
        <div class="level-card-title">${meta.title}</div>
        <p class="level-card-desc">${meta.subtitle}</p>
        ${statsHtml}
      `;

      if (unlocked) {
        const playBtn = card.querySelector('.level-card-play') as HTMLButtonElement;
        playBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.closeModals();
          this.callbacks.onPlayLevel(meta.levelNumber);
        });
        card.addEventListener('click', () => {
          this.callbacks.onSelectLevel(meta.levelNumber);
        });
      }

      grid.appendChild(card);
    }
  }

  public renderVisorsGrid(progress: GameProgressState): void {
    const totalStars = getTotalStars(progress);
    const maxStars = getMaxPossibleStars();
    document.getElementById('visors-total-stars')!.textContent = `${totalStars} / ${maxStars}`;

    const grid = document.getElementById('visors-grid')!;
    grid.innerHTML = '';

    for (const v of VISOR_COLORS) {
      const unlocked = isVisorUnlocked(v.id, totalStars);
      const active = progress.selectedVisorId === v.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `visor-card ${unlocked ? 'unlocked' : 'locked'} ${active ? 'active' : ''}`;
      card.disabled = !unlocked;
      card.dataset.visor = v.id;

      const statusText = active
        ? '✓ EQUIPPED'
        : unlocked
          ? 'TAP TO EQUIP'
          : `🔒 Need ${v.starsRequired}★ (${Math.max(0, v.starsRequired - totalStars)} more)`;

      card.innerHTML = `
        <div class="visor-swatch ${v.isAurora ? 'aurora-swatch' : ''}" style="background: ${v.swatchCss}"></div>
        <div class="visor-card-name">${v.name}</div>
        <div class="visor-card-req">${v.starsRequired === 0 ? 'FREE' : `${v.starsRequired} ★`}</div>
        <div class="visor-card-status">${statusText}</div>
      `;

      if (unlocked) {
        card.addEventListener('click', () => {
          this.callbacks.onSelectVisor(v.id);
        });
      }
      grid.appendChild(card);
    }
  }

  public showVictoryStats(
    levelNumber: LevelNumber,
    timeSec: number,
    stars: number,
    totalStars: number,
    aliensFrozen: number,
    bossStuns: number,
    summary: LevelWinSummary,
  ): void {
    const meta = getLevelMeta(levelNumber);
    const rec = summary.progress.levels[levelNumber];

    document.getElementById('victory-level-tag')!.textContent =
      levelNumber === 4
        ? '🚀 MOTHERSHIP ESCAPED · LAUNCH SUCCESS!'
        : `LEVEL ${levelNumber} · ${meta.title.toUpperCase()} CLEAR!`;
    document.getElementById('victory-title')!.textContent =
      levelNumber === 4 ? 'GIANT BOSS DEFEATED!' : 'MOON ESCAPE COMPLETE!';

    document.getElementById('v-time')!.textContent = formatTime(timeSec);
    document.getElementById('v-best-time')!.textContent = formatTime(rec.bestTime ?? timeSec);
    document.getElementById('v-stars')!.textContent = `${stars}/${totalStars}`;
    document.getElementById('v-frozen')!.textContent = String(aliensFrozen);

    const bossStunCard = document.getElementById('v-boss-stuns-card')!;
    bossStunCard.classList.toggle('hidden', levelNumber !== 4);
    document.getElementById('v-boss-stuns')!.textContent = String(bossStuns);

    const medalEl = document.getElementById('victory-medal-pill')!;
    medalEl.textContent =
      summary.medal !== 'none' ? `${medalLabel(summary.medal)} MEDAL` : '✓ LEVEL CLEAR';
    medalEl.className = `medal-pill ${summary.medal}`;

    document.getElementById('victory-new-best')!.classList.toggle('hidden', !summary.isNewBestTime);
    document
      .getElementById('victory-medal-upgrade')!
      .classList.toggle('hidden', !summary.medalUpgraded || summary.medal === 'none');
    document
      .getElementById('victory-boss-trophy')!
      .classList.toggle('hidden', levelNumber !== 4);

    // Unlock notice for Next Level and/or newly unlocked Visor Color(s)
    const noticeParts: string[] = [];
    if (summary.newlyUnlockedLevel) {
      const nextMeta = getLevelMeta(summary.newlyUnlockedLevel);
      noticeParts.push(`🔓 Unlocked Level ${nextMeta.levelNumber}: ${nextMeta.title}!`);
    }
    if (summary.newlyUnlockedVisors.length > 0) {
      const names = summary.newlyUnlockedVisors.map((v) => v.name).join(', ');
      noticeParts.push(`🎨 New Visor Unlocked: ${names}!`);
    }
    const noticeEl = document.getElementById('victory-unlock-notice')!;
    if (noticeParts.length > 0) {
      noticeEl.textContent = noticeParts.join(' · ');
      noticeEl.classList.remove('hidden');
    } else {
      noticeEl.classList.add('hidden');
    }

    document.getElementById('victory-medals-legend')!.innerHTML = `
      <span class="medal-chip gold">🥇 ≤ ${formatShortTarget(meta.medals.gold)}</span>
      <span class="medal-chip silver">🥈 ≤ ${formatShortTarget(meta.medals.silver)}</span>
      <span class="medal-chip bronze">🥉 ≤ ${formatShortTarget(meta.medals.bronze)}</span>
    `;

    const nextBtn = document.getElementById('btn-next-level')!;
    if (levelNumber < 4) {
      const nextMeta = getLevelMeta((levelNumber + 1) as LevelNumber);
      nextBtn.textContent = `NEXT: LEVEL ${nextMeta.levelNumber} →`;
      nextBtn.classList.remove('hidden');
    } else {
      nextBtn.classList.add('hidden');
    }
  }

  public setTouchToggleState(active: boolean): void {
    this.touchToggleBtn.classList.toggle('active', active);
    this.touchToggleBtn.textContent = active ? '📱 Touch ON' : '📱 Touch UI';
  }

  public setMutedState(muted: boolean): void {
    this.muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    this.muteBtn.classList.toggle('active', muted);
  }

  public setPointerLockHint(locked: boolean, touchUiActive: boolean, roverMode = false): void {
    if (roverMode) {
      this.lookHint.textContent =
        'W/S Drive & Reverse · A/D Steer · SHIFT+Turn Drift · Space Jump · Click/F Freeze · B Boost';
      this.lookHint.classList.toggle('hidden', touchUiActive);
    } else {
      this.lookHint.textContent = 'Click screen to lock mouse · Drag to look · Q / E to turn';
      this.lookHint.classList.toggle('hidden', locked || touchUiActive);
    }
  }

  public showBanner(
    title: string,
    sub: string,
    variant: 'info' | 'warn' | 'good' = 'info',
    durationMs = 2400,
  ): void {
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = sub;
    this.bannerToast.classList.remove('hidden', 'warn', 'good');
    if (variant !== 'info') {
      this.bannerToast.classList.add(variant);
    }

    if (this.bannerTimeout !== null) {
      window.clearTimeout(this.bannerTimeout);
    }
    this.bannerTimeout = window.setTimeout(() => {
      this.bannerToast.classList.add('hidden');
    }, durationMs);
  }

  public triggerRespawnFlash(): void {
    this.respawnFlash.classList.add('active');
    if (this.respawnTimeout !== null) {
      window.clearTimeout(this.respawnTimeout);
    }
    this.respawnTimeout = window.setTimeout(() => {
      this.respawnFlash.classList.remove('active');
    }, 280);
  }

  public triggerCrosshairKick(): void {
    this.crosshair.classList.add('firing');
    if (this.crosshairTimeout !== null) {
      window.clearTimeout(this.crosshairTimeout);
    }
    this.crosshairTimeout = window.setTimeout(() => {
      this.crosshair.classList.remove('firing');
    }, 150);
  }

  public update(s: HudSnapshot): void {
    this.timerEl.textContent = formatTime(s.elapsedSec);
    this.starsEl.textContent = `${s.stars}/${s.totalStars}`;
    this.frozenEl.textContent = String(s.aliensFrozen);
    this.zoneEl.textContent = s.zoneLabel;
    this.distanceEl.textContent = `${Math.max(0, Math.round(s.distanceRemaining))}m TO ${s.goalLabel}`;
    this.progressFill.style.width = `${Math.min(100, Math.max(0, s.progress * 100)).toFixed(1)}%`;

    // Live Speed Medal target indicator
    const medals = getLevelMeta(s.levelNumber).medals;
    if (s.elapsedSec <= medals.gold) {
      this.medalTargetIcon.textContent = '🥇';
      this.medalTargetTime.textContent = formatShortTarget(medals.gold);
    } else if (s.elapsedSec <= medals.silver) {
      this.medalTargetIcon.textContent = '🥈';
      this.medalTargetTime.textContent = formatShortTarget(medals.silver);
    } else {
      this.medalTargetIcon.textContent = '🥉';
      this.medalTargetTime.textContent = formatShortTarget(medals.bronze);
    }

    // Primary Left Meter: Jetpack Fuel (on-foot) OR Drift Boost Charge (Rover)
    if (s.roverMode) {
      const driftPct = Math.round(s.roverDriftCharge * 100);
      this.jetpackPct.textContent =
        driftPct >= 35 ? (s.roverDrifting ? `RELEASE! ${driftPct}%` : `${driftPct}%`) : `${driftPct}%`;
      this.jetpackFill.style.width = `${driftPct}%`;
      this.roverSpeedReadout.textContent = String(Math.round(Math.abs(s.roverSpeedKmh)));
      this.roverGearPill.textContent = s.roverReverse
        ? 'REV'
        : s.roverDrifting
          ? 'DRIFT!'
          : 'DRIVE';
      this.roverGearPill.classList.toggle('reverse', s.roverReverse);
      this.roverGearPill.classList.toggle('drifting', s.roverDrifting);
      this.driftGlow.style.opacity = s.roverDrifting
        ? String(0.35 + s.roverDriftCharge * 0.55)
        : '0';
    } else {
      const jpPct = Math.round(s.jetpackFuel * 100);
      this.jetpackPct.textContent = `${jpPct}%`;
      this.jetpackFill.style.width = `${jpPct}%`;
    }

    // Boss Weak-Spot Alert HUD pill (Level 4)
    if (s.bossActive) {
      this.bossHudPill.classList.remove('hidden');
      this.bossHudPill.classList.toggle('weakspot', s.bossWeakSpotOpen && !s.bossFrozen);
      this.bossHudPill.classList.toggle('frozen', s.bossFrozen);
      this.bossStunCounter.textContent = `STUNS: ${s.bossStuns}`;
      if (s.bossFrozen) {
        this.bossHudText.textContent = '❄ GIANT BOSS FROZEN! GO! GO! GO!';
      } else if (s.bossWeakSpotOpen) {
        this.bossHudText.textContent = s.touchUiEnabled
          ? '⚡ BOSS CORE OPEN! TAP FREEZE NOW!'
          : '⚡ BOSS CORE OPEN! FREEZE IT [CLICK / F]!';
      } else {
        this.bossHudText.textContent = '👾 GIANT BOSS CHASING · WATCH FOR SHOCKWAVES!';
      }
    } else {
      this.bossHudPill.classList.add('hidden');
    }

    // Freeze Ray cooldown
    const freezeReadyFrac = Math.max(0, Math.min(1, 1 - s.freezeCooldown / 0.72));
    this.freezeFill.style.width = `${Math.round(freezeReadyFrac * 100)}%`;
    this.freezeState.textContent = freezeReadyFrac >= 0.99 ? 'READY' : 'CHARGING';

    // Shield badge & visor edge glow
    this.badgeShield.classList.toggle('active', s.hasShield);
    this.badgeShield.classList.toggle('inactive', !s.hasShield);
    this.shieldGlow.style.opacity = s.hasShield ? '0.85' : '0';

    // Speed Boots / Boost badge & glow
    const speedActive = s.speedBoostTimer > 0;
    const speedReady = !speedActive && s.manualBoostCooldown <= 0;
    this.badgeSpeed.classList.toggle('active', speedActive);
    this.badgeSpeed.classList.toggle('ready', speedReady);
    this.badgeSpeed.classList.toggle('inactive', !speedActive && !speedReady);
    if (speedActive) {
      this.badgeSpeedText.textContent = `TURBO ${s.speedBoostTimer.toFixed(1)}s`;
    } else if (speedReady) {
      this.badgeSpeedText.textContent = s.touchUiEnabled ? 'BOOST READY' : 'BOOST READY [B]';
    } else {
      this.badgeSpeedText.textContent = `BOOST ${Math.ceil(s.manualBoostCooldown)}s`;
    }
    this.speedGlow.style.opacity = speedActive ? '0.9' : '0';

    // Danger glow & rear-view mirror danger border
    this.dangerGlow.style.opacity =
      s.dangerAmount > 0.08 ? String(Math.min(0.92, s.dangerAmount)) : '0';
    const mirrorDanger = s.dangerAmount > 0.25 || (s.bossActive && s.bossWeakSpotOpen);
    this.rearMirrorShell.classList.toggle('danger', mirrorDanger);
    this.rearMirrorAlert.textContent = s.chaserAlertText;

    // Crosshair lock indicator when aiming near an alien or boss
    this.crosshair.classList.toggle('target-locked', s.targetLocked);
  }
}
