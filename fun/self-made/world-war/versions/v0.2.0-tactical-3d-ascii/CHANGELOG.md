# Release Notes — `v0.2.0-tactical-3d-ascii`

**Ngày phát hành:** 2026-12-08  
**Trạng thái:** Playable Tactical 3D ASCII Upgrade (Đã kiểm thử `node --check`, script logic Node.js & live Chromium WebGL1)  
**Điểm vào trực tiếp:** [index.html](./index.html)

---

## Tổng quan Nâng cấp từ `v0.1.0-alpha-foundation`

### 1. Bản đồ Nền đen Sạch (`#000000`), Biên giới 2 Cấp & Phân vùng (Regions) + Deep Zoom
- **Loại bỏ nhiễu nền địa hình/đại dương**: Mặt phẳng map đặt về `elevation = 0.0` và tắt rải ký tự nền lục địa/sóng đại dương (đồng thời mặc định `showGrid = false` — bật/tắt bằng `[G]`), dãy núi tối giản thành các ký hiệu chevron `^` (`buildMountainChevrons`), giúp các mô hình 3D quân đoàn, công trình và mũi tên tác chiến tách bạch tuyệt đối.
- **Biên giới 2 cấp rõ nét**:
  - **Biên giới Quốc gia** ([js/render/meshLibrary.js](./js/render/meshLibrary.js) — `buildNationalBorderLines`): Đường **nét liền trắng sáng**.
  - **Biên giới Phân vùng (Regions)** (`buildRegionBorderLines`): Đường **nét đứt màu xám**, chia mỗi quốc gia thành các region có tên chiến lược riêng qua thuật toán Voronoi ([js/data/worldMapData.js](./js/data/worldMapData.js) — `WW.COUNTRY_REGIONS`, [js/engine/mapGenerator.js](./js/engine/mapGenerator.js) — `assignRegions`, `computeRegionCenters`): `USA: 8`, `RUS: 6`, `CHN: 6`, `CAN: 5`, `AUS: 4`, `GBR/DEU/FRA/JPN: 3`, cùng các nước trung lập lớn (`BRA`, `IND`, `MEX`, `ARG`, `KAZ`, `DZA`, `IDN`, `GRL`).
- **Deep Zoom & Nhãn theo Tầm zoom** ([js/ui/inputController.js](./js/ui/inputController.js), [js/render/hudCanvasOverlay.js](./js/render/hudCanvasOverlay.js)): Mở rộng biên độ camera `distance: 2.6 .. 96.0`; tự động hiện tên region trong dải zoom `4.5 .. 34`, hiện chi tiết từng quân đoàn & công trình trong region khi zoom gần. Bố trí quân ban đầu (`preferSpaced` trong [js/engine/state.js](./js/engine/state.js)) tránh dồn chồng lên nhau.

