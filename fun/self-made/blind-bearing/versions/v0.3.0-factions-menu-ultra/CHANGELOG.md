# BLIND BEARING — `v0.3.0-factions-menu-ultra` (2026-12-18)

Major upgrade introducing the full Main Menu flow, UFN vs CRN faction rosters (24 ship variants + transparent crests), Total War-style expandable Unit Dossiers, ULTRA ASCII wide-zoom ship silhouettes, C1 bicubic island coastlines, realistic Carrier CAP launch-to-orbit transitions, type-only telemetry/nameplates, and dual BGM/SFX audio playback for the user's `.ogg` soundtrack.

## Key Changes
- **Faction Identity & Transparent Crests ([`js/data/factions.js`](./js/data/factions.js), [`js/data/ships.js`](./js/data/ships.js), [`assets/images/factions/`](./assets/images/factions/))**:
  - Extracted transparent `512×512` RGBA logos from `photo/UFN logo.png` & `photo/CRN logo.png` (`ufn-logo.png`, `crn-logo.png`).
  - Added **Union Federation Navy (`UFN`)** and **Cangzhou Republic Navy (`CRN`)** doctrines with 24 faction-authentic variants (`12 UFN + 12 CRN`), legacy alias resolution, `getFactionVariants`, and `getVariantStats`.
  - Documented future `.glb` research & calibration rules in [`assets/models/README.md`](./assets/models/README.md).
- **Main Menu & Grand 2-Step Pre-Battle Setup ([`index.html`](./index.html), [`js/main.js`](./js/main.js), [`js/ui/uiController.js`](./js/ui/uiController.js), [`js/ui/mapPreview.js`](./js/ui/mapPreview.js), [`css/style.css`](./css/style.css))**:
  - Boots into `MAIN_MENU` with expandable `START OPERATION` -> `VS AI` (5 difficulty tiers: `EASY`..`ELITE`) & `VS PLAYER`, `SYSTEM & AUDIO SETTINGS`, `ABOUT`, and `EN / VI / ZH` language switcher.
  - Step 1: Large `UFN` vs `CRN` faction selector + live rendered `<canvas id="fb-map-canvas">` theater preview + 16 preset tiles.
  - Step 2: 12 large faction ship cards (`DOSSIER` & `+ DRAFT SHIP`); clicking a card opens the **Total War-style expandable Unit Technical Dossier** featuring showcase blueprint SVG (`shipArt.js`), 8 colored stat bars (`totalHp`, `armor`, `speed`, `radarRange`, `sonarRange`, `maxWeaponRange`, `alphaDamage`, `stealthPct`), weapon/ability tags, and Strengths/Weaknesses profile.
  - Added `Escape` overlay priority closing (`inputController.js`: Dossier -> About -> Menu -> Selection).
- **Dual Audio BGM Playlist ([`js/data/assetManifest.js`](./js/data/assetManifest.js), [`js/core/audio.js`](./js/core/audio.js))**:
  - Wired `Squadron combat 2.ogg`, `War & War.ogg`, and `Possessed by Disease.ogg` from `sounds/bgm/` with `encodeURI()` playlist rotation, autoplay unlock, independent BGM/SFX mute toggles & volume sliders, and `NEXT TRACK`.
- **ULTRA Wide-Zoom Ships, Bicubic Islands & Realistic CAP ([`js/render/webglAsciiRenderer.js`](./js/render/webglAsciiRenderer.js), [`js/render/meshLibrary.js`](./js/render/meshLibrary.js), [`js/engine/combat.js`](./js/engine/combat.js), [`js/engine/battleState.js`](./js/engine/battleState.js))**:
  - Upgraded `CELL_PRESETS.ULTRA` to `[3, 5]` with `detectOptimalDensity(gl)` auto-defaulting to `ULTRA`, tightened `FS_ASCII` edge sampling, and added `computeDynScale(camDist)` (up to `~3.03×` across wide strategic zoom) synced across both rendering and `screenToWorld` picking.
  - Replaced flat island polygons with C1 2D Catmull-Rom bicubic micro-grid tessellation (`0.25u` / `0.333u`), analytical smooth vertex normals (`pushTriSmooth`), and stitched 2-pass Chaikin-smoothed iso-shorelines + elevation contours (`0.45`, `0.90`).
  - Added `capZoneId` & `patrolRadius` to `CARRIER_CAP` `trajectoryMeta`, extended scramble duration to `4400ms`, suppressed premature circling planes in Section 7 via `inTransitCapIds`, and smoothly transitioned arrived lead fighters into patrol orbit.
- **Type-Only Telemetry & Full Localization ([`js/render/hudOverlay.js`](./js/render/hudOverlay.js), [`js/core/i18n.js`](./js/core/i18n.js))**:
  - Switched `#fleet-status-panel` cards, `#dock-ship-banner`, and tactical nameplates to display full **Ship Type / Variant Names** stacked cleanly above class/compartment subtitles (`no ... truncation`) alongside the active faction crest.
  - Achieved 100% key parity across `en`, `vi`, and `zh-CN` (`428` keys each).

## Verification
- Syntax checks: `node --check` passed on all JS files under `js/**/*.js`.
- Headless assertions: `verify_bb_m25.js` passed (`enKeys=428, 16_presets=OK, volcanoPeak=1.55, coastVerts=42034, observedEvents=3`).
- Local HTTP check: `curl -sI` confirmed `HTTP/1.0 200 OK` (`Content-type: audio/ogg`) for `sounds/bgm/Squadron%20combat%202.ogg`.
- Live Chromium `1280×720` QA verified Main Menu, Step 1 Live Map Preview, Step 2 + Total War Unit Dossier (`6 COMPARTMENTS`, `SALVO FIREPOWER: 64`, `LOW OBSERVABILITY: 9%`), Wide Strategic Zoom silhouettes + un-truncated Type-only telemetry, Close-up smooth coastline, Carrier CAP scramble -> orbit, and Audio Settings (`NEXT TRACK` switching `Squadron combat 2` -> `War & War`).
