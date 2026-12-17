(function (BB) {
  'use strict';

  BB.UIController = function (renderer) {
    this.renderer = renderer;
    this.state = null;
    this.selectedShipId = null;
    this.hoverPos = null;
    this.previewPath = null;
    this.activeRadarCone = null;
    this.lastHoverCellKey = null;
    this.lastZoomTier = null;
    this.modalMode = null;
    this.wireLogs = [];
    this.cacheDom();
    this.bindEvents();
  };

  BB.UIController.prototype.cacheDom = function () {
    this.dom = {
      seedBadge: document.getElementById('hud-seed-val'),
      zoomBadge: document.getElementById('hud-zoom-tier'),
      coordReadout: document.getElementById('hud-hover-coord'),
      langBar: document.getElementById('hud-lang-bar'),
      btnNewMap: document.getElementById('btn-new-map'),
      btnArch: document.getElementById('btn-arch'),
      btnHelp: document.getElementById('btn-help'),
      btnEndTurn: document.getElementById('btn-end-turn'),
      lblFleetTitle: document.getElementById('lbl-fleet-title'),
      fleetStrip: document.getElementById('fleet-roster-strip'),
      lblInspectorTitle: document.getElementById('lbl-inspector-title'),
      inspectorCoord: document.getElementById('inspector-coord'),
      inspectorBody: document.getElementById('inspector-body'),
      lblLogTitle: document.getElementById('lbl-log-title'),
      wireList: document.getElementById('wire-list'),
      btnGrid: document.getElementById('btn-toggle-grid'),
      btnAscii: document.getElementById('btn-cycle-ascii'),
      btnPalette: document.getElementById('btn-toggle-palette'),
      btnWeather: document.getElementById('btn-toggle-weather'),
      btnSfx: document.getElementById('btn-toggle-sfx'),
      btnIslandCam: document.getElementById('btn-island-cam'),
      btnResetCam: document.getElementById('btn-reset-cam'),
      modalBackdrop: document.getElementById('modal-backdrop'),
      modalTitle: document.getElementById('modal-title'),
      modalContent: document.getElementById('modal-content'),
      btnModalClose: document.getElementById('btn-modal-close')
    };
  };

  BB.UIController.prototype.bindEvents = function () {
    var self = this;
    this.dom.btnNewMap.addEventListener('click', function () { self.onNewSeedMap(); });
    this.dom.btnArch.addEventListener('click', function () { self.openModal('ARCH'); });
    this.dom.btnHelp.addEventListener('click', function () { self.openModal('HELP'); });
    this.dom.btnEndTurn.addEventListener('click', function () { self.onEndTurnReset(); });
    this.dom.btnGrid.addEventListener('click', function () { self.onToggleGrid(); });
    this.dom.btnAscii.addEventListener('click', function () { self.onCycleAscii(); });
    this.dom.btnPalette.addEventListener('click', function () { self.onTogglePalette(); });
    this.dom.btnWeather.addEventListener('click', function () { self.onToggleWeather(); });
    this.dom.btnSfx.addEventListener('click', function () { self.onToggleSfx(); });
    this.dom.btnIslandCam.addEventListener('click', function () { self.onFocusLargestIsland(); });
    this.dom.btnResetCam.addEventListener('click', function () { self.onResetFleetCam(); });
    this.dom.btnModalClose.addEventListener('click', function () { self.closeModal(); });
    this.dom.modalBackdrop.addEventListener('click', function (e) {
      if (e.target === self.dom.modalBackdrop) self.closeModal();
    });
    this.renderLangBar();
  };

  BB.UIController.prototype.renderLangBar = function () {
    var self = this;
    var langs = [{ code: 'en', label: 'EN' }, { code: 'vi', label: 'VI' }, { code: 'zh-CN', label: '简体' }];
    var html = '';
    var cur = BB.i18n.getLang();
    for (var i = 0; i < langs.length; i++) {
      html += '<button class="lang-btn ' + (cur === langs[i].code ? 'active' : '') + '" data-lang="' + langs[i].code + '">' + langs[i].label + '</button>';
    }
    this.dom.langBar.innerHTML = html;
    var btns = this.dom.langBar.querySelectorAll('.lang-btn');
    for (var j = 0; j < btns.length; j++) {
      btns[j].addEventListener('click', function () {
        BB.i18n.setLang(this.dataset.lang);
        BB.Audio.playClick();
        self.renderLangBar();
        self.refreshAllUI();
      });
    }
  };

  BB.UIController.prototype.startNewSandbox = function (seedStr, immediateCam) {
    this.state = BB.SandboxState.createState(seedStr || BB.randomSeedCode());
    this.selectedShipId = this.state.shipOrder[0]; // Default select BB-01 Dreadnought
    this.hoverPos = null;
    this.previewPath = null;
    this.lastHoverCellKey = null;
    this.recomputeSelectedCone();

    // Frame central ocean, islands, fog banks, and 6-ship Task Force in crisp Tactical Mid view
    var bb = this.state.ships[this.selectedShipId];
    this.renderer.flyTo(bb.x + 4, bb.z - 8, 28.0, 0.72, immediateCam !== false);
    this.wireLogs = [];
    var st = this.state.map.stats;
    this.pushLog(BB.i18n.t('log_boot', {
      seed: this.state.map.seed,
      islands: st.islands,
      houses: st.houses,
      trees: st.trees,
      vehicles: st.vehicles,
      fog: st.fogZones,
      storm: st.stormZones
    }));
    this.refreshAllUI();
  };

  BB.UIController.prototype.pushLog = function (text) {
    this.wireLogs.unshift('[T' + String(this.state ? this.state.turn : 1).padStart(2, '0') + '] ' + text);
    if (this.wireLogs.length > 18) this.wireLogs.length = 18;
    this.renderLogs();
  };

  BB.UIController.prototype.renderLogs = function () {
    var html = '';
    for (var i = 0; i < this.wireLogs.length; i++) {
      html += '<div class="wire-item">' + this.wireLogs[i] + '</div>';
    }
    this.dom.wireList.innerHTML = html;
  };

  BB.UIController.prototype.getUiContext = function () {
    return {
      selectedShipId: this.selectedShipId,
      hoverPos: this.hoverPos,
      previewPath: this.previewPath,
      activeRadarCone: this.activeRadarCone
    };
  };

  BB.UIController.prototype.recomputeSelectedCone = function () {
    if (!this.state || !this.selectedShipId) {
      this.activeRadarCone = null;
      return;
    }
    this.activeRadarCone = BB.SandboxState.computeShipRadarCone(this.state, this.selectedShipId);
  };

  BB.UIController.prototype.selectShip = function (shipId, flyClose) {
    if (!this.state || !this.state.ships[shipId]) return;
    this.selectedShipId = shipId;
    this.previewPath = null;
    this.lastHoverCellKey = null;
    this.recomputeSelectedCone();
    var s = this.state.ships[shipId];
    var v = BB.getVariant(s.variantId);
    BB.Audio.playSelect();
    this.pushLog(BB.i18n.t('log_select', {
      callsign: s.callsign,
      variant: BB.i18n.t(v.nameKey),
      coord: BB.formatCoord(s.x, s.z)
    }));
    if (flyClose) {
      this.renderer.flyToShipCloseUp(s);
    } else {
      this.renderer.flyTo(s.x, s.z, Math.min(this.renderer.camera.distance, 30.0), null, false);
    }
    this.refreshAllUI();
  };

  BB.UIController.prototype.selectShipByIndex = function (idx) {
    if (!this.state || idx < 0 || idx >= this.state.shipOrder.length) return;
    this.selectShip(this.state.shipOrder[idx], false);
  };

  BB.UIController.prototype.clearSelection = function () {
    this.selectedShipId = null;
    this.activeRadarCone = null;
    this.previewPath = null;
    this.renderer.spin360ShipId = null;
    this.refreshAllUI();
  };

  BB.UIController.prototype.onHoverWorld = function (hit, shiftKey) {
    this.hoverPos = hit;
    if (!hit || !hit.inBounds) {
      this.dom.coordReadout.textContent = BB.i18n.t('hud_coord_empty');
      this.previewPath = null;
      this.lastHoverCellKey = null;
      return;
    }

    var coordStr = BB.formatCoord(hit.x, hit.z);
    var terrainTxt = BB.i18n.t(hit.isLand ? 'terrain_island' : 'terrain_ocean');
    var wxTxt = BB.i18n.t('weather_' + hit.weather);
    var losStr = '';
    if (this.selectedShipId && this.state.ships[this.selectedShipId]) {
      var s = this.state.ships[this.selectedShipId];
      var los = BB.MapGenerator.checkLoS(this.state.map, s.x, s.z, hit.rawX, hit.rawZ, BB.LOS_BLOCK_HEIGHT);
      losStr = ' // ' + BB.i18n.t(los.clear ? 'lbl_los_clear' : 'lbl_los_blocked');
    }
    this.dom.coordReadout.textContent = coordStr + ' // ' + terrainTxt + ' // ' + wxTxt + losStr;

    var cellKey = (this.selectedShipId || '') + '|' + Math.floor(hit.rawX) + '|' + Math.floor(hit.rawZ) + '|' + (shiftKey ? 1 : 0);
    if (cellKey === this.lastHoverCellKey) return;
    this.lastHoverCellKey = cellKey;

    if (!shiftKey && !hit.isLand && !hit.ship && this.selectedShipId && this.state.ships[this.selectedShipId]) {
      var sel = this.state.ships[this.selectedShipId];
      if (sel.side === 'PLAYER') {
        this.previewPath = BB.MapGenerator.findWaterPath(this.state.map, sel.x, sel.z, hit.rawX, hit.rawZ, BB.getEffectiveSpeed(sel) * 2.5);
        return;
      }
    }
    this.previewPath = null;
  };

  BB.UIController.prototype.onLeftClick = function (hit) {
    if (!hit) return;
    if (hit.ship) {
      this.selectShip(hit.ship.id, false);
    } else {
      // Left-Click on water/land ONLY inspects/selects coordinate, NEVER moves or fires!
      BB.Audio.playClick();
      this.dom.inspectorCoord.textContent = BB.formatCoord(hit.x, hit.z);
    }
  };

  BB.UIController.prototype.onRightClick = function (hit, shiftKey) {
    if (!hit || !this.selectedShipId) return;
    var ship = this.state.ships[this.selectedShipId];
    if (!ship || ship.side !== 'PLAYER') return;

    if (shiftKey || hit.isLand || hit.ship) {
      var resAim = BB.SandboxState.aimAt(this.state, ship.id, hit.rawX, hit.rawZ);
      if (resAim.ok) {
        BB.Audio.playTurretSlew();
        this.recomputeSelectedCone();
        this.pushLog(BB.i18n.t('log_aim', { callsign: ship.callsign, bearing: BB.formatBearing(resAim.bearingDeg) }));
        this.refreshAllUI();
      }
      return;
    }

    var res = BB.SandboxState.commandMove(this.state, ship.id, hit.rawX, hit.rawZ);
    if (res.ok) {
      BB.Audio.playMoveEngine(ship.classId);
      this.renderer.startShipMoveAnim(ship.id, res.path);
      this.previewPath = null;
      this.recomputeSelectedCone();
      this.pushLog(BB.i18n.t('log_move', {
        callsign: ship.callsign,
        coord: BB.formatCoord(ship.x, ship.z),
        km: BB.formatKm(res.dist)
      }));
      this.refreshAllUI();
    }
  };

  BB.UIController.prototype.onZoomCloseUp = function () {
    if (!this.selectedShipId && this.state.shipOrder.length > 0) {
      this.selectedShipId = this.state.shipOrder[0];
      this.recomputeSelectedCone();
    }
    var ship = this.state.ships[this.selectedShipId];
    if (ship) {
      BB.Audio.playSelect();
      this.renderer.flyToShipCloseUp(ship);
    }
  };

  BB.UIController.prototype.onZoomStrategic = function () {
    BB.Audio.playClick();
    this.renderer.spin360ShipId = null;
    this.renderer.flyToStrategicOverview();
  };

  BB.UIController.prototype.onToggleSpin360 = function () {
    if (!this.selectedShipId) return;
    BB.Audio.playClick();
    this.renderer.toggleSpin360(this.selectedShipId);
  };

  BB.UIController.prototype.onFocusLargestIsland = function () {
    if (!this.state || !this.state.map || this.state.map.islands.length === 0) return;
    var best = this.state.map.islands[0];
    for (var i = 1; i < this.state.map.islands.length; i++) {
      var isl = this.state.map.islands[i];
      if ((isl.props.vehicles.length > 0 && best.props.vehicles.length === 0) ||
          (isl.props.vehicles.length === best.props.vehicles.length && isl.cells.length > best.cells.length)) {
        best = isl;
      }
    }
    var road = best.props.roads && best.props.roads[0];
    var target = road ? road[Math.floor(road.length * 0.5)] : (best.props.houses[0] || { x: best.cx, z: best.cz });
    BB.Audio.playSelect();
    this.renderer.flyTo(target.x, target.z, 5.8, 0.52, false, 0.55);
  };

  BB.UIController.prototype.onResetFleetCam = function () {
    BB.Audio.playClick();
    this.renderer.spin360ShipId = null;
    this.renderer.flyTo(50, 74, 28.0, 0.72, false, 0.0);
  };

  BB.UIController.prototype.onNewSeedMap = function () {
    BB.Audio.playMapGen();
    this.startNewSandbox(BB.randomSeedCode(), false);
  };

  BB.UIController.prototype.onEndTurnReset = function () {
    BB.Audio.playClick();
    var t = BB.SandboxState.resetTurn(this.state);
    this.pushLog(BB.i18n.t('log_turn_reset', { turn: t }));
    this.refreshAllUI();
  };

  BB.UIController.prototype.onToggleGrid = function () {
    BB.Audio.playClick();
    this.renderer.showGrid = !this.renderer.showGrid;
    this.refreshButtonsOnly();
  };

  BB.UIController.prototype.onCycleAscii = function () {
    BB.Audio.playClick();
    var idx = BB.DENSITY_ORDER.indexOf(this.renderer.density);
    this.renderer.density = BB.DENSITY_ORDER[(idx + 1) % BB.DENSITY_ORDER.length];
    this.refreshButtonsOnly();
  };

  BB.UIController.prototype.onTogglePalette = function () {
    BB.Audio.playClick();
    this.renderer.accentMode = !this.renderer.accentMode;
    this.refreshButtonsOnly();
  };

  BB.UIController.prototype.onToggleWeather = function () {
    BB.Audio.playClick();
    this.renderer.showWeather = !this.renderer.showWeather;
    this.refreshButtonsOnly();
  };

  BB.UIController.prototype.onToggleSfx = function () {
    BB.Audio.toggleMute();
    this.refreshButtonsOnly();
  };

  BB.UIController.prototype.isModalOpen = function () {
    return !!this.modalMode;
  };

  BB.UIController.prototype.openModal = function (mode) {
    this.modalMode = mode;
    BB.Audio.playClick();
    this.dom.modalTitle.textContent = BB.i18n.t(mode === 'ARCH' ? 'modal_arch_title' : 'modal_help_title');
    this.dom.btnModalClose.textContent = BB.i18n.t('modal_close');
    this.dom.modalContent.innerHTML = BB.i18n.t(mode === 'ARCH' ? 'arch_html' : 'help_html');
    this.dom.modalBackdrop.classList.remove('hidden');
  };

  BB.UIController.prototype.closeModal = function () {
    this.modalMode = null;
    this.dom.modalBackdrop.classList.add('hidden');
  };

  BB.UIController.prototype.tickUpdate = function () {
    if (!this.renderer) return;
    var tier = this.renderer.getSemanticZoomTier();
    if (tier !== this.lastZoomTier) {
      this.lastZoomTier = tier;
      var key = tier === 'CLOSEUP' ? 'zoom_closeup' : (tier === 'TACTICAL' ? 'zoom_tactical' : 'zoom_strategic');
      this.dom.zoomBadge.textContent = BB.i18n.t(key);
    }
  };

  BB.UIController.prototype.refreshButtonsOnly = function () {
    this.dom.btnNewMap.textContent = BB.i18n.t('btn_new_map');
    this.dom.btnArch.textContent = BB.i18n.t('btn_arch_spec');
    this.dom.btnHelp.textContent = BB.i18n.t('btn_controls');
    this.dom.btnEndTurn.textContent = BB.i18n.t('btn_end_turn');
    this.dom.lblFleetTitle.textContent = BB.i18n.t('panel_fleet');
    this.dom.lblInspectorTitle.textContent = BB.i18n.t('panel_inspector');
    this.dom.lblLogTitle.textContent = BB.i18n.t('panel_log');
    this.dom.btnGrid.textContent = BB.i18n.t(this.renderer.showGrid ? 'btn_grid_on' : 'btn_grid_off');
    this.dom.btnGrid.classList.toggle('active', this.renderer.showGrid);
    this.dom.btnAscii.textContent = BB.i18n.t('btn_ascii_prefix') + this.renderer.density;
    this.dom.btnPalette.textContent = BB.i18n.t(this.renderer.accentMode ? 'btn_palette_color' : 'btn_palette_mono');
    this.dom.btnWeather.textContent = BB.i18n.t(this.renderer.showWeather ? 'btn_weather_on' : 'btn_weather_off');
    this.dom.btnWeather.classList.toggle('active', this.renderer.showWeather);
    this.dom.btnSfx.textContent = BB.i18n.t(BB.Audio.isMuted() ? 'btn_sfx_off' : 'btn_sfx_on');
    this.dom.btnIslandCam.textContent = BB.i18n.t('btn_island_cam');
    this.dom.btnResetCam.textContent = BB.i18n.t('btn_reset_cam');
  };

  BB.UIController.prototype.renderRoster = function () {
    var self = this;
    var ships = BB.SandboxState.getPlayerShips(this.state);
    var html = '';
    for (var i = 0; i < ships.length; i++) {
      var s = ships[i];
      var sel = s.id === this.selectedShipId ? 'active' : '';
      html += '<button class="roster-chip ' + sel + '" data-sid="' + s.id + '">' +
        '<span>[' + (i + 1) + '] ' + s.callsign + '</span>' +
        '<span class="chip-cls">' + s.classId + '</span></button>';
    }
    this.dom.fleetStrip.innerHTML = html;
    var chips = this.dom.fleetStrip.querySelectorAll('.roster-chip');
    for (var c = 0; c < chips.length; c++) {
      chips[c].addEventListener('click', function () {
        self.selectShip(this.dataset.sid, false);
      });
    }
  };

  BB.UIController.prototype.renderInspector = function () {
    var self = this;
    if (!this.state || !this.selectedShipId || !this.state.ships[this.selectedShipId]) {
      this.dom.inspectorCoord.textContent = '--';
      this.dom.inspectorBody.innerHTML = '<div class="dim-note">Left-Click a ship or press [1]-[6].</div>';
      return;
    }

    var s = this.state.ships[this.selectedShipId];
    var v = BB.getVariant(s.variantId);
    var spd = BB.getEffectiveSpeed(s);
    var rdrRange = BB.getEffectiveRadarRange(s);
    this.dom.inspectorCoord.textContent = BB.formatCoord(s.x, s.z);

    var html = '';
    html += '<div class="ins-row"><span class="ins-lbl">' + BB.i18n.t('lbl_class_variant') + '</span><span class="ins-val">' + s.callsign + ' · ' + BB.i18n.t(v.nameKey) + '</span></div>';
    html += '<div class="ins-row"><span class="ins-lbl">' + BB.i18n.t('lbl_heading_speed') + '</span><span class="ins-val">' + BB.formatBearing(BB.headingToBearingDeg(s.heading)) + ' // ' + BB.formatKm(spd) + '</span></div>';

    // Modular Hull Sections (interactive test controls for M1 close-up & nameplate states)
    html += '<div class="sub-head">' + BB.i18n.t('lbl_hull_sections') + '</div>';
    html += '<div class="sec-grid">';
    var secLabels = { BOW: 'sec_bow', MIDSHIP: 'sec_mid', STERN: 'sec_stern' };
    for (var si = 0; si < BB.SECTIONS.length; si++) {
      var sk = BB.SECTIONS[si];
      var sec = s.sections[sk];
      var stKey = sec.hp <= 0 ? 'sec_state_dest' : (sec.hp < sec.maxHp * 0.65 ? 'sec_state_dmg' : 'sec_state_ok');
      var stCls = sec.hp <= 0 ? 'st-dest' : (sec.hp < sec.maxHp * 0.65 ? 'st-dmg' : 'st-ok');
      html += '<button class="sec-btn ' + stCls + '" data-sec="' + sk + '">' +
        '<div>' + BB.i18n.t(secLabels[sk]) + '</div>' +
        '<div>' + sec.hp + '/' + sec.maxHp + ' (' + BB.i18n.t(stKey) + ')</div></button>';
    }
    html += '</div>';

    // Weapon & Range Ring Selector
    html += '<div class="sub-head">' + BB.i18n.t('lbl_weapons') + '</div>';
    html += '<div class="wpn-list">';
    for (var wi = 0; wi < v.weapons.length; wi++) {
      var wid = v.weapons[wi];
      var wDef = BB.WEAPONS[wid];
      var effR = BB.getEffectiveWeaponRange(s, wid);
      var rangeLbl = wDef.tier === BB.WEAPON_TIERS.MAP_WIDE ? BB.i18n.t('tier_MAP_WIDE') : BB.formatKm(effR);
      var isActive = s.selectedWeaponId === wid;
      html += '<button class="wpn-btn ' + (isActive ? 'active' : '') + '" data-wid="' + wid + '">' +
        '<span>' + BB.i18n.t(wDef.nameKey) + '</span>' +
        '<span class="wpn-meta">' + BB.i18n.t('tier_' + wDef.tier) + ' · ' + rangeLbl + '</span></button>';
    }
    html += '</div>';

    // Sensors & EMCON
    if (s.side === 'PLAYER') {
      html += '<div class="sub-head">' + BB.i18n.t('lbl_sensors_stance') + ' (' + BB.formatKm(rdrRange) + ' / ' + v.radarArcDeg + '°)</div>';
      html += '<div class="btn-row">';
      html += '<button id="btn-ins-radar" class="' + (s.radarActive ? 'active' : '') + '">' + BB.i18n.t(s.radarActive ? 'btn_radar_on' : 'btn_radar_off') + '</button>';
      html += '<button id="btn-ins-emcon" class="' + (s.emconSilent ? 'active' : '') + '">' + BB.i18n.t(s.emconSilent ? 'btn_emcon_on' : 'btn_emcon_off') + '</button>';
      if (BB.CLASSES[s.classId].canSubmerge) {
        html += '<button id="btn-ins-sub" class="' + (s.submerged ? 'active' : '') + '">' + BB.i18n.t(s.submerged ? 'btn_sub_down' : 'btn_sub_up') + '</button>';
      }
      html += '</div>';
    }

    // Semantic Zoom Camera Actions
    html += '<div class="sub-head">' + BB.i18n.t('lbl_camera_actions') + '</div>';
    html += '<div class="btn-row">';
    html += '<button id="btn-ins-close">' + BB.i18n.t('btn_zoom_close') + '</button>';
    html += '<button id="btn-ins-spin">' + BB.i18n.t('btn_spin_360') + '</button>';
    html += '<button id="btn-ins-strat">' + BB.i18n.t('btn_zoom_strategic') + '</button>';
    html += '</div>';

    this.dom.inspectorBody.innerHTML = html;

    // Bind dynamic inspector controls
    var secBtns = this.dom.inspectorBody.querySelectorAll('.sec-btn');
    for (var b = 0; b < secBtns.length; b++) {
      secBtns[b].addEventListener('click', function () {
        var sk2 = this.dataset.sec;
        var nextSt = BB.SandboxState.cycleSectionDamage(self.state, s.id, sk2);
        BB.Audio.playDamageAlert(nextSt === 'DEST');
        self.recomputeSelectedCone();
        self.pushLog(BB.i18n.t('log_section', { callsign: s.callsign, sec: sk2, state: nextSt }));
        self.refreshAllUI();
      });
    }

    var wpnBtns = this.dom.inspectorBody.querySelectorAll('.wpn-btn');
    for (var w = 0; w < wpnBtns.length; w++) {
      wpnBtns[w].addEventListener('click', function () {
        BB.Audio.playSelect();
        BB.SandboxState.selectWeapon(self.state, s.id, this.dataset.wid);
        self.refreshAllUI();
      });
    }

    var bRdr = document.getElementById('btn-ins-radar');
    if (bRdr) bRdr.addEventListener('click', function () {
      var st = BB.SandboxState.toggleRadar(self.state, s.id);
      BB.Audio.playRadarSweep(st);
      self.recomputeSelectedCone();
      self.pushLog(BB.i18n.t('log_radar', { callsign: s.callsign, state: st ? 'ON' : 'OFF' }));
      self.refreshAllUI();
    });

    var bEm = document.getElementById('btn-ins-emcon');
    if (bEm) bEm.addEventListener('click', function () {
      var st = BB.SandboxState.toggleEmcon(self.state, s.id);
      BB.Audio.playSonarPing();
      self.recomputeSelectedCone();
      self.pushLog(BB.i18n.t('log_emcon', { callsign: s.callsign, state: st ? 'SILENT' : 'OPEN' }));
      self.refreshAllUI();
    });

    var bSub = document.getElementById('btn-ins-sub');
    if (bSub) bSub.addEventListener('click', function () {
      var st = BB.SandboxState.toggleSubmerge(self.state, s.id);
      BB.Audio.playMoveEngine('SS');
      self.recomputeSelectedCone();
      self.pushLog(BB.i18n.t('log_sub', { callsign: s.callsign, state: st ? 'SUBMERGED' : 'SURFACED' }));
      self.refreshAllUI();
    });

    document.getElementById('btn-ins-close').addEventListener('click', function () { self.onZoomCloseUp(); });
    document.getElementById('btn-ins-spin').addEventListener('click', function () { self.onToggleSpin360(); });
    document.getElementById('btn-ins-strat').addEventListener('click', function () { self.onZoomStrategic(); });
  };

  BB.UIController.prototype.refreshAllUI = function () {
    if (!this.state) return;
    this.dom.seedBadge.textContent = BB.i18n.t('seed_label') + ': ' + this.state.map.seed;
    this.refreshButtonsOnly();
    this.renderRoster();
    this.renderInspector();
    this.tickUpdate();
  };
})(window.BB = window.BB || {});
