# WORLD WAR — Master Change Log (`versions/change-log.md`)

> Tài liệu tổng hợp toàn bộ lịch sử phiên bản của game **WORLD WAR**.  
> Thư mục gốc `fun/self-made/world-war/` luôn chạy phiên bản mới nhất qua [../index.html](../index.html).  
> Tài liệu thiết kế tổng thể: [../20261208 General Plan.md](../20261208%20General%20Plan.md).

---

## [v0.3.0-hi-res-tactical-world] — 2026-12-08

- **Folder lưu trữ phiên bản:** [`v0.3.0-hi-res-tactical-world/`](./v0.3.0-hi-res-tactical-world/CHANGELOG.md)
- **Mở chạy bản snapshot:** [v0.3.0-hi-res-tactical-world/index.html](./v0.3.0-hi-res-tactical-world/index.html)
- **Ghi chú phát hành chi tiết:** [v0.3.0-hi-res-tactical-world/CHANGELOG.md](./v0.3.0-hi-res-tactical-world/CHANGELOG.md)

### Tóm tắt Thay đổi & File Mới
- **Đồ họa 3D ASCII Khít nét, Tách lớp Tiền/Hậu cảnh (`uObjectId`) & Màu chiến thuật nhẹ**:
  - [webglAsciiRenderer.js](./v0.3.0-hi-res-tactical-world/js/render/webglAsciiRenderer.js) — Nâng atlas ký tự mipmap `1024×512`, thêm mức mật độ `ULTRA [4,6]` / `FINE [5,8]` / `STANDARD [6,10]` / `COARSE [8,12]` + scale HiDPI; cài đặt Dual-FBO lấy mẫu `gl.NEAREST` theo từng `uObjectId` tạo rãnh `#000000` tách biệt dứt khoát vật thể trước/sau và bổ sung bảng màu chiến thuật dịu (`accentMode`).
  - [meshLibrary.js](./v0.3.0-hi-res-tactical-world/js/render/meshLibrary.js) — Tinh chỉnh 12 mô hình đơn vị & 6 công trình chi tiết cao (gồm `MOBILE_MISSILE` `TEL` `552 tris`, `TANK` `568 tris`, `BATTLESHIP` `412 tris`, v.v.), khung/vòng highlight cyan khi chọn và vòng tầm bắn tròn mượt.
- **Bản đồ `224×112` & Biên giới Đường cong Chaikin Siêu mịn**:
  - [constants.js](./v0.3.0-hi-res-tactical-world/js/core/constants.js), [worldMapData.js](./v0.3.0-hi-res-tactical-world/js/data/worldMapData.js), [mapGenerator.js](./v0.3.0-hi-res-tactical-world/js/engine/mapGenerator.js) — Nhân đôi thế giới lên `224×112` (`25,088` ô, `180 km/ô`), tăng chi tiết bờ biển, mở rộng các region quốc gia (`USA: 10`, `RUS: 9`, `CHN: 8`, v.v.) và sinh trường sở hữu `448×224` làm mượt biên giới quốc gia/vùng qua 3 lượt **Chaikin** neo tại các điểm ngã ba.
- **Chuột Trái = Select ONLY / Chuột Phải = Move/Attack, Đơn vị `MOBILE_MISSILE` & Vòng tầm bắn KM**:
  - [inputController.js](./v0.3.0-hi-res-tactical-world/js/ui/inputController.js), [uiController.js](./v0.3.0-hi-res-tactical-world/js/ui/uiController.js), [hudCanvasOverlay.js](./v0.3.0-hi-res-tactical-world/js/render/hudCanvasOverlay.js) — Chuột trái chỉ chọn đối tượng; chuột phải thực thi di chuyển/tấn công/phóng tên lửa kèm mũi tên đường đi và nhãn KM trên vòng tầm bắn (`ATTACK`, `CRUISE`, `NUKE`).
  - [units.js](./v0.3.0-hi-res-tactical-world/js/data/units.js), [buildings.js](./v0.3.0-hi-res-tactical-world/js/data/buildings.js), [audio.js](./v0.3.0-hi-res-tactical-world/js/core/audio.js), [combat.js](./v0.3.0-hi-res-tactical-world/js/engine/combat.js), [state.js](./v0.3.0-hi-res-tactical-world/js/engine/state.js), [ai.js](./v0.3.0-hi-res-tactical-world/js/engine/ai.js), [economy.js](./v0.3.0-hi-res-tactical-world/js/engine/economy.js), [i18n.js](./v0.3.0-hi-res-tactical-world/js/core/i18n.js), [index.html](./v0.3.0-hi-res-tactical-world/index.html) — Bổ sung `MOBILE_MISSILE` (`TEL`), tầm bắn tròn Euclid, lưu nén `ww_autosave_v3` và đồng bộ `260` khóa i18n (`EN / 简体中文 / VI`), cập nhật [20261208 General Plan.md](../20261208%20General%20Plan.md).

---

## [v0.2.0-tactical-3d-ascii] — 2026-12-08

