# Moon Dash: Neon Alien Escape

A kid-friendly, glow-in-the-dark neon 3D first-person moon escape browser game built with **Vite + Three.js + TypeScript**, playable on both **desktop** and **tablet** browsers with zero external runtime assets.

## 10-Level Neon Campaign

Levels unlock in order as you beat them (progress, coins, upgrades, trophies & visors saved locally in `localStorage`):

1. **Level 1 · Neon Crater Run** *(On-Foot)* — Jump glowing moon rocks, float over wide craters with your **Low-Gravity Jetpack**, weave through pulsing laser gates, freeze chaser & patrol aliens, and sprint down the turbo ramp to the green **Escape Airlock**.
2. **Level 2 · Rover Ridge** *(Drift Moon Rover)* — Drive the **Moon Rover** across a wide neon lunar canyon with sweeping banked drift curves, jump ramps over glowing plasma fissures, turbo pads, and flying alien drones chasing right behind your bumper in the **Rear-View Mirror**.
3. **Level 3 · Crystal Laser Caves** *(Stealth & Vertical Climb)* — Dash through bright underground neon crystal caverns featuring **Moving Crystal Walls**, **Sneaky Spotlight Patrol Aliens** (hide behind glowing crystal cover pillars or blast them with the Freeze Ray!), **Crisscrossing Laser Grids**, and a multi-tier **Vertical Jetpack Crystal Shaft** with golden **Jetpack Recharge Pads** leading to the **Surface Airlock**.
4. **Level 4 · Mothership Escape** *(Giant Alien Boss)* — Outrun the towering **Giant Neon Alien Boss** along the Mothership Escape Corridor, jump over expanding ground **Shockwave Slams**, freeze-stun its glowing **Weak-Spot Core** for 4 seconds, hop straight into the parked **Drift Moon Rover** at the Hangar Checkpoint for the **Final Launch Bridge Sprint**, and blast off in the **Launch Rocket** with neon fireworks and **Dancing Aliens** to earn the **🏆 Boss Trophy**!
5. **Level 5 · Bouncy Bubble Speedway** *(Bubble Bounce Pads + Mid-Level Drift Moon Rover)* — Bounce across glowing pastel-neon bubble domes using giant **Spring Bounce Pads**, freeze packs of **Bouncy Jelly Aliens** with the **Triple Freeze Wave**, vacuum Stars & Gold Coins with the **Star Magnet**, and swap into the **Drift Moon Rover** at the mid-level Bubble Hangar for a sweeping bubble canyon race to the **Bubble Finish Bay**!
6. **Level 6 · Meteor Storm Highway** *(Pure High-Speed Drift Moon Rover Race)* — Race across a glowing storm highway orbiting a ringed gas giant! Choose between the high-risk **Split Express Coin/Turbo Lane** packed with **Breakable Neon Barricades** (smash right through with Turbo/Drift boost for bonus coins!) or the wider drift lane while dodging **Meteor Drones** dropping telegraphed glowing red/gold target rings & falling meteors!
7. **Level 7 · Warp Maze & Rover Gauntlet** *(Warp Portals + Turrets + Rover Exit Bridge)* — Navigate an electric-violet orbital space station through matched **Color-Coded Warp Portals** (Cyan, Magenta, Gold), slip past **Laser Turrets** & **Spotlight Patrols** using the **Invisibility Cloak** or freeze turrets shut for 5 seconds, then roar across the final **Drift Moon Rover Exit Bridge** flanked by Laser Turrets & Meteor Drones to the **Station Airlock**!
8. **Level 8 · Lava Core Turbo Factory** *(Conveyor Belts + Plasma Pools + Lava Bridge Drift Rover)* — Sprint through a glowing volcanic obsidian-amber-magenta industrial core riding turbo forward **Conveyor Belts**, overcoming reverse & sideways hazard belts, leaping pulsing **Plasma Pools**, and swapping into the **Drift Moon Rover** at the Core Hangar for a split-lane **Lava Bridge Drift Race** past **Breakable Barricades** & **Meteor Drones** to the **Core Escape Bay**!
9. **Level 9 · Asteroid Sky-Bridge GP** *(Flickering Sky Platforms + Warp Portals + Orbital Rover GP)* — Ascend an aurora-lit nebula sky-bridge surrounded by floating asteroids, timing **Disappearing / Flickering Stepping Platforms** (slowed by **Time-Slow Orb**!), riding **Spring Bounce Pads** & **Color-Coded Warp Portals**, sneaking past **Spotlight Patrols** & **Laser Turrets**, and launching into a sweeping high-altitude **Drift Moon Rover Grand Prix** with twin mega gap jumps to the **Citadel Dock**!
10. **Level 10 · Galaxy Emperor Finale** *(Twin Mini-Bosses + Galaxy Emperor Boss + Hyper-Rover Escape + Mega Parade)* — Storm the regal gold-violet-cyan **Neon Galaxy Citadel** chased in Phase 1 by the **Twin Mini-Bosses** (*Crimson Laser Warden* & *Cobalt Meteor Mech*), freeze-stun their open Weak-Spot Cores, hop into the **Hyper-Rover** at the Citadel Hangar to awaken the towering crowned **👑 Galaxy Emperor Boss**, outrun its Shockwave Slams & Meteor Barrages, and soar straight into the **Golden Galaxy Escape Rocket** for rainbow fireworks, a **Mega Dancing Alien Troupe** parade, and the **👑 Super Galaxy Trophy**!

