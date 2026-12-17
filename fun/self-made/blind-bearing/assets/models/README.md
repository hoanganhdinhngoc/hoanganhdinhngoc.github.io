# External 3D GLB Models (`assets/models/`)

Thư mục bên ngoài để lưu và thay thế các mô hình **glTF 2.0 Binary (`.glb`)** cho tàu chiến, máy bay, tên lửa/thủy lôi và đạo cụ đảo của **BLIND BEARING**.

## Cấu trúc thư mục

- `ships/` — Model tàu chiến thay thế mặc định:
  - `cv.glb` (Tàu sân bay, chiều dài tỷ lệ lớn nhất)
  - `bb.glb` (Thiết giáp hạm)
  - `ca.glb` (Tuần dương hạm)
  - `dd.glb` (Khu trục hạm)
  - `fsg.glb` (Tàu hộ vệ / Frigate)
  - `ss.glb` (Tàu ngầm)
- `aircraft/` — Phi đội tàu sân bay (`carrier_plane.glb`)
- `missiles/` — Tên lửa hành trình & thủy lôi (`cruise_missile.glb`, `sea_mine.glb`)
- `props/` — Vật thể đảo tùy biến (nhà, hải đăng, vách đá, trạm radar)

## Quy chuẩn kỹ thuật `.glb` để lên khối ASCII đẹp & nhẹ
1. **Định dạng:** Binary glTF 2.0 (`.glb`), **không nén Draco/meshopt** để [`BB.GLBLoader`](../../js/render/glbLoader.js) đọc thẳng trên cả `file://` lẫn GitHub Pages.
2. **Hướng trục:** Chuẩn **Y-Up**, mũi tàu hướng về trục **`+X`**, đáy nằm sát `y = 0`.
3. **Số lượng Polygon tối ưu:** Nên nằm trong khoảng **`1.000 – 3.500` tam giác** (tối đa `~5.000` cho Tàu sân bay/Thiết giáp hạm). Không cần texture nặng vì engine chỉ dùng hình học làm khung và phủ pattern ký tự 3D ASCII.
4. Có thể nạp trực tiếp bất kỳ file `.glb` nào ngay trong game tại **`MENU -> GRAPHICS -> LOAD .GLB`**, hoặc cấu hình đường dẫn mặc định trong [`js/data/assetManifest.js`](../../js/data/assetManifest.js).
