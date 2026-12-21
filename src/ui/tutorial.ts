/**
 * Kid-friendly Interactive In-Game Tutorial Coach & Step-by-Step "How to Play" Modal.
 *
 * - Tutorial Coach guides the player through 6 hands-on steps during live gameplay,
 *   dynamically adapting copy for Computer vs Tablet (Touch UI), highlighting the
 *   Rear-View Mirror on Step 3, and persisting completion in localStorage.
 * - HowToPlayModal provides a colorful 5-page neon guide accessible from the Title
 *   Screen, Pause menu, and the HUD "?" button, with a Computer/Tablet toggle and
 *   a "Play With Tutorial" button to replay the guided steps anytime.
 */

const TUTORIAL_STORAGE_KEY = 'moon_dash_tutorial_done_v1';

export type TutorialStepId =
  | 'move'
  | 'look'
  | 'mirror'
  | 'jump_jetpack'
  | 'freeze'
  | 'boost_goal';

interface TutorialStepDef {
  id: TutorialStepId;
  icon: string;
  title: string;
  desktopHtml: string;
  touchHtml: string;
}

const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'move',
    icon: '🏃',
    title: 'Move Forward',
    desktopHtml: 'Hold <kbd>W</kbd> or <kbd>↑</kbd> to run forward!',
    touchHtml: 'Push the left <strong>MOVE</strong> stick forward to run!',
  },
  {
    id: 'look',
    icon: '🔭',
    title: 'Look Around',
    desktopHtml: 'Move your <strong>Mouse</strong> (click or drag) or press <kbd>Q</kbd> / <kbd>E</kbd> to look!',
    touchHtml: '<strong>Drag</strong> on the right side of the screen to look around!',
  },
  {
    id: 'mirror',
    icon: '👀',
    title: 'Check Rear-View Mirror',
    desktopHtml: 'Peek at <strong>REAR CAM</strong> at the top — angry aliens chase you from behind!',
    touchHtml: 'Peek at <strong>REAR CAM</strong> at the top — angry aliens chase you from behind!',
  },
  {
    id: 'jump_jetpack',
    icon: '🚀',
    title: 'Jump & Jetpack',
    desktopHtml: 'Tap <kbd>Space</kbd> to jump — <strong>hold it in the air</strong> (or <kbd>Shift</kbd>) for your <strong>Jetpack</strong>!',
    touchHtml: 'Tap <strong>JUMP / JET</strong> to jump — <strong>hold it in the air</strong> to fire your <strong>Jetpack</strong>!',
  },
  {
    id: 'freeze',
    icon: '❄',
    title: 'Fire Freeze Ray',
    desktopHtml: '<strong>Left Click</strong> or press <kbd>F</kbd> to zap aliens into glowing ice blocks!',
    touchHtml: 'Tap the blue <strong>FREEZE</strong> button to zap aliens into glowing ice blocks!',
  },
  {
    id: 'boost_goal',
    icon: '⚡',
    title: 'Speed Boost & Goal',
    desktopHtml: 'Press <kbd>B</kbd> to zoom! Grab <strong>Shields</strong> &amp; <strong>Stars</strong>, hit glowing <strong>Checkpoints</strong>, and reach the green <strong>Escape Airlock</strong>!',
    touchHtml: 'Tap <strong>BOOST</strong> to zoom! Grab <strong>Shields</strong> &amp; <strong>Stars</strong>, hit glowing <strong>Checkpoints</strong>, and reach the green <strong>Escape Airlock</strong>!',
  },
];

export interface TutorialStatusSnapshot {
  active: boolean;
  completed: boolean;
  stepIndex: number;
  stepId: TutorialStepId | null;
  totalSteps: number;
}

export interface TutorialFrameInput {
  dt: number;
  movedDist: number;
  lookChangedRad: number;
  jumped: boolean;
  jetpackActive: boolean;
}

export interface TutorialCallbacks {
  onStepComplete: () => void;
  onTutorialComplete: () => void;
  onEnterBoostStep: () => void;
}

