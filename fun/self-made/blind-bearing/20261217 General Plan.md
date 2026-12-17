# BLIND BEARING — 20261217 General Plan (Kế hoạch Thiết kế Tổng thể)

> **Thư mục dự án:** `fun/self-made/blind-bearing/`  
> **Thể loại:** Hardcore Turn-Based Naval Tactical Strategy (3D ASCII Web App)  
> **Triết lý cốt lõi:** Tiến hóa chiến thuật & suy luận của Battleship trên đại dương 3D sinh ngẫu nhiên (`100×100`, `50 km × 50 km`). Chiến thắng phụ thuộc hoàn toàn vào logic, kỷ luật phát xạ **EMCON**, căn góc **Radar định hướng / Sonar**, quản lý tầm bắn và suy đoán quỹ đạo (**TMA — Target Motion Analysis**), tuyệt đối **không có may rủi mù quáng**.  
> **Nền tảng mục tiêu:** Pure HTML / CSS / Vanilla JavaScript (Zero-Bundler, chạy trực tiếp qua `file://`, GitHub Pages và Cloudflare Pages + Workers / Durable Objects).

---

## Mục lục
1. [Xác nhận Kiến trúc Tổng thể & Tái sử dụng Hệ thống Cũ](#1-xác-nhận-kiến-trúc-tổng-thể--tái-sử-dụng-hệ-thống-cũ)
2. [Cấu trúc Thư mục & Quy chuẩn Module (`window.BB`)](#2-cấu-trúc-thư-mục--quy-chuẩn-module-windowbb)
3. [Hệ thống Đồ họa 3D ASCII & Dual-Layer Semantic Zoom](#3-hệ-thống-đồ-họa-3d-ascii--dual-layer-semantic-zoom)
4. [Vòng lặp Lối chơi, Kinh tế Lượt & Điều khiển](#4-vòng-lặp-lối-chơi-kinh-tế-lượt--điều-khiển)
5. [Hệ thống Lớp Tàu (6 Classes × 2 Variants), Vũ khí & Tầm bắn](#5-hệ-thống-lớp-tàu-6-classes--2-variants-vũ-khí--tầm-bắn)
6. [Sương mù Chiến tranh, Radar Định hướng, EMCON & Suy luận Góc Mù](#6-sương-mù-chiến-tranh-radar-định-hướng-emcon--suy-luận-góc-mù)
7. [Bản đồ Đại dương Thủ tục, Quần đảo Chi tiết & Thời tiết Vùng](#7-bản-đồ-đại-dương-thủ-tục-quần-đảo-chi-tiết--thời-tiết-vùng)
8. [Hệ thống Bot AI 5 Cấp độ (Zero-Maphacking & Bayesian Belief Grid)](#8-hệ-thống-bot-ai-5-cấp-độ-zero-maphacking--bayesian-belief-grid)
9. [Kiến trúc PvP Cloudflare Workers + Durable Objects](#9-kiến-trúc-pvp-cloudflare-workers--durable-objects)
10. [Lộ trình Thực thi 4 Milestones & Quản lý Phiên bản (`versions/`)](#10-lộ-trình-thực-thi-4-milestones--quản-lý-phiên-bản-versions)

---

## 1. Xác nhận Kiến trúc Tổng thể & Tái sử dụng Hệ thống Cũ

Dự án **BLIND BEARING** được xây dựng mới hoàn toàn trong `fun/self-made/blind-bearing/` nhưng **kế thừa trực tiếp hai trụ cột kỹ thuật đã chứng minh hiệu quả** từ các dự án trước:

1. **Engine 3D ASCII WebGL1 Dual-FBO từ `fun/self-made/world-war` (`v0.3.0-hi-res-tactical-world`):**
   - Pipeline **Dual-FBO (`litFBO` + `normFBO`, lọc `gl.NEAREST`)**, atlas ký tự mipmapped `1024×512` (4 mức mật độ `ULTRA [4,6]`, `FINE [5,8]`, `STANDARD [6,10]`, `COARSE [8,12]`), tách lớp tiền/hậu cảnh bằng `uObjectId` (cắt rãnh `#000000` rộng 1 cell giữa vật thể trước/sau) và nét cạnh Sobel có hướng (`- | / \`).
   - Toàn bộ bảng màu chiến thuật dịu nhẹ (`accentMode`, bật tắt được về Đen/Trắng thuần) trên nền `#000000`.
   - Bộ điều khiển chuẩn: `WASD` / phím mũi tên để di chuyển camera, lăn chuột zoom mượt, kéo chuột phải xoay góc `yaw`/`pitch`, **Chuột trái chỉ Select**, **Chuột phải ra lệnh Move / Aim / Attack**.
   - Tích hợp sẵn [`glbLoader.js`](./js/render/glbLoader.js) để có thể nạp mô hình `.glb` tùy chỉnh cho tàu chiến về sau.

2. **Kiến trúc Phòng PvP WebSocket từ `chess/worker/` (Cloudflare Workers + Durable Objects):**
   - Kế thừa mô hình SQLite Durable Object (`BlindBearingRoom`, `new_sqlite_classes`, Hibernatable WebSockets `ctx.acceptWebSocket` / `ctx.getWebSockets()`), URL room code ngắn 6 ký tự + link mời `?room=XXXX` copy 1-click, token kết nối lại (`yourToken`) và `alarm()` tự dọn phòng sau 6 giờ.
   - **Nâng cấp bảo mật chống gian lận cho Fog of War:** Khác với cờ vua (bàn cờ mở hoàn toàn), Worker của **BLIND BEARING** chạy kiểm duyệt phía server và **sanitized payload riêng cho từng người chơi (`sanitizeStateForSide`)**, bảo đảm tọa độ tàu địch hoặc tàu ngầm ẩn không bao giờ lọt xuống trình duyệt đối thủ.

---

## 2. Cấu trúc Thư mục & Quy chuẩn Module (`window.BB`)

- **Quy tắc Zero-Bundler (`file://` compatible):** Dùng Vanilla JS (global namespace `window.BB = window.BB || {}`), nạp tuần tự qua `<script src="...">` cổ điển trong [`index.html`](./index.html). Không dùng `<script type="module">` hay `fetch()`.

```text
fun/self-made/blind-bearing/
├── index.html                           # Entry point duy nhất (mở chạy ngay qua file:// hoặc GitHub Pages)
├── 20261217 General Plan.md             # Tài liệu kiến trúc tổng thể (file này)
├── css/
│   └── style.css                        # War-Room CIC #000000 UI + HTML Tactical Nameplate cards
├── js/
│   ├── core/
│   │   ├── constants.js                 # Lưới 100×100 (500m/ô), ZOOM thresholds, PRNG Mulberry32, helpers
│   │   ├── i18n.js                      # Đa ngôn ngữ: English (mặc định), Tiếng Việt, 简体中文
│   │   └── audio.js                     # WebAudio 0-asset (Radar sweep, Sonar ping, Turbine, Turret slew)
│   ├── data/
│   │   └── ships.js                     # 6 lớp tàu × 2 biến thể (12 hull) + Danh mục vũ khí 4 tầng tầm bắn
│   ├── engine/
│   │   ├── mapGenerator.js              # Sinh đại dương 100×100, quần đảo chi tiết (nhà/cây/đường/xe), thời tiết, LoS & A*
│   │   ├── sandboxState.js              # Trạng thái Sandbox chiến thuật Milestone 1 (kiểm tra đủ 6 lớp tàu & LoS)
│   │   ├── battleState.js               # (M2) Logic Fleet Builder, Secret Deployment, Turn Economy & Modular Damage
│   │   ├── sensors.js                   # (M2) Directional Radar Cones, Active Sonar, EMCON Bearing Clues & LKP Ghosts
│   │   ├── combat.js                    # (M2) Vũ khí 4 cấp, Aegis intercept, trúng đích từng khoang Bow/Midship/Stern
│   │   ├── ai.js                        # (M3) AI 5 cấp (Easy -> Elite với Bayesian Belief Grid & TMA, zero maphacking)
│   │   └── netClient.js                 # (M4) WebSocket client kết nối Cloudflare Durable Object + `?room=XXXX`
│   ├── render/
│   │   ├── math3d.js                    # Ma trận 3D, ray unproject & chiếu tọa độ 2D
│   │   ├── glbLoader.js                 # Parser glTF 2.0 binary (.glb)
│   │   ├── meshLibrary.js               # Tàu 3D khớp rời (Bow/Mid/Stern + Tháp pháo xoay + Radar), đảo/nhà/cây/xe, mây bão
│   │   ├── webglAsciiRenderer.js        # WebGL1 Dual-FBO NEAREST, cache uniform, Semantic Zoom, Frustum Culling
│   │   └── hudOverlay.js                # Layer 2: #hud-canvas (thước A01..CV100, nhãn KM) + #nameplate-layer (HTML cards)
│   ├── ui/
│   │   ├── inputController.js           # WASD, Arrow Keys, Mouse Wheel, Left=Select / Right=Move/Aim, Hotkeys [Z][X][V][G][R][N]
│   │   └── uiController.js              # CIC HUD, Roster 6 tàu, Weapon Range Selector, Section Damage Test, Island Cam
│   └── main.js                          # Bootstrapping & game loop
├── worker/                              # (M4) Cloudflare Worker + Durable Object
│   ├── blind-bearing-worker.js
│   └── wrangler.jsonc
└── versions/
    ├── change-log.md                    # Nhật ký tổng hợp các milestone
    └── v0.1.0-milestone1-3d-ocean/      # Bản snapshot Milestone 1
```

---

## 3. Hệ thống Đồ họa 3D ASCII & Dual-Layer Semantic Zoom

### 3.1. Kiến trúc Dual-Layer Bắt buộc (Tránh nát chữ ASCII)
Mọi khung hình tách làm **2 lớp độc lập**:
- **Layer 1 — 3D ASCII World (`#gl-canvas`):** Chỉ vẽ đại dương sóng gợn, đảo nổi 3D (địa hình, cây cối, nhà ven biển, đường bộ, xe tuần tra), mây sương mù/bão 3D, các chiến hạm 3D nhiều bộ phận, nón quét radar bị đảo che, vòng tròn tầm bắn, quỹ đạo tên lửa và khói lửa hư hại. Không bao giờ chạy post-process ASCII lên chữ UI!
- **Layer 2 — Screen-Space Crisp UI Overlay (`#hud-canvas` + `#nameplate-layer` + `#game-hud`):**
  - `#hud-canvas` (Canvas 2D HiDPI): vẽ thước tọa độ Battleship (`A..CV` × `01..100`), đường dẫn nối tới nhãn tầm bắn **KM**, và huy hiệu con trỏ (`RMB · SAIL`, `FOG BANK · VIS -75%`).
  - `#nameplate-layer` (DOM HTML/CSS pooled bằng `transform: translate3d`): giữ nguyên độ sắc nét font monospace ở mọi tỷ lệ zoom, tự động biến hình theo khoảng cách camera.

### 3.2. Hành vi Semantic Zoom 3 Tầng
| Tầng Zoom | `cam.distance` | Hiển thị trên Layer 1 (3D ASCII) | Hiển thị trên Layer 2 (HTML/CSS Nameplate) |
| :--- | :--- | :--- | :--- |
| **Max Zoom-In (Cận cảnh 1/3 màn hình)** | `2.6 .. 14.0` (mặc định `[Z]`: `4.2 .. 7.2`) | 1 thiết giáp hạm (`BB`) hoặc tàu sân bay (`CV`) chiếm tới **~1/3 bề ngang màn hình**; thấy rõ từng khoang Bow/Mid/Stern, tháp pháo 3 nòng tự xoay, anten radar quay, máy bay trên boong, lửa khói ở khoang bị bắn hỏng; thấy nhà ven biển, hải đăng, cây thông, đường bộ & xe chạy trên đảo. | Ẩn thẻ trên các tàu khác để không che tác phẩm 3D; chỉ giữ huy hiệu gọn trên tàu đang chọn/hover. |
| **Mid Tactical (Chiến thuật tầm trung)** | `14.0 .. 42.0` | Dáng tàu 3D sắc nét, sóng biển, **nón quét radar định hướng bị đảo che bóng theo thời gian thực**, vòng tầm bắn vũ khí & mũi tên hành trình tránh đảo. | Thanh HTML nhỏ gọn trên tàu: `[BB-01]` + thanh giáp 3 đốt + biểu tượng cảm biến. |
| **Strategic Zoom-Out (Toàn cảnh)** | `42.0 .. 138.0` | Biển rộng lớn, đường bờ biển làm mượt Chaikin, các cụm mây bão/sương mù & vector chiến lược; lược bỏ chi tiết nhỏ (nhà/cây/xe) khi `distance > 46` để luôn đạt 60 FPS. | Tự động mở rộng thành **Card Trạng thái Chiến thuật sắc nét**: Tên/Lớp tàu, Thanh nguyên vẹn 3 khoang (`BOW / MID / STN`), cùng đầy đủ badge (`WPN RDY`, `RDR RDY`, `SNR RDY`, `SUBMERGED`, `EMCON`, `ENG DMG`, `RDR DMG`, `WPN DMG`, `ACT DONE`). |

---

## 4. Vòng lặp Lối chơi, Kinh tế Lượt & Điều khiển

1. **Fleet Builder:** Mỗi phe chọn tối đa **6 chiến hạm** từ 6 lớp tàu (mỗi lớp chọn 1 trong 2 biến thể chuyên biệt).
2. **Secret Deployment:** Hai phe bố trí ẩn trong vùng biển xuất phát (Nam `z: 82..97` vs Bắc `z: 3..18`) cùng hướng mũi tàu ban đầu.
3. **Kinh tế Hành động linh hoạt mỗi lượt (Per-Ship Action Economy):**
   - Mỗi tàu còn sống trong lượt được thực hiện tối đa: **1 Di chuyển**, **1 Hành động Cảm biến** (Radar Sweep hoặc Sonar Ping, tùy chọn theo bài toán EMCON), và **tối đa 1 Vũ khí** khai hỏa.
   - **End Turn linh hoạt:** Người chơi có thể kết thúc lượt bất cứ lúc nào qua nút `END TURN` (hoặc `Space`), không ép tiêu hết lượt của toàn hạm đội.
4. **Phím tắt & Chuột (đồng bộ `world-war`):**
   - `WASD` / Phím mũi tên: Di chuyển camera mượt theo hướng nhìn.
   - Kéo Chuột trái: Pan bản đồ | Kéo Chuột phải hoặc `Q`/`E`: Xoay `yaw` / nghiêng `pitch` camera.
   - Scroll chuột: Zoom mượt (`2.6 .. 138.0`).
   - **Chuột trái:** Chỉ **Select** tàu hoặc tọa độ.
   - **Chuột phải:** Ra lệnh di chuyển tránh đảo tới ô nước (hoặc nhấn `Shift + Chuột phải` / click vào đảo để quay tháp pháo + nón radar ngắm theo góc phương vị).
   - Phím nhanh: `[Z]` Zoom cận cảnh 1/3 màn hình, `[X]` Zoom toàn cảnh chiến lược, `[V]` Tự xoay 360° quanh tàu, `[G]` Lưới tọa độ, `[R]` Về giữa hạm đội, `[N]` Sinh bản đồ `mapSeed` mới, `[1]..[6]` Chọn nhanh tàu 1..6.

---

## 5. Hệ thống Lớp Tàu (6 Classes × 2 Variants), Vũ khí & Tầm bắn

### 5.1. Cân bằng 4 Tầng Tầm bắn (Strict Range Enforcement)
1. **Cruise Missiles (`CRUISE_MISSILE`) — Toàn bản đồ (`Map-Wide`):** Bắn xuyên mọi góc của bản đồ `100×100`, bay qua đảo. Giới hạn đạn (`3 quả/trận`), hồi chiêu `3 lượt`, có thể bị hệ thống phòng không **Aegis Cruiser** đánh chặn nếu bay cắt qua vùng bảo vệ.
2. **Carrier Aircraft (`CARRIER_AIR`) — Tầm xa Chiến dịch (`Long Operational`, không phủ toàn map):** Bay qua đảo, không kích khu vực mục tiêu và **soi sáng vùng trinh sát tròn** xung quanh điểm đánh trong lượt đó.
3. **Naval Artillery / Broadside (`HEAVY_BROADSIDE`, `NAVAL_CANNON`, `LIGHT_CANNON`) — Tầm ngắn–trung:** Bị địa hình đảo cao che khuất (`checkLoS`), uy lực hủy diệt rất cao khi áp sát.
4. **Torpedoes (`SILENT_TORPEDO`, `TORPEDO`, `DEPTH_MISSILE`) — Tầm ngắn–trung:** Sát thương cấu trúc khoang tàu rất lớn, bắn hoàn toàn im lặng không lộ tiếng nổ radar.

### 5.2. 6 Lớp Tàu × 2 Biến thể (12 Hulls)
| Lớp tàu | Biến thể A | Biến thể B | Vai trò & Khắc chế chính |
| :--- | :--- | :--- | :--- |
| **Aircraft Carrier (`CV`)** | `FLEET_CV` (Phi đội & trinh sát rộng) | `ESCORT_CV` (Nhanh hơn, radar khá hơn) | Trinh sát & không kích tầm xa qua đảo; bị **SS** và **CA (Aegis)** khắc chế |
| **Destroyer (`DD`)** | `ASW_DD` (Sonar sâu & tên lửa chống ngầm) | `DDG_MISSILE` (Tên lửa hành trình toàn map) | Săn tàu ngầm + bắn phá chuẩn xác khoang tàu; khắc chế **SS, FSG** |
| **Cruiser (`CA`)** | `RADAR_CA` (Nón radar định hướng xa & rộng) | `AEGIS_CA` (Vòm đánh chặn tên lửa & máy bay) | Đôi mắt hạm đội, ô phòng không bảo vệ đội hình, diệt **DD** |
| **Battleship (`BB`)** | `DREADNOUGHT_BB` (Giáp siêu dày, pháo mạn cực mạnh) | `FAST_BB` (Cơ động hơn, tầm pháo xa hơn) | Đấm trực diện hủy diệt mọi tàu nổi trong tầm pháo; ngại **SS, CV** |
| **Corvette (`FSG`)** | `RECON_FSG` (Tốc độ cao, tàng hình radar, scout ping) | `TORP_FSG` (Tàu phóng lôi đánh úp nhanh) | Cánh trinh sát nhanh, chỉ điểm cho **DDG/BB**; ngại **DD, CA** |
| **Submarine (`SS`)** | `ATTACK_SS` (Lặn sâu, ngư lôi im lặng) | `SSGN_MISSILE` (Tàu ngầm tên lửa hành trình toàn map) | Sát thủ ẩn thân; khắc chế **BB, CV**; bị **DD Sonar + ASW** săn diệt |

### 5.3. Hư hại Cấu trúc Khoang (Modular Hull Damage)
Mỗi tàu chia 3 khoang độc lập: **`BOW` (Mũi / Radar & Cầu chỉ huy)**, **`MIDSHIP` (Thân giữa / Động cơ & Lò hơi)**, **`STERN` (Đuôi / Vũ khí chính)**. Trúng khoang nào làm giảm năng lực tương ứng (mất **Midship** → giảm 50% tốc độ `ENG DMG`; mất **Bow** → giảm tầm radar `RDR DMG`; mất **Stern** → giảm hỏa lực/tầm vũ khí `WPN DMG`) và bốc khói/lửa 3D ASCII ngay tại khoang đó. Phá hủy cả 3 khoang sẽ đánh chìm tàu.

---

## 6. Sương mù Chiến tranh, Radar Định hướng, EMCON & Suy luận Góc Mù

- **True Fog of War:** Tàu địch ẩn hoàn toàn trừ khi rơi vào: Tầm nhìn trực tiếp (bị Sương mù & đảo chặn), Nón quét **Radar định hướng** (nếu không bị đảo chắn bóng và tàu địch đang nổi), Vùng trinh sát **Không kích Tàu sân bay**, hoặc **Active Sonar** (duy nhất phát hiện Tàu ngầm đang lặn).
- **EMCON & Manh mối Góc Phương vị (Bearing-Only ESM):**
  - Bật Active Radar / Sonar phơi bày địch trong nón quét, nhưng đồng thời phát tán **đường phương vị ESM (vector hướng tương đối, không lộ tọa độ chuẩn)** về phía đối phương.
  - Tàu ngầm khi phóng ngư lôi hoặc tên lửa hành trình **không bao giờ lộ tọa độ chính xác**; đối phương bị tên lửa hành trình đánh trúng chỉ thấy **hướng bay tới (Incoming Flight Bearing)** để khoanh vùng khu vực phóng.
  - **Last Known Position (LKP):** Tàu địch rút vào sương mù để lại bóng mờ chiến thuật tại tọa độ cũ kèm tuổi lượt (`LKP: 2T ago`) và hướng đi gần nhất.

---

## 7. Bản đồ Đại dương Thủ tục, Quần đảo Chi tiết & Thời tiết Vùng

- **Bản đồ `100×100` (`50 km × 50 km`, `500m / unit`):** Sinh tất định từ `mapSeed` với 2 vùng xuất phát thông thoáng (`z: 82..97` ở Nam, `z: 3..18` ở Bắc) và ít nhất 3 hành lang hải lưu xuyên giữa quần đảo.
- **Quần đảo Thủ tục Chi tiết (10–15 đảo):**
  - Địa hình cao độ `0.08..1.0` (đỉnh `>= 0.40` chặn đường ngắm pháo thẳng & tia radar). Đường bờ biển làm mượt **Chaikin**.
  - Khi zoom cận cảnh vào đảo thấy rõ: **Cụm nhà ven biển & ngọn hải đăng**, **Rừng cây 3D**, **Hệ thống đường nối các khu dân cư**, và **Xe quân sự/tiếp tế di chuyển trên đường đảo**.
- **Thời tiết Vùng (`weatherGrid`):**
  - **`FOG` (Dải sương mù/mây dày):** Giảm mạnh tầm nhìn trực tiếp & tầm trinh sát không quân, thể hiện bằng cụm mây 3D ASCII bồng bềnh thấp.
  - **`STORM` (Cụm bão tố):** Gây nhiễu radar & giảm nhẹ độ chính xác pháo kích, thể hiện bằng mây giông cao + vệt mưa chéo.
  - **`CLEAR` (Trời quang):** Tầm quan sát chuẩn tối đa.

---

## 8. Hệ thống Bot AI 5 Cấp độ (Zero-Maphacking & Bayesian Belief Grid)

**Nguyên tắc bất khả xâm phạm:** Mọi AI cấp độ `Easy` đến `Elite` **chỉ được đọc object do `sanitizeStateForSide(state, aiSide)` trả về** — tuyệt đối không truy cập tọa độ ẩn của người chơi.

1. **Easy:** Tuần tra đơn giản, chỉ bắn mục tiêu đang nhìn thấy trực tiếp, phối hợp radar tối thiểu.
2. **Medium:** Biết bật radar/sonar hợp lý, giữ khoảng cách vũ khí, che chắn `CV`/`BB`, bắn vào `LKP` mới.
3. **Hard:** Chủ động đi vòng qua đảo để phá bóng khuất radar, đưa `FSG`/`CV` lên soi đường cho `DDG`/`SS`, lùi tàu hư hại, bố trí `AEGIS_CA` bọc lót.
4. **Very Hard:** Duy trì **Bản đồ Nhiệt Xác suất (`Probability Heatmap`)** cập nhật theo từng lượt dựa trên `LKP`, tốc độ tối đa từng lớp tàu và vật cản đảo; đánh gọng kìm lợi dụng vùng sương mù và bắn đón toán học.
5. **Elite (Grandmaster Tactical AI):**
   - **Bayesian Belief Grid + Target Motion Analysis (TMA):** Cập nhật phân phối xác suất từ mọi manh mối — `LKP`, tia phương vị ESM của radar địch, hướng tên lửa địch bay tới, và **negative space** (loại trừ vùng radar vừa quét trống).
   - **Kỷ luật EMCON & Nghi binh:** Giữ im lặng hạm đội chính trong sương mù/bóng đảo, dùng 1 `FSG` hoặc phi vụ `CV` làm mồi nhử soi mục tiêu rồi tung chuỗi tiêu diệt đồng bộ.
   - Ưu tiên đánh phá khoang **Động cơ / Radar** đối phương trước, và tung lưới Sonar có hệ thống bằng `ASW_DD` ngay khi xuất hiện manh mối hướng phóng ngư lôi/tên lửa ngầm.

---

## 9. Kiến trúc PvP Cloudflare Workers + Durable Objects

Tái sử dụng mẫu kiến trúc từ `hoanganhdinhngoc/hoanganhdinhngoc` (`chess/worker/`):
- **Backend:** Cloudflare Worker ES Module + SQLite Durable Object class `BlindBearingRoom` (`new_sqlite_classes` trong `wrangler.jsonc`, Hibernatable WebSockets API, route domain riêng dạng `blind-bearing-ws.hoanganhdinhngoc.io.vn`).
- **Room Flow:**
  - `POST /api/room/create` hoặc nâng cấp WebSocket tạo mã phòng ngắn 6 ký tự + link mời `?room=XXXX` copy 1 chạm.
  - Mỗi socket nhận `yourToken` để tự động nối lại nếu rớt mạng.
- **Server-Authoritative Fog of War:** Durable Object giữ trạng thái chuẩn trận đấu (`room_state` SQLite), xác thực luật tầm bắn/EMCON/di chuyển của mọi action gửi lên rồi mới phát `sanitizeStateForSide(state, playerSide)` riêng cho từng socket.

---

## 10. Lộ trình Thực thi 4 Milestones & Quản lý Phiên bản (`versions/`)

Mỗi Milestone hoàn thành sẽ được **đóng gói snapshot** tại `fun/self-made/blind-bearing/versions/<version-name>/`, ghi chú vào [`versions/change-log.md`](./versions/change-log.md), kiểm thử Node + Chromium thực tế rồi **commit + push thẳng lên `origin/master`**:

1. **Milestone 1 (`v0.1.0-milestone1-3d-ocean`):** *Đang triển khai ngay*
   - Xác nhận thiết kế kiến trúc tổng thể (`20261217 General Plan.md`).
   - Dựng hoàn chỉnh engine **3D ASCII WebGL1 Dual-FBO**, bản đồ đại dương thủ tục `100×100`, quần đảo có địa hình/cây/nhà/đường/xe chạy, dải mây sương mù/bão, điều khiển `WASD` + chuột chuẩn `world-war`, 6 mẫu tàu 3D khớp rời xoay được tháp pháo/radar & bốc cháy từng khoang, cùng **Dual-Layer Semantic Zoom** (từ zoom cận 1/3 màn hình tới HTML Tactical Nameplate sắc nét).
2. **Milestone 2 (`v0.2.0-milestone2-tactical-combat`):**
   - Fleet Builder (6 tàu từ 12 biến thể), Secret Deployment Nam/Bắc, kiểm soát tầm bắn 4 cấp nghiêm ngặt, Radar định hướng bị đảo che + Sonar + manh mối phương vị EMCON/SLCM + bóng ma LKP, hệ thống sát thương khoang Bow/Mid/Stern, Aegis chặn tên lửa và vòng lặp 2 phe hoàn chỉnh (Pass & Play / Sandbox vs Bot cơ bản).
3. **Milestone 3 (`v0.3.0-milestone3-bayesian-ai`):**
   - Đầy đủ 5 cấp độ Bot AI (Easy -> Elite với Bayesian Belief Grid, TMA, EMCON deception, đánh chặn & săn ngầm chuẩn xác, zero-maphacking).
4. **Milestone 4 (`v0.4.0-milestone4-cloudflare-pvp`):**
   - Hoàn thiện `worker/blind-bearing-worker.js`, `worker/wrangler.jsonc` và `netClient.js` kết nối phòng PvP thời gian thực qua mã phòng / invite link `?room=XXXX` với Server-Authoritative Fog of War.
