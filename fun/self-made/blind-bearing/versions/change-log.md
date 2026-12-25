# BLIND BEARING — Master Change Log (`versions/change-log.md`)

> Nhật ký tổng hợp các phiên bản của **BLIND BEARING** (Hardcore Turn-Based Naval Tactical Strategy).  
> Thư mục chạy chính: [../index.html](../index.html)  
> Tài liệu thiết kế tổng thể: [../20261217 General Plan.md](../20261217%20General%20Plan.md)

---

## [v0.10.0-deadlock-protocol-review] — 2026-12-25

- **Folder snapshot:** [`v0.10.0-deadlock-protocol-review/`](./v0.10.0-deadlock-protocol-review/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.10.0-deadlock-protocol-review/index.html](./v0.10.0-deadlock-protocol-review/index.html)
- **Ghi chú chi tiết:** [v0.10.0-deadlock-protocol-review/CHANGELOG.md](./v0.10.0-deadlock-protocol-review/CHANGELOG.md)

### Tóm tắt v0.10.0 — `DEADLOCK PROTOCOL`, Review Trận Đấu, Sửa Mìn, Vệt Tên Lửa & Giữ Scroll
- **Chống bế tắc 4 lớp ([constants.js](./v0.10.0-deadlock-protocol-review/js/core/constants.js), [ships.js](./v0.10.0-deadlock-protocol-review/js/data/ships.js), [battleState.js](./v0.10.0-deadlock-protocol-review/js/engine/battleState.js), [mapPresets.js](./v0.10.0-deadlock-protocol-review/js/data/mapPresets.js), [mapGenerator.js](./v0.10.0-deadlock-protocol-review/js/engine/mapGenerator.js), [webglAsciiRenderer.js](./v0.10.0-deadlock-protocol-review/js/render/webglAsciiRenderer.js), [meshLibrary.js](./v0.10.0-deadlock-protocol-review/js/render/meshLibrary.js), [hudOverlay.js](./v0.10.0-deadlock-protocol-review/js/render/hudOverlay.js), [audio.js](./v0.10.0-deadlock-protocol-review/js/core/audio.js))**:
  - **Lớp 1:** Tàu ngầm lặn tối đa `5` lượt (hỏng máy: `3`, trong `DEADLOCK`: `2`), sau đó bắt buộc nổi `1` lượt tiếp tế.
  - **Lớp 2:** `TORPEDO`, `SILENT_TORPEDO`, `DEPTH_MISSILE`, `CARRIER_AIR` tự nạp lại `1` quả mỗi `3` lượt khi hết; tên lửa hành trình & thủy lôi giữ nguyên giới hạn cứng.
  - **Lớp 3A:** Toggle `STRICT DOCTRINE: ON/OFF` (tối đa 2 tàu/lớp, ≥1 tàu mặt nước pháo vô hạn, ≥1 tàu ASW).
  - **Lớp 4 (`DEADLOCK PROTOCOL`):** Cả `16` map có vùng mục tiêu riêng (`ISLAND_COAST` / `STRAIT_CORRIDOR` / `SEA_BASIN`), kích hoạt từ **Turn 18** hoặc **5 lượt không gây sát thương**, hiện chữ nghệ thuật + âm `start battle sound.ogg` + bức tường năng lượng 3D dựng đứng + nhạc nền lặp đơn (`./sounds/space/Deadlock Protocol.mp3`, dự phòng `War & War.ogg`; nhạc thắng hai phe: `Iron Victory (UFN Victory).mp3` và `Jade Victory (CRN Victory).mp3`). Giữ độc quyền mặt nước `3` lượt để thắng (`CONTESTED` reset về `0`).
- **Review trận đấu ([matchReview.js](./v0.10.0-deadlock-protocol-review/js/ui/matchReview.js))**: Nút `REVIEW MATCH / Review trận đấu` mở bảng AAR độ phân giải cao (không CRT) gồm hạng `S–D`, KPI, 3 biểu đồ SVG (HP theo lượt có vạch Deadlock, sát thương theo vũ khí, hiệu suất tác chiến) và bảng thành tích từng chiến hạm kèm `★ MVP`.
- **Sửa mìn, vệt tên lửa dài & giữ vị trí scroll ([combat.js](./v0.10.0-deadlock-protocol-review/js/engine/combat.js), [aiEngine.js](./v0.10.0-deadlock-protocol-review/js/engine/aiEngine.js), [uiController.js](./v0.10.0-deadlock-protocol-review/js/ui/uiController.js))**: Xóa mìn nổ + cụm mìn chồng (`triggerRadius * 1.6`), chặn đặt mìn sát `< 10 km`, giữ lại tầm di chuyển còn dư sau khi dính mìn sống sót; vệt tên lửa hành trình `240` điểm đa sợi + `fadingTrails` (`3.6s`); giữ nguyên `scrollTop` khi nhấn `Draft ship`.
- **Kiểm thử**: `19/19` file JS pass `node --check`, `12/12` test cơ chế pass, AI `ELITE` **93.3% / 96.7%** (`14ms`/lượt), Browser QA `1280×720` pass không lỗi JS/WebGL.

---

## [v0.9.0-grandmaster-ai-audio-deploy] — 2026-12-25

- **Folder snapshot:** [`v0.9.0-grandmaster-ai-audio-deploy/`](./v0.9.0-grandmaster-ai-audio-deploy/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.9.0-grandmaster-ai-audio-deploy/index.html](./v0.9.0-grandmaster-ai-audio-deploy/index.html)
- **Ghi chú chi tiết:** [v0.9.0-grandmaster-ai-audio-deploy/CHANGELOG.md](./v0.9.0-grandmaster-ai-audio-deploy/CHANGELOG.md)

