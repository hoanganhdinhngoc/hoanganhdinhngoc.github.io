# Release v0.2.5-milestone2.5-combat-ops-overhaul (2026-12-17)

Bản phát hành **Milestone 2.5 — Combat & Tactical Operations Overhaul** cho **BLIND BEARING**, giải quyết toàn diện các yêu cầu nâng cấp về **UI Thẻ Tàu Độ Phân Giải Cao (`#fleet-status-panel`)**, **Tách biệt Xoay Radar vs Tháp Pháo**, **Tầng Đáy Biển Tàu Ngầm (`-2.2`)**, **Đạn Đạo 3D Bám Tiếp Tuyến**, **Mây Ellipsoid Chống Che Tàu Đồng Minh**, **16 Preset Bản Đồ + Đường Bờ Marching-Squares Siêu Mượt**, **Không Chiến & Không Kích Tàu Sân Bay (`CARRIER_STRIKE` & `CARRIER_CAP`)**, **Tên Đầy Đủ Không Viết Tắt**, và **Phát Lại Lượt Đối Thủ Chuẩn Sương Mù Chiến Tranh**.

> Mở chạy trực tiếp bản chụp tại [index.html](./index.html) hoặc bản chính tại [../../index.html](../../index.html).  
> Tài liệu thiết kế kiến trúc: [20261217 General Plan.md](../../20261217%20General%20Plan.md)

---

## 1. Các Nâng Cấp & Tính Năng Chính (Milestone 2.5)

1. **Panel HTML Trạng thái Hạm đội Góc Dưới Phải & Fleet Builder Thẻ Ảnh Sắc Nét (`css/style.css`, `js/ui/shipArt.js`, `js/ui/uiController.js`, `assets/images/ships/`, `js/data/assetManifest.js`)**:
   - Hiển thị danh sách toàn bộ chiến hạm theo dạng **HTML Card độ phân giải cao** ở góc dưới phải (`#fleet-status-panel`): ảnh tàu góc trái (`BB.ShipArt` vẽ SVG chi tiết cao hoặc ghi đè bằng file `.jpg`/`.jpeg` đặt trong `assets/images/ships/` qua `assetManifest.js`), chỉ số khoang bị phá hủy + HP tổng, thanh màu phân cấp 5 mức theo máu từng khoang (`hp-full`, `hp-good`, `hp-warn`, `hp-crit`, `hp-dead`), trạng thái khả dụng (`MOVE RDY`, `FIRE RDY`, `SENSOR RDY`, `SUBMERGED`/`SURFACED`), danh sách vũ khí còn đạn.
   - Tàu bị đánh chìm chuyển hoàn toàn sang giao diện xám tối tách biệt (`is-sunk`).
   - Fleet Builder nâng cấp thêm ảnh thu nhỏ, thông số tác chiến, đặc tính nổi bật (`specialKeys`), và nén bố cục chuẩn `1280×720` để vừa khít toàn bộ 12 biến thể và nút `PROCEED TO SECRET DEPLOYMENT >>` không cần cuộn dọc.

2. **Tách Độc lập Hướng Radar vs Hướng Tháp Pháo (`js/ui/uiController.js`, `js/render/webglAsciiRenderer.js`, `js/render/meshLibrary.js`, `js/data/ships.js`)**:
   - Khi kích hoạt chế độ **`RADAR`**, chỉ đĩa radar trên thượng tầng tàu và nón quét radar bám theo con trỏ chuột trên biển — tháp pháo giữ nguyên góc cũ.
   - Khi kích hoạt chế độ **`ATTACK`** với vũ khí có cờ `turreted: true` (pháo hạm, ống phóng ngư lôi nổi), tháp pháo mới quay chậm theo con trỏ chuột kèm tia ngắm vàng hổ phách.

3. **Lớp Đáy Biển Riêng `-2.2` & Trạng thái Nửa Nổi Của Tàu Ngầm (`js/core/constants.js`, `js/render/meshLibrary.js`, `js/render/webglAsciiRenderer.js`)**:
   - Ở trạng thái **`SURFACED`**, thân tàu ngầm `SS` nổi một nửa trên mặt biển (`y = 0`) với phần thân dưới chìm xuống nước.
   - Ở trạng thái **`SUBMERGED`**, tàu ngầm lặn mượt xuống tầng đáy biển **`BB.SUBSURFACE_Y = -2.2`** kèm vòng định vị độ sâu và dây neo thẳng đứng nối lên mặt nước (`surface datum tether`).

