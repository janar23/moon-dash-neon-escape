/**
 * Zero-asset procedural Web Audio sci-fi synthesizer for Moon Dash (Levels 1–4).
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

  // Continuous Moon Rover engine hum nodes
  private roverOsc: OscillatorNode | null = null;
  private roverSubOsc: OscillatorNode | null = null;
  private roverGain: GainNode | null = null;
  private roverFilter: BiquadFilterNode | null = null;

  // Continuous drift tire skid synth nodes
  private driftOsc: OscillatorNode | null = null;
  private driftGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;

  public unlock(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      this.stopContinuousLoops();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public stopContinuousLoops(): void {
    this.setJetpackThruster(false);
    this.setRoverEngine(false, 0, false);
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

  /**
   * Smooth sci-fi electric Moon Rover hum + drift tire skid synth.
   * Pitch scales cleanly with rover speed (0..1 normalized).
   */
  public setRoverEngine(active: boolean, speedNorm: number, drifting: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) {
      active = false;
      drifting = false;
    }
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1.4, speedNorm));

    if (active) {
      if (!this.roverOsc) {
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        sub.type = 'sawtooth';
        osc.frequency.value = 68;
        sub.frequency.value = 34;
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        gain.gain.value = 0.0001;

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        sub.start();

        this.roverOsc = osc;
        this.roverSubOsc = sub;
        this.roverFilter = filter;
        this.roverGain = gain;
      }

      const baseFreq = 64 + clampedSpeed * 125;
      this.roverOsc!.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.roverSubOsc!.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      this.roverFilter!.frequency.setTargetAtTime(220 + clampedSpeed * 520, now, 0.05);
      this.roverGain!.gain.setTargetAtTime(0.06 + Math.min(0.11, clampedSpeed * 0.09), now, 0.06);
    } else if (this.roverGain) {
      this.roverGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    if (active && drifting) {
      if (!this.driftOsc) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.value = 310;
        filter.type = 'bandpass';
        filter.frequency.value = 980;
        filter.Q.value = 3.2;
        gain.gain.value = 0.0001;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start();

        this.driftOsc = osc;
        this.driftFilter = filter;
        this.driftGain = gain;
      }
      this.driftOsc!.frequency.setTargetAtTime(280 + clampedSpeed * 180, now, 0.04);
      this.driftFilter!.frequency.setTargetAtTime(860 + clampedSpeed * 540, now, 0.04);
      this.driftGain!.gain.setTargetAtTime(0.11, now, 0.04);
    } else if (this.driftGain) {
      this.driftGain.gain.setTargetAtTime(0.0001, now, 0.05);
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

  public playDriftTurboPop(): void {
    this.playTone(260, 880, 0.22, 'sawtooth', 0.2, 0);
    this.playTone(520, 1360, 0.24, 'triangle', 0.22, 0.04);
  }

  public playTurboPadWhoosh(): void {
    this.playTone(200, 1080, 0.28, 'sawtooth', 0.18, 0);
    this.playTone(440, 1620, 0.26, 'sine', 0.22, 0.05);
  }

  public playDroneBuzz(): void {
    this.playTone(360, 440, 0.1, 'sawtooth', 0.09, 0);
    this.playTone(440, 320, 0.11, 'sawtooth', 0.08, 0.09);
  }

  public playCrystalChime(): void {
    this.playTone(1046, 1568, 0.16, 'sine', 0.2, 0);
    this.playTone(1318, 2093, 0.22, 'triangle', 0.18, 0.07);
  }

  public playSpotlightAlert(): void {
    this.playTone(620, 940, 0.12, 'square', 0.14, 0);
    this.playTone(940, 620, 0.12, 'square', 0.12, 0.11);
  }

  public playBossStomp(): void {
    this.playTone(125, 36, 0.38, 'sawtooth', 0.32, 0);
    this.playTone(84, 28, 0.42, 'triangle', 0.28, 0.04);
  }

  public playShockwaveBoom(): void {
    this.playTone(190, 42, 0.44, 'sawtooth', 0.28, 0);
    this.playTone(420, 95, 0.32, 'square', 0.14, 0.02);
  }

  public playBossWeakSpotAlert(): void {
    this.playTone(740, 1110, 0.14, 'triangle', 0.22, 0);
    this.playTone(1110, 1480, 0.22, 'sine', 0.24, 0.11);
  }

  public playBossFreezeStun(): void {
    this.playTone(1320, 260, 0.22, 'sawtooth', 0.24, 0);
    this.playTone(880, 1760, 0.2, 'triangle', 0.26, 0.06);
    this.playTone(1760, 2349, 0.34, 'sine', 0.26, 0.16);
  }

  public playRoverEngage(): void {
    this.playTone(180, 420, 0.18, 'sawtooth', 0.2, 0);
    this.playTone(420, 840, 0.22, 'triangle', 0.24, 0.12);
    this.playTone(840, 1260, 0.28, 'sine', 0.22, 0.24);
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

  public playMedalFanfare(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.02, 0.24, 'triangle', 0.22, idx * 0.09);
    });
  }

  public playVisorUnlockSparkle(): void {
    const notes = [880, 1108.73, 1318.51, 1760, 2217.46];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.01, 0.18, 'sine', 0.18, idx * 0.06);
    });
  }

  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      this.playTone(
        freq,
        freq * 1.01,
        idx === notes.length - 1 ? 0.55 : 0.18,
        'triangle',
        0.26,
        idx * 0.11,
      );
    });
  }

  public playBossRocketFinaleJingle(): void {
    // Rocket ignition rumble + upbeat celebratory dance melody!
    this.playTone(90, 320, 0.9, 'sawtooth', 0.2, 0);
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
    melody.forEach((freq, idx) => {
      this.playTone(
        freq,
        freq * 1.01,
        idx === melody.length - 1 ? 0.65 : 0.16,
        idx % 2 === 0 ? 'triangle' : 'sine',
        0.24,
        0.18 + idx * 0.12,
      );
    });
  }

  public playTutorialStepDone(): void {
    this.playTone(587.33, 620, 0.11, 'sine', 0.2, 0);
    this.playTone(880, 920, 0.16, 'triangle', 0.22, 0.08);
  }

  public playTutorialComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(
        freq,
        freq * 1.02,
        idx === notes.length - 1 ? 0.32 : 0.13,
        'triangle',
        0.22,
        idx * 0.08,
      );
    });
  }

  // === Batch 1 New Procedural SFX (Coins, Shop, Armor, 4 Power-Ups, 3 Enemies, Portals, Barricades) ===

  public playCoinSparkle(): void {
    this.playTone(987.77, 1318.51, 0.09, 'sine', 0.2, 0);
    this.playTone(1318.51, 1975.53, 0.13, 'triangle', 0.18, 0.055);
  }

  public playShopPurchase(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 1.015, 0.16, 'triangle', 0.22, idx * 0.065);
    });
  }

  public playArmorHit(): void {
    this.playTone(720, 280, 0.14, 'square', 0.2, 0);
    this.playTone(1480, 920, 0.18, 'triangle', 0.22, 0.02);
  }

  public playBouncePadBoing(): void {
    this.playTone(170, 680, 0.22, 'sine', 0.28, 0);
    this.playTone(340, 1040, 0.2, 'triangle', 0.2, 0.05);
  }

  public playWarpWhoosh(): void {
    this.playTone(220, 1480, 0.24, 'sine', 0.22, 0);
    this.playTone(1120, 340, 0.28, 'triangle', 0.2, 0.08);
    this.playTone(660, 1760, 0.22, 'sine', 0.18, 0.14);
  }

  public playMagnetPulse(): void {
    this.playTone(320, 760, 0.18, 'sine', 0.22, 0);
    this.playTone(540, 1180, 0.22, 'triangle', 0.2, 0.09);
  }

  public playTimeSlowStart(): void {
    this.playTone(680, 135, 0.42, 'sawtooth', 0.18, 0);
    this.playTone(460, 95, 0.45, 'sine', 0.24, 0.04);
  }

  public playTimeSlowEnd(): void {
    this.playTone(150, 660, 0.3, 'sine', 0.2, 0);
    this.playTone(260, 880, 0.24, 'triangle', 0.16, 0.05);
  }

  public playCloakShimmer(): void {
    this.playTone(740, 1240, 0.24, 'sine', 0.18, 0);
    this.playTone(1100, 1620, 0.26, 'sine', 0.16, 0.08);
    this.playTone(880, 1480, 0.22, 'triangle', 0.14, 0.15);
  }

  public playTripleFreezeWave(): void {
    this.playTone(1650, 320, 0.24, 'sawtooth', 0.24, 0);
    this.playTone(1240, 2120, 0.2, 'triangle', 0.22, 0.03);
    this.playTone(820, 1760, 0.28, 'sine', 0.22, 0.08);
  }

  public playTurretCharge(): void {
    this.playTone(340, 880, 0.18, 'sawtooth', 0.1, 0);
  }

  public playTurretFire(): void {
    this.playTone(1180, 240, 0.15, 'sawtooth', 0.18, 0);
    this.playTone(860, 190, 0.12, 'square', 0.12, 0.02);
  }

  public playMeteorWhistle(): void {
    this.playTone(980, 340, 0.34, 'sine', 0.12, 0);
  }

  public playMeteorImpact(): void {
    this.playTone(145, 36, 0.36, 'sawtooth', 0.28, 0);
    this.playTone(280, 62, 0.28, 'square', 0.14, 0.02);
  }

  public playBarricadeSmash(): void {
    this.playTone(220, 75, 0.2, 'sawtooth', 0.24, 0);
    this.playTone(540, 1180, 0.18, 'triangle', 0.22, 0.05);
  }

  public playBarrierBump(): void {
    this.playTone(440, 620, 0.14, 'sine', 0.2, 0);
    this.playTone(620, 440, 0.14, 'triangle', 0.16, 0.07);
  }

  // === Batch 2 New Procedural SFX (Conveyors, Flicker Platforms, Lava, Twin Mini-Bosses, Emperor, Super Trophy!) ===

  public playConveyorWhoosh(isForward: boolean): void {
    if (isForward) {
      this.playTone(260, 680, 0.18, 'triangle', 0.14, 0);
      this.playTone(420, 920, 0.16, 'sine', 0.12, 0.04);
    } else {
      this.playTone(320, 175, 0.18, 'sawtooth', 0.11, 0);
      this.playTone(240, 140, 0.16, 'triangle', 0.1, 0.04);
    }
  }

  public playFlickerTick(): void {
    this.playTone(960, 720, 0.06, 'triangle', 0.09, 0);
  }

  public playLavaSizzle(): void {
    this.playTone(340, 90, 0.28, 'sawtooth', 0.22, 0);
    this.playTone(760, 210, 0.22, 'square', 0.12, 0.03);
  }

  public playTwinMiniBossRoar(): void {
    this.playTone(260, 110, 0.34, 'sawtooth', 0.22, 0);
    this.playTone(380, 155, 0.36, 'square', 0.16, 0.08);
    this.playTone(180, 520, 0.26, 'triangle', 0.18, 0.22);
  }

  public playEmperorFanfare(): void {
    const chords = [293.66, 369.99, 440, 587.33];
    chords.forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.36, 'sawtooth', 0.16, i * 0.09);
      this.playTone(f * 0.5, f * 0.5, 0.42, 'triangle', 0.18, i * 0.09);
    });
  }

  public playEmperorStomp(): void {
    this.playTone(105, 28, 0.46, 'sawtooth', 0.32, 0);
    this.playTone(190, 52, 0.38, 'square', 0.16, 0.04);
  }

  public playSuperTrophyVictoryMelody(): void {
    // Epic Golden Rocket ignition + celebratory multi-bar Galaxy Champion melody!
    this.playTone(85, 360, 0.95, 'sawtooth', 0.18, 0);
    const notes = [
      523.25, 659.25, 783.99, 1046.5,
      880.0, 1046.5, 1174.66, 1318.51,
      1046.5, 1318.51, 1567.98, 2093.0,
    ];
    notes.forEach((freq, idx) => {
      const isFinale = idx === notes.length - 1;
      this.playTone(
        freq,
        freq * 1.01,
        isFinale ? 0.85 : 0.17,
        idx % 2 === 0 ? 'triangle' : 'sine',
        isFinale ? 0.28 : 0.22,
        0.16 + idx * 0.11,
      );
      if (idx % 4 === 0 || isFinale) {
        this.playTone(freq * 0.5, freq * 0.5, isFinale ? 0.85 : 0.25, 'triangle', 0.14, 0.16 + idx * 0.11);
      }
    });
  }
}
