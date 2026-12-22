# BLIND BEARING — `v0.6.0-models-scale-fow-pvp`

**Ngày:** 2026-12-22

## Thay đổi chính
- **Tích hợp 12 model `.glb` tối ưu hóa (`assetManifest.js`, `glbLoader.js`, `webglAsciiRenderer.js`):** Nạp trực tiếp toàn bộ 12 model UFN/CRN (CV, BB, CA, DD, SS, Fighter) từ `./3D models/` kèm khớp xoay tháp pháo (`bbPivot`, `bbRestYaw`), đĩa radar, `sectionVertices`, `flightDeck` và `exhaustAnchors` phản lực.
- **Override `.glb` theo phe & khí tài (`assetManifest.js`, `uiController.js`, `i18n.js`):** Dropdown `Settings -> Graphics` sinh động `14` slot (`UFN/CRN` × `6` lớp tàu + `UFN/CRN Fighter Jet`) từ `BB.getModelOverrideSlots()`, hiển thị `[GLB ✓]` và bộ đếm `12/12`.
- **CRT mượt không gãy nét (`crtEffect.js`, `style.css`):** Loại bỏ SVG `feDisplacementMap` (`#crt-edge-warp`) gây đứt gãy viền 1px và méo chữ nhỏ; thay bằng lớp kính phosphor CRT bo góc mềm (`.crt-glass-sheen`, scanline dịu, vignette, glitch hiếm).
- **Sửa lỗi Online PvP & thiết kế lại Lobby (`onlineClient.js`, `cloudflare-worker/blind-bearing-online-worker.js`, `uiController.js`, `style.css`, `i18n.js`):**
  - Dual-transport: Cloudflare Worker (`1600ms` timeout) + tự động fallback **Cloud Relay (MQTT 3.1.1 over WSS)** với `room_probe` → `room_meta` và tự chuyển broker (`EMQX` → `HiveMQ`), khắc phục lỗi `Online relay server unreachable`.
  - Hộp thoại Tạo phòng chỉ chọn phe (logo UFN/CRN, tagline, doctrine, Random) — bỏ dropdown Theater.
  - Thanh `.online-lobby-bar` xuyên suốt Setup Step 1 & 2 (mã phòng, Copy Link, badge transport, trạng thái chờ/đã vào phòng), đồng bộ bản đồ trực tiếp (`map_update`) và hiển thị đội hình đối thủ theo thời gian thực (`draft_update`, `.fb-opp-box`).
- **Tỉ lệ chiến trường, close-up chân trời, FoW xám trong suốt, lửa cháy lộ tàu 1 lượt & khói lửa 2D ASCII (`constants.js`, `ships.js`, `battleState.js`, `combat.js`, `sensors.js`, `meshLibrary.js`, `inputController.js`, `webglAsciiRenderer.js`):**
  - Thu nhỏ kích thước tàu hợp lý so với bản đồ `300×300 km` & tầm bắn, đồng thời `BB.ZOOM.MIN = 0.85` và `flyToShipCloseUp` (`pitch = 0.26`) giữ cận cảnh tàu chủ lực chiếm tới ~2/3 khung hình và thấy tàu đồng minh/đảo ở chân trời khi xoay.
  - Làm sáng nước biển xanh trong suốt + tầng nước phủ mờ tàu ngầm lặn (`SUBSURFACE_Y = -0.85`), giảm độ đen kịt của FoW thành xám mờ để thấy thoáng bờ đảo.
  - Quét Radar chỉ duy trì đúng **1 lượt** (`radarActive = false` ở lượt kế).
  - Tàu địch ẩn bị dính đạn/mìn cháy sẽ tạm lộ đúng thân tàu (`FIRE_GLOW`, không lộ tàu cạnh bên kể cả cách 1.5 km) trong **1 lượt**.
  - Thay khói lửa 3D bằng **sprite 2D ASCII quay về phía người dùng** (lửa bập bùng + khói bay lên).
- **Nameplate & Bảng Telemetry thu gọn (`hudOverlay.js`, `uiController.js`, `index.html`, `style.css`):**
  - Chặn tràn chữ nameplate khi zoom gần, đặt nameplate **bên dưới tàu** khi zoom xa, thu nhỏ chậm hơn thân tàu và mờ dần biến mất gần `BB.ZOOM.MAX`.
  - Tách nút kéo thu gọn `#btn-fsp-collapse` (`▶`/`◀`) thành `position: fixed; z-index: 32` riêng bên ngoài `#fleet-status-panel`, trượt mượt bằng `right` (không dùng `transform` đẩy khỏi khung nhìn) — click chuột đóng/mở trơn tru.
