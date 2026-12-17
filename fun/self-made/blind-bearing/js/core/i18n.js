(function (BB) {
  'use strict';

  var STORAGE_KEY = 'bb_lang';
  var currentLang = 'en';
  try {
    var saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'vi' || saved === 'zh-CN') currentLang = saved;
  } catch (e) { /* ignore */ }

  var TRANSLATIONS = {
    en: {
      app_title: 'BLIND BEARING',
      milestone_badge: 'M1 // 3D OCEAN ENGINE',
      seed_label: 'SEED',
      btn_new_map: 'NEW MAP [N]',
      zoom_closeup: 'ZOOM: CLOSE-UP 1/3',
      zoom_tactical: 'ZOOM: TACTICAL MID',
      zoom_strategic: 'ZOOM: STRATEGIC OUT',
      hud_coord_empty: '-- // OPEN SEA',
      btn_arch_spec: 'ARCH / SPEC',
      btn_controls: 'HELP [?]',
      btn_end_turn: 'END TURN [SPACE]',
      panel_fleet: 'TASK FORCE ALPHA (6 SHIPS)',
      panel_inspector: 'TACTICAL INSPECTOR',
      panel_log: 'CIC SENSOR & NAV WIRE',
      lbl_class_variant: 'CLASS / VARIANT',
      lbl_heading_speed: 'HDG // SPD',
      lbl_hull_sections: 'MODULAR HULL (CLICK TO TEST DMG)',
      lbl_weapons: 'WEAPON & RANGE RING PREVIEW',
      lbl_sensors_stance: 'SENSORS & EMCON STANCE',
      lbl_camera_actions: 'CAMERA SEMANTIC ZOOM',
      sec_bow: 'BOW / RDR',
      sec_mid: 'MID / ENG',
      sec_stern: 'STN / WPN',
      sec_state_ok: 'OK',
      sec_state_dmg: 'DMG',
      sec_state_dest: 'OUT',
      btn_radar_on: 'RADAR: ON',
      btn_radar_off: 'RADAR: OFF',
      btn_emcon_on: 'EMCON: SILENT',
      btn_emcon_off: 'EMCON: OPEN',
      btn_sub_down: 'SUBMERGED',
      btn_sub_up: 'SURFACED',
      btn_zoom_close: 'CLOSE-UP 1/3 [Z]',
      btn_spin_360: '360° ORBIT [V]',
      btn_zoom_strategic: 'STRATEGIC [X]',
      btn_grid_on: 'GRID [G]: ON',
      btn_grid_off: 'GRID [G]: OFF',
      btn_ascii_prefix: 'ASCII: ',
      btn_palette_color: 'PALETTE: TACTICAL',
      btn_palette_mono: 'PALETTE: MONO',
      btn_weather_on: 'WEATHER: ON',
      btn_weather_off: 'WEATHER: OFF',
      btn_sfx_on: 'SFX: ON',
      btn_sfx_off: 'SFX: OFF',
      btn_island_cam: 'ISLAND CAM',
      btn_reset_cam: 'FLEET CAM [R]',
      class_cv: 'AIRCRAFT CARRIER',
      class_dd: 'DESTROYER',
      class_ca: 'CRUISER',
      class_bb: 'BATTLESHIP',
      class_fsg: 'CORVETTE',
      class_ss: 'SUBMARINE',
      var_fleet_cv: 'Fleet Carrier',
      var_escort_cv: 'Escort Carrier',
      var_asw_dd: 'ASW Hunter',
      var_ddg_missile: 'Guided-Missile Destroyer',
      var_radar_ca: 'Radar Cruiser',
      var_aegis_ca: 'Aegis / AA Cruiser',
      var_dreadnought_bb: 'Dreadnought',
      var_fast_bb: 'Fast Battleship',
      var_recon_fsg: 'Stealth Recon Corvette',
      var_torp_fsg: 'Torpedo Corvette',
      var_attack_ss: 'Attack Submarine',
      var_ssgn_missile: 'Cruise Missile Sub',
      role_fleet_cv: 'Long-range aerial strike & recon',
      role_escort_cv: 'Fast carrier with enhanced radar',
      role_asw_dd: 'Deep sonar & ASW depth rockets',
      role_ddg_missile: 'Map-wide cruise missile platform',
      role_radar_ca: 'Extended directional radar cone',
      role_aegis_ca: 'AA & Cruise Missile shield umbrella',
      role_dreadnought_bb: 'Heavy armor & broadside devastator',
      role_fast_bb: 'Mobile extended-range capital guns',
      role_recon_fsg: 'Low-RCS high-speed forward scout',
      role_torp_fsg: 'High-speed torpedo ambush raider',
      role_attack_ss: 'Stealth submerged torpedo hunter',
      role_ssgn_missile: 'Covert map-wide missile submarine',
      wpn_cruise: 'CRUISE MISSILE',
      wpn_carrier_air: 'CARRIER AIR WING',
      wpn_heavy_broadside: 'HEAVY BROADSIDE',
      wpn_naval_cannon: 'NAVAL CANNON',
      wpn_light_cannon: 'RAPID DECK GUN',
      wpn_depth_missile: 'ASW DEPTH ROCKET',
      wpn_torpedo: 'TORPEDO SALVO',
      wpn_silent_torpedo: 'SILENT TORPEDO',
      tier_MAP_WIDE: 'MAP-WIDE',
      tier_LONG_AIR: 'LONG AIR',
      tier_MID_ARTILLERY: 'DIRECT/LOS',
      tier_SHORT_TORPEDO: 'SILENT',
      weather_CLEAR: 'CLEAR SKIES',
      weather_FOG: 'DENSE FOG BANK',
      weather_STORM: 'STORM SQUALL',
      terrain_ocean: 'OPEN SEA',
      terrain_island: 'ISLAND TERRAIN',
      badge_wpn_rdy: 'WPN RDY',
      badge_wpn_used: 'WPN USED',
      badge_rdr_rdy: 'RDR ON',
      badge_emcon: 'EMCON',
      badge_sub: 'SUBMERGED',
      badge_eng_dmg: 'ENG DMG',
      badge_rdr_dmg: 'RDR DMG',
      badge_wpn_dmg: 'WPN DMG',
      badge_act_done: 'ACT DONE',
      badge_aegis: 'AEGIS AA',
      badge_target: 'TEST HULK',
      lbl_map_wide: 'MAP-WIDE REACH',
      lbl_occluded: 'ISLAND SHADOW',
      lbl_rmb_sail: 'RMB · SAIL {km}',
      lbl_rmb_aim: 'RMB · AIM TURRETS & RADAR',
      lbl_los_clear: 'LOS CLEAR',
      lbl_los_blocked: 'LOS BLOCKED',
      modal_arch_title: 'ARCHITECTURE & MILESTONE 1 STATUS',
      modal_help_title: 'CIC CONTROLS & SEMANTIC ZOOM GUIDE',
      modal_close: 'CLOSE [ESC]',
      log_boot: 'Map {seed} generated: {islands} islands ({houses} buildings, {trees} trees, {vehicles} road vehicles), {fog} fog banks, {storm} storms.',
      log_select: 'Selected {callsign} ({variant}) at {coord}.',
      log_move: '{callsign} plotting course to {coord} ({km}, avoiding islands).',
      log_aim: '{callsign} slewed turrets & radar cone to bearing {bearing}.',
      log_radar: '{callsign} directional radar {state}.',
      log_emcon: '{callsign} EMCON {state}.',
      log_sub: '{callsign} depth state: {state}.',
      log_section: '{callsign} [{sec}] section set to {state} (check 3D fire & nameplate!).',
      log_turn_reset: 'Sandbox turn {turn} reset — all 6 units refreshed for navigation/sensor testing.',
      help_html: '<div class="help-grid">' +
        '<div><h4>CAMERA & NAVIGATION</h4><ul>' +
        '<li><b>WASD / Arrows</b>: Pan across 100x100 3D ocean</li>' +
        '<li><b>Mouse Wheel</b>: Semantic Zoom (Close-Up 1/3 -> Tactical -> Strategic Nameplates)</li>' +
        '<li><b>Left Drag</b>: Pan Ocean &nbsp;|&nbsp; <b>Right Drag / Q,E</b>: 360° Orbit & Pitch</li>' +
        '<li><b>[Z]</b>: 1/3-Screen Ship Close-Up &nbsp;|&nbsp; <b>[X]</b>: Strategic Overview</li>' +
        '<li><b>[V]</b>: Auto 360° Orbit Ship &nbsp;|&nbsp; <b>[R]</b>: Center on Fleet &nbsp;|&nbsp; <b>[N]</b>: New Map Seed</li>' +
        '</ul></div>' +
        '<div><h4>UNIT SELECTION & SANDBOX ORDERS</h4><ul>' +
        '<li><b>Left-Click</b>: Select ship, island feature, or ocean coordinate ONLY</li>' +
        '<li><b>Right-Click on Water</b>: Sail along A* island-avoiding path</li>' +
        '<li><b>Right-Click on Island / Shift+RMB</b>: Aim rotating turrets & directional radar cone</li>' +
        '<li><b>[1]-[6]</b>: Quick-select Fleet ships &nbsp;|&nbsp; <b>BOW/MID/STN buttons</b>: Test modular 3D fire & nameplate badges</li>' +
        '</ul></div></div>',
      arch_html: '<div class="help-grid">' +
        '<div><h4>ENGINE & ARCHITECTURE CONFIRMED</h4><ul>' +
        '<li><b>Zero-Bundler Core</b>: Classic Vanilla JS (<code>window.BB</code>), compatible with <code>file://</code> & GitHub Pages.</li>' +
        '<li><b>3D ASCII Engine</b>: WebGL1 Dual-FBO (<code>litFBO</code> + <code>normFBO</code>), 1024x512 mipmap atlas, <code>uObjectId</code> 1-cell silhouette cut, Sobel directional edges.</li>' +
        '<li><b>Dual-Layer UI</b>: Canvas ASCII stays pure 3D world; HTML Nameplates & Rulers stay crisp outside ASCII shader.</li>' +
        '<li><b>Cloudflare Blueprint</b>: Durable Object WebSocket room flow + server-sanitized Fog of War planned for Milestone 4.</li>' +
        '</ul></div>' +
        '<div><h4>4-MILESTONE ROADMAP</h4><ul>' +
        '<li><b>[ACTIVE] M1</b>: Procedural 100x100 Ocean, Islands (Houses/Trees/Roads/Vehicles), Weather, Controls & Semantic Zoom.</li>' +
        '<li><b>[NEXT] M2</b>: Fleet Builder, Secret Deployment, Weapon Fire, Directional Radar/Sonar Clues, LKP & Modular Hull Damage.</li>' +
        '<li><b>M3</b>: 5-Tier Fair Tactical AI (Easy -> Elite Bayesian Belief Grid + TMA).</li>' +
        '<li><b>M4</b>: Live Cloudflare Worker PvP Room Code & Invite Link Sync.</li>' +
        '</ul></div></div>'
    },

    vi: {
      app_title: 'BLIND BEARING',
      milestone_badge: 'M1 // ĐẠI DƯƠNG 3D ASCII',
      seed_label: 'MÃ MAP',
      btn_new_map: 'MAP MỚI [N]',
      zoom_closeup: 'ZOOM: CẬN CẢNH 1/3',
      zoom_tactical: 'ZOOM: CHIẾN THUẬT',
      zoom_strategic: 'ZOOM: TOÀN CẢNH',
      hud_coord_empty: '-- // BIỂN KHƠI',
      btn_arch_spec: 'KIẾN TRÚC',
      btn_controls: 'HƯỚNG DẪN [?]',
      btn_end_turn: 'QUA LƯỢT [SPACE]',
      panel_fleet: 'BIÊN ĐỘI ALPHA (6 CHIẾN HẠM)',
      panel_inspector: 'BẢNG CHỈ HUY TÀU',
      panel_log: 'NHẬT KÝ RADAR & HẢI TRÌNH',
      lbl_class_variant: 'LỚP TÀU / BIẾN THỂ',
      lbl_heading_speed: 'HƯỚNG // TỐC ĐỘ',
      lbl_hull_sections: 'KHOANG TÀU (BẤM TEST HỎNG)',
      lbl_weapons: 'VŨ KHÍ & VÒNG TẦM BẮN',
      lbl_sensors_stance: 'CẢM BIẾN & TRẠNG THÁI EMCON',
      lbl_camera_actions: 'CAMERA SEMANTIC ZOOM',
      sec_bow: 'MŨI / RDR',
      sec_mid: 'THÂN / MÁY',
      sec_stern: 'ĐUÔI / SÚNG',
      sec_state_ok: 'TỐT',
      sec_state_dmg: 'HƯ',
      sec_state_dest: 'CHÁY',
      btn_radar_on: 'RADAR: BẬT',
      btn_radar_off: 'RADAR: TẮT',
      btn_emcon_on: 'EMCON: IM LẶNG',
      btn_emcon_off: 'EMCON: MỞ',
      btn_sub_down: 'ĐANG LẶN',
      btn_sub_up: 'NỔI MẶT BIỂN',
      btn_zoom_close: 'CẬN 1/3 MÀN [Z]',
      btn_spin_360: 'XOAY 360° [V]',
      btn_zoom_strategic: 'TOÀN CẢNH [X]',
      btn_grid_on: 'LƯỚI [G]: BẬT',
      btn_grid_off: 'LƯỚI [G]: TẮT',
      btn_ascii_prefix: 'ASCII: ',
      btn_palette_color: 'MÀU: CHIẾN THUẬT',
      btn_palette_mono: 'MÀU: ĐƠN SẮC',
      btn_weather_on: 'THỜI TIẾT: BẬT',
      btn_weather_off: 'THỜI TIẾT: TẮT',
      btn_sfx_on: 'ÂM THANH: BẬT',
      btn_sfx_off: 'ÂM THANH: TẮT',
      btn_island_cam: 'SOI ĐẢO 3D',
      btn_reset_cam: 'VỀ HẠM ĐỘI [R]',
      class_cv: 'TÀU SÂN BAY',
      class_dd: 'KHU TRỤC HẠM',
      class_ca: 'TUẦN DƯƠNG HẠM',
      class_bb: 'THIẾT GIÁP HẠM',
      class_fsg: 'TÀU HỘ VỆ',
      class_ss: 'TÀU NGẦM',
      var_fleet_cv: 'Tàu Sân Bay Hạm Đội',
      var_escort_cv: 'Tàu Sân Bay Hộ Tống',
      var_asw_dd: 'Khu Trục Săn Ngầm',
      var_ddg_missile: 'Khu Trục Tên Lửa',
      var_radar_ca: 'Tuần Dương Radar Xa',
      var_aegis_ca: 'Tuần Dương Aegis / PK',
      var_dreadnought_bb: 'Thiết Giáp Hạm Siêu Giáp',
      var_fast_bb: 'Thiết Giáp Hạm Cao Tốc',
      var_recon_fsg: 'Tàu Hộ Vệ Tàng Hình',
      var_torp_fsg: 'Tàu Hộ Vệ Ngư Lôi',
      var_attack_ss: 'Tàu Ngầm Tấn Công',
      var_ssgn_missile: 'Tàu Ngầm Tên Lửa Hành Trình',
      role_fleet_cv: 'Không kích & trinh sát tầm xa qua đảo',
      role_escort_cv: 'Cơ động cao, radar trinh sát rộng',
      role_asw_dd: 'Sonar sâu & tên lửa chống ngầm',
      role_ddg_missile: 'Tên lửa hành trình tầm toàn bản đồ',
      role_radar_ca: 'Nón radar định hướng cự ly siêu xa',
      role_aegis_ca: 'Vòm phòng không chặn tên lửa & máy bay',
      role_dreadnought_bb: 'Giáp dày, pháo mạn nghiền nát mặt biển',
      role_fast_bb: 'Cơ động, tầm pháo xa hơn thiết giáp chuẩn',
      role_recon_fsg: 'Tốc độ cực cao, phản xạ radar thấp',
      role_torp_fsg: 'Đánh úp tầm gần bằng ngư lôi sát thương cao',
      role_attack_ss: 'Sát thủ lặn sâu với ngư lôi im lặng',
      role_ssgn_missile: 'Phóng tên lửa toàn bản đồ không lộ tọa độ',
      wpn_cruise: 'TÊN LỬA HÀNH TRÌNH',
      wpn_carrier_air: 'PHI ĐỘI TÀU SÂN BAY',
      wpn_heavy_broadside: 'PHÁO HẠM HẠNG NẶNG',
      wpn_naval_cannon: 'PHÁO HẢI QUÂN',
      wpn_light_cannon: 'PHÁO BOONG NHANH',
      wpn_depth_missile: 'TÊN LỬA CHỐNG NGẦM',
      wpn_torpedo: 'LOẠT NGƯ LÔI',
      wpn_silent_torpedo: 'NGƯ LÔI IM LẶNG',
      tier_MAP_WIDE: 'TOÀN BẢN ĐỒ',
      tier_LONG_AIR: 'TẦM XA AIR',
      tier_MID_ARTILLERY: 'TRỰC XẠ / LOS',
      tier_SHORT_TORPEDO: 'IM LẶNG',
      weather_CLEAR: 'TRỜI QUANG',
      weather_FOG: 'SƯƠNG MÙ DÀY',
      weather_STORM: 'BÃO TỐ',
      terrain_ocean: 'MẶT BIỂN',
      terrain_island: 'ĐỊA HÌNH ĐẢO',
      badge_wpn_rdy: 'SẴN SÚNG',
      badge_wpn_used: 'ĐÃ BẮN',
      badge_rdr_rdy: 'BẬT RDR',
      badge_emcon: 'EMCON',
      badge_sub: 'ĐANG LẶN',
      badge_eng_dmg: 'HƯ MÁY',
      badge_rdr_dmg: 'HƯ RDR',
      badge_wpn_dmg: 'HƯ SÚNG',
      badge_act_done: 'XONG LƯỢT',
      badge_aegis: 'AEGIS PK',
      badge_target: 'MỤC TIÊU TEST',
      lbl_map_wide: 'PHỦ TOÀN BẢN ĐỒ',
      lbl_occluded: 'BÓNG KHUẤT ĐẢO',
      lbl_rmb_sail: 'CHUỘT PHẢI · CHẠY {km}',
      lbl_rmb_aim: 'CHUỘT PHẢI · QUAY THÁP PHÁO & RADAR',
      lbl_los_clear: 'TẦM NHÌN THÔNG',
      lbl_los_blocked: 'BỊ ĐẢO CHE',
      modal_arch_title: 'XÁC NHẬN KIẾN TRÚC & MILESTONE 1',
      modal_help_title: 'ĐIỀU KHIỂN & HƯỚNG DẪN SEMANTIC ZOOM',
      modal_close: 'ĐÓNG [ESC]',
      log_boot: 'Sinh map {seed}: {islands} đảo ({houses} nhà, {trees} cây, {vehicles} xe trên đường), {fog} vùng sương mù, {storm} vùng bão.',
      log_select: 'Đã chọn {callsign} ({variant}) tại {coord}.',
      log_move: '{callsign} hành quân tới {coord} ({km}, tự động né đảo).',
      log_aim: '{callsign} quay tháp pháo & nón radar về hướng {bearing}.',
      log_radar: '{callsign}: radar định hướng đã {state}.',
      log_emcon: '{callsign}: chế độ im lặng EMCON {state}.',
      log_sub: '{callsign}: trạng thái độ sâu -> {state}.',
      log_section: '{callsign} khoang [{sec}] chuyển sang {state} (xem khói lửa 3D & thẻ tàu!).',
      log_turn_reset: 'Làm mới lượt Sandbox {turn} — khôi phục hành động cho 6 tàu.',
      help_html: '<div class="help-grid">' +
        '<div><h4>CAMERA & DI CHUYỂN</h4><ul>' +
        '<li><b>WASD / Phím mũi tên</b>: Di chuyển camera trên biển 100x100</li>' +
        '<li><b>Lăn chuột</b>: Semantic Zoom (Cận cảnh 1/3 -> Chiến thuật -> Thẻ Nameplate sắc nét)</li>' +
        '<li><b>Kéo chuột trái</b>: Kéo bản đồ &nbsp;|&nbsp; <b>Kéo chuột phải / Q,E</b>: Xoay 360° & nghiêng góc</li>' +
        '<li><b>[Z]</b>: Zoom cận cảnh tàu 1/3 màn &nbsp;|&nbsp; <b>[X]</b>: Toàn cảnh chiến lược</li>' +
        '<li><b>[V]</b>: Tự xoay 360° quanh tàu &nbsp;|&nbsp; <b>[R]</b>: Về đội hình &nbsp;|&nbsp; <b>[N]</b>: Tạo Seed map mới</li>' +
        '</ul></div>' +
        '<div><h4>CHỌN TÀU & RA LỆNH SANDBOX</h4><ul>' +
        '<li><b>Chuột trái</b>: Chỉ dùng để CHỌN tàu, đảo hoặc tọa độ</li>' +
        '<li><b>Chuột phải lên mặt biển</b>: Di chuyển tàu né đảo bằng đường A*</li>' +
        '<li><b>Chuột phải lên đảo / Shift+Chuột phải</b>: Quay tháp pháo & nón radar ngắm hướng</li>' +
        '<li><b>[1]-[6]</b>: Chọn nhanh 6 tàu &nbsp;|&nbsp; <b>Nút MŨI/THÂN/ĐUÔI</b>: Thử lửa cháy 3D & badge hư hại</li>' +
        '</ul></div></div>',
      arch_html: '<div class="help-grid">' +
        '<div><h4>KIẾN TRÚC XÁC NHẬN</h4><ul>' +
        '<li><b>Zero-Bundler</b>: Vanilla JS chuẩn (<code>window.BB</code>), chạy thẳng qua <code>file://</code> & GitHub Pages.</li>' +
        '<li><b>Engine 3D ASCII</b>: WebGL1 Dual-FBO (<code>litFBO</code> + <code>normFBO</code>), Atlas mipmap 1024x512, cắt rãnh <code>uObjectId</code> & Sobel có hướng.</li>' +
        '<li><b>Dual-Layer UI</b>: Canvas 3D riêng biệt với lớp HTML Nameplate giúp chữ và badge luôn sắc nét 100%.</li>' +
        '<li><b>Cloudflare PvP</b>: Kế thừa Durable Object room code & Fog of War kiểm duyệt tại server cho Milestone 4.</li>' +
        '</ul></div>' +
        '<div><h4>LỘ TRÌNH 4 MILESTONES</h4><ul>' +
        '<li><b>[HIỆN TẠI] M1</b>: Biển thủ tục 100x100, Đảo chi tiết (nhà/cây/đường/xe), Thời tiết, WASD/Chuột & Semantic Zoom.</li>' +
        '<li><b>[TIẾP] M2</b>: Fleet Builder, Bố trí bí mật, Bắn vũ khí đúng tầm, Radar/Sonar EMCON, LKP & Hư hại từng khoang.</li>' +
        '<li><b>M3</b>: Bot AI 5 cấp độ (Easy -> Elite với Bayesian Belief Grid & TMA, không đọc lén map).</li>' +
        '<li><b>M4</b>: Cloudflare Worker PvP mã phòng / link mời 1-click.</li>' +
        '</ul></div></div>'
    },

    'zh-CN': {
      app_title: 'BLIND BEARING',
      milestone_badge: 'M1 // 3D ASCII 海洋引擎',
      seed_label: '地图种子',
      btn_new_map: '新海域 [N]',
      zoom_closeup: '缩放: 1/3 近景特写',
      zoom_tactical: '缩放: 战术中景',
      zoom_strategic: '缩放: 战略全图',
      hud_coord_empty: '-- // 公海',
      btn_arch_spec: '架构总览',
      btn_controls: '操作说明 [?]',
      btn_end_turn: '结束回合 [SPACE]',
      panel_fleet: '阿尔法特遣舰队 (6 艘)',
      panel_inspector: '舰船战术监视器',
      panel_log: '作战情报与雷达日志',
      lbl_class_variant: '舰级 / 型号',
      lbl_heading_speed: '航向 // 航速',
      lbl_hull_sections: '船体分段 (点击测试战损)',
      lbl_weapons: '武器选择与射程环预览',
      lbl_sensors_stance: '传感器与静默姿态',
      lbl_camera_actions: '语义缩放视角',
      sec_bow: '舰首 / 雷达',
      sec_mid: '舰舯 / 动力',
      sec_stern: '舰尾 / 武备',
      sec_state_ok: '完好',
      sec_state_dmg: '受损',
      sec_state_dest: '焚毁',
      btn_radar_on: '雷达: 开启',
      btn_radar_off: '雷达: 关闭',
      btn_emcon_on: 'EMCON: 静默',
      btn_emcon_off: 'EMCON: 辐射',
      btn_sub_down: '潜航状态',
      btn_sub_up: '水面航行',
      btn_zoom_close: '1/3 特写 [Z]',
      btn_spin_360: '360° 环绕 [V]',
      btn_zoom_strategic: '战略俯瞰 [X]',
      btn_grid_on: '网格 [G]: 开',
      btn_grid_off: '网格 [G]: 关',
      btn_ascii_prefix: 'ASCII: ',
      btn_palette_color: '配色: 战术淡彩',
      btn_palette_mono: '配色: 纯黑白',
      btn_weather_on: '天气: 开启',
      btn_weather_off: '天气: 关闭',
      btn_sfx_on: '音效: 开启',
      btn_sfx_off: '音效: 关闭',
      btn_island_cam: '观察岛屿细节',
      btn_reset_cam: '回到舰队 [R]',
      class_cv: '航空母舰',
      class_dd: '驱逐舰',
      class_ca: '巡洋舰',
      class_bb: '战列舰',
      class_fsg: '护卫舰',
      class_ss: '潜艇',
      var_fleet_cv: '舰队航母',
      var_escort_cv: '护航航母',
      var_asw_dd: '反潜猎杀驱逐舰',
      var_ddg_missile: '导弹驱逐舰',
      var_radar_ca: '雷达巡洋舰',
      var_aegis_ca: '宙斯盾防空巡洋舰',
      var_dreadnought_bb: '无畏重装甲战列舰',
      var_fast_bb: '高速战列舰',
      var_recon_fsg: '隐身侦察护卫舰',
      var_torp_fsg: '鱼雷突击护卫舰',
      var_attack_ss: '攻击型潜艇',
      var_ssgn_missile: '巡航导弹潜艇',
      role_fleet_cv: '跨岛屿远程空袭与区域侦察',
      role_escort_cv: '高速机动与广域雷达支援',
      role_asw_dd: '深海声呐与反潜火箭',
      role_ddg_missile: '全图打击巡航导弹平台',
      role_radar_ca: '超远程定向雷达扇区探测',
      role_aegis_ca: '拦截敌机与过境巡航导弹',
      role_dreadnought_bb: '厚重装甲与毁灭性侧舷主炮',
      role_fast_bb: '高机动与远射程战列炮群',
      role_recon_fsg: '低雷达特征高速前哨侦察',
      role_torp_fsg: '高速鱼雷伏击舰',
      role_attack_ss: '静默潜航鱼雷猎杀者',
      role_ssgn_missile: '隐蔽发射全图巡航导弹',
      wpn_cruise: '巡航导弹',
      wpn_carrier_air: '舰载机编队',
      wpn_heavy_broadside: '重型主炮齐射',
      wpn_naval_cannon: '海军舰炮',
      wpn_light_cannon: '速射甲板炮',
      wpn_depth_missile: '反潜深弹火箭',
      wpn_torpedo: '鱼雷齐射',
      wpn_silent_torpedo: '静默重型鱼雷',
      tier_MAP_WIDE: '全图打击',
      tier_LONG_AIR: '远程空袭',
      tier_MID_ARTILLERY: '直瞄 / 视距',
      tier_SHORT_TORPEDO: '静默打击',
      weather_CLEAR: '晴朗海域',
      weather_FOG: '浓雾区',
      weather_STORM: '风暴区',
      terrain_ocean: '公海',
      terrain_island: '岛屿地形',
      badge_wpn_rdy: '武器就绪',
      badge_wpn_used: '已开火',
      badge_rdr_rdy: '雷达开启',
      badge_emcon: '无线静默',
      badge_sub: '水下潜航',
      badge_eng_dmg: '动力受损',
      badge_rdr_dmg: '雷达受损',
      badge_wpn_dmg: '武备受损',
      badge_act_done: '行动完成',
      badge_aegis: '宙斯盾伞',
      badge_target: '测试靶舰',
      lbl_map_wide: '全图覆蓋',
      lbl_occluded: '岛屿遮蔽阴影',
      lbl_rmb_sail: '右键 · 航行 {km}',
      lbl_rmb_aim: '右键 · 瞄准炮塔与雷达',
      lbl_los_clear: '视线畅通',
      lbl_los_blocked: '岛屿遮挡',
      modal_arch_title: '技术架构与 MILESTONE 1',
      modal_help_title: '操作控制与语义缩放说明',
      modal_close: '关闭 [ESC]',
      log_boot: '已生成海域 {seed}: {islands} 座岛屿 ({houses} 建筑, {trees} 树木, {vehicles} 道路车辆), {fog} 浓雾区, {storm} 风暴区。',
      log_select: '已选中 {callsign} ({variant}) 于 {coord}。',
      log_move: '{callsign} 规划避岛航线前往 {coord} ({km})。',
      log_aim: '{callsign} 将炮塔与定向雷达转向方位 {bearing}。',
      log_radar: '{callsign} 定向雷达已{state}。',
      log_emcon: '{callsign} EMCON 静默状态: {state}。',
      log_sub: '{callsign} 潜深状态: {state}。',
      log_section: '{callsign} [{sec}] 分段状态切换为 {state}。',
      log_turn_reset: '沙盒回合 {turn} 重置 — 所有战舰行动点数已恢复。',
      help_html: '<div class="help-grid">' +
        '<div><h4>镜头与移动控制</h4><ul>' +
        '<li><b>WASD / 方向键</b>: 在 100x100 3D 海洋平滑平移</li>' +
        '<li><b>鼠标滚轮</b>: 语义缩放（1/3屏幕特写 -> 战术中景 -> HTML 清晰战略铭牌）</li>' +
        '<li><b>左键拖拽</b>: 平移地图 &nbsp;|&nbsp; <b>右键拖拽 / Q,E</b>: 360° 旋转俯仰</li>' +
        '<li><b>[Z]</b>: 1/3 屏幕近景特写 &nbsp;|&nbsp; <b>[X]</b>: 战略全图缩放</li>' +
        '<li><b>[V]</b>: 360° 环绕 &nbsp;|&nbsp; <b>[R]</b>: 回到舰队 &nbsp;|&nbsp; <b>[N]</b>: 新地图种子</li>' +
        '</ul></div>' +
        '<div><h4>选中与沙盒指令</h4><ul>' +
        '<li><b>鼠标左键</b>: 仅选中战舰、岛屿建筑或海域坐标</li>' +
        '<li><b>海域右键</b>: 沿 A* 避岛航线航行至目标海域</li>' +
        '<li><b>岛屿右键 / Shift+右键</b>: 旋转舰炮炮塔与定向雷达波束</li>' +
        '<li><b>[1]-[6]</b>: 快速切换 6 艘战舰 &nbsp;|&nbsp; <b>分段按钮</b>: 测试 3D 燃烧烟柱与铭牌状态徽章</li>' +
        '</ul></div></div>',
      arch_html: '<div class="help-grid">' +
        '<div><h4>核心架构确认</h4><ul>' +
        '<li><b>零构建兼容</b>: 原生 JS (<code>window.BB</code>)，直接通过 <code>file://</code> 或 GitHub Pages 运行。</li>' +
        '<li><b>3D ASCII 引擎</b>: WebGL1 双 FBO (<code>litFBO</code> + <code>normFBO</code>)、1024x512 贴图集、<code>uObjectId</code> 轮廓隔离切线与 Sobel 方向边缘。</li>' +
        '<li><b>双层渲染隔离</b>: ASCII 着色器与 HTML 战略铭牌完全分离，缩放文字绝不破碎。</li>' +
        '<li><b>Cloudflare PvP 架构</b>: 阶段 4 接入 Durable Object 房间码与服务器端战争迷雾裁剪。</li>' +
        '</ul></div>' +
        '<div><h4>4 阶段开发路线</h4><ul>' +
        '<li><b>[当前] M1</b>: 100x100 过程海域、岛屿细节（房屋/树木/道路/车辆）、天气、操作控制与语义缩放。</li>' +
        '<li><b>[下一阶段] M2</b>: 舰队编成、秘密部署、严格射程、雷达/声呐线索、LKP 与船体分段损伤。</li>' +
        '<li><b>M3</b>: 5 级公平战术 AI（含贝叶斯信念网格与目标运动分析 TMA）。</li>' +
        '<li><b>M4</b>: Cloudflare Worker 实时联机对战。</li>' +
        '</ul></div></div>'
    }
  };

  BB.i18n = {
    getLang: function () { return currentLang; },

    setLang: function (lang) {
      if (!TRANSLATIONS[lang]) return;
      currentLang = lang;
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, lang);
      } catch (e) { /* ignore */ }
    },

    t: function (key, vars) {
      var dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
      var text = dict[key];
      if (text === undefined) text = TRANSLATIONS.en[key];
      if (text === undefined) return key;
      if (vars) {
        var keys = Object.keys(vars);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
        }
      }
      return text;
    },

    _tables: TRANSLATIONS
  };
})(window.BB = window.BB || {});