### Tóm tắt v0.9.0 — AI Đại kiện tướng 5 cấp (Zero-Maphack), Khóa zoom DEPLOY & Phục hồi nhạc nền
- **AI 5 cấp độ công bằng ([aiEngine.js](./v0.9.0-grandmaster-ai-audio-deploy/js/engine/aiEngine.js), [battleState.js](./v0.9.0-grandmaster-ai-audio-deploy/js/engine/battleState.js), [index.html](./v0.9.0-grandmaster-ai-audio-deploy/index.html), [i18n.js](./v0.9.0-grandmaster-ai-audio-deploy/js/core/i18n.js))**: Tự chọn hạm đội & bố trí bí mật theo bản đồ/học thuyết, sửa lỗi `bc.bearingDeg` → `bc.angle`, lưới xác suất Bayes `30×30`, ngoại suy `TMA`, chia đôi `SATELLITE + CARRIER_CAP` lượt 1, né đòn khẩn cấp & tàu ngầm bắn-rồi-biến, lưới `SONAR` săn ngầm không chồng lấn & hỏa lực 3 đợt (`< 21 ms/lượt`). Benchmark `124` trận: `ELITE vs Casual` **93.3%**, `ELITE vs 50% Sub-Spam` **96.7%**, bậc thang `ELITE > VERY_HARD > HARD > NORMAL > EASY` đơn điệu hoàn toàn.
- **Khóa zoom khi bố trí đội hình ([uiController.js](./v0.9.0-grandmaster-ai-audio-deploy/js/ui/uiController.js))**: Giữ nguyên mức zoom & góc nhìn camera khi click chọn từng tàu trong `DEPLOY`; mở khung toàn vùng triển khai (`distance = 115`) khi mới vào `DEPLOY`.
- **Đồng bộ xóa `The Duke of Death.mp3` & sửa mất nhạc trận ([assetManifest.js](./v0.9.0-grandmaster-ai-audio-deploy/js/data/assetManifest.js), [audio.js](./v0.9.0-grandmaster-ai-audio-deploy/js/core/audio.js))**: `44/44` file âm thanh hợp lệ (`8` battle BGM), thêm `'error'` listener bỏ qua bài hỏng tự động (cờ `__bbFailed` chống đếm đôi), phục hồi qua `visibilitychange`/tương tác & `setBgmMode`.

---

## [v0.8.0-full-audio-cinematic-softcrt] — 2026-12-24

- **Folder snapshot:** [`v0.8.0-full-audio-cinematic-softcrt/`](./v0.8.0-full-audio-cinematic-softcrt/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.8.0-full-audio-cinematic-softcrt/index.html](./v0.8.0-full-audio-cinematic-softcrt/index.html)
- **Ghi chú chi tiết:** [v0.8.0-full-audio-cinematic-softcrt/CHANGELOG.md](./v0.8.0-full-audio-cinematic-softcrt/CHANGELOG.md)

### Tóm tắt v0.8.0 — 45/45 Full Audio/SFX, Victory Music, Start-Battle Fade & Soft CRT
- **45/45 file âm thanh & nhạc ([assetManifest.js](./v0.8.0-full-audio-cinematic-softcrt/js/data/assetManifest.js), [audio.js](./v0.8.0-full-audio-cinematic-softcrt/js/core/audio.js), [battleState.js](./v0.8.0-full-audio-cinematic-softcrt/js/engine/battleState.js), [webglAsciiRenderer.js](./v0.8.0-full-audio-cinematic-softcrt/js/render/webglAsciiRenderer.js))**: `6` menu BGM (`Iron Radar.wav` đầu tiên), `9` battle BGM shuffle, nhạc thắng riêng `UFN`/`CRN`, `start battle sound.ogg`, pháo `>130mm` (5) / `<130mm` (4) kèm `fire echo` trễ `1s`, `torpedo launch`, nổ trúng chưa chìm (4) vs nổ chìm (4) + còi tàu chìm đồng thời, `aircarft take off`, `sonar ping`, loop chọn đoạn ngẫu nhiên cho `radar sweep` (khi đang xoay chuột chọn góc) và `ship moving` (2 bản) / `submarine moving` (khi tàu đang chạy).
- **Fade-to-black khi `Start Battle` & bảng chiến thắng gọn ([index.html](./v0.8.0-full-audio-cinematic-softcrt/index.html), [style.css](./v0.8.0-full-audio-cinematic-softcrt/css/style.css), [uiController.js](./v0.8.0-full-audio-cinematic-softcrt/js/ui/uiController.js), [i18n.js](./v0.8.0-full-audio-cinematic-softcrt/js/core/i18n.js))**: Rèm đen `#battle-fade-curtain` fade in/out cùng `start battle sound.ogg` và crossfade BGM trận đấu; bảng thắng chỉ hiện logo + `{winner} VICTORY` (bỏ `"300x300 KM"`, đủ `en`/`vi`/`zh-CN`).
- **Dọn `Settings -> Audio` & Soft CRT ở Bước 2 / Dossier ([crtEffect.js](./v0.8.0-full-audio-cinematic-softcrt/js/ui/crtEffect.js), [style.css](./v0.8.0-full-audio-cinematic-softcrt/css/style.css), [uiController.js](./v0.8.0-full-audio-cinematic-softcrt/js/ui/uiController.js))**: Xóa dòng gợi ý `assets/audio/`; tự giảm ~50% hiệu ứng CRT (`crt-soft` + `#crt-edge-warp-soft`) tại `Task Force Assembly & Dossiers` và gỡ filter méo trên `.dossier-shell`.

---

## [v0.7.1-ppi-radar-crt-polish] — 2026-12-23

- **Folder snapshot:** [`v0.7.1-ppi-radar-crt-polish/`](./v0.7.1-ppi-radar-crt-polish/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.7.1-ppi-radar-crt-polish/index.html](./v0.7.1-ppi-radar-crt-polish/index.html)
- **Ghi chú chi tiết:** [v0.7.1-ppi-radar-crt-polish/CHANGELOG.md](./v0.7.1-ppi-radar-crt-polish/CHANGELOG.md)

