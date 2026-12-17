# External Audio Assets (`assets/audio/`)

Thư mục lưu toàn bộ file âm thanh (`.mp3`, `.ogg`, `.wav`) của **BLIND BEARING**.  
Mọi đường dẫn đăng ký trong [`js/data/assetManifest.js`](../../js/data/assetManifest.js) sẽ được ưu tiên phát trực tiếp qua `HTMLAudioElement`; các slot đang để `null` sẽ tự động dùng bộ tổng hợp WebAudio (0-asset, không lỗi `404`).

## Cấu trúc thư mục

- `bgm/menu/` — Nhạc nền ngoài Menu chính / Fleet Builder (khuyến nghị `menu_theme.mp3` hoặc `.ogg`, vòng lặp).
- `bgm/battle/` — Nhạc nền khi đang vào trận (khuyến nghị `battle_tension.mp3` hoặc `.ogg`).
- `sfx/` — Âm thanh hiệu ứng chiến đấu & cảm biến:
  - `cannon.wav` / `.mp3` — Tiếng pháo hạm hạng nặng & pháo hải quân
  - `missile.wav` — Tiếng phóng tên lửa hành trình & tên lửa chống ngầm
  - `torpedo.wav` — Tiếng phóng ngư lôi ngầm
  - `mine.wav` — Tiếng thả thủy lôi & nổ thủy lôi (`mine_blast.wav`)
  - `airstrike.wav` — Tiếng phi đội tàu sân bay cất cánh/không kích
  - `aegis.wav` — Tiếng đánh chặn phòng không Aegis CIWS/SAM
  - `radar.wav` / `sonar.wav` / `satellite.wav` — Âm thanh quét radar định hướng, sonar ping, vệ tinh trinh sát
  - `explosion.wav` / `sink.wav` — Tiếng nổ trúng khoang tàu & chìm tàu
  - `engine.wav` / `click.wav` — Tiếng máy tàu & thao tác nút CIC
