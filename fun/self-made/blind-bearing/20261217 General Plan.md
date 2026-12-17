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
│   ├── images/ships/                    # Ảnh tàu .jpg/.jpeg độ phân giải cao gắn vào HTML Cards
│   └── models/                          # ships/, aircraft/, missiles/, props/ + README.md
├── css/style.css                        # CIC tối giản, chống Opera swipe back/overscroll, HTML cards & Panel hạm đội
├── js/
│   ├── core/constants.js                # Map 160×160 (80km×80km), SUBSURFACE_Y (-2.2), ZOOM, ZONES, PRNG Mulberry32
│   ├── core/i18n.js                     # Đa ngôn ngữ EN / VI / 简体中文 (tên tàu & vũ khí đầy đủ, không viết tắt)
│   ├── core/audio.js                    # Loader BGM/SFX từ assetManifest + fallback WebAudio 0-asset
│   ├── data/assetManifest.js            # Khai báo đường dẫn âm thanh, ảnh tàu & .glb ngoài
│   ├── data/mapPresets.js               # 16 kịch bản bản đồ thủ tục (Open Ocean, Twin Corners, Volcano, v.v.)
│   ├── data/ships.js                    # 6 lớp tàu (2..6 khoang), CARRIER_CAP, SEA_MINE & kho tên chiến hạm đầy đủ
│   ├── engine/mapGenerator.js           # Biển 160×160, bờ 320×320 Marching-Squares mượt, mây ellipsoid, vách đá, núi & rừng dày
│   ├── engine/sensors.js                # Fog of War thật, Radar nón bị đảo che, Sonar, Vệ tinh, CAP & observedTrajectories
│   ├── engine/combat.js                 # Tầm bắn chuẩn, nổ lan khoang kề + overkill, Aegis, Thủy lôi & Không chiến CAP
│   ├── engine/battleState.js            # Fleet Builder 16 preset, Secret Deployment, Turn Economy & Replay lượt đối thủ
│   ├── render/math3d.js, glbLoader.js   # Ma trận 3D (kèm Yaw/Pitch/Roll tiếp tuyến đạn) & parser glTF 2.0 (.glb)
│   ├── render/meshLibrary.js            # Tàu nửa nổi/tầng đáy -2.2, đạn/ngư lôi/máy bay 3D, mây ellipsoid, bờ đảo mượt
│   ├── render/webglAsciiRenderer.js     # Shader vén mây trên tàu đồng minh, tách xoay Radar/Pháo, hoạt ảnh phi đội & đạn 3D
│   ├── render/hudOverlay.js             # Thước A..FD & 01..160 thông thoáng + chống đè nhãn STRATEGIC & ESM BEARING
│   ├── ui/shipArt.js                    # Bộ dựng ảnh tàu SVG độ phân giải cao + tự động nhận ảnh JPEG ngoài
│   ├── ui/inputController.js            # Chuột phải = Hành động, Giữa / Cạnh trái-phải / Q,E = Xoay, Khóa swipe Opera
│   ├── ui/uiController.js               # HUD tối giản + Panel Trạng thái Hạm đội góc dưới phải + Replay địch + Fleet Builder
│   └── main.js                          # Vòng lặp ứng dụng
├── worker/                              # (M4) Cloudflare Worker + Durable Object
└── versions/                            # Snapshot lưu trữ từng milestone + change-log.md
```

---

## 3. Hệ thống Đồ họa 3D ASCII, Vách Đá & Dual-Layer Semantic Zoom

- **Bản đồ siêu rộng `160×160` (`80 km × 80 km`) với 16 Preset Chiến trường:** Địa hình sinh trên lưới siêu phân giải `320×320` làm mịn Gaussian liên tục rồi trích xuất đường bờ biển bằng **Marching-Squares** siêu mượt; hỗ trợ `16` loại chiến trường (từ Biển Trống `OPEN_OCEAN` không đảo đến `TWIN_CORNERS` hai đảo khổng lồ ở hai góc cắt ra mép bản đồ).
- **Đảo thực tế, thiên nhiên phong phú, Mây hữu cơ chống che khuất:**
  - Hình thành **núi cao, vách đá dựng đứng** chắn tia Radar/LoS, kết hợp **rừng cây dày đặc** nhiều tầng tán và kiến trúc ven biển **thưa thớt chi tiết cao** (**không có xe cộ di chuyển**).
  - Mây/sương mù dựng bằng lưới **ellipsoid đa thùy** kèm shader GLSL tự động vén mây phía trên đầu tàu đồng minh.
- **Tầng Đáy Biển `-2.2`, Không Chiến Tàu Sân Bay & Đạn Đạo 3D Sống Động:**
  - Tàu ngầm `SURFACED` nổi một nửa qua mặt nước; `SUBMERGED` lặn xuống tầng đáy `-2.2` với dây neo mặt nước; ngư lôi di chuyển sát đáy biển còn đạn pháo/tên lửa/máy bay phản lực 3D cất cánh - không chiến `CAP` - ném bom - hạ cánh trên boong tàu sân bay.
- **Đa dạng kích thước & khoang tàu thực tế:**
  - Tàu sân bay `CV` dài lớn vượt trội với **6 khoang**, Thiết giáp hạm `BB` **5 khoang**, Tuần dương `CA` **4 khoang**, Khu trục `DD` **3 khoang**, Tàu ngầm `SS` **3 khoang**, Tàu hộ vệ/Frigate `FSG` nhỏ gọn **2 khoang**, cộng cơ chế nổ lan khoang giữa & 1-shot tiêu diệt tàu nhỏ.
- **Tách riêng Xoay Radar vs Tháp Pháo:** Chế độ `RADAR` chỉ xoay đĩa radar theo con trỏ chuột; tháp pháo chỉ xoay bám chuột khi chọn chế độ `ATTACK` với vũ khí có tháp pháo (`turreted: true`).

---

## 4. UI Tối giản & Điều khiển An toàn trên Opera / Desktop

- **HUD siêu tối giản + Panel HTML Hạm Đội Góc Dưới Phải:**
  - Thanh đỉnh siêu gọn để **hở hoàn toàn thước tọa độ (`A..FD` và `01..160`)**; mọi tùy chọn vào **`[MENU]`** 4 tab; khay đáy `#bottom-dock` thu gọn; **Panel `#fleet-status-panel`** góc dưới phải hiển thị rõ ràng từng thẻ tàu HTML độ phân giải cao (ảnh tàu góc trái + thanh màu từng khoang + vũ khí & hành động khả dụng + làm xám tối tàu đã chìm).