### Tóm tắt v0.7.1 — Neutral CRT Frame, Transparent SVG PPI Radar Scope, Clean Main Menu & Tactical Scrollbars
- **Xóa viền xanh/cyan ngoài cùng màn CRT ([crtEffect.js](./v0.7.1-ppi-radar-crt-polish/js/ui/crtEffect.js), [style.css](./v0.7.1-ppi-radar-crt-polish/css/style.css))**: Gỡ `<path stroke="rgba(136,255,238,0.22)">` trên bezel và bỏ viền/bóng xanh ngọc trên `.crt-vignette`, chỉ giữ khung đen mờ tự nhiên.
- **PPI Radar Scope SVG trong suốt ở nền Menu & Setup ([index.html](./v0.7.1-ppi-radar-crt-polish/index.html), [crtEffect.js](./v0.7.1-ppi-radar-crt-polish/js/ui/crtEffect.js), [style.css](./v0.7.1-ppi-radar-crt-polish/css/style.css))**: Căn giữa màn hình dưới hộp menu/setup (`z-index: 56 < 60`), có 5 vòng cự ly, 72 vạch phương vị (`000`–`330`), kim quét `5s/vòng` + vệt lưu quang 28 lát radial mờ dần, và blip radar thưa thớt xuất hiện ngẫu nhiên rồi tắt; tự tắt & dọn timer trong `DEPLOY`/`BATTLE`/`GAME_OVER`.
- **Ẩn 2 logo phe khỏi Main Menu ([uiController.js](./v0.7.1-ppi-radar-crt-polish/js/ui/uiController.js), [style.css](./v0.7.1-ppi-radar-crt-polish/css/style.css))**: Gỡ `.mm-crest` khỏi `renderMainMenu()`; logo `UFN`/`CRN` chỉ hiện từ màn Setup trước trận đấu.
- **Scrollbar phong cách hải quân CRT ([style.css](./v0.7.1-ppi-radar-crt-polish/css/style.css))**: Thanh cuộn `::-webkit-scrollbar*` + fallback Firefox `@supports not selector(::-webkit-scrollbar)`, rãnh chia thước 4px, thumb viền cyan/glow, thêm clearance `.map-preset-grid`/`.fb-opp-list` và bật `overflow-y: auto` trên `.dossier-shell`.

---

## [v0.7.0-crt1b-waterline-corvettes-multimove] — 2026-12-22

- **Folder snapshot:** [`v0.7.0-crt1b-waterline-corvettes-multimove/`](./v0.7.0-crt1b-waterline-corvettes-multimove/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.7.0-crt1b-waterline-corvettes-multimove/index.html](./v0.7.0-crt1b-waterline-corvettes-multimove/index.html)
- **Ghi chú chi tiết:** [v0.7.0-crt1b-waterline-corvettes-multimove/CHANGELOG.md](./v0.7.0-crt1b-waterline-corvettes-multimove/CHANGELOG.md)

### Tóm tắt v0.7.0 — CRT 1B, Waterline Draft, 2 New Corvettes (`14/14` GLBs), `2×` Scale, Pivot Fix & Multi-Step Move
- **Sửa lỗi tháp pháo/radar lệch khỏi tàu ([glbLoader.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/render/glbLoader.js))**: Nhân `node.extras.bbPivot` qua ma trận `world` (`bbPivotWorld`) và kiểm tra khoảng cách tới bbox part; khóa toàn bộ `14/14` GLB quay đúng tâm bệ gắn (`maxPivotR <= 0.28 * targetLen`).
- **Tối ưu & tích hợp 2 Corvette mới (`UFN-corvette.glb`, `CRN-corvette.glb`) ([assetManifest.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/data/assetManifest.js), [models-manifest.json](../3D%20models/viewer/models-manifest.json))**: `UFN-corvette.glb` (`452 KB`, `11,854 tris`, 3 turret + 1 radar, xóa speck lạc), `CRN-corvette.glb` (`347 KB`, `9,613 tris`, 2 turret + 1 radar, xóa 5 ảnh nhúng); cập nhật viewer manifest `14/14` (thay `arleigh-burke-destroyer.glb` bằng `UFN-destroyer.glb`).
- **Phóng to tàu `2×` bản `v0.5.0` ([ships.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/data/ships.js), [constants.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/core/constants.js), [webglAsciiRenderer.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/render/webglAsciiRenderer.js), [battleState.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/engine/battleState.js), [combat.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/engine/combat.js), [sensors.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/engine/sensors.js), [hudOverlay.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/render/hudOverlay.js))**: Đồng bộ kích thước tàu `4.40–10.80`, `ZOOM`, `SUBSURFACE_Y = -0.82`, giãn cách spawn `>= 18 km`, tiêm kích, đạn pháo/tên lửa/mìn, lửa khói 2D, `hitRadius`, `FIRE_GLOW` và nameplate.
- **Ngấn nước thực tế & tàu ngầm lặn nông tối/đen ([webglAsciiRenderer.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/render/webglAsciiRenderer.js), [meshLibrary.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/render/meshLibrary.js))**: Mớn nước riêng theo lớp (`SS surfaced = +0.15` lộ nửa thân trên + tháp chỉ huy, `SS submerged = -0.82` đen mờ dưới mặt biển xanh trong suốt), cắt ngấn sóng (`uWaterClipMode`), viền ướt tối & bọt sóng ASCII `~`/`=`/`-`, bóng tiếp nước và gợn sóng quanh tàu kể cả khi đứng yên.
- **CRT Phương án 1B & Logo WebP nhẹ hơn `93.5%` ([crtEffect.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/ui/crtEffect.js), [style.css](./v0.7.0-crt1b-waterline-corvettes-multimove/css/style.css), [index.html](./v0.7.0-crt1b-waterline-corvettes-multimove/index.html))**: Barrel warp `0.145`, quang sai RGB rìa, `r⁴` SVG `#crt-edge-warp` (`256×256`, `scale=18`), scanline đậm, RGB grille, bezel cong và viền `2px` chống gãy; logo `ufn-logo.webp` (`28 KB`) & `crn-logo.webp` (`28 KB`) kèm preload `fetchpriority="high"` và hoãn nạp GLB nền `300 ms`.
- **Di chuyển nhiều chặng & dọn UI ([uiController.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/ui/uiController.js), [shipArt.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/ui/shipArt.js), [i18n.js](./v0.7.0-crt1b-waterline-corvettes-multimove/js/core/i18n.js))**: Cho phép đi nhiều lần đến khi hết hạn mức km/lượt (vòng tròn & pill co theo km còn lại); xóa `Cloudflare Worker Relay URL` khỏi `Game & Assets`; chặn nền trắng thumbnail (`color-scheme: dark`, bỏ SVG `<rect>` nền đặc); căn nút mũi tên telemetry đúng tâm dọc (`syncFspCollapseTabPos()`, lệch `0.14 px`); tuyên bố chiến thắng theo tên phe `UFN`/`CRN` kèm logo.

