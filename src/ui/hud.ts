export interface LocalBestRecord {
  bestTime: number | null;
  bestStars: number;
}

const STORAGE_KEY = 'moon_dash_lvl1_best_v1';

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function loadLocalBest(): LocalBestRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestTime: null, bestStars: 0 };
    const parsed = JSON.parse(raw) as Partial<LocalBestRecord>;
    return {
      bestTime: typeof parsed.bestTime === 'number' && Number.isFinite(parsed.bestTime) ? parsed.bestTime : null,
      bestStars: typeof parsed.bestStars === 'number' && Number.isFinite(parsed.bestStars) ? parsed.bestStars : 0,
    };
  } catch {
    return { bestTime: null, bestStars: 0 };
  }
}

export function saveLocalBest(timeSec: number, stars: number): { record: LocalBestRecord; isNewBest: boolean } {
  const prev = loadLocalBest();
  const isNewBest = prev.bestTime === null || timeSec < prev.bestTime;
  const next: LocalBestRecord = {
    bestTime: isNewBest ? timeSec : prev.bestTime,
    bestStars: Math.max(prev.bestStars, stars),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore private-mode storage restrictions
  }
  return { record: next, isNewBest };
}

export interface HudSnapshot {
  elapsedSec: number;
  stars: number;
  totalStars: number;
  aliensFrozen: number;
  jetpackFuel: number; // 0..1
  freezeCooldown: number; // 0..0.72
  hasShield: boolean;
  speedBoostTimer: number;
  manualBoostCooldown: number;
  distanceRemaining: number;
  progress: number; // 0..1
  zoneLabel: string;
  dangerAmount: number; // 0..1
  chaserAlertText: string;
  targetLocked: boolean;
  touchUiEnabled: boolean;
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

  private readonly timerEl: HTMLElement;
  private readonly starsEl: HTMLElement;
  private readonly frozenEl: HTMLElement;
  private readonly zoneEl: HTMLElement;
  private readonly distanceEl: HTMLElement;
  private readonly progressFill: HTMLElement;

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

  private bannerTimeout: number | null = null;
  private respawnTimeout: number | null = null;
  private crosshairTimeout: number | null = null;

  constructor() {
    this.rearMirrorWindow = document.getElementById('rear-mirror-window')!;
    this.rearMirrorShell = document.getElementById('rear-mirror-shell')!;
    this.rearMirrorAlert = document.getElementById('rear-mirror-alert')!;

    this.visorLayer = document.getElementById('visor-layer')!;
    this.hudLayer = document.getElementById('hud-layer')!;
    this.titleOverlay = document.getElementById('title-overlay')!;
    this.pauseOverlay = document.getElementById('pause-overlay')!;
    this.victoryOverlay = document.getElementById('victory-overlay')!;

    this.timerEl = document.getElementById('hud-timer')!;
    this.starsEl = document.getElementById('hud-stars')!;
    this.frozenEl = document.getElementById('hud-frozen')!;
    this.zoneEl = document.getElementById('hud-zone')!;
    this.distanceEl = document.getElementById('hud-distance')!;
    this.progressFill = document.getElementById('hud-progress-fill')!;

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
  }

  public showScreen(mode: 'title' | 'playing' | 'paused' | 'victory'): void {
    this.titleOverlay.classList.toggle('hidden', mode !== 'title');
    this.pauseOverlay.classList.toggle('hidden', mode !== 'paused');
    this.victoryOverlay.classList.toggle('hidden', mode !== 'victory');

    const showGameplayUi = mode === 'playing' || mode === 'paused';
    this.visorLayer.classList.toggle('hidden', !showGameplayUi);
    this.hudLayer.classList.toggle('hidden', !showGameplayUi);
  }

  public refreshTitleBest(totalStars: number): void {
    const rec = loadLocalBest();
    const row = document.getElementById('title-best-row')!;
    if (rec.bestTime === null) {
      row.classList.add('hidden');
      return;
    }
    row.classList.remove('hidden');
    document.getElementById('title-best-time')!.textContent = formatTime(rec.bestTime);
    document.getElementById('title-best-stars')!.textContent = `${rec.bestStars}/${totalStars}`;
  }

  public showVictoryStats(
    timeSec: number,
    stars: number,
    totalStars: number,
    aliensFrozen: number,
  ): void {
    const { record, isNewBest } = saveLocalBest(timeSec, stars);
    document.getElementById('v-time')!.textContent = formatTime(timeSec);
    document.getElementById('v-best-time')!.textContent = formatTime(record.bestTime ?? timeSec);
    document.getElementById('v-stars')!.textContent = `${stars}/${totalStars}`;
    document.getElementById('v-frozen')!.textContent = String(aliensFrozen);
    document.getElementById('victory-new-best')!.classList.toggle('hidden', !isNewBest);
  }

  public setTouchToggleState(active: boolean): void {
    this.touchToggleBtn.classList.toggle('active', active);
    this.touchToggleBtn.textContent = active ? '📱 Touch ON' : '📱 Touch UI';
  }

  public setMutedState(muted: boolean): void {
    this.muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    this.muteBtn.classList.toggle('active', muted);
  }

  public setPointerLockHint(locked: boolean, touchUiActive: boolean): void {
    this.lookHint.classList.toggle('hidden', locked || touchUiActive);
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
    this.distanceEl.textContent = `${Math.max(0, Math.round(s.distanceRemaining))}m TO ESCAPE PAD`;
    this.progressFill.style.width = `${Math.min(100, Math.max(0, s.progress * 100)).toFixed(1)}%`;

    // Jetpack
    const jpPct = Math.round(s.jetpackFuel * 100);
    this.jetpackPct.textContent = `${jpPct}%`;
    this.jetpackFill.style.width = `${jpPct}%`;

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
    this.dangerGlow.style.opacity = s.dangerAmount > 0.08 ? String(Math.min(0.92, s.dangerAmount)) : '0';
    const mirrorDanger = s.dangerAmount > 0.25;
    this.rearMirrorShell.classList.toggle('danger', mirrorDanger);
    this.rearMirrorAlert.textContent = s.chaserAlertText;

    // Crosshair lock indicator when aiming near an alien
    this.crosshair.classList.toggle('target-locked', s.targetLocked);
  }
}
