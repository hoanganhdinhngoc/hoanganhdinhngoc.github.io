# Blind Bearing — `v0.7.1-ppi-radar-crt-polish`

**Ngày phát hành:** 2026-12-23

## Tổng hợp thay đổi

### 1. Xóa viền màu xanh/cyan ngoài cùng của khung CRT
- **[`js/ui/crtEffect.js`](../../js/ui/crtEffect.js)**: Xóa `<path stroke="rgba(136,255,238,0.22)" .../>` trong `buildCurvedBezelSvg()`, chuyển viền bo 4 góc bezel sang màu đen mờ trung tính (`#000000`, `fill-opacity="0.86"`).
- **[`css/style.css`](../../css/style.css)**: Bỏ `border-radius: 34px` và 2 lớp bóng xanh ngọc (`rgba(4, 28, 34, 0.72)` / `rgba(8, 22, 26, 0.94)`) khỏi `.crt-vignette`, thay bằng vignette đen trung tính; làm dịu `.crt-glass-sheen`.

### 2. Nền SVG PPI Radar Scope trong suốt căn giữa màn hình (Main Menu & Setup)
- **[`index.html`](../../index.html)**: Thêm `<div id="ppi-radar-bg" class="hidden" aria-hidden="true"></div>` ngay trước `#main-menu-backdrop`.
- **[`js/ui/crtEffect.js`](../../js/ui/crtEffect.js)**: Bổ sung `buildPpiRadarSvg()` (100% nền trong suốt xuyên thấy bản đồ ASCII biển phía sau):
  - **Trục chữ thập & đường chéo mờ** (`0°–180°`, `90°–270°`, `45°–225°`, `135°–315°`) + tâm định vị.
  - **5 vòng tròn cự ly đồng tâm** (`r = 88, 176, 264, 352, 440`) kèm nhãn `60`, `120`, `180`, `240` mờ.
  - **72 vạch chia phương vị** mỗi `5°` (major `30°`, medium `10°`, minor `5°`) và 12 nhãn `000`–`330`.
  - **Kim quét quay tròn 5 giây/vòng** (`.ppi-sweep-group`) + vệt lưu quang phosphor **28 lát radial** (`-72°` đến `0°`) giảm độ mờ theo hàm mũ mượt mà, không dùng `feGaussianBlur` để giữ 60fps.
  - **Điểm dội radar (blips) thưa thớt ngẫu nhiên** (tối đa 3 điểm cùng lúc, xuất hiện ngay sau kim quét, nhấp nháy nhẹ rồi tắt trong `2.7–3.6s`). Tự động dừng timer & dọn sạch blip khi vào `DEPLOY`/`BATTLE`/`GAME_OVER`.
- **[`css/style.css`](../../css/style.css)**: Đặt `#ppi-radar-bg` ở `z-index: 56` (nằm trên bản đồ 3D nhưng dưới hộp menu/setup `z-index: 60`), làm trong nhẹ nền backdrop `#main-menu-backdrop`, `#fleet-builder-backdrop`, `#online-backdrop`, `.mm-shell` và `.fb-shell`.

### 3. Bỏ 2 logo phe `UFN` & `CRN` ở Main Menu
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Gỡ 2 thẻ `<img class="mm-crest">` trong `renderMainMenu()`. Logo hai phe chỉ xuất hiện từ màn chọn phe/setup trước trận đấu trở đi (giữ nguyên `<link rel="preload">` để hiển thị tức thì).
- **[`css/style.css`](../../css/style.css)**: Căn giữa `.mm-hero` (`justify-content: center;`).

### 4. Scrollbar đồng bộ phong cách CRT chiến thuật
- **[`css/style.css`](../../css/style.css)**:
  - Thiết kế `::-webkit-scrollbar*` cho Chromium/Opera/Edge/Safari (rãnh `#03070b` có vạch chia thước 4px mờ, thanh kéo xanh cổ vịt viền `#88ffee`, tăng viền `2px` + bóng phosphor khi `body.crt-active`, ẩn nút mũi tên mặc định).
  - Bọc `scrollbar-width` / `scrollbar-color` trong `@supports not selector(::-webkit-scrollbar)` để hỗ trợ Firefox mà không ghi đè Chromium/Opera.
  - Thêm `padding-right: 6px` cho `.map-preset-grid` và `.fb-opp-list`; đổi `.dossier-shell` sang `overflow-y: auto` để cuộn mượt trên màn hình thấp.

### Cập nhật bổ sung (`2026-12-23`)
- **[`js/ui/uiController.js`](../../js/ui/uiController.js)**: Gỡ dòng phụ đề `.mm-subtitle` bên dưới tiêu đề `BLIND BEARING` ở Main Menu.
- **[`js/ui/crtEffect.js`](../../js/ui/crtEffect.js)**: Tăng độ dày toàn bộ nét vẽ SVG của PPI Radar Scope (`axes 2.2`, `origin 2.4`, `inner rings 2.6`, `outer ring 4.2`, `ticks 4.2/2.8/2.0`, `sweep beam 11/4.2`, tăng nhẹ kích thước nhãn và blip).
- **[`css/style.css`](../../css/style.css)**: Phóng to đường kính `.ppi-svg` lên gấp đôi (`min(188vmin, 1800px)` kèm `flex: 0 0 auto;`) để phần trên/dưới tràn trang trí ra ngoài rìa màn hình.

### Cập nhật bổ sung độ mờ & ảnh hưởng CRT trên PPI Radar (`2026-12-23`)
- **[`js/ui/crtEffect.js`](../../js/ui/crtEffect.js)**:
  - Tham số hóa `buildWarpMapDataUrl(rStart, rEnd, radarMode)` và tạo thêm filter riêng `#crt-radar-warp` (`rStart=0.15, rEnd=1.12`, `scale="36"`) để uốn cong mạnh toàn khung PPI Radar theo độ cong bóng đèn CRT mà vẫn giữ `#crt-edge-warp` của hộp thoại UI nguyên vẹn, sắc nét.
  - Bọc `.ppi-svg` trong `.ppi-stage` và tách 2 nhóm SVG: `.ppi-lines-layer` (trục, vòng cự ly, vạch chia, kim quét, vệt lưu quang, blips) và `.ppi-labels-layer` (nhãn góc phương vị & cự ly).
- **[`css/style.css`](../../css/style.css)**:
  - Áp dụng độ mờ phosphor phân tầng: `.ppi-lines-layer` (`blur(2.8px)` ~20%) và `.ppi-labels-layer` (`blur(0.45px)` ~3%).
  - Áp dụng hiệu ứng CRT rõ nét lên `.ppi-stage` khi `body.crt-active`: `url(#crt-radar-warp)`, tách màu RGB rìa (`drop-shadow` đỏ/xanh), glow phosphor, dao động hum điện nguồn (`ppi-crt-hum`), và đồng bộ chớp/lệch khi kích hoạt CRT glitch.
