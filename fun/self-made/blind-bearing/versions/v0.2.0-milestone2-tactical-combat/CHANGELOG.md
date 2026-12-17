# Release v0.2.0-milestone2-tactical-combat (2026-12-17)

Bản phát hành **Milestone 2** kèm **Cải tổ toàn diện UX/Đồ họa từ phản hồi Milestone 1** cho **BLIND BEARING** — Chuyển từ Sandbox sang đầy đủ vòng lặp **Chiến đấu Hải chiến Chiến thuật Theo lượt**, **Sương mù Chiến tranh thật**, **Hư hại Đa khoang (`2–6` khoang) + Phóng thủy lôi/Thả ngư lôi ngầm**, **Quét Vệ tinh Chuột phải**, **Tháp pháo Xoay theo Con trỏ**, và **Điều khiển An toàn cho Opera**.

> Mở chạy trực tiếp bản chụp tại [index.html](./index.html) hoặc bản chính tại [../../index.html](../../index.html).  
> Tài liệu thiết kế kiến trúc: [20261217 General Plan.md](../../20261217%20General%20Plan.md)

---

## 1. Cải tiến & Sửa lỗi từ Phản hồi Milestone 1

1. **UI Tối giản Tuyệt đối & Giải phóng Hoàn toàn Thước Tọa độ (`css/style.css`, `index.html`, `js/render/hudOverlay.js`, `js/ui/uiController.js`)**:
   - Rút gọn thanh trên cùng `#top-bar` xuống `34px`, thu gọn khay lệnh xuống `#bottom-dock` ở mép dưới giữa màn hình (`bottom: 8px`).
   - Dải thước tọa độ trục trên (`A..FD`, `y=36..50px`) và trục trái (`01..160`, `x=4..30px`) hoàn toàn thông thoáng, có bộ chống chồng chữ theo phối cảnh 3D ở góc nhìn cận cảnh `[Z]`.
   - Gom toàn bộ thiết lập Ngôn ngữ (`EN / VI / 简体中文`), Mật độ ASCII, Palette, Thời tiết, Lưới, Âm thanh (`SFX/BGM + Volume`), Xoay mép màn hình, Nạp `.glb` ngoài, và Trợ giúp vào modal **`CIC COMMAND MENU`** 4 tab (`GRAPHICS`, `AUDIO`, `CONTROLS & LANG`, `MATCH & ASSETS`).

2. **Đại dương Rộng `160×160` & Quần đảo Thực tế Cao hơn (`js/engine/mapGenerator.js`, `js/render/meshLibrary.js`)**:
   - Mở rộng chiến trường lên **`160×160` ô (`80×80 KM`)**; đường bờ biển siêu mịn (`320×320 coastField` kết hợp làm mượt **Chaikin 3 pass** tạo `>40.000` đoạn lưới bờ).
   - Bổ sung **vách đá ven biển & vách núi dốc (`cliffMask`)**, **rừng cây dày đặc đa tầng** (`PINE`, `BROADLEAF`, `COAST_SCRUB` — ~1.900+ cây mỗi bản đồ), cùng **công trình thưa thớt chi tiết cao** (`LIGHTHOUSE_COMPLEX`, `RADAR_BUNKER`, `COASTAL_VILLA`). **Loại bỏ hoàn toàn đường bộ & xe chạy tốn tài nguyên.**
   - Tăng kích thước chiến hạm rõ nét hơn (`CV: 5.4`, `BB: 4.9`, `CA: 3.9`, `DD: 3.2`, `SS: 2.9`, `FSG: 2.2`).

3. **Khoang Tàu Đa dạng (`2–6` Khoang), Sát thương Lan & Sát thương Dư (`js/data/ships.js`, `js/engine/combat.js`)**:
   - Số khoang theo đúng kích thước lớp tàu: **CV `6` khoang**, **BB `5` khoang**, **CA `4` khoang**, **DD `3` khoang**, **SS `3` khoang**, **FSG Corvette `2` khoang**.
   - Đánh trúng khoang giữa tạo hiệu ứng **sát thương lan (`splashFactor`)** sang khoang kế cận và **tràn sát thương dư (`overkill cascade`)** cho phép vũ khí hạng nặng (như Tên lửa Hành trình) tiêu diệt gọn tàu nhỏ `2` khoang chỉ sau 1 phát trúng chuẩn xác.

