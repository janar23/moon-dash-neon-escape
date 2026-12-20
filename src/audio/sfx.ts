/**
 * Zero-asset procedural Web Audio sci-fi synthesizer for Moon Dash.
 * Unlocks cleanly on first user tap/click and supports instant muting.
 */
export class SfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public muted = false;

  // Continuous jetpack thruster nodes
  private jetpackOsc: OscillatorNode | null = null;
  private jetpackGain: GainNode | null = null;
  private jetpackFilter: BiquadFilterNode | null = null;

  public unlock(): void {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.34;
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore audio init errors in restricted headless environments
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.setJetpackThruster(false);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setJetpackThruster(active: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) {
      active = false;
    }
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    if (active) {
      if (!this.jetpackOsc) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.value = 92;
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        gain.gain.value = 0.0001;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start();

        this.jetpackOsc = osc;
        this.jetpackFilter = filter;
        this.jetpackGain = gain;
      }
      this.jetpackGain!.gain.setTargetAtTime(0.2, now, 0.05);
      this.jetpackFilter!.frequency.setTargetAtTime(520, now, 0.06);
      this.jetpackOsc!.frequency.setTargetAtTime(108, now, 0.06);
    } else if (this.jetpackGain) {
      this.jetpackGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.28,
    delay = 0,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(): void {
    this.playTone(220, 560, 0.19, 'sine', 0.26);
    this.playTone(320, 680, 0.14, 'triangle', 0.14, 0.03);
  }

  public playLaunchPad(): void {
    this.playTone(180, 920, 0.34, 'sawtooth', 0.18);
    this.playTone(360, 1240, 0.28, 'triangle', 0.22, 0.04);
  }

  public playFreezeZap(): void {
    this.playTone(1450, 290, 0.17, 'sawtooth', 0.22);
    this.playTone(980, 1900, 0.12, 'sine', 0.18, 0.02);
  }

  public playAlienFrozen(): void {
    this.playTone(880, 1320, 0.14, 'triangle', 0.26, 0);
    this.playTone(1320, 1760, 0.18, 'sine', 0.24, 0.07);
    this.playTone(2093, 1960, 0.24, 'sine', 0.16, 0.14);
  }

  public playAlienUnfreeze(): void {
    this.playTone(640, 320, 0.14, 'triangle', 0.18);
    this.playTone(420, 580, 0.12, 'sine', 0.14, 0.07);
  }

  public playShieldPickup(): void {
    this.playTone(440, 660, 0.16, 'sine', 0.24, 0);
    this.playTone(660, 880, 0.18, 'triangle', 0.24, 0.08);
    this.playTone(880, 1320, 0.24, 'sine', 0.2, 0.16);
  }

  public playShieldShatter(): void {
    this.playTone(920, 210, 0.26, 'sawtooth', 0.25, 0);
    this.playTone(1350, 520, 0.22, 'triangle', 0.2, 0.04);
  }

  public playSpeedBoost(): void {
    this.playTone(240, 980, 0.32, 'sawtooth', 0.18, 0);
    this.playTone(480, 1440, 0.28, 'sine', 0.22, 0.05);
  }

  public playAlienWarningBoop(): void {
    this.playTone(540, 720, 0.09, 'square', 0.1, 0);
    this.playTone(720, 480, 0.1, 'square', 0.1, 0.1);
  }

  public playAlienWakeup(): void {
    this.playTone(280, 640, 0.14, 'square', 0.16, 0);
    this.playTone(640, 380, 0.12, 'square', 0.16, 0.14);
    this.playTone(380, 860, 0.2, 'sawtooth', 0.16, 0.26);
  }

  public playStarSparkle(): void {
    this.playTone(784, 1046, 0.11, 'sine', 0.22, 0);
    this.playTone(1046, 1568, 0.16, 'triangle', 0.22, 0.06);
  }

  public playCheckpoint(): void {
    this.playTone(523, 523, 0.14, 'triangle', 0.24, 0);
    this.playTone(659, 659, 0.14, 'triangle', 0.24, 0.1);
    this.playTone(784, 1046, 0.28, 'sine', 0.28, 0.2);
  }

  public playRespawnBoing(): void {
    this.playTone(240, 520, 0.14, 'sine', 0.26, 0);
    this.playTone(520, 290, 0.14, 'sine', 0.22, 0.1);
    this.playTone(290, 620, 0.22, 'triangle', 0.22, 0.2);
  }

  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.01, idx === notes.length - 1 ? 0.55 : 0.18, 'triangle', 0.26, idx * 0.11);
    });
  }

  public playTutorialStepDone(): void {
    this.playTone(587.33, 620, 0.11, 'sine', 0.2, 0);
    this.playTone(880, 920, 0.16, 'triangle', 0.22, 0.08);
  }

  public playTutorialComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.02, idx === notes.length - 1 ? 0.32 : 0.13, 'triangle', 0.22, idx * 0.08);
    });
  }
}
