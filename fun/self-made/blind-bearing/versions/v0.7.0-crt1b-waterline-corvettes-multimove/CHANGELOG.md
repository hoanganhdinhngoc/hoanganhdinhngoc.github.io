# Blind Bearing — `v0.7.0-crt1b-waterline-corvettes-multimove`

**Ngày phát hành:** 2026-12-22

## Tổng hợp thay đổi

### 1. Sửa lỗi tháp pháo & radar bị lệch/lơ lửng khỏi tàu sau khi di chuyển
- **[`js/render/glbLoader.js`](../../js/render/glbLoader.js)**: Tính `bbPivotWorld` bằng cách nhân `node.extras.bbPivot` qua ma trận `world` (chứa `node.translation`) trong `traverse()`, đồng thời kiểm tra khoảng cách tâm khớp tới bounding box của part (`<= 1.65 * partMaxDim`), dự phòng tâm đáy bbox nếu lệch. Toàn bộ `14/14` GLB có tháp pháo và radar quay quanh đúng bệ gắn (`maxPivotR <= 0.28 * targetLen`), không còn văng lệch khỏi thân tàu khi xoay hoặc di chuyển.

### 2. Tối ưu, tách khớp & tích hợp 2 model Corvette mới (`14/14` slot GLB)
- **`3D models/UFN-corvette.glb`**: Xoay mũi `+X`, xóa vật thể lạc nổi ngoài thân, giảm từ `1.88 MB / 43,903 tris` xuống **`452 KB / 11,854 tris`**, tách `Hull_Main`, `Turret_Main_Bow`, `Turret_Aft_Upper`, `Turret_Aft_Lower`, `Radar_Main` với khớp gốc chuẩn.
- **`3D models/CRN-corvette.glb`**: Loại bỏ 5 ảnh nhúng dư thừa (giảm từ `2.30 MB` xuống **`347 KB / 9,613 tris`**), giữ mũi `+X`, tách `Hull_Main`, `Turret_Main_Bow`, `Turret_Aft_CIWS`, `Radar_Main`.
- **[`3D models/viewer/models-manifest.json`](../../3D%20models/viewer/models-manifest.json)**: Cập nhật đủ `14/14` GLB (thay `arleigh-burke-destroyer.glb` bằng `UFN-destroyer.glb`, bổ sung 2 corvette với dung lượng chính xác).
- **[`js/data/assetManifest.js`](../../js/data/assetManifest.js)**: Nối `UFN_FSG` và `CRN_FSG` vào `./3D%20models/UFN-corvette.glb` và `./3D%20models/CRN-corvette.glb`.

### 3. Phóng to toàn bộ tàu lên `2×` bản `v0.5.0` (đồng bộ mọi hệ thống phụ thuộc)
- **[`js/data/ships.js`](../../js/data/ships.js)**: `CV=10.80`, `BB=9.80`, `CA=7.80`, `DD=6.40`, `FSG=4.40`, `SS=5.80`.
- **[`js/core/constants.js`](../../js/core/constants.js)**: `BB.VERSION`, `BB.SUBSURFACE_Y = -0.82`, `BB.ZOOM` (`MIN: 4.0`, `CLOSE_MAX: 28.0`, `STRATEGIC_START: 105.0`, `STRATEGIC_FULL: 155.0`, `PROP_CULL: 95.0`).
- **[`js/render/webglAsciiRenderer.js`](../../js/render/webglAsciiRenderer.js)**: Đồng bộ `proceduralScale: 2.0`, `fighter targetLen: 1.55`, `computeDynScale`, `cullRadius`, `flyToShipCloseUp`, vị trí/quy mô tiêm kích, tên lửa, đạn pháo, bom, thủy lôi, lửa/khói 2D và `hitPx`.
- **[`js/engine/battleState.js`](../../js/engine/battleState.js)**, **[`js/engine/combat.js`](../../js/engine/combat.js)**, **[`js/engine/sensors.js`](../../js/engine/sensors.js)**, **[`js/render/hudOverlay.js`](../../js/render/hudOverlay.js)**: Giãn cách sinh tàu tối thiểu `18 km` (thực tế `28–34 km`), cân chỉnh `hitRadius`, vùng `FIRE_GLOW` ôm sát tàu cháy và khoảng hở/tỉ lệ nameplate.

