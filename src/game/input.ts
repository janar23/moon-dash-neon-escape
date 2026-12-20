/**
 * Unified Desktop + Tablet Input Controller.
 *
 * Desktop:
 *  - WASD / Arrow keys: move
 *  - Click canvas: Pointer Lock mouse look (with smooth click-and-drag fallback)
 *  - Q / E: gentle left / right turning
 *  - Space: Jump; hold Space in air or Shift: Low-Gravity Jetpack
 *  - Left Click or F: Freeze Ray
 *  - B: Speed Boost
 *  - P / Escape: Pause
 *
 * Tablet / Touch:
 *  - Left virtual joystick: move
 *  - Right drag zone: look
 *  - Big thumb buttons: Jump/Jetpack, Freeze, Boost
 */

export interface InputCallbacks {
  onJumpPressed: () => void;
  onFreezePressed: () => void;
  onBoostPressed: () => void;
  onPauseToggle: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onTouchUiChange?: (enabled: boolean) => void;
}

export class InputController {
  public moveX = 0; // -1 left, +1 right
  public moveZ = 0; // -1 backward, +1 forward
  public jumpHeld = false;
  public jetpackHeld = false;
  public driftHeld = false;
  public lookDeltaX = 0;
  public lookDeltaY = 0;
  public isPointerLocked = false;
  public touchUiEnabled = false;

  private readonly keys = new Set<string>();
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: InputCallbacks;
  private isPlaying = false;

  // Desktop mouse drag fallback state
  private mouseDragging = false;
  private mouseDownX = 0;
  private mouseDownY = 0;
  private mouseMovedDist = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Touch joystick state
  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyX = 0;
  private joyY = 0;
  private readonly joyMaxRadius = 46;

  // Touch look state
  private lookPointerId: number | null = null;
  private lastTouchLookX = 0;
  private lastTouchLookY = 0;

  // Touch jump/jetpack & drift state
  private touchJumpHeld = false;
  private touchDriftHeld = false;

  // DOM references for touch controls
  private readonly touchLayer: HTMLElement;
  private readonly joystickZone: HTMLElement;
  private readonly joystickKnob: HTMLElement;
  private readonly touchLookZone: HTMLElement;
  private readonly touchJumpBtn: HTMLElement;
  private readonly touchFreezeBtn: HTMLElement;
  private readonly touchBoostBtn: HTMLElement;
  private readonly touchDriftBtn: HTMLElement;

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.touchLayer = document.getElementById('touch-layer')!;
    this.joystickZone = document.getElementById('joystick-zone')!;
    this.joystickKnob = document.getElementById('joystick-knob')!;
    this.touchLookZone = document.getElementById('touch-look-zone')!;
    this.touchJumpBtn = document.getElementById('touch-jump')!;
    this.touchFreezeBtn = document.getElementById('touch-freeze')!;
    this.touchBoostBtn = document.getElementById('touch-boost')!;
    this.touchDriftBtn = document.getElementById('touch-drift')!;