---

## [v0.6.0-models-scale-fow-pvp] — 2026-12-22

- **Folder snapshot:** [`v0.6.0-models-scale-fow-pvp/`](./v0.6.0-models-scale-fow-pvp/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.6.0-models-scale-fow-pvp/index.html](./v0.6.0-models-scale-fow-pvp/index.html)
- **Ghi chú chi tiết:** [v0.6.0-models-scale-fow-pvp/CHANGELOG.md](./v0.6.0-models-scale-fow-pvp/CHANGELOG.md)

### Tóm tắt v0.6.0 — 12 Optimized GLBs, Realistic Scale, Translucent FoW/Ocean, Live Cloud-Relay PvP & Collapsible Telemetry
- **12 model `.glb` thật & Override theo phe ([assetManifest.js](./v0.6.0-models-scale-fow-pvp/js/data/assetManifest.js), [glbLoader.js](./v0.6.0-models-scale-fow-pvp/js/render/glbLoader.js), [webglAsciiRenderer.js](./v0.6.0-models-scale-fow-pvp/js/render/webglAsciiRenderer.js))**: Nạp trực tiếp 12 model `UFN`/`CRN` từ `./3D models/` kèm khớp xoay tháp pháo/radar chuẩn (`bbPivot`, `bbRestYaw`), `sectionVertices`, `flightDeck` và `exhaustAnchors`; dropdown `Settings -> Graphics` sinh động `14` slot (`UFN/CRN` × `6` lớp tàu + `Fighter Jet`) kèm badge `[GLB ✓]` (`12/12`).
- **CRT mượt không gãy viền ([crtEffect.js](./v0.6.0-models-scale-fow-pvp/js/ui/crtEffect.js), [style.css](./v0.6.0-models-scale-fow-pvp/css/style.css))**: Bỏ `feDisplacementMap` (`#crt-edge-warp`) gây răng cưa viền 1px và méo chữ nhỏ; thay bằng kính phosphor CRT bo góc mịn (`.crt-glass-sheen`, scanline dịu, vignette, glitch hiếm).
- **Online PvP Cloud Relay & Lobby trực quan ([onlineClient.js](./v0.6.0-models-scale-fow-pvp/js/net/onlineClient.js), [blind-bearing-online-worker.js](./v0.6.0-models-scale-fow-pvp/cloudflare-worker/blind-bearing-online-worker.js), [uiController.js](./v0.6.0-models-scale-fow-pvp/js/ui/uiController.js), [i18n.js](./v0.6.0-models-scale-fow-pvp/js/core/i18n.js))**: Bổ sung fallback MQTT-over-WSS (`EMQX` → `HiveMQ`) với `room_probe` → `room_meta` sửa triệt để lỗi `unreachable`; hộp thoại Tạo phòng chỉ chọn phe (logo + doctrine + Random), chọn bản đồ ở Bước 1 đồng bộ trực tiếp (`map_update`), thanh `.online-lobby-bar` báo đối thủ vào phòng và bảng `.fb-opp-box` hiện đội hình đối thủ live (`draft_update`).
- **Tỉ lệ tàu, chân trời cận cảnh, FoW xám mờ, cháy lộ 1 lượt & khói lửa 2D ([constants.js](./v0.6.0-models-scale-fow-pvp/js/core/constants.js), [ships.js](./v0.6.0-models-scale-fow-pvp/js/data/ships.js), [battleState.js](./v0.6.0-models-scale-fow-pvp/js/engine/battleState.js), [combat.js](./v0.6.0-models-scale-fow-pvp/js/engine/combat.js), [sensors.js](./v0.6.0-models-scale-fow-pvp/js/engine/sensors.js), [meshLibrary.js](./v0.6.0-models-scale-fow-pvp/js/render/meshLibrary.js))**: Thu nhỏ tàu tương xứng `300×300 km` & đạn pháo (`BB.ZOOM.MIN = 0.85`, close-up `pitch = 0.26` thấy tàu đồng minh và đảo ở chân trời); biển xanh nhạt trong suốt + màng nước mờ trên tàu ngầm lặn; FoW xám dịu hơn; radar quét hết hiệu lực sau `1` lượt; tàu địch trúng đạn/mìn cháy chỉ lộ đúng thân tàu `1` lượt (`FIRE_GLOW`); lửa & khói 2D ASCII luôn quay về phía người dùng.
- **Nameplate & Telemetry thu gọn bằng chuột ([hudOverlay.js](./v0.6.0-models-scale-fow-pvp/js/render/hudOverlay.js), [index.html](./v0.6.0-models-scale-fow-pvp/index.html), [style.css](./v0.6.0-models-scale-fow-pvp/css/style.css))**: Hết tràn chữ nameplate khi zoom gần, neo dưới tàu khi zoom xa, thu nhỏ chậm và mờ hẳn gần `BB.ZOOM.MAX`; nút kéo `#btn-fsp-collapse` (`▶`/`◀`) tách `position: fixed; z-index: 32` trượt mượt bằng `right`.

