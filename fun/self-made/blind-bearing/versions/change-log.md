# BLIND BEARING — Master Change Log (`versions/change-log.md`)

> Nhật ký tổng hợp các phiên bản của **BLIND BEARING** (Hardcore Turn-Based Naval Tactical Strategy).  
> Thư mục chạy chính: [../index.html](../index.html)  
> Tài liệu thiết kế tổng thể: [../20261217 General Plan.md](../20261217%20General%20Plan.md)

---

## [v0.1.0-milestone1-3d-ocean] — 2026-12-17

- **Folder snapshot:** [`v0.1.0-milestone1-3d-ocean/`](./v0.1.0-milestone1-3d-ocean/CHANGELOG.md)
- **Mở chạy trực tiếp bản snapshot:** [v0.1.0-milestone1-3d-ocean/index.html](./v0.1.0-milestone1-3d-ocean/index.html)
- **Ghi chú chi tiết:** [v0.1.0-milestone1-3d-ocean/CHANGELOG.md](./v0.1.0-milestone1-3d-ocean/CHANGELOG.md)

### Tóm tắt Milestone 1
- **Xác nhận Kiến trúc Tổng thể ([20261217 General Plan.md](../20261217%20General%20Plan.md))**: Zero-bundler Vanilla JS (`window.BB`), Engine 3D ASCII Dual-FBO từ `world-war`, kiến trúc Cloudflare Worker Durable Object (`BlindBearingRoom`) từ `chess` kèm server-side Fog of War sanitization cho Milestone 4.
- **Bản đồ `100×100` Thủ tục ([mapGenerator.js](./v0.1.0-milestone1-3d-ocean/js/engine/mapGenerator.js))**: Đại dương chia vùng Nam/Bắc, `10–15` quần đảo chi tiết (địa hình, nhà ven biển, hải đăng, bến cảng, trạm radar, cây 3D, đường bộ & xe tuần tra chuyển động), thời tiết `FOG` / `STORM`, kiểm tra `checkLoS`, tia radar bị đảo che `computeOccludedRadarCone`, và tìm đường né đảo A* (`findWaterPath`).
- **6 Lớp Tàu Khớp Rời & Vũ khí 4 Cấp ([ships.js](./v0.1.0-milestone1-3d-ocean/js/data/ships.js), [meshLibrary.js](./v0.1.0-milestone1-3d-ocean/js/render/meshLibrary.js))**: Đầy đủ 6 lớp `BB, CV, CA, DD, FSG, SS` (12 biến thể), chia khoang `BOW / MIDSHIP / STERN` + tháp pháo xoay + anten radar quay + ngọn lửa cháy khoang hư hại 3D ASCII.
- **Dual-Layer Semantic Zoom & Điều khiển ([webglAsciiRenderer.js](./v0.1.0-milestone1-3d-ocean/js/render/webglAsciiRenderer.js), [hudOverlay.js](./v0.1.0-milestone1-3d-ocean/js/render/hudOverlay.js), [inputController.js](./v0.1.0-milestone1-3d-ocean/js/ui/inputController.js))**: Tách biệt hoàn toàn Canvas 3D ASCII và HTML Tactical Nameplates sắc nét; `WASD` + Wheel + Left Select / Right Order + `[Z] [X] [V] [G] [R] [N]`.
