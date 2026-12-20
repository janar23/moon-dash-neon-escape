# Moon Dash: Neon Alien Escape

A kid-friendly, glow-in-the-dark neon 3D first-person moon escape browser game built with **Vite + Three.js + TypeScript**, playable on both **desktop** and **tablet** browsers with zero external runtime assets.

## Test Level 1 — Neon Crater Run

Dash across five glowing neon lunar zones to reach the green Escape Airlock before the aliens catch you:

1. **Zone 1 · Launch Pad Straightaway** — Wake up a bouncy neon alien, leap glowing moon rocks, and watch the chaser appear in your **real-time Rear-View Visor Mirror**.
2. **Zone 2 · Glowing Crater Canyon** — Launch off neon pads and fire your **Low-Gravity Jetpack** through floating neon rings to reach **Checkpoint Beacon 1**.
3. **Zone 3 · Laser Gate Alley** — Weave through vertical, horizontal, and timed pulsing neon laser gates while grabbing **Speed Boots** and **Shield** pickups on your way to **Checkpoint Beacon 2**.
4. **Zone 4 · Alien Ambush Zone** — Outrun chasing aliens behind you and blast spotlight-sweeping **Patrol Aliens** ahead with the **Freeze Ray** to turn them into glowing ice blocks for 4 seconds.
5. **Zone 5 · Final Sprint to the Escape Pad** — Blast down the neon turbo ramp, soar across the final mega-crater, and land in the glowing green **Escape Airlock** for neon fireworks and your run stats.

## Controls

### Computer (Keyboard + Mouse)
- **Move**: `W A S D` or `Arrow Keys`
- **Look**: Click the screen for mouse-look (Pointer Lock), click-and-drag to look, or hold `Q` / `E` for gentle turning
- **Jump**: `Space` (floaty moon gravity with coyote time and jump buffering)
- **Low-Gravity Jetpack**: Hold `Space` in mid-air or hold `Shift`
- **Freeze Ray**: `Left Click` or `F`
- **Speed Boost**: `E` (or auto-triggers when picking up Speed Boots)
- **Pause**: `P` or `Esc`
- **Touch UI Preview / Mute**: Click **Touch UI** or **Sound** in the top-right HUD

### Tablet / Touch
Touch controls appear automatically on touch devices (and can be toggled anytime via **Touch UI**):
- **Left Virtual Joystick**: Move in any direction
- **Right Screen Area (Drag)**: Look around
- **JUMP / JET**: Tap to jump, hold in air for Low-Gravity Jetpack
- **FREEZE**: Fire the Freeze Ray (with generous kid/tablet aim assist)
- **BOOST**: Trigger Speed Boost

## Run & Build Locally

```bash
npm install
npm run dev      # Start local dev server
npm run build    # Type-check and build production bundle in dist/
npm run preview  # Preview the built app locally
```

## Privacy & Architecture
- **Zero external runtime assets or CDNs**: all neon textures, 3D geometry, and Web Audio sci-fi SFX are generated procedurally in-browser.
- **No accounts, logins, ads, or tracking**: only optional local best time and best star count are stored in `localStorage`.
- Modular layout (`src/game/`, `src/levels/`, `src/entities/`, `src/ui/`, `src/audio/`) ready for Levels 2–4 (see [PLAN.md](PLAN.md) and [HANDOFF.md](HANDOFF.md)).
