(function (WW) {
  'use strict';

  function el(id) {
    return document.getElementById(id);
  }

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  WW.UIController = function (renderer) {
    this.renderer = renderer;
    this.state = null;
    this.selectedSetupNation = 'USA';
    this.selectedDifficulty = WW.DIFFICULTY.NORMAL;
    this.selectedStartMode = WW.START_MODE.FLASHPOINT;

    this.selectedTile = null;
    this.selectedUnitId = null;
    this.hoveredTile = null;
    this.previewReachable = null;
    this.previewPath = [];
    this.actionMode = null; // null | { kind, unitId, buildingId, aircraftId, reachableMap, targetCoords }
    this.activeModal = null;
    this.hangarPreview = null;
    this.hangarUnitType = 'TANK';

    this.initDOM();
  };

  WW.UIController.prototype.isGameActive = function () {
    return !!(this.state && el('setup-screen').classList.contains('hidden'));
  };

  WW.UIController.prototype.isModalOpen = function () {
    return !el('modal-backdrop').classList.contains('hidden');
  };

  WW.UIController.prototype.initDOM = function () {
    var self = this;

    el('btn-start-game').addEventListener('click', function () {
      WW.Audio.playSelect();
      self.startNewCampaign();
    });

    el('btn-continue-game').addEventListener('click', function () {
      WW.Audio.playSelect();
      var loaded = WW.State.loadFromStorage();
      if (loaded) {
        self.enterGame(loaded);
      }
    });

    el('btn-open-mp-setup').addEventListener('click', function () {
      WW.Audio.playClick();
      self.openModal('MP');
    });

    if (el('btn-open-hangar-setup')) {
      el('btn-open-hangar-setup').addEventListener('click', function () {
        WW.Audio.playClick();
        self.openModal('HANGAR');
      });
    }

    el('btn-next-turn').addEventListener('click', function () {
      self.onNextTurn();
    });

    el('btn-cancel-action').addEventListener('click', function () {
      WW.Audio.playClick();
      self.clearActionMode();
    });

    el('btn-modal-close').addEventListener('click', function () {
      WW.Audio.playClick();
      self.closeModal();
    });

    el('modal-backdrop').addEventListener('click', function (e) {
      if (e.target === el('modal-backdrop')) self.closeModal();
    });

    el('btn-nav-tech').addEventListener('click', function () { self.openModal('TECH'); });
    el('btn-nav-diplo').addEventListener('click', function () { self.openModal('DIPLO'); });
    el('btn-nav-stats').addEventListener('click', function () { self.openModal('STATS'); });
    if (el('btn-nav-hangar')) {
      el('btn-nav-hangar').addEventListener('click', function () { self.openModal('HANGAR'); });
    }
    el('btn-nav-mp').addEventListener('click', function () { self.openModal('MP'); });
    el('btn-nav-settings').addEventListener('click', function () { self.openModal('SETTINGS'); });
    el('btn-nav-help').addEventListener('click', function () { self.openModal('HELP'); });
    el('btn-nav-menu').addEventListener('click', function () {
      WW.Audio.playClick();
      if (self.state) WW.State.saveToStorage(self.state);
      self.showSetupScreen();
    });

    el('btn-toggle-grid').addEventListener('click', function () { self.toggleGrid(); });
    el('btn-cycle-ascii').addEventListener('click', function () { self.cycleAsciiDensity(); });
    if (el('btn-toggle-sfx')) {
      el('btn-toggle-sfx').addEventListener('click', function () {
        WW.Audio.setEnabled(!WW.Audio.isEnabled());
        WW.Audio.playClick();
        self.refreshViewButtons();
      });
    }
    el('btn-reset-cam').addEventListener('click', function () { self.resetCameraToCapital(); });

    this.renderSetupScreen();
  };

  WW.UIController.prototype.showSetupScreen = function () {
    this.closeModal();
    el('setup-screen').classList.remove('hidden');
    el('game-hud').classList.add('hidden');
    this.renderSetupScreen();
  };

  WW.UIController.prototype.renderSetupScreen = function () {
    var self = this;
    var t = WW.i18n.t;

    el('lbl-subtitle').textContent = t('game_subtitle');
    el('lbl-setup-lang').textContent = t('setup_language');
    el('lbl-setup-nations').textContent = t('setup_choose_nation');
    el('lbl-setup-diff').textContent = t('setup_difficulty');
    el('lbl-setup-mode').textContent = t('setup_start_mode');
    el('btn-start-game').textContent = t('setup_start_btn');
    el('btn-continue-game').textContent = t('setup_continue_btn');
    el('btn-open-mp-setup').textContent = t('setup_multiplayer_btn');
    if (el('btn-open-hangar-setup')) {
      el('btn-open-hangar-setup').textContent = '[H] ' + t('btn_hangar');
    }

    if (WW.State.hasSavedGame()) {
      el('btn-continue-game').classList.remove('hidden');
    } else {
      el('btn-continue-game').classList.add('hidden');
    }

    var langBar = el('setup-lang-bar');
    langBar.innerHTML = '';
    WW.i18n.LANGS.forEach(function (lg) {
      var btn = document.createElement('button');
      btn.textContent = WW.i18n.LANG_NAMES[lg];
      if (lg === WW.i18n.getLang()) btn.classList.add('active');
      btn.addEventListener('click', function () {
        WW.Audio.playClick();
        WW.i18n.setLang(lg);
        self.renderSetupScreen();
      });
      langBar.appendChild(btn);
    });

    var grid = el('setup-nations-grid');
    grid.innerHTML = '';
    WW.PLAYABLE_IDS.forEach(function (nid) {
      var nat = WW.NATIONS[nid];
      var allies = [];
      var rivals = [];
      WW.PLAYABLE_IDS.forEach(function (other) {
        if (other === nid) return;
        var rel = WW.getInitialRelation(nid, other);
        if (rel >= 78) allies.push(other);
        else if (rel <= -55) rivals.push(other);
      });

      var card = document.createElement('div');
      card.className = 'nation-card' + (nid === self.selectedSetupNation ? ' selected' : '');
      card.innerHTML =
        '<div class="nation-card-top">' +
          '<span>[' + nat.tag + '] ' + escHtml(t('nation_' + nid)) + '</span>' +
          '<span>' + WW.formatMoney(nat.startMoney) + '</span>' +
        '</div>' +
        '<div class="nation-card-meta">' + t('capital_label') + ': ' + escHtml(nat.capital.name) + '</div>' +
        '<div class="nation-card-meta">' + t('allies_label') + ': ' + (allies.join(', ') || '—') + ' | ' + t('rivals_label') + ': ' + (rivals.join(', ') || '—') + '</div>';

      card.addEventListener('click', function () {
        WW.Audio.playSelect();
        self.selectedSetupNation = nid;
        self.renderSetupScreen();
      });
      grid.appendChild(card);
    });

    var diffPills = el('setup-diff-pills');
    diffPills.innerHTML = '';
    Object.keys(WW.DIFFICULTY).forEach(function (dk) {
      var btn = document.createElement('button');
      btn.textContent = t('diff_' + dk);
      if (dk === self.selectedDifficulty) btn.classList.add('active');
      btn.addEventListener('click', function () {
        WW.Audio.playClick();
        self.selectedDifficulty = dk;
        self.renderSetupScreen();
      });
      diffPills.appendChild(btn);
    });

    var modePills = el('setup-mode-pills');
    modePills.innerHTML = '';
    [WW.START_MODE.FLASHPOINT, WW.START_MODE.COLD_TENSION].forEach(function (mk) {
      var btn = document.createElement('button');
      btn.textContent = mk === WW.START_MODE.FLASHPOINT ? t('mode_flashpoint') : t('mode_cold_tension');
      if (mk === self.selectedStartMode) btn.classList.add('active');
      btn.addEventListener('click', function () {
        WW.Audio.playClick();
        self.selectedStartMode = mk;
        self.renderSetupScreen();
      });
      modePills.appendChild(btn);
    });
  };

  WW.UIController.prototype.startNewCampaign = function () {
    var st = WW.State.createNewGame({
      playerNationId: this.selectedSetupNation,
      difficulty: this.selectedDifficulty,
      startMode: this.selectedStartMode
    });
    this.enterGame(st);
  };

  WW.UIController.prototype.enterGame = function (state) {
    this.state = state;
    this.selectedTile = null;
    this.selectedUnitId = null;
    this.hoveredTile = null;
    this.previewReachable = null;
    this.previewPath = [];
    this.actionMode = null;

    el('setup-screen').classList.add('hidden');
    el('game-hud').classList.remove('hidden');

    this.resetCameraToCapital();
    this.refreshAllHUD();
  };

  WW.UIController.prototype.resetCameraToCapital = function () {
    if (!this.state) return;
    var p = this.state.countries[this.state.playerNationId];
    var cap = p ? p.capitalCoord : { x: 56, y: 40 };
    this.renderer.camera.yaw = 0.0;
    this.renderer.camera.pitch = 0.68;
    this.renderer.focusOnTile(cap.x, cap.y, 36, true);
  };

  WW.UIController.prototype.zoomToSelected3D = function () {
    if (!this.state) return;
    var tx = null, ty = null;
    if (this.selectedUnitId && this.state.units[this.selectedUnitId]) {
      var u = this.state.units[this.selectedUnitId];
      tx = u.x; ty = u.y;
    } else if (this.selectedTile) {
      tx = this.selectedTile.x; ty = this.selectedTile.y;
    }
    if (tx !== null) {
      WW.Audio.playSelect();
      if (this.renderer.camera.pitch > 0.72) this.renderer.camera.pitch = 0.56;
      this.renderer.focusOnTile(tx, ty, 4.5, false);
    }
  };

  WW.UIController.prototype.toggleSpin360Selected = function () {
    if (!this.selectedUnitId) return;
    WW.Audio.playClick();
    this.renderer.toggleSpin360(this.selectedUnitId);
    this.refreshInspector();
  };

  WW.UIController.prototype.clearSelection = function () {
    this.selectedUnitId = null;
    this.selectedTile = null;
    this.previewReachable = null;
    this.previewPath = [];
    this.renderer.spin360UnitId = null;
    this.refreshInspector();
  };

  WW.UIController.prototype.toggleGrid = function () {
    this.renderer.showGrid = !this.renderer.showGrid;
    WW.Audio.playClick();
    this.refreshViewButtons();
  };

  WW.UIController.prototype.cycleAsciiDensity = function () {
    var order = ['ULTRA', 'FINE', 'STANDARD', 'COARSE'];
    var idx = (order.indexOf(this.renderer.density) + 1) % order.length;
    this.renderer.density = order[idx];
    WW.Audio.playClick();
    this.refreshViewButtons();
  };

  WW.UIController.prototype.refreshViewButtons = function () {
    var t = WW.i18n.t;
    el('btn-toggle-grid').textContent = t('controls_grid') + ': ' + (this.renderer.showGrid ? 'ON' : 'OFF');
    el('btn-cycle-ascii').textContent = t('controls_ascii') + ': ' + t('ascii_' + this.renderer.density);
    if (el('btn-toggle-sfx')) {
      el('btn-toggle-sfx').textContent = t('audio_mute') + ': ' + (WW.Audio.isEnabled() ? 'ON' : 'OFF');
    }
    el('btn-reset-cam').textContent = t('controls_reset_cam');
  };

  WW.UIController.prototype.getOverlayContext = function () {
    var activeReach = (this.actionMode && this.actionMode.kind === 'MOVE')
      ? this.actionMode.reachableMap
      : this.previewReachable;

    var selU = (this.state && this.selectedUnitId) ? this.state.units[this.selectedUnitId] : null;
    var selBldg = (this.state && !selU && this.selectedTile)
      ? WW.State.getBuildingAt(this.state, this.selectedTile.x, this.selectedTile.y)
      : null;

    var rangeRings = (this.state && (selU || selBldg))
      ? WW.Combat.getRangeProfiles(this.state, selU, selBldg)
      : [];

    var autoAttackTargets = null;
    if (this.state && selU && selU.owner === this.state.playerNationId && !this.actionMode && !selU.hasAttacked) {
      autoAttackTargets = WW.Combat.getAttackableTargets(this.state, selU).map(function (tgt) {
        return { x: tgt.x, y: tgt.y };
      });
    }

    var hoverAttackArc = null;
    if (this.state && this.hoveredTile) {
      var h = this.hoveredTile;
      if (this.actionMode && (this.actionMode.kind === 'CRUISE' || this.actionMode.kind === 'NUKE')) {
        var mode = this.actionMode;
        var sx = mode.sx !== undefined ? mode.sx : (selU ? selU.x : h.x);
        var sy = mode.sy !== undefined ? mode.sy : (selU ? selU.y : h.y);
        var rng = mode.range || 18;
        if (rng >= 900 || WW.euclidDist(sx, sy, h.x, h.y) <= rng + 0.35) {
          hoverAttackArc = { x1: sx, y1: sy, x2: h.x, y2: h.y, isCruise: mode.kind === 'CRUISE', isNuke: mode.kind === 'NUKE' };
        }
      } else if (selU && selU.owner === this.state.playerNationId) {
        var checkTgts = (this.actionMode && this.actionMode.kind === 'ATTACK')
          ? this.actionMode.targetCoords
          : autoAttackTargets;
        if (checkTgts) {
          for (var i = 0; i < checkTgts.length; i++) {
            if (checkTgts[i].x === h.x && checkTgts[i].y === h.y) {
              hoverAttackArc = { x1: selU.x, y1: selU.y, x2: h.x, y2: h.y, isAttack: true };
              break;
            }
          }
        }
      }
    }

    return {
      selectedTile: this.selectedTile,
      selectedUnitId: this.selectedUnitId,
      hoveredTile: this.hoveredTile,
      reachableMap: activeReach,
      previewPath: hoverAttackArc ? [] : this.previewPath,
      targetCoords: this.actionMode ? this.actionMode.targetCoords : null,
      rangeRings: rangeRings,
      autoAttackTargets: autoAttackTargets,
      hoverAttackArc: hoverAttackArc,
      spin360: !!(this.selectedUnitId && this.renderer.spin360UnitId === this.selectedUnitId)
    };
  };

  WW.UIController.prototype.clearActionMode = function () {
    this.actionMode = null;
    this.previewPath = [];
    el('action-banner').classList.add('hidden');
    this.recomputeSelectionReach();
    this.refreshInspector();
  };

  WW.UIController.prototype.setActionMode = function (modeObj, bannerText) {
    this.actionMode = modeObj;
    el('action-banner-text').textContent = bannerText;
    el('btn-cancel-action').textContent = WW.i18n.t('btn_cancel');
    el('action-banner').classList.remove('hidden');
  };

  WW.UIController.prototype.recomputeSelectionReach = function () {
    this.previewReachable = null;
    if (!this.state || !this.selectedUnitId) return;
    var u = this.state.units[this.selectedUnitId];
    if (u && u.owner === this.state.playerNationId && u.moveLeft > 0) {
      this.previewReachable = WW.Combat.getReachableTiles(this.state, u);
    }
  };

  WW.UIController.prototype.refreshAllHUD = function () {
    if (!this.state) return;
    var t = WW.i18n.t;
    var st = this.state;
    var pCountry = st.countries[st.playerNationId];
    var budget = WW.Economy.recalcCountryBudget(st, st.playerNationId);

    el('hud-date').textContent = WW.formatDate(st.year, st.month);
    el('hud-turn').textContent = '// ' + t('turn_label') + ' ' + String(st.turn).padStart(3, '0');
    el('lbl-hud-money').textContent = t('money_label');
    el('hud-money').textContent = WW.formatMoney(pCountry.money);
    var sign = budget.net >= 0 ? '+' : '';
    el('hud-income').textContent = '(' + sign + WW.formatMoney(budget.net) + '/mo)';
    el('hud-money-wrap').title = t('income_breakdown', {
      tax: WW.formatMoney(budget.tax),
      upkeep: WW.formatMoney(budget.upkeep)
    });
    el('hud-nation').textContent = '[' + WW.NATIONS[st.playerNationId].tag + '] ' + t('nation_' + st.playerNationId).toUpperCase();

    el('btn-nav-tech').textContent = '[T] ' + t('btn_tech');
    el('btn-nav-diplo').textContent = '[P] ' + t('btn_diplomacy');
    el('btn-nav-stats').textContent = '[I] ' + t('btn_stats');
    if (el('btn-nav-hangar')) el('btn-nav-hangar').textContent = '[H] ' + t('btn_hangar');
    el('btn-nav-mp').textContent = '[M] ' + t('btn_multiplayer');
    el('btn-nav-settings').textContent = '[O] ' + t('btn_settings');
    el('btn-nav-help').textContent = '[?] ' + t('btn_help');
    el('btn-nav-menu').textContent = t('btn_menu');
    el('btn-next-turn').textContent = t('btn_next_turn');

    el('lbl-inspector-title').textContent = '┌─ ' + t('inspector_title') + ' ─┐';
    el('lbl-wire-title').textContent = '┌─ ' + t('wire_title') + ' ─┐';

    this.recomputeSelectionReach();
    this.refreshViewButtons();
    this.refreshInspector();
    this.refreshWire();

    if (st.status !== 'PLAYING' && !this.activeModal) {
      this.openModal('ENDGAME');
    }
  };

  WW.UIController.prototype.refreshWire = function () {
    var list = el('wire-list');
    list.innerHTML = '';
    var logs = this.state.combatLog || [];
    for (var i = 0; i < Math.min(14, logs.length); i++) {
      var item = logs[i];
      var div = document.createElement('div');
      div.className = 'wire-item ' + (item.kind || '');
      div.textContent = '[' + item.date + '] ' + WW.i18n.t(item.key, item.params);
      list.appendChild(div);
    }
  };

  WW.UIController.prototype.onNextTurn = function () {
    if (!this.state || this.state.status !== 'PLAYING') return;
    this.clearActionMode();
    var pId = this.state.playerNationId;
    var beforeUnits = WW.State.countCountryUnits(this.state, pId);
    WW.Audio.playTurn();
    WW.ActionDispatcher.dispatch(this.state, { type: 'END_TURN' });
    var afterUnits = WW.State.countCountryUnits(this.state, pId);
    if (afterUnits < beforeUnits) {
      setTimeout(function () { WW.Audio.playUnitLost('land'); }, 220);
    }
    this.previewPath = [];
    this.refreshAllHUD();
  };

  WW.UIController.prototype.onTileHovered = function (tile) {
    this.hoveredTile = tile;
    if (!this.state || !tile || !this.selectedUnitId) {
      this.previewPath = [];
      return;
    }
    var u = this.state.units[this.selectedUnitId];
    if (!u || u.owner !== this.state.playerNationId) {
      this.previewPath = [];
      return;
    }

    if (this.actionMode && (this.actionMode.kind === 'CRUISE' || this.actionMode.kind === 'NUKE' || this.actionMode.kind === 'ATTACK')) {
      this.previewPath = [];
      return;
    }

    // If hovering a valid hostile target in attack range, show attack arc rather than move arrow
    if (!this.actionMode && !u.hasAttacked) {
      var tgts = WW.Combat.getAttackableTargets(this.state, u);
      for (var ti = 0; ti < tgts.length; ti++) {
        if (tgts[ti].x === tile.x && tgts[ti].y === tile.y) {
          this.previewPath = [];
          return;
        }
      }
    }

    var reachMap = (this.actionMode && this.actionMode.kind === 'MOVE')
      ? this.actionMode.reachableMap
      : (!this.actionMode ? this.previewReachable : null);

    if (!reachMap) {
      this.previewPath = [];
      return;
    }
    var key = tile.y * WW.GRID_W + tile.x;
    if (reachMap[key]) {
      this.previewPath = WW.Combat.getPathTo(reachMap, u.x, u.y, tile.x, tile.y);
    } else {
      this.previewPath = [];
    }
  };

  WW.UIController.prototype.executeUnitMove = function (unitId, tile) {
    var st = this.state;
    var unitBefore = st.units[unitId];
    var unitType = unitBefore ? unitBefore.type : 'INFANTRY';
    var res = WW.ActionDispatcher.dispatch(st, {
      type: 'MOVE',
      unitId: unitId,
      tx: tile.x,
      ty: tile.y
    });
    if (res.ok) {
      WW.Audio.playUnitMove(unitType);
      if (res.captured) {
        setTimeout(function () { WW.Audio.playCapture(); }, 180);
      }
      if (res.path && this.renderer.startMoveAnimation) {
        this.renderer.startMoveAnimation(unitId, res.path);
      }
      this.selectedTile = tile;
      this.selectedUnitId = st.units[unitId] ? unitId : null;
      this.previewPath = [];
      this.clearActionMode();
      this.refreshAllHUD();
      return true;
    }
    return false;
  };

  WW.UIController.prototype.executeUnitAttack = function (unitId, tile) {
    var resAtk = WW.ActionDispatcher.dispatch(this.state, {
      type: 'ATTACK',
      unitId: unitId,
      tx: tile.x,
      ty: tile.y
    });
    if (resAtk.ok) {
      WW.Audio.playUnitFire(resAtk.attackerType);
      if (resAtk.targetDestroyed) {
        setTimeout(function () { WW.Audio.playUnitKill(resAtk.targetDomain); }, 180);
      }
      if (resAtk.attackerDestroyed) {
        setTimeout(function () { WW.Audio.playUnitLost(resAtk.attackerDomain); }, 300);
        if (this.selectedUnitId === unitId) this.selectedUnitId = null;
      }
      this.clearActionMode();
      this.refreshAllHUD();
      return true;
    }
    return false;
  };

  // RIGHT CLICK = Order Move, Attack, Airdrop, Cruise Missile, or Nuclear Strike
  WW.UIController.prototype.onTileRightClicked = function (tile) {
    if (!this.state || !tile) return;
    var st = this.state;

    // 1. Active explicit action mode
    if (this.actionMode) {
      var mode = this.actionMode;
      if (mode.kind === 'MOVE') {
        var key = tile.y * WW.GRID_W + tile.x;
        if (mode.reachableMap && mode.reachableMap[key]) {
          if (this.executeUnitMove(mode.unitId, tile)) return;
        }
      } else if (mode.kind === 'ATTACK') {
        if (this.executeUnitAttack(mode.unitId, tile)) return;
      } else if (mode.kind === 'AIRDROP') {
        var resDrop = WW.ActionDispatcher.dispatch(st, {
          type: 'AIRDROP',
          transportId: mode.unitId,
          tx: tile.x,
          ty: tile.y
        });
        if (resDrop.ok) {
          WW.Audio.playUnitMove('TRANSPORT_PLANE');
          WW.Audio.playCapture();
          this.clearActionMode();
          this.refreshAllHUD();
          return;
        }
      } else if (mode.kind === 'CRUISE') {
        var resCr = WW.ActionDispatcher.dispatch(st, {
          type: 'CRUISE_MISSILE',
          unitId: mode.unitId,
          tx: tile.x,
          ty: tile.y
        });
        if (resCr.ok) {
          WW.Audio.playUnitFire('CRUISE_MISSILE');
          this.clearActionMode();
          this.refreshAllHUD();
          return;
        }
      } else if (mode.kind === 'NUKE') {
        var resNuke = WW.ActionDispatcher.dispatch(st, {
          type: 'LAUNCH_NUKE',
          sourceKind: mode.sourceKind,
          sourceId: mode.sourceId,
          tx: tile.x,
          ty: tile.y
        });
        if (resNuke.ok) {
          WW.Audio.playNuke();
          this.clearActionMode();
          this.refreshAllHUD();
          return;
        }
      } else if (mode.kind === 'CARRIER_LAUNCH') {
        var resCL = WW.ActionDispatcher.dispatch(st, {
          type: 'CARRIER_LAUNCH',
          carrierId: mode.carrierId,
          aircraftId: mode.aircraftId,
          tx: tile.x,
          ty: tile.y
        });
        if (resCL.ok) {
          WW.Audio.playUnitMove('FIGHTER');
          this.selectedTile = tile;
          this.selectedUnitId = resCL.unit.id;
          this.clearActionMode();
          this.refreshAllHUD();
          return;
        }
      }
      this.clearActionMode();
      return;
    }

    // 2. Direct contextual Right-Click Attack or Move for selected friendly unit
    if (!this.selectedUnitId) return;
    var selU = st.units[this.selectedUnitId];
    if (!selU || selU.owner !== st.playerNationId) return;

    if (!selU.hasAttacked) {
      var tgts = WW.Combat.getAttackableTargets(st, selU);
      for (var i = 0; i < tgts.length; i++) {
        if (tgts[i].x === tile.x && tgts[i].y === tile.y) {
          if (this.executeUnitAttack(selU.id, tile)) return;
        }
      }
    }

    var rKey = tile.y * WW.GRID_W + tile.x;
    if (this.previewReachable && this.previewReachable[rKey]) {
      this.executeUnitMove(this.selectedUnitId, tile);
    }
  };

  // LEFT CLICK = Strictly Select Units, Buildings, or Tiles ONLY
  WW.UIController.prototype.onTileClicked = function (tile) {
    if (!this.state || !tile) return;
    var st = this.state;

    if (this.actionMode) {
      this.clearActionMode();
    }

    WW.Audio.playSelect();
    this.selectedTile = tile;
    this.previewPath = [];
    var clickedOcc = WW.State.getUnitAt(st, tile.x, tile.y);
    if (clickedOcc && (!WW.UNITS[clickedOcc.type].stealth || WW.Combat.isSubmarineVisibleTo(st, clickedOcc, st.playerNationId))) {
      this.selectedUnitId = clickedOcc.id;
    } else {
      this.selectedUnitId = null;
    }
    this.recomputeSelectionReach();
    this.refreshInspector();
  };

  WW.UIController.prototype.refreshInspector = function () {
    var self = this;
    var t = WW.i18n.t;
    var body = el('inspector-body');
    var tile = this.selectedTile;

    if (!tile) {
      el('inspector-coord').textContent = '--';
      body.innerHTML = '<div style="color:#aaaaaa;font-size:11.5px;">' + escHtml(t('inspector_empty')) + '</div>';
      return;
    }

    var st = this.state;
    var pId = st.playerNationId;
    el('inspector-coord').textContent = tile.coord;

    var ownerLabel = tile.owner ? ('[' + WW.NATIONS[tile.owner].tag + '] ' + t('nation_' + tile.owner)) : t('tile_unclaimed');
    var bldg = WW.State.getBuildingAt(st, tile.x, tile.y);
    var unit = WW.State.getUnitAt(st, tile.x, tile.y);
    if (unit && WW.UNITS[unit.type].stealth && !WW.Combat.isSubmarineVisibleTo(st, unit, pId)) {
      unit = null;
    }

    var html = '<div class="inspector-grid">' +
      '<span class="k">' + t('tile_coord') + '</span><span class="v">' + tile.coord + ' (' + tile.x + ',' + tile.y + ')</span>' +
      '<span class="k">' + t('tile_owner') + '</span><span class="v">' + escHtml(ownerLabel) + '</span>' +
      (tile.regionName ? '<span class="k">' + t('tile_region') + '</span><span class="v">' + escHtml(tile.regionName.toUpperCase()) + '</span>' : '') +
      '<span class="k">' + t('tile_terrain') + '</span><span class="v">' + t('terrain_' + tile.terrain) + '</span>';

    if (tile.isCoastal) {
      html += '<span class="k">SECTOR</span><span class="v">' + t('tile_coastal') + '</span>';
    }
    if (tile.isLand && tile.owner !== pId) {
      html += '<span class="k">TRANSIT</span><span class="v">' + t('tile_neutral_penalty') + '</span>';
    }
    html += '</div>';

    if (bldg) {
      var bDef = WW.BUILDINGS[bldg.type];
      var inc = WW.Economy.getCityMonthlyIncome(st, bldg);
      html += '<div class="inspector-subbox">' +
        '<div style="font-weight:700;">' + (bldg.isCapital ? '★ ' : '') + escHtml(bldg.name) + ' [' + bDef.code + (bldg.type === 'CITY' ? ' L' + bldg.level : '') + ']</div>' +
        '<div class="inspector-grid" style="margin-top:4px;">' +
        '<span class="k">HP</span><span class="v">' + bldg.hp + ' / ' + bldg.maxHp + '</span>' +
        (bldg.type === 'CITY' ? '<span class="k">POP // TAX</span><span class="v">' + bldg.population + 'M // +' + WW.formatMoney(inc) + '/mo</span>' : '') +
        (bldg.type === 'NUCLEAR_SILO' ? '<span class="k">WARHEADS</span><span class="v">' + bldg.nukes + ' / ' + bDef.nukeCapacity + '</span>' : '') +
        '</div>' +
        '<div class="action-btn-grid" id="bldg-actions"></div>' +
      '</div>';
    } else if (tile.isLand && tile.owner === pId) {
      html += '<div class="inspector-subbox"><div class="action-btn-grid" id="tile-build-actions"></div></div>';
    }

    if (unit) {
      var uDef = WW.UNITS[unit.type];
      var curVis = this.renderer.unitVisuals && this.renderer.unitVisuals[unit.id];
      var degVal = curVis ? Math.round(((curVis.yaw * 180 / Math.PI) % 360 + 360) % 360) : 0;
      html += '<div class="inspector-subbox">' +
        '<div style="font-weight:700;">[' + WW.NATIONS[unit.owner].tag + '] ' + escHtml(t('unit_' + unit.type)) + (unit.embarked ? ' (SEA TRANSPORT)' : '') + '</div>' +
        '<div class="inspector-grid" style="margin-top:4px;">' +
        '<span class="k">HP // ATK // DEF</span><span class="v">' + unit.hp + '/' + unit.maxHp + ' // ' + uDef.atk + ' // ' + uDef.def + '</span>' +
        '<span class="k">MOVE // RANGE</span><span class="v">' + unit.moveLeft + '/' + unit.maxMove + ' // ' + WW.Combat.getEffectiveRange(st, unit) + '</span>' +
        (unit.type === 'CARRIER' ? '<span class="k">AIR WING</span><span class="v">' + unit.embarkedAircraft.length + ' / ' + unit.aircraftCapacity + '</span>' : '') +
        (unit.type === 'TRANSPORT_PLANE' ? '<span class="k">CARGO</span><span class="v">' + (unit.cargoUnit ? t('unit_' + unit.cargoUnit.type) : 'EMPTY') + '</span>' : '') +
        (unit.nukes > 0 ? '<span class="k">WARHEAD</span><span class="v">NUCLEAR READY (' + unit.nukes + ')</span>' : '') +
        '</div>' +
        '<div class="angle-slider-row">' +
          '<button id="btn-zoom-3d-unit">' + t('btn_zoom_3d') + '</button>' +
          '<button id="btn-spin-360-unit" class="' + (this.renderer.spin360UnitId === unit.id ? 'active' : '') + '">' + t('btn_spin_360') + '</button>' +
        '</div>' +
        '<div class="angle-slider-row">' +
          '<span>360°</span>' +
          '<input type="range" id="slider-unit-angle" min="0" max="360" value="' + degVal + '">' +
          '<span id="lbl-unit-angle">' + degVal + '°</span>' +
        '</div>' +
        '<div class="action-btn-grid" id="unit-actions"></div>' +
      '</div>';
    }

    body.innerHTML = html;

    if (!bldg && tile.isLand && tile.owner === pId) {
      var buildWrap = el('tile-build-actions');
      var buildBtn = document.createElement('button');
      buildBtn.textContent = '+ ' + t('btn_build');
      buildBtn.addEventListener('click', function () {
        WW.Audio.playClick();
        self.openModal('BUILD');
      });
      buildWrap.appendChild(buildBtn);
    }

    if (bldg && bldg.owner === pId) {
      var ba = el('bldg-actions');
      if (bldg.type === 'CITY') {
        var upCost = WW.Economy.getCityUpgradeCost(st, bldg);
        if (upCost !== null) {
          var upBtn = document.createElement('button');
          upBtn.textContent = t('btn_upgrade_city') + ' (' + WW.formatMoney(upCost) + ')';
          upBtn.disabled = st.countries[pId].money < upCost;
          upBtn.addEventListener('click', function () {
            var r = WW.ActionDispatcher.dispatch(st, { type: 'UPGRADE_CITY', buildingId: bldg.id });
            if (r.ok) { WW.Audio.playBuild(); self.refreshAllHUD(); }
          });
          ba.appendChild(upBtn);
        }
      }
      var bDef2 = WW.BUILDINGS[bldg.type];
      if (bDef2.recruits && bDef2.recruits.length > 0 && !bldg.recruitedThisTurn) {
        var recBtn = document.createElement('button');
        recBtn.textContent = t('btn_recruit');
        recBtn.addEventListener('click', function () {
          WW.Audio.playClick();
          self.openModal('RECRUIT', { buildingId: bldg.id });
        });
        ba.appendChild(recBtn);
      }
      if (bldg.type === 'NUCLEAR_SILO') {
        if (bldg.nukes < bDef2.nukeCapacity) {
          var armBtn = document.createElement('button');
          armBtn.textContent = t('btn_arm_nuke') + ' ($750)';
          armBtn.disabled = st.countries[pId].money < 750;
          armBtn.addEventListener('click', function () {
            var r = WW.ActionDispatcher.dispatch(st, { type: 'ARM_NUKE', sourceKind: 'BUILDING', sourceId: bldg.id });
            if (r.ok) { WW.Audio.playBuild(); self.refreshAllHUD(); }
          });
          ba.appendChild(armBtn);
        }
        if (bldg.nukes > 0) {
          var lnBtn = document.createElement('button');
          lnBtn.textContent = t('btn_launch_nuke');
          lnBtn.addEventListener('click', function () {
            WW.Audio.playSelect();
            self.enterNukeTargeting('BUILDING', bldg.id, bldg.x, bldg.y,
              WW.Economy.hasTech(st, pId, 'ICBM_GUIDANCE') ? 999 : bDef2.nukeRange);
          });
          ba.appendChild(lnBtn);
        }
      }
    }

    // Bind 3D Zoom / 360 Spin / Angle Slider for ANY visible unit
    if (unit) {
      el('btn-zoom-3d-unit').addEventListener('click', function () {
        self.selectedUnitId = unit.id;
        self.zoomToSelected3D();
      });
      el('btn-spin-360-unit').addEventListener('click', function () {
        self.selectedUnitId = unit.id;
        self.toggleSpin360Selected();
      });
      el('slider-unit-angle').addEventListener('input', function (ev) {
        var deg = Number(ev.target.value);
        el('lbl-unit-angle').textContent = deg + '°';
        self.renderer.setUnitAngleDeg(unit.id, deg);
        unit.heading = (deg * Math.PI) / 180;
      });
    }

    // Bind Owned Tactical Actions
    if (unit && unit.owner === pId) {
      var ua = el('unit-actions');
      var reach = WW.Combat.getReachableTiles(st, unit);
      var reachCount = Object.keys(reach).length;
      if (reachCount > 0) {
        var mvBtn = document.createElement('button');
        mvBtn.textContent = t('btn_move') + ' (' + unit.moveLeft + ')';
        mvBtn.addEventListener('click', function () {
          WW.Audio.playClick();
          self.setActionMode({
            kind: 'MOVE',
            unitId: unit.id,
            reachableMap: reach
          }, t('action_mode_move', { count: reachCount }));
        });
        ua.appendChild(mvBtn);
      }

      var targets = WW.Combat.getAttackableTargets(st, unit);
      if (targets.length > 0) {
        var atkBtn = document.createElement('button');
        atkBtn.textContent = t('btn_attack') + ' (' + targets.length + ')';
        atkBtn.addEventListener('click', function () {
          WW.Audio.playClick();
          self.setActionMode({
            kind: 'ATTACK',
            unitId: unit.id,
            targetCoords: targets.map(function (x) { return { x: x.x, y: x.y }; })
          }, t('action_mode_attack'));
        });
        ua.appendChild(atkBtn);
      }

      if (unit.type === 'CARRIER') {
        var cvBtn = document.createElement('button');
        cvBtn.textContent = t('btn_carrier_deck');
        cvBtn.addEventListener('click', function () {
          WW.Audio.playClick();
          self.openModal('CARRIER', { carrierId: unit.id });
        });
        ua.appendChild(cvBtn);
      }

      if (unit.type === 'TRANSPORT_PLANE') {
        if (!unit.cargoUnit) {
          var ldBtn = document.createElement('button');
          ldBtn.textContent = t('btn_load_unit');
          ldBtn.addEventListener('click', function () {
            var r = WW.ActionDispatcher.dispatch(st, { type: 'TRANSPORT_LOAD', transportId: unit.id });
            if (r.ok) { WW.Audio.playBuild(); self.refreshAllHUD(); }
          });
          ua.appendChild(ldBtn);
        } else {
          var drpBtn = document.createElement('button');
          drpBtn.textContent = t('btn_airdrop');
          drpBtn.addEventListener('click', function () {
            WW.Audio.playSelect();
            var dropZones = [];
            for (var dy = -4; dy <= 4; dy++) {
              for (var dx = -4; dx <= 4; dx++) {
                if (Math.hypot(dx, dy) > 4.35) continue;
                var ny = unit.y + dy;
                if (!WW.inBoundsY(ny)) continue;
                var nx = WW.wrapX(unit.x + dx);
                var zt = st.tiles[ny * WW.GRID_W + nx];
                if (zt.isLand && !WW.State.getUnitAt(st, nx, ny)) dropZones.push({ x: nx, y: ny });
              }
            }
            self.setActionMode({
              kind: 'AIRDROP',
              unitId: unit.id,
              targetCoords: dropZones
            }, t('action_mode_airdrop'));
          });
          ua.appendChild(drpBtn);
        }
      }

      var uDefObj = WW.UNITS[unit.type];
      if (uDefObj.canCarryCruise && WW.Economy.hasTech(st, pId, 'CRUISE_MISSILES') && unit.cruiseCooldown === 0) {
        var cmBtn = document.createElement('button');
        cmBtn.textContent = t('btn_cruise_missile') + ' ($180)';
        cmBtn.disabled = st.countries[pId].money < 180;
        cmBtn.addEventListener('click', function () {
          WW.Audio.playSelect();
          self.setActionMode({
            kind: 'CRUISE',
            unitId: unit.id,
            sx: unit.x,
            sy: unit.y,
            range: uDefObj.cruiseRange || 18,
            targetCoords: []
          }, t('action_mode_cruise'));
        });
        ua.appendChild(cmBtn);
      }

      if (uDefObj.canCarryNuke && WW.Economy.hasTech(st, pId, 'NUCLEAR_WEAPONS')) {
        if (unit.nukes === 0) {
          var anBtn = document.createElement('button');
          anBtn.textContent = t('btn_arm_nuke') + ' ($750)';
          anBtn.disabled = st.countries[pId].money < 750;
          anBtn.addEventListener('click', function () {
            var r = WW.ActionDispatcher.dispatch(st, { type: 'ARM_NUKE', sourceKind: 'UNIT', sourceId: unit.id });
            if (r.ok) { WW.Audio.playBuild(); self.refreshAllHUD(); }
          });
          ua.appendChild(anBtn);
        } else {
          var lnUBtn = document.createElement('button');
          lnUBtn.textContent = t('btn_launch_nuke');
          lnUBtn.addEventListener('click', function () {
            WW.Audio.playSelect();
            var hasICBM = WW.Economy.hasTech(st, pId, 'ICBM_GUIDANCE');
            var nRng = uDefObj.nukeRange || 12;
            if (hasICBM && unit.type === 'SUBMARINE') nRng = 62;
            if (hasICBM && unit.type === 'MOBILE_MISSILE') nRng = 54;
            self.enterNukeTargeting('UNIT', unit.id, unit.x, unit.y, nRng);
          });
          ua.appendChild(lnUBtn);
        }
      }
    }
  };

  WW.UIController.prototype.enterNukeTargeting = function (sourceKind, sourceId, sx, sy, range) {
    this.setActionMode({
      kind: 'NUKE',
      sourceKind: sourceKind,
      sourceId: sourceId,
      sx: sx,
      sy: sy,
      range: range,
      targetCoords: []
    }, WW.i18n.t('action_mode_nuke'));
  };

  WW.UIController.prototype.closeModal = function () {
    el('modal-backdrop').classList.add('hidden');
    if (this.hangarPreview && this.hangarPreview.dispose) {
      this.hangarPreview.dispose();
    }
    this.hangarPreview = null;
    this.activeModal = null;
  };

  WW.UIController.prototype.openModal = function (kind, data) {
    var self = this;
    var t = WW.i18n.t;
    var st = this.state;
    this.activeModal = kind;
    var titleEl = el('modal-title');
    var content = el('modal-content');
    el('btn-modal-close').textContent = t('btn_close');
    content.innerHTML = '';

    if (kind === 'BUILD' && st && this.selectedTile) {
      titleEl.textContent = t('modal_build_title') + ' [' + this.selectedTile.coord + ']';
      var list = document.createElement('div');
      list.className = 'card-list';
      WW.BUILDABLE_ORDER.forEach(function (bt) {
        var bDef = WW.BUILDINGS[bt];
        var chk = WW.Economy.canBuildAt(st, st.playerNationId, self.selectedTile.x, self.selectedTile.y, bt);
        var cost = chk.cost || Math.round(bDef.cost * WW.Economy.getBuildCostMultiplier(st, st.playerNationId));
        var card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML =
          '<div class="item-card-title"><span>[' + bDef.code + '] ' + escHtml(t('bldg_' + bt)) + '</span><span>' + WW.formatMoney(cost) + '</span></div>' +
          '<div class="item-card-desc">' +
            (bDef.requiresCoastal ? 'COASTAL ONLY | ' : '') +
            (bDef.requiresTech ? t('tech_requires') + ': ' + t('tech_' + bDef.requiresTech) + ' | ' : '') +
            (bDef.baseIncome > 0 ? '+' + WW.formatMoney(bDef.baseIncome) + '/mo base' : 'MILITARY / STRATEGIC FACILITY') +
          '</div>';
        var btn = document.createElement('button');
        btn.textContent = chk.ok ? t('btn_build') : chk.reason;
        btn.disabled = !chk.ok;
        btn.addEventListener('click', function () {
          var res = WW.ActionDispatcher.dispatch(st, {
            type: 'BUILD',
            tx: self.selectedTile.x,
            ty: self.selectedTile.y,
            buildingType: bt
          });
          if (res.ok) {
            WW.Audio.playBuild();
            self.closeModal();
            self.refreshAllHUD();
          }
        });
        card.appendChild(btn);
        list.appendChild(card);
      });
      content.appendChild(list);
    } else if (kind === 'RECRUIT' && st && data && data.buildingId) {
      var bldg = st.buildings[data.buildingId];
      var bDefR = WW.BUILDINGS[bldg.type];
      titleEl.textContent = t('modal_recruit_title') + ' // ' + bldg.name;
      var rlist = document.createElement('div');
      rlist.className = 'card-list';
      bDefR.recruits.forEach(function (ut) {
        var uDef = WW.UNITS[ut];
        var card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML =
          '<div class="item-card-title"><span>[' + uDef.code + '] ' + escHtml(t('unit_' + ut)) + '</span><span>' + WW.formatMoney(uDef.cost) + '</span></div>' +
          '<div class="item-card-desc">HP ' + uDef.maxHp + ' | ATK ' + uDef.atk + ' | DEF ' + uDef.def + ' | MV ' + uDef.move + ' | RNG ' + uDef.range + '</div>';
        var btn = document.createElement('button');
        btn.textContent = t('btn_recruit');
        btn.disabled = st.countries[st.playerNationId].money < uDef.cost;
        btn.addEventListener('click', function () {
          var res = WW.ActionDispatcher.dispatch(st, {
            type: 'RECRUIT',
            buildingId: bldg.id,
            unitType: ut
          });
          if (res.ok) {
            WW.Audio.playBuild();
            self.closeModal();
            self.refreshAllHUD();
          }
        });
        card.appendChild(btn);
        rlist.appendChild(card);
      });
      content.appendChild(rlist);
    } else if (kind === 'CARRIER' && st && data && data.carrierId) {
      var cv = st.units[data.carrierId];
      titleEl.textContent = t('modal_carrier_title');
      var info = document.createElement('div');
      info.innerHTML = '<strong>' + t('carrier_slots', { used: cv.embarkedAircraft.length, max: cv.aircraftCapacity }) + '</strong>';
      content.appendChild(info);

      var equipRow = document.createElement('div');
      equipRow.style.display = 'flex';
      equipRow.style.gap = '8px';
      ['FIGHTER', 'BOMBER'].forEach(function (at) {
        var ad = WW.UNITS[at];
        var eb = document.createElement('button');
        eb.textContent = (at === 'FIGHTER' ? t('carrier_equip_ftr') : t('carrier_equip_bmb')) + ' (' + WW.formatMoney(ad.cost) + ')';
        eb.disabled = cv.embarkedAircraft.length >= cv.aircraftCapacity || st.countries[st.playerNationId].money < ad.cost;
        eb.addEventListener('click', function () {
          var r = WW.ActionDispatcher.dispatch(st, { type: 'CARRIER_EQUIP', carrierId: cv.id, unitType: at });
          if (r.ok) { WW.Audio.playBuild(); self.openModal('CARRIER', { carrierId: cv.id }); self.refreshAllHUD(); }
        });
        equipRow.appendChild(eb);
      });
      content.appendChild(equipRow);

      var deckList = document.createElement('div');
      deckList.className = 'card-list';
      cv.embarkedAircraft.forEach(function (af) {
        var card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = '<div class="item-card-title"><span>' + escHtml(t('unit_' + af.type)) + '</span><span>HP ' + af.hp + '/' + af.maxHp + '</span></div>';
        var lb = document.createElement('button');
        lb.textContent = t('carrier_launch_btn');
        lb.addEventListener('click', function () {
          self.closeModal();
          self.setActionMode({
            kind: 'CARRIER_LAUNCH',
            carrierId: cv.id,
            aircraftId: af.id,
            targetCoords: []
          }, t('action_mode_carrier_launch'));
        });
        card.appendChild(lb);
        deckList.appendChild(card);
      });
      content.appendChild(deckList);
    } else if (kind === 'TECH' && st) {
      titleEl.textContent = t('modal_tech_title');
      var centers = WW.State.countCountryTechCenters(st, st.playerNationId);
      var disc = Math.round(WW.Economy.getTechDiscountRatio(st, st.playerNationId) * 100);
      var hdr = document.createElement('div');
      hdr.textContent = t('tech_centers_owned', { n: centers, disc: disc });
      content.appendChild(hdr);

      WW.TECH_BRANCHES.forEach(function (br) {
        var bBox = document.createElement('div');
        bBox.className = 'tech-branch';
        bBox.innerHTML = '<div class="tech-branch-title">' + t('branch_' + br) + '</div>';
        var row = document.createElement('div');
        row.className = 'tech-nodes-row';
        WW.TECH_ORDER.forEach(function (tid) {
          var node = WW.TECHS[tid];
          if (node.branch !== br) return;
          var owned = WW.Economy.hasTech(st, st.playerNationId, tid);
          var chk = WW.Economy.canResearchTech(st, st.playerNationId, tid);
          var cost = WW.Economy.getTechCost(st, st.playerNationId, tid);

          var card = document.createElement('div');
          card.className = 'item-card';
          card.innerHTML =
            '<div class="item-card-title"><span>' + escHtml(t('tech_' + tid)) + '</span><span>' + (owned ? '✓' : WW.formatMoney(cost)) + '</span></div>' +
            '<div class="item-card-desc">' + escHtml(t('tech_' + tid + '_desc')) + '</div>';

          var btn = document.createElement('button');
          if (owned) {
            btn.textContent = t('tech_unlocked');
            btn.classList.add('active');
            btn.disabled = true;
          } else if (chk.ok) {
            btn.textContent = t('tech_available');
            btn.addEventListener('click', function () {
              var r = WW.ActionDispatcher.dispatch(st, { type: 'RESEARCH', techId: tid });
              if (r.ok) { WW.Audio.playBuild(); self.openModal('TECH'); self.refreshAllHUD(); }
            });
          } else {
            btn.textContent = t('tech_locked') + ' (' + chk.reason + ')';
            btn.disabled = true;
          }
          card.appendChild(btn);
          row.appendChild(card);
        });
        bBox.appendChild(row);
        content.appendChild(bBox);
      });
    } else if (kind === 'DIPLO' && st) {
      titleEl.textContent = t('modal_diplo_title');
      var tbl = document.createElement('table');
      tbl.className = 'data-table';
      tbl.innerHTML = '<thead><tr><th>' + t('stats_nation') + '</th><th>AFFINITY</th><th>' + t('stats_status') + '</th><th>ACTIONS</th></tr></thead>';
      var tbody = document.createElement('tbody');
      WW.PLAYABLE_IDS.forEach(function (oid) {
        if (oid === st.playerNationId) return;
        var oc = st.countries[oid];
        var rel = WW.Diplomacy.getRelationScore(st, st.playerNationId, oid);
        var status = WW.Diplomacy.getStatus(st, st.playerNationId, oid);
        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td>[' + WW.NATIONS[oid].tag + '] ' + escHtml(t('nation_' + oid)) + '</td>' +
          '<td>' + (rel >= 0 ? '+' : '') + rel + '</td>' +
          '<td>' + (oc.alive ? t('diplo_status_' + status) : t('diplo_eliminated')) + '</td>' +
          '<td class="diplo-act"></td>';

        var cell = tr.querySelector('.diplo-act');
        if (oc.alive) {
          if (status !== WW.DIPLO_STATE.WAR) {
            var warBtn = document.createElement('button');
            warBtn.textContent = t('diplo_declare_war');
            warBtn.addEventListener('click', function () {
              WW.ActionDispatcher.dispatch(st, { type: 'DECLARE_WAR', targetId: oid });
              WW.Audio.playAttack();
              self.openModal('DIPLO');
              self.refreshAllHUD();
            });
            cell.appendChild(warBtn);

            if (status !== WW.DIPLO_STATE.ALLIED && rel >= 35) {
              var alBtn = document.createElement('button');
              alBtn.textContent = t('diplo_propose_alliance') + ' ($300)';
              alBtn.style.marginLeft = '6px';
              alBtn.addEventListener('click', function () {
                WW.ActionDispatcher.dispatch(st, { type: 'PROPOSE_ALLIANCE', targetId: oid });
                WW.Audio.playBuild();
                self.openModal('DIPLO');
                self.refreshAllHUD();
              });
              cell.appendChild(alBtn);
            }
          } else {
            var pcBtn = document.createElement('button');
            pcBtn.textContent = t('diplo_propose_peace') + ' ($400)';
            pcBtn.addEventListener('click', function () {
              WW.ActionDispatcher.dispatch(st, { type: 'PROPOSE_PEACE', targetId: oid });
              WW.Audio.playSelect();
              self.openModal('DIPLO');
              self.refreshAllHUD();
            });
            cell.appendChild(pcBtn);
          }
        }
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      content.appendChild(tbl);
    } else if (kind === 'STATS' && st) {
      titleEl.textContent = t('modal_stats_title');
      var stbl = document.createElement('table');
      stbl.className = 'data-table';
      stbl.innerHTML = '<thead><tr><th>' + t('stats_nation') + '</th><th>' + t('stats_tiles') + '</th><th>' + t('stats_cities') + '</th><th>' + t('stats_income') + '</th><th>' + t('stats_units') + '</th><th>' + t('stats_techs') + '</th><th>POWER BAR</th></tr></thead>';
      var stbody = document.createElement('tbody');
      var rows = WW.PLAYABLE_IDS.map(function (nid) {
        var c = st.countries[nid];
        var tiles = WW.State.countCountryTiles(st, nid);
        var units = WW.State.countCountryUnits(st, nid);
        var cities = WW.State.countCountryCities(st, nid);
        var net = c.lastIncome - c.lastUpkeep;
        var power = c.alive ? (tiles * 2 + units * 12 + cities * 18 + c.techs.length * 25) : 0;
        return { nid: nid, c: c, tiles: tiles, units: units, cities: cities, net: net, power: power };
      }).sort(function (a, b) { return b.power - a.power; });

      var maxP = Math.max(1, rows[0].power);
      rows.forEach(function (r) {
        var bars = r.c.alive ? Math.max(1, Math.round((r.power / maxP) * 14)) : 0;
        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td>[' + WW.NATIONS[r.nid].tag + '] ' + escHtml(t('nation_' + r.nid)) + (r.nid === st.playerNationId ? ' *' : '') + '</td>' +
          '<td>' + r.tiles + '</td>' +
          '<td>' + r.cities + '</td>' +
          '<td>' + (r.c.alive ? WW.formatMoney(r.net) : '—') + '</td>' +
          '<td>' + r.units + '</td>' +
          '<td>' + r.c.techs.length + '</td>' +
          '<td class="ascii-bar">' + (r.c.alive ? ('█'.repeat(bars) + '░'.repeat(14 - bars)) : t('diplo_eliminated')) + '</td>';
        stbody.appendChild(tr);
      });
      stbl.appendChild(stbody);
      content.appendChild(stbl);
    } else if (kind === 'SETTINGS') {
      titleEl.textContent = t('modal_settings_title');

      // Language Selector
      var langSec = document.createElement('div');
      langSec.innerHTML = '<div class="section-label">' + t('settings_language') + '</div>';
      var lRow = document.createElement('div');
      lRow.className = 'option-pills';
      WW.i18n.LANGS.forEach(function (lg) {
        var btn = document.createElement('button');
        btn.textContent = WW.i18n.LANG_NAMES[lg];
        if (lg === WW.i18n.getLang()) btn.classList.add('active');
        btn.addEventListener('click', function () {
          WW.i18n.setLang(lg);
          WW.Audio.playClick();
          self.openModal('SETTINGS');
          if (self.state) self.refreshAllHUD();
        });
        lRow.appendChild(btn);
      });
      langSec.appendChild(lRow);
      content.appendChild(langSec);

      // ASCII Density
      var ascSec = document.createElement('div');
      ascSec.innerHTML = '<div class="section-label">' + t('settings_ascii_density') + '</div>';
      var aRow = document.createElement('div');
      aRow.className = 'option-pills';
      ['ULTRA', 'FINE', 'STANDARD', 'COARSE'].forEach(function (d) {
        var btn = document.createElement('button');
        btn.textContent = t('ascii_' + d);
        if (self.renderer.density === d) btn.classList.add('active');
        btn.addEventListener('click', function () {
          self.renderer.density = d;
          WW.Audio.playClick();
          self.openModal('SETTINGS');
          if (self.state) self.refreshViewButtons();
        });
        aRow.appendChild(btn);
      });
      ascSec.appendChild(aRow);
      content.appendChild(ascSec);

      // Palette Mode
      var palSec = document.createElement('div');
      palSec.innerHTML = '<div class="section-label">' + t('settings_palette') + '</div>';
      var pRow = document.createElement('div');
      pRow.className = 'option-pills';
      [false, true].forEach(function (acc) {
        var btn = document.createElement('button');
        btn.textContent = acc ? t('palette_ACCENT') : t('palette_MONO');
        if (self.renderer.accentMode === acc) btn.classList.add('active');
        btn.addEventListener('click', function () {
          self.renderer.accentMode = acc;
          WW.Audio.playClick();
          self.openModal('SETTINGS');
        });
        pRow.appendChild(btn);
      });
      palSec.appendChild(pRow);
      content.appendChild(palSec);

      // Audio & Save/Export
      var saveSec = document.createElement('div');
      saveSec.innerHTML = '<div class="section-label">' + t('settings_audio') + ' & SAVE DATA</div>';
      var sRow = document.createElement('div');
      sRow.className = 'option-pills';

      var audBtn = document.createElement('button');
      audBtn.textContent = 'AUDIO: ' + (WW.Audio.isEnabled() ? 'ON' : 'OFF');
      audBtn.addEventListener('click', function () {
        WW.Audio.setEnabled(!WW.Audio.isEnabled());
        self.openModal('SETTINGS');
      });
      sRow.appendChild(audBtn);

      if (st) {
        var svBtn = document.createElement('button');
        svBtn.textContent = t('settings_save_now');
        svBtn.addEventListener('click', function () {
          WW.State.saveToStorage(st);
          WW.Audio.playBuild();
          svBtn.textContent = t('settings_saved_ok');
        });
        sRow.appendChild(svBtn);

        var exBtn = document.createElement('button');
        exBtn.textContent = t('settings_export');
        exBtn.addEventListener('click', function () {
          var blob = new Blob([WW.State.exportJSON(st)], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'world-war-' + st.playerNationId + '-T' + st.turn + '.json';
          a.click();
        });
        sRow.appendChild(exBtn);
      }

      var impBtn = document.createElement('button');
      impBtn.textContent = t('settings_import');
      impBtn.addEventListener('click', function () {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json,application/json';
        inp.addEventListener('change', function (ev) {
          var file = ev.target.files && ev.target.files[0];
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            try {
              var loaded = WW.State.hydrate(JSON.parse(reader.result));
              if (loaded) {
                WW.Audio.playBuild();
                self.closeModal();
                self.enterGame(loaded);
              }
            } catch (e) {}
          };
          reader.readAsText(file);
        });
        inp.click();
      });
      sRow.appendChild(impBtn);

      saveSec.appendChild(sRow);
      content.appendChild(saveSec);
    } else if (kind === 'MP') {
      titleEl.textContent = t('modal_mp_title');
      var mpInfo = document.createElement('div');
      mpInfo.innerHTML =
        '<p style="margin-bottom:10px;color:#cccccc;">' + escHtml(t('mp_desc')) + '</p>' +
        '<p style="margin-bottom:12px;border:1px dashed #666666;padding:8px;">' + escHtml(t('mp_status_offline')) + '</p>';
      content.appendChild(mpInfo);

      var mpRow = document.createElement('div');
      mpRow.style.display = 'flex';
      mpRow.style.gap = '8px';
      mpRow.style.flexWrap = 'wrap';

      var createBtn = document.createElement('button');
      createBtn.textContent = t('mp_create_room');
      var codeInput = document.createElement('input');
      codeInput.type = 'text';
      codeInput.placeholder = t('mp_room_placeholder');
      var joinBtn = document.createElement('button');
      joinBtn.textContent = t('mp_join_room');
      var mpOut = document.createElement('div');
      mpOut.style.marginTop = '10px';
      mpOut.style.fontWeight = '700';

      createBtn.addEventListener('click', function () {
        var res = WW.NetworkAdapter.createRoom();
        WW.Audio.playBuild();
        mpOut.textContent = t('mp_room_created', { code: res.roomCode });
      });
      joinBtn.addEventListener('click', function () {
        var res = WW.NetworkAdapter.joinRoom(codeInput.value);
        WW.Audio.playClick();
        mpOut.textContent = res.ok ? ('JOINED PREVIEW ROOM: ' + res.roomCode) : 'INVALID ROOM CODE';
      });

      mpRow.appendChild(createBtn);
      mpRow.appendChild(codeInput);
      mpRow.appendChild(joinBtn);
      content.appendChild(mpRow);
      content.appendChild(mpOut);
    } else if (kind === 'HELP') {
      titleEl.textContent = t('modal_help_title');
      var pre = document.createElement('pre');
      pre.style.whiteSpace = 'pre-wrap';
      pre.style.fontFamily = 'inherit';
      pre.style.fontSize = '12px';
      pre.style.lineHeight = '1.65';
      pre.textContent = t('help_body');
      content.appendChild(pre);
    } else if (kind === 'HANGAR') {
      titleEl.textContent = t('modal_hangar_title');
      if (self.hangarPreview && self.hangarPreview.dispose) {
        self.hangarPreview.dispose();
        self.hangarPreview = null;
      }

      var hint = document.createElement('div');
      hint.style.fontSize = '11px';
      hint.style.color = '#aaaaaa';
      hint.textContent = t('hangar_hint');
      content.appendChild(hint);

      var layout = document.createElement('div');
      layout.className = 'hangar-layout';

      var uList = document.createElement('div');
      uList.className = 'hangar-unit-list';

      var vCol = document.createElement('div');
      vCol.className = 'hangar-viewport-col';

      var hCanvas = document.createElement('canvas');
      hCanvas.id = 'hangar-canvas';
      hCanvas.width = 580;
      hCanvas.height = 320;
      vCol.appendChild(hCanvas);

      var metaLine = document.createElement('div');
      metaLine.style.display = 'flex';
      metaLine.style.justifyContent = 'space-between';
      metaLine.style.fontSize = '11.5px';
      vCol.appendChild(metaLine);

      var ctrlRow = document.createElement('div');
      ctrlRow.className = 'angle-slider-row';
      var spinBtn = document.createElement('button');
      spinBtn.textContent = '360° AUTO-SPIN: ON';
      spinBtn.classList.add('active');
      var angleSlider = document.createElement('input');
      angleSlider.type = 'range';
      angleSlider.min = '0';
      angleSlider.max = '360';
      angleSlider.value = '35';
      var angleLbl = document.createElement('span');
      angleLbl.textContent = '35°';
      ctrlRow.appendChild(spinBtn);
      ctrlRow.appendChild(angleSlider);
      ctrlRow.appendChild(angleLbl);
      vCol.appendChild(ctrlRow);

      var glbRow = document.createElement('div');
      glbRow.style.display = 'flex';
      glbRow.style.gap = '8px';
      glbRow.style.flexWrap = 'wrap';
      var loadGlbBtn = document.createElement('button');
      loadGlbBtn.textContent = t('hangar_load_glb');
      var resetGlbBtn = document.createElement('button');
      resetGlbBtn.textContent = t('hangar_reset_mesh');
      glbRow.appendChild(loadGlbBtn);
      glbRow.appendChild(resetGlbBtn);
      vCol.appendChild(glbRow);

      self.hangarPreview = new WW.HangarPreviewRenderer(hCanvas, self.renderer);

      function selectHangarUnit(ut) {
        self.hangarUnitType = ut;
        if (self.hangarPreview) self.hangarPreview.setUnitType(ut);
        var custom = WW.GLBLoader && WW.GLBLoader.customModels[ut];
        var tris = self.renderer.getUnitTriangleCount(ut);
        metaLine.textContent = '[' + WW.UNITS[ut].code + '] ' + t('unit_' + ut).toUpperCase() +
          ' // ' + tris + ' TRIS // SOURCE: ' + (custom ? custom.name : 'BUILT-IN SCULPTURAL 3D');
        resetGlbBtn.disabled = !custom;

        var btns = uList.querySelectorAll('button');
        for (var bi = 0; bi < btns.length; bi++) {
          btns[bi].classList.toggle('active', btns[bi].getAttribute('data-ut') === ut);
        }
      }

      WW.UNIT_ORDER.forEach(function (ut) {
        var b = document.createElement('button');
        b.setAttribute('data-ut', ut);
        var isGlb = WW.GLBLoader && WW.GLBLoader.customModels[ut];
        b.innerHTML = '<span>[' + WW.UNITS[ut].code + '] ' + escHtml(t('unit_' + ut)) + '</span><span>' + (isGlb ? '.GLB' : '') + '</span>';
        b.addEventListener('click', function () {
          WW.Audio.playSelect();
          selectHangarUnit(ut);
        });
        uList.appendChild(b);
      });

      spinBtn.addEventListener('click', function () {
        if (!self.hangarPreview) return;
        self.hangarPreview.autoSpin = !self.hangarPreview.autoSpin;
        spinBtn.textContent = '360° AUTO-SPIN: ' + (self.hangarPreview.autoSpin ? 'ON' : 'OFF');
        spinBtn.classList.toggle('active', self.hangarPreview.autoSpin);
      });

      angleSlider.addEventListener('input', function (ev) {
        if (!self.hangarPreview) return;
        self.hangarPreview.autoSpin = false;
        spinBtn.textContent = '360° AUTO-SPIN: OFF';
        spinBtn.classList.remove('active');
        var deg = Number(ev.target.value);
        angleLbl.textContent = deg + '°';
        self.hangarPreview.yaw = (deg * Math.PI) / 180;
      });

      loadGlbBtn.addEventListener('click', function () {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.glb';
        inp.addEventListener('change', function (ev) {
          var file = ev.target.files && ev.target.files[0];
          if (!file) return;
          WW.GLBLoader.loadFromFile(file, self.hangarUnitType, self.renderer, function (err) {
            if (err) {
              metaLine.textContent = 'GLB ERROR: ' + err.message;
            } else {
              WW.Audio.playBuild();
              selectHangarUnit(self.hangarUnitType);
            }
          });
        });
        inp.click();
      });

      resetGlbBtn.addEventListener('click', function () {
        WW.GLBLoader.resetModel(self.hangarUnitType, self.renderer);
        WW.Audio.playClick();
        selectHangarUnit(self.hangarUnitType);
      });

      layout.appendChild(uList);
      layout.appendChild(vCol);
      content.appendChild(layout);
      selectHangarUnit(self.hangarUnitType || 'TANK');
    } else if (kind === 'ENDGAME' && st) {
      var isWin = st.status === 'VICTORY';
      titleEl.textContent = isWin ? t('victory_title') : t('defeat_title');
      var msg = document.createElement('div');
      msg.style.fontSize = '14px';
      msg.textContent = t(isWin ? 'victory_msg' : 'defeat_msg', { nation: t('nation_' + st.playerNationId) });
      content.appendChild(msg);

      var againBtn = document.createElement('button');
      againBtn.className = 'btn-primary';
      againBtn.textContent = t('btn_play_again');
      againBtn.addEventListener('click', function () {
        self.showSetupScreen();
      });
      content.appendChild(againBtn);
    }

    el('modal-backdrop').classList.remove('hidden');
  };
})(window.WW = window.WW || {});