    this.touchUiEnabled = this.detectTouchDevice();
    this.bindDesktopEvents();
    this.bindTouchEvents();
  }

  private detectTouchDevice(): boolean {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      'ontouchstart' in window
    );
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (!playing) {
      this.clearTransientState();
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
    this.syncTouchVisibility();
  }

  public setTouchUiEnabled(enabled: boolean): void {
    const changed = this.touchUiEnabled !== enabled;
    this.touchUiEnabled = enabled;
    this.syncTouchVisibility();
    if (changed) {
      this.callbacks.onTouchUiChange?.(enabled);
    }
  }

  public syncTouchVisibility(): void {
    const show = this.isPlaying && this.touchUiEnabled;
    this.touchLayer.classList.toggle('hidden', !show);
    document.body.classList.toggle('touch-ui-active', show);
  }

  public clearTransientState(): void {
    this.keys.clear();
    this.mouseDragging = false;
    this.joyPointerId = null;
    this.lookPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.touchJumpHeld = false;
    this.touchDriftHeld = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.joystickKnob.style.transform = 'translate(0px, 0px)';
    this.touchJumpBtn.classList.remove('pressed');
    this.touchFreezeBtn.classList.remove('pressed');
    this.touchBoostBtn.classList.remove('pressed');
    this.touchDriftBtn.classList.remove('pressed');
  }

  public sample(dt: number): { lookX: number; lookY: number } {
    // Combine keyboard + virtual joystick
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz -= 1;

    let mx = kx + this.joyX;
    let mz = kz + this.joyY;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    this.moveX = mx;
    this.moveZ = mz;

    const spaceHeld = this.keys.has('Space');
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.jumpHeld = spaceHeld || this.touchJumpHeld;
    this.jetpackHeld = spaceHeld || shiftHeld || this.touchJumpHeld;
    this.driftHeld = shiftHeld || this.touchDriftHeld;

    // Gentle Q / E turning (always conflict-free; Speed Boost uses B)
    const turnSpeed = 1.65 * dt;
    if (this.keys.has('KeyQ')) {
      this.lookDeltaX -= turnSpeed / 0.0024;
    }
    if (this.keys.has('KeyE')) {
      this.lookDeltaX += turnSpeed / 0.0024;
    }

    const out = { lookX: this.lookDeltaX, lookY: this.lookDeltaY };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return out;
  }

  private bindDesktopEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        // Escape also exits pointer lock in browsers; pause if playing
        if (this.isPlaying) {
          this.callbacks.onPauseToggle();
        }
        return;
      }

      if (!this.isPlaying) return;

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      const firstPress = !this.keys.has(e.code);
      this.keys.add(e.code);

      if (firstPress) {
        if (e.code === 'Space') {
          this.callbacks.onJumpPressed();
        } else if (e.code === 'KeyF') {
          this.callbacks.onFreezePressed();
        } else if (e.code === 'KeyB') {
          this.callbacks.onBoostPressed();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDragging = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
      this.callbacks.onPointerLockChange(this.isPointerLocked);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.isPlaying || e.button !== 0) return;

      if (this.isPointerLocked) {
        this.callbacks.onFreezePressed();
        return;
      }

      this.mouseDragging = true;
      this.mouseDownX = e.clientX;
      this.mouseDownY = e.clientY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.mouseMovedDist = 0;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isPlaying) return;

      if (this.isPointerLocked) {
        this.lookDeltaX += e.movementX;
        this.lookDeltaY += e.movementY;
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.mouseMovedDist += Math.hypot(dx, dy);
        // Drag-to-look (natural horizontal pan)
        this.lookDeltaX += dx * 1.45;
        this.lookDeltaY += dy * 1.25;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.mouseDragging) return;
      this.mouseDragging = false;

      if (!this.isPlaying || e.button !== 0) return;

      // Short click on canvas fires Freeze Ray AND gracefully requests pointer lock on desktop
      if (this.mouseMovedDist < 8 && !this.touchUiEnabled) {
        this.callbacks.onFreezePressed();
        if (
          Math.hypot(e.clientX - this.mouseDownX, e.clientY - this.mouseDownY) < 8 &&
          this.canvas.requestPointerLock
        ) {
          try {
            const maybePromise = this.canvas.requestPointerLock() as unknown as Promise<void> | void;
            if (maybePromise && typeof maybePromise.catch === 'function') {
              maybePromise.catch(() => {
                // Pointer lock can be declined in sandboxed previews; drag-look remains active.
              });
            }
          } catch {
            // Gracefully stay in click-and-drag look mode.
          }
        }
      }
    });
  }

  private bindTouchEvents(): void {
    // Auto-switch on Touch UI the first time a real touch interaction occurs
    window.addEventListener(
      'touchstart',
      () => {
        if (!this.touchUiEnabled) {
          this.setTouchUiEnabled(true);
        }
      },
      { passive: true },
    );

    // Virtual Joystick
    this.joystickZone.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      this.joystickZone.setPointerCapture(e.pointerId);
      const rect = this.joystickZone.querySelector('.joystick-base')!.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width * 0.5;
      this.joyCenterY = rect.top + rect.height * 0.5;
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const resetJoystick = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    };
    this.joystickZone.addEventListener('pointerup', resetJoystick);
    this.joystickZone.addEventListener('pointercancel', resetJoystick);

    // Right-side drag-to-look area
    this.touchLookZone.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      this.lookPointerId = e.pointerId;
      this.lastTouchLookX = e.clientX;
      this.lastTouchLookY = e.clientY;
      this.touchLookZone.setPointerCapture(e.pointerId);
    });

    this.touchLookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.lastTouchLookX;
      const dy = e.clientY - this.lastTouchLookY;
      this.lastTouchLookX = e.clientX;
      this.lastTouchLookY = e.clientY;
      this.lookDeltaX += dx * 1.9;
      this.lookDeltaY += dy * 1.4;
    });

    const endLook = (e: PointerEvent) => {
      if (e.pointerId === this.lookPointerId) {
        this.lookPointerId = null;
      }
    };
    this.touchLookZone.addEventListener('pointerup', endLook);
    this.touchLookZone.addEventListener('pointercancel', endLook);

    // JUMP / JETPACK thumb button
    this.touchJumpBtn.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      this.touchJumpBtn.setPointerCapture(e.pointerId);
      this.touchJumpBtn.classList.add('pressed');
      this.touchJumpHeld = true;
      this.callbacks.onJumpPressed();
    });

    const releaseJump = () => {
      this.touchJumpHeld = false;
      this.touchJumpBtn.classList.remove('pressed');
    };
    this.touchJumpBtn.addEventListener('pointerup', releaseJump);
    this.touchJumpBtn.addEventListener('pointercancel', releaseJump);

    // FREEZE RAY thumb button
    this.touchFreezeBtn.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      this.touchFreezeBtn.classList.add('pressed');
      this.callbacks.onFreezePressed();
    });
    const releaseFreeze = () => this.touchFreezeBtn.classList.remove('pressed');
    this.touchFreezeBtn.addEventListener('pointerup', releaseFreeze);
    this.touchFreezeBtn.addEventListener('pointercancel', releaseFreeze);

    // SPEED BOOST thumb button
    this.touchBoostBtn.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      this.touchBoostBtn.classList.add('pressed');
      this.callbacks.onBoostPressed();
    });
    const releaseBoost = () => this.touchBoostBtn.classList.remove('pressed');
    this.touchBoostBtn.addEventListener('pointerup', releaseBoost);
    this.touchBoostBtn.addEventListener('pointercancel', releaseBoost);

    // DRIFT thumb button (Rover mode)
    this.touchDriftBtn.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      this.touchDriftBtn.setPointerCapture(e.pointerId);
      this.touchDriftBtn.classList.add('pressed');
      this.touchDriftHeld = true;
    });
    const releaseDrift = () => {
      this.touchDriftHeld = false;
      this.touchDriftBtn.classList.remove('pressed');
    };
    this.touchDriftBtn.addEventListener('pointerup', releaseDrift);
    this.touchDriftBtn.addEventListener('pointercancel', releaseDrift);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const angle = Math.atan2(dy, dx);
    const nx = Math.cos(angle) * clamped;
    const ny = Math.sin(angle) * clamped;

    this.joystickKnob.style.transform = `translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px)`;
    this.joyX = nx / this.joyMaxRadius;
    this.joyY = -ny / this.joyMaxRadius; // Up on screen = forward (+1)
  }
}
