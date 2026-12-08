# WORLD WAR — 20261208 General Plan (Kế hoạch Thiết kế Tổng thể)

> **Thư mục dự án:** `fun/self-made/world-war/`  
> **Mốc thời gian game:** Tháng 01/1920 (`JAN 1920`), 1 Turn = 1 Tháng  
> **Nền tảng mục tiêu:** Pure HTML / CSS / Vanilla JavaScript (Zero-Bundler, chạy trực tiếp qua `file://` khi mở `index.html` lẫn deploy trên GitHub Pages, sẵn sàng mở rộng Multiplayer qua Cloudflare Workers + Durable Objects)  
> **Phong cách thị giác:** Nền đen tuyệt đối (`#000000`), toàn bộ địa hình 3D, công trình, đơn vị quân sự và giao diện được kết xuất bằng ký tự ASCII đơn sắc trắng/xám và các đường nét vector trắng sắc nét (tham chiếu trực tiếp từ `ig_ztryfu_Df_JH2FhK_G_001_video.mp4`).

---

## Mục lục
1. [Tổng quan Dự án & Cảm hứng Thiết kế](#1-tổng-quan-dự-án--cảm-hứng-thiết-kế)
2. [Kiến trúc Vận hành Game (System Architecture)](#2-kiến-trúc-vận-hành-game-system-architecture)
3. [Thiết kế Đồ họa 3D ASCII (Graphics Pipeline)](#3-thiết-kế-đồ-họa-3d-ascii-graphics-pipeline)
4. [Thiết kế UI/UX & Trải nghiệm Điều khiển](#4-thiết-kế-uiux--trải-nghiệm-điều-khiển)
5. [Thiết kế Bản đồ Thế giới (World Map & Battleship Grid)](#5-thiết-kế-bản-đồ-thế-giới-world-map--battleship-grid)
6. [Cơ chế Game Cốt lõi (Core Gameplay Mechanics)](#6-cơ-chế-game-cốt-lõi-core-gameplay-mechanics)
7. [Hệ thống Ngoại giao & Địa chính trị (Diplomacy & Geopolitics)](#7-hệ-thống-ngoại-giao--địa-chính-trị-diplomacy--geopolitics)
8. [Thiết kế Đơn vị Quân sự & Vũ khí (Units & Weapons)](#8-thiết-kế-đơn-vị-quân-sự--vũ-khí-units--weapons)
9. [Thiết kế Công trình, Kinh tế (`$`) & Cây Công nghệ](#9-thiết-kế-công-trình-kinh-tế--cây-công-nghệ)
10. [Database, Quản lý Dữ liệu & Thống kê](#10-database-quản-lý-dữ-liệu--thống-kê)
11. [Thuật toán Cốt lõi (Algorithms)](#11-thuật-toán-cốt-lõi-algorithms)
12. [Phương án Kết nối Multiplayer (Cloudflare Workers + Durable Objects)](#12-phương-án-kết-nối-multiplayer-cloudflare-workers--durable-objects)
13. [Quản lý Phiên bản (`versions/`), Lộ trình Phát triển & Hướng dẫn Tiếp nối cho AI/Dev](#13-quản-lý-phiên-bản-versions-lộ-trình-phát-triển--hướng-dẫn-tiếp-nối)

---

## 1. Tổng quan Dự án & Cảm hứng Thiết kế

### 1.1. DNA của Battleship kết hợp Grand Strategy 3D
**WORLD WAR** kế thừa tinh thần kinh điển của board game **Battleship**:
- Toàn bộ thế giới được ánh xạ lên một hệ thống tọa độ bàn cờ chiến lược (`A01`–`DH56`), có trục cột chữ cái (`A..Z, AA..DH`) và trục hàng số (`01..56`) hiển thị dọc rìa màn hình.
- Tác chiến hải quân và không kích mang đậm tính tính toán tọa độ: pháo hạm (`Battleship`), tuần dương hạm (`Cruiser`), tàu sân bay (`Carrier`), và đặc biệt là **Tàu ngầm (`Submarine`) tàng hình** cần hệ thống sonar của Khu trục (`Destroyer`) hoặc tuần dương phát hiện trước khi triệt hạ, cùng khả năng bắn **tên lửa hành trình (`Cruise Missile`)** và **tên lửa hạt nhân (`SLBM / ICBM`)** vào tọa độ mục tiêu.
- Thay vì chỉ đặt 5 con tàu trên bảng 10×10, người chơi điều khiển một cường quốc trên toàn bộ **bản đồ thế giới 3D**, quản lý ngân sách (`$`), phát triển thành phố, nghiên cứu công nghệ từ năm 1920 trở đi, vận dụng ngoại giao sát thực tế, và tiến hành chiến tranh tổng lực trên bộ – trên biển – trên không – hạt nhân.

### 1.2. Phân tích phong cách tham chiếu `ig_ztryfu_Df_JH2FhK_G_001_video.mp4`
Qua phân tích trực tiếp video tham chiếu trong thư mục gốc:
- **Không gian 3D thực thụ được ASCII hóa theo thời gian thực**: Vật thể (nhân vật, công trình kiến trúc mái nhọn, hàng rào, cây cối) đều là khối 3D có chiều sâu, có ánh sáng – vùng tối – bóng đổ rõ rệt, nhưng bề mặt được cấu thành từ các ký tự ASCII dày đặc (`#`, `H`, `N`, `0`, `O`, `=`, `+`, `~`, `;`, `:`, `.`).
- **Mặt nền có nhịp chuyển động ký tự**: Mặt đất/biển sử dụng các lớp ký tự có độ đặc khác nhau (`>`, `=`, `+`, `~`, `:`, `;`) để biểu đạt cao độ, hướng dốc và hiệu ứng sóng.
- **Độ tương phản tuyệt đối trên nền đen `#000000`**: Chủ đạo là ký tự trắng/xám đơn sắc kết hợp các đường viền sắc nét; có tùy chọn phụ (*Video Accent Mode*) thêm điểm nhấn hổ phách/băng nhạt cho lửa đạn, cửa sổ sáng, radar hoặc hạt nhân mà không phá vỡ nền đen tuyệt đối.
- **Tầm nhìn Camera linh hoạt**: Khi zoom xa là bản đồ chiến lược toàn cầu; khi zoom sát (distance nhỏ) người chơi nhìn thấy rõ các khối kiến trúc thành phố 3D, tháp cảng, sân bay, tàu sân bay có máy bay đỗ trên boong và pháo đài nổi bật bằng ASCII 3D sống động.

---

## 2. Kiến trúc Vận hành Game (System Architecture)

### 2.1. Nguyên tắc Zero-Bundler & Tương thích `file://`
- Người dùng phải có thể mở trực tiếp `fun/self-made/world-war/index.html` bằng trình duyệt (`file:///...`) hoặc qua GitHub Pages (`https://...`) mà **không cần `npm`, không cần bundler, không cần CORS `fetch()`**.
- Toàn bộ mã nguồn dùng Vanilla JS chuẩn ES6, tổ chức theo **một global namespace duy nhất `window.WW = window.WW || {}`** và nạp theo thứ tự phụ thuộc bằng thẻ `<script defer>` hoặc `<script>` truyền thống trong `index.html`.
- Tuyệt đối không dùng `<script type="module">` (vì `file://` chặn ES Module do chính sách CORS của trình duyệt).

### 2.2. Cấu trúc Thư mục Dự án
```text
fun/self-made/world-war/
├── index.html                        # Entry point duy nhất (mở là chơi được ngay)
├── 20261208 General Plan.md          # Tài liệu thiết kế tổng thể (file này)
├── ig_ztryfu_Df_JH2FhK_G_001_video.mp4
├── check this content.txt
├── css/
│   └── style.css                     # Pure #000000 monochrome terminal war-room UI
├── js/
│   ├── core/
│   │   ├── constants.js              # Hằng số map (112x56), tọa độ Battleship, PRNG, Enums
│   │   ├── i18n.js                   # Đa ngôn ngữ: EN (mặc định), 简体中文 (zh-CN), Tiếng Việt (vi)
│   │   └── audio.js                  # WebAudio 0-asset (move/fire/kill/loss chuyên biệt từng loại đơn vị, mute toggle)
│   ├── data/
│   │   ├── nations.js                # 9 cường quốc chơi được, ~30 nước trung lập, ma trận quan hệ 9x9
│   │   ├── units.js                  # 11 loại đơn vị quân sự & thông số combat/stealth/vận tải
│   │   ├── buildings.js              # 6 loại công trình (City, Barracks, Harbor, Airbase, Tech, Silo)
│   │   ├── techTree.js               # 5 nhánh công nghệ (15 công nghệ từ 1920 -> Hạt nhân/ICBM)
│   │   └── worldMapData.js           # Polygon địa lý [lon, lat] & centroid phân vùng WW.COUNTRY_REGIONS
│   ├── engine/
│   │   ├── mapGenerator.js           # Rasterize lục địa lên lưới 112x56, bờ biển, đường biên giới 3D
│   │   ├── state.js                  # Khởi tạo GameState (Jan 1920), Save/Load localStorage & JSON
│   │   ├── diplomacy.js              # Logic quan hệ quốc tế, liên minh, tuyên chiến, thôn tính toàn quốc gia
│   │   ├── economy.js                # Thuế thành phố, dân số, nâng cấp, xây dựng, nghiên cứu, tuyển quân
│   │   ├── combat.js                 # Dijkstra pathfinding, phạt di chuyển trung lập, chiến đấu, tàu sân bay, tên lửa, nuke
│   │   ├── ai.js                     # AI 5 cấp độ (Easy -> Brutal) cho 8 cường quốc máy
│   │   └── networkStub.js            # ActionDispatcher + Cloudflare Room Code Adapter Stub
│   ├── render/
│   │   ├── math3d.js                 # Mat4, Vec3, mat4FromTransform, Unproject Raycast, World-to-Screen projection
│   │   ├── glbLoader.js              # Parser glTF 2.0 (.glb) 0-dependency tương thích mytripo_public / TRELLIS.2
│   │   ├── meshLibrary.js            # Mesh lofted 3D đa bộ phận (11 đơn vị, 6 công trình), biên giới 2 cấp & mũi tên 3D
│   │   ├── webglAsciiRenderer.js     # Pipeline WebGL1 Dual-FBO (Lit+Normal/Depth) + HangarPreviewRenderer + Canvas2D
│   │   └── hudCanvasOverlay.js       # Trục tọa độ Battleship A01-DH56, tên region, thủ đô, huy hiệu MP & HP bar
│   ├── ui/
│   │   ├── inputController.js        # WASD pan, Deep Zoom (2.6..96), Q/E orbit, hover motion arrow, hotkeys Z/V/H
│   │   └── uiController.js           # Setup screen, HUD, 360° Inspector, Modals (Tech, Diplomacy, Hangar, Stats, Settings)
│   └── main.js                       # Khởi chạy hệ thống, Game Loop, Move/Attack Sound Wiring & animations
└── versions/
    ├── change-log.md                 # Nhật ký tổng hợp mọi phiên bản & liên kết file chi tiết
    ├── v0.1.0-alpha-foundation/      # Snapshot v0.1.0
    └── v0.2.0-tactical-3d-ascii/     # Snapshot v0.2.0 hiện tại
        ├── CHANGELOG.md
        ├── index.html
        ├── css/
        └── js/
```

### 2.3. Kiến trúc Luồng Dữ liệu (Deterministic Action-Driven Flow)
Mọi thay đổi trạng thái trong ván chơi (từ Người chơi, AI, hay sau này từ WebSocket Multiplayer) đều đi qua **`WW.ActionDispatcher.dispatch(state, action)`**:
- `Input / UI / AI` → tạo `Action` thuần JSON (ví dụ `{ type: 'MOVE', unitId, tx, ty }`) → `WW.ActionDispatcher.dispatch(state, action)` → kiểm tra hợp lệ → cập nhật `GameState` → đánh dấu `dirtyFlags` (`meshTerrain`, `meshUnits`, `meshBorders`, `ui`) → kích hoạt hiệu ứng 3D & âm thanh → `Renderer` vẽ khung hình tiếp theo.
- Lợi ích cốt lõi:
  1. Single-player, AI, Save/Load Replay và Multiplayer qua Cloudflare dùng chung 100% logic xử lý.
  2. Không bao giờ phát sinh xung đột giữa UI và dữ liệu lõi.

---

## 3. Thiết kế Đồ họa 3D ASCII (Graphics Pipeline — v0.2.0)

Toàn bộ đồ họa được nâng cấp nhằm tái hiện chuẩn xác kỹ thuật **Directional-Edge 3D ASCII trên nền đen thuần `#000000`** từ video `ig_ztryfu_Df_JH2FhK_G_001_video.mp4` và tương thích pipeline mô hình 3D của [`ztryfu/mytripo_public`](https://github.com/ztryfu/mytripo_public) / [`microsoft/TRELLIS.2`](https://github.com/microsoft/TRELLIS.2), chạy mượt trên WebGL1.

### 3.1. Kiến trúc Render 4 Lớp (Dual-FBO WebGL1 + Vector Lines + HUD Canvas)

#### Pass 1 — `sceneShader` -> Dual Offscreen Framebuffers (`litFBO` + `normFBO`)
Không vẽ mặt đất hay mặt biển phủ đầy ký tự nền; không gian bản đồ giữ **nền đen `#000000` tuyệt đối**, chỉ render hình khối 3D thực của **11 loại đơn vị quân** (Xe tăng 544 tris, Bộ binh 600 tris, Pháo 216 tris, Chiến đấu cơ 204 tris, Oanh tạc cơ 252 tris, Vận tải cơ 240 tris, Khu trục 156 tris, Tuần dương 224 tris, Thiết giáp hạm 412 tris, Tàu sân bay 152 tris, Tàu ngầm lặn 232 tris) và **6 loại công trình**, được dựng theo kỹ thuật **multi-part lofted cross-section (`addLoftX`)** hoặc nạp trực tiếp từ `.glb` (glTF 2.0):
- **`litFBO` (Pass 1A — Lighting & Material Bank)**:
  - **Kênh R (`Luminance`)**: Tính sáng 3D thực gồm Key Sun Light + Fill Light + Fresnel Rim Light, tách rõ các cạnh vát của nòng pháo, tháp pháo, cánh máy bay, thượng tầng tàu chiến và tàu ngầm dưới biển.
  - **Kênh G (`Material Bank`)**: `0.00` Nền đen trống (`#000000`), `0.50` Vật liệu khối 3D (địa hình tối giản/phần cứng), `0.75` Công trình & Đơn vị quân 3D, `1.00` Hiệu ứng hỏa lực / tên lửa / hạt nhân.
  - **Kênh B (`Accent`)**: Độ ưu tiên nhấn sáng (đơn vị đang chọn, mục tiêu, chế độ quay 360°).
  - **Kênh A (`Opacity / Mask`)**: Độ che phủ hình khối trong không gian màn hình.
- **`normFBO` (Pass 1B — View-Space Normal & Depth)**:
  - Mã hóa **View-Space Normal `(nx, ny, nz)`** và **Depth** tuyến tính của từng pixel bề mặt 3D để phục vụ phát hiện cạnh có hướng ở Pass 2.
- Hỗ trợ quay **360° mượt mà** qua `mat4FromTransform(...)` (`heading` theo hướng di chuyển/chiến đấu, Idle roll/bob nhẹ, `SPIN 360° [V]`, thanh góc `0°..360°`, nội suy mượt qua từng chặng di chuyển).

#### Pass 2 — `asciiPostShader` (Sobel Directional-Edge + 5-Tap Coverage + Atlas `1024×256`)
- Lưới ô ký tự theo Settings: `FINE`, `STANDARD` (mặc định), `COARSE`.
- Texture Atlas `1024×256` gồm **16 mức mật độ ký tự** sắc nét từ mảnh tới đặc.
- Trong Fragment Shader:
  1. **5-Tap Sub-Cell Coverage Sampling**: Lấy mẫu 5 điểm trong từng ô ký tự trên `litFBO` giúp bảo toàn chi tiết mảnh (nòng pháo, radar, ăng-ten, cánh đuôi) khi xoay 360° hoặc ở góc nhìn trung cảnh.
  2. **Directional Edge Detection (Sobel trên `normFBO` View-Normal + Depth)**: Khi phát hiện biên cạnh hình học hoặc giao tuyến giữa 2 mặt phẳng góc gập (ví dụ giữa thân xe tăng và tháp pháo), bộ lọc tính vector pháp tuyến cạnh để chọn chính xác ký tự hướng biên **`|`**, **`-`**, **`/`**, **`\`** nhằm lộ từng góc cạnh sắc nét y như trong video gốc `ig_ztryfu_Df_JH2FhK_G_001_video.mp4`.
  3. **Chế độ màu**: `MONOCHROME` mặc định (thuần trắng/xám trên `#000000`) hoặc `VIDEO_ACCENT`.

#### Pass 3 — `lineShader` (Biên giới 2 cấp, Mũi tên Chuyển động 3D & Địa hình tối giản)
Vẽ trực tiếp bằng `GL_LINES` trên mặt phẳng bản đồ trống `#000000`:
- **Biên giới Quốc gia (`buildNationalBorderLines`)**: Đường **nét liền trắng sáng**, tách bạch hoàn toàn ranh giới các cường quốc và nước trung lập.
- **Biên giới Phân vùng (`buildRegionBorderLines`)**: Đường **nét đứt xám**, phân chia các **region** bên trong mỗi quốc gia.
- **Dấu hiệu Địa hình tối giản (`buildMountainChevrons`)**: Chỉ vẽ các ký hiệu `^` rời cho dãy núi, giữ phần còn lại trống sạch.
- **Mũi tên Hành quân 3D (`buildGroundMotionLines`) & Đường bay (`buildSkyOverlayLines`)**: Vẽ đường bao phạm vi di chuyển, cung parabol đạn đạo/tên lửa, **mũi tên chuyển động 3D (`>>>` + đầu mũi tên)** theo đúng đường đi thực tế khi rê chuột chọn đích, và vòng góc `360°` quanh đơn vị đang chọn.
- **Lưới tọa độ Battleship (`[G]`)**: Mặc định **OFF** (`showGrid = false`) giúp map hoàn toàn thông thoáng; bật/tắt tức thì bằng phím `G`.

#### Layer 4 — `hudCanvasOverlay` & Pipeline `.glb` (`WW.GLBLoader` + `WW.HangarPreviewRenderer`)
- **Overlay HUD 2D chiếu theo Camera 3D**:
  - Thước tọa độ Battleship (`A..DH`, `01..56`), Tên quốc gia & Thủ đô (`★`).
  - **Tên Region chiến lược** hiển thị tự động trong dải zoom vừa và cận cảnh (`distance: 4.5 .. 34`).
  - **Nhãn đơn vị & HP bar** tự động ẩn/hiện theo ngưỡng zoom để tránh đè chữ khi nhìn toàn cầu.
  - **Huy hiệu `MP cost/max`** ngay tại đầu mũi tên hành quân khi người chơi rê chuột chỉ đường đi.
- **Nạp mô hình `.glb` (`js/render/glbLoader.js`)**: Trình phân tích glTF 2.0 binary thuần JavaScript (0 thư viện ngoài, tương thích `file://`), hỗ trợ nạp trực tiếp các file `.glb` xuất ra từ **`ztryfu/mytripo_public`** hoặc **`microsoft/TRELLIS.2`** (Y-up, căn giữa, tính lại flat facet normals sắc cạnh) thông qua **`[H] 3D HANGAR`** (`WW.HangarPreviewRenderer`).

### 3.2. Fallback An toàn
Nếu môi trường trình duyệt không hỗ trợ WebGL (`getContext('webgl') === null`), tự động chuyển sang **Canvas 2D Isometric ASCII Fallback Renderer** để game vẫn chơi được đầy đủ tính năng.

---

## 4. Thiết kế UI/UX & Trải nghiệm Điều khiển

### 4.1. Triết lý "Terminal War-Room"
- **Nền `#000000` hoàn toàn**, hộp thoại sử dụng viền mảnh `1px solid #FFFFFF` (hoặc `#555555` cho panel phụ), tiêu đề khung vẽ theo phong cách ASCII box-drawing (`┌── TACTICAL INSPECTOR ──┐`).
- **Tương tác đảo ngược màu (Invert Hover)**: Nút bấm bình thường chữ trắng nền đen; khi rê chuột hoặc đang active sẽ đảo sang chữ đen nền trắng cực kỳ sắc nét và dễ nhận diện.
- **Không dùng gradient màu mè, không dùng bo tròn kiểu app mobile**.

### 4.2. Bố cục Màn hình (HUD Topology)
1. **Màn hình Thiết lập (Title / Setup Screen)**:
   - Banner ASCII nghệ thuật lớn `WORLD WAR`.
   - Chọn **1 trong 9 Cường quốc** (hiển thị thủ đô, ngân sách khởi đầu, thành phố chính và đồng minh/đối thủ mặc định).
   - Chọn **Độ khó AI** (`Easy`, `Normal`, `Hard`, `Very Hard`, `Brutal`).
   - Chọn **Kịch bản khởi đầu**: `Flashpoint (1920)` (khai chiến ngay với khối đối địch theo thực tế địa chính trị) hoặc `Cold Tension` (hòa bình căng thẳng, tự leo thang).
   - Chọn **Ngôn ngữ** (`English`, `简体中文`, `Tiếng Việt`).
   - Nút `START CAMPAIGN`, `CONTINUE SAVED GAME` (nếu có dữ liệu lưu), `MULTIPLAYER (CLOUDFLARE)`.
2. **Thanh Điều khiển Trên cùng (Top Command Bar)**:
   - `[JAN 1920 // TURN 001]` — Ngày tháng hiện tại.
   - `[$ 2,500 (+$620/mo)]` — Ngân sách duy nhất và thu nhập ròng mỗi tháng (hover xem chi tiết Thuế thành phố - Bảo trì quân đội).
   - `[NATION: USA]` — Quốc gia đang điều khiển.
   - Các nút mở nhanh: `[TECH (T)]`, `[DIPLOMACY (P)]`, `[STATS (I)]`, `[3D HANGAR (H)]`, `[MULTIPLAYER (M)]`, `[SETTINGS (O)]`, `[HELP (?)]`.
   - Nút lớn bên phải: **`[ NEXT TURN >> ] (SPACE)`**.
3. **Bảng Thanh tra Chiến thuật (Bottom-Left Inspector)**:
   - Khi chọn ô bất kỳ: Tọa độ Battleship (`X19`), Chủ sở hữu, Địa hình, Độ cao, Hệ số tiêu hao di chuyển, Công trình (cùng nút `UPGRADE CITY`, `RECRUIT`, `BUILD STRUCTURE`, `ARM/LAUNCH NUKE`).
   - Khi chọn đơn vị quân: Loại quân, HP, ATK/DEF, Range, Move còn lại, danh sách nút hành động theo ngữ cảnh (`MOVE`, `ATTACK`, `BUILD`, `CARRIER DECK`, `LOAD/AIRDROP`, `CRUISE MISSILE`, `NUKE STRIKE`, `CANCEL`).
4. **Nhật ký Chiến sự & Điều khiển Góc nhìn (Bottom-Right)**:
   - Hiển thị 5–6 dòng thông báo chiến sự/ngoại giao mới nhất theo thời gian thực.
   - Thanh công cụ góc nhìn & mô hình nhanh: `[GRID: OFF/ON (G)]`, `[ASCII: FINE/STD/COARSE]`, `[3D ZOOM (Z)]`, `[SPIN 360° (V)]`, `[SFX: ON/OFF]`, `[RESET CAM (R)]`.
   - Thanh điều khiển **360° Unit Inspector** trên panel đơn vị: nút `ZOOM 3D [Z]`, nút `SPIN 360° [V]` và thanh trượt góc `0°..360°` xoay trực tiếp hướng mô hình đơn vị theo thời gian thực.

### 4.3. Hệ thống Phím tắt & Tương tác Tác chiến (Hotkeys)
- `W / A / S / D` hoặc `Arrow Keys`: Di chuyển camera mượt quanh bản đồ thế giới (tốc độ tự co giãn theo mức zoom, hỗ trợ Deep Zoom tới `distance = 2.6`).
- `Mouse Wheel`: Zoom in / Zoom out bản đồ 3D (`2.6 .. 96.0`) — từ toàn cầu đến cận cảnh chi tiết mô hình xe tăng, lính, tàu chiến, tàu ngầm và công trình trong từng region.
- `Q / E` hoặc `Giữ chuột phải + Kéo`: Xoay góc nhìn 3D (Orbit Yaw/Pitch).
- `Hover + Left Click / Right Click`: Khi chọn đơn vị có tầm di chuyển, **rê chuột** tự động vẽ vòng bao tầm di chuyển + **mũi tên chuyển động 3D (`>>>` + đầu mũi tên + nhãn `MP cost/max`)** đi vòng theo đường đi thực tế (Dijkstra); **Left Click** hoặc **Right Click** trực tiếp vào ô trong tầm để hành quân mượt qua từng waypoint, hoặc kích hoạt tấn công/đổ bộ/xây dựng.
- `Z`: Cận cảnh 3D đơn vị đang chọn (`distance = 4.2`). `V`: Bật/tắt tự quay 360° cho đơn vị đang chọn. `H`: Mở cửa sổ **`3D HANGAR`** (xem xoay 360° toàn bộ 11 đơn vị/6 công trình và nạp file `.glb`).
- `Space`: Qua Turn (chỉ kích hoạt khi không có modal nào đang mở).
- `G`: Bật/tắt lưới Battleship (mặc định **OFF** để bản đồ sạch). `R`: Reset camera về thủ đô. `Esc`: Hủy lệnh / Đóng modal.

---

## 5. Thiết kế Bản đồ Thế giới (World Map & Battleship Grid)

### 5.1. Thông số Hệ tọa độ
- **Kích thước lưới**: `GRID_W = 112` cột × `GRID_H = 56` hàng = **6,272 ô**.
- **Quy ước đặt tên Battleship**:
  - Cột `0..25` -> `A..Z`; cột `26..51` -> `AA..AZ`; ... cột `104..111` -> `DA..DH`.
  - Hàng `0..55` -> `01..56`. Ví dụ tọa độ ô `(22, 17)` hiển thị là **`W18`**.
- **Nối vòng Thái Bình Dương (Horizontal Cylindrical Wrap)**: Cột `111` (`DH`) thông trực tiếp sang cột `0` (`A`). Máy bay, tàu biển và tên lửa từ Hoa Kỳ/Nhật Bản/Australia có thể vượt Thái Bình Dương sang bờ kia theo khoảng cách ngắn nhất thực tế.

### 5.2. Danh sách 9 Cường quốc Chơi được (Playable Major Powers)
| Mã | Tên Quốc gia | Thủ đô (hiển thị trên map) | Thành phố Khởi đầu Phụ | Ngân sách Bắt đầu | Đặc trưng Địa chiến lược |
|---|---|---|---|---|---|
| `USA` | Hoa Kỳ (United States) | **Washington D.C.** | New York, Chicago, Los Angeles, Seattle | `$2,600` | Kinh tế mạnh nhất, hai bờ Đại Tây Dương & Thái Bình Dương, hải quân tàu sân bay hùng hậu |
| `CAN` | Canada | **Ottawa** | Toronto, Vancouver, Montreal | `$2,000` | Lãnh thổ Bắc Mỹ rộng lớn, giáp Hoa Kỳ đồng minh tuyệt đối, nguồn thuế ổn định |
| `GBR` | Vương quốc Anh (United Kingdom) | **London** | Manchester, Glasgow | `$2,200` | Cường quốc hải quân đảo quốc, phòng thủ eo biển tốt, đồng minh chặt với Mỹ/Canada/Úc |
| `DEU` | Đức (Germany) | **Berlin** | Munich, Hamburg | `$2,200` | Trung tâm công nghiệp châu Âu, lục quân thiết giáp & pháo binh tinh nhuệ |
| `FRA` | Pháp (France) | **Paris** | Lyon, Marseille | `$2,100` | Lãnh thổ Tây Âu chiến lược, tiếp giáp Địa Trung Hải & Đại Tây Dương |
| `RUS` | Nga (Russia) | **Moscow** | St. Petersburg, Novosibirsk, Vladivostok | `$2,400` | Lãnh thổ lục địa Á-Âu khổng lồ kéo dài tới Thái Bình Dương, lực lượng lục quân & tên lửa mạnh |
| `CHN` | Trung Quốc (China) | **Beijing** | Shanghai, Guangzhou, Chongqing | `$2,400` | Dân số & tiềm lực mở rộng thành phố vượt trội, lục quân đông đảo, giáp Nga & nhiều nước châu Á |
| `JPN` | Nhật Bản (Japan) | **Tokyo** | Osaka, Sapporo | `$2,100` | Đảo quốc công nghệ cao, hải quân tàu sân bay – khu trục và không quân mạnh tại Thái Bình Dương |
| `AUS` | Australia | **Canberra** | Sydney, Melbourne, Perth | `$2,000` | Lục địa biệt lập Nam Bán Cầu, giàu tài nguyên mở rộng dễ sang Đông Nam Á & Thái Bình Dương |

### 5.3. Các Quốc gia Trung lập có Biên giới & Thủ đô Riêng (~30 nước)
Mỗi quốc gia trung lập đều có đường biên giới rõ ràng trên bản đồ 3D, có **1 Thành phố Thủ đô có tên & tọa độ cụ thể**, và lực lượng đồn trú nhẹ (`1 Infantry` bảo vệ thủ đô):
- **Châu Mỹ**: Mexico (`Mexico City`), Brazil (`Brasilia`), Argentina (`Buenos Aires`), Colombia (`Bogota`), Peru (`Lima`), Cuba (`Havana`), Greenland (`Nuuk`).
- **Châu Âu**: Spain (`Madrid`), Italy (`Rome`), Poland (`Warsaw`), Ukraine (`Kyiv`), Norway (`Oslo`), Sweden (`Stockholm`), Finland (`Helsinki`), Turkey (`Ankara`).
- **Trung Đông & Châu Phi**: Egypt (`Cairo`), Saudi Arabia (`Riyadh`), Iran (`Tehran`), Algeria (`Algiers`), Nigeria (`Abuja`), Ethiopia (`Addis Ababa`), South Africa (`Pretoria`).
- **Châu Á & Châu Đại Dương**: India (`New Delhi`), Kazakhstan (`Astana`), Mongolia (`Ulaanbaatar`), South Korea (`Seoul`), Vietnam (`Hanoi`), Thailand (`Bangkok`), Indonesia (`Jakarta`), Philippines (`Manila`), New Zealand (`Wellington`).

### 5.4. Địa hình, Phân vùng (Regions) & Mặt phẳng Bản đồ Trống (v0.2.0)
- **Mặt phẳng sạch `#000000` (`elevation = 0.0`)**: Toàn bộ mặt đất lục địa và đại dương được giữ trống phẳng hoàn toàn (không rải ký tự địa hình nền) nhằm làm nổi bật tuyệt đối các mô hình quân đoàn 3D, công trình và mũi tên hành quân.
- **Biên giới 2 cấp rõ ràng**:
  - **Biên giới Quốc gia (National Borders)**: Vẽ bằng đường **nét liền** màu trắng sáng (`#FFFFFF`), giúp nhận diện ranh giới giữa các cường quốc và nước trung lập từ mọi độ cao zoom.
  - **Biên giới Phân vùng (Region Borders)**: Mỗi quốc gia được chia bằng thuật toán Voronoi thành các vùng chiến lược có tên riêng (`WW.COUNTRY_REGIONS` — vd: `USA: 8 regions`, `RUS: 6`, `CHN: 6`, `CAN: 5`, `AUS: 4`, `GBR/DEU/FRA/JPN: 3`, cùng các nước trung lập lớn). Ranh giới nội bộ giữa các region vẽ bằng đường **nét đứt** màu xám dịu (`#707070`) và hiện tên region khi zoom vừa/gần (`distance: 4.5 .. 34`).
- **Thông số địa hình & di chuyển (MP)**:
  - `OCEAN`: Đại dương, tàu chiến & tàu ngầm hoạt động (tàu ngầm hiển thị lặn nông dưới mặt nước); bộ binh lên/xuống bờ qua cảng hoặc bờ biển.
  - `PLAINS`: Đồng bằng thuận lợi di chuyển (`1 MP`).
  - `FOREST`: Rừng rậm (`1 MP`, thưởng `+15% DEF`).
  - `DESERT`: Sa mạc (`1 MP`).
  - `TUNDRA`: Vùng hàn đới (`1 MP` trên đất mình, `+1` khi qua trung lập).
  - `MOUNTAIN`: Dãy núi lớn (Rockies, Andes, Alps, Himalayas, Ural...) — tốn `2 MP`, thưởng `+30% DEF`, chỉ đánh dấu bằng ký tự/đường gãy `^` tối giản (thay cho khối chóp 3D) để không che khuất đơn vị quân.

---

## 6. Cơ chế Game Cốt lõi (Core Gameplay Mechanics)

### 6.1. Chu trình Thời gian & Turn-Based
- Ván chơi bắt đầu từ **`JAN 1920` (Turn 1)**.
- Mỗi lần nhấn **`NEXT TURN`**, game chuyển sang **tháng tiếp theo** (`FEB 1920` → ... → `DEC 1920` → `JAN 1921`).
- Thứ tự thực thi mỗi Turn:
  1. Thu thuế toàn bộ thành phố kiểm soát được (`+$`) và trừ chi phí duy trì quân đội/công trình (`-$`).
  2. Hồi phục `movementLeft`, reset `hasAttacked` cho toàn bộ đơn vị, hồi nhẹ HP (`+10%`) cho quân đóng trên thành phố/căn cứ đồng minh.
  3. Cập nhật cooldown tên lửa/hạt nhân & độ sẵn sàng của tàu sân bay.
  4. Người chơi thực hiện các lệnh (di chuyển, xây dựng, nâng cấp, nghiên cứu, tuyển quân, không kích, ngoại giao, phóng tên lửa).
  5. Khi nhấn `NEXT TURN`: Lần lượt các AI Cường quốc còn sống thực hiện lượt đi -> Đánh giá ngoại giao tháng -> Ghi nhận thống kê -> Tăng tháng/năm -> Kiểm tra điều kiện Thắng/Thua.

### 6.2. Quy tắc Di chuyển & Trở ngại trên Lãnh thổ Trung lập
- Trên **lãnh thổ thuộc quyền sở hữu của mình** (`tile.owner === unit.owner`): Đi theo chi phí địa hình chuẩn (`PLAINS/FOREST/DESERT = 1 MP`, `MOUNTAIN = 2 MP`).
- Trên **lãnh thổ nước trung lập hoặc không phải của mình** (`tile.owner !== unit.owner` và không đang có chiến tranh chặn): Đơn vị bộ binh/thiết giáp/pháo binh **tùy ý đi xuyên qua**, nhưng **bị cộng thêm trở ngại di chuyển (`+1 MP` mỗi ô)**, làm quãng đường đi mỗi turn ngắn lại rõ rệt (tối thiểu vẫn đi được ít nhất 1 ô nếu đủ `MP` ban đầu).
- **Quá giang đường biển (Naval Embarkation)**: Đơn vị bộ binh ở ô bờ biển có thể bước xuống ô biển liền kề (trở thành tàu vận tải tạm `embarked = true` với `DEF` giảm `50%` và tốc độ `2 MP/ô` trên biển) để đổ bộ vào đất liền khác; hoặc đi bằng **Máy bay chở quân (`TRANSPORT_PLANE`)** để nhảy dù thần tốc!

### 6.3. Cơ chế Chiếm Thủ đô & Thôn tính Toàn bộ Quốc gia
- Chỉ các đơn vị chiếm đóng trên bộ (`INFANTRY`, `TANK`) mới có thể bước vào và **chiếm giữ Thành phố Thủ đô** (sau khi triệt hạ lực lượng phòng thủ trên ô thủ đô hoặc đưa HP thủ đô về `<= 30%` / bỏ trống).
- **Ngay khoảnh khắc chiếm thành phố Thủ đô của một quốc gia** (dù là nước trung lập hay một trong 9 cường quốc):
  - **100% lãnh thổ, toàn bộ thành phố phụ, cảng, sân bay, trại lính và trung tâm nghiên cứu của quốc gia đó lập tức đổi chủ sang người chơi vừa chiếm đóng!**
  - Nếu là một cường quốc đối địch, cường quốc đó bị tuyên bố **BỊ TIÊU DIỆT (ELIMINATED)** khỏi bản đồ; toàn bộ đơn vị còn sót của họ tan rã.
  - Nếu người chơi mất Thủ đô của chính mình vào tay đối thủ → **THUA CUỘC (DEFEAT)**.
  - Nếu toàn bộ các cường quốc đang ở trạng thái đối địch / toàn bộ các cường quốc khác đều bị tiêu diệt → **CHIẾN THẮNG (VICTORY)**.

### 6.4. Cơ chế Battleship Fog-of-War & Tàng hình Tàu ngầm
- **Tàu ngầm (`SUBMARINE`)** có thuộc tính `stealthed = true`: kẻ địch không nhìn thấy tàu ngầm trên bản đồ trừ khi:
  - Có `DESTROYER` (tầm sonar `4`), `SUBMARINE` (`3`), hoặc `CRUISER` (`2`) đứng trong bán kính phát hiện; HOẶC
  - Tàu ngầm vừa khai hỏa ngư lôi/tên lửa trong turn trước (`revealedTurns > 0`).
- Người chơi có thể bắn **Tên lửa hành trình / Tên lửa hạt nhân / Oanh tạc chiến lược** vào bất kỳ tọa độ Battleship nào trong tầm bắn, tái hiện cảm giác truy lùng và tập kích tọa độ của Battleship.

---

## 7. Hệ thống Ngoại giao & Địa chính trị (Diplomacy & Geopolitics)

### 7.1. Ma trận Quan hệ Gốc 9×9 (Phản ánh sát thực tế địa chính trị)
Thang điểm từ `-100` (Thù địch tuyệt đối) đến `+100` (Đồng minh chiến lược). Ngưỡng trạng thái:
- `>= +70`: **ALLIED (Đồng minh)** — Không thể tấn công nhau; AI gần như **0% khả năng tuyên chiến** với đồng minh; hỗ trợ bảo vệ khi đồng minh bị xâm lược.
- `+25 .. +69`: **FRIENDLY (Thân thiện)** — Xu hướng hợp tác, rất hiếm xảy ra xung đột.
- `-24 .. +24`: **NEUTRAL (Trung lập)**.
- `-69 .. -25`: **HOSTILE (Thù địch)** — Căng thẳng cao, dễ bùng phát chiến tranh.
- `<= -70` hoặc đã tuyên chiến: **WAR (Đang chiến tranh)**.

**Bảng điểm quan hệ mặc định (`RELATIONS_BASE`)**:
| | USA | CAN | GBR | DEU | FRA | RUS | CHN | JPN | AUS |
|---|---|---|---|---|---|---|---|---|---|
| **USA** | — | +95 | +95 | +78 | +80 | -78 | -68 | +84 | +90 |
| **CAN** | +95 | — | +92 | +74 | +80 | -62 | -48 | +72 | +88 |
| **GBR** | +95 | +92 | — | +78 | +82 | -72 | -48 | +74 | +92 |
| **DEU** | +78 | +74 | +78 | — | +86 | -58 | -32 | +65 | +70 |
| **FRA** | +80 | +80 | +82 | +86 | — | -56 | -35 | +64 | +72 |
| **RUS** | -78 | -62 | -72 | -58 | -56 | — | +72 | -62 | -54 |
| **CHN** | -68 | -48 | -48 | -32 | -35 | +72 | — | -66 | -54 |
| **JPN** | +84 | +72 | +74 | +65 | +64 | -62 | -66 | — | +76 |
| **AUS** | +90 | +88 | +92 | +70 | +72 | -54 | -54 | +76 | — |

### 7.2. Quy tắc Biến động Ngoại giao
- Nếu người chơi chủ động tấn công đồng minh có quan hệ `>= +60`, uy tín sụt giảm mạnh (toàn bộ các nước thân thiện trừ mạnh quan hệ).
- Trong chế độ khởi đầu mặc định **`Flashpoint (1920)`**: dựa vào quan hệ thấp nhất (`< -55`), chiến tranh bùng phát sẵn ở Turn 1 giữa hai cực đối địch (ví dụ khối Mỹ-Anh-Nhật vs Nga-Trung) để người chơi trải nghiệm ngay từ turn đầu; trong **`Cold Tension`**, tất cả bắt đầu ở hòa bình và AI leo thang dựa trên ma trận quan hệ và mở rộng biên giới.

---

## 8. Thiết kế Đơn vị Quân sự & Vũ khí (Units & Weapons)

### 8.1. Bảng 11 Đơn vị Quân sự Toàn diện
| Loại Đơn vị | Mã | Miền | Giá (`$`) | Bảo trì/tháng | HP | ATK | DEF | Move | Range | Nơi Tuyển | Khả năng Đặc biệt |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Bộ binh (`INFANTRY`)** | `INF` | Bộ | `150` | `15` | `100` | `28` | `26` | `3` | `1` | Barracks/City | **Chiếm Thủ đô**, đổ bộ biển, nhảy dù từ Transport Plane |
| **Pháo binh (`ARTILLERY`)** | `ART` | Bộ | `320` | `30` | `85` | `46` | `14` | `2` | `3` | Barracks | Bắn tầm xa không bị phản công từ cự ly 2-3, `+50%` vs Công trình |
| **Tăng thiết giáp (`TANK`)** | `TNK` | Bộ | `450` | `45` | `140` | `54` | `42` | `4` | `1` | Barracks | **Chiếm Thủ đô**, cơ động cao, mạnh vs Bộ binh (`+35%`) |
| **Tiêm kích (`FIGHTER`)** | `FTR` | Không | `420` | `40` | `95` | `44` | `34` | `7` | `2` | Airbase / **Carrier** | Thống trị không phận (`+80%` vs Máy bay), có thể đậu trên Tàu sân bay |
| **Máy bay ném bom (`BOMBER`)** | `BMB` | Không | `680` | `65` | `120` | `68` | `22` | `6` | `2` | Airbase / **Carrier** | Phá hủy công trình & thành phố (`+65%`), có thể mang Bom hạt nhân khi mở khóa |
| **Máy bay chở quân (`TRANSPORT_PLANE`)** | `TRP` | Không | `380` | `30` | `105` | `12` | `20` | `7` | `1` | Airbase | **Chở Bộ binh/Pháo & Thả dù (Airdrop)** xuyên biên giới/đại dương |
| **Tàu khu trục (`DESTROYER`)** | `DD` | Biển | `440` | `40` | `135` | `42` | `34` | `6` | `2` | Harbor | **Săn tàu ngầm** (`Sonar Range 4`, `+100% DMG vs Submarine`) |
| **Tuần dương hạm (`CRUISER`)** | `CA` | Biển | `680` | `60` | `180` | `58` | `46` | `5` | `3` | Harbor | Hạm đa năng, `Sonar 2`, mang **Tên lửa hành trình** sau khi nghiên cứu |
| **Thiết giáp hạm (`BATTLESHIP`)** | `BB` | Biển | `980` | `90` | `250` | `84` | `66` | `4` | `4` | Harbor | Pháo hạm chủ lực (`4` ô), nghiền nát hạm đội & thành phố ven biển |
| **Tàu sân bay (`CARRIER`)** | `CV` | Biển | `1200` | `110` | `230` | `28` | `44` | `4` | `2` | Harbor | **Trang bị trực tiếp máy bay trên boong (`3` slot, nâng lên `5` slot với Tech `Super Carriers`)** |
| **Tàu ngầm (`SUBMARINE`)** | `SUB` | Biển | `720` | `65` | `125` | `62` | `24` | `5` | `2` | Harbor | **Tàng hình (`Stealth`)**, phóng Ngư lôi, **Tên lửa hành trình**, **Tên lửa hạt nhân (SLBM)** |

### 8.2. Cơ chế Không vận (Airborne) & Tàu sân bay (Carrier Air Wing)
- **Tàu sân bay (`CARRIER`)**: Có thuộc tính `embarkedAircraft: []` và `aircraftCapacity: 3` (tăng lên `5` sau công nghệ `SUPER_CARRIERS`). Người chơi bấm nút `CARRIER DECK` để:
  1. **Mua & trang bị thêm máy bay** (`FIGHTER` / `BOMBER`) ngay trên boong tàu sân bay (trừ tiền `$`).
  2. **Xuất kích (`LAUNCH AIRCRAFT`)** máy bay từ tàu sân bay đến ô mục tiêu trên biển/đất liền.
  3. **Hạ cánh (`LAND ON CARRIER`)** khi máy bay bay tới ô tàu sân bay còn chỗ trống.
- **Máy bay chở quân (`TRANSPORT_PLANE`)**: Ở ô có `INFANTRY` (hoặc ô liền kề), bấm `LOAD UNIT` để đưa quân lên khoang -> bay tới vùng địch/trung lập -> bấm `AIRDROP` để thả đơn vị xuống ô đất liền trống hợp lệ!

### 8.3. Vũ khí Chiến lược: Tên lửa Hành trình & Hạt nhân
- **Tên lửa hành trình (`Cruise Missile`)**: Phóng từ `SUBMARINE` hoặc `CRUISER` sau khi nghiên cứu `CRUISE_MISSILES`. Tầm bắn `6` ô (xuyên qua mọi địa hình), gây `75–95 DMG` chính xác vào quân/công trình mà không chịu phản pháo.
- **Vũ khí hạt nhân (`Nuclear Warhead`)**: Mở khóa bởi nhánh `ATOMIC_PHYSICS` -> `NUCLEAR_WEAPONS`.
  - Có thể nạp đạn lên **Silo hạt nhân (`NUCLEAR_SILO`)** (tầm bắn `14` ô, tăng thành **Toàn cầu** khi có `ICBM_GUIDANCE`), **Tàu ngầm (`SUBMARINE`)** (tầm `8` ô), hoặc **Máy bay ném bom (`BOMBER`)** (tầm `4` ô).
  - Vụ nổ hạt nhân ảnh hưởng **bán kính 2 ô** (`r = 0`: `220 DMG`, `r = 1`: `130 DMG`, `r = 2`: `70 DMG`), phá hủy công trình phụ, làm giảm `50%` dân số & cấp độ thành phố, đồng thời tạo **đám mây nấm ASCII 3D** hùng vĩ trên bản đồ!

### 8.4. Công thức Tính Sát thương Chiến đấu
$$\text{Damage} = \text{ATK}_{\text{eff}} \times \left(\frac{\text{HP}_{\text{atk}}}{\text{MaxHP}_{\text{atk}}} \times 0.4 + 0.6\right) \times \text{DomainMod} \times \frac{100}{100 + \text{DEF}_{\text{eff}} \times \text{TerrainDefMod}}$$
- Nếu `distance <= defender.range` và mục tiêu còn sống sau đòn đánh, mục tiêu **phản công** với hệ số `0.55 × Damage`. Pháo binh, Thiết giáp hạm, Tên lửa và Không kích ngoài tầm phòng không đối thủ không bị phản công bộ binh.

---

## 9. Thiết kế Công trình, Kinh tế (`$`) & Cây Công nghệ

### 9.1. Quy tắc Nguồn Tài nguyên Duy nhất (`$`)
- **Tiền (`$`)** là tài nguyên duy nhất trong game, hiển thị rõ ở góc trên màn hình cùng tốc độ tăng trưởng ròng mỗi tháng (`+$X/mo`).
- **Mọi công trình chỉ được xây dựng trên các ô đất mà quốc gia mình đang kiểm soát (`tile.owner === playerNationId`)**.

### 9.2. Bảng 6 Loại Công trình
| Công trình | Mã | Giá (`$`) | Điều kiện Xây | Chức năng & Tác động Kinh tế / Quân sự |
|---|---|---|---|---|
| **Thành phố (`CITY`)** | `CITY` | `650` | Ô đất mình sở hữu chưa có công trình | Sinh thuế mỗi tháng dựa theo **Dân số (`population`)** & **Cấp độ (`1..5`)**. Có nút **Mở rộng Thành phố (`UPGRADE`)** làm tăng dân số & nhân đôi thu nhập thuế qua các cấp! |
| **Trại lính (`BARRACKS`)** | `BARRACKS` | `400` | Ô đất mình sở hữu | Tuyển dụng `INFANTRY`, `ARTILLERY`, `TANK` |
| **Quân cảng (`HARBOR`)** | `HARBOR` | `500` | Ô **ven biển** (`isCoastal`) mình sở hữu | Đóng toàn bộ chiến hạm (`DESTROYER`, `CRUISER`, `BATTLESHIP`, `CARRIER`, `SUBMARINE`) và thả xuống vùng biển kề |
| **Sân bay Quân sự (`AIRBASE`)** | `AIRBASE` | `550` | Ô đất mình sở hữu | Sản xuất `FIGHTER`, `BOMBER`, `TRANSPORT_PLANE` |
| **Trung tâm Nghiên cứu (`TECH_CENTER`)** | `TECH_CENTER` | `700` | Ô đất mình sở hữu | Giảm `-10%` chi phí nghiên cứu (tối đa `-30%`), **bắt buộc phải có ít nhất 1 trung tâm để mở khóa Atomic Physics & Nuclear Weapons** |
| **Silo Hạt nhân (`NUCLEAR_SILO`)** | `NUCLEAR_SILO` | `1500` | Ô đất mình sở hữu + Tech `NUCLEAR_WEAPONS` | Cho phép chế tạo và phóng Tên lửa hạt nhân tầm xa (`14` ô, hoặc toàn cầu với `ICBM_GUIDANCE`) |

### 9.3. Cây Công nghệ 5 Nhánh (15 Công nghệ)
1. **Kinh tế (`ECONOMY`)**:
   - `TAX_REFORM` (`$600`): `+15%` thuế thành phố.
   - `INDUSTRIALIZATION` (`$1,100`, cần Tax Reform): `+25%` thuế, `-10%` giá xây công trình.
   - `METROPOLITAN_PLANNING` (`$1,800`, cần Industrialization): `+35%` tốc độ tăng dân số & thuế.
2. **Lục quân (`LAND`)**:
   - `HEAVY_ARTILLERY` (`$700`): `+1` tầm bắn Pháo binh, `+20%` ATK Pháo.
   - `ARMORED_BLITZ` (`$1,100`, cần Heavy Artillery): `+25%` HP/ATK Tăng thiết giáp, `+1` Move.
   - `AIRBORNE_DOCTRINE` (`$1,200`): `+1` sức chứa Máy bay chở quân, `+2` Move.
3. **Hải quân (`NAVAL`)**:
   - `SONAR_NETWORK` (`$650`): `+2` tầm phát hiện Sonar, `+20%` sát thương diệt Tàu ngầm.
   - `SUPER_CARRIERS` (`$1,300`, cần Sonar Network): **`+2` chỗ chứa máy bay trên mọi Tàu sân bay (3 → 5)**, `+15%` HP hạm đội.
   - `CRUISE_MISSILES` (`$1,400`, cần Sonar Network): Mở khóa phóng **Tên lửa hành trình** trên Tàu ngầm & Tuần dương.
4. **Không quân (`AIR`)**:
   - `AERODYNAMICS` (`$800`): `+2` tầm bay Không quân, `+15%` ATK Không quân.
   - `STRATEGIC_BOMBING` (`$1,300`, cần Aerodynamics): `+35%` ATK Máy bay ném bom vs Công trình & Bộ binh.
5. **Chiến lược & Hạt nhân (`STRATEGIC`)**:
   - `RADAR_INTELLIGENCE` (`$750`): `+2` tầm quét phát hiện quanh Thành phố & Sân bay.
   - `ATOMIC_PHYSICS` (`$1,500`, cần Radar + >= 1 `TECH_CENTER`): Mở đường tới vũ khí nguyên tử.
   - `NUCLEAR_WEAPONS` (`$2,500`, cần Atomic Physics + `TECH_CENTER`): Mở khóa xây **`NUCLEAR_SILO`** & nạp **Đầu đạn hạt nhân** lên Silo / Tàu ngầm / Ném bom.
   - `ICBM_GUIDANCE` (`$2,200`, cần Nuclear Weapons): Nâng tầm bắn `NUCLEAR_SILO` lên **toàn bản đồ thế giới**.

---

## 10. Database, Quản lý Dữ liệu & Thống kê

### 10.1. Schema `GameState` (Chuẩn hóa JSON để Save/Load & Đồng bộ Mạng)
```json
{
  "version": "0.1.0",
  "seed": 19200101,
  "turn": 1,
  "year": 1920,
  "month": 1,
  "playerNationId": "USA",
  "difficulty": "NORMAL",
  "startMode": "FLASHPOINT",
  "status": "PLAYING",
  "winnerId": null,
  "nextEntityId": 1001,
  "tiles": [
    {
      "x": 22, "y": 17, "coord": "W18",
      "terrain": "PLAINS", "elevation": 0.45,
      "isLand": true, "isCoastal": true,
      "owner": "USA", "originalCountry": "USA", "isCapital": true
    }
  ],
  "countries": {
    "USA": {
      "id": "USA", "playable": true, "alive": true,
      "capitalCoord": { "x": 22, "y": 17 },
      "money": 2600, "lastIncome": 620, "lastUpkeep": 280,
      "techs": ["TAX_REFORM"],
      "stats": { "unitsBuilt": 4, "unitsLost": 0, "enemiesDestroyed": 1, "nukesLaunched": 0, "citiesCaptured": 0 }
    }
  },
  "diplomacy": {
    "USA|GBR": { "score": 95, "status": "ALLIED" },
    "USA|CHN": { "score": -68, "status": "WAR" }
  },
  "buildings": {
    "b_1": { "id": "b_1", "type": "CITY", "isCapital": true, "name": "Washington D.C.", "owner": "USA", "x": 22, "y": 17, "hp": 300, "maxHp": 300, "level": 2, "population": 180, "nukes": 0, "recruitedThisTurn": false }
  },
  "units": {
    "u_1": {
      "id": "u_1", "type": "CARRIER", "owner": "USA", "x": 24, "y": 19,
      "hp": 230, "maxHp": 230, "moveLeft": 4, "hasAttacked": false,
      "embarked": false, "stealthed": false, "nukes": 0, "cruiseReady": false,
      "aircraftCapacity": 3, "embarkedAircraft": [ { "id": "u_101", "type": "FIGHTER", "hp": 95, "maxHp": 95 } ],
      "cargoUnit": null
    }
  },
  "combatLog": [],
  "statsHistory": []
}
```

### 10.2. Lưu trữ & Xuất nhập Dữ liệu
- Auto-save tự động vào `localStorage['ww_autosave_v1']` mỗi khi kết thúc turn hoặc lưu thủ công.
- Hỗ trợ nút **Export Save (.json)** và **Import Save (.json)** trong phần Settings để người chơi sao lưu hoặc chuyển máy.
- Module **Thống kê (`Stats & Intelligence Modal`)** theo dõi trực quan theo thời gian thực: Bảng xếp hạng 9 Cường quốc (Số tỉnh kiểm soát, Số thành phố, Thu nhập ròng/tháng, Quy mô quân lực, Tiến độ công nghệ, Số vụ phóng hạt nhân) cùng biểu đồ ASCII so sánh cán cân lực lượng.

---

## 11. Thuật toán Cốt lõi (Algorithms)

### 11.1. Tìm đường Dijkstra & Xử lý Nối vòng Thái Bình Dương
- Khoảng cách theo trục ngang luôn tính qua vòng tròn:
  `dx = Math.min(Math.abs(x1 - x2), GRID_W - Math.abs(x1 - x2))`.
- Mọi tọa độ `nx` đi qua biên trái/phải đều được wrap: `nx = ((x % GRID_W) + GRID_W) % GRID_W`.
- Chi phí di chuyển bước từ `A -> B`:
  - Bộ binh/Thiết giáp trên đất mình: `terrainCost(B)`.
  - Trên đất nước khác (`B.owner !== unit.owner` và `B.isLand`): **`terrainCost(B) + 1`** (thể hiện trở ngại hậu cần & tiếp tế khi hành quân qua lãnh thổ nước ngoài/trung lập).
  - Bộ binh xuống biển từ bờ: bước lên nước `cost = 2` (đánh dấu trạng thái hải vận).

### 11.2. Thuật toán Raycast Picking 3D -> Ô Lưới Chính xác
- Chuyển tọa độ chuột `(clientX, clientY)` thành NDC `[-1, 1]`.
- Nhân nghịch đảo ma trận `ViewProjection` (`invVP`) để lấy tia `(rayOrigin, rayDir)` trong không gian 3D.
- Tính giao điểm tia với mặt phẳng `y = 0.45` (mặt lục địa) và `y = 0.0` (mặt biển), kiểm tra ô gần nhất chứa công trình/đơn vị theo độ cao `elevation` để đảm bảo click vào tháp cao hoặc tàu chiến ở góc nghiêng vẫn bắt trúng ô chính xác!

### 11.3. AI 5 Cấp độ (`Easy`, `Normal`, `Hard`, `Very Hard`, `Brutal`)
| Cấp độ | Hệ số Thu nhập | Tần suất Nâng cấp & Tech | Tư duy Tác chiến & Dùng Hạt nhân |
|---|---|---|---|
| **Easy** | `0.85x` | Chậm, ít tối ưu | Đánh đơn lẻ, không săn tàu ngầm chủ động, không phóng hạt nhân |
| **Normal** | `1.00x` | Cân bằng | Bảo vệ thủ đô, tấn công mục tiêu hợp lý, đánh chiếm trung lập gần |
| **Hard** | `1.20x` | Ưu tiên Tech Center sớm | Phối hợp tàu sân bay + không kích, biết săn tàu ngầm, dùng tên lửa hành trình |
| **Very Hard** | `1.45x` | Tối ưu hóa kinh tế & chuỗi Tech | Đổ bộ đường biển/nhảy dù có mục tiêu, biết phóng hạt nhân vào cụm quân lớn |
| **Brutal** | `1.75x` | Tập trung tối đa tốc độ công nghiệp | Áp lực liên tục nhiều mặt trận, ưu tiên công nghệ hạt nhân & ICBM nhanh nhất |

---

## 12. Phương án Kết nối Multiplayer (Cloudflare Workers + Durable Objects)

### 12.1. Kiến trúc Room Code (`WW-XXXX`)
Để sau này mở rộng chơi nhiều người cùng lúc qua mã phòng mà không cần thuê server VPS cố định:
- **Backend mục tiêu**: **Cloudflare Worker** định tuyến theo đường dẫn `/room/:code` tới một **Cloudflare Durable Object** riêng cho mỗi phòng chơi.
- **Luồng kết nối**:
  1. Host bấm `CREATE ROOM` -> Worker sinh mã phòng `WW-7K9M`, khởi tạo Durable Object giữ trạng thái phòng (`seed`, `players`, `actionsLog`).
  2. Người chơi khác nhập mã `WW-7K9M` -> Mở kết nối **WebSocket (`wss://.../room/WW-7K9M`)** tới đúng Durable Object đó.
  3. Cả phòng chọn cường quốc khác nhau (các nước còn lại do AI đảm nhận hoặc để trống).
  4. Mỗi hành động của người chơi gửi gói tin JSON qua `WW.NetworkAdapter.sendAction(action)` -> Durable Object xác thực đúng lượt (`turnOwner`) -> broadcast tới tất cả client -> mọi máy chạy cùng một `ActionDispatcher.dispatch()` deterministic.
  5. Dùng **State Hash** ở cuối mỗi turn để phát hiện sai lệch đồng bộ (desync); nếu có thành viên mất mạng, Durable Object giữ slot 120s cho reconnect hoặc chuyển tạm sang AI điều khiển.

### 12.2. Chuẩn bị sẵn trong Code hiện tại (`js/engine/networkStub.js`)
- `WW.ActionDispatcher` tách biệt hoàn toàn với DOM và AI.
- `WW.NetworkAdapter` đã định nghĩa đủ interface `createRoom()`, `joinRoom(code)`, `sendAction(action)`, `disconnect()` và giao diện **Multiplayer Lobby** cho phép tạo/copy mã phòng preview ngay trong client.

---

## 13. Quản lý Phiên bản (`versions/`), Lộ trình Phát triển & Hướng dẫn Tiếp nối

### 13.1. Quy ước thư mục `versions/`
- Thư mục gốc `fun/self-made/world-war/` **luôn chứa phiên bản chạy hiện tại mới nhất** (mở `index.html` là chơi ngay).
- Mỗi khi hoàn tất một phiên bản ổn định, toàn bộ mã nguồn của phiên bản đó được lưu vào `versions/<version-name>/` kèm `CHANGELOG.md` nội bộ và ghi tóm tắt + link tham chiếu vào `versions/change-log.md`.

### 13.2. Lộ trình Phát triển (Milestones)
- **`v0.1.0-alpha-foundation` (Hoàn thành)**:
  - Nền tảng 3D ASCII WebGL Renderer, camera `WASD` + Scroll Zoom + `Q/E` Orbit.
  - Bản đồ thế giới `112×56` nối vòng Thái Bình Dương, 9 Cường quốc + ~30 Nước trung lập với thủ đô & biên giới 3D.
  - Đầy đủ 11 đơn vị quân, 6 công trình, 15 công nghệ (gồm Tàu sân bay chở máy bay, Máy bay chở quân thả dù, Tàu ngầm tàng hình, Tên lửa hành trình, Tên lửa & Silo Hạt nhân).
  - Kinh tế `$`, Thuế thành phố mở rộng, Ngoại giao 9×9 thực tế, AI 5 cấp độ, đa ngôn ngữ `EN / 简体中文 / VI`.
- **`v0.2.0-tactical-3d-ascii` (Hiện tại — Hoàn chỉnh để chơi ngay)**:
  - Bản đồ nền đen thuần `#000000` không nhiễu nền: tách biệt rõ **Biên giới quốc gia nét liền** và **Biên giới phân vùng (Region) nét đứt** có tên vùng chiến lược riêng cho từng quốc gia, hỗ trợ Deep Zoom cận cảnh (`2.6 .. 96.0`).
  - Nâng cấp Renderer 3D ASCII **Dual-FBO (Lit + View-Normal/Depth)** dùng bộ lọc biên có hướng Sobel (`- | / \`), 5-tap sub-cell coverage và atlas `1024×256` (16 mức mật độ) kết hợp hình khối lofted 3D đa bộ phận và quay mượt **360°** (`[Z]`, `[V]`, thanh góc `0..360°`).
  - Bổ sung **`WW.GLBLoader`** hỗ trợ nạp file `.glb` chuẩn glTF 2.0 (tương thích pipeline `ztryfu/mytripo_public` / `microsoft/TRELLIS.2`) và cửa sổ **`[H] 3D HANGAR`**.
  - Hiển thị đường bao tầm di chuyển và **mũi tên chuyển động 3D trực tiếp (`>>>` + đầu mũi tên + chi phí MP)** khi hover, cùng chuyển động mượt qua từng chặng và **WebAudio SFX chuyên biệt từng loại đơn vị** (di chuyển, khai hỏa, tiêu diệt, tổn thất).
- **`v0.2.5-tactical-depth` (Kế tiếp)**:
  - Fog-of-War trực quan đầy đủ theo tầm nhìn radar/sonar từng ô (Che phủ vùng chưa thám sát bằng ký tự ASCII nhiễu radar).
  - Thêm bảng quản lý chi tiết từng thành phố & biểu đồ lịch sử kinh tế/dân số theo năm.
  - Thêm các kịch bản lịch sử tùy chọn (1920, 1939, 1950, Modern Flashpoint).
- **`v0.3.0-cloudflare-multiplayer`**:
  - Triển khai thư mục `worker/` chứa Cloudflare Worker + Durable Object script thực tế (`wrangler.toml`) để deploy 1 lệnh kết nối 2–9 người chơi qua WebSocket Room Code.
- **`v1.0.0-polish-campaign`**:
  - Chuỗi sự kiện lịch sử ngẫu nhiên (Hiệp ước, Khủng hoảng kinh tế, Chạy đua vũ trang), hiệu ứng thời tiết ASCII (bão biển, mùa đông Nga), tối ưu hiệu năng nâng cao & thành tựu.

### 13.3. Handoff Guide — Quy tắc Bất biến dành cho Các Mô hình / Lập trình viên Tiếp theo
Nếu bạn là một AI Agent hoặc dev tiếp quản dự án ở các phiên sau, hãy tuân thủ 6 nguyên tắc sau để không làm hỏng game:
1. **Không dùng `<script type="module">` hay `fetch()`**: Giữ 100% tương thích `file://` với global namespace `window.WW`.
2. **Bảo toàn thẩm mỹ video tham chiếu**: Nền `#000000`, UI & 3D render bằng ASCII trắng/xám và đường kẻ trắng sắc nét (`ig_ztryfu_Df_JH2FhK_G_001_video.mp4`).
3. **Mọi thay đổi State bắt buộc đi qua `WW.ActionDispatcher`**: Không sửa trực tiếp `state.units` hay `state.countries` từ UI event handler, để giữ tương thích Multiplayer Cloudflare.
4. **Cập nhật đủ 3 ngôn ngữ (`en`, `zh-CN`, `vi`)**: Khi thêm key mới vào `js/core/i18n.js`, kiểm tra đủ cả 3 bộ từ điển.
5. **Thử nghiệm trước khi chốt version**: Chạy kiểm tra cú pháp & logic engine, sau đó lưu snapshot vào `versions/<tên-version>/` và cập nhật `versions/change-log.md`.
6. **Không chạm vào các file gốc bên ngoài `fun/self-made/world-war/`** và giữ nguyên `ig_ztryfu_Df_JH2FhK_G_001_video.mp4`.
