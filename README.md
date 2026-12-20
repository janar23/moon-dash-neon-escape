# Moon Dash: Neon Alien Escape

A kid-friendly, glow-in-the-dark neon 3D first-person moon escape browser game built with **Vite + Three.js + TypeScript**, playable on both **desktop** and **tablet** browsers with zero external runtime assets.

## Test Level 1 — Neon Crater Run

Dash across five glowing neon lunar zones to reach the green Escape Airlock before the aliens catch you:

1. **Zone 1 · Launch Pad Straightaway** — Wake up a bouncy neon alien, leap glowing moon rocks, and watch the chaser appear in your **real-time Rear-View Visor Mirror**.
2. **Zone 2 · Glowing Crater Canyon** — Launch off neon pads and fire your **Low-Gravity Jetpack** through floating neon rings to reach **Checkpoint Beacon 1**.
3. **Zone 3 · Laser Gate Alley** — Weave through vertical, horizontal, and timed pulsing neon laser gates while grabbing **Speed Boots** and **Shield** pickups on your way to **Checkpoint Beacon 2**.
4. **Zone 4 · Alien Ambush Zone** — Outrun chasing aliens behind you and blast spotlight-sweeping **Patrol Aliens** ahead with the **Freeze Ray** to turn them into glowing ice blocks for 4 seconds.
5. **Zone 5 · Final Sprint to the Escape Pad** — Blast down the neon turbo ramp, soar across the final mega-crater, and land in the glowing green **Escape Airlock** for neon fireworks and your run stats.

## Interactive Tutorial & How to Play

- **Live In-Game Tutorial Coach**: First-time players automatically get a kid-friendly 6-step on-screen coach during gameplay (**Move Forward**, **Look Around**, **Check Rear-View Mirror** with glowing `REAR CAM` beacon, **Jump & Jetpack**, **Fire Freeze Ray**, and **Speed Boost & Goal**). Each step auto-advances with a checkmark and gentle chime as you perform the move, adapts its labels dynamically between **Computer** and **Touch UI**, can be skipped anytime, and remembers completion in `localStorage`.
- **Step-by-Step "HOW TO PLAY" Guide**: Open from the **Title Screen**, **Pause Menu**, or the **`?`** visor HUD button to flip through 5 colorful neon pages (Goal, Controls with a **Computer / Tablet** toggle, Rear-View Mirror & Alien Warning, Power-Ups, and Checkpoints & Instant Respawn) or hit **Play With Tutorial / Replay Tutorial** anytime.

## Controls

### Computer (Keyboard + Mouse)
- **Move**: `W A S D` or `Arrow Keys`
- **Look**: Click the screen for mouse-look (Pointer Lock), click-and-drag to look, or hold `Q` / `E` for gentle left / right turning
- **Jump**: `Space` (floaty moon gravity with coyote time and jump buffering)
- **Low-Gravity Jetpack**: Hold `Space` in mid-air or hold `Shift`
- **Freeze Ray**: `Left Click` or `F`
- **Speed Boost**: `B` (or auto-triggers when picking up Speed Boots)
- **Pause**: `P` or `Esc`
- **How to Play / Touch UI / Mute**: Click **`?`**, **Touch UI**, or **Sound** in the top-right HUD

### Tablet / Touch
Touch controls appear automatically on touch devices (and can be toggled anytime via **Touch UI**):
- **Left Virtual Joystick**: Move in any direction
- **Right Screen Area (Drag)**: Look around
- **JUMP / JET**: Tap to jump, hold in air for Low-Gravity Jetpack
- **FREEZE**: Fire the Freeze Ray (with generous kid/tablet aim assist)
- **BOOST**: Trigger Speed Boost
- **How to Play / Pause**: Tap **`?`** or **`⏸`** in the top-right HUD

## Run & Build Locally

```bash
npm install
npm run dev      # Start local dev server
npm run build    # Type-check and build production bundle in dist/
npm run preview  # Preview the built app locally
```

## Privacy & Architecture
- **Zero external runtime assets or CDNs**: all neon textures, 3D geometry, and Web Audio sci-fi SFX are generated procedurally in-browser.
- **No accounts, logins, ads, or tracking**: only optional local best time, best star count, and tutorial completion state are stored in `localStorage`.
- Modular layout (`src/game/`, `src/levels/`, `src/entities/`, `src/ui/`, `src/audio/`) ready for Levels 2–4 (see [PLAN.md](PLAN.md) and [HANDOFF.md](HANDOFF.md)).
