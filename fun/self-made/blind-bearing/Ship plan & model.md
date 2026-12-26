# Ship Plan & Model

## Bảng 1: 12 biến thể UFN \+ Không quân hạm

- **UFN (mô phỏng Hải quân Mỹ — US Navy):** Blue-Water Supercarrier \+ Mạng cảm biến \+ Ô phòng không Aegis \+ Tàu ngầm hạt nhân êm.  
- **Điểm mạnh:** Tầm không kích/CAP/trinh sát đường không xa nhất (176 km, recon 52 km), lá chắn Aegis rộng (44 km), tàu ngầm siêu êm (sig 0.32), săn ngầm sonar xa (64 km), tốc độ biển khơi nhanh (54–74 km/h).  
- **Điểm yếu:** Giáp mặt nước mỏng hơn, ít bệ tên lửa hành trình trải rộng hơn CRN → thua nếu để CRN bắn loạt áp đảo (salvo saturation) hoặc mất tuần dương Aegis sớm.

| Mã trong game | Lớp | Nguyên mẫu ngoài đời gợi ý tìm `.glb` | Vũ khí hiện tại | Gợi ý nâng cấp/đặc trưng hóa | Vai trò & cách chơi |
| --- | --- | --- | --- | --- | --- |
| `UFN_SUPERCARRIER_CV` | `CV` (6 khoang) | USS Gerald R. Ford (CVN-78) / Nimitz-class (CVN-68) | `CARRIER_AIR` (176 km), `CARRIER_CAP` (166 km), `LIGHT_CANNON` | Bom dẫn đường JDAM/LRASM, tiêm kích tàng hình F-35C, E-2D tăng tầm nhìn | Chủ lực tầm xa; né vùng CAP/SSGN địch |
| `UFN_ESCORT_CV` | `CV` (6 khoang) | America-class LHA-6 ("Lightning Carrier") / Wasp-class LHD | `CARRIER_AIR` (150 km), `CARRIER_CAP` (140 km), `NAVAL_CANNON` | Phi đội F-35B STOVL + trực thăng săn ngầm MH-60R | Sân bay tiền phương radar rộng (`86 km`) |
| `UFN_DREADNOUGHT_BB` | `BB` (5 khoang) | Iowa-class (BB-61 / USS Missouri refit 1980s) hoặc Montana-class (BB-67) | `HEAVY_BROADSIDE` (42 km), `NAVAL_CANNON` | Pháo 16-inch Mk 7 + đạn dẫn đường chính xác | Thiết giáp hạm đỡ đạn & nghiền nát cự ly gần-trung |
| `UFN_FAST_BB` | `BB` (5 khoang) | Iowa-class Fast BB / concept CG(X) Railgun | `HEAVY_BROADSIDE` (48 km), `NAVAL_CANNON` | Pháo nòng dài / Railgun xuyên đảo nhẹ | Bám tốc độ cao (`61 km/h`), out-range tàu địch |
| `UFN_AEGIS_CA` | `CA` (4 khoang) | Ticonderoga-class (CG-47 / CG-73) | `NAVAL_CANNON`, `DEPTH_MISSILE` (`aegis 44 km`) | SM-6/SM-2 đánh chặn tên lửa & máy bay, Phalanx CIWS | "Chiếc ô" bảo vệ CV/BB trước loạt tên lửa CRN |
| `UFN_STRIKE_CA` | `CA` (4 khoang) | Zumwalt-class (DDG-1000, 15.600t tàng hình) hoặc Des Moines-class (CA-134) | `NAVAL_CANNON`, `TORPEDO` (radar `96 km / 112°`) | Pháo AGS 155mm + CPS hypersonic, giảm RCS | Tuần dương trinh sát sâu & đánh sườn bằng ngư lôi |
| `UFN_DDG_MISSILE` | `DD` (3 khoang) | Arleigh Burke-class Flight III (DDG-125) | `CRUISE_MISSILE` (450 km), `NAVAL_CANNON` | Tomahawk Block V / NSM, sonar vòm khá (`44 km`) | Ngựa thồ đa nhiệm, bắn tên lửa chính xác toàn bản đồ |
| `UFN_ASW_DD` | `DD` (3 khoang) | Spruance-class (DD-963) / Constellation-class (FFG-62) / Burke Flight IIA | `DEPTH_MISSILE`, `NAVAL_CANNON` (sonar `64 km`) | VL-ASROC + trực thăng thả phao sonar | Thợ săn tàu ngầm số 1 game (`sonar 64 km`) |
| `UFN_RECON_FSG` | `FSG` (2 khoang) | Independence-class LCS (3 thân tàng hình) | `LIGHT_CANNON`, `TORPEDO` (`74 km/h`, `sig 0.52`) | MQ-8 trinh sát, NSM nhẹ | Chim mồi tốc độ cao soi mục tiêu cho tên lửa |
| `UFN_TORP_FSG` | `FSG` (2 khoang) | Freedom-class LCS / Pegasus-class PHM / Cyclone-class | `TORPEDO`, `LIGHT_CANNON` (`67 km/h`) | Ống phóng ngư lôi hạng nặng/Harpoon | Đánh úp qua eo đảo nhưng dễ chết 1 hit (2 khoang) |
| `UFN_ATTACK_SS` | `SS` (3 khoang) | Seawolf-class (SSN-21) / Virginia-class Block V (SSN-774) | `SILENT_TORPEDO` (48 km), `SEA_MINE` (`sig 0.32`) | Mk 48 ADCAP tĩnh âm tuyệt đối | Sát thủ tàu ngầm & rải mìn khóa eo biển |
| `UFN_SSGN_MISSILE` | `SS` (3 khoang) | Ohio-class SSGN (SSGN-726) | `CRUISE_MISSILE` (450 km), `SILENT_TORPEDO`, `SEA_MINE` | 154 ống VLS Tomahawk phóng ngầm ẩn vị trí | Pháo đài tên lửa vô hình dưới đáy đại dương |
| Không quân UFN | `AIR` | F-35C Lightning II / F/A-18E/F Super Hornet | Cường kích + CAP hiện chung 1 mẫu | Thêm E-2D Hawkeye (AEW&C soi xa) & EA-18G Growler (gây nhiễu radar) | Áp chế bầu trời & trinh sát sâu |