4. **Đạn Đạo 3D Bám Quỹ Đạo Sống Động (`js/render/math3d.js`, `js/render/meshLibrary.js`, `js/render/webglAsciiRenderer.js`, `js/engine/combat.js`)**:
   - Xây dựng mô hình lưới 3D riêng biệt cho từng loại hỏa lực: **`SHELL`** (`1800ms`, đạn pháo cầu vồng), **`ROCKET`** (`1800ms`, tên lửa chống ngầm ASW), **`MISSILE`** (`2800ms`, tên lửa hành trình bay cao vượt đảo rồi bổ nhào), **`TORPEDO`** (`3400ms`, ngư lôi lướt ở tầng đáy biển `-2.2` kèm bọt nước ngầm), và **`BOMB`** (bom thả từ máy bay).
   - Mọi đạn đạo xoay chuẩn theo góc yaw/pitch tiếp tuyến quỹ đạo nhờ `BB.Math3D.mat4FromPosYawPitchRoll`.

5. **Mây Mờ Ellipsoid Siêu Mịn & Shader Chống Che Khuất Tàu Đồng Minh (`js/engine/mapGenerator.js`, `js/render/meshLibrary.js`, `js/render/webglAsciiRenderer.js`)**:
   - Chuyển đổi toàn bộ mây/sương mù sang lưới **Ellipsoid nhiều thùy hữu cơ**, xóa bỏ hoàn toàn khối hộp vuông cứng.
   - Trang bị shader GLSL ES 1.00 (`uIsCloudPass`, `uAllyCount`, `uAllyPos[6]`) khử mờ tự động các ô ký tự mây nằm phía trên chiến hạm phe ta (`dist < 7.2` khử sạch, `7.2..14.2` stipple chuyển tiếp mềm, vát mờ rìa góc tới) để người chơi luôn thấy rõ tàu mình bên dưới đám mây.

6. **16 Chế Độ Bản Đồ Thủ Tục & Đường Bờ Đảo Mượt `320×320` (`js/data/mapPresets.js`, `js/engine/mapGenerator.js`, `js/render/meshLibrary.js`)**:
   - Thêm danh sách **`16` Theater Presets** trong `BB.MAP_PRESETS` (từ `ARCHIPELAGO_CLASSIC`, `OPEN_OCEAN` biển trống hoàn toàn, `TWIN_CORNERS` hai đảo khổng lồ ở hai góc cắt ra ngoài mép bản đồ, `COASTAL_SHELF`, `CENTRAL_FORTRESS_VOLCANO`, `ATOL_LAGOON`, v.v.).
   - Bề mặt đảo dùng `320×320` làm mịn Gaussian liên tục + trích xuất bờ biển bằng **Marching-Squares** siêu mượt (`step = 0.5u`), loại bỏ hoàn toàn đường bờ góc cạnh thô; có núi cao, vách đá dựng (`BB.CLIFF_SLOPE = 0.14`) chắn tia Radar/LoS, rừng cây dày đặc, công trình thưa thớt, **không còn xe cộ**.
   - Lọc dây cung nhảy cóc trên các tia quét `cone` (`> 5.5u`) và `fireLos` (`> 4.5u`) để không vạch đường chéo ngang thân đảo khi gặp vách đá.

7. **Phi Đội Không Kích & Tuần Tra Tiêm Kích Tàu Sân Bay (`js/data/ships.js`, `js/engine/combat.js`, `js/render/meshLibrary.js`, `js/render/webglAsciiRenderer.js`)**:
   - Trang bị thêm **`CARRIER_CAP`** (Tuần tra Phòng không — Fighter CAP) bên cạnh **`CARRIER_STRIKE`**.
   - Phi đội máy bay cánh xuôi 3D cất cánh từ boong tàu sân bay, bay đội hình ra vùng mục tiêu, **giao chiến Không-đối-Không (Dogfight kèm vệt đạn tracer)** nếu gặp phi đội `CAP` đối phương bảo vệ vùng trời, bổ nhào ném bom xuống mục tiêu biển, bay lượn trinh sát 1 nhịp rồi bay về hạ cánh lên đường băng tàu sân bay.

