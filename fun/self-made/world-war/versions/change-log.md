# WORLD WAR — Master Change Log (`versions/change-log.md`)

> Tài liệu tổng hợp toàn bộ lịch sử phiên bản của game **WORLD WAR**.  
> Thư mục gốc `fun/self-made/world-war/` luôn chạy phiên bản mới nhất qua [../index.html](../index.html).  
> Tài liệu thiết kế tổng thể: [../20261208 General Plan.md](../20261208%20General%20Plan.md).

---

## [v0.1.0-alpha-foundation] — 2026-12-08

- **Folder lưu trữ phiên bản:** [`v0.1.0-alpha-foundation/`](./v0.1.0-alpha-foundation/CHANGELOG.md)
- **Mở chạy bản snapshot:** [v0.1.0-alpha-foundation/index.html](./v0.1.0-alpha-foundation/index.html)
- **Ghi chú phát hành chi tiết:** [v0.1.0-alpha-foundation/CHANGELOG.md](./v0.1.0-alpha-foundation/CHANGELOG.md)

### Tóm tắt Thay đổi & File Mới
- **Tài liệu Kiến trúc & Lộ trình**:
  - Tạo [20261208 General Plan.md](../20261208%20General%20Plan.md) mô tả đầy đủ kiến trúc vận hành, đồ họa 3D ASCII, UI/UX, bản đồ 112×56, ngoại giao 9×9, 11 đơn vị quân, 6 công trình, cây công nghệ 15 nút, schema dữ liệu, thuật toán tìm đường/AI/raycast, phương án Cloudflare Workers + Durable Objects multiplayer, và hướng dẫn tiếp nối cho mô hình/dev sau.
- **Lớp Khởi chạy & Giao diện Monochrome (`#000000` / `#FFFFFF`)**:
  - [index.html](./v0.1.0-alpha-foundation/index.html) & [css/style.css](./v0.1.0-alpha-foundation/css/style.css) — Entry point zero-bundler (chạy trực tiếp `file://` lẫn GitHub Pages), màn hình chọn 9 cường quốc, 5 độ khó AI, 2 bối cảnh (`Flashpoint 1920` / `Cold Tension`), thanh HUD một dòng, bảng Thanh tra Chiến thuật, Điện báo Chiến sự, và các modal (`Tech`, `Diplomacy`, `Stats`, `Multiplayer Lobby`, `Settings`, `Help`).
- **Core & Đa ngôn ngữ (`EN` mặc định / `简体中文` / `Tiếng Việt`)**:
  - [constants.js](./v0.1.0-alpha-foundation/js/core/constants.js) — Tọa độ Battleship `A01`–`DH56`, wrap Thái Bình Dương, enums, PRNG deterministic.
  - [i18n.js](./v0.1.0-alpha-foundation/js/core/i18n.js) — 238 khóa dịch song song 3 ngôn ngữ.
  - [audio.js](./v0.1.0-alpha-foundation/js/core/audio.js) — Âm thanh WebAudio tổng hợp không cần file asset ngoài.
- **Dữ liệu Thế giới & Quân sự**:
  - [nations.js](./v0.1.0-alpha-foundation/js/data/nations.js) — 9 cường quốc (`USA`, `CAN`, `GBR`, `DEU`, `FRA`, `RUS`, `CHN`, `JPN`, `AUS`), 31 nước trung lập và ma trận quan hệ thực tế 9×9.
  - [units.js](./v0.1.0-alpha-foundation/js/data/units.js) — 11 lớp quân sự (gồm Tàu sân bay chở máy bay, Máy bay chở quân thả dù, Tàu ngầm tàng hình, Tên lửa hành trình & Hạt nhân).
  - [buildings.js](./v0.1.0-alpha-foundation/js/data/buildings.js) — 6 công trình (`CITY` mở rộng L1→L5, `BARRACKS`, `HARBOR`, `AIRBASE`, `TECH_CENTER`, `NUCLEAR_SILO`).
  - [techTree.js](./v0.1.0-alpha-foundation/js/data/techTree.js) — 15 công nghệ / 5 nhánh từ 1920 tới Vũ khí Hạt nhân & ICBM.
  - [worldMapData.js](./v0.1.0-alpha-foundation/js/data/worldMapData.js) — Polygon `[lon, lat]` lục địa, đảo quốc và vùng núi/sa mạc toàn cầu.
- **Engine Chiến lược & AI**:
  - [mapGenerator.js](./v0.1.0-alpha-foundation/js/engine/mapGenerator.js) — Rasterize địa lý, đánh dấu bờ biển, gán thủ đô.
  - [diplomacy.js](./v0.1.0-alpha-foundation/js/engine/diplomacy.js) — Quan hệ, liên minh, tuyên chiến, chiếm thủ đô thôn tính 100% lãnh thổ quốc gia.
  - [economy.js](./v0.1.0-alpha-foundation/js/engine/economy.js) — Thuế `$`, bảo trì, nâng cấp đô thị, luật chỉ xây trên lãnh thổ kiểm soát.
  - [combat.js](./v0.1.0-alpha-foundation/js/engine/combat.js) — Dijkstra nối vòng Thái Bình Dương + phạt `+1 MP` đất trung lập, tàng hình tàu ngầm/sonar, boong tàu sân bay, nhảy dù, tên lửa hành trình & nổ hạt nhân bán kính 2 ô.
  - [state.js](./v0.1.0-alpha-foundation/js/engine/state.js) — Khởi tạo ván chơi `JAN 1920`, auto-save `localStorage`, export/import `.json`.
  - [ai.js](./v0.1.0-alpha-foundation/js/engine/ai.js) — Bot AI 5 cấp độ (`Easy` → `Brutal`).
  - [networkStub.js](./v0.1.0-alpha-foundation/js/engine/networkStub.js) — `ActionDispatcher` deterministic & adapter phòng mã `WW-XXXX` cho Cloudflare.
- **Engine Đồ họa 3D ASCII WebGL1 & Điều khiển**:
  - [math3d.js](./v0.1.0-alpha-foundation/js/render/math3d.js), [meshLibrary.js](./v0.1.0-alpha-foundation/js/render/meshLibrary.js), [webglAsciiRenderer.js](./v0.1.0-alpha-foundation/js/render/webglAsciiRenderer.js), [hudCanvasOverlay.js](./v0.1.0-alpha-foundation/js/render/hudCanvasOverlay.js).
  - [inputController.js](./v0.1.0-alpha-foundation/js/ui/inputController.js), [uiController.js](./v0.1.0-alpha-foundation/js/ui/uiController.js), [main.js](./v0.1.0-alpha-foundation/js/main.js).