## Bảng 2: 12 biến thể CRN \+ Không quân hạm

- **CRN (mô phỏng Hải quân Trung Quốc — PLAN):** A2/AD Chống tiếp cận \+ Hỏa lực tên lửa VLS dày đặc \+ Radar sóng mét tầm xa \+ Phục kích ven đảo.  
- **Điểm mạnh:** Nhiều lớp tàu mang tên lửa tầm toàn bản đồ (`CRN_MISSILE_BB`, `CRN_RENHAI_CA`, `CRN_DDG_MISSILE`, `CRN_SSGN_MISSILE`), radar quét xa nhất (98 km / 114°), giáp dày (`CRN_BASTION_BB` giáp 98, `CRN_SKIJUMP_CV` giáp 78), corvette/tàu ngầm phục kích eo biển rất khó chịu.  
- **Điểm yếu:** Tầm với tàu sân bay ngắn hơn (đặc biệt bản nhảy cầu 150 km), ô phòng không hẹp hơn (40 km), `CRN_RENHAI_CA` không có vũ khí chống ngầm nên bắt buộc phải có `CRN_ASW_DD` hộ tống.

| Mã trong game | Lớp | Nguyên mẫu ngoài đời gợi ý tìm `.glb` | Vũ khí hiện tại | Gợi ý nâng cấp/đặc trưng hóa | Vai trò & cách chơi |
| --- | --- | --- | --- | --- | --- |
| `CRN_EMALS_CV` | `CV` (6 khoang) | Type 003 Fujian (CV-18) | `CARRIER_AIR` (170 km), `CARRIER_CAP` (160 km), `LIGHT_CANNON` | Máy phóng EMALS, J-35 / J-15T + tên lửa YJ-12 | Tàu sân bay hiện đại nhất CRN, giáp tốt (`74`) |
| `CRN_SKIJUMP_CV` | `CV` (6 khoang) | Type 002 Shandong (CV-17) / Type 001 Liaoning (CV-16) | `CARRIER_AIR` (150 km), `CARRIER_CAP` (140 km), `NAVAL_CANNON` | J-15 + phòng thủ gần dày đặc, giáp `78` | Bệ phóng máy bay bọc thép giữ tuyến đầu |
| `CRN_BASTION_BB` | `BB` (5 khoang) | Sovetsky Soyuz / Project 24 Heavy Battleship | `HEAVY_BROADSIDE` (42 km), `NAVAL_CANNON` | Đai giáp dày nhất game (`98`), pháo hạng nặng | Pháo đài chặn eo biển, cực khó đánh chìm bằng pháo |
| `CRN_MISSILE_BB` | `BB` (5 khoang) | Kirov-class Battlecruiser (Project 1144) / concept Arsenal VLS Ship | `HEAVY_BROADSIDE` (46 km), `CRUISE_MISSILE` (450 km) | DF-21D/YJ-21 bội siêu thanh + pháo hạng nặng | Hiếm: vừa đấu pháo vừa phóng tên lửa toàn bản đồ |
| `CRN_RENHAI_CA` | `CA` (4 khoang) | Type 055 Renhai-class (Nanchang 101) | `CRUISE_MISSILE` (450 km), `NAVAL_CANNON` (`aegis 40 km`) | 112 ống VLS (YJ-18/YJ-21 + HHQ-9B) | Chủ lực tấn công + phòng không (0 ASW → cần DD kèm!) |
| `CRN_RADAR_CA` | `CA` (4 khoang) | Type 055 Command / Slava-class (Project 1164) | `NAVAL_CANNON`, `DEPTH_MISSILE` (radar `98 km / 114°`) | Radar sóng mét chống tàng hình phá `sig` UFN | "Mắt thần" xa nhất game, bóc trần mục tiêu sau đảo |
| `CRN_DDG_MISSILE` | `DD` (3 khoang) | Type 052D / 052DL Luyang III | `CRUISE_MISSILE` (450 km), `NAVAL_CANNON` | Tên lửa chống hạm siêu thanh YJ-18 | Phối hợp bắn loạt (saturation) làm quá tải Aegis UFN |
| `CRN_ASW_DD` | `DD` (3 khoang) | Type 054B / Type 054A Jiangkai II (hoặc 052C ASW) | `DEPTH_MISSILE`, `TORPEDO`, `NAVAL_CANNON` (sonar `62 km`) | 3 vũ khí (ASW + ngư lôi + pháo) | Bảo mẫu bắt buộc cho `CRN_RENHAI_CA` trước tàu ngầm UFN |
| `CRN_MISSILE_FSG` | `FSG` (2 khoang) | Type 022 Houbei-class (2 thân tàng hình) | `TORPEDO`, `LIGHT_CANNON` (`67 km/h`, `sig 0.56`) | Tên lửa chống hạm C-803/YJ-83 đánh nhanh rút gọn | Sói biển ven đảo đánh úp sau đám mây mù |
| `CRN_RECON_FSG` | `FSG` (2 khoang) | Type 056A Jiangdao-class Corvette | `LIGHT_CANNON`, `TORPEDO` (`70 km/h`, sonar `36 km`) | Sonar kéo nhẹ + radar dẫn đường | Trinh sát ven bờ & phát hiện sớm tàu ngầm |
| `CRN_ATTACK_SS` | `SS` (3 khoang) | Type 039A/B/C Yuan-class (AIP) | `SILENT_TORPEDO` (48 km), `SEA_MINE` (giáp `38`) | Động cơ AIP chạy siêu êm ở vùng biển nông | Nằm vùng phục kích ở eo biển hẹp |
| `CRN_SSGN_MISSILE` | `SS` (3 khoang) | Type 093B Shang III-class (VLS SSGN) | `CRUISE_MISSILE` (450 km), `SILENT_TORPEDO`, `SEA_MINE` | YJ-18 VLS phóng ngầm, giáp tàu ngầm cao nhất (`42`) | Bệ phóng tàng hình sống sót cao nhất |
| Không quân CRN | `AIR` | J-35 (tàng hình hạm) / J-15T Flying Shark | Cường kích + CAP hiện chung 1 mẫu | Thêm KJ-600 (AEW&C) & J-15D (gây nhiễu) | Bảo vệ không phận & tung đòn tập kích tên lửa YJ-12 |

