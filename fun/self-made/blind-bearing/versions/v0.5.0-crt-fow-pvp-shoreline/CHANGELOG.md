# Blind Bearing — `v0.5.0-crt-fow-pvp-shoreline` (2026-12-21)

## Highlights
1. **Main Menu & Settings Refactor (`js/core/i18n.js`, `js/ui/uiController.js`, `css/style.css`)**:
   - Removed the bottom language bar from the Main Menu (language switching lives exclusively in Settings → `LANGUAGE`).
   - Renamed the About button and modal title strictly to `ABOUT` (`en`), `GIỚI THIỆU` (`vi`), `关于` (`zh-CN`), and removed the `"Opera-safe controls"` entry across all 3 locales (while keeping Opera-safe input handling under the hood).
   - Split Settings into **5 distinct tabs**: `GRAPHICS`, `AUDIO`, `CONTROLS`, `LANGUAGE`, and `GAME & ASSETS` (renamed from `MATCH & ASSETS`, now hosting the Cloudflare relay URL config).
   - Moved game mode selection strictly to Main Menu (`START OPERATION` expands `VS AI` with 5 difficulty tiers, `VS PLAYER (LOCAL)`, and `VS PLAYER (ONLINE)`).
   - Synchronized `482` i18n keys across `en`, `vi`, and `zh-CN` with 100% parity.

2. **Streamlined Pre-Battle Setup (`js/ui/uiController.js`, `css/style.css`)**:
   - Removed legacy `STEP 1` / `STEP 2` tab buttons and mode toggle buttons inside Setup.
   - Replaced them with a single clean header (`FACTION & THEATER SELECTION` → bottom-right `NEXT →` → `TASK FORCE ASSEMBLY & DOSSIERS`).
   - Added seamless 2-player Local Hotseat draft progression (`PLAYER 1 (BLUE)` → `NEXT: PLAYER 2 FLEET →` → `PLAYER 2 (RED)` with opposite faction and independent drafts).

3. **Online Multiplayer Foundation (`js/net/onlineClient.js`, `cloudflare-worker/`, `js/engine/battleState.js`, `js/main.js`, `index.html`)**:
   - Added Online Lobby modal with Commander Name, Faction (`UFN` / `RANDOM` / `CRN`), Theater Map selector, `CREATE ROOM` / `JOIN ROOM` tabs, 1-click copyable `?room=XXXX` invite link, and custom relay URL config.
   - Auto-opens Join Room modal when `?room=` or `?join=` is present in the URL (`extractRoomId` strictly validates URL/query inputs and rejects unrelated params).
   - Added `cloudflare-worker/` package (`blind-bearing-online-worker.js`, `wrangler.jsonc`, `README.md`) mirroring the NieR Chess SQLite Durable Object architecture with secret draft/deploy privacy and WebSocket hibernation.
   - Added `ONLINE` turn guards, `onlineDeploySent` lock/reset handling, and `#online-room-pill` HUD badge.

4. **Vintage Radar CRT Overlay + Organic Rare Glitches (`js/ui/crtEffect.js`, `js/render/webglAsciiRenderer.js`, `css/style.css`, `index.html`)**:
   - Full-screen CRT radar effect (scanlines, slow phosphor sweep, darkened curved vignette corners, edge barrel warp, and rare 11–22s subtle glitches lasting 95–190ms) active during `MAIN_MENU`, `FLEET_BUILDER`, and Online Modal.
   - Automatically turns **100% OFF** on entering `DEPLOY`, `BATTLE`, or `GAME_OVER`.

5. **Real-World Fog of War, Deferred CAP Reveal & Airborne Vision (`js/core/constants.js`, `js/data/factions.js`, `js/data/ships.js`, `js/engine/combat.js`, `js/engine/sensors.js`, `js/render/hudOverlay.js`, `js/render/webglAsciiRenderer.js`)**:
   - Deferred `CARRIER_CAP` zone activation (`arrived: false` → `true` when fighters reach station at `aProg >= 0.96`); HUD displays `CAP EN ROUTE` with a compact target crosshair instead of a premature full ring or early reveal.
   - Calibrated optical `visualRange` per ship class (`CV` `30–32 km`, `BB` `30 km`, `CA` `28–30 km`, `DD` `24–25 km`, `FSG` `22–26 km`, `SS` `14 km` surfaced / `8 km` submerged) with high-altitude airborne vision strictly larger at **`46 km`** (live spotting during flight via `tickUpdate`, throttled at `150 ms`).
   - Built GPU `150×150` `uFowTex` mask (`fillFogTexture` optimized to `< 4.1 ms` average via `Uint32Array.fill`, module-level scratch arrays, direct `map.heightMap` lookup, and `innerR2` fast paths, refreshed on a `100 ms` throttle or immediately on player actions).
   - Rendered translucent light ocean blue in revealed areas vs pitch-black Fog of War sea, and vibrant natural color on revealed islands vs dim monochrome grayscale on shrouded islands.

6. **Continuous Animated Shoreline Surf Waves (`js/render/meshLibrary.js`, `js/render/webglAsciiRenderer.js`)**:
   - Captured smooth Chaikin shoreline loops with outward bicubic normals into `map._shoreLoops`.
   - Built downsampled (`0.95 km` arc spacing, `3,306` wave quads on `ARCHIPELAGO_CLASSIC`) 3-layer staggered wave crest ribbons (`buildShoreSurfMesh`).
   - Added `VS_SURF` / `FS_SURF` rolling waves **inward** (`fract(uTime * 0.36 + aPhase)`) from open water toward beaches, cresting into bright cyan-white foam in revealed zones and ultra-dim silhouettes in Fog of War.
