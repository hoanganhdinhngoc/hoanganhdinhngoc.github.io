# Blind Bearing `v0.9.0-grandmaster-ai-audio-deploy` (2026-12-25)

## Thay đổi chính

### 1. Khóa zoom camera khi bố trí đội hình (`DEPLOY`)
- [`js/ui/uiController.js`](./js/ui/uiController.js): Khi `phase === 'DEPLOY'`, click chọn tàu (`selectShip`) giữ nguyên hoàn toàn mức zoom và vị trí camera hiện tại; double-click chỉ pan ngang tới tàu mà không tự kéo zoom vào gần. Khi mới vào `DEPLOY` (chơi đơn, hotseat handoff, hoặc online), camera mở khung bao quát vùng triển khai (`distance = 115.0`, `pitch = 0.86`).

### 2. Đồng bộ xóa `The Duke of Death.mp3` & sửa triệt để lỗi mất nhạc trận đấu
- [`js/data/assetManifest.js`](./js/data/assetManifest.js): Xóa `./sounds/bgm/The Duke of Death.mp3` khỏi danh sách `bgm.battle` (`8` bài `.ogg` thực tế, `44/44` file âm thanh khớp ổ đĩa, `0` file thiếu).
- [`js/core/audio.js`](./js/core/audio.js):
  - Khắc phục nguyên nhân gốc khiến nhạc trận đấu im bặt giữa ván: `startTrackAt()` trước đây không có listener `'error'` và nuốt lỗi `.play().catch()`, dẫn tới khi trúng file bị xóa hoặc lỗi tải/decode tạm thời thì `'ended'` không bao giờ bắn.
  - Bổ sung cơ chế tự bỏ qua bài lỗi (`handleBgmTrackFailure`, giới hạn `consecutiveBgmErrors < playlist.length`), cờ `__bbFailed` chống đếm đôi khi cùng 1 `<audio>` phát cả `'error'` lẫn promise rejection, tách `activeBgmEl = null` trước khi gán `oldEl.src = ''`, phân biệt lỗi autoplay (`NotAllowedError`/`AbortError`) với lỗi file hỏng, cùng phục hồi tự động qua `visibilitychange`, `pointerdown`/`keydown` và `setBgmMode()`.

### 3. Nâng cấp toàn diện AI chiến thuật 5 cấp độ — 100% Zero-Maphacking
- Thêm module mới [`js/engine/aiEngine.js`](./js/engine/aiEngine.js), nạp trước `battleState.js` trong [`index.html`](./index.html) và tích hợp vào [`js/engine/battleState.js`](./js/engine/battleState.js) cùng mô tả 3 ngôn ngữ (`en`/`vi`/`zh-CN`) trong [`js/core/i18n.js`](./js/core/i18n.js).
- **Lựa chọn hạm đội & bố trí bí mật động:** `BB.AI.selectFleetDraft()` tự chọn đội hình 6 tàu hợp lệ theo học thuyết phe (`UFN`/`CRN`), archetype bản đồ (`OPEN`/`CONFINED`/`WEATHER`/`CLASSIC`) và cấp độ khó (không đọc draft người chơi). `BB.AI.deployFleet()` xếp lớp phòng thủ/trinh sát bài bản (`CV` ẩn sau đảo/mây mù, `Aegis CA` che `22–28 km` phía trước, `ASW_DD`/`FSG` giăng lưới tiền tiêu, `SS` lặn hai cánh).
- **Bộ nhớ & Lưới xác suất Bayes `30×30` (10 km/ô):** Chỉ đọc `BB.Sensors.sanitizeStateForSide(state, side)` + `state.aiMemory[side]`; sửa lỗi góc phương vị `bc.bearingDeg` → `bc.angle` (lệch `90°`); tam giác hóa giao điểm các tia phương vị; khuếch đại vùng nghi ngờ tàu ngầm khi tàu ta trúng đòn im lặng (`detectDamageEvents`); và giảm xác suất vùng trống (`markShipNegativeSpace`/`markZoneNegativeSpace` theo bounding-box cục bộ, tốc độ `< 21 ms/lượt`).
- **Chiến thuật phối hợp 6 pha:**
  - `EASY`: Tuần tra cơ bản, ít quét radar, không dùng vệ tinh/né đòn.
  - `NORMAL`: Quét radar luân phiên, thả CAP khi không có mục tiêu gần.
  - `HARD`: Đội hình có `ASW_DD`, dùng vệ tinh, theo dõi `bc.angle`, `focusFire`, bọc lót `Aegis CA`, né đòn & săn tàu ngầm phản ứng khi bị đánh.
  - `VERY_HARD`: Lưới xác suất Bayes, cơ động đa bước, ẩn mây mù, `CARRIER_AIR` thăm dò LKP mới & săn ngầm theo vùng xác suất.
  - `ELITE`: Chia đôi trinh sát lượt 1 (`SATELLITE + CARRIER_CAP`), vị trí `CV` tối ưu (`cvHoldDist = 108 km` bao phủ toàn bộ vùng xuất phát địch), `EMCON` tàu chủ lực, ngoại suy `TMA`, tàu ngầm bắn-rồi-biến + rải thủy lôi phòng thủ, lưới `SONAR` săn ngầm không chồng lấn & hỏa lực 3 đợt (`ASW/ngư lôi/pháo` → `CARRIER_AIR` → `CRUISE_MISSILE`).

### 4. Kết quả kiểm thử giải đấu headless (`124` trận, 0% gian lận)
- `ELITE vs Casual`: **28/30 (93.3%)** — `0` trận thua do bị diệt hết; avg `19.61 ms/lượt`.
- `ELITE vs Sub-Spam (50% tàu ngầm)`: **29/30 (96.7%)** — `0/2` tàu ngầm bị thương đứng im; avg `20.61 ms/lượt`.
- Bậc thang 5 cấp đơn điệu: `ELITE > VERY_HARD` **9/16 (56.3%)**, `VERY_HARD > HARD` **13/16 (81.3%)**, `HARD > NORMAL` **9/16 (56.3%)**, `NORMAL > EASY` **16/16 (100.0%)**.
