# Blind Bearing — `v0.8.0-full-audio-cinematic-softcrt`

**Ngày phát hành:** 2026-12-24

## Tổng hợp thay đổi

### 1. Tích hợp đầy đủ `45/45` file nhạc & hiệu ứng âm thanh trong `sounds/`
- **[`js/data/assetManifest.js`](../../js/data/assetManifest.js)**: Ánh xạ toàn bộ 45 file âm thanh mới (giữ nguyên `<title>` và favicon Koi-Kanji anh đã cập nhật trong `index.html`):
  - **Menu BGM (`6` bài):** `Iron Radar.wav` luôn chạy đầu tiên khi mở game; gỡ `Iron Victory.wav` (đã chuyển sang `sounds/space/`), bổ sung `333098171.ogg`, trộn ngẫu nhiên 5 bài còn lại và đảo lại khi hết vòng.
  - **Battle BGM (`9` bài):** `Squadron combat 2.ogg`, `War & War.ogg`, `Possessed by Disease.ogg`, `The Duke of Death.mp3`, `2388096.ogg`, `434040576.ogg`, `582333983.ogg`, `939899708.ogg`, `999844789.ogg` — trộn ngẫu nhiên khi vào trận và khi hết vòng.
  - **Space / Victory / Start Battle (`3` bài):** `Iron Victory (UFN Victory).wav`, `Jade Victory (CRN Victory).wav`, `start battle sound.ogg`.
  - **Effect Sounds (`27` file):** Pháo `> 130mm` (5 bản random), pháo `< 130mm` (4 bản random), `fire echo` / `fire echo 2` (delay `1s` sau phát bắn), `torpedo launch.mp3`, `Ship hit explosion (survive)` (4 bản random khi trúng đạn/bom/ngư lôi/mìn nhưng chưa chìm), `Ship hit explosion (destroyed)` (4 bản random) + `ship siren when sink.mp3` chạy đồng thời khi tàu chìm, `aircarft take off.mp3`, `sonar ping.wav`, `radar sweep (pick random timeframe).mp3`, `ship moving (pick random timeframe)` (2 bản random), và `submarine moving.mp3`.
- **[`js/core/audio.js`](../../js/core/audio.js)**:
  - Bộ chọn random không lặp lại bài liên tiếp (`pickRandomFromBank`), `scheduleEcho(1000)` theo dõi timer để hủy gọn khi tắt tiếng.
  - Loop liên tục chọn đoạn ngẫu nhiên (`startLoopingClip` với `pickRandomTimeframe` + fade in/out mượt):
    - **Radar Sweep:** Chỉ chạy khi nhấn nút `RADAR SWEEP` và đang xoay chuột chọn hướng; ngừng ngay khi click xác nhận, đổi lệnh, mở menu hoặc qua lượt.
    - **Ship Moving / Submarine Moving:** Đồng bộ trực tiếp với vòng đời di chuyển trong [`webglAsciiRenderer.js`](../../js/render/webglAsciiRenderer.js) (`startShipMoveAnim` → `updateAnimations` khi tới đích hoặc tàu chìm). Tàu nổi chọn ngẫu nhiên 1/2 file `ship moving` tại khung giờ ngẫu nhiên; tàu ngầm chạy `submarine moving.mp3`.
  - Hỗ trợ `fadeOutBgm()` và `setBgmMode('battle', { fadeInMs: 1000 })`, đồng bộ live volume/mute trên mọi loop đang phát.
- **[`js/engine/battleState.js`](../../js/engine/battleState.js)**: Gắn `attackerClassId` vào `PROJECTILE_OBSERVED` để tiếng pháo địch phát đúng cỡ nòng `> 130mm` / `< 130mm` kèm tiếng vang.

### 2. Chuyển cảnh fade-to-black khi `Start Battle` & Nhạc + Bảng chiến thắng tối giản
- **[`index.html`](../../index.html)**, **[`css/style.css`](../../css/style.css)**, **[`js/ui/uiController.js`](../../js/ui/uiController.js)**:
  - Thêm `#battle-fade-curtain` (`z-index: 120`): bấm `Start Battle` (hoặc `Quick Battle` / Online `onBattleStart`) sẽ fade out nhạc menu, phát `start battle sound.ogg`, làm tối màn hình sang đen (`850ms`), chuyển sang `BATTLE` khi màn đen kín (`900ms`), giữ nhẹ rồi fade in nhạc chiến đấu + mở màn trận (`1000ms`). Riêng bước chuyển deploy `BLUE -> RED` ở Hotseat không fade sớm.
- **[`js/core/i18n.js`](../../js/core/i18n.js)** & **[`js/ui/uiController.js`](../../js/ui/uiController.js)**:
  - Rút gọn bảng chiến thắng chỉ còn **logo phe + `<h3 class="win-banner-title">{winner} VICTORY</h3>`** (bỏ dòng `"300x300 KM"`, đủ `en`/`vi`/`zh-CN`) và phát `Iron Victory (UFN Victory).wav` hoặc `Jade Victory (CRN Victory).wav`.

### 3. Bỏ dòng gợi ý `assets/audio/` trong Settings -> Audio
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Xóa hoàn toàn `<p class="menu-hint">` (`lbl_audio_hint`) ở cuối tab `AUDIO`.

### 4. Giảm hiệu ứng CRT khoảng 50% cho `Task Force Assembly & Dossiers`
- **[`js/ui/crtEffect.js`](../../js/ui/crtEffect.js)**, **[`css/style.css`](../../css/style.css)**, **[`js/ui/uiController.js`](../../js/ui/uiController.js)**:
  - Thêm filter SVG dịu hơn `#crt-edge-warp-soft` (`rStart=0.62, rEnd=1.28, scale="6"`) và hàm `BB.CrtEffect.setSoftMode(soft)`.
  - Giữ nguyên CRT mạnh ở Main Menu & Bước 1 (*Faction & Theater Selection*); tự bật `body.crt-active.crt-soft` ở **Bước 2 (*Task Force Assembly & Dossiers*)** và khi mở **Unit Dossier** (giảm ~50% scanlines/grille/vignette/sheen/sweep, tắt hẳn filter méo trên `.dossier-shell` để chữ nhỏ sắc nét tuyệt đối).

### Cập nhật bổ sung (`2026-12-24`)
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Mở rộng `syncInteractiveLoops()` để phát loop `radar sweep (pick random timeframe).mp3` cả khi đang chọn vị trí **Satellite Scan** (`commandMode === 'SATELLITE'`, không phụ thuộc tàu đang chọn); truyền `salvoCount` vào `BB.Audio.playCannon()` ở cả phát bắn phe ta lẫn phe địch.
- **[`js/core/audio.js`](../../js/core/audio.js)**: Bổ sung `pickWeightedSalvoFromBank()` và nâng cấp `playCannon(weaponId, shipClass, salvoCount)` để khi bắn salvo (vd. `HEAVY_BROADSIDE = 3`, `NAVAL_CANNON = 2`) sẽ phát đồng thời đúng `salvoCount` file cùng cỡ nòng chọn ngẫu nhiên có trọng số (vẫn có thể trùng nhưng giảm mạnh xác suất lặp lại qua mỗi nòng — trọng số `0.45` với phát bắn liền trước và nhân `0.22×` sau mỗi lần được chọn trong loạt; cân bằng âm lượng `0.90 / Math.pow(count, 0.25)`), giữ `fire echo` trễ `1.0s`.