---

## [v0.5.0-crt-fow-pvp-shoreline] — 2026-12-21

- **Folder snapshot:** [`v0.5.0-crt-fow-pvp-shoreline/`](./v0.5.0-crt-fow-pvp-shoreline/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.5.0-crt-fow-pvp-shoreline/index.html](./v0.5.0-crt-fow-pvp-shoreline/index.html)
- **Ghi chú chi tiết:** [v0.5.0-crt-fow-pvp-shoreline/CHANGELOG.md](./v0.5.0-crt-fow-pvp-shoreline/CHANGELOG.md)

### Tóm tắt v0.5.0 — CRT Radar Overlay, Real Fog of War, CAP Arrival Fix, Online PvP & Shoreline Surf
- **Main Menu, Settings 5 Tab & Setup tối gọn ([i18n.js](./v0.5.0-crt-fow-pvp-shoreline/js/core/i18n.js), [uiController.js](./v0.5.0-crt-fow-pvp-shoreline/js/ui/uiController.js), [style.css](./v0.5.0-crt-fow-pvp-shoreline/css/style.css))**: Bỏ thanh chọn ngôn ngữ dưới đáy Main Menu; đổi `About` thành **`ABOUT`** (`GIỚI THIỆU` / `关于`) và bỏ hoàn toàn mục `"Opera-safe controls"` ở cả 3 ngôn ngữ (`482` khóa i18n đồng bộ); tách Settings thành **5 tab** (`GRAPHICS`, `AUDIO`, `CONTROLS`, `LANGUAGE`, `GAME & ASSETS`); chọn chế độ chơi ngay từ Main Menu (`VS AI`, `VS PLAYER (LOCAL)`, `VS PLAYER (ONLINE)`); bỏ nút `Step 1`/`Step 2` và nút chọn chế độ trong màn Setup, chuyển thành tiêu đề đơn sạch kèm nút `NEXT →` và hỗ trợ Hotseat 2 người (`PLAYER 1 BLUE` → `PLAYER 2 RED`).
- **Multiplayer Online qua Cloudflare Durable Objects ([onlineClient.js](./v0.5.0-crt-fow-pvp-shoreline/js/net/onlineClient.js), [cloudflare-worker/](./v0.5.0-crt-fow-pvp-shoreline/cloudflare-worker/README.md), [battleState.js](./v0.5.0-crt-fow-pvp-shoreline/js/engine/battleState.js), [main.js](./v0.5.0-crt-fow-pvp-shoreline/js/main.js))**: Tham chiếu kiến trúc `NieR chess`, thêm hộp thoại nhập tên, chọn phe (`UFN`/`RANDOM`/`CRN`), chọn bản đồ, tạo phòng lấy mã/link mời `?room=XXXX` 1-click, tham gia phòng tự động khi mở link, cấu hình relay URL trong `GAME & ASSETS` và khóa lượt/trạng thái deploy kín phía server Worker.
- **Hiệu ứng màn hình CRT Radar & Glitch hiếm tự nhiên ([crtEffect.js](./v0.5.0-crt-fow-pvp-shoreline/js/ui/crtEffect.js), [webglAsciiRenderer.js](./v0.5.0-crt-fow-pvp-shoreline/js/render/webglAsciiRenderer.js))**: Phủ scanline, quét phosphor, tối góc cong kiểu CRT và glitch tinh tế ngẫu nhiên (`11–22s`, dài `95–190ms`) **chỉ** ở Main Menu, Setup và hộp thoại Online; **tắt 100%** khi vào `DEPLOY`, `BATTLE` và `GAME_OVER`.
- **Sửa lỗi lộ sớm CAP & Fog of War thực tế trên GPU ([constants.js](./v0.5.0-crt-fow-pvp-shoreline/js/core/constants.js), [factions.js](./v0.5.0-crt-fow-pvp-shoreline/js/data/factions.js), [combat.js](./v0.5.0-crt-fow-pvp-shoreline/js/engine/combat.js), [sensors.js](./v0.5.0-crt-fow-pvp-shoreline/js/engine/sensors.js), [hudOverlay.js](./v0.5.0-crt-fow-pvp-shoreline/js/render/hudOverlay.js))**: Chỉ kích hoạt vùng `CAP` và soi địch khi phi đội bay tới nơi (`arrived: true`, hiện nhãn `CAP EN ROUTE` khi đang bay); tầm nhìn quang học sát thực tế (`CV` `30–32 km`, `BB` `30 km`, `CA` `28–30 km`, `DD` `24–25 km`, `FSG` `22–26 km`, `SS` `14/8 km`), tầm nhìn trên không **`46 km`** kèm soi trực tiếp khi máy bay đang bay; bản đồ FoW `150×150` trên GPU hiển thị biển xanh nhạt trong suốt vùng đã soi vs biển đen kịt vùng FoW, đảo lên màu tự nhiên vùng sáng vs xám không màu vùng tối.
- **Sóng đánh dào dạt liên tục quanh bờ đảo ([meshLibrary.js](./v0.5.0-crt-fow-pvp-shoreline/js/render/meshLibrary.js), [webglAsciiRenderer.js](./v0.5.0-crt-fow-pvp-shoreline/js/render/webglAsciiRenderer.js))**: Sinh dải sóng 3 lớp chạy vào bờ từ ngoài khơi theo pháp tuyến mượt (`3,306` quad trên `ARCHIPELAGO_CLASSIC`), tung bọt trắng xanh nổi bật ở vùng đã soi và mờ tối trong vùng FoW.

---

## [v0.4.0-scale300-ballistics-waves] — 2026-12-19

