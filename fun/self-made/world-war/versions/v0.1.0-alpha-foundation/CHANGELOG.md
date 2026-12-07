# Release Notes — `v0.1.0-alpha-foundation`

**Ngày phát hành:** 2026-12-08  
**Trạng thái:** Playable Alpha Foundation (Đã kiểm thử Node.js engine + live Chromium WebGL1)  
**Điểm vào trực tiếp:** [index.html](./index.html)

---

## Tổng quan Tính năng đã Hoàn thiện

### 1. Hệ thống Đồ họa 3D ASCII WebGL1 (Phong cách tham chiếu `ig_ztryfu_Df_JH2FhK_G_001_video.mp4`)
- Nền đen tuyệt đối `#000000`, toàn bộ địa hình, kiến trúc 3D và giao diện được kết xuất bằng ký tự ASCII trắng/xám và đường vector trắng sắc nét.
- **Pipeline 3 WebGL1 Passes + 2D HUD Overlay** ([js/render/webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js), [js/render/meshLibrary.js](./js/render/meshLibrary.js), [js/render/math3d.js](./js/render/math3d.js), [js/render/hudCanvasOverlay.js](./js/render/hudCanvasOverlay.js)):
  - Pass 1: FBO 3D thực (`R=luminance, G=materialBank, B=accent, A=depth`).
  - Pass 2: Shader hậu kỳ ghép Glyph Atlas 4 ngân hàng (`Ocean`, `Land`, `Structure/Unit`, `FX`), phát hiện viền Sobel làm nổi khối 3D, sóng đại dương chuyển động theo thời gian, 3 mật độ ô (`FINE` / `STANDARD` / `COARSE`) và 2 bảng màu (`PURE MONOCHROME` mặc định / `VIDEO ACCENT`).
  - Pass 3: Đường biên giới 3D nổi theo độ cao, lưới tọa độ Battleship (`[G]`), khung tầm di chuyển/tấn công, quỹ đạo parabol tên lửa.
  - Layer 4: Thước tọa độ Battleship `A..DH` × `01..56`, nhãn thủ đô `★ CAPITAL [TAG]` và micro-tag đơn vị tự động thu gọn khi zoom xa.
  - Có sẵn Canvas 2D ASCII fallback tự động nếu WebGL bị tắt.

### 2. Bản đồ Thế giới 112×56 & Địa chính trị (1920)
- Lưới tọa độ Battleship `A01`–`DH56` nối vòng Thái Bình Dương mượt mà ([js/data/worldMapData.js](./js/data/worldMapData.js), [js/engine/mapGenerator.js](./js/engine/mapGenerator.js)).
- **9 Cường quốc Chơi được**: `USA`, `CAN`, `GBR`, `DEU`, `FRA`, `RUS`, `CHN`, `JPN`, `AUS` ([js/data/nations.js](./js/data/nations.js)).
- **31 Quốc gia Trung lập** có đường biên giới, thủ đô đặt tên rõ ràng và quân đồn trú.
- **Ma trận Ngoại giao 9×9 sát thực tế** (`USA–GBR +95`, `USA–CAN +95`, `RUS–CHN +72`, `USA–RUS -78`, `USA–CHN -68`, ...) cùng 2 chế độ mở màn `Flashpoint 1920` và `Cold Tension` ([js/engine/diplomacy.js](./js/engine/diplomacy.js)).

### 3. Cơ chế Chiến tranh, Kinh tế (`$`) & Công nghệ
- **Thời gian**: Khởi đầu **`JAN 1920`**, mỗi turn = **1 tháng**.
- **Di chuyển & Thôn tính Thủ đô**: Phạt `+1 MP` khi hành quân qua lãnh thổ trung lập/nước ngoài; đưa Bộ binh/Tăng chiếm Thủ đô bất kỳ lập tức **thôn tính toàn bộ quốc gia đó** ([js/engine/combat.js](./js/engine/combat.js)).
- **11 Đơn vị Quân sự** ([js/data/units.js](./js/data/units.js)): `INFANTRY`, `ARTILLERY`, `TANK`, `FIGHTER`, `BOMBER`, `TRANSPORT_PLANE` (chở quân & thả dù `AIRDROP`), `DESTROYER` (săn ngầm Sonar 4), `CRUISER`, `BATTLESHIP`, `CARRIER` (boong tàu sân bay trang bị & xuất kích phi cơ), `SUBMARINE` (tàng hình, phóng tên lửa hành trình & SLBM hạt nhân).
- **6 Công trình & Kinh tế `$`** ([js/data/buildings.js](./js/data/buildings.js), [js/engine/economy.js](./js/engine/economy.js)): Chỉ xây trên đất sở hữu; `CITY` (dân số + nâng cấp L1→L5 tăng thuế), `BARRACKS`, `HARBOR` (ven biển), `AIRBASE`, `TECH_CENTER`, `NUCLEAR_SILO`.
- **15 Công nghệ / 5 Nhánh** ([js/data/techTree.js](./js/data/techTree.js)) dẫn tới Vũ khí Hạt nhân & ICBM toàn cầu.
- **AI 5 Cấp độ**: `EASY`, `NORMAL`, `HARD`, `VERY_HARD`, `BRUTAL` ([js/engine/ai.js](./js/engine/ai.js)).

### 4. Giao diện, Điều khiển, Đa ngôn ngữ & Chuẩn bị Multiplayer
- Giao diện thuần `#000000` / `#FFFFFF` ([css/style.css](./css/style.css), [js/ui/uiController.js](./js/ui/uiController.js), [js/ui/inputController.js](./js/ui/inputController.js)).
- Điều khiển `W/A/S/D` hoặc phím mũi tên pan map, lăn chuột zoom 3D cận cảnh/toàn cầu, `Q/E` hoặc chuột phải kéo xoay góc nhìn, `[G]` bật/tắt lưới, `[R]` reset camera, `[Space]` Next Turn.
- Đa ngôn ngữ 100% (238 key): **English** (mặc định), **简体中文**, **Tiếng Việt** ([js/core/i18n.js](./js/core/i18n.js)).
- Save/Load `localStorage`, Export/Import `.json` ([js/engine/state.js](./js/engine/state.js)), âm thanh WebAudio 0-asset ([js/core/audio.js](./js/core/audio.js)), và stub phòng `WW-XXXX` cho Cloudflare Workers + Durable Objects ([js/engine/networkStub.js](./js/engine/networkStub.js)).

### 5. Các Lỗi Đã Sửa Trong Quá Trình Kiểm Thử
- Sửa lỗi chỉ số cofactor `b01`/`b00` trong `mat4Invert` ([js/render/math3d.js](./js/render/math3d.js)) và thêm raycast ưu tiên mặt phẳng phi cơ/tòa nhà cao tầng trong `screenToTile`, giúp click chọn tọa độ 3D chính xác tuyệt đối.
- Đổi phím tắt Ngoại giao sang `[P]` và Cài đặt sang `[O]` để không xung đột khi dùng `WASD` di chuyển bản đồ.
- Tối ưu thanh điều khiển trên cùng gọn 1 hàng ở 1280px và lọc nhãn phụ khi zoom xa để bản đồ thoáng rõ.

---

## Danh sách File Đầy đủ trong Phiên bản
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
- [js/render/meshLibrary.js](./js/render/meshLibrary.js)
- [js/render/webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js)
- [js/render/hudCanvasOverlay.js](./js/render/hudCanvasOverlay.js)
- [js/ui/inputController.js](./js/ui/inputController.js)
- [js/ui/uiController.js](./js/ui/uiController.js)
- [js/main.js](./js/main.js)
