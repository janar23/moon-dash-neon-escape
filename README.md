# Moon Dash: Neon Alien Escape

A kid-friendly, glow-in-the-dark neon 3D first-person moon escape browser game built with **Vite + Three.js + TypeScript**, playable on both **desktop** and **tablet** browsers with zero external runtime assets.

## 4-Level Neon Campaign

Levels unlock in order as you beat them (progress saved locally in `localStorage`):

1. **Level 1 · Neon Crater Run** *(On-Foot)* — Jump glowing moon rocks, float over wide craters with your **Low-Gravity Jetpack**, weave through pulsing laser gates, freeze chaser & patrol aliens, and sprint down the turbo ramp to the green **Escape Airlock**.
2. **Level 2 · Rover Ridge** *(Drift Moon Rover)* — Drive the **Moon Rover** across a wide neon lunar canyon with sweeping banked drift curves, jump ramps over glowing plasma fissures, turbo pads, and flying alien drones chasing right behind your bumper in the **Rear-View Mirror**.
3. **Level 3 · Crystal Laser Caves** *(Stealth & Vertical Climb)* — Dash through bright underground neon crystal caverns featuring **Moving Crystal Walls**, **Sneaky Spotlight Patrol Aliens** (hide behind glowing crystal cover pillars or blast them with the Freeze Ray!), **Crisscrossing Laser Grids**, and a multi-tier **Vertical Jetpack Crystal Shaft** with golden **Jetpack Recharge Pads** leading to the **Surface Airlock**.
4. **Level 4 · Mothership Escape** *(Giant Alien Boss Finale)* — Outrun the towering **Giant Neon Alien Boss** along the Mothership Escape Corridor, jump over expanding ground **Shockwave Slams**, freeze-stun its glowing **Weak-Spot Core** for 4 seconds, hop straight into the parked **Drift Moon Rover** at the Hangar Checkpoint for the **Final Launch Bridge Sprint**, and blast off in the **Launch Rocket** with neon fireworks and **Dancing Aliens**!

## Progression, Speed Medals, Visor Colors & Boss Trophy

- **Level Select & Unlock-in-Order**: Beat each level to unlock the next, or jump back anytime from **🗺 LEVELS** on the Title Screen, Pause Menu, or Victory Screen.
- **Speed Medals**: Every level awards **🥇 Gold**, **🥈 Silver**, and **🥉 Bronze** time medals shown on Level Select cards, the live HUD target pill, the Pause Menu, and Victory Screen (with upgrade celebration!).
- **Unlockable Neon Visor Colors**: Earn **Moon Stars ★** across all 4 levels (80 stars total) to unlock glowing helmet visor themes for free in **🎨 VISORS** — **Cyan Default (`0★`)**, **Electric Lime (`10★`)**, **Solar Gold (`25★`)**, **Hyper Magenta (`45★`)**, and animated **Cosmic Aurora (`65★`)**.
- **Boss Trophy**: Defeating Level 4 unlocks the glowing **🏆 Boss Trophy** badge on your Title Screen & Level Select!

## Interactive Tutorial & 6-Page How to Play Guide

- **Live In-Game Tutorial Coach (Level 1)**: Guides first-time players step-by-step through Move, Look, Rear-View Mirror (`REAR CAM`), Jump & Jetpack, Freeze Ray, and Speed Boost, adapting labels dynamically for Computer vs. Touch UI.
- **Contextual Rover & Boss Prompts**: Entering Moon Rover mode (Level 2 & Level 4 Hangar) and the Giant Boss finale displays quick, friendly move tips automatically.
- **6-Page "HOW TO PLAY" Field Guide**: Open anytime via **❓ HOW TO PLAY** or the top-right **`?`** HUD button, complete with a **Computer / Tablet** toggle covering all 4 levels, Rover drifting, Boss Freeze-Stuns, Medals, and Visor Colors.

## Controls

### On-Foot — Computer (Keyboard + Mouse)
- **Move**: `W A S D` or `Arrow Keys`
- **Look**: Click screen for mouse-look (Pointer Lock), click-and-drag to look, or hold `Q` / `E` to turn
- **Jump**: `Space` (floaty lunar gravity with coyote time & jump buffering)
- **Low-Gravity Jetpack**: Hold `Space` in mid-air or hold `Shift`
- **Freeze Ray**: `Left Click` or `F`
- **Speed Boost**: `B` (or auto-triggers on Speed Boots pickup)
- **Pause**: `P` or `Esc`