- **Folder snapshot:** [`v0.4.0-scale300-ballistics-waves/`](./v0.4.0-scale300-ballistics-waves/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.4.0-scale300-ballistics-waves/index.html](./v0.4.0-scale300-ballistics-waves/index.html)
- **Ghi chú chi tiết:** [v0.4.0-scale300-ballistics-waves/CHANGELOG.md](./v0.4.0-scale300-ballistics-waves/CHANGELOG.md)

### Tóm tắt v0.4.0 — 300×300 KM Real-World Scale, Deferred Impact, Ocean Waves & Menu BGM
- **Chiến trường `300×300 km` & `1 giờ = 1 lượt` ([constants.js](./v0.4.0-scale300-ballistics-waves/js/core/constants.js), [factions.js](./v0.4.0-scale300-ballistics-waves/js/data/factions.js), [ships.js](./v0.4.0-scale300-ballistics-waves/js/data/ships.js), [mapGenerator.js](./v0.4.0-scale300-ballistics-waves/js/engine/mapGenerator.js))**: Đảo nhỏ gọn hơn (`~5.7%` diện tích đất trên `ARCHIPELAGO_CLASSIC`), tốc độ tàu `42–74 km/h` (`CV` `54–56 km/h`, `BB` `50–61 km/h`), tầm pháo chính `42–48 km`, không kích `160 km`, tên lửa hành trình `450 km`, nhãn `SATELLITE · 36 KM` / `AIR RECON · 34 KM` đồng bộ EN/VI/ZH (`409` khóa i18n).
- **Trừ máu trễ đúng lúc đạn va chạm & Cột khói lửa 3D ASCII ([combat.js](./v0.4.0-scale300-ballistics-waves/js/engine/combat.js), [battleState.js](./v0.4.0-scale300-ballistics-waves/js/engine/battleState.js), [uiController.js](./v0.4.0-scale300-ballistics-waves/js/ui/uiController.js), [webglAsciiRenderer.js](./v0.4.0-scale300-ballistics-waves/js/render/webglAsciiRenderer.js))**: Sửa triệt để lỗi mất máu sớm khi vừa bắn (cả lượt người chơi lẫn playback AI nhờ `playbackHpMasks`), chỉ trừ HP và bùng khói lửa 3D đúng thời điểm đạn chạm đích.
- **Sóng biển sống động, Kelvin Wake, Quỹ đạo cong mượt C2 & Nút `SPEED` Total War ([math3d.js](./v0.4.0-scale300-ballistics-waves/js/render/math3d.js), [meshLibrary.js](./v0.4.0-scale300-ballistics-waves/js/render/meshLibrary.js), [hudOverlay.js](./v0.4.0-scale300-ballistics-waves/js/render/hudOverlay.js), [inputController.js](./v0.4.0-scale300-ballistics-waves/js/ui/inputController.js))**: Đường đạn parabol/tên lửa mượt hoàn toàn không gãy khúc, sóng biển cong trôi theo gió, vệt nước Kelvin sau đuôi tàu, Chaikin smoothing chậm rãi kèm nút `SPEED: SLOW (1X)` / `SPEED: FAST (3.5X)` (`[F]`).
- **Tự rút ngắn điểm đến khi click vượt tầm (`findClampedWaterPath`) & Playlist Nhạc Menu ([assetManifest.js](./v0.4.0-scale300-ballistics-waves/js/data/assetManifest.js), [audio.js](./v0.4.0-scale300-ballistics-waves/js/core/audio.js))**: Click ngoài tầm di chuyển tự động chạy đến điểm nước gần nhất trong tầm `1` giờ (có đường nét đứt vàng + nhãn `(MAX 1H)`); playlist `6` bài `.wav` luôn mở màn bằng **`Iron Radar`** rồi xáo trộn ngẫu nhiên liền mạch qua Main Menu / Setup.

---

## [v0.3.0-factions-menu-ultra] — 2026-12-18

- **Folder snapshot:** [`v0.3.0-factions-menu-ultra/`](./v0.3.0-factions-menu-ultra/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.3.0-factions-menu-ultra/index.html](./v0.3.0-factions-menu-ultra/index.html)
- **Ghi chú chi tiết:** [v0.3.0-factions-menu-ultra/CHANGELOG.md](./v0.3.0-factions-menu-ultra/CHANGELOG.md)