export class TutorialCoach {
  private readonly root: HTMLElement;
  private readonly stepBadge: HTMLElement;
  private readonly dotsEl: HTMLElement;
  private readonly iconEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly descEl: HTMLElement;
  private readonly subgoalsEl: HTMLElement;
  private readonly progressWrap: HTMLElement;
  private readonly progressFill: HTMLElement;
  private readonly footerEl: HTMLElement;
  private readonly donePill: HTMLElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly rearMirrorShell: HTMLElement;
  private readonly rearMirrorTutPill: HTMLElement;

  private readonly callbacks: TutorialCallbacks;

  private active = false;
  private visibleInPlay = false;
  private touchUi = false;
  private stepIndex = 0;
  private transitionTimer = 0;

  // Per-step progress accumulators
  private stepMovedDist = 0;
  private stepLookRad = 0;
  private mirrorTimer = 0;
  private readonly mirrorDurationSec = 4.2;
  private didJumpInStep = false;
  private jetpackActiveSec = 0;

  constructor(callbacks: TutorialCallbacks) {
    this.callbacks = callbacks;

    this.root = document.getElementById('tutorial-coach')!;
    this.stepBadge = document.getElementById('tut-step-badge')!;
    this.dotsEl = document.getElementById('tut-dots')!;
    this.iconEl = document.getElementById('tut-icon')!;
    this.titleEl = document.getElementById('tut-title')!;
    this.descEl = document.getElementById('tut-desc')!;
    this.subgoalsEl = document.getElementById('tut-subgoals')!;
    this.progressWrap = document.getElementById('tut-progress-wrap')!;
    this.progressFill = document.getElementById('tut-progress-fill')!;
    this.footerEl = document.getElementById('tut-footer')!;
    this.donePill = document.getElementById('tut-done-pill')!;
    this.skipBtn = document.getElementById('btn-tut-skip') as HTMLButtonElement;
    this.nextBtn = document.getElementById('btn-tut-next') as HTMLButtonElement;
    this.rearMirrorShell = document.getElementById('rear-mirror-shell')!;
    this.rearMirrorTutPill = document.getElementById('rear-mirror-tut-pill')!;

    this.skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.skip();
    });

    this.nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.active && this.transitionTimer <= 0 && this.currentStepId === 'mirror') {
        this.completeCurrentStep();
      }
    });
  }

  public get currentStepId(): TutorialStepId | null {
    if (!this.active) return null;
    return TUTORIAL_STEPS[this.stepIndex]?.id ?? null;
  }

  public isCompleted(): boolean {
    try {
      return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  public markCompleted(done: boolean): void {
    try {
      if (done) {
        window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
      } else {
        window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in private mode
    }
  }

  public getStatus(): TutorialStatusSnapshot {
    return {
      active: this.active,
      completed: this.isCompleted(),
      stepIndex: this.active ? this.stepIndex : -1,
      stepId: this.currentStepId,
      totalSteps: TUTORIAL_STEPS.length,
    };
  }

  public setTouchUi(enabled: boolean): void {
    if (this.touchUi === enabled) return;
    this.touchUi = enabled;
    if (this.active) {
      this.renderStep();
    }
  }

  public start(resetStorage = false): void {
    if (resetStorage) {
      this.markCompleted(false);
    }
    this.active = true;
    this.stepIndex = 0;
    this.transitionTimer = 0;
    this.resetStepProgress();
    this.renderStep();
    this.syncVisibility();
  }

  public stop(markDone = false): void {
    this.active = false;
    this.transitionTimer = 0;
    if (markDone) {
      this.markCompleted(true);
    }
    this.setMirrorHighlight(false);
    this.syncVisibility();
  }

  public skip(): void {
    this.stop(true);
  }

  public setPlayingVisible(visible: boolean): void {
    this.visibleInPlay = visible;
    this.syncVisibility();
  }

  private syncVisibility(): void {
    const show = this.active && this.visibleInPlay;
    this.root.classList.toggle('hidden', !show);
    const highlightMirror = show && this.currentStepId === 'mirror' && this.transitionTimer <= 0;
    this.setMirrorHighlight(highlightMirror);
  }

  private setMirrorHighlight(on: boolean): void {
    this.rearMirrorShell.classList.toggle('tutorial-highlight', on);
    this.rearMirrorTutPill.classList.toggle('hidden', !on);
  }

  private resetStepProgress(): void {
    this.stepMovedDist = 0;
    this.stepLookRad = 0;
    this.mirrorTimer = 0;
    this.didJumpInStep = false;
    this.jetpackActiveSec = 0;
  }

  public update(frame: TutorialFrameInput): void {
    if (!this.active || !this.visibleInPlay) return;

    if (this.transitionTimer > 0) {
      this.transitionTimer -= frame.dt;
      if (this.transitionTimer <= 0) {
        this.advanceAfterCelebration();
      }
      return;
    }

    const stepId = this.currentStepId;
    if (!stepId) return;

    if (stepId === 'move') {
      this.stepMovedDist += frame.movedDist;
      const frac = Math.min(1, this.stepMovedDist / 2.6);
      this.progressFill.style.width = `${Math.round(frac * 100)}%`;
      if (this.stepMovedDist >= 2.6) {
        this.completeCurrentStep();
      }
    } else if (stepId === 'look') {
      this.stepLookRad += frame.lookChangedRad;
      const frac = Math.min(1, this.stepLookRad / 0.34);
      this.progressFill.style.width = `${Math.round(frac * 100)}%`;
      if (this.stepLookRad >= 0.34) {
        this.completeCurrentStep();
      }
    } else if (stepId === 'mirror') {
      this.mirrorTimer += frame.dt;
      const frac = Math.min(1, this.mirrorTimer / this.mirrorDurationSec);
      this.progressFill.style.width = `${Math.round(frac * 100)}%`;
      if (this.mirrorTimer >= this.mirrorDurationSec) {
        this.completeCurrentStep();
      }
    } else if (stepId === 'jump_jetpack') {
      let changed = false;
      if (frame.jumped && !this.didJumpInStep) {
        this.didJumpInStep = true;
        changed = true;
      }
      if (frame.jetpackActive) {
        const prevDone = this.jetpackActiveSec >= 0.16;
        this.jetpackActiveSec += frame.dt;
        if (!this.didJumpInStep) {
          this.didJumpInStep = true;
          changed = true;
        }
        if (!prevDone && this.jetpackActiveSec >= 0.16) {
          changed = true;
        }
      }
      if (changed) {
        this.renderJumpSubgoals();
      }
      if (this.didJumpInStep && this.jetpackActiveSec >= 0.16) {
        this.completeCurrentStep();
      }
    }
  }

  public notifyFreezeFired(): void {
    if (!this.active || !this.visibleInPlay || this.transitionTimer > 0) return;
    if (this.currentStepId === 'freeze') {
      this.completeCurrentStep();
    }
  }

  public notifyBoostActivated(): void {
    if (!this.active || !this.visibleInPlay || this.transitionTimer > 0) return;
    if (this.currentStepId === 'boost_goal') {
      this.completeCurrentStep();
    }
  }

  private completeCurrentStep(): void {
    this.transitionTimer = 0.72;
    this.root.classList.add('step-complete');
    this.donePill.textContent =
      this.stepIndex === TUTORIAL_STEPS.length - 1 ? '✓ AWESOME!' : '✓ NICE!';
    this.donePill.classList.remove('hidden');
    this.progressFill.style.width = '100%';
    this.setMirrorHighlight(false);

    if (this.stepIndex === TUTORIAL_STEPS.length - 1) {
      this.callbacks.onTutorialComplete();
    } else {
      this.callbacks.onStepComplete();
    }
  }

  private advanceAfterCelebration(): void {
    this.root.classList.remove('step-complete');
    this.donePill.classList.add('hidden');

    if (this.stepIndex >= TUTORIAL_STEPS.length - 1) {
      this.stop(true);
      return;
    }

    this.stepIndex += 1;
    this.resetStepProgress();
    if (this.currentStepId === 'boost_goal') {
      this.callbacks.onEnterBoostStep();
    }
    this.renderStep();
    this.syncVisibility();
  }

  private renderJumpSubgoals(): void {
    const jetDone = this.jetpackActiveSec >= 0.16;
    this.subgoalsEl.innerHTML = `
      <span class="tut-subgoal ${this.didJumpInStep ? 'done' : ''}">
        ${this.didJumpInStep ? '✓' : '○'} Jump
      </span>
      <span class="tut-subgoal ${jetDone ? 'done' : ''}">
        ${jetDone ? '✓' : '○'} Jetpack in Air
      </span>
    `;
  }

  private renderStep(): void {
    const step = TUTORIAL_STEPS[this.stepIndex];
    if (!step) return;

    this.stepBadge.textContent = `STEP ${this.stepIndex + 1} OF ${TUTORIAL_STEPS.length}`;
    this.iconEl.textContent = step.icon;
    this.titleEl.textContent = step.title;
    this.descEl.innerHTML = this.touchUi ? step.touchHtml : step.desktopHtml;

    // Render step progress dots
    this.dotsEl.innerHTML = TUTORIAL_STEPS.map((_, idx) => {
      const cls = idx < this.stepIndex ? 'done' : idx === this.stepIndex ? 'active' : '';
      return `<span class="tut-dot ${cls}"></span>`;
    }).join('');

    // Subgoals only for Jump + Jetpack step
    const isJumpStep = step.id === 'jump_jetpack';
    this.subgoalsEl.classList.toggle('hidden', !isJumpStep);
    if (isJumpStep) {
      this.renderJumpSubgoals();
    }

    // Progress bar for Move, Look, and Mirror steps
    const showProgress = step.id === 'move' || step.id === 'look' || step.id === 'mirror';
    this.progressWrap.classList.toggle('hidden', !showProgress);
    this.progressFill.style.width = '0%';

    // "Got it! Next →" button for Rear-View Mirror step
    this.footerEl.classList.toggle('hidden', step.id !== 'mirror');

    this.donePill.classList.add('hidden');
    this.root.classList.remove('step-complete');
  }
}

export type GuideSource = 'title' | 'pause' | 'gameplay';

export interface HowToPlayCallbacks {
  onPlayWithTutorial: (source: GuideSource) => void;
  onClose: (source: GuideSource) => void;
}

export class HowToPlayModal {
  private readonly overlay: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly dotsEl: HTMLElement;
  private readonly counterEl: HTMLElement;
  private readonly prevBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly desktopBtn: HTMLButtonElement;
  private readonly tabletBtn: HTMLButtonElement;
  private readonly playTutorialBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly closeXBtn: HTMLButtonElement;

  private readonly callbacks: HowToPlayCallbacks;
  private readonly totalPages = 8;

  private isOpenState = false;
  private pageIndex = 0;
  private mode: 'desktop' | 'tablet' = 'desktop';
  private source: GuideSource = 'title';

  constructor(callbacks: HowToPlayCallbacks) {
    this.callbacks = callbacks;

    this.overlay = document.getElementById('guide-overlay')!;
    this.bodyEl = document.getElementById('guide-page-body')!;
    this.dotsEl = document.getElementById('guide-dots')!;
    this.counterEl = document.getElementById('guide-page-counter')!;
    this.prevBtn = document.getElementById('btn-guide-prev') as HTMLButtonElement;
    this.nextBtn = document.getElementById('btn-guide-next') as HTMLButtonElement;
    this.desktopBtn = document.getElementById('btn-guide-desktop') as HTMLButtonElement;
    this.tabletBtn = document.getElementById('btn-guide-tablet') as HTMLButtonElement;
    this.playTutorialBtn = document.getElementById('btn-guide-play-tutorial') as HTMLButtonElement;
    this.closeBtn = document.getElementById('btn-guide-close') as HTMLButtonElement;
    this.closeXBtn = document.getElementById('btn-guide-close-x') as HTMLButtonElement;

    this.bindEvents();
  }

  public get isOpen(): boolean {
    return this.isOpenState;
  }

  public get currentPage(): number {
    return this.pageIndex;
  }

  public get currentMode(): 'desktop' | 'tablet' {
    return this.mode;
  }

  public open(source: GuideSource, touchUiActive: boolean): void {
    this.source = source;
    this.mode = touchUiActive ? 'tablet' : 'desktop';
    this.pageIndex = 0;
    this.isOpenState = true;

    this.playTutorialBtn.textContent =
      source === 'title' ? '🚀 PLAY WITH TUTORIAL' : '🎓 REPLAY TUTORIAL';
    this.closeBtn.textContent = source === 'gameplay' ? 'RESUME' : 'CLOSE';

    this.syncModeButtons();
    this.renderPage();
    this.overlay.classList.remove('hidden');
  }

  public close(notify = true): void {
    if (!this.isOpenState) return;
    this.isOpenState = false;
    this.overlay.classList.add('hidden');
    if (notify) {
      this.callbacks.onClose(this.source);
    }
  }

  public setMode(mode: 'desktop' | 'tablet'): void {
    this.mode = mode;
    this.syncModeButtons();
    this.renderPage();
  }

  public goToPage(index: number): void {
    this.pageIndex = Math.max(0, Math.min(this.totalPages - 1, index));
    this.renderPage();
  }

  private bindEvents(): void {
    this.desktopBtn.addEventListener('click', () => this.setMode('desktop'));
    this.tabletBtn.addEventListener('click', () => this.setMode('tablet'));

    this.prevBtn.addEventListener('click', () => {
      if (this.pageIndex > 0) this.goToPage(this.pageIndex - 1);
    });

    this.nextBtn.addEventListener('click', () => {
      if (this.pageIndex < this.totalPages - 1) this.goToPage(this.pageIndex + 1);
    });

    this.playTutorialBtn.addEventListener('click', () => {
      const src = this.source;
      this.close(false);
      this.callbacks.onPlayWithTutorial(src);
    });

    this.closeBtn.addEventListener('click', () => this.close(true));
    this.closeXBtn.addEventListener('click', () => this.close(true));

    // Backdrop click to dismiss
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.close(true);
      }
    });

    // Keyboard navigation while modal is open
    window.addEventListener('keydown', (e) => {
      if (!this.isOpenState) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close(true);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (this.pageIndex < this.totalPages - 1) this.goToPage(this.pageIndex + 1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (this.pageIndex > 0) this.goToPage(this.pageIndex - 1);
      }
    });
  }

  private syncModeButtons(): void {
    this.desktopBtn.classList.toggle('active', this.mode === 'desktop');
    this.tabletBtn.classList.toggle('active', this.mode === 'tablet');
    this.desktopBtn.setAttribute('aria-pressed', String(this.mode === 'desktop'));
    this.tabletBtn.setAttribute('aria-pressed', String(this.mode === 'tablet'));
  }

  private renderPage(): void {
    this.bodyEl.innerHTML = this.buildPageMarkup(this.pageIndex);
    this.counterEl.textContent = `${this.pageIndex + 1} / ${this.totalPages}`;
    this.prevBtn.disabled = this.pageIndex === 0;
    this.nextBtn.disabled = this.pageIndex === this.totalPages - 1;

    this.dotsEl.innerHTML = '';
    for (let i = 0; i < this.totalPages; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `guide-dot ${i === this.pageIndex ? 'active' : ''}`;
      btn.setAttribute('aria-label', `Page ${i + 1} of ${this.totalPages}`);
      btn.addEventListener('click', () => this.goToPage(i));
      this.dotsEl.appendChild(btn);
    }
  }

  private buildPageMarkup(page: number): string {
    if (page === 0) {
      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">🛸</span>
            <div>
              <h3 class="guide-page-heading">1. 10-Level Neon Campaign &amp; Coin Shop</h3>
              <p class="guide-page-lead">
                Unlock all <strong>10 glow-in-the-dark lunar levels</strong> in order, chase <strong>🥇 Gold / 🥈 Silver / 🥉 Bronze</strong> Speed Medals, and earn the <strong>👑 Super Galaxy Trophy</strong>!
              </p>
            </div>
          </div>
          <div class="guide-zone-strip">
            <div class="guide-zone-pill"><span>1–4</span> Crater · Rover · Caves · Boss</div>
            <div class="guide-zone-pill"><span>5–7</span> Bubble · Meteor · Warp</div>
            <div class="guide-zone-pill"><span>8–9</span> Lava Core · Sky-Bridge GP</div>
            <div class="guide-zone-pill goal"><span>10</span> Galaxy Emperor Finale 👑</div>
          </div>
          <div class="guide-tip-box">
            <strong>🛒 Coin Upgrade Shop &amp; 🎨 11 Visors:</strong> Spend Gold Coins on <strong>Armor Plating</strong>, <strong>Jetpack Fuel</strong>, and <strong>Turbo Speed</strong> (Lv 0–5), and collect <strong>200 Moon Stars ★</strong> to unlock 11 glowing Visor Colors!
          </div>
        </div>
      `;
    }

    if (page === 1) {
      const isTablet = this.mode === 'tablet';
      if (isTablet) {
        return `
          <div class="guide-page">
            <div class="guide-page-hero">
              <span class="guide-hero-icon">📱</span>
              <div>
                <h3 class="guide-page-heading">2. On-Foot Controls (Tablet)</h3>
                <p class="guide-page-lead">
                  Big glowing thumb buttons appear automatically on touch screens (or tap <strong>📱 Touch UI</strong> anytime).
                </p>
              </div>
            </div>
            <div class="guide-controls-grid">
              <div class="guide-ctrl-item">
                <span class="guide-ctrl-badge">🕹 Left Stick</span>
                <div class="guide-ctrl-label"><strong>Move</strong> — Push in any direction to run</div>
              </div>
              <div class="guide-ctrl-item">
                <span class="guide-ctrl-badge">👆 Drag Right</span>
                <div class="guide-ctrl-label"><strong>Look Around</strong> — Swipe right side to turn</div>
              </div>
              <div class="guide-ctrl-item">
                <span class="guide-ctrl-badge">🚀 JUMP / JET</span>
                <div class="guide-ctrl-label"><strong>Jump &amp; Fly</strong> — Tap to jump, hold in air to Jetpack</div>
              </div>
              <div class="guide-ctrl-item">
                <span class="guide-ctrl-badge">❄ FREEZE</span>
                <div class="guide-ctrl-label"><strong>Freeze Ray</strong> — Zap aliens &amp; Boss weak-spot!</div>
              </div>
              <div class="guide-ctrl-item">
                <span class="guide-ctrl-badge">⚡ BOOST</span>
                <div class="guide-ctrl-label"><strong>Speed Boost</strong> — Blast forward with turbo speed</div>
              </div>
              <div class="guide-ctrl-item">
                <span class="guide-ctrl-badge">? / ⏸</span>
                <div class="guide-ctrl-label"><strong>Guide &amp; Pause</strong> — Top-right visor buttons</div>
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">💻</span>
            <div>
              <h3 class="guide-page-heading">2. On-Foot Controls (Computer)</h3>
              <p class="guide-page-lead">
                Every key has its own clean job — zero conflicts!
              </p>
            </div>
          </div>
          <div class="guide-controls-grid">
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">W A S D / ↑↓←→</span>
              <div class="guide-ctrl-label"><strong>Move</strong> — Run &amp; dodge lasers</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">Mouse / Q · E</span>
              <div class="guide-ctrl-label"><strong>Look</strong> — Click for mouse-look, drag, or Q/E turn</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">Space / Shift</span>
              <div class="guide-ctrl-label"><strong>Jump &amp; Jetpack</strong> — Tap Space, hold in air to fly</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">Click / F</span>
              <div class="guide-ctrl-label"><strong>Freeze Ray</strong> — Freeze aliens &amp; stun the Giant Boss</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">B</span>
              <div class="guide-ctrl-label"><strong>Speed Boost</strong> — Super turbo sprint!</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">P / Esc</span>
              <div class="guide-ctrl-label"><strong>Pause</strong> — Check medal times or switch levels</div>
            </div>
          </div>
        </div>
      `;
    }

    if (page === 2) {
      const isTablet = this.mode === 'tablet';
      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">🚙</span>
            <div>
              <h3 class="guide-page-heading">3. Moon Rover Drift Driving (Levels 2 &amp; 4–10)</h3>
              <p class="guide-page-lead">
                Power-slide around glowing canyon corners, soar off jump ramps, and blast chasing alien drones!
              </p>
            </div>
          </div>
          <div class="guide-controls-grid">
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">${isTablet ? '🕹 Stick UP / DOWN' : 'W / ↑ &amp; S / ↓'}</span>
              <div class="guide-ctrl-label"><strong>Gas &amp; Manual Reverse</strong> — Drive forward or back up cleanly</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">${isTablet ? '🕹 Stick LEFT / RIGHT' : 'A / D or ← / →'}</span>
              <div class="guide-ctrl-label"><strong>Sharp Steering</strong> — Carve around banked neon curves</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">${isTablet ? '🔥 Hold DRIFT' : 'SHIFT + Turn'}</span>
              <div class="guide-ctrl-label"><strong>Power-Slide Drift</strong> — Fill the Drift Boost bar &amp; release for a mini-turbo burst!</div>
            </div>
            <div class="guide-ctrl-item">
              <span class="guide-ctrl-badge">${isTablet ? '🚀 JUMP · ❄ FREEZE' : 'Space · Click / F'}</span>
              <div class="guide-ctrl-label"><strong>Ramp Jump &amp; Freeze</strong> — Leap plasma fissures &amp; zap drones!</div>
            </div>
          </div>
          <div class="guide-tip-box good" style="margin-top: 10px;">
            <strong>🔥 Drift Pro Tip:</strong> Hold Drift into a curve until sparks turn gold/magenta (35%+), then let go for a huge turbo pop!
          </div>
        </div>
      `;
    }

    if (page === 3) {
      const freezeHint = this.mode === 'tablet' ? 'tap <strong>❄ FREEZE</strong>' : '<strong>Click / F</strong>';
      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">👾</span>
            <div>
              <h3 class="guide-page-heading">4. Rear-View Mirror &amp; Giant Boss Freeze-Stun</h3>
              <p class="guide-page-lead">
                Your live <strong>REAR CAM</strong> shows chasing aliens, flying drones, and the <strong>Giant Neon Alien Boss</strong> right behind you!
              </p>
            </div>
          </div>
          <div class="guide-mirror-demo">
            <div class="demo-mirror-box safe">
              <div class="demo-mirror-top"><span class="demo-dot green"></span> REAR CAM <em>CLEAR</em></div>
              <div class="demo-mirror-body">Watch the mirror for drones or Boss stomps behind your bumper!</div>
            </div>
            <div class="demo-mirror-box danger">
              <div class="demo-mirror-top"><span class="demo-dot pink"></span> REAR CAM <em>CORE OPEN! ❄</em></div>
              <div class="demo-mirror-body">Boss Weak-Spot Core glows cyan/gold — ${freezeHint} to freeze it solid for 4s!</div>
            </div>
          </div>
          <div class="guide-tip-box">
            <strong>💥 Boss Shockwaves:</strong> When the Giant Boss slams the deck, a glowing neon ring races toward you — tap <strong>Jump</strong> to hop right over it!
          </div>
        </div>
      `;
    }

    if (page === 4) {
      const boostKey = this.mode === 'tablet' ? 'BOOST' : 'B';
      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">💎</span>
            <div>
              <h3 class="guide-page-heading">5. Crystal Caves, Power-Ups &amp; 11 Visor Colors</h3>
              <p class="guide-page-lead">
                Master stealth cover, vertical climbs, and glowing neon pickups across all 10 levels!
              </p>
            </div>
          </div>
          <div class="guide-powerups-grid">
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🔦</div>
              <div><strong>Spotlight Stealth (L3)</strong> — Hide behind tall glowing crystal pillars so patrol cones don't spot you, OR freeze them!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🚀</div>
              <div><strong>Recharge Pads (L3)</strong> — Step on golden pads in the Vertical Crystal Shaft to instantly refill Jetpack fuel to 100%!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🛡</div>
              <div><strong>Neon Shield &amp; Boost</strong> — Shield blocks 1 bump/laser; hit <strong>${boostKey}</strong> or grab green Turbo pickups to zoom!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🎨</div>
              <div><strong>Unlockable Visors</strong> — Collect Stars across all 10 levels to unlock 11 neon visor tints (up to Emperor Rainbow!) in the <strong>VISORS</strong> picker!</div>
            </div>
          </div>
        </div>
      `;
    }

    if (page === 5) {
      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">🛒</span>
            <div>
              <h3 class="guide-page-heading">6. Coin Shop, 4 New Power-Ups &amp; New Aliens</h3>
              <p class="guide-page-lead">
                Levels 5–7 introduce supercharged pickups, <strong>Warp Portals</strong>, smashable barricades, and 3 wild alien enemies!
              </p>
            </div>
          </div>
          <div class="guide-powerups-grid">
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🧲</div>
              <div><strong>Star Magnet (8s)</strong> — Pulls nearby Stars &amp; Gold Coins straight into you or your Rover!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">⏱</div>
              <div><strong>Time-Slow Orb (4.5s)</strong> — Slows lasers, turrets, falling meteors &amp; chasing aliens to 40% speed!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">👻</div>
              <div><strong>Invisibility Cloak (6s)</strong> — Slip right past <strong>Laser Turrets</strong> &amp; <strong>Spotlight Patrols</strong> unseen!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">❄</div>
              <div><strong>Triple Freeze Wave</strong> — Fires a wide 3-beam frost fan freezing packs of <strong>Bouncy Jellies</strong>, <strong>Turrets</strong> &amp; <strong>Meteor Drones</strong>!</div>
            </div>
          </div>
          <div class="guide-tip-box good" style="margin-top: 10px;">
            <strong>🌀 Warp Portals &amp; 🛡 End Barrier:</strong> Step into matched color portals to warp across space chasms — and every finish pad now has a solid glowing force-field backstop!
          </div>
        </div>
      `;
    }

    if (page === 6) {
      const freezeHint = this.mode === 'tablet' ? 'tap <strong>❄ FREEZE</strong>' : '<strong>Click / F</strong>';
      return `
        <div class="guide-page">
          <div class="guide-page-hero">
            <span class="guide-hero-icon">👑</span>
            <div>
              <h3 class="guide-page-heading">7. Conveyors, Flickering Sky-Steps &amp; Emperor Finale</h3>
              <p class="guide-page-lead">
                Levels 8–10 unleash the ultimate moon adventure leading to the <strong>Golden Escape Rocket</strong> &amp; <strong>👑 Super Galaxy Trophy</strong>!
              </p>
            </div>
          </div>
          <div class="guide-powerups-grid">
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🌋</div>
              <div><strong>Conveyor Belts &amp; Plasma Pools (L8)</strong> — Ride green turbo belts forward, jump amber hazard belts &amp; pulsing plasma pools!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">🌌</div>
              <div><strong>Flickering Sky Platforms (L9)</strong> — Blink amber before fading for 1.5s — grab <strong>Time-Slow</strong> to slow their rhythm!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">⚔️</div>
              <div><strong>Twin Mini-Bosses (L10 Phase 1)</strong> — Outrun <strong>Crimson Warden</strong> &amp; <strong>Cobalt Mech</strong>; ${freezeHint} their open Cores!</div>
            </div>
            <div class="guide-pu-card">
              <div class="guide-pu-icon">👑</div>
              <div><strong>Galaxy Emperor (L10 Phase 2)</strong> — Drift the Citadel Bridge, stun the Emperor Core, and blast off in the <strong>Golden Rocket</strong>!</div>
            </div>
          </div>
          <div class="guide-tip-box good" style="margin-top: 10px;">
            <strong>👑 Super Galaxy Trophy:</strong> Defeat Level 10 to unlock the glowing <strong>Super Galaxy Trophy</strong> on your Title Screen &amp; Level Select!
          </div>
        </div>
      `;
    }

    return `
      <div class="guide-page">
        <div class="guide-page-hero">
          <span class="guide-hero-icon">🏁</span>
          <div>
            <h3 class="guide-page-heading">8. Checkpoints, Armor &amp; Instant Respawn</h3>
            <p class="guide-page-lead">
              Never worry about losing your whole run — Moon Dash is built for non-stop fun!
            </p>
          </div>
        </div>
        <div class="guide-cp-cards">
          <div class="guide-cp-card">
            <div class="guide-cp-title">🟢 Glowing Checkpoint Arches</div>
            <p>Every level has glowing Checkpoint Beacons (including the Level 4 Rover Hangar!) that lock in your progress with neon fireworks!</p>
          </div>
          <div class="guide-cp-card">
            <div class="guide-cp-title">💫 Instant BOING Respawn</div>
            <p>Fall in a fissure, touch a laser, or get tagged? Bounce right back to your latest checkpoint in under half a second — enemies get pushed safely back!</p>
          </div>
        </div>
        <div class="guide-tip-box good">
          <strong>🚀 Ready to practice?</strong> Tap <strong>Play With Tutorial</strong> to try Level 1's live interactive coach step-by-step!
        </div>
      </div>
    `;
  }
}