### 4. Ngấn nước mạn tàu thực tế & Tàu ngầm lặn nông màu đen mờ
- **[`js/render/webglAsciiRenderer.js`](../../js/render/webglAsciiRenderer.js)**:
  - Thêm `getShipDraftY()` cho từng lớp tàu (`CV/BB/FSG/CA/DD` hạ mớn nước theo tỉ lệ chiều dài; `SS surfaced = +0.15` để lộ rõ nửa thân trên hình trụ + tháp chỉ huy, `SS submerged = -0.82` nằm ngay dưới mặt biển trong suốt).
  - Bổ sung cắt ngấn nước gợn sóng (`uWaterClipMode`, `uTime`) trong `FS_LIT`/`FS_NORM` kèm viền ướt tối (`bankCode = 0.195`) và vòng bọt sóng ASCII động (`bankCode = 0.845`, ký tự `~`/`=`/`-`).
  - Đổi shader tàu ngầm lặn (`isSubmerged`) sang thân tối/đen (`vec3(0.025, 0.045, 0.065)` phe ta, đỏ sẫm-đen phe địch) với viền bóng mờ và ánh nước chuyển động phủ trên mặt (`outA = 0.82`).
- **[`js/render/meshLibrary.js`](../../js/render/meshLibrary.js)**: Bổ sung bóng tiếp nước & gợn sóng đồng tâm ôm sát mạn tàu (kể cả khi đứng yên), đồng bộ độ rộng Kelvin wake và vòng báo tàu ngầm.

### 5. Hiệu ứng CRT Phương án 1B (cong viền r⁴ + viền 2px chống gãy)
- **[`js/ui/crtEffect.js`](../../js/ui/crtEffect.js)**, **[`css/style.css`](../../css/style.css)**, **[`js/render/webglAsciiRenderer.js`](../../js/render/webglAsciiRenderer.js)**:
  - Tăng barrel warp WebGL `0.048 → 0.145` kèm quang sai RGB nhẹ ở rìa (trung tâm nét 100%) và vignette đậm hơn.
  - Tạo bản đồ biến dạng hướng tâm `r⁴` (`#crt-edge-warp`, `256×256`, `scale=18`) giữ phẳng vùng tâm và cong rõ về 4 cạnh/góc; tăng scanline (`opacity: 0.74`), thêm RGB aperture grille, khung bezel CRT cong 4 cạnh và khóa viền tối thiểu `2px` kèm phosphor glow (vẫn tắt 100% trong `DEPLOY`, `BATTLE`, `GAME_OVER`).

### 6. Tối ưu logo phe `UFN` & `CRN` sang `256×256 WebP`
- Tạo `assets/images/factions/ufn-logo.webp` (`28,420 B` từ `437 KB`, giảm `93.5%`) và `crn-logo.webp` (`27,988 B` từ `429 KB`, giảm `93.5%`).
- **[`index.html`](../../index.html)** & **[`js/ui/uiController.js`](../../js/ui/uiController.js)** & **[`js/render/webglAsciiRenderer.js`](../../js/render/webglAsciiRenderer.js)**: Preload `fetchpriority="high"`, `decoding="async"` và trì hoãn nạp 14 GLB nền `300 ms` để logo/menu hiển thị tức thì.

### 7. Di chuyển nhiều chặng trong cùng một lượt
- **[`js/data/ships.js`](../../js/data/ships.js)** (`BB.getRemainingMoveRange`), **[`js/engine/battleState.js`](../../js/engine/battleState.js)** (`moveUsed`), **[`js/render/meshLibrary.js`](../../js/render/meshLibrary.js)**, **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Tàu có thể di chuyển nhiều lần liên tiếp trong cùng lượt cho đến khi hết hạn mức km (`< 0.5 km`); vòng tròn tầm di chuyển co lại chính xác sau mỗi chặng, thanh lệnh và card telemetry hiển thị số km còn lại (`MOVE 8.7 KM`).

### 8. Sửa giao diện Settings, Telemetry & Thông báo chiến thắng theo phe
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Xóa mục `Cloudflare Worker Relay URL` khỏi tab `Settings -> Game & Assets`.
- **[`index.html`](../../index.html)**, **[`css/style.css`](../../css/style.css)**, **[`js/ui/shipArt.js`](../../js/ui/shipArt.js)**: Thêm `color-scheme: dark`, `forced-color-adjust: none` và bỏ nền `<rect fill="#04080d">` trong SVG thumbnail để chặn trình duyệt (như Opera Force Dark) đảo thành nền trắng.
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Hàm `syncFspCollapseTabPos()` căn nút mũi tên `#btn-fsp-collapse` đúng tâm dọc của `#fleet-status-panel` (lệch `0.14 px`).
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)** & **[`js/core/i18n.js`](../../js/core/i18n.js)**: Dùng `getWinnerFactionInfo()` công bố chiến thắng theo tên phe `Union Federation Navy (UFN)` / `Cangzhou Republic Navy (CRN)` (đủ `en`/`vi`/`zh-CN`) kèm logo phe, không còn hiện `BLUE`/`RED`.