### Tóm tắt v0.3.0 — Factions (UFN/CRN), Main Menu, Total War Dossier & ULTRA Smooth Engine
- **Hai phe UFN / CRN, Logo trong suốt & 24 Biến thể tàu ([factions.js](./v0.3.0-factions-menu-ultra/js/data/factions.js), [ships.js](./v0.3.0-factions-menu-ultra/js/data/ships.js), [ufn-logo.png](./v0.3.0-factions-menu-ultra/assets/images/factions/ufn-logo.png), [crn-logo.png](./v0.3.0-factions-menu-ultra/assets/images/factions/crn-logo.png))**: Tách nền trong suốt hai logo `512×512` từ `photo/`, xây dựng `12` tàu `UFN` + `12` tàu `CRN` kèm chỉ số, khả năng, lore & điểm mạnh/yếu (`428` khóa i18n đồng bộ EN/VI/ZH).
- **Main Menu, Setup 2 Bước Lớn & Hồ Sơ Tàu kiểu Total War ([uiController.js](./v0.3.0-factions-menu-ultra/js/ui/uiController.js), [mapPreview.js](./v0.3.0-factions-menu-ultra/js/ui/mapPreview.js), [shipArt.js](./v0.3.0-factions-menu-ultra/js/ui/shipArt.js), [style.css](./v0.3.0-factions-menu-ultra/css/style.css))**: `START OPERATION` mở nhánh `VS AI` (5 mức khó công bằng) & `VS PLAYER`, `SETTINGS`, `ABOUT`; Bước 1 chọn phe + xem trước bản đồ trực tiếp trên `<canvas>` (`16` preset); Bước 2 mở rộng thẻ Unit Dossier có bản vẽ lớn, `8` thanh chỉ số màu + số liệu thực (`SALVO FIREPOWER`, `LOW OBSERVABILITY`, đúng `6 COMPARTMENTS` cho `CV`).
- **ULTRA `[3,5]` Zoom Xa Rõ Dáng, Đảo Bicubic Siêu Mịn & CAP Bay Thật ([webglAsciiRenderer.js](./v0.3.0-factions-menu-ultra/js/render/webglAsciiRenderer.js), [meshLibrary.js](./v0.3.0-factions-menu-ultra/js/render/meshLibrary.js), [combat.js](./v0.3.0-factions-menu-ultra/js/engine/combat.js), [hudOverlay.js](./v0.3.0-factions-menu-ultra/js/render/hudOverlay.js))**: Mặc định `ULTRA [3,5]` kết hợp `computeDynScale`, đảo Catmull-Rom `0.25u`/`0.333u` + pháp tuyến mượt + bờ biển Chaikin `2` lượt, trì hoãn vòng bay tuần tra `CAP` tới khi phi đội `4.4s` từ tàu sân bay bay đến đích, và hiển thị **tên loại tàu đầy đủ** không cắt chữ trên bảng Telemetry lẫn nameplate `STRATEGIC`.
- **Nhạc Nền Chiến Đấu Playlist `.ogg` Độc Lập ([audio.js](./v0.3.0-factions-menu-ultra/js/core/audio.js), [assetManifest.js](./v0.3.0-factions-menu-ultra/js/data/assetManifest.js))**: Tự động phát playlist `sounds/bgm/` (`Squadron combat 2.ogg`, `War & War.ogg`, `Possessed by Disease.ogg`), tách riêng bật/tắt & thanh âm lượng BGM / SFX kèm nút `NEXT TRACK`.

---

## [v0.2.5-milestone2.5-combat-ops-overhaul] — 2026-12-17

- **Folder snapshot:** [`v0.2.5-milestone2.5-combat-ops-overhaul/`](./v0.2.5-milestone2.5-combat-ops-overhaul/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.2.5-milestone2.5-combat-ops-overhaul/index.html](./v0.2.5-milestone2.5-combat-ops-overhaul/index.html)
- **Ghi chú chi tiết:** [v0.2.5-milestone2.5-combat-ops-overhaul/CHANGELOG.md](./v0.2.5-milestone2.5-combat-ops-overhaul/CHANGELOG.md)

### Tóm tắt Milestone 2.5 — Combat & Tactical Operations Overhaul
- **Panel HTML Trạng thái Hạm đội & Fleet Builder Sắc Nét ([style.css](./v0.2.5-milestone2.5-combat-ops-overhaul/css/style.css), [shipArt.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/ui/shipArt.js), [uiController.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/ui/uiController.js), [assetManifest.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/data/assetManifest.js))**: Bảng thẻ tàu góc dưới phải `#fleet-status-panel` hiện đủ `6/6` tàu vừa khít màn `1280×720`, ảnh góc trái hỗ trợ `.jpg`/`.jpeg` (`assets/images/ships/`), số khoang hỏng + HP tổng, thanh màu 5 nấc, badge hành động & vũ khí, xám tối toàn thẻ khi chìm (`is-sunk`).
- **Tách Xoay Radar vs Tháp Pháo, Lớp Đáy Biển `-2.2` & Đạn Đạo 3D ([webglAsciiRenderer.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/render/webglAsciiRenderer.js), [meshLibrary.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/render/meshLibrary.js), [math3d.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/render/math3d.js), [combat.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/engine/combat.js))**: `RADAR` chỉ xoay đĩa radar (không xoay pháo); tàu ngầm nổi nửa thân ở mặt nước và lặn hẳn xuống `-2.2` kèm dây neo định vị; đạn pháo (`1800ms`), tên lửa (`2800ms`), ngư lôi ngầm (`3400ms`), bom và rocket bay sát quỹ đạo 3D thật.
- **Mây Ellipsoid Chống Che Tàu Đồng Minh + 16 Preset Bản Đồ Marching-Squares ([mapPresets.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/data/mapPresets.js), [mapGenerator.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/engine/mapGenerator.js))**: Mây ellipsoid đa thùy mượt với shader WebGL1 tự vén mây trên đầu tàu đồng minh; `16` kịch bản bản đồ (từ Biển Trống đến Hai Đảo Lớn Cắt Rìa Góc), đường bờ biển Marching-Squares mượt `320×320` kèm vách đá, núi cao, rừng dày và khử dây cung LoS chéo qua đảo.
- **Phi Đội Không Kích/CAP, Tên Đầy Đủ & Phát Lại Lượt Địch Chuẩn Sương Mù ([ships.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/data/ships.js), [i18n.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/core/i18n.js), [sensors.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/engine/sensors.js), [battleState.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/engine/battleState.js), [hudOverlay.js](./v0.2.5-milestone2.5-combat-ops-overhaul/js/render/hudOverlay.js))**: Phi đội phản lực tàu sân bay 3D cất cánh, không chiến `CAP` + thả bom rồi quay về hạ cánh; bỏ toàn bộ viết tắt tên tàu/vũ khí; phát lại di chuyển & quỹ đạo đạn đối phương trong vùng cảm biến (`Skip Playback`), lưu `observedTrajectories`, chống chồng nhãn `STRATEGIC` & `ESM BEARING`.

---

## [v0.2.0-milestone2-tactical-combat] — 2026-12-17

- **Folder snapshot:** [`v0.2.0-milestone2-tactical-combat/`](./v0.2.0-milestone2-tactical-combat/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.2.0-milestone2-tactical-combat/index.html](./v0.2.0-milestone2-tactical-combat/index.html)
- **Ghi chú chi tiết:** [v0.2.0-milestone2-tactical-combat/CHANGELOG.md](./v0.2.0-milestone2-tactical-combat/CHANGELOG.md)