### 2. Thuật toán 3D ASCII Cạnh Có hướng (Dual-FBO Sobel) & Quay Mượt 360°
- **Dual-FBO WebGL1 Pipeline** ([js/render/webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js)):
  - Tách 2 offscreen FBO song song: `litFBO` (chiếu sáng 3D + Material Bank + nhấn sáng) và `normFBO` (View-Space Normal + Depth).
  - Bộ lọc **Sobel ViewNormal + Depth Directional Edge** chọn chính xác các ký tự hướng cạnh **`-`**, **`|`**, **`/`**, **`\`** kết hợp **5-tap sub-cell coverage sampling** và atlas `1024×256` (16 mức mật độ sáng), tái hiện sắc nét góc cạnh 3D của video `ig_ztryfu_Df_JH2FhK_G_001_video.mp4`.
- **Mô hình 3D Đa bộ phận (`addLoftX`)** ([js/render/meshLibrary.js](./js/render/meshLibrary.js)):
  - Nâng cấp toàn bộ 11 đơn vị và 6 công trình bằng cấu trúc lofted nhiều khối: `INFANTRY` (600 tris — đội hình bộ binh 3D), `TANK` (544 tris), `BATTLESHIP` (412 tris), `BOMBER` (252 tris), `TRANSPORT_PLANE` (240 tris), `SUBMARINE` (232 tris — hiển thị lặn dưới mặt nước), `CRUISER` (224 tris), `ARTILLERY` (216 tris), `FIGHTER` (204 tris), `DESTROYER` (156 tris), `CARRIER` (152 tris).
- **Xoay 360° Mượt mà & `3D HANGAR`**:
  - Hỗ trợ xoay góc 360° mượt qua `mat4FromTransform` ([js/render/math3d.js](./js/render/math3d.js)), xoay `heading` theo hướng di chuyển/tấn công, hiệu ứng idle roll/bob nhẹ, phím **`[Z]`** zoom cận cảnh (`dist=4.2`), phím **`[V]`** tự quay 360°, thanh trượt góc `0°..360°` ngay trên Inspector, và modal **`[H] 3D HANGAR`** (`WW.HangarPreviewRenderer`) để xem cận cảnh turntable 360° mọi đơn vị/công trình.

### 3. Nạp Mô hình `.glb` Tương thích `ztryfu/mytripo_public` & `microsoft/TRELLIS.2`
- Tạo module [js/render/glbLoader.js](./js/render/glbLoader.js) (`WW.GLBLoader`: `parseGLB`, `loadFromFile`, `resetModel`) chuẩn glTF 2.0 binary 0-dependency, tự căn giữa, chuẩn hóa hệ trục Y-up và tính flat facet normals sắc cạnh.
- Cho phép tải trực tiếp file `.glb` / `.low.glb` xuất từ **mytripo_public** hoặc **TRELLIS.2** cho từng đơn vị/công trình ngay trong cửa sổ **`[H] 3D HANGAR`**.

### 4. Mũi tên Chuyển động 3D & Đường đi Thời gian thực
- Nâng cấp [js/engine/combat.js](./js/engine/combat.js) (`_meta` chứa `parentOf`, `bestCost`, `neutralCrossed` và hàm `WW.Combat.getPathTo`) + `buildGroundMotionLines` ([js/render/meshLibrary.js](./js/render/meshLibrary.js)) + `startMoveAnimation` ([js/render/webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js)).
- Khi chọn đơn vị và **rê chuột** vào vùng khả dụng: hiển thị **đường bao tầm đi** + **mũi tên hướng đi `>>>` + đầu mũi tên** bám theo đúng lộ trình ngắn nhất trên địa hình và huy hiệu chi phí **`MP cost/max`**; click trái hoặc click phải trực tiếp để hành quân mượt qua từng waypoint và xoay hướng theo lộ trình.

### 5. Hệ thống Âm thanh WebAudio Theo Từng Loại Đơn vị
- Viết lại [js/core/audio.js](./js/core/audio.js) bổ sung âm lượng tổng, lưu trạng thái tắt/bật âm thanh (`SFX: ON/OFF` — key `audio_mute`):
  - `playUnitMove(unitType)`: tiếng xích xe tăng + động cơ diesel, nhịp bước bộ binh, kéo pháo, phản lực/cánh quạt máy bay, rẽ sóng tàu chiến, sonar & chân vịt tàu ngầm.
  - `playUnitFire(unitType)`: súng trường liên thanh, pháo xuyên giáp, lựu pháo, loạt đại bác 3 nòng thiết giáp hạm, bom chìm, ngư lôi, pháo 20mm chiến đấu cơ, còi rít bom oanh tạc, tên lửa hành trình, còi báo động hạt nhân.
  - `playUnitKill(domain)` & `playUnitLost(domain)`: hiệu ứng âm thanh riêng khi tiêu diệt địch hoặc mất đơn vị.

### 6. Hoàn thiện UI, Đa ngôn ngữ & Sửa lỗi Layout
- [js/core/constants.js](./js/core/constants.js): Cập nhật `WW.VERSION = '0.2.0-tactical-3d-ascii'`.
- [js/core/i18n.js](./js/core/i18n.js): Đồng bộ **249 khóa dịch** chuẩn xác cả 3 ngôn ngữ (`en`, `zh-CN`, `vi`), bổ sung nhãn region, nút `3D ZOOM`, `SPIN 360°`, `3D HANGAR`, chi phí hành quân, hướng dẫn cập nhật (`help_body`).
- [css/style.css](./css/style.css), [index.html](./index.html), [js/ui/uiController.js](./js/ui/uiController.js), [js/main.js](./js/main.js): Tinh chỉnh khoảng cách thanh top-bar tránh cắt chữ `[USA] UNITED STATES` ở 1280×712, hoàn thiện modal Hangar và nối sự kiện WebAudio/animation.

---

## Danh sách File Đầy đủ trong Phiên bản `v0.2.0-tactical-3d-ascii`
- [index.html](./index.html)
- [css/style.css](./css/style.css)
- [js/core/constants.js](./js/core/constants.js)
- [js/core/i18n.js](./js/core/i18n.js)
- [js/core/audio.js](./js/core/audio.js)
- [js/data/nations.js](./js/data/nations.js)
- [js/data/units.js](./js/data/units.js)
- [js/data/buildings.js](./js/data/buildings.js)
- [js/data/techTree.js](./js/data/techTree.js)
- [js/data/worldMapData.js](./js/data/worldMapData.js)
- [js/engine/mapGenerator.js](./js/engine/mapGenerator.js)
- [js/engine/diplomacy.js](./js/engine/diplomacy.js)
- [js/engine/economy.js](./js/engine/economy.js)
- [js/engine/combat.js](./js/engine/combat.js)
- [js/engine/state.js](./js/engine/state.js)
- [js/engine/ai.js](./js/engine/ai.js)
- [js/engine/networkStub.js](./js/engine/networkStub.js)
- [js/render/math3d.js](./js/render/math3d.js)
- [js/render/glbLoader.js](./js/render/glbLoader.js)
- [js/render/meshLibrary.js](./js/render/meshLibrary.js)
- [js/render/webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js)
- [js/render/hudCanvasOverlay.js](./js/render/hudCanvasOverlay.js)
- [js/ui/inputController.js](./js/ui/inputController.js)
- [js/ui/uiController.js](./js/ui/uiController.js)
- [js/main.js](./js/main.js)
