(function (root) {
  'use strict';

  var AMV = root.AMV = root.AMV || {};

  var I18N = {
    vi: {
      cam_close: 'Cận 1/3', cam_tact: 'Chiến thuật', cam_side: 'Ngang', cam_top: 'Từ trên', cam_bow: 'Mũi tàu', cam_reset: 'Mặc định',
      sec_models: 'THƯ MỤC MODEL 3D', btn_refresh: 'Làm mới', btn_folder: 'Chọn Folder', btn_file: 'Mở File',
      sec_telem: 'THÔNG SỐ MÔ HÌNH', lbl_arch: 'Loại tàu', lbl_tris: 'Số mặt', lbl_verts: 'Số đỉnh', lbl_dims: 'Thô (X·Y·Z)', lbl_rig: 'Rig sẵn',
      sec_nodes: 'CẤU TRÚC NODE',
      hint_controls: 'Chuột trái kéo: Xoay 360° · Chuột phải kéo / Shift: Di chuyển · Cuộn chuột: Zoom · Rê chuột trên biển: Ngắm Radar/Pháo',
      drop_prompt: 'THẢ FILE .GLB / .GPB / .GLTF / .OBJ / .STL / .PLY VÀO ĐÂY',
      sec_radar: '1. THÁP RADAR', btn_cursor: 'THEO CHUỘT', lbl_azimuth: 'Góc quay', chk_cone: 'Hiện nón quét Radar',
      sec_turret: '2. THÁP PHÁO & BẮN', btn_fire: 'Bắn Loạt Pháo (Salvo)',
      sec_torp: '3. THỦY LÔI & LẶN SÂU', btn_torp: 'Phóng Ngư Lôi', chk_autotorp: 'Tự phóng', chk_submerge: 'Chế độ Lặn (-2.2)',
      sec_air: '4. MÁY BAY TÀU SÂN BAY', chk_jets: 'Hiện tiêm kích trên boong', air_parked: 'Đậu boong', air_takeoff: 'Cất cánh', air_landing: 'Hạ cánh', air_cycle: 'Chu kỳ',
      air_pause: 'Tạm dừng', air_resume: 'Tiếp tục',
      sec_ascii: '5. ĐỒ HỌA ASCII & CĂN CHỈNH', lbl_deck_y: 'Cao độ boong', chk_spin: 'Tự xoay 360°', chk_grid: 'Lưới',
      phase_parked: 'CHẾ ĐỘ BOONG: ĐẬU SẴN SÀNG', phase_standby: 'SẴN SÀNG KIỂM TRA',
      phase_spool: 'CẤT CÁNH: TĂNG ÁP MÁY PHÓNG', phase_catapult: 'CẤT CÁNH: PHÓNG DỌC BOONG',
      phase_climb: 'CẤT CÁNH: LÊN ĐỘ CAO', phase_orbit: 'TUẦN TRA TRÊN KHÔNG',
      phase_downwind: 'HẠ CÁNH: VÀO VÒNG HẠ', phase_approach: 'HẠ CÁNH: HẠ DỐC -7°',
      phase_arrest: 'HẠ CÁNH: BẮT CÁP HÃM ĐÀ', phase_taxi: 'HẠ CÁNH: LĂN VÀO VỊ TRÍ'
    },
    en: {
      cam_close: 'Close 1/3', cam_tact: 'Tactical', cam_side: 'Side', cam_top: 'Top', cam_bow: 'Bow', cam_reset: 'Reset',
      sec_models: '3D MODELS FOLDER', btn_refresh: 'Refresh', btn_folder: 'Folder', btn_file: 'Load File',
      sec_telem: 'MODEL TELEMETRY', lbl_arch: 'Archetype', lbl_tris: 'Triangles', lbl_verts: 'Vertices', lbl_dims: 'Raw (X·Y·Z)', lbl_rig: 'Native Rig',
      sec_nodes: 'MESH NODES',
      hint_controls: 'Left-Drag: Orbit 360° · Right-Drag / Shift: Pan · Wheel: Zoom · Hover Sea: Aim Radar/Turret',
      drop_prompt: 'DROP .GLB / .GPB / .GLTF / .OBJ / .STL / .PLY HERE',
      sec_radar: '1. RADAR TOWER', btn_cursor: 'CURSOR', lbl_azimuth: 'Azimuth', chk_cone: 'Show Radar Sweep Cone',
      sec_turret: '2. TURRETS & GUNNERY', btn_fire: 'Fire Broadside Salvo',
      sec_torp: '3. TORPEDOES & SUBSURFACE', btn_torp: 'Launch Torpedo', chk_autotorp: 'Auto-Salvo', chk_submerge: 'Submerge (-2.2)',
      sec_air: '4. CARRIER AIR WING', chk_jets: 'Show Carrier Jets', air_parked: 'Parked', air_takeoff: 'Takeoff', air_landing: 'Landing', air_cycle: 'Loop',
      air_pause: 'Pause Animation', air_resume: 'Resume Animation',
      sec_ascii: '5. ASCII STYLE & ALIGNMENT', lbl_deck_y: 'Deck Height', chk_spin: '360° Turntable', chk_grid: 'Grid',
      phase_parked: 'AIR WING: DECK STAGED', phase_standby: 'INSPECTION STANDBY',
      phase_spool: 'TAKEOFF: CATAPULT SPOOL-UP', phase_catapult: 'TAKEOFF: DECK LAUNCH',
      phase_climb: 'TAKEOFF: CLIMB OUT', phase_orbit: 'AIRBORNE COMBAT ORBIT',
      phase_downwind: 'LANDING: DOWNWIND TURN', phase_approach: 'LANDING: -7° GLIDE SLOPE',
      phase_arrest: 'LANDING: ARRESTING WIRE', phase_taxi: 'LANDING: DECK TAXI'
    }
  };

  function App() {
    this.lang = 'vi';
    this.entries = [];
    this.activeName = '';
    this.currentModel = null;
    this.cursorWorld = null;
    this.localHandles = {};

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
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = this.t(key);
    }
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

    // Auto-load ?model=<name> if requested, otherwise aircraft-carrier.glb, else first entry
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
        for (var i = 0; i < this.entries.length; i++) {
          if (this.entries[i].name === 'aircraft-carrier.glb') { pref = this.entries[i]; break; }
        }
      }
      await this.selectEntry(pref || this.entries[0]);
    }

    var last = performance.now();
    var self = this;
    function tick(now) {
      var dt = (now - last) * 0.001;
      last = now;
      self.rig.update(dt, self.currentModel, self.cursorWorld);
      if (self.currentModel) {
        var fd = self.rig.buildFrameData(self.currentModel, self.currentModel.hasNativeRig);
        self.engine.render(dt, self.rig, fd);
        document.getElementById('hud-phase-pill').textContent = self.t(fd.phaseKey);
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

    // Fallback to static viewer/models-manifest.json (GitHub Pages mode)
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
    setGroupActive('[data-radar]', 'data-radar', r.radarMode);
    setGroupActive('[data-turret]', 'data-turret', r.turretMode);
    setGroupActive('[data-air]', 'data-air', r.airMode);
    setGroupActive('[data-rmode]', 'data-rmode', this.engine.renderMode);
    setGroupActive('[data-dens]', 'data-dens', this.engine.density);

    document.getElementById('chk-radar-cone').checked = r.radarConeVisible;
    document.getElementById('chk-auto-torp').checked = r.torpedoAutoSalvo;
    document.getElementById('chk-submerge').checked = r.submergeMode;
    document.getElementById('chk-deck-jets').checked = r.deckJetsVisible;
    document.getElementById('chk-spin').checked = this.engine.autoSpin;
    document.getElementById('chk-grid').checked = this.engine.showGrid;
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

    document.getElementById('btn-lang').addEventListener('click', function () {
      self.lang = (self.lang === 'vi') ? 'en' : 'vi';
      self.applyLang();
    });

    document.getElementById('btn-refresh').addEventListener('click', function () { self.discoverModels(); });
    document.getElementById('btn-open-folder').addEventListener('click', function () { document.getElementById('input-folder').click(); });
    document.getElementById('btn-open-file').addEventListener('click', function () { document.getElementById('input-file').click(); });
    document.getElementById('input-folder').addEventListener('change', function (e) { self.ingestFileList(e.target.files); });
    document.getElementById('input-file').addEventListener('change', function (e) { self.ingestFileList(e.target.files); });

    // Drag & Drop anywhere
    var dropOv = document.getElementById('drop-overlay');
    window.addEventListener('dragover', function (e) { e.preventDefault(); dropOv.classList.add('visible'); });
    window.addEventListener('dragleave', function (e) { if (e.relatedTarget === null) dropOv.classList.remove('visible'); });
    window.addEventListener('drop', function (e) {
      e.preventDefault();
      dropOv.classList.remove('visible');
      if (e.dataTransfer && e.dataTransfer.files) self.ingestFileList(e.dataTransfer.files);
    });

    // Camera presets
    document.querySelectorAll('[data-cam]').forEach(function (btn) {
      btn.addEventListener('click', function () { self.engine.setPreset(btn.getAttribute('data-cam')); });
    });

    // Radar controls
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
    document.getElementById('chk-radar-cone').addEventListener('change', function (e) {
      self.rig.radarConeVisible = e.target.checked;
    });

    // Turret controls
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

    // Torpedoes & Submerge
    document.getElementById('btn-launch-torp').addEventListener('click', function () {
      self.rig.launchTorpedo(self.currentModel);
    });
    document.getElementById('chk-auto-torp').addEventListener('change', function (e) {
      self.rig.torpedoAutoSalvo = e.target.checked;
      if (e.target.checked) self.rig.launchTorpedo(self.currentModel);
    });
    document.getElementById('chk-submerge').addEventListener('change', function (e) {
      self.rig.submergeMode = e.target.checked;
    });

    // Carrier Air Wing
    document.getElementById('chk-deck-jets').addEventListener('change', function (e) {
      self.rig.deckJetsVisible = e.target.checked;
    });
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

    // ASCII Style & Alignment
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
    document.getElementById('btn-rot90').addEventListener('click', function () {
      self.rig.extraYaw += Math.PI * 0.5;
    });
    document.getElementById('btn-flip180').addEventListener('click', function () {
      self.rig.extraYaw += Math.PI;
    });
    document.getElementById('rng-deck-y').addEventListener('input', function (e) {
      self.rig.deckOffsetY = parseFloat(e.target.value) || 0;
      document.getElementById('val-deck-y').textContent = (self.rig.deckOffsetY >= 0 ? '+' : '') + self.rig.deckOffsetY.toFixed(2);
    });
    document.getElementById('chk-spin').addEventListener('change', function (e) {
      self.engine.autoSpin = e.target.checked;
    });
    document.getElementById('chk-grid').addEventListener('change', function (e) {
      self.engine.showGrid = e.target.checked;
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