### Tóm tắt Milestone 2 + Cải tổ UX Milestone 1
- **Cải tổ UI Tối giản & Khóa An toàn Opera ([style.css](./v0.2.0-milestone2-tactical-combat/css/style.css), [inputController.js](./v0.2.0-milestone2-tactical-combat/js/ui/inputController.js), [hudOverlay.js](./v0.2.0-milestone2-tactical-combat/js/render/hudOverlay.js))**: Top bar `34px` + khay đáy gọn gàng để thông thoáng 100% thước tọa độ `A..FD` và `01..160`; gom tùy chọn vào `CIC COMMAND MENU` 4 tab; **Chuột phải = 100% Hành động (Bắn/Vệ tinh/Radar/Chạy)**, **Giữa chuột / Rê mép Trái-Phải kiểu Total War / Q,E** để xoay camera, khóa vuốt Back/Forward trên Opera.
- **Chiến trường `160×160`, Đảo Vách đá & Rừng dày ([mapGenerator.js](./v0.2.0-milestone2-tactical-combat/js/engine/mapGenerator.js), [meshLibrary.js](./v0.2.0-milestone2-tactical-combat/js/render/meshLibrary.js))**: Bờ biển Chaikin `320×320`, `15+` quần đảo vách đá + `>1.900` cây đa dạng + công trình thưa chi tiết cao (**bỏ xe cộ di chuyển**), chiến hạm lớn hơn rõ nét và **tháp pháo xoay vật lý bám theo con trỏ chuột**.
- **Đa khoang (`2–6` khoang), Sương mù Chiến tranh thật & Thủy lôi Ngầm ([ships.js](./v0.2.0-milestone2-tactical-combat/js/data/ships.js), [sensors.js](./v0.2.0-milestone2-tactical-combat/js/engine/sensors.js), [combat.js](./v0.2.0-milestone2-tactical-combat/js/engine/combat.js), [battleState.js](./v0.2.0-milestone2-tactical-combat/js/engine/battleState.js))**: `CV=6, BB=5, CA=4, DD=3, SS=3, FSG=2` khoang + sát thương lan/dư (1 phát tên lửa hạ tàu `2` khoang); Fleet Builder + Triển khai bí mật; Vệ tinh quét `SAT (3)`, Aegis chặn tên lửa/máy bay, Thủy lôi ngầm `SEA_MINE`, LKP Ghost, ESM/Incoming Missile Bearing; Bot M2 công bằng không đọc ẩn bản đồ + Chế độ Hotseat 2 người chơi.
- **Thư mục Asset Ngoài ([assets/audio/README.md](./v0.2.0-milestone2-tactical-combat/assets/audio/README.md), [assets/models/README.md](./v0.2.0-milestone2-tactical-combat/assets/models/README.md), [assetManifest.js](./v0.2.0-milestone2-tactical-combat/js/data/assetManifest.js))**: Tạo sẵn thư mục chứa BGM/SFX và `.glb` rời để người dùng thay thế trực tiếp sau này.

---

## [v0.1.0-milestone1-3d-ocean] — 2026-12-17

- **Folder snapshot:** [`v0.1.0-milestone1-3d-ocean/`](./v0.1.0-milestone1-3d-ocean/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.1.0-milestone1-3d-ocean/index.html](./v0.1.0-milestone1-3d-ocean/index.html)
- **Ghi chú chi tiết:** [v0.1.0-milestone1-3d-ocean/CHANGELOG.md](./v0.1.0-milestone1-3d-ocean/CHANGELOG.md)

### Tóm tắt Milestone 1
- **Xác nhận Kiến trúc Tổng thể ([20261217 General Plan.md](../20261217%20General%20Plan.md))**: Zero-bundler Vanilla JS (`window.BB`), Engine 3D ASCII Dual-FBO từ `world-war`, kiến trúc Cloudflare Worker Durable Object (`BlindBearingRoom`) từ `chess` kèm server-side Fog of War sanitization cho Milestone 4.
- **Bản đồ `100×100` Thủ tục ([mapGenerator.js](./v0.1.0-milestone1-3d-ocean/js/engine/mapGenerator.js))**: Đại dương chia vùng Nam/Bắc, `10–15` quần đảo chi tiết (địa hình, nhà ven biển, hải đăng, bến cảng, trạm radar, cây 3D, đường bộ & xe tuần tra chuyển động), thời tiết `FOG` / `STORM`, kiểm tra `checkLoS`, tia radar bị đảo che `computeOccludedRadarCone`, và tìm đường né đảo A* (`findWaterPath`).
- **6 Lớp Tàu Khớp Rời & Vũ khí 4 Cấp ([ships.js](./v0.1.0-milestone1-3d-ocean/js/data/ships.js), [meshLibrary.js](./v0.1.0-milestone1-3d-ocean/js/render/meshLibrary.js))**: Đầy đủ 6 lớp `BB, CV, CA, DD, FSG, SS` (12 biến thể), chia khoang `BOW / MIDSHIP / STERN` + tháp pháo xoay + anten radar quay + ngọn lửa cháy khoang hư hại 3D ASCII.
- **Dual-Layer Semantic Zoom & Điều khiển ([webglAsciiRenderer.js](./v0.1.0-milestone1-3d-ocean/js/render/webglAsciiRenderer.js), [hudOverlay.js](./v0.1.0-milestone1-3d-ocean/js/render/hudOverlay.js), [inputController.js](./v0.1.0-milestone1-3d-ocean/js/ui/inputController.js))**: Tách biệt hoàn toàn Canvas 3D ASCII và HTML Tactical Nameplates sắc nét; `WASD` + Wheel + Left Select / Right Order + `[Z] [X] [V] [G] [R] [N]`.
