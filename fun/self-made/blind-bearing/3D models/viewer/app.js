(function (root) {
  'use strict';

  var AMV = root.AMV = root.AMV || {};
  var STORAGE_LANG = 'amv_lang';

  var I18N = {
    en: {
      lbl_lang: 'Language',
      cam_close: 'Close 1/3', cam_tact: 'Tactical', cam_side: 'Side', cam_top: 'Top', cam_bow: 'Front', cam_reset: 'Reset',
      sec_models: '3D MODELS FOLDER', btn_refresh: 'Refresh', btn_folder: 'Open Folder', btn_file: 'Load File',
      sec_telem: 'MODEL TELEMETRY', lbl_arch: 'Type', lbl_tris: 'Triangles', lbl_verts: 'Vertices', lbl_dims: 'Raw (X·Y·Z)', lbl_rig: 'Native Rig',
      sec_nodes: 'MESH NODES',
      hint_controls: 'Left-Drag: Orbit 360° · Right-Drag: Pan · Wheel: Zoom · Arrow Keys: Pitch & Turn Model',
      drop_prompt: 'DROP .GLB / .GPB / .GLTF / .OBJ / .STL / .PLY HERE',
      sec_cam_pad: 'CAMERA & MODEL ORIENTATION',
      btn_zoom_in: 'Zoom +', btn_zoom_out: 'Zoom -', btn_cam_reset: 'Reset Cam',
      btn_nose_up: 'Nose ↑', btn_nose_down: 'Nose ↓', btn_turn_left: 'Turn ←', btn_turn_right: 'Turn →', btn_level: 'Level Model',
      sec_aircraft: 'AIRCRAFT SYSTEMS', lbl_propellers: 'Propeller Rotation', lbl_prop_rpm: 'Prop RPM',
      lbl_afterburner: 'Jet Afterburner Flame', btn_burner: 'AFTERBURNER', lbl_flame_pow: 'Flame Power',
      chk_trails: 'Wingtip Trails', chk_bob: 'Flight Motion',
      sec_radar: 'RADAR TOWER (OPTIONAL)', btn_cursor: 'CURSOR', lbl_azimuth: 'Azimuth', chk_cone: 'Show Radar Sweep Cone',
      sec_turret: 'TURRETS & GUNNERY (OPTIONAL)', btn_fire: 'Fire Broadside Salvo',
      sec_torp: 'TORPEDOES & SUBSURFACE', btn_torp: 'Launch Torpedo', chk_autotorp: 'Auto-Salvo', chk_submerge: 'Submerge (-2.2)',
      sec_air: 'CARRIER AIR WING', chk_jets: 'Show Off-Runway Fighters', air_parked: 'Parked', air_takeoff: 'Takeoff', air_landing: 'Landing', air_cycle: 'Loop',
      air_pause: 'Pause Animation', air_resume: 'Resume Animation',
      sec_ascii: 'ASCII RENDER & HEIGHT', lbl_deck_y: 'Deck Y', chk_spin: '360° Turntable', chk_grid: 'Grid',
      phase_parked: 'AIR WING: PARKED OFF-RUNWAY', phase_standby: 'INSPECTION STANDBY',
      phase_spool: 'TAKEOFF: CATAPULT SPOOL-UP', phase_catapult: 'TAKEOFF: DECK LAUNCH (CLEAR RUNWAY)',
      phase_climb: 'TAKEOFF: CLIMB OUT', phase_orbit: 'AIRBORNE COMBAT ORBIT',
      phase_downwind: 'LANDING: DOWNWIND TURN', phase_approach: 'LANDING: -7° GLIDE SLOPE (CLEAR DECK)',
      phase_arrest: 'LANDING: ARRESTING WIRE', phase_taxi: 'LANDING: DECK TAXI',
      phase_prop_idle: 'PROPELLERS: IDLE', phase_prop_cruise: 'PROPELLERS: CRUISE SPIN', phase_prop_full: 'PROPELLERS: FULL POWER',
      phase_jet_cruise: 'JET ENGINE: CRUISE THRUST', phase_jet_afterburner: 'JET ENGINE: AFTERBURNER LIT'
    },
    vi: {
      lbl_lang: 'Ngôn ngữ',
      cam_close: 'Cận 1/3', cam_tact: 'Chiến thuật', cam_side: 'Ngang', cam_top: 'Từ trên', cam_bow: 'Phía trước', cam_reset: 'Mặc định',
      sec_models: 'THƯ MỤC MODEL 3D', btn_refresh: 'Làm mới', btn_folder: 'Chọn Folder', btn_file: 'Mở File',
      sec_telem: 'THÔNG SỐ MÔ HÌNH', lbl_arch: 'Loại', lbl_tris: 'Số mặt', lbl_verts: 'Số đỉnh', lbl_dims: 'Thô (X·Y·Z)', lbl_rig: 'Rig sẵn',
      sec_nodes: 'CẤU TRÚC NODE',
      hint_controls: 'Chuột trái: Xoay Camera 360° · Chuột phải: Di chuyển · Cuộn chuột: Zoom · Phím Mũi tên: Chúc mũi & Xoay Model',
      drop_prompt: 'THẢ FILE .GLB / .GPB / .GLTF / .OBJ / .STL / .PLY VÀO ĐÂY',
      sec_cam_pad: 'ĐIỀU KHIỂN CAMERA & XOAY MODEL',
      btn_zoom_in: 'Phóng to +', btn_zoom_out: 'Thu nhỏ -', btn_cam_reset: 'Reset Cam',
      btn_nose_up: 'Ngẩng mũi ↑', btn_nose_down: 'Chúc mũi ↓', btn_turn_left: 'Quay trái ←', btn_turn_right: 'Quay phải →', btn_level: 'Cân bằng',
      sec_aircraft: 'HỆ THỐNG MÁY BAY', lbl_propellers: 'Cánh quạt (Cánh quạt quay)', lbl_prop_rpm: 'Tốc độ quạt',
      lbl_afterburner: 'Luồng lửa Phản lực', btn_burner: 'ĐỐT ĐÍT', lbl_flame_pow: 'Độ dài lửa',
      chk_trails: 'Vệt đầu cánh', chk_bob: 'Chao liệng bay',
      sec_radar: 'THÁP RADAR (TÙY CHỌN)', btn_cursor: 'THEO CHUỘT', lbl_azimuth: 'Góc quay', chk_cone: 'Hiện nón quét Radar',
      sec_turret: 'THÁP PHÁO & BẮN (TÙY CHỌN)', btn_fire: 'Bắn Loạt Pháo',
      sec_torp: 'THỦY LÔI & LẶN SÂU', btn_torp: 'Phóng Ngư Lôi', chk_autotorp: 'Tự phóng', chk_submerge: 'Chế độ Lặn (-2.2)',
      sec_air: 'MÁY BAY TÀU SÂN BAY', chk_jets: 'Hiện tiêm kích ngoài bãi đỗ', air_parked: 'Bãi đỗ', air_takeoff: 'Cất cánh', air_landing: 'Hạ cánh', air_cycle: 'Chu kỳ',
      air_pause: 'Tạm dừng', air_resume: 'Tiếp tục',
      sec_ascii: 'ĐỒ HỌA ASCII & CAO ĐỘ', lbl_deck_y: 'Cao độ boong', chk_spin: 'Tự xoay 360°', chk_grid: 'Lưới',
      phase_parked: 'TÀU SÂN BAY: ĐẬU NGOÀI ĐƯỜNG BĂNG', phase_standby: 'SẴN SÀNG KIỂM TRA',
      phase_spool: 'CẤT CÁNH: TĂNG ÁP MÁY PHÓNG', phase_catapult: 'CẤT CÁNH: PHÓNG TRÊN ĐƯỜNG BĂNG TRỐNG',
      phase_climb: 'CẤT CÁNH: LÊN ĐỘ CAO', phase_orbit: 'TUẦN TRA TRÊN KHÔNG',
      phase_downwind: 'HẠ CÁNH: VÀO VÒNG HẠ', phase_approach: 'HẠ CÁNH: DỐC -7° ĐƯỜNG BĂNG TRỐNG',
      phase_arrest: 'HẠ CÁNH: BẮT CÁP HÃM ĐÀ', phase_taxi: 'HẠ CÁNH: LĂN VÀO VỊ TRÍ',
      phase_prop_idle: 'CÁNH QUẠT: CHẾ ĐỘ CHỜ', phase_prop_cruise: 'CÁNH QUẠT: ĐANG QUAY HÀNH TRÌNH', phase_prop_full: 'CÁNH QUẠT: TỐI ĐA',
      phase_jet_cruise: 'ĐỘNG CƠ PHẢN LỰC: HÀNH TRÌNH', phase_jet_afterburner: 'ĐỘNG CƠ PHẢN LỰC: BẬT LUỒNG LỬA'
    },
    'zh-CN': {
      lbl_lang: '语言',
      cam_close: '近距 1/3', cam_tact: '战术', cam_side: '侧面', cam_top: '俯视', cam_bow: '正面', cam_reset: '重置',
      sec_models: '3D 模型目录', btn_refresh: '刷新', btn_folder: '选文件夹', btn_file: '打开文件',
      sec_telem: '模型参数', lbl_arch: '类型', lbl_tris: '面数', lbl_verts: '顶点数', lbl_dims: '尺寸 (X·Y·Z)', lbl_rig: '骨骼绑定',
      sec_nodes: '网格节点',
      hint_controls: '左键拖拽: 旋转视角 · 右键拖拽: 平移 · 滚轮: 缩放 · 方向键: 俯仰/旋转模型',
      drop_prompt: '拖放 .GLB / .GPB / .GLTF / .OBJ / .STL / .PLY 至此',
      sec_cam_pad: '相机与模型角度控制',
      btn_zoom_in: '放大 +', btn_zoom_out: '缩小 -', btn_cam_reset: '重置相机',
      btn_nose_up: '抬头 ↑', btn_nose_down: '低头 ↓', btn_turn_left: '左转 ←', btn_turn_right: '右转 →', btn_level: '回正',
      sec_aircraft: '飞机系统', lbl_propellers: '螺旋桨旋转', lbl_prop_rpm: '转速倍率',
      lbl_afterburner: '喷气加力尾焰', btn_burner: '加力燃烧', lbl_flame_pow: '火焰强度',
      chk_trails: '翼尖涡流', chk_bob: '飞行姿态',
      sec_radar: '雷达塔 (可选)', btn_cursor: '跟随鼠标', lbl_azimuth: '方位角', chk_cone: '显示雷达扫描锥',
      sec_turret: '舰炮炮塔 (可选)', btn_fire: '齐射炮击',
      sec_torp: '鱼雷与下潜', btn_torp: '发射鱼雷', chk_autotorp: '自动齐射', chk_submerge: '下潜 (-2.2)',
      sec_air: '航母舰载机', chk_jets: '停机坪显示战机', air_parked: '停机', air_takeoff: '起飞', air_landing: '降落', air_cycle: '循环',
      air_pause: '暂停动画', air_resume: '继续动画',
      sec_ascii: 'ASCII 渲染与高度', lbl_deck_y: '甲板高度', chk_spin: '360° 旋转台', chk_grid: '网格',
      phase_parked: '航母甲板: 侧翼停机', phase_standby: '检查就绪',
      phase_spool: '起飞: 弹射器蓄压', phase_catapult: '起飞: 清空跑道弹射',
      phase_climb: '起飞: 爬升离舰', phase_orbit: '空中盘旋巡航',
      phase_downwind: '降落: 进近转向', phase_approach: '降落: -7° 下滑道 (净空甲板)',
      phase_arrest: '降落: 阻拦索挂钩', phase_taxi: '降落: 甲板滑行',
      phase_prop_idle: '螺旋桨: 怠速', phase_prop_cruise: '螺旋桨: 巡航旋转', phase_prop_full: '螺旋桨: 满功率',
      phase_jet_cruise: '喷气发动机: 巡航推力', phase_jet_afterburner: '喷气发动机: 加力尾焰开启'
    }
  };

  function App() {
    var saved = 'en';
    try {
      var stored = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_LANG);
      if (stored === 'en' || stored === 'vi' || stored === 'zh-CN') saved = stored;
    } catch (_) {}
    this.lang = saved;

    this.entries = [];
    this.activeName = '';
    this.currentModel = null;
    this.cursorWorld = null;
    this.keys = {};
    this.holdAction = null;

    this.rig = new AMV.ComponentRig();
    this.engine = new AMV.AsciiEngine(document.getElementById('gl-canvas'));
    this.dragState = null;
    this.fpsFrames = 0;
    this.fpsClock = performance.now();
  }

  App.prototype.t = function (k) {
    return (I18N[this.lang] && I18N[this.lang][k]) || (I18N.en[k] || k);
  };

  App.prototype.applyLang = function () {
    document.documentElement.lang = this.lang;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = this.t(key);
    }
    var sel = document.getElementById('sel-lang');
    if (sel) sel.value = this.lang;
    var pauseBtn = document.getElementById('btn-air-pause');
    if (pauseBtn) pauseBtn.textContent = this.rig.airPaused ? this.t('air_resume') : this.t('air_pause');
    var normBtn = document.getElementById('btn-normals');
    if (normBtn) normBtn.textContent = 'Normals: ' + (this.engine.normalMode === 'FLAT' ? 'Flat' : 'Smooth');
  };

  App.prototype.showError = function (msg) {
    var el = document.getElementById('error-banner');
    if (!msg) { el.classList.remove('visible'); el.textContent = ''; return; }
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(this._errTimer);
    this._errTimer = setTimeout(function () { el.classList.remove('visible'); }, 6500);
  };

  App.prototype.applyStepAction = function (act, dt) {
    var step = dt || 0.08;
    var c = this.engine.camera;
    switch (act) {
      case 'ZOOM_IN':
        c.goalDistance = null;
        c.distance = Math.max(1.8, c.distance * (1 - 0.85 * step));
        break;
      case 'ZOOM_OUT':
        c.goalDistance = null;
        c.distance = Math.min(26.0, c.distance * (1 + 0.95 * step));
        break;
      case 'CAM_LEFT':   this.engine.orbitBy(-1.45 * step, 0); break;
      case 'CAM_RIGHT':  this.engine.orbitBy( 1.45 * step, 0); break;
      case 'CAM_UP':     this.engine.orbitBy(0,  1.15 * step); break;
      case 'CAM_DOWN':   this.engine.orbitBy(0, -1.15 * step); break;
      case 'PITCH_UP':
        this.rig.modelPitch = Math.max(-1.35, Math.min(1.35, this.rig.modelPitch + 1.45 * step));
        break;
      case 'PITCH_DOWN':
        this.rig.modelPitch = Math.max(-1.35, Math.min(1.35, this.rig.modelPitch - 1.45 * step));
        break;
      case 'YAW_LEFT':   this.rig.extraYaw -= 1.65 * step; break;
      case 'YAW_RIGHT':  this.rig.extraYaw += 1.65 * step; break;
    }
  };

  App.prototype.loadSharedCarrierFighter = async function () {
    this.factionFighters = this.factionFighters || {};
    var targets = [
      { key: 'UFN', names: ['ufn-fighter.glb', 'fighter.glb'] },
      { key: 'CRN', names: ['crn-fighter.glb', 'fighter.glb'] },
    ];
    for (var t = 0; t < targets.length; t++) {
      var ent = null;
      for (var n = 0; n < targets[t].names.length && !ent; n++) {
        for (var i = 0; i < this.entries.length; i++) {
          if (this.entries[i].name.toLowerCase() === targets[t].names[n]) { ent = this.entries[i]; break; }
        }
      }
      if (!ent) continue;
      try {
        var res = await fetch(ent.url, { cache: 'no-store' });
        if (!res.ok) continue;
        var buf = await res.arrayBuffer();
        var fm = await AMV.Loaders.loadModelFromBuffer(buf, ent.name, ent.url);
        this.factionFighters[targets[t].key] = fm;
      } catch (_) { /* silent fallback */ }
    }
    var cur = this.currentModel && this.currentModel.name ? this.currentModel.name.toLowerCase() : '';
    var pick = cur.indexOf('crn-') === 0 ? (this.factionFighters.CRN || this.factionFighters.UFN) : (this.factionFighters.UFN || this.factionFighters.CRN);
    if (pick) this.rig.setCarrierFighterModel(pick);
  };

  App.prototype.init = async function () {
    var ok = this.engine.init(this.rig);
    if (!ok) {
      this.showError('WebGL initialization failed. Please use a modern browser with WebGL enabled.');
      return;
    }

    this.bindUI();
    this.bindCanvasControls();
    this.applyLang();
    await this.discoverModels();
    this.loadSharedCarrierFighter();

    // Auto-load ?model=<name> if requested, otherwise UFN-aircraft-carrier.glb / arleigh-burke-destroyer.glb, else first entry
    if (this.entries.length) {
      var requested = '';
      try { requested = (new URLSearchParams(window.location.search).get('model') || '').toLowerCase(); } catch (_) {}
      var pref = null;
      if (requested) {
        for (var q = 0; q < this.entries.length; q++) {
          if (this.entries[q].name.toLowerCase() === requested || this.entries[q].relPath.toLowerCase() === requested) {
            pref = this.entries[q];
            break;
          }
        }
      }
      if (!pref) {
        var defaults = ['ufn-aircraft-carrier.glb', 'arleigh-burke-destroyer.glb', 'aircraft-carrier.glb'];
        for (var d = 0; d < defaults.length && !pref; d++) {
          for (var i = 0; i < this.entries.length; i++) {
            if (this.entries[i].name.toLowerCase() === defaults[d]) { pref = this.entries[i]; break; }
          }
        }
      }
      await this.selectEntry(pref || this.entries[0]);
    }

    var last = performance.now();
    var self = this;
    function tick(now) {
      var dt = Math.min(0.25, Math.max(0.001, (now - last) * 0.001));
      last = now;

      // Keyboard Arrow Keys -> Rotate & Pitch Model directly!
      if (self.keys['arrowup'])    self.applyStepAction('PITCH_UP', dt);
      if (self.keys['arrowdown'])  self.applyStepAction('PITCH_DOWN', dt);
      if (self.keys['arrowleft'])  self.applyStepAction('YAW_LEFT', dt);
      if (self.keys['arrowright']) self.applyStepAction('YAW_RIGHT', dt);
      if (self.holdAction)         self.applyStepAction(self.holdAction, dt);

      self.rig.update(dt, self.currentModel, self.cursorWorld);
      if (self.currentModel) {
        var fd = self.rig.buildFrameData(self.currentModel, self.currentModel.hasNativeRig, self.engine.normalMode);
        self.engine.render(dt, self.rig, fd);
        document.getElementById('hud-phase-pill').textContent = self.t(fd.phaseKey);
        var yDeg = Math.round((self.rig.extraYaw * 180 / Math.PI) % 360);
        var pDeg = Math.round(self.rig.modelPitch * 180 / Math.PI);
        document.getElementById('val-model-orient').textContent = yDeg + '° · ' + pDeg + '°';
      }
      self.fpsFrames++;
      if (now - self.fpsClock >= 500) {
        var fps = Math.round((self.fpsFrames * 1000) / (now - self.fpsClock));
        document.getElementById('hud-fps-pill').textContent = fps + ' FPS';
        self.fpsFrames = 0;
        self.fpsClock = now;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  };

  App.prototype.discoverModels = async function () {
    var srcBadge = document.getElementById('source-badge');
    try {
      var r = await fetch('/api/models', { cache: 'no-store' });
      if (r.ok) {
        var data = await r.json();
        this.entries = (data.models || []).map(function (m) {
          return { name: m.name, relPath: m.relPath, ext: m.ext, size: m.size, source: 'SERVER', url: encodeURI(m.relPath) };
        });
        srcBadge.textContent = 'LOCAL SERVER';
        srcBadge.className = 'badge ok';
        this.renderModelList();
        return;
      }
    } catch (_) {}

    try {
      var r2 = await fetch('viewer/models-manifest.json', { cache: 'no-store' });
      if (r2.ok) {
        var m2 = await r2.json();
        this.entries = (m2.models || []).map(function (m) {
          return { name: m.name, relPath: m.relPath, ext: m.ext, size: m.size, source: 'MANIFEST', url: encodeURI(m.relPath) };
        });
        srcBadge.textContent = 'GITHUB PAGES';
        srcBadge.className = 'badge warn';
        this.renderModelList();
        return;
      }
    } catch (_) {}

    srcBadge.textContent = 'LOCAL DROP';
    srcBadge.className = 'badge warn';
    this.renderModelList();
  };

  function formatBytes(n) {
    if (!n) return '--';
    if (n >= 1048576) return (n / 1048576).toFixed(2) + ' MB';
    return Math.round(n / 1024) + ' KB';
  }

  App.prototype.renderModelList = function () {
    var list = document.getElementById('model-list');
    list.innerHTML = '';
    document.getElementById('model-count-lbl').textContent = String(this.entries.length);
    var self = this;

    this.entries.forEach(function (ent) {
      var btn = document.createElement('button');
      btn.className = 'model-item' + (ent.relPath === self.activeName ? ' active' : '');
      var left = document.createElement('div');
      left.style.minWidth = '0';
      var nm = document.createElement('div');
      nm.className = 'mi-name';
      nm.textContent = ent.name;
      var mt = document.createElement('div');
      mt.className = 'mi-meta';
      mt.textContent = formatBytes(ent.size);
      left.appendChild(nm);
      left.appendChild(mt);

      var tg = document.createElement('span');
      tg.className = 'mi-tag';
      tg.textContent = (ent.ext || '.glb').replace('.', '').toUpperCase();

      btn.appendChild(left);
      btn.appendChild(tg);
      btn.addEventListener('click', function () { self.selectEntry(ent); });
      list.appendChild(btn);
    });
  };

  App.prototype.selectEntry = async function (ent) {
    this.showError(null);
    this.activeName = ent.relPath || ent.name;
    this.renderModelList();
    document.getElementById('active-model-badge').textContent = ent.name;

    try {
      var buf;
      if (ent.file) {
        buf = await ent.file.arrayBuffer();
      } else {
        var res = await fetch(ent.url, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status + ' loading ' + ent.relPath);
        buf = await res.arrayBuffer();
      }
      var parsed = await AMV.Loaders.loadModelFromBuffer(buf, ent.name, ent.url || '');
      var ln = ent.name.toLowerCase();
      if (ln === 'ufn-fighter.glb') {
        this.factionFighters = this.factionFighters || {};
        this.factionFighters.UFN = parsed;
        this.rig.setCarrierFighterModel(parsed);
      } else if (ln === 'crn-fighter.glb') {
        this.factionFighters = this.factionFighters || {};
        this.factionFighters.CRN = parsed;
        this.rig.setCarrierFighterModel(parsed);
      } else if (ln === 'fighter.glb') {
        this.rig.setCarrierFighterModel(parsed);
      } else if (this.factionFighters) {
        var fPick = ln.indexOf('crn-') === 0 ? (this.factionFighters.CRN || this.factionFighters.UFN) : (this.factionFighters.UFN || this.factionFighters.CRN);
        if (fPick) this.rig.setCarrierFighterModel(fPick);
      }
      this.onParsedModel(parsed);
      if (ent.source !== 'LOCAL' && window.location.protocol.indexOf('http') === 0 && window.history && window.history.replaceState) {
        try {
          var nextUrl = new URL(window.location.href);
          nextUrl.searchParams.set('model', ent.relPath || ent.name);
          window.history.replaceState(null, '', nextUrl.toString());
        } catch (_) {}
      }
    } catch (err) {
      this.showError(err && err.message ? err.message : String(err));
    }
  };

  App.prototype.onParsedModel = function (model) {
    this.currentModel = model;
    this.rig.onModelLoaded(model);
    this.engine.setModel(model);
    this.syncControlsFromRig();
    this.renderTelemetry();
    this.renderNodeTree();
  };

  App.prototype.renderTelemetry = function () {
    var m = this.currentModel;
    if (!m) return;
    document.getElementById('active-model-badge').textContent = m.name + ' [' + m.format + ']';
    document.getElementById('val-arch').textContent = m.archetype;
    document.getElementById('val-tris').textContent = m.totalTriangles.toLocaleString();
    document.getElementById('val-verts').textContent = m.totalVertices.toLocaleString();
    var d = m.rawBounds.dims;
    document.getElementById('val-dims').textContent = d[0].toFixed(2) + '·' + d[1].toFixed(2) + '·' + d[2].toFixed(2);
    var rigParts = [];
    if (m.hasNativeRig.radar) rigParts.push('RDR');
    if (m.hasNativeRig.turret) rigParts.push('TRT');
    if (m.hasNativeRig.torpedo) rigParts.push('TRP');
    if (m.hasNativeRig.aircraft) rigParts.push('AIR');
    if (m.anchors.propAnchors && m.anchors.propAnchors.length) rigParts.push('PROP(' + m.anchors.propAnchors.length + ')');
    if (m.anchors.exhaustAnchors && m.anchors.exhaustAnchors.length) rigParts.push('JET(' + m.anchors.exhaustAnchors.length + ')');
    document.getElementById('val-rig').textContent = rigParts.length ? rigParts.join('+') : 'AUTO-ANCHOR';
  };

  App.prototype.renderNodeTree = function () {
    var m = this.currentModel;
    var wrap = document.getElementById('node-list');
    wrap.innerHTML = '';
    document.getElementById('node-count-lbl').textContent = m ? String(m.nodes.length) : '0';
    if (!m) return;

    m.nodes.forEach(function (nd) {
      var row = document.createElement('div');
      row.className = 'node-row';
      var lbl = document.createElement('label');
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = nd.visible;
      chk.addEventListener('change', function () { nd.visible = chk.checked; });
      var sp = document.createElement('span');
      sp.className = 'n-name';
      sp.textContent = nd.name;
      lbl.appendChild(chk);
      lbl.appendChild(sp);

      var role = document.createElement('span');
      role.className = 'role-pill';
      role.textContent = nd.role;
      row.appendChild(lbl);
      row.appendChild(role);
      wrap.appendChild(row);
    });
  };

  App.prototype.syncControlsFromRig = function () {
    var r = this.rig;
    var arch = this.currentModel ? this.currentModel.archetype : 'WARSHIP';
    var isAir = (arch === 'PROP_AIRCRAFT' || arch === 'FIGHTER_JET');

    document.getElementById('sec-aircraft').classList.toggle('hidden', !isAir);
    document.getElementById('grp-prop').classList.toggle('hidden', arch !== 'PROP_AIRCRAFT');
    document.getElementById('grp-flame').classList.toggle('hidden', arch !== 'FIGHTER_JET');

    var shipSecs = document.querySelectorAll('.ship-only');
    for (var si = 0; si < shipSecs.length; si++) {
      shipSecs[si].classList.toggle('hidden', isAir);
    }

    setGroupActive('[data-radar]', 'data-radar', r.radarMode);
    setGroupActive('[data-turret]', 'data-turret', r.turretMode);
    setGroupActive('[data-air]', 'data-air', r.airMode);
    setGroupActive('[data-prop]', 'data-prop', r.propMode);
    setGroupActive('[data-flame]', 'data-flame', r.afterburnerMode);
    setGroupActive('[data-rmode]', 'data-rmode', this.engine.renderMode);
    setGroupActive('[data-dens]', 'data-dens', this.engine.density);

    document.getElementById('chk-radar-cone').checked = r.radarConeVisible;
    document.getElementById('chk-auto-torp').checked = r.torpedoAutoSalvo;
    document.getElementById('chk-submerge').checked = r.submergeMode;
    document.getElementById('chk-deck-jets').checked = r.deckJetsVisible;
    document.getElementById('chk-wing-trails').checked = r.wingTrails;
    document.getElementById('chk-flight-bob').checked = r.flightBob;
    document.getElementById('chk-spin').checked = this.engine.autoSpin;
    document.getElementById('chk-grid').checked = this.engine.showGrid;
    document.getElementById('rng-prop-rpm').value = String(r.propRpm);
    document.getElementById('val-prop-rpm').textContent = r.propRpm.toFixed(1) + 'x';
    document.getElementById('rng-flame').value = String(r.flameIntensity);
    document.getElementById('val-flame').textContent = r.flameIntensity.toFixed(1) + 'x';
    document.getElementById('rng-deck-y').value = String(r.deckOffsetY);
    document.getElementById('val-deck-y').textContent = (r.deckOffsetY >= 0 ? '+' : '') + r.deckOffsetY.toFixed(2);
    document.getElementById('btn-air-pause').textContent = r.airPaused ? this.t('air_resume') : this.t('air_pause');
  };

  function setGroupActive(sel, attr, val) {
    var btns = document.querySelectorAll(sel);
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute(attr) === val);
    }
  }

  App.prototype.ingestFileList = async function (files) {
    var validExts = ['.glb', '.gpb', '.gltf', '.obj', '.stl', '.ply'];
    var added = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i], name = f.name, dot = name.lastIndexOf('.');
      var ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
      if (validExts.indexOf(ext) < 0) continue;
      added.push({ name: name, relPath: f.webkitRelativePath || name, ext: ext, size: f.size, file: f, source: 'LOCAL' });
    }
    if (!added.length) return;
    added.sort(function (a, b) { return a.name.toLowerCase().localeCompare(b.name.toLowerCase()); });
    this.entries = added.concat(this.entries.filter(function (old) {
      return !added.some(function (nw) { return nw.name === old.name; });
    }));
    document.getElementById('source-badge').textContent = 'LOCAL FILES';
    this.renderModelList();
    await this.selectEntry(added[0]);
  };

  App.prototype.bindUI = function () {
    var self = this;

    document.getElementById('sel-lang').addEventListener('change', function (e) {
      self.lang = e.target.value || 'en';
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_LANG, self.lang); } catch (_) {}
      self.applyLang();
    });

    document.getElementById('btn-refresh').addEventListener('click', function () { self.discoverModels(); });
    document.getElementById('btn-open-folder').addEventListener('click', function () { document.getElementById('input-folder').click(); });
    document.getElementById('btn-open-file').addEventListener('click', function () { document.getElementById('input-file').click(); });
    document.getElementById('input-folder').addEventListener('change', function (e) { self.ingestFileList(e.target.files); });
    document.getElementById('input-file').addEventListener('change', function (e) { self.ingestFileList(e.target.files); });

    var dropOv = document.getElementById('drop-overlay');
    window.addEventListener('dragover', function (e) { e.preventDefault(); dropOv.classList.add('visible'); });
    window.addEventListener('dragleave', function (e) { if (e.relatedTarget === null) dropOv.classList.remove('visible'); });
    window.addEventListener('drop', function (e) {
      e.preventDefault();
      dropOv.classList.remove('visible');
      if (e.dataTransfer && e.dataTransfer.files) self.ingestFileList(e.dataTransfer.files);
    });

    // Camera Presets & Hold-to-Repeat Orientation / Zoom Buttons
    document.querySelectorAll('[data-cam]').forEach(function (btn) {
      btn.addEventListener('click', function () { self.engine.setPreset(btn.getAttribute('data-cam')); });
    });

    document.querySelectorAll('[data-hold]').forEach(function (btn) {
      var act = btn.getAttribute('data-hold');
      btn.addEventListener('click', function () { self.applyStepAction(act, 0.14); });
      btn.addEventListener('mousedown', function (e) { if (e.button === 0) self.holdAction = act; });
      btn.addEventListener('mouseleave', function () { if (self.holdAction === act) self.holdAction = null; });
    });
    window.addEventListener('mouseup', function () { self.holdAction = null; });

    document.getElementById('btn-rot90').addEventListener('click', function () { self.rig.extraYaw += Math.PI * 0.5; });
    document.getElementById('btn-flip180').addEventListener('click', function () { self.rig.extraYaw += Math.PI; });
    document.getElementById('btn-level-model').addEventListener('click', function () {
      self.rig.extraYaw = 0;
      self.rig.modelPitch = 0;
    });

    // Aircraft Systems Controls
    document.querySelectorAll('[data-prop]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.rig.propMode = btn.getAttribute('data-prop');
        setGroupActive('[data-prop]', 'data-prop', self.rig.propMode);
      });
    });
    document.getElementById('rng-prop-rpm').addEventListener('input', function (e) {
      self.rig.propRpm = parseFloat(e.target.value) || 1.0;
      document.getElementById('val-prop-rpm').textContent = self.rig.propRpm.toFixed(1) + 'x';
    });

    document.querySelectorAll('[data-flame]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.rig.afterburnerMode = btn.getAttribute('data-flame');
        setGroupActive('[data-flame]', 'data-flame', self.rig.afterburnerMode);
      });
    });
    document.getElementById('rng-flame').addEventListener('input', function (e) {
      self.rig.flameIntensity = parseFloat(e.target.value) || 1.0;
      document.getElementById('val-flame').textContent = self.rig.flameIntensity.toFixed(1) + 'x';
    });
    document.getElementById('chk-wing-trails').addEventListener('change', function (e) { self.rig.wingTrails = e.target.checked; });
    document.getElementById('chk-flight-bob').addEventListener('change', function (e) { self.rig.flightBob = e.target.checked; });

    // Optional Ship Radar / Turret / Torpedoes / Carrier Wing
    document.querySelectorAll('[data-radar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.rig.radarMode = btn.getAttribute('data-radar');
        setGroupActive('[data-radar]', 'data-radar', self.rig.radarMode);
      });
    });
    document.getElementById('rng-radar').addEventListener('input', function (e) {
      var deg = parseInt(e.target.value, 10) || 0;
      document.getElementById('val-radar').textContent = deg + '°';
      self.rig.radarMode = 'MANUAL';
      self.rig.radarManualAngle = (deg * Math.PI) / 180;
      setGroupActive('[data-radar]', 'data-radar', '');
    });
    document.getElementById('chk-radar-cone').addEventListener('change', function (e) { self.rig.radarConeVisible = e.target.checked; });

    document.querySelectorAll('[data-turret]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.rig.turretMode = btn.getAttribute('data-turret');
        setGroupActive('[data-turret]', 'data-turret', self.rig.turretMode);
      });
    });
    document.getElementById('rng-turret').addEventListener('input', function (e) {
      var deg = parseInt(e.target.value, 10) || 0;
      document.getElementById('val-turret').textContent = deg + '°';
      self.rig.turretMode = 'MANUAL';
      self.rig.turretManualAngle = (deg * Math.PI) / 180;
      setGroupActive('[data-turret]', 'data-turret', '');
    });
    document.getElementById('btn-fire-salvo').addEventListener('click', function () {
      self.rig.fireBroadside(self.currentModel);
      self.syncControlsFromRig();
    });

    document.getElementById('btn-launch-torp').addEventListener('click', function () { self.rig.launchTorpedo(self.currentModel); });
    document.getElementById('chk-auto-torp').addEventListener('change', function (e) {
      self.rig.torpedoAutoSalvo = e.target.checked;
      if (e.target.checked) self.rig.launchTorpedo(self.currentModel);
    });
    document.getElementById('chk-submerge').addEventListener('change', function (e) { self.rig.submergeMode = e.target.checked; });

    document.getElementById('chk-deck-jets').addEventListener('change', function (e) { self.rig.deckJetsVisible = e.target.checked; });
    document.querySelectorAll('[data-air]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.rig.airMode = btn.getAttribute('data-air');
        self.rig.airTime = 0;
        self.rig.airPaused = false;
        self.rig.deckJetsVisible = true;
        self.syncControlsFromRig();
      });
    });
    document.getElementById('btn-air-pause').addEventListener('click', function () {
      self.rig.airPaused = !self.rig.airPaused;
      self.syncControlsFromRig();
    });

    // ASCII Render & Height
    document.querySelectorAll('[data-rmode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.engine.renderMode = btn.getAttribute('data-rmode');
        setGroupActive('[data-rmode]', 'data-rmode', self.engine.renderMode);
      });
    });
    document.querySelectorAll('[data-dens]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.engine.density = btn.getAttribute('data-dens');
        setGroupActive('[data-dens]', 'data-dens', self.engine.density);
      });
    });
    document.getElementById('btn-normals').addEventListener('click', function (e) {
      self.engine.normalMode = (self.engine.normalMode === 'SMOOTH') ? 'FLAT' : 'SMOOTH';
      e.target.textContent = 'Normals: ' + (self.engine.normalMode === 'FLAT' ? 'Flat' : 'Smooth');
    });
    document.getElementById('rng-deck-y').addEventListener('input', function (e) {
      self.rig.deckOffsetY = parseFloat(e.target.value) || 0;
      document.getElementById('val-deck-y').textContent = (self.rig.deckOffsetY >= 0 ? '+' : '') + self.rig.deckOffsetY.toFixed(2);
    });
    document.getElementById('chk-spin').addEventListener('change', function (e) { self.engine.autoSpin = e.target.checked; });
    document.getElementById('chk-grid').addEventListener('change', function (e) { self.engine.showGrid = e.target.checked; });

    // Keyboard Arrow Keys for Model Pitch/Yaw Rotation
    window.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'select' || tag === 'textarea' || (tag === 'input' && ['text', 'number', 'range'].indexOf(e.target.type) >= 0)) return;
      var k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault();
        self.keys[k] = true;
      }
    });
    window.addEventListener('keyup', function (e) {
      self.keys[e.key.toLowerCase()] = false;
    });
    window.addEventListener('blur', function () {
      self.keys = {};
      self.holdAction = null;
    });
  };

  App.prototype.bindCanvasControls = function () {
    var canvas = document.getElementById('gl-canvas');
    var self = this;

    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('mousedown', function (e) {
      e.preventDefault();
      var isPan = (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey));
      self.dragState = { mode: isPan ? 'PAN' : 'ORBIT', lastX: e.clientX, lastY: e.clientY };
    });

    window.addEventListener('mousemove', function (e) {
      var pt = self.engine.screenToWorld(e.clientX, e.clientY, 0);
      if (pt) self.cursorWorld = pt;
      if (!self.dragState) return;
      var dx = e.clientX - self.dragState.lastX;
      var dy = e.clientY - self.dragState.lastY;
      self.dragState.lastX = e.clientX;
      self.dragState.lastY = e.clientY;
      if (self.dragState.mode === 'ORBIT') self.engine.orbitBy(dx * 0.009, dy * 0.0075);
      else self.engine.panBy(dx, dy);
    });

    window.addEventListener('mouseup', function () {
      self.dragState = null;
    });

    canvas.addEventListener('dblclick', function () {
      self.engine.setPreset('RESET');
    });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      self.engine.zoomBy(e.deltaY);
    }, { passive: false });
  };

  window.addEventListener('DOMContentLoaded', function () {
    var app = new App();
    AMV.app = app;
    app.init();
  });
})(typeof window !== 'undefined' ? window : globalThis);
