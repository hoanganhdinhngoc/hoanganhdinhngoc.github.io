# Release v0.3.0-hi-res-tactical-world (2026-12-08)

Bản nâng cấp lớn giải quyết triệt để độ phân giải mô hình 3D ASCII, tách lớp tiền/hậu cảnh bằng GPU Object-ID, nâng cấp bản đồ thế giới lên `224×112` với biên giới đường cong **Chaikin** mịn màng, bổ sung đơn vị **`MOBILE_MISSILE` (`TEL`)**, chuẩn hóa **Chuột trái = Chỉ Select / Chuột phải = Ra lệnh** và hiển thị vòng tầm bắn **KM** trực quan.

> Bản chụp đầy đủ có thể mở trực tiếp tại [index.html](./index.html) hoặc qua thư mục gốc [../../index.html](../../index.html).  
> Kế hoạch thiết kế tổng thể: [../../20261208 General Plan.md](../../20261208%20General%20Plan.md).

---

## 1. Hệ thống Đồ họa 3D ASCII Độ phân giải cao & Tách lớp Tiền/Hậu cảnh

- **[js/render/webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js)**:
  - **Ký tự xếp khít (Tight Cell Packing) + Mipmapped Atlas**: Nâng atlas ký tự lên `1024×512` dùng `LINEAR_MIPMAP_LINEAR` để ký tự sắc nét không vỡ hình khi thu phóng; mở rộng các mức mật độ `ULTRA [4,6]`, `FINE [5,8]` (mặc định), `STANDARD [6,10]`, `COARSE [8,12]` kèm scale HiDPI (`dpr`).
  - **Tách lớp Tiền/Hậu cảnh tuyệt đối (`uObjectId` Separation Cut)**: Dual-FBO (`litFBO` + `normFBO`) lấy mẫu `gl.NEAREST`, gán mã định danh `uObjectId` riêng cho từng đơn vị/công trình kết hợp dải depth sát camera (`uDepthNear` / `uDepthSpan`). Tại biên giao cắt nơi vật thể gần che khuất vật thể sau, shader tự động cắt rãnh `#000000` rộng 1 cell lên vật thể phía sau và nhấn cạnh ngoài `- | / \`, loại bỏ hoàn toàn hiện tượng dính bệt thành một khối.
  - **Màu sắc Chiến thuật Nhẹ (Muted Tactical Color Palette)**: Bật chế độ màu chiến thuật dịu nhẹ (`accentMode = true` mặc định, có nút chuyển B&W) phân biệt phe phái, đơn vị đang chọn, và loại hình lực lượng mà vẫn giữ nguyên phong cách màn hình đen kỹ thuật.
- **[js/render/meshLibrary.js](./js/render/meshLibrary.js)**:
  - Tinh chỉnh toàn bộ 12 mô hình đơn vị và 6 mô hình công trình với chi tiết cao và đường nét tách bạch (`INFANTRY: 600 tris`, `TANK: 568 tris`, `MOBILE_MISSILE: 552 tris`, `BATTLESHIP: 412 tris`, `BOMBER: 252 tris`, `SUBMARINE: 244 tris`, `TRANSPORT_PLANE: 240 tris`, `CRUISER: 224 tris`, `ARTILLERY: 216 tris`, `FIGHTER: 204 tris`, `DESTROYER: 156 tris`, `CARRIER: 152 tris`).

## 2. Bản đồ Thế giới `224×112` & Biên giới Đường cong Mịn (Chaikin Smoothing)

- **[js/core/constants.js](./js/core/constants.js)**:
  - Nhân đôi lưới tọa độ bản đồ lên **`224×112`** (`25,088` ô, tỷ lệ `180 km/ô`), bổ sung `WW.euclidDist(x1, y1, x2, y2)` và cập nhật `WW.VERSION = '0.3.0-hi-res-tactical-world'`.
- **[js/data/worldMapData.js](./js/data/worldMapData.js)** & **[js/engine/mapGenerator.js](./js/engine/mapGenerator.js)**:
  - Nâng độ chi tiết đường bờ biển và đa giác lãnh thổ của tất cả các quốc gia; mở rộng phân vùng **`WW.COUNTRY_REGIONS`** (`USA: 10`, `CAN: 6`, `GBR: 4`, `DEU: 4`, `FRA: 4`, `RUS: 9`, `CHN: 8`, `JPN: 4`, `AUS: 5`, cùng các quốc gia trung lập).
  - Thêm `buildBorderField(state)` xây dựng trường sở hữu siêu phân giải `448×224` (2×) đồng bộ theo thời gian thực mỗi khi chiếm đóng vùng/thủ đô; tối ưu AABB polygon pruning và `organicRegionPick`.
- **[js/render/meshLibrary.js](./js/render/meshLibrary.js)**:
  - Cài đặt `buildSmoothBorderBuffers(state)`: trích xuất đồ thị biên giới từ trường `448×224`, neo cố định tại các ngã ba (tri-points) và mép bản đồ, làm mượt qua 3 lượt **Chaikin**, rút gọn đoạn thẳng đồng tuyến và chia nét đứt theo độ dài cung cho ranh giới vùng nội bộ (`17,390` đỉnh biên giới quốc gia & `4,822` đỉnh biên giới vùng).

## 3. Điều khiển Chuột Trái / Phải Chuẩn Chiến thuật & Hiển thị Tầm bắn KM

- **[js/ui/inputController.js](./js/ui/inputController.js)** & **[js/ui/uiController.js](./js/ui/uiController.js)**:
  - **Chuột trái = Chỉ chọn (Select ONLY)**: Click chuột trái vào ô, công trình hoặc đơn vị để xem thông tin / highlight rõ bằng khung ngoặc và vòng cyan sáng; **không bao giờ** vô tình ra lệnh di chuyển hay bắn.
  - **Chuột phải = Ra lệnh (Order Move / Attack / Strike)**: Rê chuột xem mũi tên hành quân, huy hiệu `RMB · MP`, `RMB · ATTACK / CRUISE / NUKE` và click chuột phải để thực thi.
  - Mở rộng phạm vi zoom mượt (`2.4 .. 175.0`), nút chuyển nhanh mật độ ký tự `ULTRA / FINE / STANDARD / COARSE` ngay trên HUD, phím tắt xoay `360°`, `[Z]` cận cảnh 3D và `[H]` Hangar 3D.
- **[js/data/units.js](./js/data/units.js)**, **[js/data/buildings.js](./js/data/buildings.js)**, **[js/core/audio.js](./js/core/audio.js)**, **[js/engine/combat.js](./js/engine/combat.js)**, **[js/engine/state.js](./js/engine/state.js)**, **[js/engine/ai.js](./js/engine/ai.js)**, **[js/engine/economy.js](./js/engine/economy.js)**:
  - Bổ sung đơn vị **`MOBILE_MISSILE` (`TEL`)** có tên lửa đạn đạo chiến thuật, nâng cấp tầm tên lửa hành trình và đầu đạn hạt nhân; mở rộng tầm ICBM/Silo (`NUCLEAR_SILO.nukeRange = 48`), kiểm tra tầm bắn tròn Euclid, `WW.Combat.getRangeProfiles`, và lưu trữ nén `ww_autosave_v3` bằng `ownerOverrides`.
  - Bổ sung âm thanh động cơ xe phóng TEL và âm thanh phóng/nổ tên lửa đạn đạo trong [js/core/audio.js](./js/core/audio.js).
- **[js/render/hudCanvasOverlay.js](./js/render/hudCanvasOverlay.js)**, **[js/core/i18n.js](./js/core/i18n.js)**, **[index.html](./index.html)**, **[css/style.css](./css/style.css)**:
  - Overlay HiDPI vẽ thước tọa độ `A01..HP112`, nhãn tầm bắn **KM** cho vòng `ATTACK`, `CRUISE`, `NUKE`, vòng mục tiêu tự động trên kẻ địch và đồng bộ đủ **`260` khóa dịch** cho 3 ngôn ngữ (`EN / 简体中文 / VI`).

---

## Danh sách File Snapshot v0.3.0

- [index.html](./index.html)
- [css/style.css](./css/style.css)
- [js/main.js](./js/main.js)
- Core: [constants.js](./js/core/constants.js), [i18n.js](./js/core/i18n.js), [audio.js](./js/core/audio.js)
- Data: [units.js](./js/data/units.js), [buildings.js](./js/data/buildings.js), [nations.js](./js/data/nations.js), [techTree.js](./js/data/techTree.js), [worldMapData.js](./js/data/worldMapData.js)
- Engine: [mapGenerator.js](./js/engine/mapGenerator.js), [state.js](./js/engine/state.js), [combat.js](./js/engine/combat.js), [diplomacy.js](./js/engine/diplomacy.js), [economy.js](./js/engine/economy.js), [ai.js](./js/engine/ai.js), [networkStub.js](./js/engine/networkStub.js)
- Render: [math3d.js](./js/render/math3d.js), [glbLoader.js](./js/render/glbLoader.js), [meshLibrary.js](./js/render/meshLibrary.js), [webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js), [hudCanvasOverlay.js](./js/render/hudCanvasOverlay.js)
- UI: [inputController.js](./js/ui/inputController.js), [uiController.js](./js/ui/uiController.js)
