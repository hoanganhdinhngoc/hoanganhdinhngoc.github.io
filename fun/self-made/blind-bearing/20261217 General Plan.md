# BLIND BEARING — 20261217 General Plan (Kế hoạch Thiết kế Tổng thể)

> **Thư mục dự án:** `fun/self-made/blind-bearing/`  
> **Thể loại:** Hardcore Turn-Based Naval Tactical Strategy (3D ASCII Web App)  
> **Triết lý cốt lõi:** Tiến hóa chiến thuật & suy luận của Battleship trên đại dương 3D sinh ngẫu nhiên siêu rộng (`160×160`, `80 km × 80 km`). Chiến thắng phụ thuộc hoàn toàn vào logic, kỷ luật phát xạ **EMCON**, căn góc **Radar định hướng / Sonar / Vệ tinh**, quản lý tầm bắn và suy đoán quỹ đạo (**TMA — Target Motion Analysis**), tuyệt đối **không có may rủi mù quáng**.  
> **Nền tảng mục tiêu:** Pure HTML / CSS / Vanilla JavaScript (Zero-Bundler, chạy trực tiếp qua `file://`, GitHub Pages và Cloudflare Pages + Workers / Durable Objects).

---

## Mục lục
1. [Kiến trúc Tổng thể & Tài nguyên Ngoài (`assets/`)](#1-kiến-trúc-tổng-thể--tài-nguyên-ngoài-assets)
2. [Cấu trúc Thư mục & Quy chuẩn Module (`window.BB`)](#2-cấu-trúc-thư-mục--quy-chuẩn-module-windowbb)
3. [Hệ thống Đồ họa 3D ASCII, Vách Đá & Dual-Layer Semantic Zoom](#3-hệ-thống-đồ-họa-3d-ascii-vách-đá--dual-layer-semantic-zoom)
4. [UI Tối giản & Điều khiển An toàn trên Opera / Desktop](#4-ui-tối-giản--điều-khiển-an-toàn-trên-opera--desktop)
5. [Hệ thống Lớp Tàu (Khoang Biến thiên 2–6 Khoang), Vũ khí & Thủy lôi](#5-hệ-thống-lớp-tàu-khoang-biến-thiên-26-khoang-vũ-khí--thủy-lôi)
6. [Sương mù Chiến tranh, Vệ tinh, EMCON & Suy luận Góc Mù](#6-sương-mù-chiến-tranh-vệ-tinh-emcon--suy-luận-góc-mù)
7. [Bot AI 5 Cấp & PvP Cloudflare Durable Objects](#7-bot-ai-5-cấp--pvp-cloudflare-durable-objects)
8. [Lộ trình 4 Milestones & Quản lý Phiên bản (`versions/`)](#8-lộ-trình-4-milestones--quản-lý-phiên-bản-versions)

---

## 1. Kiến trúc Tổng thể & Tài nguyên Ngoài (`assets/`)

- **Tái sử dụng Dual-FBO 3D ASCII từ `world-war` (`v0.3.0`)**: Pipeline `litFBO + normFBO` (`gl.NEAREST`), atlas mipmapped `1024×512` (`ULTRA [4,6]`, `FINE [5,8]`, `STANDARD [6,10]`, `COARSE [8,12]`), cắt rãnh tách lớp tiền/hậu cảnh `uObjectId`, và cạnh Sobel có hướng (`- | / \`).
- **Tái sử dụng kiến trúc Cloudflare PvP từ `chess/worker/`**: Worker + SQLite Durable Object (`BlindBearingRoom`), mã phòng ngắn + invite link `?room=XXXX`, kết hợp **Server-Authoritative Fog of War (`sanitizeStateForSide`)** cho Milestone 4.
- **Thư mục Tài nguyên Ngoài phục vụ nâng cấp về sau (không gây lỗi 404 khi trống):**
  - `assets/audio/bgm/menu/` & `assets/audio/bgm/battle/` — Nhạc nền Menu và Trong trận.
  - `assets/audio/sfx/` — Âm thanh hiệu ứng nổ, pháo, tên lửa, thủy lôi, radar/sonar.
  - `assets/models/ships/`, `aircraft/`, `missiles/`, `props/` — Kho chứa các file `.glb` chi tiết cao người dùng tự thêm vào (`1.000–3.500` tris, không texture nặng, kết xuất qua `BB.GLBLoader` để dựng khung 3D ASCII sắc nét).

---

## 2. Cấu trúc Thư mục & Quy chuẩn Module (`window.BB`)

```text
fun/self-made/blind-bearing/
├── index.html                           # Entry point duy nhất (file:// & GitHub Pages)
├── 20261217 General Plan.md             # Tài liệu kiến trúc tổng thể (file này)
├── assets/
│   ├── audio/                           # bgm/menu/, bgm/battle/, sfx/ + README.md
│   └── models/                          # ships/, aircraft/, missiles/, props/ + README.md
├── css/style.css                        # CIC tối giản, chống Opera swipe back/overscroll, HTML cards
├── js/
│   ├── core/constants.js                # Map 160×160 (80km×80km), ZOOM, ZONES, PRNG Mulberry32
│   ├── core/i18n.js                     # Đa ngôn ngữ EN / VI / 简体中文
│   ├── core/audio.js                    # Loader BGM/SFX từ assetManifest + fallback WebAudio 0-asset
│   ├── data/assetManifest.js            # Khai báo đường dẫn file âm thanh & .glb ngoài
│   ├── data/ships.js                    # 6 lớp tàu (kích thước lớn nhỏ thật + 2..6 khoang) & SEA_MINE
│   ├── engine/mapGenerator.js           # Biển 160×160, bờ 320×320 Chaikin 3 lượt, vách đá, rừng rậm, nhà thưa (0 xe)
│   ├── engine/sensors.js                # Fog of War thật, Radar nón bị đảo che, Sonar, Vệ tinh, ESM & LKP
│   ├── engine/combat.js                 # Tầm bắn chuẩn, nổ lan khoang kề + overkill dứt điểm tàu nhỏ, Aegis, Thủy lôi
│   ├── engine/battleState.js            # Fleet Builder (tối đa 6 tàu), Secret Deployment, Turn Economy & M2 Sparring Bot
│   ├── render/math3d.js, glbLoader.js   # Ma trận 3D & parser glTF 2.0 (.glb)
│   ├── render/meshLibrary.js            # Tàu lớn nhỏ rõ rệt + nhiều khoang + tháp pháo xoay + vách đá/rừng rậm
│   ├── render/webglAsciiRenderer.js     # Tháp pháo xoay chậm đuổi theo con trỏ chuột, LKP Ghost, FX đạn/nổ
│   ├── render/hudOverlay.js             # Thước A..FD & 01..160 luôn thoáng 100% + HTML Nameplates 2..6 vạch khoang
│   ├── ui/inputController.js            # Chuột phải = Hành động, Giữa / Cạnh trái-phải / Q,E = Xoay, Khóa swipe Opera
│   ├── ui/uiController.js               # HUD tối giản + Menu phân nhóm (Graphics / Audio / Controls / Match) + Fleet Builder
│   └── main.js                          # Vòng lặp ứng dụng
├── worker/                              # (M4) Cloudflare Worker + Durable Object
└── versions/                            # Snapshot lưu trữ từng milestone + change-log.md
```

---

## 3. Hệ thống Đồ họa 3D ASCII, Vách Đá & Dual-Layer Semantic Zoom

- **Bản đồ siêu rộng `160×160` (`80 km × 80 km`):** Đường bờ biển lấy mẫu liên tục ở lưới siêu phân giải `320×320` rồi làm mịn 3 lượt **Chaikin** để đạt độ uốn lượn giống địa hình thực.
- **Đảo thực tế, giàu thiên nhiên, tối ưu hiệu năng:**
  - Hình thành **vách đá dựng đứng** tại sườn dốc ven biển (bắt nét cạnh ASCII `| / \`), kết hợp **rừng cây dày đặc** nhiều tầng tán (`Pine`, `Broadleaf`, `Coast Scrub`).
  - Kiến trúc nhà cửa/hải đăng/trạm radar **thưa thớt nhưng chi tiết** trên đảo.
  - **Loại bỏ hoàn toàn xe cộ di chuyển & đường bộ** trên đảo để tiết kiệm tối đa tài nguyên hệ thống.
- **Đa dạng kích thước & khoang tàu thực tế:**
  - Tàu sân bay `CV` dài lớn vượt trội với **6 khoang**, Thiết giáp hạm `BB` **5 khoang**, Tuần dương `CA` **4 khoang**, Khu trục `DD` **3 khoang**, Tàu ngầm `SS` **3 khoang**, Tàu hộ vệ/Frigate `FSG` nhỏ gọn **2 khoang**.
  - **Cơ chế lan truyền sát thương (Splash & Overkill Cascade):** Đạn/tên lửa trúng khoang giữa làm giảm luôn máu các khoang lân cận; tàu nhỏ 2 khoang khi dính 1 quả tên lửa hành trình hoặc loạt pháo hạng nặng sẽ bị xuyên phá chết ngay trong 1 phát!
- **Tháp pháo & vũ khí xoay mượt theo con trỏ chuột:** Khi đang chọn tàu và chọn vũ khí tấn công, di chuột tới đâu trên bản đồ, tháp pháo/bệ phóng trên tàu sẽ quay chậm đúng tốc độ cơ khí (`1.35..3.2 rad/s`) hướng theo vị trí chuột.

---

## 4. UI Tối giản & Điều khiển An toàn trên Opera / Desktop

- **HUD siêu tối giản (Che phủ = 0 lên thước tọa độ):**
  - Thanh đỉnh siêu gọn (`32px`) để **hở hoàn toàn lề trên (cột `A..FD`) và lề trái (hàng `01..160`)** cho Ruler luôn rõ nét 100%.
  - Mọi tùy chỉnh (Ngôn ngữ, Giúp đỡ, Mật độ ASCII, Thời tiết On/Off, Palette Màu/Đen Trắng, Lưới tọa độ, SFX/BGM Volume, Edge Rotation, Tải `.glb`, Tạo map / Quay về Fleet Builder) gom gọn vào nút **`[MENU]`** phân 4 tab rõ ràng (**Graphics**, **Audio**, **Controls & Lang**, **Match & Arch**).
  - Thanh lệnh chiến thuật cực gọn dưới đáy màn hình (`Bottom Dock`).
- **Tương thích trình duyệt Opera & phong cách Total War:**
  - **Chuột phải = CHỈ HÀNH ĐỘNG (Tấn công vũ khí / Soi Vệ tinh / Quét Radar / Di chuyển theo mode)** — xử lý ngay tại `mousedown` và chặn hoàn toàn gesture xoay của trình duyệt; **không bao giờ** kẹt xoay màn hình khi thả chuột phải trên Opera.
  - **Chuột giữa (`Middle Mouse` kéo)** hoặc **đưa chuột sát mép Trái / Phải màn hình (kiểu Total War)** hoặc **`Q` / `E`** để xoay camera 360°.
  - **Khóa vuốt/kéo Back-Forward trên Opera:** Đặt `overscroll-behavior: none; touch-action: none;`, chặn drag mặc định trên `mousedown` chuột trái, chặn cuộn ngang `deltaX` và cài chốt `history.pushState` / `popstate` khi đang trong trận.

---

## 5. Lộ trình 4 Milestones & Trạng thái

1. **`v0.1.0-milestone1-3d-ocean`** *(Đã lưu snapshot)* — Nền tảng 3D ASCII đại dương đầu tiên.
2. **`v0.2.0-milestone2-tactical-combat`** *(Hiện tại — Đã nâng cấp triệt để Milestone 1 + Hoàn thành toàn bộ Milestone 2)*:
   - UI tối giản + Menu phân nhóm + Ruler không bị che khuất + Bộ điều khiển Opera-safe + Thư mục ngoài `assets/audio/` & `assets/models/`.
   - Bản đồ `160×160` bờ `320×320` Chaikin có vách đá, rừng cây dày, nhà chi tiết thưa thớt, bỏ xe di chuyển.
   - Fleet Builder (tối đa 6 tàu từ 12 biến thể), Secret Deployment, Hư hại khoang `2..6` + nổ lan + 1-shot tàu nhỏ, **Thủy lôi tàu ngầm (`SEA_MINE`)**, **Soi Vệ tinh (`SATELLITE`)**, Radar nón bị đảo che, Sonar, Manh mối phương vị ESM/Tên lửa, Bóng ma LKP, Chặn Aegis, Tháp pháo quay đuổi chuột, Chơi với Bot M2 cơ bản hoặc 2 người Pass-and-Play.
3. **`v0.3.0-milestone3-bayesian-ai`** *(Tiếp theo)* — 5 cấp độ Bot AI công bằng (Easy → Elite dùng Bayesian Belief Grid & TMA, không đọc lén map).
4. **`v0.4.0-milestone4-cloudflare-pvp`** — Kết nối PvP thời gian thực qua Cloudflare Worker + Durable Object (`?room=XXXX`).
