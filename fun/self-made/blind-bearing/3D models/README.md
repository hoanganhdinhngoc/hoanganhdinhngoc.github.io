# BLIND BEARING — 3D ASCII Naval Model Studio (`3D models/`)

Công cụ xem trước & kiểm thử trực tiếp các mô hình tàu 3D trong hệ đồ họa **3D ASCII** chuẩn của **BLIND BEARING**, hỗ trợ chạy một chạm trên **Windows 10/11** hoặc mở trực tiếp trên **GitHub Pages**.

---

## 1. Cách mở nhanh trên Windows (Khuyên dùng)

1. Đồng bộ code mới nhất từ GitHub (`git pull`).
2. Mở thư mục `fun\self-made\blind-bearing\3D models\` và **nhấp đúp chuột** vào file:
   **`Launch ASCII Model Viewer.bat`**
3. Trình launcher sẽ tự chọn Python 3 / Node.js hoặc **PowerShell tích hợp sẵn trên Windows** (không cần cài thêm phần mềm) và tự mở giao diện 3D ASCII Studio.
   - Đóng cửa sổ terminal đen khi xem xong để tắt máy chủ nội bộ.

> **Xem trực tuyến qua GitHub Pages (không cần chạy máy chủ):**  
> https://hoanganhdinhngoc.github.io/fun/self-made/blind-bearing/3D%20models/viewer.html

---

## 2. Định dạng 3D được hỗ trợ

- **`.glb`** (glTF 2.0 Binary — toàn bộ các model Tripo hiện có trong thư mục này)
- **`.gltf`** (glTF 2.0 JSON + `.bin` hoặc `data:` URI)
- **`.obj`** (Wavefront OBJ — hỗ trợ tách group `o` / `g` thành từng node riêng)
- **`.stl`** (Binary & ASCII STL)
- **`.ply`** (ASCII & Binary Little-Endian PLY)
- **`.gpb`** (Tự nhận diện header glTF/OBJ/STL/PLY nếu đổi đuôi hoặc cảnh báo định dạng nhị phân riêng; cũng hỗ trợ **kéo thả file/folder bất kỳ** trực tiếp từ Explorer vào màn hình)

---

## 3. Điều khiển Camera & Bộ phận Động

- **Chuột trái + kéo:** Xoay 360° quanh tàu (Orbit)
- **Chuột phải + kéo** (hoặc `Shift` + Chuột trái / Chuột giữa): Di chuyển khung nhìn (Pan)
- **Cuộn chuột:** Zoom cận cảnh / toàn cảnh
- **Cụm nút bên phải:**
  - **Tháp Radar:** Quay tự động (`SPIN`), khóa hướng theo con trỏ chuột (`CURSOR`), bật nón quét radar.
  - **Pháo & Turret:** Quét (`SWEEP`), ngắm theo chuột (`CURSOR`), **`Bắn Loạt Pháo`** (giật nòng + đạn 3D + vệt bắn + bọt nước nổ).
  - **Thủy lôi & Tàu ngầm:** **`Phóng Ngư Lôi`** ngầm dưới mặt nước + chuyển đổi **`Chế độ Lặn (-2.2)`**.
  - **Máy bay Tàu sân bay:** Bật tiêm kích trên boong, **`Cất Cánh`**, **`Hạ Cánh`**, **`Chu Kỳ`**, **`Tạm Dừng`**, thanh tinh chỉnh **`Deck Height Y`** để khớp cao độ boong từng tàu sân bay.

---

## 4. Quy chuẩn Đặt Tên Node khi Rig File `.glb` Chỉnh Sửa

Khi cắt ghép hoặc rig model `.glb` đa thành phần để dùng trong Studio & game:
- Đặt tên node chứa từ khóa tương ứng để bộ giải mã nhận diện khớp xoay tự động:
  - `Radar_*` / `*Mast*` / `*Antenna*` -> Khớp tháp Radar
  - `Turret_*` / `*Cannon*` / `*Gun*` -> Khớp Tháp pháo
  - `Torpedo_*` / `*VLS*` -> Khớp Ống phóng ngư lôi / tên lửa
  - `Aircraft_*` / `*Jet*` / `*Fighter*` -> Khớp Phi cơ trên boong
