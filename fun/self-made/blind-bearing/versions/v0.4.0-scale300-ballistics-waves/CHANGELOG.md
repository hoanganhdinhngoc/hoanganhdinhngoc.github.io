# BLIND BEARING — `v0.4.0-scale300-ballistics-waves` (2026-12-19)

> Snapshot mã nguồn (HTML/CSS/JS — không sao chép các tệp `.glb` / `.wav` / `.ogg` dung lượng lớn).

## Các nâng cấp chính

1. **Chiến trường 300×300 KM, 1 Lượt = 1 Giờ & Đảo nhỏ gọn mở rộng biển**
   - Mở rộng bản đồ từ `80×80 km` lên **`300×300 km`** (`BB.MAP_SIZE = 300`, `BB.UNIT_METERS = 1000`, `BB.TURN_HOURS = 1`).
   - Toàn bộ `16` mẫu bản đồ tỷ lệ lại khoảng cách theo `300×300 km` nhưng giữ bán kính đảo gọn hơn (~`1.20×`), giảm tỷ lệ đất liền (`ARCHIPELAGO_CLASSIC` ~`5.7%`, toàn bộ preset `0%–12.2%`) để hạm đội có biển rộng cơ động.
   - Tối ưu hóa 2 lượt làm mượt Gaussian `600×600` theo dirty bounding box kèm zero-skipping.
   - Nâng far clip plane camera lên `Math.max(780, cam.distance * 3.4)`, cập nhật thước tọa độ `A..KN` / `01..300`, `mapPreview.js` và các nhãn `SATELLITE · 36 KM` / `AIR RECON · 34 KM`.

2. **Thông số tàu & vũ khí thực tế ngoài đời (`km/h` & `km`)**
   - Cập nhật cả `24` biến thể `UFN` & `CRN` theo vận tốc hành trình 1 giờ thực tế (`42–74 km/h`: Supercarrier `56 km/h`, Escort Carrier `54 km/h`, Dreadnought BB `50 km/h`, Fast BB `61 km/h`, Recon Corvette `74 km/h`).
   - Tầm bắn vũ khí thực tế: pháo chính `16-inch` **`42–48 km`**, hải pháo `30 km`, pháo nhẹ `22 km`, ngư lôi hạng nặng `48 km`, không kích tàu sân bay `160 km` (`< 300 km`), tên lửa hành trình `450 km` xuyên bản đồ.

3. **Sửa lỗi chí mạng: Sát thương chỉ tính khi đạn chạm đích thật (Deferred Impact)**
   - Tách `BB.Combat.fireWeapon(..., { deferImpact: true })` và `BB.Combat.resolvePendingImpact()` / `BB.BattleState.commitPendingImpact()`.
   - Máu khoang tàu, trạng thái chìm, khói lửa và log trúng đạn **KHÔNG** thay đổi khi đạn/tên lửa/máy bay đang bay trên không; chỉ trừ máu và bùng cột lửa khói 3D ASCII (`spawnImpactBurst`) đúng khoảnh khắc va chạm thật.
   - Áp dụng mask `playbackHpMasks` cho lượt phản công của AI để tàu đồng minh cũng chỉ giảm HP đúng lúc đạn địch chạm trúng.

4. **Chuyển động tàu chậm rãi chân thực, Sóng biển sống động, Vệt rẽ nước Kelvin & Nút `SPEED` kiểu Total War**
   - Làm mượt đường đi tàu bằng **Chaikin 2 lượt** + nội suy chiều dài cung + nghiêng thân tàu khi bẻ lái (`turnBank`) + vệt rẽ nước **Kelvin V-wake** tự tan sau `5.5s`.
   - Thêm nút **`SPEED: SLOW (1X)` / `SPEED: FAST (3.5X)`** ngay trên thanh trên (`#btn-anim-speed`), phím tắt **`[F]`** và trong tab `CONTROLS` của `CIC Menu` (lưu `localStorage`).
   - Nâng cấp sóng biển thành dải sóng cong trôi theo gió với giao thoa 2 tần số và bọt sóng trắng lấp lánh trên mặt biển đen ASCII.

5. **Quỹ đạo đạn Parabol & Tên lửa cong mượt C2 (hết gãy khúc)**
   - Thống nhất `BB.Math3D.sampleTrajectoryPoint(kind, x1, z1, x2, z2, s)` dùng chung cho đạn 3D đang bay, đường ngắm hover `32` đoạn và quỹ đạo địch bị cắt theo sương mù.

6. **Tự động rút ngắn quãng đường khi click vượt tầm di chuyển**
   - Bổ sung `BB.MapGenerator.findClampedWaterPath`: di chuột hoặc click phải quá tốc độ 1 giờ (hoặc lên đảo) sẽ tự chọn **điểm nước gần nhất nằm trong tầm di chuyển** hướng tới vị trí click, hiển thị đường đi đặc + đoạn kéo dài đứt nét màu vàng và nhãn `(MAX 1H)`.

7. **Playlist nhạc nền Menu (`Iron Radar` luôn phát đầu tiên + Xáo trộn ngẫu nhiên)**
   - Kết nối `6` bản `.wav` trong `sounds/bgm/menu bgm/`, đảm bảo **`Iron Radar.wav`** luôn là bản nhạc mở màn khi vào game, sau đó xáo trộn ngẫu nhiên (Fisher-Yates) không lặp liền kề khi hết chu kỳ, và phát liền mạch giữa `MAIN_MENU -> FLEET_BUILDER -> DEPLOY`.