- **Folder lưu trữ phiên bản:** [`v0.2.0-tactical-3d-ascii/`](./v0.2.0-tactical-3d-ascii/CHANGELOG.md)
- **Mở chạy bản snapshot:** [v0.2.0-tactical-3d-ascii/index.html](./v0.2.0-tactical-3d-ascii/index.html)
- **Ghi chú phát hành chi tiết:** [v0.2.0-tactical-3d-ascii/CHANGELOG.md](./v0.2.0-tactical-3d-ascii/CHANGELOG.md)

### Tóm tắt Thay đổi & File Mới
- **Bản đồ Nền đen Sạch, Phân vùng (Regions) & Biên giới 2 Cấp**:
  - [worldMapData.js](./v0.2.0-tactical-3d-ascii/js/data/worldMapData.js) & [mapGenerator.js](./v0.2.0-tactical-3d-ascii/js/engine/mapGenerator.js) — Bỏ địa hình gồ ghề (`elevation = 0.0`) để nền map `#000000` sạch hoàn toàn; chia các quốc gia thành các **regions** bằng thuật toán Voronoi (`WW.COUNTRY_REGIONS`, `assignRegions`, `computeRegionCenters`).
  - [hudCanvasOverlay.js](./v0.2.0-tactical-3d-ascii/js/render/hudCanvasOverlay.js) — Hiển thị tên **Region** tự động trong dải zoom `4.5 .. 34`, tinh chỉnh nhãn đơn vị theo mức zoom và huy hiệu `MP cost/max` tại đầu mũi tên di chuyển.
- **Pipeline 3D ASCII Dual-FBO (Sobel Cạnh Có hướng), Quay 360° & Nạp `.glb`**:
  - [glbLoader.js](./v0.2.0-tactical-3d-ascii/js/render/glbLoader.js) *(Mới)* — Parser glTF 2.0 binary `.glb` 0-dependency (`parseGLB`, `loadFromFile`, `resetModel`), tương thích file xuất ra từ `ztryfu/mytripo_public` và `microsoft/TRELLIS.2`.
  - [math3d.js](./v0.2.0-tactical-3d-ascii/js/render/math3d.js) — Bổ sung `mat4FromTransform(...)` phục vụ xoay 360° & nghiêng mượt.
  - [meshLibrary.js](./v0.2.0-tactical-3d-ascii/js/render/meshLibrary.js) — Viết lại 11 đơn vị quân & 6 công trình theo cấu trúc lofted đa bộ phận (`INFANTRY: 600 tris`, `TANK: 544 tris`, `BATTLESHIP: 412 tris`, `SUBMARINE: 232 tris` dưới biển, v.v.); thêm `buildNationalBorderLines` (nét liền trắng), `buildRegionBorderLines` (nét đứt xám), `buildMountainChevrons` (`^`), `buildGroundMotionLines` (vùng bao + mũi tên `>>>` + vòng `360°`).
  - [webglAsciiRenderer.js](./v0.2.0-tactical-3d-ascii/js/render/webglAsciiRenderer.js) — Nâng cấp **Dual-FBO (`litFBO` + `normFBO`)** với **Sobel ViewNormal+Depth Directional Edge (`- | / \`)**, 5-tap sub-cell coverage, atlas `1024×256` (16 mức sáng), `showGrid = false` mặc định, animation di chuyển/xoay 360° (`startMoveAnimation`, `toggleSpin360`, `setUnitAngleDeg`) và `WW.HangarPreviewRenderer`.
- **Mũi tên Hành quân Thực tế & Âm thanh Từng Loại Đơn vị**:
  - [combat.js](./v0.2.0-tactical-3d-ascii/js/engine/combat.js) & [state.js](./v0.2.0-tactical-3d-ascii/js/engine/state.js) — Trích xuất đường đi Dijkstra (`getPathTo`), xoay `heading` đơn vị, bố trí quân phân tán (`preferSpaced`) & nâng cấp `hydrate`.
  - [audio.js](./v0.2.0-tactical-3d-ascii/js/core/audio.js) — Viết lại với nút tắt/bật âm thanh lưu trạng thái và SFX riêng cho từng đơn vị: `playUnitMove`, `playUnitFire`, `playUnitKill`, `playUnitLost`.
- **Giao diện, Deep Zoom & Cập nhật Tài liệu**:
  - [index.html](./v0.2.0-tactical-3d-ascii/index.html), [css/style.css](./v0.2.0-tactical-3d-ascii/css/style.css), [inputController.js](./v0.2.0-tactical-3d-ascii/js/ui/inputController.js), [uiController.js](./v0.2.0-tactical-3d-ascii/js/ui/uiController.js), [main.js](./v0.2.0-tactical-3d-ascii/js/main.js), [constants.js](./v0.2.0-tactical-3d-ascii/js/core/constants.js), [i18n.js](./v0.2.0-tactical-3d-ascii/js/core/i18n.js) (`249` khóa dịch `EN / 简体中文 / VI`), bổ sung Deep Zoom (`2.6 .. 96.0`), phím `[Z]`, `[V]`, `[H] 3D HANGAR`, hover arrow + click di chuyển và cập nhật [20261208 General Plan.md](../20261208%20General%20Plan.md).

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
