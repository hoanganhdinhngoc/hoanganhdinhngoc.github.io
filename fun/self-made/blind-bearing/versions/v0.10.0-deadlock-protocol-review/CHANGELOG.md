# Blind Bearing `v0.10.0-deadlock-protocol-review`

**Release Date:** 2026-12-25  
**Theme:** Anti-Stalemate 4-Layer Architecture, `DEADLOCK PROTOCOL`, Post-Match Review Dashboard, Mine Fix, Long Cruise Missile Contrails & Fleet Builder Scroll Preservation

## Changes

### 1. Layer 1 — Submarine Submerged Endurance (`constants.js`, `ships.js`, `battleState.js`, `hudOverlay.js`, `uiController.js`)
- Submarines can remain submerged for a maximum of **5 turns**, then automatically surface for **1 turn** to resupply fuel/provisions (`toggleSubmerge` locked during resupply).
- Damaged engine/sail caps max endurance to **3 turns**; active `DEADLOCK PROTOCOL` caps max endurance to **2 turns**.
- Added `O2 x/5T` / `RESUPPLY 1T` badges across 3D nameplates, Task Force Telemetry cards, and the Command Dock.

### 2. Layer 2 — Reserve Weapon Reload (`constants.js`, `ships.js`, `combat.js`, `battleState.js`, `uiController.js`)
- `TORPEDO`, `SILENT_TORPEDO`, `DEPTH_MISSILE`, and `CARRIER_AIR` automatically reload **1 round every 3 turns** once empty (`ammo === 0`).
- `CRUISE_MISSILE`, `SEA_MINE`, and `CARRIER_CAP` remain hard-limited.
- Fixed edge case in `refreshSideTurnState` so weapons with `reloadLeft === 0` never refill ammo automatically.
- Added `RELOAD xT` indicators in Task Force Telemetry & Command Dock.

### 3. Layer 3A — Strict Fleet Doctrine Rules (`constants.js`, `battleState.js`, `uiController.js`, `style.css`)
- Added default-ON `STRICT DOCTRINE: ON / OFF` toggle in Step 2 (*Task Force Assembly & Dossiers*) with 3 live validation badges:
  - Max **2 ships per class**
  - At least **1 surface ship with infinite-ammo gun**
  - At least **1 ASW-capable escort** (excluding mines)
- Locks `#fb-deploy`, `#fb-quick`, `#fb-next-p2`, and `#fb-online-ready` when violated while ON; allows bypass when toggled OFF.

### 4. Layer 4 — `DEADLOCK PROTOCOL` Mode & Per-Map Objective (`mapPresets.js`, `mapGenerator.js`, `battleState.js`, `webglAsciiRenderer.js`, `meshLibrary.js`, `hudOverlay.js`, `assetManifest.js`, `audio.js`, `uiController.js`, `style.css`)
- All **16 map presets** now generate a tailored `deadlockZone` (`ISLAND_COAST`, `STRAIT_CORRIDOR`, or `SEA_BASIN`) guaranteed to contain navigable water.
- Activates on entering **Turn 18** OR after **5 quiet rounds** (no damage dealt).
- Displays a dramatic artistic on-screen banner (`DEADLOCK PROTOCOL` + laser bars + per-map objective subtitle) synchronized with `start battle sound.ogg`, then loops the single dramatic soundtrack (`./sounds/space/Deadlock Protocol.mp3`, fallback `War & War.ogg`; faction victory tracks updated to `./sounds/space/Iron Victory (UFN Victory).mp3` and `./sounds/space/Jade Victory (CRN Victory).mp3`).
- Renders a **tall vertical 3D glowing energy curtain** (`y = 0.05..14.0`, `deadlockWallProg`) + wireframe cage & rising scan ring + floating objective badge colored dynamically (`NEUTRAL`, `HOLDING_BLUE`, `HOLDING_RED`, `CONTESTED`).
- Only alive **surface (non-submerged)** ships count toward holding; requires **3 uncontested turns** to win (`DEADLOCK_CONTROL`). Both sides present resets progress to `0` (`CONTESTED`).
- Added `COMBAT_INEFFECTIVE` and hard-cap (`Turn 35` / `8` quiet turns post-deadlock → `STRATEGIC_DOMINANCE`) tiebreakers.
- Updated `aiEngine.js` to contest/hold Deadlock zones and pull back low-endurance submarines safely.

### 5. Post-Match Analytics Review Modal (`js/ui/matchReview.js`, `index.html`, `css/style.css`, `uiController.js`, `inputController.js`)
- Victory modal now shows the victory reason subtitle and a **REVIEW MATCH / Review trận đấu** button (`#btn-ho-review`) beside `NEW ENGAGEMENT`.
- Opens a crisp high-resolution AAR dashboard (**NO CRT filter**) featuring S–D rating, 4 KPI cards, 3 SVG charts (HP Timeline with Deadlock turn line, Weapon Damage Breakdown bars, Combat Efficiency gauges), and full unmasked Fleet Combat Ledger with `★ MVP`. Supports Escape / backdrop click to close.

### 6. Sea Mine Persistence & Trapped-Ship Fix (`combat.js`, `battleState.js`, `aiEngine.js`)
- Triggered mines are immediately removed along with overlapping enemy mines within `triggerRadius * 1.6` (plus `visibleMineIds` cleanup).
- Added `MINE_TOO_CLOSE` (`< 10 km`) spacing check for friendly mines (and `>= 11 km` spacing guard in AI Wave 4).
- Surviving ships only deduct `distToMine` from their movement budget and retain remaining range to sail away cleanly on the same turn.

### 7. Long Cruise Missile Contrails (`webglAsciiRenderer.js`, `meshLibrary.js`)
- Extended `MISSILE` trail cap to `240` points (`0.75` sampling) plus lingering post-impact `fadingTrails` (`3600ms` missiles, `1800ms` rockets, `900ms` torpedoes).
- Rendered multi-strand incandescent core + twin lateral smoke contrails + periodic altitude drop-ticks across the 300×300 km ocean.

### 8. Fleet Builder Scroll Preservation & Localization (`uiController.js`, `i18n.js`)
- Snapshots and restores `scrollTop` of `.fb-catalog`, `.fb-shell`, `.map-preset-grid`, and `.fb-opp-list` across re-renders on the same setup step & side so clicking **Draft ship** never jumps back to top.
- Added full `en`, `vi`, and `zh-CN` translations for all v0.10.0 keys.

## Verification
- `node --check`: **19/19 JS files OK**
- `test_v0100_mechanics.js`: **12/12 PASS** (Layers 1, 2, 3A, 4 all 16 presets + triggers + hold/contest/submerged + `COMBAT_INEFFECTIVE` + hard cap, Sea Mine fix, Audio deadlock mode, MatchReview HTML, and BB-only vs SS-only end-to-end termination)
- `bench_ai_v090.js`: **ELITE vs Casual 93.3%** (`14.16ms` avg), **ELITE vs Sub-Spam 96.7%** (`14.88ms` avg), monotonic ladder (`E>VH 62.5%`, `VH>H 75.0%`, `H>N 56.3%`, `N>E 100.0%`), damaged AI subs frozen `0/18`
- Live Browser QA (`1280×720`, `http://localhost:8780`): `.fb-catalog` stayed at `638px` offset across remove + draft; Strict Doctrine locked/unlocked `#fb-deploy` & `#fb-quick`; zero uncaught JS or WebGL shader errors; `O2 5/5T` confirmed on Telemetry card, 3D nameplate, and Command Dock.
