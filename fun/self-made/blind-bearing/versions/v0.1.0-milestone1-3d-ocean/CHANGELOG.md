# Release v0.1.0-milestone1-3d-ocean (2026-12-17)

Bản phát hành **Milestone 1** cho **BLIND BEARING** — Xác nhận thiết kế kiến trúc tổng thể ([20261217 General Plan.md](../../20261217%20General%20Plan.md)) và dựng hoàn chỉnh nền tảng **Đại dương 3D ASCII Thủ tục**, **Quần đảo Chi tiết (Nhà/Hải đăng/Cây/Đường/Xe)**, **Thời tiết Vùng**, **Dual-Layer Semantic Zoom**, cùng 6 chiến hạm 3D khớp rời.

> Mở chạy trực tiếp bản chụp tại [index.html](./index.html) hoặc qua thư mục gốc [../../index.html](../../index.html).

---

## Tính năng & Thành phần đã hoàn thiện

1. **Bản đồ Đại dương Thủ tục `100×100`, Quần đảo Chi tiết & Thời tiết Vùng (`js/engine/mapGenerator.js`)**:
   - Sinh tất định theo `mapSeed` (PRNG Mulberry32) giữ thông thoáng vùng triển khai Nam/Bắc và ít nhất 3 hành lang hải lưu xuyên quần đảo.
   - `10–15` quần đảo mỗi bản đồ với đường bờ biển làm mượt **Chaikin**, cao độ `0.08..1.0` (đỉnh `>= 0.40` chặn trực xạ & radar), **nhà ven biển / hải đăng / trạm radar / bến cảng**, **rừng cây thông 3D**, **đường nối trên đảo**, và **xe tuần tra chạy dọc đường bộ**.
   - Thời tiết vùng gồm **`FOG`** (dải sương mù mây thấp) và **`STORM`** (cụm bão tố + vệt mưa chéo) cùng raycaster `checkLoS`, `computeOccludedRadarCone` (hiển thị **bóng khuất đảo** theo thời gian thực) và tìm đường `findWaterPath` (A* + string-pulling né đảo).

2. **Engine 3D ASCII Dual-FBO & Dual-Layer Semantic Zoom (`js/render/webglAsciiRenderer.js`, `js/render/meshLibrary.js`, `js/render/hudOverlay.js`)**:
   - Tái sử dụng pipeline WebGL1 Dual-FBO (`litFBO` + `normFBO`, `gl.NEAREST`), Atlas `1024×512` (`ULTRA [4,6]`, `FINE [5,8]`, `STANDARD [6,10]`, `COARSE [8,12]`), cắt rãnh tách lớp tiền/hậu cảnh `uObjectId`, và nét cạnh có hướng Sobel (`- | / \`). Tối ưu cache uniform locations và distance/prop culling (`PROP_CULL = 46`).
   - **6 Lớp Tàu 3D Khớp Rời (`CV, DD, CA, BB, FSG, SS` — `12` biến thể trong `js/data/ships.js`)**: Chia riêng `BOW`, `MIDSHIP`, `STERN` (bốc cháy màu cam san hô từng khoang khi hư/cháy), tháp pháo 1/2/3 nòng xoay theo mục tiêu, và anten radar tự quay.
   - **Dual-Layer Semantic Zoom (Không làm vỡ chữ HUD)**:
     - **Close-Up (`<= 14`, `[Z]`)**: Góc 3/4 cận cảnh đưa 1 chiến hạm lớn chiếm **~1/3 bề ngang màn hình**.
     - **Tactical Mid (`14..42`)**: Hiển thị tàu 3D, nón radar bị đảo che bóng và vòng tầm bắn vũ khí thực (`MAP-WIDE`, `LONG AIR`, `DIRECT/LOS`, `SILENT`).
     - **Strategic Out (`> 42`, `[X]`)**: Biến đổi sang **HTML/CSS Tactical Nameplate Cards** ngoài ASCII shader (Tên/Lớp tàu, thanh giáp 3 khoang, các badge `WPN RDY`, `RDR ON`, `EMCON`, `AEGIS AA`, `SUBMERGED`, `ENG/RDR/WPN DMG`).

3. **Điều khiển Chiến thuật & Đa ngôn ngữ (`js/ui/inputController.js`, `js/ui/uiController.js`, `js/core/i18n.js`)**:
   - Giữ nguyên bộ điều khiển chuẩn: `WASD` / phím mũi tên, Scroll Wheel zoom, Kéo chuột trái pan, Kéo chuột phải / `Q,E` xoay 360°, **Chuột trái = Chỉ Select**, **Chuột phải = Di chuyển A* trên biển / Quay tháp pháo & radar ngắm hướng**, phím nhanh `[Z] [X] [V] [G] [R] [N] [1..6]`.
   - Hỗ trợ 3 ngôn ngữ (`124` khóa đồng bộ): English, Tiếng Việt, 简体中文.

---

## Danh sách File Snapshot v0.1.0-milestone1-3d-ocean

- [index.html](./index.html)
- [css/style.css](./css/style.css)
- [js/main.js](./js/main.js)
- Core: [constants.js](./js/core/constants.js), [i18n.js](./js/core/i18n.js), [audio.js](./js/core/audio.js)
- Data: [ships.js](./js/data/ships.js)
- Engine: [mapGenerator.js](./js/engine/mapGenerator.js), [sandboxState.js](./js/engine/sandboxState.js)
- Render: [math3d.js](./js/render/math3d.js), [glbLoader.js](./js/render/glbLoader.js), [meshLibrary.js](./js/render/meshLibrary.js), [webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js), [hudOverlay.js](./js/render/hudOverlay.js)
- UI: [inputController.js](./js/ui/inputController.js), [uiController.js](./js/ui/uiController.js)
