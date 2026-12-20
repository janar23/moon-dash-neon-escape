# Moon Dash: Neon Alien Escape — Game Plan

## Locked-In Design Choices
- **Camera**: First-person (looking through the astronaut helmet visor)
- **Genre / Goal**: 3D obstacle race (jump craters, rocks, and laser gates to reach the escape pad)
- **Aliens**: Mix of alien types across levels + a giant Alien Boss in the finale
- **Moves & Power-Ups**:
  - Low-gravity jetpack
  - Freeze ray (freezes aliens temporarily)
  - Speed boots & shield (faster sprint + blocks one bump)
  - Moon rover (saved for Level 2!)
- **World Style**: Glow-in-the-dark neon (dark starry space sky, glowing neon craters, crystals, and laser gates)
- **Spotting Chasers**: Real-time **rear-view visor mirror** at the top of the screen
- **When Caught**: **Instant checkpoint** respawn at the last glowing beacon (never loses all progress)
- **Controls**: Both **computer** (keyboard + mouse) and **tablet** (touch joystick + big action buttons)
- **Rollout**: Build and tune **Test Level 1** first, then expand into Levels 2–4

---

## Controls & Helmet Visor HUD
- **Computer**: `WASD` / Arrow keys to move, mouse (or drag) to look, `Space` to jump, hold `Space` / `Shift` for jetpack, Left-click or `F` to fire Freeze Ray, `E` for Speed Boost
- **Tablet / Touch**: Left virtual joystick to move, drag right side to look, big glowing **Jump / Jetpack**, **Freeze**, and **Boost** buttons
- **Visor Overlay**:
  - Top-center **rear-view mirror** showing aliens chasing behind you
  - Jetpack fuel arc, Freeze Ray cooldown glow, active Shield bubble ring, Speed Boost trail, and Escape Pad distance bar
  - Mute toggle for procedural sci-fi sound effects (jump whoosh, jetpack hum, freeze zap, alien boops, checkpoint chime, victory fanfare)

---

## Test Level 1 — Neon Crater Run (Build First)
Fast, exciting ~60–90 second obstacle course that nails the core feel:
1. **Launch Pad Straightaway** — Quick 3-second intro where you wake up a glowing neon alien; teaches jumping neon rocks and checking the rear-view mirror.
2. **Glowing Crater Canyon** — Wide craters lined with neon rings; use the **Low-Gravity Jetpack** to float across. Hits **Checkpoint Beacon 1**.
3. **Laser Gate Alley** — Timed pulsing neon laser gates (duck/time/jump) plus **Speed Boots & Shield** pickups. Hits **Checkpoint Beacon 2**.
4. **Alien Ambush Zone** — **Chaser Aliens** behind + **Patrol Aliens** ahead with glowing spotlight cones; blast them with the **Freeze Ray** to turn them into glowing ice blocks for 4 seconds!
5. **Final Sprint to the Escape Pad** — Downhill neon turbo strip, final big crater leap, glowing green **Escape Airlock**, fireworks, stats (time, aliens frozen, stars), and instant replay.

---

## Multi-Level Roadmap (After Level 1 Feels Great)
- **Level 2 — Rover Ridge**: Drive the **Moon Rover** across a wide neon crater track with jump ramps, turbo pads, and flying alien drones chasing your bumper.
- **Level 3 — Crystal Laser Caves**: Tighter underground neon tunnels, moving crystal walls, crisscrossing laser grids, sneaky spotlight patrol aliens, and vertical jetpack climbs.
- **Level 4 — Mothership Escape (Boss Finale)**: Outrun the **Giant Neon Alien Boss** smashing platforms behind you, mixing on-foot freeze-ray stun windows with a final rover sprint straight into the launch rocket.

---

## Kid-Safe & Resumable Setup
- Runs in any modern desktop or tablet browser (Three.js + Vite, zero installs for players)
- No accounts, logins, ads, or personal info stored — only optional local best times/stars in `localStorage`
- Step-by-step commits and `HANDOFF.md` so work stays easy to pause and continue
- Browser-tested on desktop and tablet viewport sizes before finishing

---

## Build Steps for Test Level 1
1. Create/set up repo with Vite + Three.js + `HANDOFF.md` and confirm neon moon skybox runs cleanly.
2. Build first-person low-gravity movement, jump, jetpack, desktop + tablet controls, and helmet visor HUD.
3. Build Level 1 course geometry: craters, rocks, pulsing laser gates, checkpoints, and Escape Airlock.
4. Add neon Chaser & Patrol aliens, real-time rear-view mirror, Freeze Ray, Speed Boots & Shield pickups, and instant checkpoint respawn.
5. Add Web Audio sci-fi SFX, intro beat, win screen, desktop + tablet browser playtesting, and push to GitHub (plus GitHub Pages if enabled).