8. **Tên Chiến Hạm & Vũ Khí Đầy Đủ Không Viết Tắt (`js/data/ships.js`, `js/core/i18n.js`, `js/engine/battleState.js`)**:
   - Gán tên đầy đủ cho từng chiến hạm theo `BB.SHIP_NAME_POOLS` (`Vanguard`, `Enterprise`, `Ticonderoga`, `Arleigh Burke`, `Visby`, `Seawolf`, v.v.) và diễn giải đầy đủ tên lớp tàu/biến thể/vũ khí trên cả `EN`, `VI`, `简体中文`.

9. **Phát Lại Lượt Đối Phương Theo Sương Mù Chiến Tranh + Chống Đè Nhãn `STRATEGIC` (`js/engine/battleState.js`, `js/engine/sensors.js`, `js/ui/uiController.js`, `js/render/hudOverlay.js`)**:
   - Kết thúc lượt (`END TURN`), mọi hoạt động của Bot nằm trong vùng quan sát (`isPointObservedBySide`) và đoạn quỹ đạo đạn/ngư lôi bay ngang vùng cảm biến đồng minh được phát lại trực quan theo thời gian thực (có nút **`Skip Playback`**), đồng thời giữ lại vệt **`observedTrajectories`** làm manh mối phản pháo lượt sau.
   - Bổ sung giải thuật lưới ứng viên 2D cho nhãn tàu `STRATEGIC` `[X]`, chống chồng chữ nhãn **`ESM BEARING`**, và tăng khoảng hở phải `w - 362` cách xa bảng `#fleet-status-panel`.

---

## 2. Kiểm Chứng Round 2 & File Thay Đổi

- `node --check` toàn bộ file trong `js/` -> **`SYNTAX_OK`**
- Headless Engine Test (`verify_bb_m25.js`) -> **`ALL_M25_HEADLESS_ASSERTIONS_PASSED (16_presets=OK, volcanoPeak=1.55, observedEvents=1)`**
- Kiểm thử trình duyệt thật Chromium (`1280×720`): **`0` Console/Page/WebGL errors**, Fleet Builder không cuộn tràn, `#fleet-status-panel` hiện đủ `6/6` thẻ tàu không cắt xén, tàu ngầm tầng `-2.2` + ngư lôi bay thật rõ nét, nhãn `STRATEGIC` `[X]` tách rời `overlapCount = 0` và chừa khoảng hở phải `maxRight = 918px <= 918px` trước `#fleet-status-panel` (`x=926px`).

### Danh sách File Snapshot v0.2.5-milestone2.5-combat-ops-overhaul
- [index.html](./index.html), [css/style.css](./css/style.css), [js/main.js](./js/main.js)
- Core & Data: [constants.js](./js/core/constants.js), [i18n.js](./js/core/i18n.js), [audio.js](./js/core/audio.js), [assetManifest.js](./js/data/assetManifest.js), [mapPresets.js](./js/data/mapPresets.js), [ships.js](./js/data/ships.js)
- Engine: [mapGenerator.js](./js/engine/mapGenerator.js), [sensors.js](./js/engine/sensors.js), [combat.js](./js/engine/combat.js), [battleState.js](./js/engine/battleState.js)
- Render & UI: [math3d.js](./js/render/math3d.js), [glbLoader.js](./js/render/glbLoader.js), [meshLibrary.js](./js/render/meshLibrary.js), [webglAsciiRenderer.js](./js/render/webglAsciiRenderer.js), [hudOverlay.js](./js/render/hudOverlay.js), [shipArt.js](./js/ui/shipArt.js), [inputController.js](./js/ui/inputController.js), [uiController.js](./js/ui/uiController.js)
- External Assets: [assets/images/README.md](./assets/images/README.md), [assets/audio/README.md](./assets/audio/README.md), [assets/models/README.md](./assets/models/README.md)