- **Tương thích trình duyệt Opera & phong cách Total War:**
  - **Chuột phải = CHỈ HÀNH ĐỘNG** (Bắn / Vệ tinh / Quét Radar / Di chuyển); **Chuột giữa kéo / Mép Trái-Phải / `Q`,`E`** để xoay camera; khóa cử chỉ kéo Back/Forward của Opera (`overscroll-behavior: none; touch-action: none;` + `history.pushState`/`popstate`).

---

## 5. Lộ trình 4 Milestones & Trạng thái

1. **`v0.1.0-milestone1-3d-ocean`** *(Đã lưu snapshot)* — Nền tảng 3D ASCII đại dương đầu tiên.
2. **`v0.2.0-milestone2-tactical-combat`** *(Đã lưu snapshot)* — Cải tổ UX Milestone 1 + Nền tảng chiến đấu & sương mù chiến tranh Milestone 2.
3. **`v0.2.5-milestone2.5-combat-ops-overhaul`** *(Hiện tại — Đã lưu snapshot & kiểm chứng Chromium `0` lỗi)*:
   - Panel HTML trạng thái hạm đội góc dưới phải (`#fleet-status-panel`) + thẻ tàu Fleet Builder độ phân giải cao hỗ trợ ảnh `.jpg`/`.jpeg`.
   - Tách xoay Radar vs Tháp pháo; tầng đáy biển tàu ngầm `-2.2` + nửa nổi; đạn pháo/tên lửa/ngư lôi/rocket/bom 3D bám tiếp tuyến quỹ đạo.
   - Mây ellipsoid shader tự vén trên tàu ta; `16` kịch bản bản đồ + bờ đảo Marching-Squares `320×320`; phi đội tàu sân bay không kích + không chiến `CARRIER_CAP`; tên chiến hạm/vũ khí đầy đủ; phát lại lượt đối phương theo FoW + chống chồng nhãn `STRATEGIC` & `ESM BEARING`.
4. **`v0.3.0-milestone3-bayesian-ai`** *(Tiếp theo)* — 5 cấp độ Bot AI công bằng (Easy → Elite dùng Bayesian Belief Grid & TMA, không đọc lén map).
5. **`v0.4.0-milestone4-cloudflare-pvp`** — Kết nối PvP thời gian thực qua Cloudflare Worker + Durable Object (`?room=XXXX`).