Every finish zone across all 10 levels features a **solid glowing neon force-field backstop & side-wing barrier** so players and turbo-boosting Moon Rovers can never zoom off behind the finish pad.

## Coin Upgrade Shop, 6 Power-Ups, Speed Medals, 11 Visor Colors & Dual Trophies

- **🪙 Gold Coins & 🛒 Upgrade Shop**: Collect spinning Gold Coins along every level (Levels 1–10) plus generous Speed Medal & First-Clear coin bonuses (`Bronze +15`, `Silver +25`, `Gold +40`, `First Clear +25`) and spend them in **🛒 SHOP** (accessible from Title, Level Select, and Victory screens):
  - **🛡️ Armor Plating (Lv 0–5)**: Adds rechargeable armor hit charges at the start of every run & checkpoint respawn, shown as glowing pips in the HUD!
  - **🚀 Jetpack Fuel (Lv 0–5)**: `+20%` fuel tank capacity & `+15%` faster recharge per level!
  - **⚡ Turbo Thrusters (Lv 0–5)**: `+7%` on-foot sprint speed AND `+7%` Moon Rover top speed / drift boost power per level!
- **6 Neon Power-Ups**: Classic **💠 Neon Shield** & **⚡ Speed Boost**, plus 4 special power-ups with live HUD timer pills:
  - **🧲 Star Magnet (~8s)**: Smoothly pulls nearby Moon Stars & Gold Coins right into you or your Rover!
  - **⏱ Time-Slow Orb (~4.5s)**: Slows moving lasers, flickering platforms, falling meteors, Laser Turrets, chasing aliens/drones, and bosses down to 40% speed!
  - **👻 Invisibility Cloak (~6s)**: Makes you unseen by Spotlight Patrol Aliens and Laser Turrets!
  - **❄❄❄ Triple Freeze Wave**: Empowers your next 3 Freeze shots with a sweeping 3-beam frost wave that freezes whole packs of enemies — and can even stun **both Twin Mini-Bosses** or the **Galaxy Emperor**!
- **Speed Medals, 11 Unlockable Neon Visors & Dual Trophies**: Earn **🥇 Gold / 🥈 Silver / 🥉 Bronze** Speed Medals per level, collect up to **200 Moon Stars ★** to unlock 11 glowing helmet visor themes (**Cyan Default `0★`**, **Electric Lime `10★`**, **Solar Gold `25★`**, **Hyper Magenta `45★`**, animated **Cosmic Aurora `65★`**, **Nebula Violet `85★`**, **Plasma Sunset `105★`**, animated **Hyper Starlight `125★`**, **Volcanic Nova `145★`**, animated **Nebula Prism `165★`**, and animated **Emperor Rainbow `185★`**), earn the **🏆 Boss Trophy** on Level 4, and claim the **👑 Super Galaxy Trophy** on Level 10!

## Interactive Tutorial & 8-Page How to Play Guide

