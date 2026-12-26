(function (BB) {
  'use strict';

  BB.HudOverlay = function (hudCanvas, nameplateLayer, renderer, onSelectShip, onDoubleClickShip) {
    this.canvas = hudCanvas;
    this.ctx = hudCanvas.getContext('2d');
    this.layer = nameplateLayer;
    this.renderer = renderer;
    this.onSelectShip = onSelectShip;
    this.onDoubleClickShip = onDoubleClickShip;
    this.shipPool = {};
    this.lkpPool = {};
    this.cssWidth = 1280;
    this.cssHeight = 720;
    this.dpr = 1;
  };

  BB.HudOverlay.prototype.resize = function (w, h) {
    this.cssWidth = Math.max(320, Math.floor(w));
    this.cssHeight = Math.max(240, Math.floor(h));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    var width = Math.floor(this.cssWidth * this.dpr);
    var height = Math.floor(this.cssHeight * this.dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  };

  BB.HudOverlay.prototype.getOrCreateShipCard = function (ship) {
    var secCount = ship.sections ? ship.sections.length : 3;
    var existing = this.shipPool[ship.id];
    if (existing && existing.secCount === secCount) return existing;
    if (existing) existing.el.remove();

    var el = document.createElement('div');
    el.className = 'tactical-nameplate';
    el.dataset.shipId = ship.id;

    var hullHtml = '';
    for (var i = 0; i < secCount; i++) hullHtml += '<div class="np-seg"></div>';

    el.innerHTML =
      '<div class="np-head"><span class="np-callsign"></span><span class="np-variant"></span></div>' +
      '<div class="np-hull" style="grid-template-columns:repeat(' + secCount + ',1fr)">' + hullHtml + '</div>' +
      '<div class="np-badges"></div>';

    var self = this;
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      if (self.onSelectShip) self.onSelectShip(ship.id);
    });
    el.addEventListener('dblclick', function (e) {
      e.stopPropagation();
      if (self.onDoubleClickShip) self.onDoubleClickShip(ship.id);
    });

    this.layer.appendChild(el);
    var card = {
      el: el,
      secCount: secCount,
      csEl: el.querySelector('.np-callsign'),
      varEl: el.querySelector('.np-variant'),
      segs: el.querySelectorAll('.np-seg'),
      badgesEl: el.querySelector('.np-badges')
    };
    this.shipPool[ship.id] = card;
    return card;
  };

  BB.HudOverlay.prototype.getOrCreateLkpCard = function (lkp) {
    if (this.lkpPool[lkp.shipId]) return this.lkpPool[lkp.shipId];
    var el = document.createElement('div');
    el.className = 'tactical-nameplate lkp-ghost';
    el.innerHTML = '<div class="np-head"><span class="np-callsign"></span><span class="np-variant"></span></div>';
    this.layer.appendChild(el);
    var card = {
      el: el,
      csEl: el.querySelector('.np-callsign'),
      varEl: el.querySelector('.np-variant')
    };
    this.lkpPool[lkp.shipId] = card;
    return card;
  };

  function updateSecSeg(el, sec) {
    var cls = 'np-seg';
    if (!sec || sec.hp <= 0) cls += ' destroyed';
    else if (sec.hp < sec.maxHp * 0.65) cls += ' damaged';
    else cls += ' ok';
    el.className = cls;
  }

  BB.HudOverlay.prototype.render = function (sanitizedState, uiContext) {
    var ctx = this.ctx;
    var w = this.cssWidth || this.canvas.width;
    var h = this.cssHeight || this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!sanitizedState || !this.renderer || !this.renderer.lastVP) return;

    var vp = this.renderer.lastVP;
    var cam = this.renderer.camera;
    var tier = this.renderer.getSemanticZoomTier();
    var uCtx = uiContext || {};
    var rightLimit = (uCtx.fleetPanelVisible && !uCtx.fleetPanelCollapsed) ? (w - 364) : (w - 34);

    ctx.save();
    ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';

    // === 1. Unobstructed Coordinate Rulers along clear Top & Left margins ===
    var step = cam.distance > 210 ? 30 : (cam.distance > 125 ? 20 : (cam.distance > 70 ? 10 : (cam.distance > 28 ? 5 : 2)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var lastTopX = -999;
    for (var col = 0; col < BB.MAP_SIZE; col += step) {
      var ptTop = BB.Math3D.projectPoint([col + 0.5, 0.02, cam.targetZ], vp, w, h);
      if (ptTop && ptTop.x >= 44 && ptTop.x <= w - 20 && Math.abs(ptTop.x - lastTopX) >= 32) {
        lastTopX = ptTop.x;
        ctx.fillStyle = 'rgba(0,0,0,0.82)';
        ctx.fillRect(ptTop.x - 13, 36, 26, 14);
        ctx.fillStyle = '#8aa0b0';
        ctx.fillText(BB.colToLetters(col), ptTop.x, 43);
      }
    }
    ctx.textAlign = 'left';
    var lastSideY = -999;
    for (var row = 0; row < BB.MAP_SIZE; row += step) {
      var ptSide = BB.Math3D.projectPoint([cam.targetX, 0.02, row + 0.5], vp, w, h);
      if (ptSide && ptSide.y >= 56 && ptSide.y <= h - 94 && Math.abs(ptSide.y - lastSideY) >= 18) {
        lastSideY = ptSide.y;
        ctx.fillStyle = 'rgba(0,0,0,0.82)';
        ctx.fillRect(4, ptSide.y - 7, 30, 14);
        ctx.fillStyle = '#8aa0b0';
        ctx.fillText(BB.rowToNumber(row), 6, ptSide.y);
      }
    }

    // === 2. Weapon / Satellite / Air Recon / CAP KM Callouts ===
    var selShip = uCtx.selectedShipId ? sanitizedState.ships[uCtx.selectedShipId] : null;
    if (selShip && !selShip.sunk && uCtx.commandMode === 'ATTACK' && cam.distance > 11.0) {
      var wpn = BB.WEAPONS[selShip.selectedWeaponId];
      if (wpn) {
        var effR = BB.getEffectiveWeaponRange(selShip, wpn.id);
        var labelText = BB.i18n.t(wpn.nameKey) + ' · ' +
          (wpn.tier === BB.WEAPON_TIERS.MAP_WIDE ? BB.i18n.t('lbl_map_wide') : BB.formatKm(effR));
        var labelR = (wpn.tier === BB.WEAPON_TIERS.MAP_WIDE) ? 40 : effR;
        var lx = BB.clamp(selShip.x + Math.cos(-0.65) * labelR, 4, BB.MAP_SIZE - 4);
        var lz = BB.clamp(selShip.z + Math.sin(-0.65) * labelR, 4, BB.MAP_SIZE - 4);
        var lpt = BB.Math3D.projectPoint([lx, 0.12, lz], vp, w, h);
        if (lpt && lpt.x > 60 && lpt.x < rightLimit - 40 && lpt.y > 58 && lpt.y < h - 96) {
          var tw = ctx.measureText(labelText).width + 10;
          ctx.fillStyle = 'rgba(0,0,0,0.88)';
          ctx.fillRect(lpt.x - tw * 0.5, lpt.y - 8, tw, 15);
          ctx.strokeStyle = wpn.hex;
          ctx.lineWidth = 1.1;
          ctx.strokeRect(lpt.x - tw * 0.5, lpt.y - 8, tw, 15);
          ctx.fillStyle = wpn.hex;
          ctx.textAlign = 'center';
          ctx.fillText(labelText, lpt.x, lpt.y - 0.5);
        }
      }
    }

    var rZones = (sanitizedState.reconZones || []).concat(sanitizedState.satelliteZones || []);
    for (var rz = 0; rz < rZones.length; rz++) {
      var zn = rZones[rz];
      var zpt = BB.Math3D.projectPoint([zn.x, 0.16, zn.z], vp, w, h);
      if (zpt && zpt.x > 50 && zpt.x < rightLimit - 20 && zpt.y > 58 && zpt.y < h - 96) {
        var zLbl = BB.i18n.t(zn.isSatellite ? 'lbl_sat_zone' : 'lbl_air_zone');
        var zw = ctx.measureText(zLbl).width + 10;
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(zpt.x - zw * 0.5, zpt.y - 8, zw, 14);
        ctx.fillStyle = '#7ADCFF';
        ctx.textAlign = 'center';
        ctx.fillText(zLbl, zpt.x, zpt.y - 1);
      }
    }

    var cZones = sanitizedState.capZones || [];
    for (var cz = 0; cz < cZones.length; cz++) {
      var cpz = cZones[cz];
      var cptZ = BB.Math3D.projectPoint([cpz.x, 4.0, cpz.z], vp, w, h);
      if (cptZ && cptZ.x > 50 && cptZ.x < rightLimit - 20 && cptZ.y > 58 && cptZ.y < h - 96) {
        var inTrans = (cpz.arrived === false) || (this.renderer && this.renderer.isCapZoneInTransit && this.renderer.isCapZoneInTransit(cpz.id));
        var cZLbl = BB.i18n.t(inTrans ? 'lbl_cap_enroute' : 'lbl_cap_zone');
        var czw = ctx.measureText(cZLbl).width + 10;
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(cptZ.x - czw * 0.5, cptZ.y - 8, czw, 14);
        ctx.fillStyle = cpz.side === sanitizedState.viewerSide ? (inTrans ? '#FFE084' : '#73FFC7') : '#FF7578';
        ctx.textAlign = 'center';
        ctx.fillText(cZLbl, cptZ.x, cptZ.y - 1);
      }
    }

    var dl = sanitizedState.deadlock;
    if (dl && dl.active && dl.zone) {
      var dlz = dl.zone;
      var dlPt = BB.Math3D.projectPoint([dlz.x, 14.8, dlz.z], vp, w, h);
      if (dlPt && dlPt.x > 64 && dlPt.x < rightLimit - 40 && dlPt.y > 54 && dlPt.y < h - 98) {
        var dlTitle = BB.i18n.t(dlz.titleKey || 'dl_zone_sea');
        var dlStatusStr = '';
        var dlBorder = '#FF554A';
        if (dl.status === 'CONTESTED') {
          dlStatusStr = BB.i18n.t('dl_status_contested');
          dlBorder = '#FFD14A';
        } else if (dl.status === 'HOLDING_BLUE' || dl.status === 'HOLDING_RED') {
          var holdSide = dl.status === 'HOLDING_BLUE' ? 'BLUE' : 'RED';
          var holdFac = (sanitizedState.factions && sanitizedState.factions[holdSide]) || holdSide;
          dlStatusStr = BB.i18n.t('dl_status_hold', {
            fac: holdFac,
            cur: dl.holdTurns || 0,
            req: (BB.DEADLOCK && BB.DEADLOCK.HOLD_TURNS_TO_WIN) || 3
          });
          dlBorder = holdSide === 'BLUE' ? '#3CF2D8' : '#FF6B5E';
        } else {
          dlStatusStr = BB.i18n.t('dl_status_neutral');
        }
        var fullDlLbl = '◆ ' + dlTitle.toUpperCase() + ' · ' + dlStatusStr;
        ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';
        var dlw = ctx.measureText(fullDlLbl).width + 16;
        ctx.fillStyle = 'rgba(0,0,0,0.88)';
        ctx.fillRect(dlPt.x - dlw * 0.5, dlPt.y - 10, dlw, 19);
        ctx.strokeStyle = dlBorder;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(dlPt.x - dlw * 0.5, dlPt.y - 10, dlw, 19);
        ctx.fillStyle = dlBorder;
        ctx.textAlign = 'center';
        ctx.fillText(fullDlLbl, dlPt.x, dlPt.y - 0.5);
      }
    }

    var clues = sanitizedState.bearingClues || [];
    var placedClueBoxes = [];
    for (var ci = 0; ci < clues.length; ci++) {
      var cl = clues[ci];
      var cxMid = BB.clamp(cl.ox + Math.cos(cl.angle) * 28, 2, BB.MAP_SIZE - 2);
      var czMid = BB.clamp(cl.oz + Math.sin(cl.angle) * 28, 2, BB.MAP_SIZE - 2);
      var cpt = BB.Math3D.projectPoint([cxMid, 0.15, czMid], vp, w, h);
      if (cpt && cpt.x > 50 && cpt.x < rightLimit - 20 && cpt.y > 58 && cpt.y < h - 96) {
        var cLbl = BB.i18n.t(cl.kind === 'MISSILE_BEARING' ? 'lbl_msl_clue' : 'lbl_esm_clue', { brg: BB.formatBearing(cl.bearingDeg) });
        var cw = ctx.measureText(cLbl).width + 8;
        var cy = cpt.y;
        for (var bump = 0; bump < 8; bump++) {
          var hitClue = false;
          for (var pbIdx = 0; pbIdx < placedClueBoxes.length; pbIdx++) {
            var pb = placedClueBoxes[pbIdx];
            if (Math.abs(cpt.x - pb.x) < (cw + pb.w) * 0.5 && Math.abs(cy - pb.y) < 15) {
              hitClue = true;
              break;
            }
          }
          if (!hitClue) break;
          cy -= 17;
          if (cy < 58) cy = cpt.y + (bump + 1) * 17;
        }
        cy = BB.clamp(cy, 58, h - 96);
        placedClueBoxes.push({ x: cpt.x, y: cy, w: cw });
        ctx.fillStyle = 'rgba(0,0,0,0.86)';
        ctx.fillRect(cpt.x - cw * 0.5, cy - 7, cw, 14);
        ctx.fillStyle = cl.kind === 'MISSILE_BEARING' ? '#FF7578' : '#FFC65C';
        ctx.textAlign = 'center';
        ctx.fillText(cLbl, cpt.x, cy);
      }
    }

    var chartedMines = sanitizedState.mines || [];
    var placedMineBoxes = [];
    ctx.font = 'bold 9.5px "JetBrains Mono", Consolas, monospace';
    for (var cmi = 0; cmi < chartedMines.length; cmi++) {
      var cmn = chartedMines[cmi];
      if (!cmn || cmn.side === sanitizedState.viewerSide) continue;
      var mpt = BB.Math3D.projectPoint([cmn.x, 0.25, cmn.z], vp, w, h);
      if (mpt && mpt.x > 46 && mpt.x < rightLimit - 20 && mpt.y > 56 && mpt.y < h - 96) {
        var mLbl = BB.i18n.t('lbl_charted_mine', { coord: BB.formatCoord(cmn.x, cmn.z) });
        var mw = ctx.measureText(mLbl).width + 10;
        var my = mpt.y;
        for (var mbump = 0; mbump < 8; mbump++) {
          var hitMineBox = false;
          for (var pmi = 0; pmi < placedMineBoxes.length; pmi++) {
            var pmb = placedMineBoxes[pmi];
            if (Math.abs(mpt.x - pmb.x) < (mw + pmb.w) * 0.5 && Math.abs(my - pmb.y) < 15) {
              hitMineBox = true;
              break;
            }
          }
          if (!hitMineBox) break;
          my -= 17;
          if (my < 56) my = mpt.y + (mbump + 1) * 17;
        }
        my = BB.clamp(my, 56, h - 96);
        placedMineBoxes.push({ x: mpt.x, y: my, w: mw });
        ctx.fillStyle = 'rgba(0,0,0,0.88)';
        ctx.fillRect(mpt.x - mw * 0.5, my - 7.5, mw, 15);
        ctx.strokeStyle = '#FF4D4D';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(mpt.x - mw * 0.5, my - 7.5, mw, 15);
        ctx.fillStyle = '#FF6B6B';
        ctx.textAlign = 'center';
        ctx.fillText(mLbl, mpt.x, my);
      }
    }

    if (cam.distance >= 18.0 && sanitizedState.map && sanitizedState.map.islands) {
      ctx.font = '9px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      for (var ii = 0; ii < sanitizedState.map.islands.length; ii++) {
        var isl = sanitizedState.map.islands[ii];
        if (isl.cells.length < 28 && cam.distance > 68) continue;
        var ipt = BB.Math3D.projectPoint([isl.cx, 1.8, isl.cz], vp, w, h);
        if (!ipt || ipt.x < 46 || ipt.x > rightLimit - 18 || ipt.y < 56 || ipt.y > h - 96) continue;
        ctx.fillStyle = 'rgba(180, 194, 190, 0.62)';
        ctx.fillText(isl.name, ipt.x, ipt.y);
      }
    }

    // === 3. Cursor RMB Action Badge ===
    if (uCtx.hoverPos && uCtx.hoverPos.inBounds) {
      var hp = uCtx.hoverPos;
      var bPos = BB.Math3D.projectPoint([hp.rawX, 0.25, hp.rawZ], vp, w, h);
      if (bPos && bPos.x > 60 && bPos.x < rightLimit && bPos.y > 58 && bPos.y < h - 96) {
        var badgeStr = null, bgCol = '#88FFEE';
        if (uCtx.commandMode === 'SATELLITE') {
          badgeStr = BB.i18n.t('lbl_rmb_sat');
          bgCol = '#7ADCFF';
        } else if (sanitizedState.phase === 'DEPLOY' && selShip) {
          badgeStr = BB.i18n.t('lbl_rmb_deploy', { callsign: selShip.callsign });
          bgCol = '#88FFEE';
        } else if (uCtx.commandMode === 'RADAR' && selShip) {
          var rAng = Math.atan2(hp.rawZ - selShip.z, hp.rawX - selShip.x);
          badgeStr = BB.i18n.t('lbl_rmb_radar', { brg: BB.formatBearing(BB.headingToBearingDeg(rAng)) });
          bgCol = '#88FFEE';
        } else if (uCtx.commandMode === 'ATTACK' && selShip && !selShip.sunk) {
          var wId = selShip.selectedWeaponId;
          var aimX = (hp.ship && hp.ship.side !== sanitizedState.viewerSide) ? hp.x : hp.rawX;
          var aimZ = (hp.ship && hp.ship.side !== sanitizedState.viewerSide) ? hp.z : hp.rawZ;
          var chk = BB.Combat.validateShot(sanitizedState, selShip, wId, aimX, aimZ);
          if (chk.ok) {
            badgeStr = BB.i18n.t('lbl_rmb_fire', { wpn: BB.i18n.t(BB.WEAPONS[wId].nameKey), km: BB.formatKm(chk.dist) });
            bgCol = '#FFB86C';
          } else {
            badgeStr = BB.i18n.t('lbl_rmb_blocked', { reason: chk.reason });
            bgCol = '#FF6B6E';
          }
        } else if (uCtx.previewPath && uCtx.previewPath.length >= 2) {
          var pDist = 0;
          for (var pi = 0; pi < uCtx.previewPath.length - 1; pi++) {
            pDist += BB.dist(uCtx.previewPath[pi].x, uCtx.previewPath[pi].z, uCtx.previewPath[pi + 1].x, uCtx.previewPath[pi + 1].z);
          }
          badgeStr = BB.i18n.t('lbl_rmb_sail', { km: BB.formatKm(pDist) }) + (uCtx.previewClamped ? ' (MAX 1H)' : '');
          bgCol = uCtx.previewClamped ? '#FFE084' : '#88FFEE';
        }
        if (badgeStr) {
          ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';
          var btw = ctx.measureText(badgeStr).width + 10;
          ctx.fillStyle = bgCol;
          ctx.fillRect(bPos.x - btw * 0.5, bPos.y - 25, btw, 15);
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.fillText(badgeStr, bPos.x, bPos.y - 17.5);
        }
      }
    }

    // === 4. Layer 2 HTML Semantic Zoom Nameplates (Full Names, Below-Ship Anchor, Slower Scale & Far Fade) ===
    var placedBoxes = [];
    var activeShips = {};
    var shipKeys = Object.keys(sanitizedState.ships);
    var npAlpha = 1.0 - BB.clamp((cam.distance - 210.0) / 95.0, 0.0, 1.0);
    var npScale = BB.clamp(Math.pow(36.0 / Math.max(16.0, cam.distance), 0.24), 0.58, 1.0);
    var npPointer = npAlpha > 0.22 ? 'auto' : 'none';

    for (var si = 0; si < shipKeys.length; si++) {
      var ship = sanitizedState.ships[shipKeys[si]];
      if (ship.sunk) continue;
      activeShips[ship.id] = true;
      var card = this.getOrCreateShipCard(ship);
      if (npAlpha <= 0.02) { card.el.style.display = 'none'; continue; }
      var vis = this.renderer.shipVisuals[ship.id];
      var wx = vis ? vis.x : ship.x, wz = vis ? vis.z : ship.z;
      var wyBase = (vis && vis.depthY !== undefined ? vis.depthY : (ship.submerged ? (BB.SUBSURFACE_Y || -0.82) : 0));
      var wyAnchor = tier === 'CLOSEUP' ? (wyBase + 0.04) : (wyBase - 0.04);

      var pt = BB.Math3D.projectPoint([wx, wyAnchor, wz], vp, w, h);
      var isSel = uCtx.selectedShipId === ship.id;
      var isEnemy = ship.side !== sanitizedState.viewerSide;

      var visible = !!pt && pt.x > 40 && pt.x < rightLimit && pt.y > 54 && pt.y < h - 88;
      if (tier === 'CLOSEUP' && !isSel && !isEnemy) visible = false;
      if (!visible) { card.el.style.display = 'none'; continue; }

      card.el.style.display = 'flex';
      card.el.className = 'tactical-nameplate mode-' + tier.toLowerCase() +
        (isSel ? ' selected' : '') + (isEnemy ? ' contact' : '');

      var variant = BB.getVariant(ship.variantId);
      var clsDef = BB.CLASSES[ship.classId];
      var typeTitle = variant ? BB.i18n.t(variant.nameKey) : BB.i18n.t(clsDef.nameKey);
      card.csEl.textContent = typeTitle;
      card.varEl.textContent = BB.i18n.t(clsDef.nameKey) + ' · ' + ship.sections.length + ' ' + BB.i18n.t('lbl_sec_short');

      for (var segI = 0; segI < ship.sections.length; segI++) {
        if (card.segs[segI]) updateSecSeg(card.segs[segI], ship.sections[segI]);
      }

      var badges = [];
      if (!isEnemy) {
        if (tier === 'STRATEGIC') {
          badges.push({ cls: ship.hasFired ? 'b-dim' : 'b-ok', txt: BB.i18n.t(ship.hasFired ? 'badge_wpn_used' : 'badge_wpn_rdy') });
        }
        if (ship.classId === 'SS') {
          if (ship.subForcedSurfaceTurns > 0) {
            badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_resupply', { t: ship.subForcedSurfaceTurns }) });
          } else {
            var maxEnd = ship.subMaxEndurance || 5;
            var curEnd = ship.subEndurance !== undefined ? ship.subEndurance : maxEnd;
            badges.push({ cls: curEnd <= 1 ? 'b-crit' : 'b-cyan', txt: BB.i18n.t('badge_sub_end', { cur: curEnd, max: maxEnd }) });
          }
        }
        if (ship.submerged) badges.push({ cls: 'b-cyan', txt: BB.i18n.t('badge_sub') });
        else if (ship.emconSilent) badges.push({ cls: 'b-dim', txt: BB.i18n.t('badge_emcon') });
        else if (ship.radarActive) badges.push({ cls: 'b-cyan', txt: BB.i18n.t('badge_rdr_rdy') });
        if (BB.isAegisOperational(ship) && tier === 'STRATEGIC') badges.push({ cls: 'b-blue', txt: BB.i18n.t('badge_aegis') });
        if (BB.getRoleFactor(ship, 'ENGINE') < 0.65) badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_eng_dmg') });
        if (BB.getRoleFactor(ship, 'RADAR') < 0.65) badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_rdr_dmg') });
        if (BB.getRoleFactor(ship, 'WEAPONS') < 0.65) badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_wpn_dmg') });
      } else {
        badges.push({ cls: 'b-crit', txt: BB.i18n.t(clsDef.nameKey) });
      }

      var bHtml = '';
      for (var bi = 0; bi < badges.length; bi++) bHtml += '<span class="np-badge ' + badges[bi].cls + '">' + badges[bi].txt + '</span>';
      if (card._lastBadges !== bHtml) { card.badgesEl.innerHTML = bHtml; card._lastBadges = bHtml; }

      var rawW = card.el.offsetWidth || (tier === 'STRATEGIC' ? 176 : 148);
      var rawH = card.el.offsetHeight || (tier === 'STRATEGIC' ? 44 : 32);
      var cardW = rawW * npScale;
      var cardH = rawH * npScale;
      var gapBelow = Math.max(16, Math.round(24 * npScale));
      // transform-origin is 'top center': visual centerX is (px + rawW/2), top is py, visual bottom is (py + cardH)
      var basePx = BB.clamp(pt.x - rawW * 0.5, 42 - (rawW - cardW) * 0.5, rightLimit - cardW - (rawW - cardW) * 0.5);
      var basePy = BB.clamp(pt.y + gapBelow, 54, h - cardH - 94);
      var px = basePx;
      var py = basePy;

      if (tier === 'STRATEGIC') {
        var candidates = [
          [0, 0], [0, Math.round(cardH + 8)], [-Math.round(cardW * 0.58), 16], [Math.round(cardW * 0.58), 16],
          [0, Math.round((cardH + 8) * 2)], [-Math.round(cardW * 0.58), Math.round(cardH + 22)], [Math.round(cardW * 0.58), Math.round(cardH + 22)],
          [-Math.round(cardW * 1.08), 0], [Math.round(cardW * 1.08), 0],
          [-Math.round(cardW * 1.08), Math.round(cardH + 10)], [Math.round(cardW * 1.08), Math.round(cardH + 10)],
          [0, -Math.round(cardH + 26)], [-Math.round(cardW * 0.72), -Math.round(cardH + 26)], [Math.round(cardW * 0.72), -Math.round(cardH + 26)]
        ];
        var chosen = false;
        for (var candIdx = 0; candIdx < candidates.length; candIdx++) {
          var candX = BB.clamp(basePx + candidates[candIdx][0], 42 - (rawW - cardW) * 0.5, rightLimit - cardW - (rawW - cardW) * 0.5);
          var candY = BB.clamp(basePy + candidates[candIdx][1], 54, h - cardH - 94);
          var vLeft = candX + (rawW - cardW) * 0.5;
          var collides = false;
          for (var pb = 0; pb < placedBoxes.length; pb++) {
            var bx = placedBoxes[pb];
            if (vLeft < bx.x + bx.w + 4 && vLeft + cardW + 4 > bx.x &&
                candY < bx.y + bx.h + 4 && candY + cardH + 4 > bx.y) {
              collides = true;
              break;
            }
          }
          if (!collides) {
            px = candX;
            py = candY;
            chosen = true;
            break;
          }
        }
        if (!chosen && placedBoxes.length) {
          py = BB.clamp(placedBoxes[placedBoxes.length - 1].y + cardH + 6, 54, h - cardH - 94);
        }
      }
      var visLeft = px + (rawW - cardW) * 0.5;
      placedBoxes.push({ x: visLeft, y: py, w: cardW, h: cardH });
      card.el.style.transform = 'translate3d(' + Math.round(px) + 'px,' + Math.round(py) + 'px,0) scale(' + npScale.toFixed(3) + ')';
      card.el.style.opacity = npAlpha.toFixed(3);
      card.el.style.pointerEvents = npPointer;

      if (tier === 'STRATEGIC') {
        ctx.strokeStyle = isSel
          ? ('rgba(136,255,238,' + (0.85 * npAlpha).toFixed(3) + ')')
          : ('rgba(140,175,205,' + (0.45 * npAlpha).toFixed(3) + ')');
        ctx.lineWidth = 1;
        ctx.beginPath();
        var cardMidX = px + rawW * 0.5;
        ctx.moveTo(cardMidX, (py > pt.y) ? py : (py + cardH));
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      }
    }

    var spKeys = Object.keys(this.shipPool);
    for (var sk = 0; sk < spKeys.length; sk++) {
      if (!activeShips[spKeys[sk]]) { this.shipPool[spKeys[sk]].el.remove(); delete this.shipPool[spKeys[sk]]; }
    }

    // === 5. LKP Ghost Cards (scale & fade in sync with ship nameplates) ===
    var activeLkps = {};
    var lkps = sanitizedState.lkps || [];
    for (var li = 0; li < lkps.length; li++) {
      var lkp = lkps[li];
      activeLkps[lkp.shipId] = true;
      var lCard = this.getOrCreateLkpCard(lkp);
      if (npAlpha <= 0.02) { lCard.el.style.display = 'none'; continue; }
      var lPt = BB.Math3D.projectPoint([lkp.x, 0.0, lkp.z], vp, w, h);
      if (!lPt || lPt.x < 42 || lPt.x > rightLimit - 20 || lPt.y < 54 || lPt.y > h - 94) {
        lCard.el.style.display = 'none';
        continue;
      }
      lCard.el.style.display = 'flex';
      lCard.csEl.textContent = lkp.callsign;
      lCard.varEl.textContent = BB.i18n.t('badge_lkp', { age: lkp.ageTurns });
      var lRawW = lCard.el.offsetWidth || 136;
      lCard.el.style.transform = 'translate3d(' + Math.round(lPt.x - lRawW * 0.5) + 'px,' + Math.round(lPt.y + 12 * npScale) + 'px,0) scale(' + npScale.toFixed(3) + ')';
      lCard.el.style.opacity = (npAlpha * 0.88).toFixed(3);
    }
    var lkKeys = Object.keys(this.lkpPool);
    for (var lk = 0; lk < lkKeys.length; lk++) {
      if (!activeLkps[lkKeys[lk]]) { this.lkpPool[lkKeys[lk]].el.remove(); delete this.lkpPool[lkKeys[lk]]; }
    }

    ctx.restore();
  };
})(window.BB = window.BB || {});
