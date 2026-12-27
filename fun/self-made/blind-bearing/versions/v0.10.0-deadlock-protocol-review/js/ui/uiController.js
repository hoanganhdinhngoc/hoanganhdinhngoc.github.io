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
    this.reviewOpen = false;
    this.deadlockBannerPlayed = false;
    this.deadlockTimers = [];
    this._fbLastStep = null;
    this._fbLastSide = null;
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
    this.fleetPanelCollapsed = false;
    this.wireLogs = [];
    this.pendingImpacts = [];
    this.playbackHpMasks = null;
    this.isPlayingEnemyTurn = false;
    this.isStartingBattle = false;
    this.victoryMusicPlayed = false;
    this.victorySequenceStage = 'IDLE';
    this.victoryTimers = [];
    this.battleFadeTimers = [];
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
      deadlockHudPill: document.getElementById('deadlock-hud-pill'),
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
      btnFspCollapse: document.getElementById('btn-fsp-collapse'),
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
      reviewBackdrop: document.getElementById('review-backdrop'),
      reviewContent: document.getElementById('review-content'),
      menuBackdrop: document.getElementById('menu-backdrop'),
      menuTabs: document.getElementById('menu-tabs'),
      menuBody: document.getElementById('menu-body'),
      btnMenuClose: document.getElementById('btn-menu-close'),
      menuTitle: document.getElementById('menu-title'),
      deadlockCinematic: document.getElementById('deadlock-cinematic'),
      dlcEyebrow: document.getElementById('dlc-eyebrow'),
      dlcTitle: document.getElementById('dlc-title'),
      dlcZone: document.getElementById('dlc-zone'),
      dlcSub: document.getElementById('dlc-sub'),
      victoryStage: document.getElementById('victory-stage'),
      victoryStageCore: document.getElementById('victory-stage-core'),
      battleFadeCurtain: document.getElementById('battle-fade-curtain')
    };
  };

  BB.UIController.prototype.bindEvents = function () {
    var self = this;
    if (this.dom.btnFspCollapse) {
      this.dom.btnFspCollapse.addEventListener('mousedown', function (e) {
        e.stopPropagation();
      });
      this.dom.btnFspCollapse.addEventListener('click', function (e) {
        e.stopPropagation();
        BB.Audio.playClick();
        self.fleetPanelCollapsed = !self.fleetPanelCollapsed;
        if (self.dom.fleetPanel) self.dom.fleetPanel.classList.toggle('collapsed', self.fleetPanelCollapsed);
        document.body.classList.toggle('fsp-collapsed', self.fleetPanelCollapsed);
        self.dom.btnFspCollapse.setAttribute('aria-expanded', String(!self.fleetPanelCollapsed));
        self.syncFspCollapseTabPos();
      });
    }
    window.addEventListener('resize', function () {
      self.syncFspCollapseTabPos();
    });
    this.dom.btnMenu.addEventListener('click', function () { self.openMenu(self.menuTab); });
    this.dom.btnMenuClose.addEventListener('click', function () { BB.Audio.playClick(); self.closeMenu(); });
    this.dom.menuBackdrop.addEventListener('click', function (e) {
      if (e.target === self.dom.menuBackdrop) { BB.Audio.playClick(); self.closeMenu(); }
    });
    if (this.dom.dossierBackdrop) {
      this.dom.dossierBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.dossierBackdrop) { BB.Audio.playClick(); self.closeUnitDossier(); }
      });
    }
    if (this.dom.onlineBackdrop) {
      this.dom.onlineBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.onlineBackdrop && !(BB.OnlineClient && BB.OnlineClient.isActive())) {
          BB.Audio.playClick();
          self.closeOnlineModal();
        }
      });
    }
    if (this.dom.aboutBackdrop) {
      this.dom.aboutBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.aboutBackdrop) { BB.Audio.playClick(); self.closeAboutModal(); }
      });
    }
    if (this.dom.reviewBackdrop) {
      this.dom.reviewBackdrop.addEventListener('click', function (e) {
        if (e.target === self.dom.reviewBackdrop) { BB.Audio.playClick(); self.closeMatchReview(); }
      });
    }
    if (this.dom.deadlockHudPill) {
      this.dom.deadlockHudPill.addEventListener('click', function () {
        if (!self.state || !self.state.deadlock || !self.state.deadlock.zone || !self.renderer) return;
        var z = self.state.deadlock.zone;
        BB.Audio.playClick();
        self.renderer.flyTo(z.x, z.z, 130.0, 0.85, false);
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
    this.dom.btnSkipEnemy.addEventListener('click', function () { BB.Audio.playClick(); self.finishEnemyPlayback(true); });
  };

  BB.UIController.prototype.updateCrtState = function () {
    var crtOn = !this.state || this.state.phase === 'MAIN_MENU' || this.state.phase === 'FLEET_BUILDER' || this.onlineOpen;
    if (this.state && (this.state.phase === 'DEPLOY' || this.state.phase === 'BATTLE' || this.state.phase === 'GAME_OVER') && !this.onlineOpen) {
      crtOn = false;
    }
    var crtSoft = crtOn && ((this.state && this.state.phase === 'FLEET_BUILDER' && this.setupStep === 2) || !!this.dossierVariantId);
    if (BB.CrtEffect && BB.CrtEffect.setEnabled) BB.CrtEffect.setEnabled(crtOn);
    if (BB.CrtEffect && BB.CrtEffect.setSoftMode) BB.CrtEffect.setSoftMode(crtSoft);
    if (this.renderer && this.renderer.setCrtMode) this.renderer.setCrtMode(crtOn);
  };

  BB.UIController.prototype.syncInteractiveLoops = function () {
    if (!BB.Audio || !BB.Audio.startRadarAimLoop || !BB.Audio.stopRadarAimLoop) return;
    var active = !!(this.state && this.state.phase === 'BATTLE' && !this.isPlayingEnemyTurn && !this.menuOpen && !this.isStartingBattle);
    var sel = this.state && this.selectedShipId && this.state.ships[this.selectedShipId];
    var radarAiming = active && this.commandMode === 'RADAR' && !!(sel && !sel.sunk && !sel.hasScanned);
    var sat = active && this.state.satellite && this.state.satellite[this.state.activeSide];
    var satAiming = active && this.commandMode === 'SATELLITE' && !!(sat && sat.charges > 0 && sat.cooldown <= 0);
    if (radarAiming || satAiming) BB.Audio.startRadarAimLoop();
    else BB.Audio.stopRadarAimLoop();
  };

  BB.UIController.prototype.clearBattleFadeTimers = function () {
    if (this.battleFadeTimers && this.battleFadeTimers.length) {
      for (var i = 0; i < this.battleFadeTimers.length; i++) {
        clearTimeout(this.battleFadeTimers[i]);
      }
      this.battleFadeTimers = [];
    }
  };

  BB.UIController.prototype.clearDeadlockTimers = function () {
    if (this.deadlockTimers && this.deadlockTimers.length) {
      for (var i = 0; i < this.deadlockTimers.length; i++) {
        clearTimeout(this.deadlockTimers[i]);
      }
      this.deadlockTimers = [];
    }
  };

  BB.UIController.prototype.clearVictoryTimers = function () {
    if (this.victoryTimers && this.victoryTimers.length) {
      for (var i = 0; i < this.victoryTimers.length; i++) {
        clearTimeout(this.victoryTimers[i]);
      }
      this.victoryTimers = [];
    }
  };

  BB.UIController.prototype.resetVictoryPresentation = function () {
    this.clearVictoryTimers();
    this.victorySequenceStage = 'IDLE';
    this.victoryMusicPlayed = false;
    if (this.dom.victoryStage) {
      this.dom.victoryStage.classList.add('hidden');
      this.dom.victoryStage.classList.remove('active', 'vc-theme-ufn', 'vc-theme-crn', 'vc-theme-draw');
    }
    if (BB.Audio && BB.Audio.setBattleAudioLocked) BB.Audio.setBattleAudioLocked(false);
  };

  BB.UIController.prototype.triggerDeadlockPresentation = function () {
    var self = this;
    if (!this.state || this.state.phase !== 'BATTLE' || !this.state.deadlock || !this.state.deadlock.active) return;
    this.deadlockBannerPlayed = true;
    this.clearDeadlockTimers();
    var dlz = this.state.deadlock.zone || { titleKey: 'dl_zone_sea', descKey: 'dl_goal_sea', islandName: 'CENTRAL ATOLL' };
    var reqTurns = (BB.DEADLOCK && BB.DEADLOCK.HOLD_TURNS_TO_WIN) || 3;

    if (this.dom.deadlockCinematic) {
      if (this.dom.dlcEyebrow) this.dom.dlcEyebrow.textContent = BB.i18n.t('dl_eyebrow');
      if (this.dom.dlcTitle) this.dom.dlcTitle.textContent = BB.i18n.t('dl_title');
      if (this.dom.dlcZone) this.dom.dlcZone.textContent = BB.i18n.t(dlz.titleKey || 'dl_zone_sea');
      if (this.dom.dlcSub) {
        this.dom.dlcSub.textContent = BB.i18n.t(dlz.descKey || 'dl_goal_sea', {
          island: dlz.islandName || 'CENTRAL ATOLL',
          req: reqTurns
        });
      }
      this.dom.deadlockCinematic.classList.remove('hidden', 'active');
      void this.dom.deadlockCinematic.offsetWidth;
      this.dom.deadlockCinematic.classList.add('active');
      var tHide = setTimeout(function () {
        if (self.dom.deadlockCinematic) {
          self.dom.deadlockCinematic.classList.remove('active');
          self.dom.deadlockCinematic.classList.add('hidden');
        }
      }, 4500);
      this.deadlockTimers.push(tHide);
    }

    if (BB.Audio && BB.Audio.fadeOutBgm) BB.Audio.fadeOutBgm(600);
    if (BB.Audio && BB.Audio.playStartBattleSound) BB.Audio.playStartBattleSound();
    var tBgm = setTimeout(function () {
      if (self.state && self.state.phase === 'BATTLE' && self.state.deadlock && self.state.deadlock.active) {
        if (BB.Audio && BB.Audio.setBgmMode) BB.Audio.setBgmMode('deadlock', { fadeInMs: 950 });
      }
    }, 1350);
    this.deadlockTimers.push(tBgm);
  };

  BB.UIController.prototype.runBattleStartTransition = function (onMidpointSwap) {
    var self = this;
    if (this.isStartingBattle) return;
    this.clearBattleFadeTimers();
    this.clearDeadlockTimers();
    this.resetVictoryPresentation();
    this.deadlockBannerPlayed = false;
    this.closeMatchReview();
    if (this.dom.deadlockCinematic) {
      this.dom.deadlockCinematic.classList.remove('active');
      this.dom.deadlockCinematic.classList.add('hidden');
    }
    if (this.dom.deadlockHudPill) this.dom.deadlockHudPill.classList.add('hidden');
    if (BB.Audio && BB.Audio.stopAllLoops) BB.Audio.stopAllLoops();
    this.isStartingBattle = true;

    if (BB.Audio && BB.Audio.fadeOutBgm) BB.Audio.fadeOutBgm(750);
    if (BB.Audio && BB.Audio.playStartBattleSound) BB.Audio.playStartBattleSound();

    var curtain = this.dom.battleFadeCurtain;
    if (!curtain) {
      if (onMidpointSwap) onMidpointSwap();
      if (BB.Audio && BB.Audio.setBgmMode) BB.Audio.setBgmMode('battle', { fadeInMs: 1000 });
      this.isStartingBattle = false;
      this.refreshAllUI();
      return;
    }

    curtain.classList.remove('hidden', 'fade-out-black');
    void curtain.offsetWidth;
    curtain.classList.add('fade-in-black');

    var tMid = setTimeout(function () {
      if (onMidpointSwap) onMidpointSwap();
      self.refreshAllUI();
    }, 900);

    var tOut = setTimeout(function () {
      if (BB.Audio && BB.Audio.setBgmMode) BB.Audio.setBgmMode('battle', { fadeInMs: 1000 });
      curtain.classList.remove('fade-in-black');
      curtain.classList.add('fade-out-black');
    }, 1350);

    var tDone = setTimeout(function () {
      curtain.classList.add('hidden');
      curtain.classList.remove('fade-in-black', 'fade-out-black');
      self.isStartingBattle = false;
      self.syncInteractiveLoops();
    }, 2400);

    this.battleFadeTimers.push(tMid, tOut, tDone);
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
          if (hItem.sunk && this.renderer && this.renderer.triggerShipSink) {
            var sObjP = (this.state && this.state.ships && this.state.ships[hItem.targetId]) || { id: hItem.targetId, x: hItem.x, z: hItem.z };
            this.renderer.triggerShipSink(sObjP);
          }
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
    this.clearBattleFadeTimers();
    this.clearDeadlockTimers();
    this.resetVictoryPresentation();
    this.deadlockBannerPlayed = false;
    this.closeMatchReview();
    if (this.dom.deadlockCinematic) {
      this.dom.deadlockCinematic.classList.remove('active');
      this.dom.deadlockCinematic.classList.add('hidden');
    }
    if (this.dom.deadlockHudPill) this.dom.deadlockHudPill.classList.add('hidden');
    this.isStartingBattle = false;
    if (this.dom.battleFadeCurtain) {
      this.dom.battleFadeCurtain.classList.add('hidden');
      this.dom.battleFadeCurtain.classList.remove('fade-in-black', 'fade-out-black');
    }
    if (BB.Audio && BB.Audio.stopAllLoops) BB.Audio.stopAllLoops();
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
      if (this.state.phase === 'DEPLOY') {
        var depZ = viewSide === 'RED' ? 40 : 260;
        this.renderer.flyTo(150, depZ, 115.0, 0.86, true, 0.0);
      } else {
        var s0 = this.state.ships[firstId];
        if (s0) this.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, true, 0.0);
      }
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
      fleetPanelVisible: this.state && (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY') && !this.state.handoffPending,
      fleetPanelCollapsed: !!this.fleetPanelCollapsed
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

  BB.UIController.prototype.selectShip = function (shipId, flyClose, keepCamera) {
    if (this.isPlayingEnemyTurn) return;
    var view = this.getRenderState();
    if (!view || !view.ships[shipId]) return;
    var ship = view.ships[shipId];
    this.selectedShipId = shipId;
    this.previewPath = null;
    this.lastHoverCellKey = null;
    if (ship.side !== view.viewerSide) {
      BB.Audio.playSelect();
      this.refreshAllUI();
      return;
    }
    BB.Audio.playSelect();
    if (this.state.phase === 'DEPLOY') {
      this.commandMode = 'DEPLOY';
      this.recomputeSelectedCone();
      // Preserve user's exact zoom & viewport while arranging ships across the deployment zone!
      if (flyClose && !keepCamera) {
        this.renderer.flyTo(ship.x, ship.z, this.renderer.camera.distance, null, false);
      }
    } else {
      this.recomputeSelectedCone();
      if (!keepCamera) {
        if (flyClose) this.renderer.flyToShipCloseUp(ship);
        else this.renderer.flyTo(ship.x, ship.z, Math.min(this.renderer.camera.distance, 68.0), null, false);
      }
    }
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
    this.syncInteractiveLoops();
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

    // Clamped beyond-range water preview works even if cursor goes outside remaining 1-hour movement range or over land!
    var remMoveH = selShip ? BB.getRemainingMoveRange(selShip) : 0;
    if (this.commandMode === 'MOVE' && selShip && !selShip.sunk && remMoveH >= 0.5 && !hit.ship && this.state.phase === 'BATTLE' && !this.isPlayingEnemyTurn) {
      var avoidMines = (this.sanitizedView && this.sanitizedView.mines)
        ? this.sanitizedView.mines.filter(function (mn) { return mn.side !== selShip.side; })
        : (BB.BattleState.getKnownEnemyMines ? BB.BattleState.getKnownEnemyMines(this.state, selShip.side) : null);
      var plan = BB.MapGenerator.findClampedWaterPath(this.state.map, selShip.x, selShip.z, hit.rawX, hit.rawZ, remMoveH, avoidMines);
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
        BB.Audio.playSelect();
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
              var firstSunkId = null;
              for (var hi = 0; hi < imp.hits.length; hi++) {
                var hItem = imp.hits[hi];
                if (hItem.sunk) {
                  anySunk = true;
                  if (!firstSunkId) firstSunkId = hItem.targetId;
                  if (self.renderer && self.renderer.triggerShipSink) {
                    var sObjH = (self.state && self.state.ships && self.state.ships[hItem.targetId]) || { id: hItem.targetId, x: hItem.x, z: hItem.z };
                    self.renderer.triggerShipSink(sObjH);
                  }
                }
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
              if (anySunk) BB.Audio.playSink(firstSunkId);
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
          if (wDef && (wDef.tier === BB.WEAPON_TIERS.MAP_WIDE || wDef.projectileKind === 'ROCKET')) BB.Audio.playMissileLaunch();
          else if (wDef && wDef.silent) BB.Audio.playTorpedo();
          else BB.Audio.playCannon(wId, ship.classId, fRes.trajectoryMeta.salvoCount);
          this.renderer.spawnProjectileAnim(Object.assign({}, fRes.trajectoryMeta, { onImpact: onImpact }));
        }

        this.syncSanitizedView();
        this.refreshAllUI();
      }
      return;
    }

    // 5. Move Mode (multi-step within turn budget; clamps beyond-range clicks to closest reachable water point!)
    var mRes = BB.BattleState.moveShip(this.state, ship.id, hit.rawX, hit.rawZ);
    if (mRes.ok) {
      this.renderer.startShipMoveAnim(ship.id, mRes.path, ship.classId);
      this.previewPath = null;
      this.previewClamped = false;
      this.previewRawTarget = null;
      this.lastHoverCellKey = '';
      if (mRes.mineHit) {
        if (mRes.mineHit.sunk) {
          if (BB.Audio.stopShipMoveLoop) BB.Audio.stopShipMoveLoop(ship.id);
          if (this.renderer && this.renderer.triggerShipSink) this.renderer.triggerShipSink(ship);
          BB.Audio.playSink(ship.id);
        } else {
          BB.Audio.playMineBlast();
        }
        if (this.renderer && this.renderer.spawnImpactBurst) {
          this.renderer.spawnImpactBurst(mRes.mineHit.x, mRes.mineHit.z, mRes.mineHit.sunk ? 'SINK' : 'HIT');
        }
        this.pushLog(BB.i18n.t('log_mine_hit', {
          callsign: ship.callsign,
          coord: BB.formatCoord(mRes.mineHit.x, mRes.mineHit.z),
          dmg: mRes.mineHit.damage
        }));
      } else {
        var remTxt = (mRes.remainingRange !== undefined && mRes.remainingRange >= 0.5)
          ? (' [' + BB.formatKm(mRes.remainingRange) + ' LEFT]')
          : '';
        this.pushLog(BB.i18n.t('log_move', { callsign: ship.callsign, coord: BB.formatCoord(ship.x, ship.z), km: BB.formatKm(mRes.dist) }) + remTxt);
      }
      this.syncSanitizedView();
      if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
      this.recomputeSelectedCone();
      this.refreshAllUI();
    }
  };

  BB.UIController.prototype.finishEnemyPlayback = function (snapEnemyAnims) {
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
    if (snapEnemyAnims && this.renderer && this.renderer.snapEnemyMoveAnims) {
      var vSideSnap = (this.state.mode === 'HOTSEAT') ? this.state.activeSide : (this.state.mode === 'ONLINE' ? (this.state.localSide || 'BLUE') : 'BLUE');
      this.renderer.snapEnemyMoveAnims(vSideSnap);
    }
    var sideShips = BB.BattleState.getSideShips(this.state, this.state.activeSide).filter(function (s) { return !s.sunk; });
    if (sideShips.length > 0 && (!this.selectedShipId || !this.state.ships[this.selectedShipId] || this.state.ships[this.selectedShipId].sunk || this.state.ships[this.selectedShipId].side !== this.state.activeSide)) {
      this.selectedShipId = sideShips[0].id;
    }
    this.recomputeSelectedCone();
    this.refreshAllUI();
  };

  BB.UIController.prototype.onEndTurn = function () {
    var self = this;
    if (!this.state || this.isPlayingEnemyTurn || this.isStartingBattle) return;
    if (BB.Audio && BB.Audio.stopRadarAimLoop) BB.Audio.stopRadarAimLoop();
    if (this.state.phase === 'DEPLOY') BB.Audio.playDecisiveClick();
    else BB.Audio.playClick();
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
      if (this.state.mode === 'HOTSEAT' && this.state.activeSide === 'BLUE') {
        BB.BattleState.startBattleFromDeploy(this.state);
        this.syncSanitizedView();
        if (this.renderer && this.renderer.forceFowRefresh) this.renderer.forceFowRefresh();
        this.refreshAllUI();
        return;
      }
      this.runBattleStartTransition(function () {
        var res = BB.BattleState.startBattleFromDeploy(self.state);
        self.syncSanitizedView();
        if (res.started) {
          self.commandMode = 'MOVE';
          var first = self.state.shipOrder.BLUE[0];
          if (first) {
            self.selectedShipId = first;
            var s0 = self.state.ships[first];
            if (s0 && self.renderer) self.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, true, 0.0);
          }
        }
        if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
      });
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
    if (turnRes.observedEvents && turnRes.observedEvents.length > 0 && this.state.mode === 'SKIRMISH') {
      var immediateMoves = [];
      var queuedEvents = [];
      for (var oeI = 0; oeI < turnRes.observedEvents.length; oeI++) {
        var oe = turnRes.observedEvents[oeI];
        if (oe.type === 'MOVE_OBSERVED') immediateMoves.push(oe);
        else queuedEvents.push(oe);
      }
      this.syncSanitizedView();
      for (var imI = 0; imI < immediateMoves.length; imI++) {
        var mvEv = immediateMoves[imI];
        if (this.sanitizedView && this.sanitizedView.ships && this.sanitizedView.ships[mvEv.shipId] && !this.sanitizedView.ships[mvEv.shipId].sunk) {
          this.renderer.startShipMoveAnim(mvEv.shipId, mvEv.path, mvEv.classId);
        }
      }
      if (queuedEvents.length > 0) {
        var hasShotObs = queuedEvents.some(function (ev) { return ev.type === 'PROJECTILE_OBSERVED'; });
        this.isPlayingEnemyTurn = true;
        this.playbackHpMasks = hasShotObs ? preEndBlueSnap : null;
        this.enemyPlaybackQueue = queuedEvents;
        this.pendingEnemyLogs = turnRes.aiLogs || [];
        this.nextPlaybackMs = performance.now() + 200;
        this.refreshAllUI();
        return;
      }
    }

    this.pendingEnemyLogs = turnRes.aiLogs || [];
    this.finishEnemyPlayback(false);
  };

  BB.UIController.prototype.onZoomCloseUp = function () {
    var view = this.getRenderState();
    var ship = view && this.selectedShipId && view.ships[this.selectedShipId];
    if (ship) { BB.Audio.playClick(); this.renderer.flyToShipCloseUp(ship); }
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
      !!this.dossierVariantId || this.aboutOpen || this.reviewOpen || this.onlineOpen || this.state.phase === 'GAME_OVER' || !!this.state.handoffPending;
  };

  BB.UIController.prototype.openMatchReview = function () {
    var self = this;
    if (!this.state || !this.dom.reviewBackdrop || !this.dom.reviewContent || !BB.MatchReview) return;
    this.reviewOpen = true;
    BB.Audio.playDecisiveClick();
    this.dom.reviewContent.innerHTML = BB.MatchReview.renderHtml(this.state);
    if (BB.MatchReview.attachInteractions) BB.MatchReview.attachInteractions(this.dom.reviewContent, this.state);
    this.dom.reviewBackdrop.classList.remove('hidden');
    var btnClose = document.getElementById('btn-review-close');
    if (btnClose) btnClose.addEventListener('click', function () { BB.Audio.playClick(); self.closeMatchReview(); });
  };

  BB.UIController.prototype.closeMatchReview = function () {
    this.reviewOpen = false;
    if (this.dom.reviewBackdrop) this.dom.reviewBackdrop.classList.add('hidden');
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
    document.getElementById('btn-about-close').addEventListener('click', function () { BB.Audio.playClick(); self.closeAboutModal(); });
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
    this.updateCrtState();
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
            (crestUrl ? '<img class="dossier-faction-crest" src="' + crestUrl + '" alt="" fetchpriority="high" decoding="async">' : '') +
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

    document.getElementById('btn-dossier-x').addEventListener('click', function () { BB.Audio.playClick(); self.closeUnitDossier(); });
    document.getElementById('btn-dossier-close').addEventListener('click', function () { BB.Audio.playClick(); self.closeUnitDossier(); });
    document.getElementById('btn-dossier-add').addEventListener('click', function () {
      if (BB.BattleState.addToDraft(self.state, activeSide, v.id)) {
        BB.Audio.playSelect();
        if (self.state.mode === 'ONLINE' && BB.OnlineClient && BB.OnlineClient.sendDraftUpdate) {
          BB.OnlineClient.sendDraftUpdate(self.state.drafts[activeSide].slice());
        }
        self.closeUnitDossier();
        self.renderFleetBuilder();
      }
    });
  };

  BB.UIController.prototype.closeUnitDossier = function () {
    this.dossierVariantId = null;
    if (this.dom.dossierBackdrop) this.dom.dossierBackdrop.classList.add('hidden');
    this.updateCrtState();
  };

  BB.UIController.prototype.openMenu = function (tab) {
    this.menuOpen = true;
    var t = tab || this.menuTab || 'GRAPHICS';
    if (t === 'MATCH') t = 'GAME';
    this.menuTab = t;
    BB.Audio.playClick();
    this.dom.menuBackdrop.classList.remove('hidden');
    this.syncInteractiveLoops();
    this.renderMenuModal();
  };

  BB.UIController.prototype.closeMenu = function () {
    this.menuOpen = false;
    this.dom.menuBackdrop.classList.add('hidden');
    this.syncInteractiveLoops();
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
      var slots = BB.getModelOverrideSlots ? BB.getModelOverrideSlots() : [];
      var unitManifest = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.models && BB.ASSET_MANIFEST.models.units) || {};
      var totalWithFiles = 0;
      var clsOpts = '';
      for (var c = 0; c < slots.length; c++) {
        var slot = slots[c];
        if (unitManifest[slot.key]) totalWithFiles++;
        var hasLoaded = !!(r.factionModelCache && r.factionModelCache[slot.key]);
        var label = slot.faction + ' ' + BB.i18n.t(slot.nameKey) + (hasLoaded ? ' [GLB ✓]' : '');
        clsOpts += '<option value="' + slot.key + '" data-kind="' + slot.kind + '" data-cid="' + (slot.classId || '') + '">' + label + '</option>';
      }
      var loadedCnt = r.loadedUnitCount || 0;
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
        '<p class="menu-hint" style="color:var(--accent);margin-top:4px;">' + BB.i18n.t('online_glb_loaded_cnt', { n: loadedCnt, tot: Math.max(totalWithFiles, loadedCnt) }) + '</p>' +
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
        var selEl = document.getElementById('m-glb-class');
        var slotKey = selEl.value;
        var optEl = selEl.options[selEl.selectedIndex];
        var isFighter = optEl && optEl.dataset.kind === 'AIRCRAFT';
        var cidSel = (optEl && optEl.dataset.cid) || null;
        var clsDef = cidSel && BB.CLASSES ? BB.CLASSES[cidSel] : null;
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var targetLen = BB.getUnitTargetLength ? BB.getUnitTargetLength(slotKey) : (isFighter ? 1.404 : (clsDef ? clsDef.length : 6.8));
            var parsed = BB.GLBLoader.parseGLB(reader.result, {
              targetSize: targetLen,
              sectionCount: clsDef && clsDef.sectionSpecs ? clsDef.sectionSpecs.length : 1,
              normalizeXZ: !isFighter,
              centerY: cidSel === 'SS',
              matBank: cidSel === 'SS' ? 0.25 : 0.08,
              accent: isFighter ? 0.96 : 0.94,
              isAircraft: isFighter,
              isCarrier: cidSel === 'CV',
              autoAlignForwardX: true
            });
            if (r.setCustomUnitModel) {
              r.setCustomUnitModel(slotKey, parsed);
            } else if (cidSel) {
              r.setCustomShipMesh(cidSel, parsed.vertices);
            }
            var lbl = optEl ? optEl.textContent : slotKey;
            self.pushLog('Loaded custom .glb (' + parsed.triangleCount + ' tris) into ' + lbl + '.');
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
        '</div>';

      document.getElementById('m-btn-sfx').addEventListener('click', function () { BB.Audio.toggleMute(); self.renderMenuBody(); });
      document.getElementById('m-btn-bgm').addEventListener('click', function () { BB.Audio.playClick(); BB.Audio.toggleBgm(); self.renderMenuBody(); });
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
          BB.i18n.setLang(this.dataset.lang); BB.Audio.playSelect(); self.renderMenuModal(); self.refreshAllUI();
        });
      }
    } else {
      var mOpts = '';
      var curPid = this.state ? this.state.mapPresetId : 'ARCHIPELAGO_CLASSIC';
      for (var mp = 0; mp < BB.MAP_PRESET_ORDER.length; mp++) {
        var pid = BB.MAP_PRESET_ORDER[mp];
        mOpts += '<option value="' + pid + '"' + (pid === curPid ? ' selected' : '') + '>' + BB.i18n.t('map_' + pid + '_name') + '</option>';
      }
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
        '<p class="menu-hint">SEED: ' + (this.state ? this.state.map.seed : '--') + ' // VERSION: ' + BB.VERSION + '</p></div>';

      document.getElementById('m-map-preset').addEventListener('change', function (e) {
        BB.Audio.playSelect();
        self.closeMenu();
        self.initMatch(BB.randomSeedCode(), self.state ? self.state.mode : 'SKIRMISH', 'BATTLE', e.target.value);
      });
      document.getElementById('m-btn-fb').addEventListener('click', function () {
        BB.Audio.playClick();
        self.closeMenu(); self.initMatch(BB.randomSeedCode(), self.state ? self.state.mode : 'SKIRMISH', 'FLEET_BUILDER');
      });
      document.getElementById('m-btn-mainmenu').addEventListener('click', function () {
        BB.Audio.playClick();
        if (BB.OnlineClient && BB.OnlineClient.isActive()) BB.OnlineClient.leaveRoom();
        self.closeMenu(); self.initMatch(BB.randomSeedCode(), 'SKIRMISH', 'MAIN_MENU');
      });
      document.getElementById('m-btn-newmap').addEventListener('click', function () { self.closeMenu(); self.onNewSeedMap(); });
      document.getElementById('m-btn-island').addEventListener('click', function () {
        BB.Audio.playClick();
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
        '<div class="mm-hero-center">' +
          '<h1 class="mm-title">' + BB.i18n.t('app_title') + '</h1>' +
        '</div>' +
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
      BB.Audio.playClick();
      self.mmStartExpanded = !self.mmStartExpanded;
      if (self.mmStartExpanded) self.mmShowDiff = true;
      self.renderMainMenu();
    });

    var bAi = document.getElementById('mm-btn-vs-ai');
    if (bAi) {
      bAi.addEventListener('click', function () {
        BB.Audio.playSelect();
        self.state.mode = 'SKIRMISH';
        self.mmShowDiff = true;
        self.renderMainMenu();
      });
    }
    var bLocal = document.getElementById('mm-btn-vs-local');
    if (bLocal) {
      bLocal.addEventListener('click', function () {
        BB.Audio.playDecisiveClick();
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
        BB.Audio.playClick();
        self.openOnlineModal('create');
      });
    }
    var diffBtns = this.dom.mainMenuContent.querySelectorAll('.mm-diff-btn');
    for (var di = 0; di < diffBtns.length; di++) {
      diffBtns[di].addEventListener('click', function () {
        BB.Audio.playSelect();
        self.selectedDifficulty = this.dataset.diff;
        BB.BattleState.setAiDifficulty(self.state, self.selectedDifficulty);
        self.renderMainMenu();
      });
    }
    var bGo = document.getElementById('mm-btn-enter-setup');
    if (bGo) {
      bGo.addEventListener('click', function () {
        BB.Audio.playDecisiveClick();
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

  BB.UIController.prototype.syncFspCollapseTabPos = function () {
    var tab = this.dom.btnFspCollapse;
    var panel = this.dom.fleetPanel;
    if (!tab || !panel || panel.classList.contains('hidden')) return;
    var rect = panel.getBoundingClientRect();
    if (rect.height > 20) {
      tab.style.top = Math.round(rect.top + rect.height * 0.5) + 'px';
    }
  };

  BB.UIController.prototype.getWinnerFactionInfo = function () {
    var w = this.state && this.state.winner;
    if (!w || w === 'DRAW') {
      return { code: 'DRAW', name: '', fullName: 'DRAW', logoUrl: '', isDraw: true };
    }
    var facId = (this.state.factions && this.state.factions[w]) || (w === 'RED' ? 'CRN' : 'UFN');
    var fac = BB.FACTIONS && BB.FACTIONS[facId];
    var fullName = (fac && BB.i18n.t(fac.nameKey)) || (facId === 'CRN' ? 'Cangzhou Republic Navy' : 'Union Federation Navy');
    var logoUrl = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[facId]) || '';
    return { code: facId, name: fullName, fullName: fullName + ' (' + facId + ')', logoUrl: logoUrl, isDraw: false };
  };

  BB.UIController.prototype.renderFleetStatusPanel = function () {
    var self = this;
    var showPanel = this.state && (this.state.phase === 'BATTLE' || this.state.phase === 'DEPLOY') && !this.state.handoffPending;
    this.dom.fleetPanel.classList.toggle('hidden', !showPanel);
    if (this.dom.btnFspCollapse) this.dom.btnFspCollapse.classList.toggle('hidden', !showPanel);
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
        var remMove = BB.getRemainingMoveRange ? BB.getRemainingMoveRange(s) : (s.hasMoved ? 0 : BB.getEffectiveSpeed(s));
        var moveLbl = (remMove < 0.5)
          ? BB.i18n.t('act_moved')
          : ((s.moveUsed && s.moveUsed > 0.25) ? ('MOVE ' + BB.formatKm(remMove)) : BB.i18n.t('act_move_rdy'));
        pillsHtml += '<span class="fc-pill ' + (remMove >= 0.5 ? 'rdy' : '') + '">' + moveLbl + '</span>';
        pillsHtml += '<span class="fc-pill ' + (!s.hasFired ? 'rdy' : '') + '">' + BB.i18n.t(!s.hasFired ? 'act_fire_rdy' : 'act_fired') + '</span>';
        pillsHtml += '<span class="fc-pill ' + (!s.hasScanned ? 'rdy' : '') + '">' + BB.i18n.t(!s.hasScanned ? 'act_sensor_rdy' : 'act_scanned') + '</span>';
        if (clsDef.canSubmerge) {
          pillsHtml += '<span class="fc-pill sub">' + BB.i18n.t(s.submerged ? 'act_sub_down' : 'act_sub_up') + '</span>';
          if (s.subForcedSurfaceTurns > 0) {
            pillsHtml += '<span class="fc-pill dead">' + BB.i18n.t('badge_resupply', { t: s.subForcedSurfaceTurns }) + '</span>';
          } else {
            var smMax = s.subMaxEndurance || 5;
            var smCur = s.subEndurance !== undefined ? s.subEndurance : smMax;
            pillsHtml += '<span class="fc-pill ' + (smCur <= 1 ? 'dead' : 'sub') + '">' + BB.i18n.t('badge_sub_end', { cur: smCur, max: smMax }) + '</span>';
          }
        }
        for (var wi = 0; wi < vDef.weapons.length; wi++) {
          var wid = vDef.weapons[wi];
          var ws = s.weaponStates[wid];
          if (ws && ws.ammo === 0) {
            if (ws.reloadLeft > 0) {
              pillsHtml += '<span class="fc-pill">' + BB.i18n.t(BB.WEAPONS[wid].nameKey) + ' · ' + BB.i18n.t('wpn_reload', { t: ws.reloadLeft }) + '</span>';
            }
            continue;
          }
          var wReady = !s.hasFired && (!ws || (ws.ammo !== 0 && ws.cooldown === 0));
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
    var prevScroll = this.dom.fspCards.scrollTop;
    this.dom.fspCards.innerHTML = html;
    this.dom.fspCards.scrollTop = prevScroll;

    var cards = this.dom.fspCards.querySelectorAll('.fleet-card');
    for (var ci = 0; ci < cards.length; ci++) {
      cards[ci].addEventListener('click', function () { self.selectShip(this.dataset.sid, false, true); });
    }
    this.syncFspCollapseTabPos();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () { self.syncFspCollapseTabPos(); });
    }
  };

  BB.UIController.prototype.buildOnlineLobbyBarHtml = function () {
    if (!this.state || this.state.mode !== 'ONLINE' || !BB.OnlineClient || !BB.OnlineClient.isActive()) return '';
    var sess = BB.OnlineClient.getSession();
    var joined = !!sess.opponentConnected;
    var transportKey = sess.transport === 'cloudflare' ? 'online_transport_cf' : 'online_transport_relay';
    var statusTxt = joined
      ? BB.i18n.t('online_opp_joined_bar', { name: sess.opponentName || 'OPPONENT' })
      : BB.i18n.t('online_opp_waiting');
    return '<div class="online-lobby-bar">' +
      '<div class="olb-left">' +
        '<span class="olb-code">' + (sess.roomId || '------') + '</span>' +
        '<button id="olb-copy-link" class="tb-btn">' + BB.i18n.t(this.onlineCopied ? 'online_copied' : 'online_copy_link') + '</button>' +
        '<span class="olb-transport">' + BB.i18n.t(transportKey) + '</span>' +
      '</div>' +
      '<div class="olb-right">' +
        '<span class="olb-status ' + (joined ? 'joined' : 'waiting') + '"><span class="olb-dot"></span>' + statusTxt + '</span>' +
        '<button id="olb-leave-room" class="tb-btn">' + BB.i18n.t('online_leave') + '</button>' +
      '</div>' +
    '</div>';
  };

  BB.UIController.prototype.bindOnlineLobbyBarEvents = function () {
    var self = this;
    var bCopy = document.getElementById('olb-copy-link');
    if (bCopy) {
      bCopy.addEventListener('click', function () {
        var sess = BB.OnlineClient ? BB.OnlineClient.getSession() : null;
        var val = (sess && sess.inviteUrl) || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).catch(function () {});
        } else if (val) {
          var ta = document.createElement('textarea');
          ta.value = val;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch (e) {}
          document.body.removeChild(ta);
        }
        self.onlineCopied = true;
        BB.Audio.playClick();
        self.renderFleetBuilder();
      });
    }
    var bLeave = document.getElementById('olb-leave-room');
    if (bLeave) {
      bLeave.addEventListener('click', function () {
        BB.Audio.playClick();
        if (BB.OnlineClient) BB.OnlineClient.leaveRoom();
        self.initMatch(BB.randomSeedCode(), 'SKIRMISH', 'MAIN_MENU');
      });
    }
  };

  BB.UIController.prototype.renderFleetBuilder = function () {
    var self = this;
    var showFb = this.state && this.state.phase === 'FLEET_BUILDER';
    this.dom.fleetBackdrop.classList.toggle('hidden', !showFb);
    if (!showFb) return;
    this.updateCrtState();

    var isHotseat = this.state.mode === 'HOTSEAT';
    var isOnline = this.state.mode === 'ONLINE';
    var oSess = (isOnline && BB.OnlineClient && BB.OnlineClient.getSession) ? BB.OnlineClient.getSession() : null;
    var isOnlineHost = isOnline && oSess && oSess.role === 'host';
    var activeDraftSide = this.getActiveSetupSide();
    var keepScroll = (this._fbLastStep === this.setupStep && this._fbLastSide === activeDraftSide);
    var savedScrolls = null;
    if (keepScroll) {
      var shEl = this.dom.fleetBackdrop ? this.dom.fleetBackdrop.querySelector('.fb-shell') : null;
      var catEl = this.dom.fleetContent.querySelector('.fb-catalog');
      var mapEl = this.dom.fleetContent.querySelector('.map-preset-grid');
      var oppEl = this.dom.fleetContent.querySelector('.fb-opp-list');
      savedScrolls = {
        shell: shEl ? shEl.scrollTop : 0,
        catalog: catEl ? catEl.scrollTop : 0,
        mapGrid: mapEl ? mapEl.scrollTop : 0,
        oppList: oppEl ? oppEl.scrollTop : 0
      };
    }
    this._fbLastStep = this.setupStep;
    this._fbLastSide = activeDraftSide;
    var restoreScrolls = function () {
      if (!savedScrolls) return;
      var shEl2 = self.dom.fleetBackdrop ? self.dom.fleetBackdrop.querySelector('.fb-shell') : null;
      var catEl2 = self.dom.fleetContent.querySelector('.fb-catalog');
      var mapEl2 = self.dom.fleetContent.querySelector('.map-preset-grid');
      var oppEl2 = self.dom.fleetContent.querySelector('.fb-opp-list');
      if (shEl2) shEl2.scrollTop = savedScrolls.shell;
      if (catEl2) catEl2.scrollTop = savedScrolls.catalog;
      if (mapEl2) mapEl2.scrollTop = savedScrolls.mapGrid;
      if (oppEl2) oppEl2.scrollTop = savedScrolls.oppList;
    };
    var pf = (this.state.factions && this.state.factions[activeDraftSide]) || this.selectedFaction || 'UFN';
    var curPid = this.state.mapPresetId || 'ARCHIPELAGO_CLASSIC';
    var facObj = BB.FACTIONS && BB.FACTIONS[pf];
    var modeBadge = isOnline
      ? BB.i18n.t('online_mode_badge', { room: (oSess && oSess.roomId) || '--' })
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
      '</div>' +
      (isOnline ? this.buildOnlineLobbyBarHtml() : '');

    if (this.setupStep === 1) {
      var facPanelHtml = '';
      if (isOnline) {
        var lockedLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[pf]) || '';
        facPanelHtml =
          '<div class="fb-locked-fac-note">' +
            (lockedLogo ? '<img class="faction-logo-img" src="' + lockedLogo + '" alt="' + pf + '" fetchpriority="high" decoding="async" style="width:68px;height:68px;">' : '') +
            '<div class="faction-meta">' +
              '<h3>' + (facObj ? BB.i18n.t(facObj.nameKey) + ' (' + facObj.shortCode + ')' : pf) + '</h3>' +
              (facObj ? '<div class="faction-tag">' + BB.i18n.t(facObj.taglineKey) + '</div>' : '') +
              '<div class="faction-doc">' + BB.i18n.t('online_locked_fac_hint') + '</div>' +
            '</div>' +
          '</div>';
      } else {
        var facHtml = '';
        var fOrder = BB.FACTION_ORDER || ['UFN', 'CRN'];
        for (var fi = 0; fi < fOrder.length; fi++) {
          var fid = fOrder[fi];
          var fDef = BB.FACTIONS[fid];
          var fLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[fid]) || '';
          facHtml +=
            '<button class="faction-card ' + fid.toLowerCase() + (pf === fid ? ' active' : '') + '" data-fid="' + fid + '">' +
              (fLogo ? '<img class="faction-logo-img" src="' + fLogo + '" alt="' + fid + '" fetchpriority="high" decoding="async">' : '') +
              '<div class="faction-meta">' +
                '<h3>' + BB.i18n.t(fDef.nameKey) + ' (' + fDef.shortCode + ')</h3>' +
                '<div class="faction-tag">' + BB.i18n.t(fDef.taglineKey) + '</div>' +
                '<div class="faction-doc">' + BB.i18n.t(fDef.doctrineKey) + '</div>' +
              '</div>' +
            '</button>';
        }
        facPanelHtml = '<div class="faction-cards">' + facHtml + '</div>';
      }

      var canPickMap = !isOnline || isOnlineHost;
      var mapTilesHtml = '';
      for (var mp = 0; mp < BB.MAP_PRESET_ORDER.length; mp++) {
        var pid = BB.MAP_PRESET_ORDER[mp];
        mapTilesHtml += '<button class="map-tile-btn' + (pid === curPid ? ' active' : '') + '" data-pid="' + pid + '"' + (canPickMap ? '' : ' disabled') + '>' + BB.i18n.t('map_' + pid + '_name') + '</button>';
      }
      var mSt = this.state.map.stats;

      this.dom.fleetContent.innerHTML = headerHtml +
        '<div class="fb-step1-grid">' +
          '<div class="fb-panel-box">' +
            '<div class="fb-sec-title">' + BB.i18n.t('fb_choose_faction') + '</div>' +
            facPanelHtml +
          '</div>' +
          '<div class="fb-panel-box">' +
            '<div class="fb-sec-title" style="display:flex;justify-content:space-between;align-items:center;">' +
              '<span>' + BB.i18n.t('fb_choose_theater') + '</span>' +
              '<button id="fb-rand-seed" style="font-size:11px;padding:3px 10px;"' + (canPickMap ? '' : ' disabled') + '>SEED: ' + this.state.map.seed + ' // ' + BB.i18n.t('btn_new_map') + '</button>' +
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
          '<button id="fb-back-menu">' + BB.i18n.t(isOnline ? 'online_leave' : 'mm_back_menu') + '</button>' +
          '<button id="fb-next-fleet" class="btn-primary fb-big-cta">' + BB.i18n.t('fb_next_btn') + '</button>' +
        '</div>';

      if (isOnline) this.bindOnlineLobbyBarEvents();

      var previewCanvas = document.getElementById('fb-map-canvas');
      if (BB.MapPreview && previewCanvas) {
        BB.MapPreview.renderToCanvas(previewCanvas, this.state.map, pf);
      }

      var fBtns = this.dom.fleetContent.querySelectorAll('.faction-card');
      for (var fk = 0; fk < fBtns.length; fk++) {
        fBtns[fk].addEventListener('click', function () {
          self.selectedFaction = this.dataset.fid;
          BB.BattleState.setPlayerFaction(self.state, self.selectedFaction);
          BB.Audio.playClick();
          self.renderFleetBuilder();
        });
      }
      var mTiles = this.dom.fleetContent.querySelectorAll('.map-tile-btn');
      for (var mt = 0; mt < mTiles.length; mt++) {
        mTiles[mt].addEventListener('click', function () {
          if (!canPickMap) return;
          BB.Audio.playSelect();
          BB.BattleState.setMapPreset(self.state, this.dataset.pid);
          if (isOnlineHost && BB.OnlineClient && BB.OnlineClient.sendMapUpdate) {
            BB.OnlineClient.sendMapUpdate(self.state.mapPresetId, self.state.map.seed);
          }
          self.syncSanitizedView();
          self.renderFleetBuilder();
        });
      }
      document.getElementById('fb-rand-seed').addEventListener('click', function () {
        if (!canPickMap) return;
        BB.Audio.playClick();
        BB.BattleState.setMapPreset(self.state, curPid, BB.randomSeedCode());
        if (isOnlineHost && BB.OnlineClient && BB.OnlineClient.sendMapUpdate) {
          BB.OnlineClient.sendMapUpdate(self.state.mapPresetId, self.state.map.seed);
        }
        self.syncSanitizedView();
        self.renderFleetBuilder();
      });
      document.getElementById('fb-back-menu').addEventListener('click', function () {
        BB.Audio.playClick();
        if (isOnline) {
          if (BB.OnlineClient) BB.OnlineClient.leaveRoom();
          self.initMatch(BB.randomSeedCode(), 'SKIRMISH', 'MAIN_MENU');
        } else {
          self.state.phase = 'MAIN_MENU';
          self.refreshAllUI();
        }
      });
      document.getElementById('fb-next-fleet').addEventListener('click', function () {
        BB.Audio.playDecisiveClick();
        self.setupStep = 2;
        self.setupPlayerSide = isOnline ? (self.state.localSide || 'BLUE') : 'BLUE';
        if (isOnline && BB.OnlineClient && BB.OnlineClient.sendDraftUpdate) {
          BB.OnlineClient.sendDraftUpdate((self.state.drafts[self.setupPlayerSide] || []).slice());
        }
        self.renderFleetBuilder();
      });
      restoreScrolls();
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
      var strictOn = this.state.strictFleetRules !== false;
      var draftCheck = BB.BattleState.validateFleetDraft(draft);
      var doctrineBlocked = (draft.length === 0) || (strictOn && !draftCheck.ok);
      var ruleMaxLimit = (draftCheck.checks && draftCheck.checks.limit) || 2;
      var ruleCls = function (ok) { return strictOn ? (ok ? 'ok' : 'bad') : 'off'; };
      var doctrineBarHtml =
        '<div class="fb-doctrine-bar">' +
          '<button id="fb-doctrine-toggle" type="button" class="fb-doc-toggle' + (strictOn ? '' : ' off') + '">' +
            BB.i18n.t(strictOn ? 'fb_doctrine_on' : 'fb_doctrine_off') +
          '</button>' +
          '<div class="fb-doc-rules">' +
            '<span class="fb-rule-pill ' + ruleCls(draftCheck.checks.maxPerClass) + '">' + (draftCheck.checks.maxPerClass ? '✓ ' : '✗ ') + BB.i18n.t('fb_rule_max_class', { n: ruleMaxLimit }) + '</span>' +
            '<span class="fb-rule-pill ' + ruleCls(draftCheck.checks.hasSurfaceGun) + '">' + (draftCheck.checks.hasSurfaceGun ? '✓ ' : '✗ ') + BB.i18n.t('fb_rule_surface_gun') + '</span>' +
            '<span class="fb-rule-pill ' + ruleCls(draftCheck.checks.hasAsw) + '">' + (draftCheck.checks.hasAsw ? '✓ ' : '✗ ') + BB.i18n.t('fb_rule_asw') + '</span>' +
          '</div>' +
        '</div>';

      var rosterHtml = '';
      for (var r = 0; r < draft.length; r++) {
        var dv = BB.getVariant(draft[r]);
        rosterHtml += '<div class="fb-slot"><span>[' + (r + 1) + '] ' + BB.i18n.t(dv.nameKey) + '</span>' +
          '<button class="fb-rem" data-idx="' + r + '">×</button></div>';
      }
      var facLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[pf]) || '';

      var oppBoxHtml = '';
      var oppConnected = !!(oSess && oSess.opponentConnected);
      var myLocked = !!(isOnline && oSess && oSess.fleetReady && oSess.fleetReady[activeDraftSide]);
      if (isOnline && oSess) {
        var oppSide = activeDraftSide === 'BLUE' ? 'RED' : 'BLUE';
        var oppFacId = (this.state.factions && this.state.factions[oppSide]) || oSess.opponentFaction || (pf === 'UFN' ? 'CRN' : 'UFN');
        var oppLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[oppFacId]) || '';
        var oppLocked = !!(oSess.fleetReady && oSess.fleetReady[oppSide]);
        var oppDraft = (oSess.drafts && Array.isArray(oSess.drafts[oppSide]) && oSess.drafts[oppSide].length)
          ? oSess.drafts[oppSide]
          : (this.state.drafts[oppSide] || []);
        if (!oppConnected) oppDraft = [];
        var oppListHtml = '';
        if (!oppConnected) {
          oppListHtml = '<div class="fb-opp-empty">' + BB.i18n.t('online_opp_not_joined') + '</div>';
        } else if (!oppDraft.length) {
          oppListHtml = '<div class="fb-opp-empty">' + BB.i18n.t('online_opp_empty') + '</div>';
        } else {
          for (var oi = 0; oi < oppDraft.length; oi++) {
            var ov = BB.getVariant(oppDraft[oi]);
            if (!ov) continue;
            oppListHtml += '<div class="fb-opp-slot"><span>[' + (oi + 1) + '] ' + BB.i18n.t(ov.nameKey) + '</span><span>' + ov.classId + '</span></div>';
          }
        }
        var oppBadgeTxt = !oppConnected ? 'OFFLINE' : BB.i18n.t(oppLocked ? 'online_opp_locked' : 'online_opp_drafting');
        oppBoxHtml =
          '<div class="fb-opp-box">' +
            '<div class="fb-opp-hdr">' +
              '<span class="fb-opp-hdr-left">' +
                (oppLogo ? '<img class="fb-opp-logo" src="' + oppLogo + '" alt="' + oppFacId + '" fetchpriority="high" decoding="async">' : '') +
                '<span>' + BB.i18n.t('online_opp_intel_hdr') + ' (' + oppFacId + ')</span>' +
              '</span>' +
              '<span class="fb-opp-badge' + (oppLocked ? ' ready' : '') + '">' + oppBadgeTxt + '</span>' +
            '</div>' +
            '<div class="fb-opp-list">' + oppListHtml + '</div>' +
          '</div>';
      }

      var actionBtnsHtml = '';
      if (isHotseat && activeDraftSide === 'BLUE') {
        actionBtnsHtml =
          '<button id="fb-preset">' + BB.i18n.t('fb_presets') + '</button>' +
          '<button id="fb-next-p2" class="btn-primary"' + (doctrineBlocked ? ' disabled' : '') + '>' + BB.i18n.t('fb_next_p2_btn') + '</button>';
      } else if (isOnline) {
        var lockDisabled = (!oppConnected || myLocked || doctrineBlocked);
        var lockLabel = !oppConnected
          ? BB.i18n.t('online_wait_opp_lock')
          : (myLocked ? BB.i18n.t('online_wait_fleet') : BB.i18n.t('fb_online_ready_btn'));
        actionBtnsHtml =
          '<button id="fb-preset">' + BB.i18n.t('fb_presets') + '</button>' +
          '<button id="fb-online-ready" class="btn-primary"' + (lockDisabled ? ' disabled' : '') + '>' + lockLabel + '</button>';
      } else {
        actionBtnsHtml =
          '<button id="fb-preset">' + BB.i18n.t('fb_presets') + '</button>' +
          '<button id="fb-quick"' + (doctrineBlocked ? ' disabled' : '') + '>' + BB.i18n.t('fb_clear_quick') + '</button>' +
          '<button id="fb-deploy" class="btn-primary"' + (doctrineBlocked ? ' disabled' : '') + '>' + BB.i18n.t('fb_deploy_btn') + '</button>';
      }

      var backBtnLabel = (isHotseat && activeDraftSide === 'RED') ? BB.i18n.t('fb_prev_p1_btn') : BB.i18n.t('fb_prev_step');

      this.dom.fleetContent.innerHTML = headerHtml +
        '<div class="fb-step2-banner">' +
          '<div class="fb-step2-fac">' +
            (facLogo ? '<img src="' + facLogo + '" alt="' + pf + '" fetchpriority="high" decoding="async">' : '') +
            '<span>' + (facObj ? BB.i18n.t(facObj.nameKey) : pf) + '</span>' +
            '<span class="tb-pill">' + BB.i18n.t('map_' + curPid + '_name') + '</span>' +
          '</div>' +
          '<button id="fb-prev-step">' + backBtnLabel + '</button>' +
        '</div>' +
        doctrineBarHtml +
        '<div class="fb-cols">' +
          '<div class="fb-catalog">' + catalogHtml + '</div>' +
          '<div class="fb-side">' +
            '<div class="fb-count">' + BB.i18n.t('fb_roster_count', { n: draft.length }) + '</div>' +
            '<div class="fb-roster">' + rosterHtml + '</div>' +
            oppBoxHtml +
            '<div class="fb-actions">' + actionBtnsHtml + '</div>' +
          '</div>' +
        '</div>';

      if (isOnline) this.bindOnlineLobbyBarEvents();

      var bDocToggle = document.getElementById('fb-doctrine-toggle');
      if (bDocToggle) {
        bDocToggle.addEventListener('click', function () {
          BB.Audio.playClick();
          self.state.strictFleetRules = !strictOn;
          self.renderFleetBuilder();
        });
      }

      var bPrev = document.getElementById('fb-prev-step');
      if (bPrev) {
        bPrev.addEventListener('click', function () {
          BB.Audio.playClick();
          if (isHotseat && activeDraftSide === 'RED') {
            self.setupPlayerSide = 'BLUE';
          } else {
            self.setupStep = 1;
            self.setupPlayerSide = isOnline ? (self.state.localSide || 'BLUE') : 'BLUE';
          }
          self.renderFleetBuilder();
        });
      }

      var pushDraft = function () {
        if (isOnline && BB.OnlineClient && BB.OnlineClient.sendDraftUpdate) {
          BB.OnlineClient.sendDraftUpdate(self.state.drafts[activeDraftSide].slice());
        }
      };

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
            pushDraft();
            self.renderFleetBuilder();
          }
        });
      }
      var rems = this.dom.fleetContent.querySelectorAll('.fb-rem');
      for (var j = 0; j < rems.length; j++) {
        rems[j].addEventListener('click', function () {
          if (BB.BattleState.removeFromDraft(self.state, activeDraftSide, parseInt(this.dataset.idx, 10))) {
            BB.Audio.playClick();
            pushDraft();
            self.renderFleetBuilder();
          }
        });
      }
      document.getElementById('fb-preset').addEventListener('click', function () {
        var defList = (facObj && facObj.defaultDraft) ? facObj.defaultDraft.slice() : BB.BattleState.DEFAULT_BLUE_DRAFT.slice();
        self.state.drafts[activeDraftSide] = defList;
        BB.Audio.playClick();
        pushDraft();
        self.renderFleetBuilder();
      });

      var bNextP2 = document.getElementById('fb-next-p2');
      if (bNextP2) {
        bNextP2.addEventListener('click', function () {
          if (doctrineBlocked) return;
          BB.Audio.playDecisiveClick();
          self.setupPlayerSide = 'RED';
          self.renderFleetBuilder();
        });
      }

      var bOnlineReady = document.getElementById('fb-online-ready');
      if (bOnlineReady) {
        bOnlineReady.addEventListener('click', function () {
          if (!oppConnected || doctrineBlocked) return;
          BB.Audio.playDecisiveClick();
          if (BB.OnlineClient) BB.OnlineClient.sendFleetReady(self.state.drafts[activeDraftSide].slice());
          self.pushLog(BB.i18n.t('online_wait_fleet'));
          self.renderFleetBuilder();
        });
      }

      var bDep = document.getElementById('fb-deploy');
      if (bDep) {
        bDep.addEventListener('click', function () {
          if (doctrineBlocked) return;
          BB.BattleState.finalizeDraftsAndDeploy(self.state, 'DEPLOY');
          self.selectedShipId = self.state.shipOrder.BLUE[0];
          self.commandMode = 'DEPLOY';
          self.syncSanitizedView();
          self.renderer.flyTo(150, 260, 115.0, 0.86, false, 0.0);
          BB.Audio.playDecisiveClick();
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          self.refreshAllUI();
        });
      }
      var bQ = document.getElementById('fb-quick');
      if (bQ) {
        bQ.addEventListener('click', function () {
          if (doctrineBlocked) return;
          BB.Audio.playDecisiveClick();
          self.runBattleStartTransition(function () {
            BB.BattleState.finalizeDraftsAndDeploy(self.state, 'BATTLE');
            self.selectedShipId = self.state.shipOrder.BLUE[0];
            self.commandMode = 'ATTACK';
            self.syncSanitizedView();
            var s0 = self.state.ships[self.selectedShipId];
            if (s0) self.renderer.flyTo(s0.x, s0.z - 22, 68.0, 0.78, true, 0.0);
            if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
          });
        });
      }
      restoreScrolls();
    }
  };

  BB.UIController.prototype.wireOnlineHandlers = function () {
    var self = this;
    if (!BB.OnlineClient || !BB.OnlineClient.setHandlers) return;
    BB.OnlineClient.setHandlers({
      onRoomState: function (msg) {
        var sess = BB.OnlineClient.getSession();
        var st = (msg && msg.state) || {};
        if (sess.status === 'waiting') {
          self.onlineStatusKind = '';
          self.onlineStatusMsg = BB.i18n.t('online_connected_wait', { room: sess.roomId || '' });
        }
        if (self.state && self.state.mode === 'ONLINE' && self.state.phase === 'FLEET_BUILDER') {
          var mySide = self.state.localSide || 'BLUE';
          var oppSide = mySide === 'BLUE' ? 'RED' : 'BLUE';
          var prevMyFac = self.state.factions[mySide];
          if (st.players && st.players[oppSide] && st.players[oppSide].name) {
            self.state.playerNames = self.state.playerNames || {};
            self.state.playerNames[oppSide] = st.players[oppSide].name;
          }
          if (st.players && st.players.BLUE && st.players.BLUE.faction) {
            self.state.factions.BLUE = st.players.BLUE.faction;
          }
          if (st.players && st.players.RED && st.players.RED.faction) {
            self.state.factions.RED = st.players.RED.faction;
          }
          var newMyFac = self.state.factions[mySide];
          if (newMyFac && newMyFac !== prevMyFac) {
            var curDraft = self.state.drafts[mySide] || [];
            var hasMismatch = curDraft.some(function (vid) {
              var vDef = BB.getVariant ? BB.getVariant(vid) : null;
              return !vDef || vDef.faction !== newMyFac;
            });
            if (!curDraft.length || hasMismatch) {
              var facDef = BB.FACTIONS && BB.FACTIONS[newMyFac];
              var defDraft = (facDef && facDef.defaultDraft) ? facDef.defaultDraft.slice() : [];
              if (defDraft.length) {
                BB.BattleState.setDrafts(self.state, mySide, defDraft);
                if (BB.OnlineClient && BB.OnlineClient.sendDraftUpdate) {
                  BB.OnlineClient.sendDraftUpdate(defDraft.slice());
                }
              }
            }
          }
          if (st.mapPresetId && (st.mapPresetId !== self.state.mapPresetId || (st.mapSeed && st.mapSeed !== self.state.map.seed))) {
            BB.BattleState.setMapPreset(self.state, st.mapPresetId, st.mapSeed || self.state.map.seed);
          }
          if (st.drafts && Array.isArray(st.drafts[oppSide])) {
            BB.BattleState.setDrafts(self.state, oppSide, st.drafts[oppSide]);
          }
          self.renderFleetBuilder();
        }
        if (self.onlineOpen) self.renderOnlineModal();
      },
      onGuestJoined: function (msg) {
        var sess = BB.OnlineClient.getSession();
        var st = (msg && msg.state) || {};
        self.onlineStatusKind = 'ok';
        self.onlineStatusMsg = BB.i18n.t('online_opp_joined', { name: sess.opponentName || 'OPPONENT' });
        self.onlineOpen = false;
        if (self.dom.onlineBackdrop) self.dom.onlineBackdrop.classList.add('hidden');
        BB.Audio.playSelect();
        self.pushLog(self.onlineStatusMsg);

        if (self.state && self.state.mode === 'ONLINE' && self.state.phase === 'FLEET_BUILDER') {
          var mySide = self.state.localSide || 'BLUE';
          var oppSide = mySide === 'BLUE' ? 'RED' : 'BLUE';
          self.state.playerNames = self.state.playerNames || {};
          self.state.playerNames[oppSide] = sess.opponentName || 'OPPONENT';
          if (BB.OnlineClient.sendMapUpdate && sess.role === 'host') {
            BB.OnlineClient.sendMapUpdate(self.state.mapPresetId, self.state.map.seed);
          }
          if (BB.OnlineClient.sendDraftUpdate) {
            BB.OnlineClient.sendDraftUpdate((self.state.drafts[mySide] || []).slice());
          }
          self.refreshAllUI();
          return;
        }

        var blueFac = (st.players && st.players.BLUE && st.players.BLUE.faction) || sess.yourFaction || 'UFN';
        var redFac = (st.players && st.players.RED && st.players.RED.faction) || sess.opponentFaction || (blueFac === 'UFN' ? 'CRN' : 'UFN');
        self.initMatch(st.mapSeed || sess.mapSeed || BB.randomSeedCode(), 'ONLINE', 'FLEET_BUILDER', st.mapPresetId || sess.mapPresetId, {
          localSide: sess.yourSide || 'BLUE',
          blueFaction: blueFac,
          redFaction: redFac,
          playerNames: {
            BLUE: (st.players && st.players.BLUE && st.players.BLUE.name) || 'BLUE',
            RED: (st.players && st.players.RED && st.players.RED.name) || 'RED'
          }
        });
        self.setupStep = (sess.role === 'guest') ? 2 : 1;
        self.setupPlayerSide = sess.yourSide || 'BLUE';
        self.refreshAllUI();
      },
      onMapUpdate: function (msg) {
        if (!self.state || self.state.mode !== 'ONLINE' || !msg) return;
        if (msg.mapPresetId) {
          BB.BattleState.setMapPreset(self.state, msg.mapPresetId, msg.mapSeed || self.state.map.seed);
          self.syncSanitizedView();
          if (self.state.phase === 'FLEET_BUILDER') self.renderFleetBuilder();
        }
      },
      onDraftUpdate: function (msg) {
        if (!self.state || self.state.mode !== 'ONLINE' || !msg) return;
        var mySide = self.state.localSide || 'BLUE';
        var side = msg.side || (mySide === 'BLUE' ? 'RED' : 'BLUE');
        if (side !== mySide && Array.isArray(msg.draft)) {
          BB.BattleState.setDrafts(self.state, side, msg.draft.slice(0, 6));
        }
        if (self.state.phase === 'FLEET_BUILDER') self.renderFleetBuilder();
      },
      onOpponentStatus: function () {
        if (self.state && self.state.mode === 'ONLINE' && self.state.phase === 'FLEET_BUILDER') {
          self.renderFleetBuilder();
        }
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
        self.renderer.flyTo(150, mySide === 'RED' ? 40 : 260, 115.0, 0.86, false, 0.0);
        if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
        self.refreshAllUI();
      },
      onBattleStart: function (msg) {
        self.onlineDeploySent = false;
        self.runBattleStartTransition(function () {
          if (msg.ownPositions) {
            BB.BattleState.applyRemoteDeployPositions(self.state, msg.yourSide || self.state.localSide, msg.ownPositions);
          }
          self.state.phase = 'BATTLE';
          self.state.activeSide = 'BLUE';
          self.state.turn = 1;
          var mySide = self.state.localSide || 'BLUE';
          self.selectedShipId = (self.state.shipOrder[mySide] || [])[0];
          self.commandMode = 'ATTACK';
          self.syncSanitizedView();
          if (self.renderer && self.renderer.forceFowRefresh) self.renderer.forceFowRefresh();
        });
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
    var savedName = (BB.OnlineClient && BB.OnlineClient.getSavedPlayerName && BB.OnlineClient.getSavedPlayerName()) || '';
    var srvUrl = (BB.OnlineClient && BB.OnlineClient.getServerUrl) ? BB.OnlineClient.getServerUrl() : '';

    var fOrder = BB.FACTION_ORDER || ['UFN', 'CRN'];
    var facCardsHtml = '';
    for (var fo = 0; fo < fOrder.length; fo++) {
      var fid = fOrder[fo];
      var fDef = BB.FACTIONS && BB.FACTIONS[fid];
      var fLogo = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions && BB.ASSET_MANIFEST.images.factions[fid]) || '';
      facCardsHtml +=
        '<button type="button" data-ofac="' + fid + '" class="online-fac-card ' + fid.toLowerCase() + (this.onlineCreateFaction === fid ? ' active' : '') + '">' +
          (fLogo ? '<img class="online-fac-logo" src="' + fLogo + '" alt="' + fid + '" fetchpriority="high" decoding="async">' : '') +
          '<div>' +
            '<div class="online-fac-title">' + (fDef ? BB.i18n.t(fDef.nameKey) + ' (' + fDef.shortCode + ')' : fid) + '</div>' +
            (fDef ? '<div class="online-fac-tag">' + BB.i18n.t(fDef.taglineKey) + '</div>' : '') +
            (fDef ? '<div class="online-fac-doc">' + BB.i18n.t(fDef.doctrineKey) + '</div>' : '') +
          '</div>' +
        '</button>';
    }
    facCardsHtml +=
      '<button type="button" data-ofac="random" class="online-fac-card random-row' + (this.onlineCreateFaction === 'random' ? ' active' : '') + '">' +
        '<span>◈ ' + BB.i18n.t('online_faction_random') + ' (UFN / CRN)</span>' +
      '</button>';

    var createPane =
      '<div class="online-field-lbl">' + BB.i18n.t('online_your_faction') + '</div>' +
      '<div class="online-fac-grid">' + facCardsHtml + '</div>' +
      '<div style="margin-top:12px;">' +
        '<button id="btn-online-create" class="btn-primary" style="width:100%;padding:10px;font-size:13px;">' + BB.i18n.t('online_btn_create') + '</button>' +
      '</div>' +
      (this.onlineStatusMsg ? '<div class="online-status-msg ' + this.onlineStatusKind + '">' + this.onlineStatusMsg + '</div>' : '');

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
    if (bX) bX.addEventListener('click', function () { BB.Audio.playClick(); self.closeOnlineModal(); });
    var bC = document.getElementById('btn-online-close');
    if (bC) bC.addEventListener('click', function () { BB.Audio.playClick(); self.closeOnlineModal(); });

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

    var bCreate = document.getElementById('btn-online-create');
    if (bCreate) {
      bCreate.addEventListener('click', function () {
        BB.Audio.playDecisiveClick();
        var nameVal = (document.getElementById('online-player-name') || {}).value || 'Admiral';
        bCreate.disabled = true;
        self.onlineStatusKind = '';
        self.onlineStatusMsg = BB.i18n.t('online_waiting');
        BB.OnlineClient.createRoom({
          name: nameVal,
          faction: self.onlineCreateFaction,
          mapPresetId: (self.state && self.state.mapPresetId) || 'ARCHIPELAGO_CLASSIC',
          mapSeed: BB.randomSeedCode()
        }).then(function (s) {
          self.closeOnlineModal();
          self.initMatch(s.mapSeed, 'ONLINE', 'FLEET_BUILDER', s.mapPresetId, {
            localSide: 'BLUE',
            blueFaction: s.yourFaction,
            redFaction: s.opponentFaction,
            playerNames: { BLUE: s.name || 'BLUE', RED: 'OPPONENT' }
          });
          self.setupStep = 1;
          self.setupPlayerSide = 'BLUE';
          if (BB.OnlineClient.sendDraftUpdate) {
            BB.OnlineClient.sendDraftUpdate((self.state.drafts.BLUE || []).slice());
          }
          self.refreshAllUI();
        }).catch(function (err) {
          var code = err && err.message;
          self.onlineStatusKind = 'err';
          self.onlineStatusMsg = BB.i18n.t(code === 'room_not_found' ? 'online_err_not_found' : (code === 'room_full' ? 'online_err_full' : 'online_err_unreachable'));
          self.renderOnlineModal();
        });
      });
    }

    var bJoin = document.getElementById('btn-online-join');
    if (bJoin) {
      bJoin.addEventListener('click', function () {
        BB.Audio.playDecisiveClick();
        var nameVal = (document.getElementById('online-player-name') || {}).value || 'Commander';
        var rawCode = (document.getElementById('online-join-input') || {}).value || '';
        self.onlineJoinPrefill = rawCode;
        bJoin.disabled = true;
        BB.OnlineClient.joinRoom(rawCode, { name: nameVal }).then(function (s) {
          self.closeOnlineModal();
          self.initMatch(s.mapSeed || BB.randomSeedCode(), 'ONLINE', 'FLEET_BUILDER', s.mapPresetId, {
            localSide: 'RED',
            blueFaction: s.opponentFaction || 'UFN',
            redFaction: s.yourFaction || 'CRN',
            playerNames: { BLUE: s.opponentName || 'HOST', RED: s.name || 'RED' }
          });
          if (s.drafts && Array.isArray(s.drafts.BLUE) && s.drafts.BLUE.length) {
            BB.BattleState.setDrafts(self.state, 'BLUE', s.drafts.BLUE);
          }
          self.setupStep = 2;
          self.setupPlayerSide = 'RED';
          if (BB.OnlineClient.sendDraftUpdate) {
            BB.OnlineClient.sendDraftUpdate((self.state.drafts.RED || []).slice());
          }
          self.refreshAllUI();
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
        BB.Audio.playClick();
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
          BB.Audio.playClick();
        }
      });
    }
  };

  BB.UIController.prototype.isVictoryReadyToSilence = function () {
    if (!this.state || this.state.phase !== 'GAME_OVER') return false;
    if (this.isPlayingEnemyTurn) return false;
    if (this.pendingImpacts && this.pendingImpacts.length > 0) return false;
    if (this.renderer && this.renderer.hasActiveCombatSequence) {
      if (this.renderer.hasActiveCombatSequence()) return false;
    } else if (this.renderer && this.renderer.hasActiveSinkingShips && this.renderer.hasActiveSinkingShips()) {
      return false;
    }
    return true;
  };

  BB.UIController.prototype.presentVictoryStage = function () {
    var self = this;
    if (!this.state || this.state.phase !== 'GAME_OVER') return;
    this.victorySequenceStage = 'SHOWN';
    this.victoryMusicPlayed = true;
    var winInfo = this.getWinnerFactionInfo();

    // Start ONLY the faction victory anthem while all battle audio stays locked out
    if (BB.Audio && BB.Audio.setBgmMode) {
      if (winInfo.code === 'UFN' || winInfo.code === 'CRN') {
        BB.Audio.setBgmMode('victory_' + winInfo.code, { fadeInMs: 350 });
      } else {
        BB.Audio.setBgmMode('none');
      }
    }

    var stage = this.dom.victoryStage;
    var core = this.dom.victoryStageCore;
    if (!stage || !core) return;

    var themeCls = winInfo.code === 'UFN' ? 'vc-theme-ufn'
      : (winInfo.code === 'CRN' ? 'vc-theme-crn' : 'vc-theme-draw');

    var bannerText = (winInfo.code === 'UFN' || winInfo.code === 'CRN')
      ? BB.i18n.t('win_victory_banner', { winner: winInfo.code })
      : BB.i18n.t('win_draw');

    var winReason = this.state.victoryReason || 'ANNIHILATION';
    var winReasonKey = winReason === 'DEADLOCK_CONTROL' ? 'win_reason_deadlock'
      : (winReason === 'COMBAT_INEFFECTIVE' ? 'win_reason_ineffective'
      : (winReason === 'STRATEGIC_DOMINANCE' ? 'win_reason_dominance' : 'win_reason_annihilation'));

    var safeBanner = bannerText.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    var orbitSvg =
      '<svg class="vc-orbit-ring" viewBox="0 0 140 140" fill="none" aria-hidden="true">' +
        '<circle cx="70" cy="70" r="65" stroke="currentColor" stroke-width="1.2" stroke-dasharray="10 7" opacity="0.72"/>' +
        '<circle cx="70" cy="70" r="56" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 8" opacity="0.55"/>' +
        '<path d="M70 2 L73 10 L67 10 Z M70 138 L73 130 L67 130 Z M2 70 L10 67 L10 73 Z M138 70 L130 67 L130 73 Z" fill="currentColor" opacity="0.92"/>' +
      '</svg>';

    var emblemInner = winInfo.logoUrl
      ? '<img class="vc-crest-img" src="' + winInfo.logoUrl + '" alt="' + winInfo.code + '" fetchpriority="high" decoding="async">'
      : '<svg class="vc-crest-img" viewBox="0 0 100 100" fill="none" aria-hidden="true">' +
          '<circle cx="50" cy="50" r="36" stroke="#f7e8be" stroke-width="2.5" opacity="0.88"/>' +
          '<polygon points="50,14 58,44 86,50 58,56 50,86 42,56 14,50 42,44" fill="#e0bf72" opacity="0.9"/>' +
          '<circle cx="50" cy="50" r="6" fill="#fffdf4"/>' +
        '</svg>';

    var factionSubHtml = winInfo.isDraw
      ? ''
      : '<div class="vc-faction-name">' + winInfo.name + '</div>';

    var ruleHtmlTop = '<div class="vc-rule vc-rule-top"><span class="vc-rule-line"></span><span class="vc-rule-node"></span><span class="vc-rule-line right"></span></div>';
    var ruleHtmlBot = '<div class="vc-rule vc-rule-bot"><span class="vc-rule-line"></span><span class="vc-rule-node"></span><span class="vc-rule-line right"></span></div>';

    core.innerHTML =
      '<div class="vc-crest-wrap">' +
        orbitSvg +
        '<span class="vc-shock-ring r1"></span>' +
        '<span class="vc-shock-ring r2"></span>' +
        emblemInner +
      '</div>' +
      ruleHtmlTop +
      '<div class="vc-eyebrow">' + BB.i18n.t('win_title') + '</div>' +
      '<h2 class="vc-main-title' + (winInfo.isDraw ? ' is-draw' : '') + '" data-text="' + safeBanner + '">' + bannerText + '</h2>' +
      factionSubHtml +
      ruleHtmlBot +
      '<div class="vc-reason-badge">' + BB.i18n.t(winReasonKey) + '</div>' +
      '<div class="vc-actions">' +
        '<button id="btn-ho-review" class="vc-btn" type="button">' + BB.i18n.t('win_review_match') + '</button>' +
        '<button id="btn-ho-new" class="vc-btn vc-btn-primary" type="button">' + BB.i18n.t('win_new_match') + '</button>' +
      '</div>';

    stage.classList.remove('hidden', 'active', 'vc-theme-ufn', 'vc-theme-crn', 'vc-theme-draw');
    stage.classList.add(themeCls);
    void stage.offsetWidth;
    stage.classList.add('active');

    var btnRev = document.getElementById('btn-ho-review');
    if (btnRev) btnRev.addEventListener('click', function () { self.openMatchReview(); });
    var btnNew = document.getElementById('btn-ho-new');
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        BB.Audio.playDecisiveClick();
        self.initMatch(BB.randomSeedCode(), self.state.mode, 'MAIN_MENU');
      });
    }
  };

  BB.UIController.prototype.renderHandoffOrVictory = function () {
    var self = this;
    if (this.state && this.state.phase === 'GAME_OVER') {
      this.dom.handoffBackdrop.classList.add('hidden');
      if (this.victorySequenceStage === 'SHOWN') return;
      if (!this.isVictoryReadyToSilence()) {
        if (this.dom.victoryStage) this.dom.victoryStage.classList.add('hidden');
        return;
      }
      if (this.victorySequenceStage === 'IDLE') {
        this.victorySequenceStage = 'SILENCING';
        this.clearDeadlockTimers();
        if (this.dom.deadlockCinematic) {
          this.dom.deadlockCinematic.classList.remove('active');
          this.dom.deadlockCinematic.classList.add('hidden');
        }
        if (BB.Audio && BB.Audio.fadeOutAllBattleAudio) BB.Audio.fadeOutAllBattleAudio(550);
        else if (BB.Audio && BB.Audio.stopAllLoops) BB.Audio.stopAllLoops();
        var tReveal = setTimeout(function () {
          if (!self.state || self.state.phase !== 'GAME_OVER' || self.victorySequenceStage !== 'SILENCING') return;
          self.presentVictoryStage();
        }, 900);
        this.victoryTimers.push(tReveal);
      }
      return;
    }

    if (this.dom.victoryStage) {
      this.dom.victoryStage.classList.add('hidden');
      this.dom.victoryStage.classList.remove('active', 'vc-theme-ufn', 'vc-theme-crn', 'vc-theme-draw');
    }
    var show = this.state && !!this.state.handoffPending;
    this.dom.handoffBackdrop.classList.toggle('hidden', !show);
    if (!show) return;

    var side = this.state.handoffPending;
    this.dom.handoffContent.innerHTML =
      '<h3>' + BB.i18n.t('handoff_title') + '</h3>' +
      '<p>' + BB.i18n.t('handoff_desc', { side: side }) + '</p>' +
      '<button id="btn-ho-ready" class="btn-primary">' + BB.i18n.t('handoff_btn', { side: side }) + '</button>';
    document.getElementById('btn-ho-ready').addEventListener('click', function () {
      BB.Audio.playDecisiveClick();
      self.state.handoffPending = null;
      if (self.state.phase === 'DEPLOY') self.commandMode = 'DEPLOY';
      var first = BB.BattleState.getSideShips(self.state, side).filter(function (s) { return !s.sunk; })[0];
      if (first) {
        self.selectedShipId = first.id;
        if (self.state.phase === 'DEPLOY') {
          self.renderer.flyTo(150, side === 'RED' ? 40 : 260, 115.0, 0.86, true, 0.0);
        } else {
          self.renderer.flyTo(first.x, first.z - 22, 68.0, 0.78, true, 0.0);
        }
      }
      self.syncSanitizedView();
      self.recomputeSelectedCone();
      self.refreshAllUI();
    });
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

    // DEADLOCK PROTOCOL top-bar status pill & dramatic cinematic trigger
    var dlObj = this.state.deadlock;
    var showDlPill = this.state.phase === 'BATTLE' && !!(dlObj && dlObj.active);
    if (this.dom.deadlockHudPill) {
      this.dom.deadlockHudPill.classList.toggle('hidden', !showDlPill);
      if (showDlPill) {
        this.dom.deadlockHudPill.classList.remove('dl-blue', 'dl-contested');
        var reqT = (BB.DEADLOCK && BB.DEADLOCK.HOLD_TURNS_TO_WIN) || 3;
        if (dlObj.status === 'CONTESTED') {
          this.dom.deadlockHudPill.classList.add('dl-contested');
          this.dom.deadlockHudPill.textContent = BB.i18n.t('dl_pill_contested');
        } else if (dlObj.status === 'HOLDING_BLUE' || dlObj.status === 'HOLDING_RED') {
          var hs = dlObj.status === 'HOLDING_BLUE' ? 'BLUE' : 'RED';
          var hf = (this.state.factions && this.state.factions[hs]) || hs;
          if (hs === 'BLUE') this.dom.deadlockHudPill.classList.add('dl-blue');
          this.dom.deadlockHudPill.textContent = BB.i18n.t('dl_pill_hold', { fac: hf, cur: dlObj.holdTurns || 0, req: reqT });
        } else {
          this.dom.deadlockHudPill.textContent = BB.i18n.t('dl_pill_neutral');
        }
      }
    }
    if (showDlPill && !this.deadlockBannerPlayed && !this.isStartingBattle && !this.isPlayingEnemyTurn) {
      this.triggerDeadlockPresentation();
    }

    if (this.isPlayingEnemyTurn) {
      this.dom.phasePill.textContent = BB.i18n.t('phase_ENEMY_OBS');
    } else if (this.state.phase === 'MAIN_MENU') {
      this.dom.phasePill.textContent = 'MAIN MENU';
    } else if (this.state.phase === 'BATTLE') {
      this.dom.phasePill.textContent = BB.i18n.t('phase_BATTLE', { turn: this.state.turn, side: this.state.activeSide });
    } else if (this.state.phase === 'GAME_OVER') {
      this.dom.phasePill.textContent = BB.i18n.t('phase_GAME_OVER', { winner: this.getWinnerFactionInfo().code });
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
          var selRemMove = BB.getRemainingMoveRange ? BB.getRemainingMoveRange(sel) : (sel.hasMoved ? 0 : BB.getEffectiveSpeed(sel));
          var cmdMoveLbl = BB.i18n.t('mode_MOVE') + ((sel.moveUsed && sel.moveUsed > 0.25 && selRemMove >= 0.5) ? ' (' + BB.formatKm(selRemMove) + ')' : '');
          cHtml += '<button id="cmd-move" class="' + (this.commandMode === 'MOVE' ? 'active' : '') + '" ' + (selRemMove < 0.5 ? 'disabled' : '') + '>' + cmdMoveLbl + '</button>';
          for (var wi = 0; wi < vDef.weapons.length; wi++) {
            var wid = vDef.weapons[wi];
            var wDef = BB.WEAPONS[wid];
            var ws = sel.weaponStates[wid];
            var wLbl = BB.i18n.t(wDef.nameKey) + (ws && ws.ammo >= 0 ? ' [' + ws.ammo + ']' : '');
            if (ws && ws.ammo === 0 && ws.reloadLeft > 0) {
              wLbl += '<span class="dock-wpn-reload">' + BB.i18n.t('wpn_reload', { t: ws.reloadLeft }) + '</span>';
            }
            var isArm = this.commandMode === 'ATTACK' && sel.selectedWeaponId === wid;
            cHtml += '<button class="cmd-wpn ' + (isArm ? 'active' : '') + '" data-wid="' + wid + '" ' + (sel.hasFired || (ws && (ws.ammo === 0 || ws.cooldown > 0)) ? 'disabled' : '') + '>' + wLbl + '</button>';
          }
          if (!sel.submerged) {
            cHtml += '<button id="cmd-radar" class="' + (this.commandMode === 'RADAR' ? 'active' : '') + '" ' + (sel.hasScanned ? 'disabled' : '') + '>' + BB.i18n.t('mode_RADAR') + '</button>';
          }
          cHtml += '<button id="cmd-sonar" ' + (sel.hasScanned ? 'disabled' : '') + '>' + BB.i18n.t('act_sonar') + '</button>';
          cHtml += '<button id="cmd-emcon" class="' + (sel.emconSilent ? 'active' : '') + '">' + BB.i18n.t(sel.emconSilent ? 'act_emcon_on' : 'act_emcon_off') + '</button>';
          if (BB.CLASSES[sel.classId].canSubmerge) {
            if (sel.subForcedSurfaceTurns > 0) {
              cHtml += '<button id="cmd-sub" disabled>' + BB.i18n.t('act_resupply', { t: sel.subForcedSurfaceTurns }) + '</button>';
            } else {
              var sMax = sel.subMaxEndurance || 5;
              var sCur = sel.subEndurance !== undefined ? sel.subEndurance : sMax;
              cHtml += '<button id="cmd-sub" class="' + (sel.submerged ? 'active' : '') + '">' + BB.i18n.t(sel.submerged ? 'act_sub_down' : 'act_sub_up') + ' (' + sCur + '/' + sMax + 'T)</button>';
            }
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
            self.lastHoverCellKey = null;
            if (sr.chartedMines && sr.chartedMines.length > 0) {
              for (var cm = 0; cm < sr.chartedMines.length; cm++) {
                self.pushLog(BB.i18n.t('log_mine_charted', { coord: BB.formatCoord(sr.chartedMines[cm].x, sr.chartedMines[cm].z) }));
              }
            }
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
          if (BB.Audio.playSubmarineDive) BB.Audio.playSubmarineDive();
          else BB.Audio.playMoveEngine('SS');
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
    this.syncInteractiveLoops();
    this.tickUpdate();
  };

  BB.UIController.prototype.tickUpdate = function () {
    if (!this.renderer) return;
    var self = this;
    if (this.state && this.state.phase === 'GAME_OVER' && this.victorySequenceStage === 'IDLE' && this.isVictoryReadyToSilence()) {
      this.renderHandoffOrVictory();
    }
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
        if (this.sanitizedView && this.sanitizedView.ships && this.sanitizedView.ships[ev.shipId] && !this.sanitizedView.ships[ev.shipId].sunk) {
          this.renderer.startShipMoveAnim(ev.shipId, ev.path, ev.classId);
        }
      } else if (ev.type === 'MINE_HIT_OBSERVED') {
        if (ev.sunk) {
          if (this.renderer.triggerShipSink) {
            var sEvM = (this.state && this.state.ships && this.state.ships[ev.shipId]) || { id: ev.shipId, x: ev.x, z: ev.z, classId: ev.classId };
            this.renderer.triggerShipSink(sEvM);
          }
          BB.Audio.playSink(ev.shipId);
        } else {
          BB.Audio.playMineBlast();
        }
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
            var firstSunkId = null;
            for (var hi = 0; hi < ev.hits.length; hi++) {
              var hItem = ev.hits[hi];
              if (hItem.sunk) {
                anySunk = true;
                if (!firstSunkId) firstSunkId = hItem.targetId;
                if (self.renderer.triggerShipSink) {
                  var sObjE = (self.state && self.state.ships && self.state.ships[hItem.targetId]) || {
                    id: hItem.targetId,
                    x: hItem.x !== undefined ? hItem.x : ev.x2,
                    z: hItem.z !== undefined ? hItem.z : ev.z2
                  };
                  self.renderer.triggerShipSink(sObjE);
                }
              }
              if (self.playbackHpMasks && self.playbackHpMasks[hItem.targetId]) {
                delete self.playbackHpMasks[hItem.targetId];
              }
              if (self.renderer.spawnImpactBurst) {
                self.renderer.spawnImpactBurst(hItem.x !== undefined ? hItem.x : ev.x2, hItem.z !== undefined ? hItem.z : ev.z2, hItem.sunk ? 'SINK' : 'HIT');
              }
            }
            if (anySunk) BB.Audio.playSink(firstSunkId);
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
          if (wDef && (wDef.tier === BB.WEAPON_TIERS.MAP_WIDE || wDef.projectileKind === 'ROCKET')) BB.Audio.playMissileLaunch();
          else if (wDef && wDef.silent) BB.Audio.playTorpedo();
          else BB.Audio.playCannon(ev.weaponId, ev.attackerClassId || (self.state.ships[ev.attackerId] && self.state.ships[ev.attackerId].classId), ev.salvoCount);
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