- **Live In-Game Tutorial Coach (Level 1)**: Guides first-time players step-by-step through Move, Look, Rear-View Mirror (`REAR CAM`), Jump & Jetpack, Freeze Ray, and Speed Boost, adapting labels dynamically for Computer vs. Touch UI.
- **Contextual Prompts**: Automatic quick tips on first encountering Moon Rover mode, Boss weak-spot cores, Spring Bounce Pads, Meteor Drones, Breakable Barricades, Warp Portals, Conveyor Belts, Flickering Sky Platforms, Twin Mini-Bosses, and the Galaxy Emperor.
- **8-Page "HOW TO PLAY" Field Guide**: Open anytime via **❓ HOW TO PLAY** or the top-right **`?`** HUD button, complete with a **Computer / Tablet** toggle covering all 10 levels, Coin Shop upgrades, all 6 power-ups, all enemies & bosses, Rover drifting, Conveyor Belts, Flickering Platforms, Medals, Trophies, and Visor Colors.

## Controls

### On-Foot — Computer (Keyboard + Mouse)
- **Move**: `W A S D` or `Arrow Keys`
- **Look**: Click screen for mouse-look (Pointer Lock), click-and-drag to look, or hold `Q` / `E` to turn
- **Jump**: `Space` (floaty lunar gravity with coyote time & jump buffering)
- **Low-Gravity Jetpack**: Hold `Space` in mid-air or hold `Shift`
- **Freeze Ray / Triple Freeze Wave**: `Left Click` or `F`
- **Speed Boost**: `B` (or auto-triggers on Speed Boots pickup)
- **Pause**: `P` or `Esc`

### Moon Rover Drift — Computer (Levels 2 & 4–10)
- **Drive Forward / Manual Reverse**: `W` / `↑` (gas) and `S` / `↓` (brake & manual reverse)
- **Steer**: `A` / `D` or `←` / `→`
- **Power-Slide Drift**: Hold `Shift` while steering around corners — fills the **Drift Boost** meter + neon tire sparks; release at `35%+` for a mini turbo surge!
- **Ramp Jump**: `Space`
- **Freeze Ray / Triple Freeze Wave**: `Left Click` or `F`
- **Turbo Boost**: `B` (also smashes Breakable Neon Barricades!)

### Tablet / Touch (Auto-Switches On-Foot ↔ Rover Mode!)
Touch controls appear automatically on touch devices (and can be toggled anytime via **📱 Touch UI**):
- **Left Virtual Joystick**: Move (On-Foot) or Drive / Reverse + Steer (`DRIVE / REV` in Rover mode)
- **Right Screen Area (Drag)**: Look / aim around
- **On-Foot Buttons**: **🚀 JUMP / JET**, **❄ FREEZE**, **⚡ BOOST**
- **Rover Mode Buttons**: **🔥 DRIFT** (hold on turns & release for turbo!), **⚡ BOOST**, **❄ FREEZE**, **🚀 JUMP**

## Run & Build Locally

```bash
npm ci           # Or `npm install` — installs locked dev & runtime dependencies
npm run dev      # Start local dev server
npm run build    # Type-check (`tsc`) and build subpath-safe static bundle in dist/
npm run preview  # Preview the built app locally
```

## Hosting on GitHub Pages

The Vite build is configured with `base: './'` (`vite.config.ts`) so the static bundle in `dist/` runs identically at a root domain, under a GitHub Pages repository subpath (e.g. `https://<owner>.github.io/moon-dash-neon-escape/`), or in local preview.

A least-privilege GitHub Actions workflow is included at [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) (triggered on pushes to `main` and manual `workflow_dispatch`). `public/.nojekyll` is copied into `dist/` so GitHub Pages serves static assets directly without Jekyll processing.

## Privacy & Security Posture

- **No backend & zero external runtime dependencies**: all neon textures, 3D geometry, SVG favicon (`public/favicon.svg`), and procedural Web Audio sci-fi SFX are generated in-browser with zero CDNs, API calls, or third-party scripts.
- **No accounts, logins, ads, or tracking**: only local campaign progress, coins, upgrades, best times/stars/medals, trophies, selected visor color, and tutorial completion state are stored in the player's browser `localStorage`.
- **Unlisted & search-engine blocking**:
  - `index.html` includes `<meta name="robots" content="noindex, nofollow, noarchive">` and `<meta name="referrer" content="no-referrer">`.
  - `public/robots.txt` blocks all crawlers (`User-agent: *` / `Disallow: /`).
- **Strict Content Security Policy (`<meta>` CSP)**:
  - `index.html` enforces `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none';` — blocking external scripts, network requests, plugins/objects, and form submissions.
- Modular layout (`src/game/`, `src/levels/`, `src/entities/`, `src/ui/`, `src/audio/`).