### Moon Rover Drift — Computer (Levels 2 & 4 Phase 2)
- **Drive Forward / Manual Reverse**: `W` / `↑` (gas) and `S` / `↓` (brake & manual reverse)
- **Steer**: `A` / `D` or `←` / `→`
- **Power-Slide Drift**: Hold `Shift` while steering around corners — fills the **Drift Boost** meter + neon tire sparks; release at `35%+` for a mini turbo surge!
- **Ramp Jump**: `Space`
- **Freeze Ray**: `Left Click` or `F` (aimed ahead to zap drones or stun the Giant Boss!)
- **Turbo Boost**: `B`

### Tablet / Touch (Auto-Switches On-Foot ↔ Rover Mode!)
Touch controls appear automatically on touch devices (and can be toggled anytime via **📱 Touch UI**):
- **Left Virtual Joystick**: Move (On-Foot) or Drive / Reverse + Steer (`DRIVE / REV` in Rover mode)
- **Right Screen Area (Drag)**: Look / aim around
- **On-Foot Buttons**: **🚀 JUMP / JET**, **❄ FREEZE**, **⚡ BOOST**
- **Rover Mode Buttons**: **🔥 DRIFT** (hold on turns & release for turbo!), **⚡ BOOST**, **❄ FREEZE**, **🚀 JUMP**

## Boss Tips (Level 4)
- Keep an eye on your live **REAR CAM** at top-center to see the Giant Boss stomping behind you.
- When the Boss slams the deck, jump over the expanding neon magenta **Shockwave Ring**.
- When the **BOSS CORE OPEN!** banner & gold/cyan core flash, fire your **Freeze Ray** (`Left Click` / `F` / **❄ FREEZE**) to freeze the Giant Boss solid for 4 seconds!
- In Phase 2's Rover Sprint, hit turbo pads, drift the sweeping Launch Bridge curves, and blast into the Launch Rocket Bay!

## Run & Build Locally

```bash
npm ci           # Or `npm install` — installs locked dev & runtime dependencies
npm run dev      # Start local dev server
npm run build    # Type-check (`tsc`) and build subpath-safe static bundle in dist/
npm run preview  # Preview the built app locally
```

## Hosting on GitHub Pages

The Vite build is configured with `base: './'` (`vite.config.ts`) so the static bundle in `dist/` runs identically at a root domain, under a GitHub Pages repository subpath (e.g. `https://<owner>.github.io/moon-dash-neon-escape/`), or in local preview.

A least-privilege GitHub Actions workflow is included at [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) (triggered on pushes to `main` and manual `workflow_dispatch`):

1. Ensure the repository is eligible for GitHub Pages (public repo on GitHub Free, or private repo on a paid plan that includes private Pages).
2. In GitHub, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Push to `main` or manually run **Deploy to GitHub Pages** from the **Actions** tab.
4. `public/.nojekyll` is copied into `dist/` so GitHub Pages serves static assets directly without Jekyll processing.

## Privacy & Security Posture

- **No backend & zero external runtime dependencies**: all neon textures, 3D geometry, SVG favicon (`public/favicon.svg`), and procedural Web Audio sci-fi SFX are generated in-browser with zero CDNs, API calls, or third-party scripts.
- **No accounts, logins, ads, or tracking**: only local campaign progress, best times/stars/medals, selected visor color, and tutorial completion state are stored in the player's browser `localStorage`.
- **Unlisted & search-engine blocking**:
  - `index.html` includes `<meta name="robots" content="noindex, nofollow, noarchive">` and `<meta name="referrer" content="no-referrer">`.
  - `public/robots.txt` blocks all crawlers (`User-agent: *` / `Disallow: /`).
- **Strict Content Security Policy (`<meta>` CSP)**:
  - `index.html` enforces `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none';` — blocking external scripts, network requests, plugins/objects, and form submissions.
- **GitHub Pages header limitation & alternatives**:
  - GitHub Pages does not allow custom HTTP response headers, so header-only directives (`frame-ancestors`, `X-Robots-Tag`, `Strict-Transport-Security`, `X-Content-Type-Options`) are not configurable there; browser enforcement relies on the `<meta>` CSP, referrer policy, and `robots.txt`.
  - If you make a repository public to use free GitHub Pages, double-check that your GitHub account uses a **noreply commit email** (so personal email addresses are not exposed in public git metadata) and keep personal info out of commits and docs.
  - If you want to keep the source repository **private** for free *and* add custom HTTP security headers (such as `X-Robots-Tag: noindex, nofollow` and `frame-ancestors 'none'`), consider deploying the same `dist/` build to **Cloudflare Pages** (which builds directly from a private repo with `npm run build` → `dist/`).
- Modular layout (`src/game/`, `src/levels/`, `src/entities/`, `src/ui/`, `src/audio/`).