4. **Tháp pháo Xoay Chậm Theo Con trỏ Chuột (`js/ui/uiController.js`, `js/render/webglAsciiRenderer.js`)**:
   - Khi đang chọn tàu và vũ khí/radar (`ATTACK` / `RADAR`), tháp pháo và bệ phóng xoay mượt theo góc con trỏ trên mặt biển với tốc độ vật lý riêng từng lớp tàu (`turretSlewRad: 1.35..3.25 rad/s`).

5. **Điều khiển Chuẩn Chiến thuật + Khóa Cử chỉ Trình duyệt Opera (`js/ui/inputController.js`, `css/style.css`)**:
   - **Bỏ hoàn toàn xoay camera bằng Chuột phải**: Chuột phải (`button === 2`) kích hoạt **Hành động Chiến thuật ngay lập tức** (Bắn / Soi Vệ tinh / Quét Radar / Di chuyển / Đặt tàu) — loại bỏ triệt để lỗi dính xoay camera trên Opera.
   - **Xoay bản đồ bằng Giữa chuột kéo (`button === 1`), `Q`/`E`, hoặc Rê chuột sát mép Trái/Phải màn hình (`<=16px`, phong cách Total War)** kèm viền sáng phản hồi `#edge-glow-left` / `#edge-glow-right`.
   - Khóa thao tác vuốt/kéo chuột trái Back/Forward trên Opera bằng `overscroll-behavior: none; touch-action: none;`, chặn sự kiện ngang & bảo vệ `history.pushState` / `popstate`.

6. **Thư mục Âm thanh & Model 3D Rời (`assets/audio/`, `assets/models/`, `js/data/assetManifest.js`, `js/core/audio.js`)**:
   - Dựng sẵn cấu trúc thư mục `assets/audio/{bgm/menu,bgm/battle,sfx}/` và `assets/models/{ships,aircraft,missiles,props}/` kèm `assetManifest.js` (mặc định `null` dùng âm thanh/mesh tổng hợp không gây lỗi 404).

---

## 2. Tính năng Cốt lõi Milestone 2 (`js/engine/*.js`)

- **Fleet Builder & Triển khai Bí mật (`FLEET_BUILDER` -> `DEPLOY` -> `BATTLE` -> `GAME_OVER`)**: Chọn tối đa `6` tàu từ `12` biến thể; chế độ `VS M2 TACTICAL BOT` (`SKIRMISH`) hoặc `2P PASS & PLAY` (`HOTSEAT` có màn che Privacy Handoff).
- **Sương mù Chiến tranh Thật (`js/engine/sensors.js`)**: Hàm `sanitizeStateForSide` lọc sạch toàn bộ tọa độ tàu & thủy lôi địch ẩn; hỗ trợ **Vệ tinh Do thám (`SAT (3)`)**, **Không quân Trinh sát Tàu sân bay**, **Radar định hướng bị đảo che bóng**, **Sonar chủ động phát hiện Tàu ngầm & Thủy lôi**, **Dấu vết LKP Ghost**, và **Tín hiệu Phương vị ESM / Tên lửa bay tới** (`bearingClues`).
- **Tàu ngầm Rải Thủy lôi Ngầm (`SEA_MINE`) + Phòng không Aegis (`js/engine/combat.js`)**: Tàu ngầm có cả ngư lôi im lặng, tên lửa hành trình lẫn thủy lôi ẩn tự phát nổ khi tàu địch chạy ngang qua; Tuần dương hạm `AEGIS_CA` đánh chặn tên lửa hành trình & không kích bay qua vùng bảo vệ.

---

## 3. Danh sách File Snapshot v0.2.0-milestone2-tactical-combat

- [index.html](./index.html), [css/style.css](./css/style.css), [js/main.js](./js/main.js)
- Core & Data: [constants.js](./js/core/constants.js), [i18n.js](./js/core/i18n.js), [audio.js](./js/core/audio.js), [assetManifest.js](./js/data/assetManifest.js), [ships.js](./js/data/ships.js)
- Engine: [mapGenerator.js](./js/engine/mapGenerator.js), [sensors.js](./js/engine/sensors.js), [combat.js](./js/engine/combat.js), [battleState.js](./js/engine/battleState.js)
- Render & UI: [math3d.js](./js/render/math3d.js), [glbLoader.js](./js/render/glbLoader.js), [meshLibrary.js](./js/render/meshLibrary.js), [webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js), [hudOverlay.js](./js/render/hudOverlay.js), [inputController.js](./js/ui/inputController.js), [uiController.js](./js/ui/uiController.js)
- External Asset Slots: [assets/audio/README.md](./assets/audio/README.md), [assets/models/README.md](./assets/models/README.md)
