(function (BB) {
  'use strict';

  BB.UIController = function (renderer) {
    this.renderer = renderer;
    this.input = null;
    this.state = null;
    this.sanitizedView = null;
    this.selectedShipId = null;
    this.commandMode = 'MOVE'; // 'MOVE' | 'ATTACK' | 'RADAR' | 'SATELLITE' | 'DEPLOY'
    this.hoverPos = null;
    this.previewPath = null;
    this.previewClamped = false;
    this.previewRawTarget = null;
    this.activeRadarCone = null;
    this.lastHoverCellKey = null;
    this.lastZoomTier = null;
    this.menuOpen = false;
    this.menuTab = 'GRAPHICS';
    this.aboutOpen = false;
    this.dossierVariantId = null;
    this.selectedFaction = 'UFN';
    this.selectedDifficulty = 'NORMAL';
    this.setupStep = 1;
    this.setupPlayerSide = 'BLUE';
    this.mmStartExpanded = false;
    this.mmShowDiff = false;
    this.onlineOpen = false;
    this.onlineTab = 'create';
    this.onlineCreateFaction = 'UFN';
    this.onlineCreatePreset = 'ARCHIPELAGO_CLASSIC';
    this.onlineStatusMsg = '';
    this.onlineStatusKind = '';
    this.onlineJoinPrefill = '';
    this.onlineServerOpen = false;
    this.onlineCopied = false;
    this.lastAirSpotMs = 0;
    this.logOpen = false;
    this.wireLogs = [];
    this.pendingImpacts = [];
    this.playbackHpMasks = null;
    this.isPlayingEnemyTurn = false;
    this.enemyPlaybackQueue = [];
    this.nextPlaybackMs = 0;
    this.pendingEnemyLogs = [];
    this.cacheDom();
    this.bindEvents();
  };

  BB.UIController.prototype.setInput = function (inp) {
    this.input = inp;
  };

  BB.UIController.prototype.cacheDom = function () {
    this.dom = {
      phasePill: document.getElementById('hud-phase-pill'),
      zoomPill: document.getElementById('hud-zoom-pill'),
      factionBadge: document.getElementById('tb-faction-badge'),
      onlineRoomPill: document.getElementById('online-room-pill'),
      coordReadout: document.getElementById('hud-coord-readout'),
      btnSkipEnemy: document.getElementById('btn-skip-enemy'),
      btnAnimSpeed: document.getElementById('btn-anim-speed'),
      btnSatHud: document.getElementById('btn-sat-hud'),
      btnLogToggle: document.getElementById('btn-log-toggle'),
      btnMenu: document.getElementById('btn-menu'),
      btnEndTurn: document.getElementById('btn-end-turn'),
      fleetPanel: document.getElementById('fleet-status-panel'),
      fspLogo: document.getElementById('fsp-faction-logo'),
      fspTitle: document.getElementById('fsp-title'),
      fspAliveCount: document.getElementById('fsp-alive-count'),
      fspCards: document.getElementById('fsp-cards'),
      bottomDock: document.getElementById('bottom-dock'),
      dockShipBanner: document.getElementById('dock-ship-banner'),
      commandBar: document.getElementById('dock-command-bar'),
      deployBanner: document.getElementById('deploy-banner'),
      logDrawer: document.getElementById('log-drawer'),
      wireList: document.getElementById('wire-list'),
      mainMenuBackdrop: document.getElementById('main-menu-backdrop'),
      mainMenuContent: document.getElementById('main-menu-content'),
      fleetBackdrop: document.getElementById('fleet-builder-backdrop'),
      fleetContent: document.getElementById('fleet-builder-content'),
      dossierBackdrop: document.getElementById('unit-dossier-backdrop'),
      dossierContent: document.getElementById('unit-dossier-content'),
      onlineBackdrop: document.getElementById('online-backdrop'),
      onlineContent: document.getElementById('online-content'),
      aboutBackdrop: document.getElementById('about-backdrop'),
      aboutContent: document.getElementById('about-content'),
      handoffBackdrop: document.getElementById('handoff-backdrop'),
      handoffContent: document.getElementById('handoff-content'),
      menuBackdrop: document.getElementById('menu-backdrop'),
      menuTabs: document.getElementById('menu-tabs'),
      menuBody: document.getElementById('menu-body'),
      btnMenuClose: document.getElementById('btn-menu-close'),
      menuTitle: document.getElementById('menu-title')
    };
  };

  BB.UIController.prototype.bindEvents = function () {
    var self = this;
    this.dom.btnMenu.addEventListener('click', function () { self.openMenu(self.menuTab); });
    this.dom.btnMenuClose.addEventListener('click', function () { self.closeMenu(); });
    this.dom.menuBackdrop.addEventListener('click', function (e) {
      if (e.target === self.dom.menuBackdrop) self.closeMenu();
    });
    if (this.dom.dossierBackdrop) {
      this.dom.dossierBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.dossierBackdrop) self.closeUnitDossier();
      });
    }
    if (this.dom.onlineBackdrop) {
      this.dom.onlineBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.onlineBackdrop && !(BB.OnlineClient && BB.OnlineClient.isActive())) {
          self.closeOnlineModal();
        }
      });
    }
    if (this.dom.aboutBackdrop) {
      this.dom.aboutBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.aboutBackdrop) self.closeAboutModal();
      });
    }
    this.dom.btnLogToggle.addEventListener('click', function () {
      BB.Audio.playClick();
      self.logOpen = !self.logOpen;
      self.dom.logDrawer.classList.toggle('hidden', !self.logOpen);
      self.dom.btnLogToggle.classList.toggle('active', self.logOpen);
    });
    if (this.dom.btnAnimSpeed) {
      this.dom.btnAnimSpeed.addEventListener('click', function () { self.onToggleAnimSpeed(); });
    }
    this.dom.btnSatHud.addEventListener('click', function () { self.toggleSatelliteMode(); });
    this.dom.btnEndTurn.addEventListener('click', function () { self.onEndTurn(); });
    this.dom.btnSkipEnemy.addEventListener('click', function () { self.finishEnemyPlayback(); });
  };

  BB.UIController.prototype.updateCrtState = function () {
    var crtOn = !this.state || this.state.phase === 'MAIN_MENU' || this.state.phase === 'FLEET_BUILDER' || this.onlineOpen;
    if (this.state && (this.state.phase === 'DEPLOY' || this.state.phase === 'BATTLE' || this.state.phase === 'GAME_OVER') && !this.onlineOpen) {
      crtOn = false;
    }
    if (BB.CrtEffect && BB.CrtEffect.setEnabled) BB.CrtEffect.setEnabled(crtOn);
    if (this.renderer && this.renderer.setCrtMode) this.renderer.setCrtMode(crtOn);
  };

  BB.UIController.prototype.getActiveSetupSide = function () {
    if (!this.state) return 'BLUE';
    if (this.state.mode === 'HOTSEAT') return this.setupPlayerSide || 'BLUE';
    if (this.state.mode === 'ONLINE') return this.state.localSide || 'BLUE';
    return 'BLUE';
  };

  BB.UIController.prototype.flushPendingImpacts = function () {
    if (!this.pendingImpacts || !this.pendingImpacts.length) return;
    var list = this.pendingImpacts.slice();
    this.pendingImpacts = [];
    for (var i = 0; i < list.length; i++) {
      var pi = list[i];
      if (!pi || pi.committed) continue;
      if (pi.type === 'CAP_ARRIVAL') {
        var capRes = BB.BattleState.commitPendingCapArrival(this.state, pi);
        if (capRes && capRes.ok) {
          this.pushLog(BB.i18n.t('log_cap_arrived', {
            callsign: pi.carrierCallsign || '--',
            coord: BB.formatCoord(pi.tx, pi.tz)
          }));
        }
        continue;
      }
      var imp = BB.BattleState.commitPendingImpact(this.state, pi);
      if (this.renderer && this.renderer.spawnImpactBurst && imp && imp.ok) {
        var bKind = imp.intercepted ? 'INTERCEPT' : (imp.hits.some(function (h) { return h.sunk; }) ? 'SINK' : (imp.hits.length > 0 ? 'HIT' : 'SPLASH'));
        this.renderer.spawnImpactBurst(imp.impactX, imp.impactZ, bKind);
      }
      if (imp && imp.ok && !imp.intercepted) {
        if (imp.reconAdded) this.pushLog(BB.i18n.t('log_fire_air_recon', { coord: BB.formatCoord(imp.impactX, imp.impactZ) }));
        for (var hi = 0; hi < imp.hits.length; hi++) {
          var hItem = imp.hits[hi];
          this.pushLog(BB.i18n.t('log_fire_hit', {
            callsign: pi.attackerCallsign || '--',
            target: hItem.callsign,
            sec: hItem.sectionId,
            dmg: hItem.damage,
            sunk: hItem.sunk ? ' [SUNK!]' : ''
          }));
        }
      }
    }
    if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
  };

  BB.UIController.prototype.onToggleAnimSpeed = function () {
    if (!this.renderer || !this.renderer.toggleAnimSpeedMode) return;
    this.renderer.toggleAnimSpeedMode();
    BB.Audio.playClick();
    this.refreshAllUI();
    if (this.menuOpen) this.renderMenuBody();
  };

  BB.UIController.prototype.initMatch = function (seedStr, mode, startPhase, mapPresetId, opts) {
    this.pendingImpacts = [];
    this.playbackHpMasks = null;
    this.onlineDeploySent = false;
    var pid = mapPresetId || (this.state ? this.state.mapPresetId : 'ARCHIPELAGO_CLASSIC');
    var phase = startPhase || 'MAIN_MENU';
    var stateOpts = Object.assign({
      playerFaction: this.selectedFaction,
      aiDifficulty: this.selectedDifficulty
    }, opts || {});
    this.state = BB.BattleState.createState(seedStr || BB.randomSeedCode(), mode || 'SKIRMISH', phase, pid, stateOpts);
    this.setupStep = 1;
    this.setupPlayerSide = 'BLUE';
    this.dossierVariantId = null;
    this.aboutOpen = false;
    this.onlineOpen = false;
    if (this.dom.onlineBackdrop) this.dom.onlineBackdrop.classList.add('hidden');
    this.logOpen = false;
    this.isPlayingEnemyTurn = false;
    this.enemyPlaybackQueue = [];
    this.pendingEnemyLogs = [];
    this.previewPath = null;
    this.previewClamped = false;
    this.previewRawTarget = null;
    if (this.renderer && this.renderer.clearCombatAnimations) this.renderer.clearCombatAnimations();
    if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
    this.dom.logDrawer.classList.add('hidden');
    this.wireLogs = [];
    var st = this.state.map.stats;
    var presetName = BB.i18n.t('map_' + this.state.map.presetId + '_name');
    this.pushLog(BB.i18n.t('log_boot', {
      preset: presetName,
      seed: this.state.map.seed,
      islands: st.islands,
      trees: st.trees,
      houses: st.houses
    }));
    this.syncSanitizedView();
    if (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY') {
      BB.Audio.setBgmMode(this.state.phase === 'BATTLE' ? 'battle' : 'menu');
      var viewSide = this.state.mode === 'ONLINE' ? (this.state.localSide || 'BLUE') : this.state.activeSide;
      var firstId = (this.state.shipOrder[viewSide] || [])[0];
      this.selectedShipId = firstId;
      this.commandMode = this.state.phase === 'DEPLOY' ? 'DEPLOY' : 'ATTACK';
      var s0 = this.state.ships[firstId];
      if (s0) this.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, true, 0.0);
    } else {
      BB.Audio.setBgmMode('menu');
      this.renderer.flyTo(150, 180, 175.0, 0.92, true, 0.0);
    }
    this.recomputeSelectedCone();
    this.updateCrtState();
    this.refreshAllUI();
  };

  BB.UIController.prototype.syncSanitizedView = function () {
    if (!this.state) return null;
    var side = (this.state.mode === 'HOTSEAT') ? this.state.activeSide : (this.state.mode === 'ONLINE' ? (this.state.localSide || 'BLUE') : 'BLUE');
    var view = BB.Sensors.sanitizeStateForSide(this.state, side);
    // While AI enemy turn playback is running, mask BLUE ships' HP/sunk strictly until observed impact hits!
    if (this.isPlayingEnemyTurn && this.playbackHpMasks && view && view.ships) {
      var maskedShips = {};
      var keys = Object.keys(view.ships);
      for (var i = 0; i < keys.length; i++) {
        var id = keys[i];
        var ship = view.ships[id];
        var mask = this.playbackHpMasks[id];
        if (mask) {
          maskedShips[id] = Object.assign({}, ship, {
            sections: mask.sections.map(function (sec) { return Object.assign({}, sec); }),
            sunk: mask.sunk
          });
        } else {
          maskedShips[id] = ship;
        }
      }
      view.ships = maskedShips;
    }
    this.sanitizedView = view;
    return this.sanitizedView;
  };

  BB.UIController.prototype.getRenderState = function () {
    return this.sanitizedView || this.state;
  };

  BB.UIController.prototype.getUiContext = function () {
    return {
      selectedShipId: this.selectedShipId,
      commandMode: this.commandMode,
      hoverPos: this.hoverPos,
      previewPath: this.previewPath,
      previewClamped: this.previewClamped,
      previewRawTarget: this.previewRawTarget,
      activeRadarCone: this.activeRadarCone,
      fleetPanelVisible: this.state && (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY') && !this.state.handoffPending
    };
  };

  BB.UIController.prototype.pushLog = function (text) {
    var tr = this.state ? this.state.turn : 1;
    this.wireLogs.unshift('[T' + String(tr).padStart(2, '0') + '] ' + text);
    if (this.wireLogs.length > 28) this.wireLogs.length = 28;
    var html = '';
    for (var i = 0; i < this.wireLogs.length; i++) html += '<div class="wire-item">' + this.wireLogs[i] + '</div>';
    this.dom.wireList.innerHTML = html;
  };

  BB.UIController.prototype.recomputeSelectedCone = function () {
    var view = this.getRenderState();
    var s = view && this.selectedShipId && view.ships[this.selectedShipId];
    if (!s || s.side !== view.viewerSide || s.submerged || (!s.radarActive && this.commandMode !== 'RADAR')) {
      this.activeRadarCone = null;
      return;
    }
    var overrideYaw = (this.commandMode === 'RADAR' && s.radarAimTargetYaw !== undefined) ? s.radarAimTargetYaw : undefined;
    this.activeRadarCone = BB.BattleState.computeShipRadarCone(this.state, s, overrideYaw);
  };

  BB.UIController.prototype.selectShip = function (shipId, flyClose) {
    if (this.isPlayingEnemyTurn) return;
    var view = this.getRenderState();
    if (!view || !view.ships[shipId]) return;
    var ship = view.ships[shipId];
    this.selectedShipId = shipId;
    this.previewPath = null;
    this.lastHoverCellKey = null;
    if (ship.side !== view.viewerSide) {
      BB.Audio.playClick();
      this.refreshAllUI();
      return;
    }
    BB.Audio.playSelect();
    if (this.state.phase === 'DEPLOY') this.commandMode = 'DEPLOY';
    this.recomputeSelectedCone();
    if (flyClose) this.renderer.flyToShipCloseUp(ship);
    else this.renderer.flyTo(ship.x, ship.z, Math.min(this.renderer.camera.distance, 68.0), null, false);
    this.refreshAllUI();
  };

  BB.UIController.prototype.selectShipByIndex = function (idx) {
    if (!this.state || this.isPlayingEnemyTurn) return;
    var order = this.state.shipOrder[this.state.activeSide] || [];
    if (idx >= 0 && idx < order.length) this.selectShip(order[idx], false);
  };

  BB.UIController.prototype.clearSelection = function () {
    if (this.commandMode === 'SATELLITE' || this.commandMode === 'RADAR') {
      this.commandMode = 'MOVE';
    } else {
      this.selectedShipId = null;
    }
    this.activeRadarCone = null;
    this.previewPath = null;
    this.previewClamped = false;
    this.previewRawTarget = null;
    this.renderer.spin360ShipId = null;
    this.refreshAllUI();
  };

  BB.UIController.prototype.toggleSatelliteMode = function () {
    if (!this.state || this.state.phase !== 'BATTLE' || this.isPlayingEnemyTurn) return;
    var sat = this.state.satellite[this.state.activeSide];
    if (!sat || sat.charges <= 0 || sat.cooldown > 0) return;
    BB.Audio.playClick();
    this.commandMode = (this.commandMode === 'SATELLITE') ? 'MOVE' : 'SATELLITE';
    this.recomputeSelectedCone();
    this.refreshAllUI();
  };

  // Strict Decoupled Cursor Tracking:
  // - RADAR mode: rotates Radar Dish + Live Occluded Cone ONLY (NEVER turns turrets!)
  // - ATTACK mode: turns Turrets ONLY when selected weapon is turreted (guns/missiles/torpedoes)
  BB.UIController.prototype.onHoverWorld = function (hit) {
    this.hoverPos = hit;
    if (!hit || !hit.inBounds) {
      this.dom.coordReadout.textContent = BB.i18n.t('hud_coord_empty');
      this.previewPath = null;
      this.previewClamped = false;
      this.previewRawTarget = null;
      this.lastHoverCellKey = null;
      return;
    }

    var coordStr = BB.formatCoord(hit.x, hit.z);
    var terrainKey = hit.isLand ? (hit.isCliff ? 'terrain_cliff' : 'terrain_island') : 'terrain_ocean';
    var wxKey = 'weather_' + hit.weather;
    var losTxt = '';
    var selShip = this.selectedShipId && this.state.ships[this.selectedShipId];
    if (selShip && !selShip.sunk && selShip.side === this.state.activeSide) {
      var los = BB.MapGenerator.checkLoS(this.state.map, selShip.x, selShip.z, hit.rawX, hit.rawZ, BB.LOS_BLOCK_HEIGHT);
      losTxt = ' // ' + BB.i18n.t(los.clear ? 'lbl_los_clear' : 'lbl_los_blocked');

      var angToMouse = Math.atan2(hit.rawZ - selShip.z, hit.rawX - selShip.x);
      if (this.commandMode === 'RADAR' && !selShip.submerged) {
        selShip.radarAimTargetYaw = angToMouse;
        this.recomputeSelectedCone();
      } else if (this.commandMode === 'ATTACK') {
        var selWpn = BB.WEAPONS[selShip.selectedWeaponId];
        if (selWpn && selWpn.turreted) {
          selShip.turretAimTargetYaw = angToMouse;
        }
      }
    }
    this.dom.coordReadout.textContent = coordStr + ' · ' + BB.i18n.t(terrainKey) + ' · ' + BB.i18n.t(wxKey) + losTxt;

    var key = (this.selectedShipId || '') + '|' + this.commandMode + '|' + Math.floor(hit.rawX) + '|' + Math.floor(hit.rawZ);
    if (key === this.lastHoverCellKey) return;
    this.lastHoverCellKey = key;

    // Clamped beyond-range water preview works even if cursor goes outside 1-hour movement range or over land!
    if (this.commandMode === 'MOVE' && selShip && !selShip.sunk && !selShip.hasMoved && !hit.ship && this.state.phase === 'BATTLE' && !this.isPlayingEnemyTurn) {
      var plan = BB.MapGenerator.findClampedWaterPath(this.state.map, selShip.x, selShip.z, hit.rawX, hit.rawZ, BB.getEffectiveSpeed(selShip));
      if (plan && plan.path && plan.path.length >= 2) {
        this.previewPath = plan.path;
        this.previewClamped = !!plan.clamped;
        this.previewRawTarget = { x: hit.rawX, z: hit.rawZ };
      } else {
        this.previewPath = null;
        this.previewClamped = false;
        this.previewRawTarget = null;
      }
    } else {
      this.previewPath = null;
      this.previewClamped = false;
      this.previewRawTarget = null;
    }
  };

  BB.UIController.prototype.onLeftClick = function (hit) {
    if (!hit || this.isPlayingEnemyTurn) return;
    if (hit.ship) {
      this.selectShip(hit.ship.id, false);
    } else {
      BB.Audio.playClick();
    }
  };

  BB.UIController.prototype.onRightClick = function (hit) {
    if (!hit || !this.state || this.isPlayingEnemyTurn) return;
    var self = this;
    var side = (this.state.mode === 'ONLINE' && this.state.phase === 'DEPLOY') ? (this.state.localSide || 'BLUE') : this.state.activeSide;

    if (this.state.mode === 'ONLINE' && this.state.phase === 'DEPLOY' && this.onlineDeploySent) return;
    if (this.state.mode === 'ONLINE' && this.state.phase === 'BATTLE' && this.state.activeSide !== (this.state.localSide || 'BLUE')) return;

    // 1. Satellite Recon Mode
    if (this.commandMode === 'SATELLITE' && this.state.phase === 'BATTLE') {
      var sRes = BB.BattleState.deploySatelliteRecon(this.state, side, hit.rawX, hit.rawZ);
      if (sRes.ok) {
        BB.Audio.playSatelliteScan();
        this.pushLog(BB.i18n.t('log_sat', { coord: BB.formatCoord(hit.rawX, hit.rawZ) }));
        this.commandMode = 'MOVE';
        this.syncSanitizedView();
        if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
        this.refreshAllUI();
      }
      return;
    }

    var ship = this.selectedShipId && this.state.ships[this.selectedShipId];
    if (!ship || ship.sunk || ship.side !== side) return;

    // 2. Secret Deployment
    if (this.state.phase === 'DEPLOY') {
      var dRes = BB.BattleState.placeShipInDeploy(this.state, ship.id, hit.rawX, hit.rawZ);
      if (dRes.ok) {
        BB.Audio.playMoveEngine(ship.classId);
        this.syncSanitizedView();
        if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
        this.refreshAllUI();
      }
      return;
    }

    if (this.state.phase !== 'BATTLE') return;

    // 3. Directional Radar Sweep Mode
    if (this.commandMode === 'RADAR') {
      var rRes = BB.BattleState.activateRadarSweep(this.state, ship.id, hit.rawX, hit.rawZ);
      if (rRes.ok) {
        BB.Audio.playRadarSweep(true);
        this.pushLog(BB.i18n.t('log_radar', { callsign: ship.callsign, brg: BB.formatBearing(rRes.bearingDeg) }));
        this.syncSanitizedView();
        if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
        this.commandMode = 'ATTACK';
        this.recomputeSelectedCone();
        this.refreshAllUI();
      }
      return;
    }

    // 4. Weapon Fire Mode — STRICT DEFERRED DAMAGE (HP drops & fireball erupts ONLY on physical impact!)
    if (this.commandMode === 'ATTACK') {
      var wId = ship.selectedWeaponId;
      var wDef = BB.WEAPONS[wId];
      var aimX = (hit.ship && hit.ship.side !== side) ? hit.x : hit.rawX;
      var aimZ = (hit.ship && hit.ship.side !== side) ? hit.z : hit.rawZ;
      var fRes = BB.BattleState.fireWeapon(this.state, ship.id, wId, aimX, aimZ, { deferImpact: true });
      if (fRes.ok) {
        if (wDef.isMine) {
          BB.Audio.playMineDeploy();
          this.pushLog(BB.i18n.t('log_mine_laid', { callsign: ship.callsign, coord: BB.formatCoord(aimX, aimZ) }));
          this.syncSanitizedView();
          this.refreshAllUI();
          return;
        }

        if (fRes.capDeployed) {
          BB.Audio.playAirStrike();
          this.pushLog(BB.i18n.t('log_cap_deployed', { callsign: ship.callsign, coord: BB.formatCoord(aimX, aimZ) }));
          var pcap = fRes.pendingCapArrival;
          if (pcap) this.pendingImpacts.push(pcap);
          var onCapArrive = function () {
            if (!pcap || pcap.committed) return;
            self.pendingImpacts = self.pendingImpacts.filter(function (item) { return item !== pcap; });
            var cImp = BB.BattleState.commitPendingCapArrival(self.state, pcap);
            if (cImp && cImp.ok) {
              self.pushLog(BB.i18n.t('log_cap_arrived', { callsign: ship.callsign, coord: BB.formatCoord(aimX, aimZ) }));
            }
            if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
            self.syncSanitizedView();
            self.recomputeSelectedCone();
            self.refreshAllUI();
          };
          this.renderer.spawnAirMissionAnim(Object.assign({}, fRes.trajectoryMeta, { side: ship.side, onImpact: onCapArrive }));
          this.syncSanitizedView();
          this.refreshAllUI();
          return;
        }

        if (fRes.dogfight) {
          this.pushLog(BB.i18n.t('log_dogfight', { coord: BB.formatCoord(aimX, aimZ) }));
        }

        var pi = fRes.pendingImpact;
        if (pi) this.pendingImpacts.push(pi);

        var onImpact = function () {
          if (!pi || pi.committed) return;
          self.pendingImpacts = self.pendingImpacts.filter(function (item) { return item !== pi; });
          var imp = BB.BattleState.commitPendingImpact(self.state, pi);
          if (imp.intercepted) {
            BB.Audio.playAegisIntercept();
            if (self.renderer && self.renderer.spawnImpactBurst) {
              self.renderer.spawnImpactBurst(imp.impactX, imp.impactZ, 'INTERCEPT');
            }
            self.pushLog(BB.i18n.t('log_intercept', { aegis: imp.interceptorCallsign, wpn: BB.i18n.t(wDef.nameKey) }));
          } else {
            if (imp.reconAdded) self.pushLog(BB.i18n.t('log_fire_air_recon', { coord: BB.formatCoord(imp.impactX, imp.impactZ) }));
            if (imp.hits.length > 0) {
              var anySunk = false;
              for (var hi = 0; hi < imp.hits.length; hi++) {
                var hItem = imp.hits[hi];
                if (hItem.sunk) anySunk = true;
                if (self.renderer && self.renderer.spawnImpactBurst) {
                  self.renderer.spawnImpactBurst(hItem.x, hItem.z, hItem.sunk ? 'SINK' : 'HIT');
                }
                self.pushLog(BB.i18n.t('log_fire_hit', {
                  callsign: ship.callsign,
                  target: hItem.callsign,
                  sec: hItem.sectionId,
                  dmg: hItem.damage,
                  sunk: hItem.sunk ? ' [SUNK!]' : ''
                }));
              }
              if (anySunk) BB.Audio.playSink();
              else BB.Audio.playExplosion(true);
            } else {
              BB.Audio.playExplosion(false);
              if (self.renderer && self.renderer.spawnImpactBurst) {
                self.renderer.spawnImpactBurst(imp.impactX, imp.impactZ, 'SPLASH');
              }
              self.pushLog(BB.i18n.t('log_fire_miss', { callsign: ship.callsign, coord: BB.formatCoord(imp.impactX, imp.impactZ) }));
            }
          }
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          self.syncSanitizedView();
          self.recomputeSelectedCone();
          self.refreshAllUI();
        };

        if (wId === 'CARRIER_AIR') {
          BB.Audio.playAirStrike();
          this.renderer.spawnAirMissionAnim(Object.assign({}, fRes.trajectoryMeta, { side: ship.side, onImpact: onImpact }));
        } else {
          if (wDef.tier === BB.WEAPON_TIERS.MAP_WIDE) BB.Audio.playMissileLaunch();
          else if (wDef.silent) BB.Audio.playTorpedo();
          else BB.Audio.playCannon();
          this.renderer.spawnProjectileAnim(Object.assign({}, fRes.trajectoryMeta, { onImpact: onImpact }));
        }

        this.syncSanitizedView();
        this.refreshAllUI();
      }
      return;
    }

    // 5. Move Mode (clamps beyond-range clicks to closest reachable water point!)
    var mRes = BB.BattleState.moveShip(this.state, ship.id, hit.rawX, hit.rawZ);
    if (mRes.ok) {
      this.renderer.startShipMoveAnim(ship.id, mRes.path);
      this.previewPath = null;
      this.previewClamped = false;
      this.previewRawTarget = null;
      if (mRes.mineHit) {
        BB.Audio.playMineBlast();
        if (this.renderer && this.renderer.spawnImpactBurst) {
          this.renderer.spawnImpactBurst(mRes.mineHit.x, mRes.mineHit.z, mRes.mineHit.sunk ? 'SINK' : 'HIT');
        }
        this.pushLog(BB.i18n.t('log_mine_hit', {
          callsign: ship.callsign,
          coord: BB.formatCoord(mRes.mineHit.x, mRes.mineHit.z),
          dmg: mRes.mineHit.damage
        }));
      } else {
        BB.Audio.playMoveEngine(ship.classId);
        this.pushLog(BB.i18n.t('log_move', { callsign: ship.callsign, coord: BB.formatCoord(ship.x, ship.z), km: BB.formatKm(mRes.dist) }));
      }
      this.syncSanitizedView();
      if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
      this.recomputeSelectedCone();
      this.refreshAllUI();
    }
  };

  BB.UIController.prototype.finishEnemyPlayback = function () {
    this.isPlayingEnemyTurn = false;
    this.playbackHpMasks = null;
    this.enemyPlaybackQueue = [];
    for (var i = 0; i < this.pendingEnemyLogs.length; i++) {
      var al = this.pendingEnemyLogs[i];
      var vObj = Object.assign({}, al.vars || {});
      if (vObj.wpn) vObj.wpn = BB.i18n.t(vObj.wpn);
      this.pushLog(BB.i18n.t(al.key, vObj));
    }
    this.pendingEnemyLogs = [];
    this.syncSanitizedView();
    var sideShips = BB.BattleState.getSideShips(this.state, this.state.activeSide).filter(function (s) { return !s.sunk; });
    if (sideShips.length > 0 && (!this.selectedShipId || !this.state.ships[this.selectedShipId] || this.state.ships[this.selectedShipId].sunk || this.state.ships[this.selectedShipId].side !== this.state.activeSide)) {
      this.selectedShipId = sideShips[0].id;
    }
    this.recomputeSelectedCone();
    this.refreshAllUI();
  };

  BB.UIController.prototype.onEndTurn = function () {
    if (!this.state || this.isPlayingEnemyTurn) return;
    BB.Audio.playClick();
    // Flush any player mid-flight shots cleanly before advancing turn
    this.flushPendingImpacts();

    if (this.state.phase === 'DEPLOY') {
      if (this.state.mode === 'ONLINE') {
        if (this.onlineDeploySent) return;
        var mySide = this.state.localSide || 'BLUE';
        var positions = BB.BattleState.exportDeployPositions(this.state, mySide);
        this.onlineDeploySent = true;
        if (BB.OnlineClient && BB.OnlineClient.sendDeployReady) {
          BB.OnlineClient.sendDeployReady(positions);
        }
        this.pushLog(BB.i18n.t('online_waiting'));
        if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
        this.refreshAllUI();
        return;
      }
      var res = BB.BattleState.startBattleFromDeploy(this.state);
      this.syncSanitizedView();
      if (res.started) {
        BB.Audio.setBgmMode('battle');
        this.commandMode = 'MOVE';
        var first = this.state.shipOrder.BLUE[0];
        if (first) this.selectedShipId = first;
      }
      if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
      this.refreshAllUI();
      return;
    }

    if (this.state.phase !== 'BATTLE') return;

    if (this.state.mode === 'ONLINE') {
      var localSide = this.state.localSide || 'BLUE';
      if (this.state.activeSide !== localSide) return;
      BB.BattleState.endTurn(this.state);
      if (BB.OnlineClient && BB.OnlineClient.sendTurnCommit) {
        BB.OnlineClient.sendTurnCommit({ turn: this.state.turn, activeSide: this.state.activeSide });
      }
      var oppName = (this.state.playerNames && this.state.playerNames[this.state.activeSide]) || this.state.activeSide;
      this.pushLog(BB.i18n.t('online_waiting_opp_turn', { name: oppName }));
      this.syncSanitizedView();
      if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
      this.refreshAllUI();
      return;
    }

    // Snapshot BLUE ship HP/sunk before AI executes so observed AI hits animate HP drops strictly on impact!
    var preEndBlueSnap = null;
    if (this.state.mode === 'SKIRMISH') {
      preEndBlueSnap = {};
      var bOrder = this.state.shipOrder.BLUE || [];
      for (var bi = 0; bi < bOrder.length; bi++) {
        var bs = this.state.ships[bOrder[bi]];
        if (!bs) continue;
        preEndBlueSnap[bs.id] = {
          sections: bs.sections.map(function (sec) { return Object.assign({}, sec); }),
          sunk: bs.sunk
        };
      }
    }

    var turnRes = BB.BattleState.endTurn(this.state);
    if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
    var hasShotObs = turnRes.observedEvents && turnRes.observedEvents.some(function (ev) { return ev.type === 'PROJECTILE_OBSERVED'; });
    if (turnRes.observedEvents && turnRes.observedEvents.length > 0 && this.state.mode === 'SKIRMISH') {
      this.isPlayingEnemyTurn = true;
      this.playbackHpMasks = hasShotObs ? preEndBlueSnap : null;
      this.enemyPlaybackQueue = turnRes.observedEvents.slice();
      this.pendingEnemyLogs = turnRes.aiLogs || [];
      this.nextPlaybackMs = performance.now() + 200;
      this.syncSanitizedView();
      this.refreshAllUI();
      return;
    }

    this.pendingEnemyLogs = turnRes.aiLogs || [];
    this.finishEnemyPlayback();
  };

  BB.UIController.prototype.onZoomCloseUp = function () {
    var view = this.getRenderState();
    var ship = view && this.selectedShipId && view.ships[this.selectedShipId];
    if (ship) { BB.Audio.playSelect(); this.renderer.flyToShipCloseUp(ship); }
  };

  BB.UIController.prototype.onZoomStrategic = function () {
    BB.Audio.playClick();
    this.renderer.spin360ShipId = null;
    this.renderer.flyToStrategicOverview();
  };

  BB.UIController.prototype.onToggleSpin360 = function () {
    if (this.selectedShipId) { BB.Audio.playClick(); this.renderer.toggleSpin360(this.selectedShipId); }
  };

  BB.UIController.prototype.onToggleGrid = function () {
    BB.Audio.playClick();
    this.renderer.showGrid = !this.renderer.showGrid;
    if (this.menuOpen) this.renderMenuBody();
  };

  BB.UIController.prototype.onResetFleetCam = function () {
    BB.Audio.playClick();
    this.renderer.spin360ShipId = null;
    var s = this.selectedShipId && this.state.ships[this.selectedShipId];
    var tx = s ? s.x : 150, tz = s ? s.z - 22 : (this.state.activeSide === 'RED' ? 42 : 248);
    this.renderer.flyTo(tx, tz, 68.0, 0.78, false, 0.0);
  };

  BB.UIController.prototype.onNewSeedMap = function () {
    BB.Audio.playMapGen();
    var pid = this.state ? this.state.mapPresetId : 'ARCHIPELAGO_CLASSIC';
    this.initMatch(BB.randomSeedCode(), this.state ? this.state.mode : 'SKIRMISH', 'BATTLE', pid);
  };

  BB.UIController.prototype.isMenuOpen = function () { return this.menuOpen; };
  BB.UIController.prototype.isBlockingModalOpen = function () {
    return !this.state || this.state.phase === 'MAIN_MENU' || this.state.phase === 'FLEET_BUILDER' ||
      !!this.dossierVariantId || this.aboutOpen || this.onlineOpen || this.state.phase === 'GAME_OVER' || !!this.state.handoffPending;
  };

  BB.UIController.prototype.openAboutModal = function () {
    var self = this;
    this.aboutOpen = true;
    BB.Audio.playClick();
    if (!this.dom.aboutBackdrop) return;
    this.dom.aboutBackdrop.classList.remove('hidden');
    this.dom.aboutContent.innerHTML =
      '<h3>' + BB.i18n.t('about_title') + '</h3>' +
      BB.i18n.t('about_body_html') +
      '<div style="display:flex;justify-content:flex-end;margin-top:14px;">' +
        '<button id="btn-about-close" class="btn-primary">' + BB.i18n.t('modal_close') + '</button>' +
      '</div>';
    document.getElementById('btn-about-close').addEventListener('click', function () { self.closeAboutModal(); });
  };

  BB.UIController.prototype.closeAboutModal = function () {
    this.aboutOpen = false;
    if (this.dom.aboutBackdrop) this.dom.aboutBackdrop.classList.add('hidden');
  };

  BB.UIController.prototype.openUnitDossier = function (variantId) {
    var self = this;
    var v = BB.getVariant(variantId);
    if (!v || !this.dom.dossierBackdrop) return;
    this.dossierVariantId = v.id;
    BB.Audio.playSelect();
    this.dom.dossierBackdrop.classList.remove('hidden');

    var stats = BB.getVariantStats(v.id);
    var fac = BB.FACTIONS && BB.FACTIONS[v.faction];
    var crestUrl = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[v.faction]) || '';
    var typeTitle = BB.i18n.t(v.nameKey);
    var roleTxt = BB.i18n.t(v.roleKey);
    var clsName = BB.i18n.t(BB.CLASSES[v.classId].nameKey);

    var statRows = [
      { key: 'stat_hp',        val: stats.totalHp, pct: Math.min(100, Math.round((stats.totalHp / 700) * 100)), col: '#36e885', unit: ' HP' },
      { key: 'stat_armor',     val: stats.armor, pct: Math.min(100, stats.armor), col: '#7adcff', unit: '' },
      { key: 'stat_speed',     val: stats.speed, pct: Math.min(100, Math.round((stats.speed / 80) * 100)), col: '#6bf0c6', unit: ' KM/H' },
      { key: 'stat_radar',     val: stats.radarRange, pct: Math.min(100, Math.round((stats.radarRange / 100) * 100)), col: '#88ffee', unit: ' KM' },
      { key: 'stat_sonar',     val: stats.sonarRange, pct: Math.min(100, Math.round((stats.sonarRange / 70) * 100)), col: '#57f2c7', unit: ' KM' },
      { key: 'stat_wpn_range', val: stats.maxWeaponRange >= 300 ? '300+' : stats.maxWeaponRange, pct: Math.min(100, Math.round((Math.min(300, stats.maxWeaponRange) / 300) * 100)), col: '#ffb86c', unit: ' KM' },
      { key: 'stat_firepower', val: stats.alphaDamage, pct: Math.min(100, Math.round((stats.alphaDamage / 110) * 100)), col: '#ff7b7e', unit: '' },
      { key: 'stat_stealth',   val: stats.stealthPct, pct: Math.min(100, stats.stealthPct), col: '#c0a6ff', unit: '%' }
    ];

    var statsHtml = '';
    for (var si = 0; si < statRows.length; si++) {
      var sr = statRows[si];
      statsHtml +=
        '<div class="dossier-stat-row">' +
          '<span class="dossier-stat-lbl">' + BB.i18n.t(sr.key) + '</span>' +
          '<div class="dossier-bar-track"><div class="dossier-bar-fill" style="width:' + sr.pct + '%;background:' + sr.col + ';"></div></div>' +
          '<span class="dossier-stat-val">' + sr.val + sr.unit + '</span>' +
        '</div>';
    }

    var abHtml = '';
    for (var wi = 0; wi < v.weapons.length; wi++) {
      var wid = v.weapons[wi];
      var wDef = BB.WEAPONS[wid];
      if (!wDef) continue;
      var wRange = BB.getEffectiveWeaponRange({ variantId: v.id, sections: [] }, wid);
      var rStr = wRange >= 300 ? 'MAP-WIDE (450 KM)' : (wRange + ' KM');
      var aStr = wDef.ammo > 0 ? (' · ' + wDef.ammo + 'x') : '';
      abHtml += '<span class="dossier-wpn-badge">' + BB.i18n.t(wDef.nameKey) + ' (' + rStr + aStr + ')</span>';
    }
    if (v.specialKeys) {
      for (var sp = 0; sp < v.specialKeys.length; sp++) {
        abHtml += '<span class="dossier-ab-badge">' + BB.i18n.t(v.specialKeys[sp]) + '</span>';
      }
    }

    var activeSide = this.getActiveSetupSide();
    var canAdd = this.state && this.state.phase === 'FLEET_BUILDER' && this.state.drafts[activeSide].length < 6;
    var loreTxt = v.loreKey ? BB.i18n.t(v.loreKey) : roleTxt;
    var strTxt = v.strengthsKey ? BB.i18n.t(v.strengthsKey) : '';
    var wkTxt = v.weaknessesKey ? BB.i18n.t(v.weaknessesKey) : '';

    this.dom.dossierContent.innerHTML =
      '<div class="dossier-wrap">' +
        '<div class="dossier-header">' +
          '<div class="dossier-title-group">' +
            (crestUrl ? '<img class="dossier-faction-crest" src="' + crestUrl + '" alt="">' : '') +
            '<div>' +
              '<h3 class="dossier-unit-name">' + typeTitle + '</h3>' +
              '<div class="dossier-unit-sub">' + (fac ? BB.i18n.t(fac.nameKey) : v.faction) + ' · ' + clsName + ' · ' + roleTxt + '</div>' +
            '</div>' +
          '</div>' +
          '<button id="btn-dossier-x" class="tb-btn">×</button>' +
        '</div>' +
        '<div class="dossier-showcase">' + (BB.ShipArt ? BB.ShipArt.renderShowcaseHtml(v.id, typeTitle, v.faction) : '') + '</div>' +
        '<div class="dossier-section">' +
          '<div class="dossier-sec-hdr">' + BB.i18n.t('dossier_stats_hdr') + '</div>' +
          '<div class="dossier-stats-grid">' + statsHtml + '</div>' +
        '</div>' +
        '<div class="dossier-section">' +
          '<div class="dossier-sec-hdr">' + BB.i18n.t('dossier_abilities_hdr') + '</div>' +
          '<div class="dossier-abilities">' + abHtml + '</div>' +
        '</div>' +
        '<div class="dossier-lore-box">' +
          '<div class="dossier-sec-hdr">' + BB.i18n.t('dossier_lore_hdr') + '</div>' +
          '<p class="dossier-lore-text">' + loreTxt + '</p>' +
          '<div class="dossier-sw-grid">' +
            '<div class="dossier-sw-card str"><div class="dossier-sw-title">' + BB.i18n.t('dossier_strengths') + '</div><div>' + strTxt + '</div></div>' +
            '<div class="dossier-sw-card wk"><div class="dossier-sw-title">' + BB.i18n.t('dossier_weaknesses') + '</div><div>' + wkTxt + '</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="dossier-footer">' +
          '<button id="btn-dossier-close">' + BB.i18n.t('dossier_close') + '</button>' +
          '<button id="btn-dossier-add" class="btn-primary"' + (canAdd ? '' : ' disabled') + '>' +
            BB.i18n.t(canAdd ? 'dossier_add_draft' : 'dossier_added') +
          '</button>' +
        '</div>' +
      '</div>';

    document.getElementById('btn-dossier-x').addEventListener('click', function () { self.closeUnitDossier(); });
    document.getElementById('btn-dossier-close').addEventListener('click', function () { self.closeUnitDossier(); });
    document.getElementById('btn-dossier-add').addEventListener('click', function () {
      if (BB.BattleState.addToDraft(self.state, activeSide, v.id)) {
        BB.Audio.playSelect();
        self.closeUnitDossier();
        self.renderFleetBuilder();
      }
    });
  };

  BB.UIController.prototype.closeUnitDossier = function () {
    this.dossierVariantId = null;
    if (this.dom.dossierBackdrop) this.dom.dossierBackdrop.classList.add('hidden');
  };

  BB.UIController.prototype.openMenu = function (tab) {
    this.menuOpen = true;
    var t = tab || this.menuTab || 'GRAPHICS';
    if (t === 'MATCH') t = 'GAME';
    this.menuTab = t;
    BB.Audio.playClick();
    this.dom.menuBackdrop.classList.remove('hidden');
    this.renderMenuModal();
  };

  BB.UIController.prototype.closeMenu = function () {
    this.menuOpen = false;
    this.dom.menuBackdrop.classList.add('hidden');
  };

  BB.UIController.prototype.renderMenuModal = function () {
    var self = this;
    this.dom.menuTitle.textContent = BB.i18n.t('menu_title');
    this.dom.btnMenuClose.textContent = BB.i18n.t('modal_close');
    var tabs = [
      { id: 'GRAPHICS', key: 'tab_graphics' },
      { id: 'AUDIO',    key: 'tab_audio' },
      { id: 'CONTROLS', key: 'tab_controls' },
      { id: 'LANGUAGE', key: 'tab_language' },
      { id: 'GAME',     key: 'tab_match' }
    ];
    if (this.menuTab === 'MATCH') this.menuTab = 'GAME';
    var tHtml = '';
    for (var i = 0; i < tabs.length; i++) {
      tHtml += '<button class="' + (this.menuTab === tabs[i].id ? 'active' : '') + '" data-tab="' + tabs[i].id + '">' + BB.i18n.t(tabs[i].key) + '</button>';
    }
    this.dom.menuTabs.innerHTML = tHtml;
    var btns = this.dom.menuTabs.querySelectorAll('button');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function () {
        BB.Audio.playClick();
        self.menuTab = this.dataset.tab;
        self.renderMenuModal();
      });
    }
    this.renderMenuBody();
  };

  BB.UIController.prototype.renderMenuBody = function () {
    var self = this;
    var r = this.renderer;
    var body = this.dom.menuBody;

    if (this.menuTab === 'GRAPHICS') {
      var clsOpts = '';
      for (var c = 0; c < BB.CLASS_ORDER.length; c++) {
        var cid = BB.CLASS_ORDER[c];
        clsOpts += '<option value="' + cid + '">' + BB.i18n.t(BB.CLASSES[cid].nameKey) + '</option>';
      }
      body.innerHTML =
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_display') + '</h4>' +
        '<div class="menu-grid">' +
        '<button id="m-btn-ascii">' + BB.i18n.t('btn_ascii_prefix') + r.density + '</button>' +
        '<button id="m-btn-palette">' + BB.i18n.t(r.accentMode ? 'btn_palette_color' : 'btn_palette_mono') + '</button>' +
        '<button id="m-btn-grid" class="' + (r.showGrid ? 'active' : '') + '">' + BB.i18n.t(r.showGrid ? 'btn_grid_on' : 'btn_grid_off') + '</button>' +
        '<button id="m-btn-weather" class="' + (r.showWeather ? 'active' : '') + '">' + BB.i18n.t(r.showWeather ? 'btn_weather_on' : 'btn_weather_off') + '</button>' +
        '</div></div>' +
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_glb') + '</h4>' +
        '<p class="menu-hint">' + BB.i18n.t('lbl_glb_hint') + '</p>' +
        '<div class="menu-row"><select id="m-glb-class">' + clsOpts + '</select><input type="file" id="m-glb-file" accept=".glb"></div></div>';

      document.getElementById('m-btn-ascii').addEventListener('click', function () {
        var idx = BB.DENSITY_ORDER.indexOf(r.density);
        r.density = BB.DENSITY_ORDER[(idx + 1) % BB.DENSITY_ORDER.length];
        r.userDensityOverride = true;
        BB.Audio.playClick();
        self.renderMenuBody();
      });
      document.getElementById('m-btn-palette').addEventListener('click', function () {
        r.accentMode = !r.accentMode; BB.Audio.playClick(); self.renderMenuBody();
      });
      document.getElementById('m-btn-grid').addEventListener('click', function () { self.onToggleGrid(); });
      document.getElementById('m-btn-weather').addEventListener('click', function () {
        r.showWeather = !r.showWeather; BB.Audio.playClick(); self.renderMenuBody();
      });
      document.getElementById('m-glb-file').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        var cidSel = document.getElementById('m-glb-class').value;
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = BB.GLBLoader.parseGLB(reader.result, { targetSize: BB.CLASSES[cidSel].length, matBank: 0.08, accent: 0.92 });
            r.setCustomShipMesh(cidSel, parsed.vertices);
            self.pushLog('Loaded custom .glb (' + parsed.triangleCount + ' tris) into ' + BB.i18n.t(BB.CLASSES[cidSel].nameKey) + '.');
            self.closeMenu();
          } catch (err) {
            self.pushLog('GLB Error: ' + err.message);
          }
        };
        reader.readAsArrayBuffer(file);
      });
    } else if (this.menuTab === 'AUDIO') {
      var bgmPct = Math.round((BB.Audio.getBgmVolume ? BB.Audio.getBgmVolume() : 0.34) * 100);
      var sfxPct = Math.round((BB.Audio.getSfxVolume ? BB.Audio.getSfxVolume() : 0.72) * 100);
      var trackNm = (BB.Audio.getCurrentTrackName && BB.Audio.getCurrentTrackName()) || '--';
      body.innerHTML =
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_audio_ctl') + '</h4>' +
        '<div class="menu-grid">' +
        '<button id="m-btn-bgm" class="' + (!BB.Audio.isBgmMuted() ? 'active' : '') + '">' + BB.i18n.t(BB.Audio.isBgmMuted() ? 'btn_bgm_off' : 'btn_bgm_on') + '</button>' +
        '<button id="m-btn-sfx" class="' + (!BB.Audio.isMuted() ? 'active' : '') + '">' + BB.i18n.t(BB.Audio.isMuted() ? 'btn_sfx_off' : 'btn_sfx_on') + '</button>' +
        '</div>' +
        '<div class="menu-row">' +
          '<span>' + BB.i18n.t('opt_bgm_vol') + ': <b id="m-bgm-pct">' + bgmPct + '%</b></span>' +
          '<input type="range" id="m-bgm-vol" min="0" max="100" value="' + bgmPct + '">' +
        '</div>' +
        '<div class="menu-row">' +
          '<span>' + BB.i18n.t('opt_sfx_vol') + ': <b id="m-sfx-pct">' + sfxPct + '%</b></span>' +
          '<input type="range" id="m-sfx-vol" min="0" max="100" value="' + sfxPct + '">' +
        '</div>' +
        '<div class="menu-row">' +
          '<span>' + BB.i18n.t('opt_bgm_track') + ': <b>' + trackNm + '</b></span>' +
          '<button id="m-btn-bgm-next">' + BB.i18n.t('btn_bgm_next') + '</button>' +
        '</div>' +
        '<p class="menu-hint">' + BB.i18n.t('lbl_audio_hint') + '</p></div>';

      document.getElementById('m-btn-sfx').addEventListener('click', function () { BB.Audio.toggleMute(); self.renderMenuBody(); });
      document.getElementById('m-btn-bgm').addEventListener('click', function () { BB.Audio.toggleBgm(); self.renderMenuBody(); });
      document.getElementById('m-btn-bgm-next').addEventListener('click', function () {
        if (BB.Audio.nextBgmTrack) BB.Audio.nextBgmTrack();
        BB.Audio.playClick();
        self.renderMenuBody();
      });
      document.getElementById('m-bgm-vol').addEventListener('input', function (e) {
        var v = parseInt(e.target.value, 10);
        if (BB.Audio.setBgmVolume) BB.Audio.setBgmVolume(v / 100);
        var el = document.getElementById('m-bgm-pct');
        if (el) el.textContent = v + '%';
      });
      document.getElementById('m-sfx-vol').addEventListener('input', function (e) {
        var v = parseInt(e.target.value, 10);
        if (BB.Audio.setSfxVolume) BB.Audio.setSfxVolume(v / 100);
        else BB.Audio.setVolume(v / 100);
        var el = document.getElementById('m-sfx-pct');
        if (el) el.textContent = v + '%';
      });
    } else if (this.menuTab === 'CONTROLS') {
      var edgeOn = this.input ? this.input.edgeRotateEnabled : true;
      var isFast = r.getAnimSpeedMode && r.getAnimSpeedMode() === 'FAST';
      body.innerHTML =
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_anim_speed') + '</h4>' +
        '<button id="m-btn-anim-speed" class="' + (isFast ? 'active' : '') + '">' + BB.i18n.t(isFast ? 'btn_speed_fast' : 'btn_speed_slow') + '</button></div>' +
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_camera') + '</h4>' +
        '<button id="m-btn-edge" class="' + (edgeOn ? 'active' : '') + '">' + BB.i18n.t(edgeOn ? 'btn_edge_on' : 'btn_edge_off') + '</button>' +
        '<div style="margin-top:8px;">' + BB.i18n.t('controls_html') + '</div></div>';

      document.getElementById('m-btn-anim-speed').addEventListener('click', function () {
        self.onToggleAnimSpeed();
      });
      document.getElementById('m-btn-edge').addEventListener('click', function () {
        if (self.input) self.input.edgeRotateEnabled = !self.input.edgeRotateEnabled;
        BB.Audio.playClick();
        self.renderMenuBody();
      });
    } else if (this.menuTab === 'LANGUAGE') {
      var curL = BB.i18n.getLang();
      body.innerHTML =
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_lang') + '</h4>' +
        '<div class="lang-grid-big">' +
        '<button class="' + (curL === 'en' ? 'active' : '') + '" data-lang="en">ENGLISH</button>' +
        '<button class="' + (curL === 'vi' ? 'active' : '') + '" data-lang="vi">TIẾNG VIỆT</button>' +
        '<button class="' + (curL === 'zh-CN' ? 'active' : '') + '" data-lang="zh-CN">简体中文</button>' +
        '</div>' +
        '<p class="menu-hint">' + BB.i18n.t('lang_tab_hint') + '</p></div>';

      var lBtns = body.querySelectorAll('[data-lang]');
      for (var lb = 0; lb < lBtns.length; lb++) {
        lBtns[lb].addEventListener('click', function () {
          BB.i18n.setLang(this.dataset.lang); BB.Audio.playClick(); self.renderMenuModal(); self.refreshAllUI();
        });
      }
    } else {
      var mOpts = '';
      var curPid = this.state ? this.state.mapPresetId : 'ARCHIPELAGO_CLASSIC';
      for (var mp = 0; mp < BB.MAP_PRESET_ORDER.length; mp++) {
        var pid = BB.MAP_PRESET_ORDER[mp];
        mOpts += '<option value="' + pid + '"' + (pid === curPid ? ' selected' : '') + '>' + BB.i18n.t('map_' + pid + '_name') + '</option>';
      }
      var srvUrl = (BB.OnlineClient && BB.OnlineClient.getServerUrl) ? BB.OnlineClient.getServerUrl() : '';
      body.innerHTML =
        '<div class="menu-section"><h4>' + BB.i18n.t('grp_match') + '</h4>' +
        '<div class="menu-row" style="margin-bottom:8px;"><span>' + BB.i18n.t('lbl_map_preset') + '</span>' +
        '<select id="m-map-preset">' + mOpts + '</select></div>' +
        '<div class="menu-grid">' +
        '<button id="m-btn-fb">' + BB.i18n.t('btn_fleet_builder') + '</button>' +
        '<button id="m-btn-newmap">' + BB.i18n.t('btn_new_map') + '</button>' +
        '<button id="m-btn-island">' + BB.i18n.t('btn_island_cam') + '</button>' +
        '<button id="m-btn-fleetcam">' + BB.i18n.t('btn_reset_cam') + '</button>' +
        '</div>' +
        '<div style="margin-top:8px;"><button id="m-btn-mainmenu" style="width:100%;">' + BB.i18n.t('mm_back_menu') + '</button></div>' +
        '<p class="menu-hint">SEED: ' + (this.state ? this.state.map.seed : '--') + ' // VERSION: ' + BB.VERSION + '</p></div>' +
        '<div class="menu-section"><h4>' + BB.i18n.t('online_server_label') + '</h4>' +
        '<div class="online-server-row">' +
          '<input id="m-srv-url" class="online-input" type="text" value="' + srvUrl + '" spellcheck="false">' +
          '<button id="m-btn-srv-save">' + BB.i18n.t('online_server_save') + '</button>' +
        '</div></div>';

      document.getElementById('m-map-preset').addEventListener('change', function (e) {
        self.closeMenu();
        self.initMatch(BB.randomSeedCode(), self.state ? self.state.mode : 'SKIRMISH', 'BATTLE', e.target.value);
      });
      document.getElementById('m-btn-fb').addEventListener('click', function () {
        self.closeMenu(); self.initMatch(BB.randomSeedCode(), self.state ? self.state.mode : 'SKIRMISH', 'FLEET_BUILDER');
      });
      document.getElementById('m-btn-mainmenu').addEventListener('click', function () {
        if (BB.OnlineClient && BB.OnlineClient.isActive()) BB.OnlineClient.leaveRoom();
        self.closeMenu(); self.initMatch(BB.randomSeedCode(), 'SKIRMISH', 'MAIN_MENU');
      });
      document.getElementById('m-btn-newmap').addEventListener('click', function () { self.closeMenu(); self.onNewSeedMap(); });
      document.getElementById('m-btn-island').addEventListener('click', function () {
        self.closeMenu();
        var isls = self.state.map.islands;
        if (isls.length > 0) {
          var best = isls[0];
          for (var ii = 1; ii < isls.length; ii++) if (isls[ii].cells.length > best.cells.length) best = isls[ii];
          var tgt = best.props.houses[0] || { x: best.cx, z: best.cz };
          self.renderer.flyTo(tgt.x, tgt.z, 9.5, 0.50, false, 0.55);
        }
      });
      document.getElementById('m-btn-fleetcam').addEventListener('click', function () { self.closeMenu(); self.onResetFleetCam(); });
      document.getElementById('m-btn-srv-save').addEventListener('click', function () {
        var inp = document.getElementById('m-srv-url');
        if (inp && BB.OnlineClient && BB.OnlineClient.setServerUrl) {
          inp.value = BB.OnlineClient.setServerUrl(inp.value);
          BB.Audio.playSelect();
        }
      });
    }
  };

  function hullSegColorClass(sec) {
    if (!sec || sec.hp <= 0) return 'hp-dead';
    var f = sec.hp / Math.max(1, sec.maxHp);
    if (f >= 0.99) return 'hp-full';
    if (f >= 0.70) return 'hp-good';
    if (f >= 0.42) return 'hp-warn';
    return 'hp-crit';
  }

  BB.UIController.prototype.renderMainMenu = function () {
    var self = this;
    var showMm = this.state && this.state.phase === 'MAIN_MENU';
    if (!this.dom.mainMenuBackdrop) return;
    this.dom.mainMenuBackdrop.classList.toggle('hidden', !showMm);
    if (!showMm) return;

    var ufnLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions.UFN) || '';
    var crnLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions.CRN) || '';
    var diffs = ['EASY', 'NORMAL', 'HARD', 'VERY_HARD', 'ELITE'];
    var diffHtml = '';
    for (var i = 0; i < diffs.length; i++) {
      var d = diffs[i];
      diffHtml += '<button class="mm-diff-btn' + (this.selectedDifficulty === d ? ' active' : '') + '" data-diff="' + d + '">' + BB.i18n.t('diff_' + d) + '</button>';
    }

    var startSub = '';
    if (this.mmStartExpanded) {
      startSub =
        '<div id="mm-start-sub" class="mm-start-sub">' +
          '<div class="mm-mode-row">' +
            '<button id="mm-btn-vs-ai" class="' + (this.mmShowDiff ? 'active' : '') + '">' + BB.i18n.t('mm_btn_vs_ai') + '</button>' +
            '<button id="mm-btn-vs-local">' + BB.i18n.t('mm_btn_vs_local') + '</button>' +
            '<button id="mm-btn-vs-online">' + BB.i18n.t('mm_btn_vs_online') + '</button>' +
          '</div>' +
          (this.mmShowDiff
            ? '<div id="mm-diff-panel" class="mm-diff-panel">' +
                '<div class="mm-diff-label">' + BB.i18n.t('mm_diff_title') + '</div>' +
                '<div class="mm-diff-grid">' + diffHtml + '</div>' +
                '<div class="mm-diff-desc">' + BB.i18n.t('diff_desc_' + this.selectedDifficulty) + '</div>' +
                '<button id="mm-btn-enter-setup" class="mm-btn mm-primary">' + BB.i18n.t('fb_next_btn') + '</button>' +
              '</div>'
            : '') +
        '</div>';
    }

    this.dom.mainMenuContent.innerHTML =
      '<div class="mm-hero">' +
        (ufnLogo ? '<img class="mm-crest" src="' + ufnLogo + '" alt="UFN">' : '') +
        '<div class="mm-hero-center">' +
          '<h1 class="mm-title">' + BB.i18n.t('app_title') + '</h1>' +
          '<div class="mm-subtitle">' + BB.i18n.t('mm_subtitle') + '</div>' +
        '</div>' +
        (crnLogo ? '<img class="mm-crest" src="' + crnLogo + '" alt="CRN">' : '') +
      '</div>' +
      '<div class="mm-stack">' +
        '<button id="mm-btn-start" class="mm-btn mm-primary">' + BB.i18n.t('mm_btn_start') + '</button>' +
        startSub +
        '<button id="mm-btn-settings" class="mm-btn">' + BB.i18n.t('mm_btn_settings') + '</button>' +
        '<button id="mm-btn-about" class="mm-btn">' + BB.i18n.t('mm_btn_about') + '</button>' +
      '</div>' +
      '<div class="mm-footer-row" style="justify-content:center;">' +
        '<span class="mm-version">VERSION ' + BB.VERSION + ' // 3D ASCII ENGINE</span>' +
      '</div>';

    document.getElementById('mm-btn-start').addEventListener('click', function () {
      BB.Audio.playSelect();
      self.mmStartExpanded = !self.mmStartExpanded;
      if (self.mmStartExpanded) self.mmShowDiff = true;
      self.renderMainMenu();
    });

    var bAi = document.getElementById('mm-btn-vs-ai');
    if (bAi) {
      bAi.addEventListener('click', function () {
        BB.Audio.playClick();
        self.state.mode = 'SKIRMISH';
        self.mmShowDiff = true;
        self.renderMainMenu();
      });
    }
    var bLocal = document.getElementById('mm-btn-vs-local');
    if (bLocal) {
      bLocal.addEventListener('click', function () {
        BB.Audio.playSelect();
        self.state.mode = 'HOTSEAT';
        self.state.phase = 'FLEET_BUILDER';
        self.setupStep = 1;
        self.setupPlayerSide = 'BLUE';
        self.refreshAllUI();
      });
    }
    var bOnline = document.getElementById('mm-btn-vs-online');
    if (bOnline) {
      bOnline.addEventListener('click', function () {
        BB.Audio.playSelect();
        self.openOnlineModal('create');
      });
    }
    var diffBtns = this.dom.mainMenuContent.querySelectorAll('.mm-diff-btn');
    for (var di = 0; di < diffBtns.length; di++) {
      diffBtns[di].addEventListener('click', function () {
        BB.Audio.playClick();
        self.selectedDifficulty = this.dataset.diff;
        BB.BattleState.setAiDifficulty(self.state, self.selectedDifficulty);
        self.renderMainMenu();
      });
    }
    var bGo = document.getElementById('mm-btn-enter-setup');
    if (bGo) {
      bGo.addEventListener('click', function () {
        BB.Audio.playSelect();
        self.state.mode = 'SKIRMISH';
        BB.BattleState.setAiDifficulty(self.state, self.selectedDifficulty);
        self.state.phase = 'FLEET_BUILDER';
        self.setupStep = 1;
        self.setupPlayerSide = 'BLUE';
        self.refreshAllUI();
      });
    }
    document.getElementById('mm-btn-settings').addEventListener('click', function () { self.openMenu('GRAPHICS'); });
    document.getElementById('mm-btn-about').addEventListener('click', function () { self.openAboutModal(); });
  };

  BB.UIController.prototype.renderFleetStatusPanel = function () {
    var self = this;
    var showPanel = this.state && (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY') && !this.state.handoffPending;
    this.dom.fleetPanel.classList.toggle('hidden', !showPanel);
    if (!showPanel) return;

    var viewerSide = (this.state.mode === 'HOTSEAT') ? this.state.activeSide : (this.state.mode === 'ONLINE' ? (this.state.localSide || 'BLUE') : 'BLUE');
    var sideFaction = (this.state.factions && this.state.factions[viewerSide]) || 'UFN';
    var logoUrl = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[sideFaction]) || '';
    if (this.dom.fspLogo) {
      if (logoUrl) {
        this.dom.fspLogo.src = logoUrl;
        this.dom.fspLogo.classList.remove('hidden');
      } else {
        this.dom.fspLogo.classList.add('hidden');
      }
    }

    var rawShips = BB.BattleState.getSideShips(this.state, viewerSide);
    var ships = rawShips.map(function (sh) {
      if (self.isPlayingEnemyTurn && self.playbackHpMasks && self.playbackHpMasks[sh.id]) {
        var mk = self.playbackHpMasks[sh.id];
        return Object.assign({}, sh, { sections: mk.sections, sunk: mk.sunk });
      }
      return sh;
    });
    var aliveCnt = ships.filter(function (s) { return !s.sunk; }).length;
    this.dom.fspTitle.textContent = BB.i18n.t('panel_fleet_status');
    this.dom.fspAliveCount.textContent = aliveCnt + '/' + ships.length;

    var html = '';
    for (var i = 0; i < ships.length; i++) {
      var s = ships[i];
      var vDef = BB.getVariant(s.variantId);
      var clsDef = BB.CLASSES[s.classId];
      var typeTitle = vDef ? BB.i18n.t(vDef.nameKey) : BB.i18n.t(clsDef.nameKey);
      var clsTitle = BB.i18n.t(clsDef.nameKey);
      var tot = BB.getShipTotalHp(s);
      var destroyedCnt = tot.totalCount - tot.intactCount;
      var isSel = s.id === this.selectedShipId;
      var thumbHtml = BB.ShipArt ? BB.ShipArt.renderThumbnailHtml(vDef.id, typeTitle, '', sideFaction) : '';

      var hullBars = '';
      for (var k = 0; k < s.sections.length; k++) {
        var sec = s.sections[k];
        hullBars += '<div class="fc-seg ' + (s.sunk ? 'hp-dead' : hullSegColorClass(sec)) + '" title="' + BB.i18n.t(sec.labelKey) + ': ' + sec.hp + '/' + sec.maxHp + '"></div>';
      }

      var pillsHtml = '';
      if (s.sunk) {
        pillsHtml = '<span class="fc-pill dead">' + BB.i18n.t('lbl_out_of_action') + '</span>';
      } else {
        pillsHtml += '<span class="fc-pill ' + (!s.hasMoved ? 'rdy' : '') + '">' + BB.i18n.t(!s.hasMoved ? 'act_move_rdy' : 'act_moved') + '</span>';
        pillsHtml += '<span class="fc-pill ' + (!s.hasFired ? 'rdy' : '') + '">' + BB.i18n.t(!s.hasFired ? 'act_fire_rdy' : 'act_fired') + '</span>';
        pillsHtml += '<span class="fc-pill ' + (!s.hasScanned ? 'rdy' : '') + '">' + BB.i18n.t(!s.hasScanned ? 'act_sensor_rdy' : 'act_scanned') + '</span>';
        if (clsDef.canSubmerge) {
          pillsHtml += '<span class="fc-pill sub">' + BB.i18n.t(s.submerged ? 'act_sub_down' : 'act_sub_up') + '</span>';
        }
        for (var wi = 0; wi < vDef.weapons.length; wi++) {
          var wid = vDef.weapons[wi];
          var ws = s.weaponStates[wid];
          var wReady = !s.hasFired && (!ws || (ws.ammo !== 0 && ws.cooldown === 0));
          if (ws && ws.ammo === 0) continue;
          var wTxt = BB.i18n.t(BB.WEAPONS[wid].nameKey) + (ws && ws.ammo >= 0 ? ' (' + ws.ammo + ')' : '');
          pillsHtml += '<span class="fc-pill ' + (wReady ? 'wpn' : '') + '">' + wTxt + '</span>';
        }
      }

      html +=
        '<div class="fleet-card' + (isSel ? ' active' : '') + (s.sunk ? ' is-sunk' : '') + '" data-sid="' + s.id + '">' +
          '<div class="fc-thumb">' + thumbHtml + '</div>' +
          '<div class="fc-body">' +
            '<div class="fc-top"><span class="fc-name">' + typeTitle + '</span><span class="fc-variant">' + clsTitle + ' · ' + s.sections.length + ' ' + BB.i18n.t('lbl_sec_short') + '</span></div>' +
            '<div class="fc-hull-meta"><span>' + BB.i18n.t('lbl_destroyed_hulls', { dead: destroyedCnt, tot: tot.totalCount }) + '</span><span>' + BB.i18n.t('lbl_hp_total', { hp: tot.hp, max: tot.maxHp }) + '</span></div>' +
            '<div class="fc-hull-row" style="grid-template-columns:repeat(' + s.sections.length + ',1fr)">' + hullBars + '</div>' +
            '<div class="fc-pills">' + pillsHtml + '</div>' +
          '</div>' +
        '</div>';
    }
    this.dom.fspCards.innerHTML = html;

    var cards = this.dom.fspCards.querySelectorAll('.fleet-card');
    for (var ci = 0; ci < cards.length; ci++) {
      cards[ci].addEventListener('click', function () { self.selectShip(this.dataset.sid, false); });
      cards[ci].addEventListener('dblclick', function () { self.selectShip(this.dataset.sid, true); });
    }
  };

  BB.UIController.prototype.renderFleetBuilder = function () {
    var self = this;
    var showFb = this.state && this.state.phase === 'FLEET_BUILDER';
    this.dom.fleetBackdrop.classList.toggle('hidden', !showFb);
    if (!showFb) return;

    var isHotseat = this.state.mode === 'HOTSEAT';
    var isOnline = this.state.mode === 'ONLINE';
    var activeDraftSide = this.getActiveSetupSide();
    var pf = (this.state.factions && this.state.factions[activeDraftSide]) || this.selectedFaction || 'UFN';
    var curPid = this.state.mapPresetId || 'ARCHIPELAGO_CLASSIC';
    var facObj = BB.FACTIONS && BB.FACTIONS[pf];
    var modeBadge = isOnline
      ? BB.i18n.t('online_mode_badge', { room: (BB.OnlineClient && BB.OnlineClient.getSession().roomId) || '--' })
      : (isHotseat
        ? BB.i18n.t('mm_btn_vs_local')
        : (BB.i18n.t('mm_btn_vs_ai') + ' [' + BB.i18n.t('diff_' + (this.state.aiDifficulty || 'NORMAL')) + ']'));

    var stepTitleKey = this.setupStep === 1
      ? 'fb_title_step1'
      : (isHotseat
        ? (activeDraftSide === 'RED' ? 'fb_title_step2_p2' : 'fb_title_step2_p1')
        : 'fb_title_step2');

    var headerHtml =
      '<div class="fb-header">' +
        '<h2 class="fb-step-title">' + BB.i18n.t(stepTitleKey) + '</h2>' +
        '<div class="fb-header-actions">' +
          '<span class="tb-pill">' + modeBadge + '</span>' +
        '</div>' +
      '</div>';

    if (this.setupStep === 1) {
      var facHtml = '';
      var fOrder = BB.FACTION_ORDER || ['UFN', 'CRN'];
      for (var fi = 0; fi < fOrder.length; fi++) {
        var fid = fOrder[fi];
        var fDef = BB.FACTIONS[fid];
        var fLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[fid]) || '';
        facHtml +=
          '<button class="faction-card ' + fid.toLowerCase() + (pf === fid ? ' active' : '') + '" data-fid="' + fid + '">' +
            (fLogo ? '<img class="faction-logo-img" src="' + fLogo + '" alt="' + fid + '">' : '') +
            '<div class="faction-meta">' +
              '<h3>' + BB.i18n.t(fDef.nameKey) + ' (' + fDef.shortCode + ')</h3>' +
              '<div class="faction-tag">' + BB.i18n.t(fDef.taglineKey) + '</div>' +
              '<div class="faction-doc">' + BB.i18n.t(fDef.doctrineKey) + '</div>' +
            '</div>' +
          '</button>';
      }

      var mapTilesHtml = '';
      for (var mp = 0; mp < BB.MAP_PRESET_ORDER.length; mp++) {
        var pid = BB.MAP_PRESET_ORDER[mp];
        mapTilesHtml += '<button class="map-tile-btn' + (pid === curPid ? ' active' : '') + '" data-pid="' + pid + '">' + BB.i18n.t('map_' + pid + '_name') + '</button>';
      }
      var mSt = this.state.map.stats;

      this.dom.fleetContent.innerHTML = headerHtml +
        '<div class="fb-step1-grid">' +
          '<div class="fb-panel-box">' +
            '<div class="fb-sec-title">' + BB.i18n.t('fb_choose_faction') + '</div>' +
            '<div class="faction-cards">' + facHtml + '</div>' +
          '</div>' +
          '<div class="fb-panel-box">' +
            '<div class="fb-sec-title" style="display:flex;justify-content:space-between;align-items:center;">' +
              '<span>' + BB.i18n.t('fb_choose_theater') + '</span>' +
              '<button id="fb-rand-seed" style="font-size:11px;padding:3px 10px;">SEED: ' + this.state.map.seed + ' // ' + BB.i18n.t('btn_new_map') + '</button>' +
            '</div>' +
            '<div class="map-theater-hero">' +
              '<canvas id="fb-map-canvas" width="440" height="295"></canvas>' +
              '<div class="map-hero-info">' +
                '<h3>' + BB.i18n.t('map_' + curPid + '_name') + '</h3>' +
                '<div class="map-hero-desc">' + BB.i18n.t('map_' + curPid + '_desc') + '</div>' +
                '<div class="map-hero-stats">' + BB.MAP_SIZE + '×' + BB.MAP_SIZE + ' KM · 1 HR/TURN · ' + mSt.islands + ' ISLANDS · ' + mSt.trees + ' FOREST UNITS</div>' +
              '</div>' +
            '</div>' +
            '<div class="map-preset-grid">' + mapTilesHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="fb-footer-bar">' +
          '<button id="fb-back-menu">' + BB.i18n.t('mm_back_menu') + '</button>' +
          '<button id="fb-next-fleet" class="btn-primary fb-big-cta">' + BB.i18n.t('fb_next_btn') + '</button>' +
        '</div>';

      var previewCanvas = document.getElementById('fb-map-canvas');
      if (BB.MapPreview && previewCanvas) {
        BB.MapPreview.renderToCanvas(previewCanvas, this.state.map, pf);
      }

      var fBtns = this.dom.fleetContent.querySelectorAll('.faction-card');
      for (var fk = 0; fk < fBtns.length; fk++) {
        fBtns[fk].addEventListener('click', function () {
          self.selectedFaction = this.dataset.fid;
          BB.BattleState.setPlayerFaction(self.state, self.selectedFaction);
          BB.Audio.playSelect();
          self.renderFleetBuilder();
        });
      }
      var mTiles = this.dom.fleetContent.querySelectorAll('.map-tile-btn');
      for (var mt = 0; mt < mTiles.length; mt++) {
        mTiles[mt].addEventListener('click', function () {
          BB.Audio.playMapGen();
          BB.BattleState.setMapPreset(self.state, this.dataset.pid);
          self.syncSanitizedView();
          self.renderFleetBuilder();
        });
      }
      document.getElementById('fb-rand-seed').addEventListener('click', function () {
        BB.Audio.playMapGen();
        BB.BattleState.setMapPreset(self.state, curPid, BB.randomSeedCode());
        self.syncSanitizedView();
        self.renderFleetBuilder();
      });
      document.getElementById('fb-back-menu').addEventListener('click', function () {
        BB.Audio.playClick();
        self.state.phase = 'MAIN_MENU';
        self.refreshAllUI();
      });
      document.getElementById('fb-next-fleet').addEventListener('click', function () {
        BB.Audio.playSelect();
        self.setupStep = 2;
        self.setupPlayerSide = 'BLUE';
        self.renderFleetBuilder();
      });
    } else {
      var variants = BB.getFactionVariants ? BB.getFactionVariants(pf) : [];
      var catalogHtml = '';
      for (var vi = 0; vi < variants.length; vi++) {
        var v = variants[vi];
        var cls = BB.CLASSES[v.classId];
        var maxHp = Math.round(v.baseSecHp * cls.sectionSpecs.length);
        var specsHtml = '';
        if (v.specialKeys) {
          for (var sp = 0; sp < v.specialKeys.length; sp++) {
            specsHtml += '<span class="fb-spec-tag">' + BB.i18n.t(v.specialKeys[sp]) + '</span>';
          }
        }
        var statsTxt = BB.i18n.t('lbl_stats_compact', {
          hp: maxHp,
          comp: cls.sectionSpecs.length,
          spd: v.speed,
          rdr: v.radarRange,
          snr: v.sonarRange
        });
        var thumb = BB.ShipArt ? BB.ShipArt.renderThumbnailHtml(v.id, BB.i18n.t(v.nameKey), '', pf) : '';
        catalogHtml +=
          '<div class="fb-card" data-vid="' + v.id + '">' +
            '<div class="fb-card-main">' +
              '<div class="fb-card-info">' +
                '<div class="fb-c-top">' + BB.i18n.t(v.nameKey) + '</div>' +
                '<div class="fb-c-role">' + BB.i18n.t(cls.nameKey) + ' · ' + BB.i18n.t(v.roleKey) + '</div>' +
                '<div class="fb-c-stats">' + statsTxt + '</div>' +
                '<div class="fb-c-specs">' + specsHtml + '</div>' +
              '</div>' +
              '<div class="fb-c-thumb">' + thumb + '</div>' +
            '</div>' +
            '<div class="fb-card-foot">' +
              '<button class="fb-detail-btn" data-vid="' + v.id + '">' + BB.i18n.t('fb_btn_details') + '</button>' +
              '<button class="fb-add-btn" data-vid="' + v.id + '">' + BB.i18n.t('fb_btn_add_ship') + '</button>' +
            '</div>' +
          '</div>';
      }

      var draft = this.state.drafts[activeDraftSide];
      var rosterHtml = '';
      for (var r = 0; r < draft.length; r++) {
        var dv = BB.getVariant(draft[r]);
        rosterHtml += '<div class="fb-slot"><span>[' + (r + 1) + '] ' + BB.i18n.t(dv.nameKey) + '</span>' +
          '<button class="fb-rem" data-idx="' + r + '">×</button></div>';
      }
      var facLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[pf]) || '';

      var actionBtnsHtml = '';
      if (isHotseat && activeDraftSide === 'BLUE') {
        actionBtnsHtml =
          '<button id="fb-preset">' + BB.i18n.t('fb_presets') + '</button>' +
          '<button id="fb-next-p2" class="btn-primary">' + BB.i18n.t('fb_next_p2_btn') + '</button>';
      } else if (isOnline) {
        actionBtnsHtml =
          '<button id="fb-preset">' + BB.i18n.t('fb_presets') + '</button>' +
          '<button id="fb-online-ready" class="btn-primary">' + BB.i18n.t('fb_online_ready_btn') + '</button>';
      } else {
        actionBtnsHtml =
          '<button id="fb-preset">' + BB.i18n.t('fb_presets') + '</button>' +
          '<button id="fb-quick">' + BB.i18n.t('fb_clear_quick') + '</button>' +
          '<button id="fb-deploy" class="btn-primary">' + BB.i18n.t('fb_deploy_btn') + '</button>';
      }

      var backBtnLabel = (isHotseat && activeDraftSide === 'RED') ? BB.i18n.t('fb_prev_p1_btn') : BB.i18n.t('fb_prev_step');

      this.dom.fleetContent.innerHTML = headerHtml +
        '<div class="fb-step2-banner">' +
          '<div class="fb-step2-fac">' +
            (facLogo ? '<img src="' + facLogo + '" alt="' + pf + '">' : '') +
            '<span>' + (facObj ? BB.i18n.t(facObj.nameKey) : pf) + '</span>' +
            '<span class="tb-pill">' + BB.i18n.t('map_' + curPid + '_name') + '</span>' +
          '</div>' +
          (isOnline
            ? '<button id="fb-leave-online">' + BB.i18n.t('online_leave') + '</button>'
            : '<button id="fb-prev-step">' + backBtnLabel + '</button>') +
        '</div>' +
        '<div class="fb-cols">' +
          '<div class="fb-catalog">' + catalogHtml + '</div>' +
          '<div class="fb-side">' +
            '<div class="fb-count">' + BB.i18n.t('fb_roster_count', { n: draft.length }) + '</div>' +
            '<div class="fb-roster">' + rosterHtml + '</div>' +
            '<div class="fb-actions">' + actionBtnsHtml + '</div>' +
          '</div>' +
        '</div>';

      var bPrev = document.getElementById('fb-prev-step');
      if (bPrev) {
        bPrev.addEventListener('click', function () {
          BB.Audio.playClick();
          if (isHotseat && activeDraftSide === 'RED') {
            self.setupPlayerSide = 'BLUE';
          } else {
            self.setupStep = 1;
            self.setupPlayerSide = 'BLUE';
          }
          self.renderFleetBuilder();
        });
      }
      var bLeaveO = document.getElementById('fb-leave-online');
      if (bLeaveO) {
        bLeaveO.addEventListener('click', function () {
          if (BB.OnlineClient) BB.OnlineClient.leaveRoom();
          self.initMatch(BB.randomSeedCode(), 'SKIRMISH', 'MAIN_MENU');
        });
      }

      var cards = this.dom.fleetContent.querySelectorAll('.fb-card');
      for (var i = 0; i < cards.length; i++) {
        cards[i].addEventListener('click', function () {
          self.openUnitDossier(this.dataset.vid);
        });
      }
      var detBtns = this.dom.fleetContent.querySelectorAll('.fb-detail-btn');
      for (var db = 0; db < detBtns.length; db++) {
        detBtns[db].addEventListener('click', function (ev) {
          ev.stopPropagation();
          self.openUnitDossier(this.dataset.vid);
        });
      }
      var addBtns = this.dom.fleetContent.querySelectorAll('.fb-add-btn');
      for (var ab = 0; ab < addBtns.length; ab++) {
        addBtns[ab].addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (BB.BattleState.addToDraft(self.state, activeDraftSide, this.dataset.vid)) {
            BB.Audio.playSelect();
            self.renderFleetBuilder();
          }
        });
      }
      var rems = this.dom.fleetContent.querySelectorAll('.fb-rem');
      for (var j = 0; j < rems.length; j++) {
        rems[j].addEventListener('click', function () {
          if (BB.BattleState.removeFromDraft(self.state, activeDraftSide, parseInt(this.dataset.idx, 10))) {
            BB.Audio.playClick();
            self.renderFleetBuilder();
          }
        });
      }
      document.getElementById('fb-preset').addEventListener('click', function () {
        var defList = (facObj && facObj.defaultDraft) ? facObj.defaultDraft.slice() : BB.BattleState.DEFAULT_BLUE_DRAFT.slice();
        self.state.drafts[activeDraftSide] = defList;
        BB.Audio.playClick();
        self.renderFleetBuilder();
      });

      var bNextP2 = document.getElementById('fb-next-p2');
      if (bNextP2) {
        bNextP2.addEventListener('click', function () {
          BB.Audio.playSelect();
          self.setupPlayerSide = 'RED';
          self.renderFleetBuilder();
        });
      }

      var bOnlineReady = document.getElementById('fb-online-ready');
      if (bOnlineReady) {
        bOnlineReady.addEventListener('click', function () {
          BB.Audio.playSelect();
          if (BB.OnlineClient) BB.OnlineClient.sendFleetReady(self.state.drafts[activeDraftSide].slice());
          self.pushLog(BB.i18n.t('online_wait_fleet'));
          bOnlineReady.disabled = true;
          bOnlineReady.textContent = BB.i18n.t('online_wait_fleet');
        });
      }

      var bDep = document.getElementById('fb-deploy');
      if (bDep) {
        bDep.addEventListener('click', function () {
          BB.BattleState.finalizeDraftsAndDeploy(self.state, 'DEPLOY');
          self.selectedShipId = self.state.shipOrder.BLUE[0];
          self.commandMode = 'DEPLOY';
          self.syncSanitizedView();
          var s0 = self.state.ships[self.selectedShipId];
          if (s0) self.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, false, 0.0);
          BB.Audio.playSelect();
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          self.refreshAllUI();
        });
      }
      var bQ = document.getElementById('fb-quick');
      if (bQ) {
        bQ.addEventListener('click', function () {
          BB.BattleState.finalizeDraftsAndDeploy(self.state, 'BATTLE');
          BB.Audio.setBgmMode('battle');
          self.selectedShipId = self.state.shipOrder.BLUE[0];
          self.commandMode = 'ATTACK';
          self.syncSanitizedView();
          var s0 = self.state.ships[self.selectedShipId];
          if (s0) self.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, false, 0.0);
          BB.Audio.playSelect();
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          self.refreshAllUI();
        });
      }
    }
  };

  BB.UIController.prototype.wireOnlineHandlers = function () {
    var self = this;
    if (!BB.OnlineClient || !BB.OnlineClient.setHandlers) return;
    BB.OnlineClient.setHandlers({
      onRoomState: function (msg) {
        var sess = BB.OnlineClient.getSession();
        if (sess.status === 'waiting') {
          self.onlineStatusKind = '';
          self.onlineStatusMsg = BB.i18n.t('online_connected_wait', { room: sess.roomId || '' });
        }
        if (self.onlineOpen) self.renderOnlineModal();
      },
      onGuestJoined: function (msg) {
        var sess = BB.OnlineClient.getSession();
        self.onlineStatusKind = 'ok';
        self.onlineStatusMsg = BB.i18n.t('online_opp_joined', { name: sess.opponentName || 'OPPONENT' });
        self.onlineOpen = false;
        if (self.dom.onlineBackdrop) self.dom.onlineBackdrop.classList.add('hidden');
        var st = msg.state || {};
        var blueFac = (st.players && st.players.BLUE && st.players.BLUE.faction) || 'UFN';
        var redFac = (st.players && st.players.RED && st.players.RED.faction) || 'CRN';
        self.initMatch(st.mapSeed || sess.mapSeed || BB.randomSeedCode(), 'ONLINE', 'FLEET_BUILDER', st.mapPresetId || sess.mapPresetId, {
          localSide: sess.yourSide || 'BLUE',
          blueFaction: blueFac,
          redFaction: redFac,
          playerNames: {
            BLUE: (st.players && st.players.BLUE && st.players.BLUE.name) || 'BLUE',
            RED: (st.players && st.players.RED && st.players.RED.name) || 'RED'
          }
        });
        self.setupStep = 2;
        self.setupPlayerSide = sess.yourSide || 'BLUE';
        self.refreshAllUI();
      },
      onDeployStart: function (msg) {
        var sess = BB.OnlineClient.getSession();
        if (msg.drafts) {
          if (msg.drafts.BLUE) BB.BattleState.setDrafts(self.state, 'BLUE', msg.drafts.BLUE);
          if (msg.drafts.RED) BB.BattleState.setDrafts(self.state, 'RED', msg.drafts.RED);
        }
        BB.BattleState.finalizeDraftsAndDeploy(self.state, 'DEPLOY');
        self.onlineDeploySent = false;
        var mySide = sess.yourSide || self.state.localSide || 'BLUE';
        self.selectedShipId = (self.state.shipOrder[mySide] || [])[0];
        self.commandMode = 'DEPLOY';
        self.syncSanitizedView();
        var s0 = self.state.ships[self.selectedShipId];
        if (s0) self.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, false, 0.0);
        if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
        self.refreshAllUI();
      },
      onBattleStart: function (msg) {
        self.onlineDeploySent = false;
        if (msg.ownPositions) {
          BB.BattleState.applyRemoteDeployPositions(self.state, msg.yourSide || self.state.localSide, msg.ownPositions);
        }
        self.state.phase = 'BATTLE';
        self.state.activeSide = 'BLUE';
        self.state.turn = 1;
        BB.Audio.setBgmMode('battle');
        var mySide = self.state.localSide || 'BLUE';
        self.selectedShipId = (self.state.shipOrder[mySide] || [])[0];
        self.commandMode = 'ATTACK';
        self.syncSanitizedView();
        if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
        self.refreshAllUI();
      },
      onRemoteTurn: function (msg) {
        BB.BattleState.endTurn(self.state);
        self.pushLog(BB.i18n.t('online_your_turn'));
        self.syncSanitizedView();
        if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
        self.refreshAllUI();
      },
      onOpponentLeft: function () {
        self.pushLog('Opponent disconnected.');
        self.refreshAllUI();
      },
      onError: function (code) {
        var key = 'online_err_unreachable';
        if (code === 'room_not_found') key = 'online_err_not_found';
        else if (code === 'room_full') key = 'online_err_full';
        else if (code === 'invalid_room') key = 'online_err_invalid';
        self.onlineStatusKind = 'err';
        self.onlineStatusMsg = BB.i18n.t(key);
        if (self.onlineOpen) self.renderOnlineModal();
      }
    });
  };

  BB.UIController.prototype.openOnlineModal = function (tab, prefillCode) {
    this.onlineOpen = true;
    this.onlineTab = tab === 'join' ? 'join' : 'create';
    this.onlineCreatePreset = this.state ? (this.state.mapPresetId || 'ARCHIPELAGO_CLASSIC') : 'ARCHIPELAGO_CLASSIC';
    this.onlineCreateFaction = this.selectedFaction || 'UFN';
    if (prefillCode) this.onlineJoinPrefill = prefillCode;
    this.onlineStatusMsg = '';
    this.onlineStatusKind = '';
    this.onlineCopied = false;
    this.wireOnlineHandlers();
    if (this.dom.onlineBackdrop) this.dom.onlineBackdrop.classList.remove('hidden');
    this.updateCrtState();
    this.renderOnlineModal();
  };

  BB.UIController.prototype.closeOnlineModal = function () {
    this.onlineOpen = false;
    if (this.dom.onlineBackdrop) this.dom.onlineBackdrop.classList.add('hidden');
    this.updateCrtState();
  };

  BB.UIController.prototype.renderOnlineModal = function () {
    var self = this;
    if (!this.dom.onlineContent) return;
    var sess = (BB.OnlineClient && BB.OnlineClient.getSession) ? BB.OnlineClient.getSession() : { active: false };
    var savedName = (BB.OnlineClient && BB.OnlineClient.getSavedPlayerName && BB.OnlineClient.getSavedPlayerName()) || '';
    var srvUrl = (BB.OnlineClient && BB.OnlineClient.getServerUrl) ? BB.OnlineClient.getServerUrl() : '';

    var mOpts = '';
    for (var mp = 0; mp < BB.MAP_PRESET_ORDER.length; mp++) {
      var pid = BB.MAP_PRESET_ORDER[mp];
      mOpts += '<option value="' + pid + '"' + (pid === this.onlineCreatePreset ? ' selected' : '') + '>' + BB.i18n.t('map_' + pid + '_name') + '</option>';
    }

    var createPane =
      '<div class="online-field-lbl">' + BB.i18n.t('online_your_faction') + '</div>' +
      '<div class="online-seg three">' +
        '<button type="button" data-ofac="UFN" class="' + (this.onlineCreateFaction === 'UFN' ? 'active' : '') + '">UFN</button>' +
        '<button type="button" data-ofac="random" class="' + (this.onlineCreateFaction === 'random' ? 'active' : '') + '">' + BB.i18n.t('online_faction_random') + '</button>' +
        '<button type="button" data-ofac="CRN" class="' + (this.onlineCreateFaction === 'CRN' ? 'active' : '') + '">CRN</button>' +
      '</div>' +
      '<div class="online-field-lbl">' + BB.i18n.t('online_theater') + '</div>' +
      '<select id="online-preset-sel" class="online-input">' + mOpts + '</select>' +
      '<div style="margin-top:12px;">' +
        '<button id="btn-online-create" class="btn-primary" style="width:100%;padding:10px;font-size:13px;">' + BB.i18n.t('online_btn_create') + '</button>' +
      '</div>' +
      (sess.active && sess.role === 'host'
        ? '<div class="online-waiting-box">' +
            '<div class="online-code-row"><span class="online-field-lbl" style="margin:0;">' + BB.i18n.t('online_room_code') + '</span><span id="online-room-code" class="online-code-pill">' + (sess.roomId || '------') + '</span></div>' +
            '<div class="online-field-lbl">' + BB.i18n.t('online_invite_link') + '</div>' +
            '<div class="online-link-row">' +
              '<input id="online-invite-url" class="online-input" type="text" readonly value="' + (sess.inviteUrl || '') + '">' +
              '<button id="btn-online-copy" class="btn-primary">' + BB.i18n.t(this.onlineCopied ? 'online_copied' : 'online_copy_link') + '</button>' +
            '</div>' +
            '<div class="online-status-msg ' + this.onlineStatusKind + '">' + (this.onlineStatusMsg || BB.i18n.t('online_waiting')) + '</div>' +
            '<div style="margin-top:8px;"><button id="btn-online-cancel">' + BB.i18n.t('online_cancel_room') + '</button></div>' +
          '</div>'
        : (this.onlineStatusMsg ? '<div class="online-status-msg ' + this.onlineStatusKind + '">' + this.onlineStatusMsg + '</div>' : ''));

    var joinPane =
      '<div class="online-field-lbl">' + BB.i18n.t('online_join_label') + '</div>' +
      '<input id="online-join-input" class="online-input" type="text" autocomplete="off" value="' + (this.onlineJoinPrefill || '') + '" placeholder="' + BB.i18n.t('online_join_placeholder') + '">' +
      '<div style="margin-top:12px;">' +
        '<button id="btn-online-join" class="btn-primary" style="width:100%;padding:10px;font-size:13px;">' + BB.i18n.t('online_btn_join') + '</button>' +
      '</div>' +
      '<div class="online-status-msg ' + this.onlineStatusKind + '">' + (this.onlineStatusMsg || '') + '</div>';

    this.dom.onlineContent.innerHTML =
      '<div class="online-head"><h3>' + BB.i18n.t('online_title') + '</h3><button id="btn-online-x" class="tb-btn">×</button></div>' +
      '<div class="online-guide">' +
        '<div class="online-guide-title">' + BB.i18n.t('online_guide_title') + '</div>' +
        '<p>' + BB.i18n.t('online_guide_1') + '</p>' +
        '<p>' + BB.i18n.t('online_guide_2') + '</p>' +
        '<p>' + BB.i18n.t('online_guide_3') + '</p>' +
      '</div>' +
      '<div class="online-field-lbl">' + BB.i18n.t('online_player_name') + '</div>' +
      '<input id="online-player-name" class="online-input" type="text" maxlength="24" autocomplete="off" value="' + savedName + '" placeholder="' + BB.i18n.t('online_name_placeholder') + '">' +
      '<div class="online-seg">' +
        '<button type="button" data-otab="create" class="' + (this.onlineTab === 'create' ? 'active' : '') + '">' + BB.i18n.t('online_tab_create') + '</button>' +
        '<button type="button" data-otab="join" class="' + (this.onlineTab === 'join' ? 'active' : '') + '">' + BB.i18n.t('online_tab_join') + '</button>' +
      '</div>' +
      (this.onlineTab === 'create' ? createPane : joinPane) +
      '<div class="online-foot">' +
        '<button id="btn-online-srv-toggle">' + BB.i18n.t('online_server_toggle') + '</button>' +
        '<button id="btn-online-close">' + BB.i18n.t('modal_close') + '</button>' +
      '</div>' +
      (this.onlineServerOpen
        ? '<div class="online-server-row">' +
            '<input id="online-srv-url" class="online-input" type="text" value="' + srvUrl + '" spellcheck="false">' +
            '<button id="btn-online-srv-save">' + BB.i18n.t('online_server_save') + '</button>' +
          '</div>'
        : '');

    var bX = document.getElementById('btn-online-x');
    if (bX) bX.addEventListener('click', function () { self.closeOnlineModal(); });
    var bC = document.getElementById('btn-online-close');
    if (bC) bC.addEventListener('click', function () { self.closeOnlineModal(); });

    var tBtns = this.dom.onlineContent.querySelectorAll('[data-otab]');
    for (var ti = 0; ti < tBtns.length; ti++) {
      tBtns[ti].addEventListener('click', function () {
        BB.Audio.playClick();
        self.onlineTab = this.dataset.otab;
        self.onlineStatusMsg = '';
        self.renderOnlineModal();
      });
    }

    var fBtns = this.dom.onlineContent.querySelectorAll('[data-ofac]');
    for (var fi = 0; fi < fBtns.length; fi++) {
      fBtns[fi].addEventListener('click', function () {
        BB.Audio.playClick();
        self.onlineCreateFaction = this.dataset.ofac;
        self.renderOnlineModal();
      });
    }

    var pSel = document.getElementById('online-preset-sel');
    if (pSel) pSel.addEventListener('change', function (e) { self.onlineCreatePreset = e.target.value; });

    var bCreate = document.getElementById('btn-online-create');
    if (bCreate) {
      bCreate.addEventListener('click', function () {
        var nameVal = (document.getElementById('online-player-name') || {}).value || 'Admiral';
        bCreate.disabled = true;
        self.onlineStatusKind = '';
        self.onlineStatusMsg = BB.i18n.t('online_waiting');
        BB.OnlineClient.createRoom({
          name: nameVal,
          faction: self.onlineCreateFaction,
          mapPresetId: self.onlineCreatePreset,
          mapSeed: BB.randomSeedCode()
        }).then(function (s) {
          self.onlineStatusKind = 'ok';
          self.onlineStatusMsg = BB.i18n.t('online_connected_wait', { room: s.roomId });
          self.renderOnlineModal();
        }).catch(function (err) {
          var code = err && err.message;
          self.onlineStatusKind = 'err';
          self.onlineStatusMsg = BB.i18n.t(code === 'room_not_found' ? 'online_err_not_found' : (code === 'room_full' ? 'online_err_full' : 'online_err_unreachable'));
          self.renderOnlineModal();
        });
      });
    }

    var bCopy = document.getElementById('btn-online-copy');
    if (bCopy) {
      bCopy.addEventListener('click', function () {
        var urlInp = document.getElementById('online-invite-url');
        var val = urlInp ? urlInp.value : '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).catch(function () {});
        } else if (urlInp) {
          urlInp.select();
          try { document.execCommand('copy'); } catch (e) {}
        }
        self.onlineCopied = true;
        BB.Audio.playSelect();
        self.renderOnlineModal();
      });
    }

    var bCancel = document.getElementById('btn-online-cancel');
    if (bCancel) {
      bCancel.addEventListener('click', function () {
        BB.OnlineClient.leaveRoom();
        self.onlineStatusMsg = '';
        self.onlineCopied = false;
        self.renderOnlineModal();
      });
    }

    var bJoin = document.getElementById('btn-online-join');
    if (bJoin) {
      bJoin.addEventListener('click', function () {
        var nameVal = (document.getElementById('online-player-name') || {}).value || 'Commander';
        var rawCode = (document.getElementById('online-join-input') || {}).value || '';
        self.onlineJoinPrefill = rawCode;
        bJoin.disabled = true;
        BB.OnlineClient.joinRoom(rawCode, { name: nameVal }).then(function (s) {
          self.onlineStatusKind = 'ok';
          self.onlineStatusMsg = BB.i18n.t('online_connected_wait', { room: s.roomId });
          self.renderOnlineModal();
        }).catch(function (err) {
          var code = err && err.message;
          self.onlineStatusKind = 'err';
          var k = 'online_err_unreachable';
          if (code === 'invalid_room') k = 'online_err_invalid';
          else if (code === 'room_not_found') k = 'online_err_not_found';
          else if (code === 'room_full') k = 'online_err_full';
          self.onlineStatusMsg = BB.i18n.t(k);
          self.renderOnlineModal();
        });
      });
    }

    var bSrvT = document.getElementById('btn-online-srv-toggle');
    if (bSrvT) {
      bSrvT.addEventListener('click', function () {
        self.onlineServerOpen = !self.onlineServerOpen;
        self.renderOnlineModal();
      });
    }
    var bSrvS = document.getElementById('btn-online-srv-save');
    if (bSrvS) {
      bSrvS.addEventListener('click', function () {
        var inp = document.getElementById('online-srv-url');
        if (inp && BB.OnlineClient && BB.OnlineClient.setServerUrl) {
          inp.value = BB.OnlineClient.setServerUrl(inp.value);
          BB.Audio.playSelect();
        }
      });
    }
  };

  BB.UIController.prototype.renderHandoffOrVictory = function () {
    var self = this;
    var show = this.state && (!!this.state.handoffPending || this.state.phase === 'GAME_OVER');
    this.dom.handoffBackdrop.classList.toggle('hidden', !show);
    if (!show) return;

    if (this.state.phase === 'GAME_OVER') {
      this.dom.handoffContent.innerHTML =
        '<h3>' + BB.i18n.t('win_title') + '</h3>' +
        '<p>' + BB.i18n.t('win_desc', { winner: this.state.winner }) + '</p>' +
        '<button id="btn-ho-new" class="btn-primary">' + BB.i18n.t('win_new_match') + '</button>';
      document.getElementById('btn-ho-new').addEventListener('click', function () {
        self.initMatch(BB.randomSeedCode(), self.state.mode, 'MAIN_MENU');
      });
    } else {
      var side = this.state.handoffPending;
      this.dom.handoffContent.innerHTML =
        '<h3>' + BB.i18n.t('handoff_title') + '</h3>' +
        '<p>' + BB.i18n.t('handoff_desc', { side: side }) + '</p>' +
        '<button id="btn-ho-ready" class="btn-primary">' + BB.i18n.t('handoff_btn', { side: side }) + '</button>';
      document.getElementById('btn-ho-ready').addEventListener('click', function () {
        self.state.handoffPending = null;
        if (self.state.phase === 'DEPLOY') self.commandMode = 'DEPLOY';
        var first = BB.BattleState.getSideShips(self.state, side).filter(function (s) { return !s.sunk; })[0];
        if (first) {
          self.selectedShipId = first.id;
          self.renderer.flyTo(first.x, first.z - 22, 68.0, 0.78, true, 0.0);
        }
        self.syncSanitizedView();
        self.recomputeSelectedCone();
        self.refreshAllUI();
      });
    }
  };

  BB.UIController.prototype.refreshAllUI = function () {
    if (!this.state) return;
    var self = this;

    this.updateCrtState();

    var isOnline = this.state.mode === 'ONLINE';
    var localSide = this.state.localSide || 'BLUE';
    var isOnlineOppTurn = isOnline && this.state.phase === 'BATTLE' && this.state.activeSide !== localSide;
    var isOnlineDeployWait = isOnline && this.state.phase === 'DEPLOY' && !!this.onlineDeploySent;

    if (this.dom.onlineRoomPill) {
      var oSess = (BB.OnlineClient && BB.OnlineClient.getSession) ? BB.OnlineClient.getSession() : null;
      var showRoom = isOnline && oSess && oSess.roomId && (this.state.phase === 'DEPLOY' || this.state.phase === 'BATTLE' || this.state.phase === 'FLEET_BUILDER');
      this.dom.onlineRoomPill.classList.toggle('hidden', !showRoom);
      if (showRoom) {
        this.dom.onlineRoomPill.textContent = 'ONLINE // ' + oSess.roomId;
      }
    }

    if (this.isPlayingEnemyTurn) {
      this.dom.phasePill.textContent = BB.i18n.t('phase_ENEMY_OBS');
    } else if (this.state.phase === 'MAIN_MENU') {
      this.dom.phasePill.textContent = 'MAIN MENU';
    } else if (this.state.phase === 'BATTLE') {
      this.dom.phasePill.textContent = BB.i18n.t('phase_BATTLE', { turn: this.state.turn, side: this.state.activeSide });
    } else if (this.state.phase === 'GAME_OVER') {
      this.dom.phasePill.textContent = BB.i18n.t('phase_GAME_OVER', { winner: this.state.winner });
    } else {
      this.dom.phasePill.textContent = BB.i18n.t('phase_' + this.state.phase);
    }

    var viewerSide = (this.state.mode === 'HOTSEAT') ? this.state.activeSide : (isOnline ? localSide : 'BLUE');
    var fBadgeId = (this.state.factions && this.state.factions[viewerSide]) || this.selectedFaction || 'UFN';
    if (this.dom.factionBadge) {
      var showBadge = (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY');
      this.dom.factionBadge.classList.toggle('hidden', !showBadge);
      this.dom.factionBadge.classList.toggle('crn', fBadgeId === 'CRN');
      this.dom.factionBadge.textContent = fBadgeId;
    }

    this.dom.btnSkipEnemy.textContent = BB.i18n.t('btn_skip_enemy');
    this.dom.btnSkipEnemy.classList.toggle('hidden', !this.isPlayingEnemyTurn);

    if (this.dom.btnAnimSpeed && this.renderer && this.renderer.getAnimSpeedMode) {
      var isFast = this.renderer.getAnimSpeedMode() === 'FAST';
      this.dom.btnAnimSpeed.textContent = BB.i18n.t(isFast ? 'btn_speed_fast' : 'btn_speed_slow');
      this.dom.btnAnimSpeed.classList.toggle('active', isFast);
    }

    var sat = this.state.satellite[this.state.activeSide];
    this.dom.btnSatHud.textContent = BB.i18n.t('btn_sat_hud', { charges: sat ? sat.charges : 0 });
    this.dom.btnSatHud.disabled = this.isPlayingEnemyTurn || isOnlineOppTurn || this.state.phase !== 'BATTLE' || !sat || sat.charges <= 0 || sat.cooldown > 0;
    this.dom.btnSatHud.classList.toggle('active', this.commandMode === 'SATELLITE');
    this.dom.btnLogToggle.textContent = BB.i18n.t('btn_log');
    this.dom.btnMenu.textContent = BB.i18n.t('btn_menu');
    this.dom.btnEndTurn.textContent = BB.i18n.t(this.state.phase === 'DEPLOY' ? 'btn_launch_battle' : 'btn_end_turn');
    this.dom.btnEndTurn.disabled = this.isPlayingEnemyTurn || isOnlineOppTurn || isOnlineDeployWait || this.state.phase === 'MAIN_MENU' || this.state.phase === 'FLEET_BUILDER' || this.state.phase === 'GAME_OVER';

    var showDeploy = this.state.phase === 'DEPLOY' && !this.state.handoffPending;
    this.dom.deployBanner.classList.toggle('hidden', !showDeploy);
    if (showDeploy) this.dom.deployBanner.textContent = BB.i18n.t('deploy_banner', { side: isOnline ? localSide : this.state.activeSide });

    // Slim Bottom-Left Active Ship Command Bar
    var showDock = (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY') && !this.state.handoffPending && !this.isPlayingEnemyTurn;
    this.dom.bottomDock.classList.toggle('hidden', !showDock);
    if (showDock) {
      var cmdSide = (isOnline && this.state.phase === 'DEPLOY') ? localSide : this.state.activeSide;
      var sel = this.selectedShipId && this.state.ships[this.selectedShipId];
      if (sel && !sel.sunk && sel.side === cmdSide && !isOnlineOppTurn) {
        var vDef = BB.getVariant(sel.variantId);
        this.dom.dockShipBanner.textContent = BB.i18n.t(vDef.nameKey) + ' · ' + BB.i18n.t(BB.CLASSES[sel.classId].nameKey);
        var cHtml = '';
        if (this.state.phase === 'BATTLE') {
          cHtml += '<button id="cmd-move" class="' + (this.commandMode === 'MOVE' ? 'active' : '') + '" ' + (sel.hasMoved ? 'disabled' : '') + '>' + BB.i18n.t('mode_MOVE') + '</button>';
          for (var wi = 0; wi < vDef.weapons.length; wi++) {
            var wid = vDef.weapons[wi];
            var wDef = BB.WEAPONS[wid];
            var ws = sel.weaponStates[wid];
            var wLbl = BB.i18n.t(wDef.nameKey) + (ws && ws.ammo >= 0 ? ' [' + ws.ammo + ']' : '');
            var isArm = this.commandMode === 'ATTACK' && sel.selectedWeaponId === wid;
            cHtml += '<button class="cmd-wpn ' + (isArm ? 'active' : '') + '" data-wid="' + wid + '" ' + (sel.hasFired || (ws && (ws.ammo === 0 || ws.cooldown > 0)) ? 'disabled' : '') + '>' + wLbl + '</button>';
          }
          if (!sel.submerged) {
            cHtml += '<button id="cmd-radar" class="' + (this.commandMode === 'RADAR' ? 'active' : '') + '" ' + (sel.hasScanned ? 'disabled' : '') + '>' + BB.i18n.t('mode_RADAR') + '</button>';
          }
          cHtml += '<button id="cmd-sonar" ' + (sel.hasScanned ? 'disabled' : '') + '>' + BB.i18n.t('act_sonar') + '</button>';
          cHtml += '<button id="cmd-emcon" class="' + (sel.emconSilent ? 'active' : '') + '">' + BB.i18n.t(sel.emconSilent ? 'act_emcon_on' : 'act_emcon_off') + '</button>';
          if (BB.CLASSES[sel.classId].canSubmerge) {
            cHtml += '<button id="cmd-sub" class="' + (sel.submerged ? 'active' : '') + '">' + BB.i18n.t(sel.submerged ? 'act_sub_down' : 'act_sub_up') + '</button>';
          }
        }
        cHtml += '<button id="cmd-z">[Z]</button><button id="cmd-x">[X]</button>';
        this.dom.commandBar.innerHTML = cHtml;

        var bMv = document.getElementById('cmd-move');
        if (bMv) bMv.addEventListener('click', function () { BB.Audio.playClick(); self.commandMode = 'MOVE'; self.recomputeSelectedCone(); self.refreshAllUI(); });
        var wBtns = this.dom.commandBar.querySelectorAll('.cmd-wpn');
        for (var wb = 0; wb < wBtns.length; wb++) {
          wBtns[wb].addEventListener('click', function () {
            BB.Audio.playSelect();
            BB.BattleState.selectWeapon(self.state, sel.id, this.dataset.wid);
            self.commandMode = 'ATTACK';
            self.recomputeSelectedCone();
            self.refreshAllUI();
          });
        }
        var bRd = document.getElementById('cmd-radar');
        if (bRd) bRd.addEventListener('click', function () {
          BB.Audio.playClick(); self.commandMode = 'RADAR'; self.recomputeSelectedCone(); self.refreshAllUI();
        });
        var bSn = document.getElementById('cmd-sonar');
        if (bSn) bSn.addEventListener('click', function () {
          var sr = BB.BattleState.activateSonarPing(self.state, sel.id);
          if (sr.ok) {
            BB.Audio.playSonarPing();
            self.pushLog(BB.i18n.t('log_sonar', { callsign: sel.callsign }));
            self.syncSanitizedView();
            if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
            self.refreshAllUI();
          }
        });
        var bEm = document.getElementById('cmd-emcon');
        if (bEm) bEm.addEventListener('click', function () {
          BB.BattleState.toggleEmcon(self.state, sel.id);
          BB.Audio.playClick();
          self.syncSanitizedView();
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          self.recomputeSelectedCone();
          self.refreshAllUI();
        });
        var bSb = document.getElementById('cmd-sub');
        if (bSb) bSb.addEventListener('click', function () {
          BB.BattleState.toggleSubmerge(self.state, sel.id);
          BB.Audio.playMoveEngine('SS');
          self.syncSanitizedView();
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          self.recomputeSelectedCone();
          self.refreshAllUI();
        });
        document.getElementById('cmd-z').addEventListener('click', function () { self.onZoomCloseUp(); });
        document.getElementById('cmd-x').addEventListener('click', function () { self.onZoomStrategic(); });
      } else {
        this.dom.dockShipBanner.textContent = '--';
        this.dom.commandBar.innerHTML = '';
      }
    }

    this.renderMainMenu();
    this.renderFleetStatusPanel();
    this.renderFleetBuilder();
    this.renderHandoffOrVictory();
    this.tickUpdate();
  };

  BB.UIController.prototype.tickUpdate = function () {
    if (!this.renderer) return;
    var self = this;
    var tier = this.renderer.getSemanticZoomTier();
    if (tier !== this.lastZoomTier) {
      this.lastZoomTier = tier;
      var k = tier === 'CLOSEUP' ? 'zoom_closeup' : (tier === 'TACTICAL' ? 'zoom_tactical' : 'zoom_strategic');
      this.dom.zoomPill.textContent = BB.i18n.t(k);
    }

    if (this.state && this.state.phase === 'BATTLE' && this.renderer.activeAirMissions && this.renderer.activeAirMissions.length > 0) {
      var nowAir = performance.now();
      if (nowAir - (this.lastAirSpotMs || 0) >= 150) {
        this.lastAirSpotMs = nowAir;
        var vSide = (this.state.mode === 'HOTSEAT') ? this.state.activeSide : (this.state.mode === 'ONLINE' ? (this.state.localSide || 'BLUE') : 'BLUE');
        var prevKeys = Object.keys((this.state.intel[vSide] && this.state.intel[vSide].visibleShipIds) || {}).sort().join(',');
        var liveAir = this.renderer.getLiveAirPositions ? this.renderer.getLiveAirPositions(vSide) : [];
        BB.Sensors.recomputeVisibility(this.state, vSide, liveAir);
        var nextKeys = Object.keys((this.state.intel[vSide] && this.state.intel[vSide].visibleShipIds) || {}).sort().join(',');
        if (nextKeys !== prevKeys) {
          this.syncSanitizedView();
          this.renderFleetStatusPanel();
        }
      }
    }

    if (this.isPlayingEnemyTurn && performance.now() >= this.nextPlaybackMs) {
      if (this.enemyPlaybackQueue.length === 0) {
        this.finishEnemyPlayback();
        return;
      }
      var ev = this.enemyPlaybackQueue.shift();
      var cadence = (this.renderer.getAnimSpeedMode && this.renderer.getAnimSpeedMode() === 'FAST') ? 520 : 1550;
      this.nextPlaybackMs = performance.now() + cadence;
      if (ev.type === 'MOVE_OBSERVED') {
        BB.Audio.playMoveEngine(ev.classId);
        this.renderer.startShipMoveAnim(ev.shipId, ev.path);
      } else if (ev.type === 'MINE_HIT_OBSERVED') {
        BB.Audio.playMineBlast();
        if (this.renderer.spawnImpactBurst) this.renderer.spawnImpactBurst(ev.x, ev.z, ev.sunk ? 'SINK' : 'HIT');
        this.state.fxEvents.push({ kind: 'MINE_BLAST', x1: ev.x, z1: ev.z, x2: ev.x, z2: ev.z, bornAt: Date.now() });
      } else if (ev.type === 'PROJECTILE_OBSERVED') {
        var wDef = BB.WEAPONS[ev.weaponId];
        var onEnemyImpact = function () {
          if (ev.intercepted) {
            BB.Audio.playAegisIntercept();
            if (self.renderer.spawnImpactBurst) self.renderer.spawnImpactBurst(ev.x2, ev.z2, 'INTERCEPT');
          } else if (ev.hits && ev.hits.length > 0) {
            var anySunk = false;
            for (var hi = 0; hi < ev.hits.length; hi++) {
              var hItem = ev.hits[hi];
              if (hItem.sunk) anySunk = true;
              if (self.playbackHpMasks && self.playbackHpMasks[hItem.targetId]) {
                delete self.playbackHpMasks[hItem.targetId];
              }
              if (self.renderer.spawnImpactBurst) {
                self.renderer.spawnImpactBurst(hItem.x !== undefined ? hItem.x : ev.x2, hItem.z !== undefined ? hItem.z : ev.z2, hItem.sunk ? 'SINK' : 'HIT');
              }
            }
            if (anySunk) BB.Audio.playSink();
            else BB.Audio.playExplosion(true);
          } else {
            BB.Audio.playExplosion(false);
            if (self.renderer.spawnImpactBurst) self.renderer.spawnImpactBurst(ev.x2, ev.z2, 'SPLASH');
          }
          self.syncSanitizedView();
          self.refreshAllUI();
        };

        if (ev.kind === 'AIR_STRIKE' || ev.kind === 'AIR_CAP') {
          BB.Audio.playAirStrike();
          this.renderer.spawnAirMissionAnim({
            kind: ev.kind, capZoneId: ev.capZoneId || null, patrolRadius: ev.patrolRadius || 34,
            x1: ev.x1, z1: ev.z1, x2: ev.x2, z2: ev.z2,
            carrierHeading: 1.57, dogfight: ev.dogfight, durationMs: ev.durationMs || 4200,
            onImpact: ev.kind === 'AIR_STRIKE' ? onEnemyImpact : null
          });
        } else {
          if (wDef && wDef.tier === BB.WEAPON_TIERS.MAP_WIDE) BB.Audio.playMissileLaunch();
          else if (wDef && wDef.silent) BB.Audio.playTorpedo();
          else BB.Audio.playCannon();
          this.renderer.spawnProjectileAnim({
            kind: ev.kind, x1: ev.x1, z1: ev.z1, x2: ev.x2, z2: ev.z2,
            segments: ev.segments, salvoCount: ev.salvoCount, durationMs: ev.durationMs || 1500,
            intercepted: ev.intercepted,
            onImpact: onEnemyImpact
          });
        }
      }
    }
  };
})(window.BB = window.BB || {});
