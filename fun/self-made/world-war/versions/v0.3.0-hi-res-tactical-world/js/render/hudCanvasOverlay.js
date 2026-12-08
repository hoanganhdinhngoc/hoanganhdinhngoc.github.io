(function (WW) {
  'use strict';

  WW.HudCanvasOverlay = function (canvas, renderer) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.renderer = renderer;
    this.cachedRegions = null;
    this.cssWidth = 1280;
    this.cssHeight = 720;
    this.dpr = 1;
  };

  WW.HudCanvasOverlay.prototype.resize = function (w, h) {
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

  WW.HudCanvasOverlay.prototype.projectWrapped = function (wx, wy, wz, vp, w, h, camX) {
    var dx = WW.wrappedSignedDx(camX, wx);
    var targetWx = camX + dx;
    return WW.Math3D.projectPoint([targetWx, wy, wz], vp, w, h);
  };

  WW.HudCanvasOverlay.prototype.render = function (state, uiContext) {
    var ctx = this.ctx;
    var w = this.cssWidth || this.canvas.width;
    var h = this.cssHeight || this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!state || !this.renderer) return;

    var vp = this.renderer.lastVP;
    var cam = this.renderer.camera;
    if (!vp) return;

    ctx.save();
    ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    ctx.font = 'bold 11px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. Battleship Coordinate Rulers
    if (this.renderer.showGrid || cam.distance < 48) {
      var colStep = cam.distance > 90 ? 10 : (cam.distance > 48 ? 5 : (cam.distance > 22 ? 2 : 1));
      for (var col = 0; col < WW.GRID_W; col += colStep) {
        var pTop = this.projectWrapped(col + 0.5, 0.05, cam.targetZ, vp, w, h, cam.targetX);
        if (pTop && pTop.x >= 44 && pTop.x <= w - 16) {
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(pTop.x - 11, 46, 22, 14);
          ctx.fillStyle = '#888888';
          ctx.fillText(WW.colToLetters(col), pTop.x, 53);
        }
      }
      ctx.textAlign = 'left';
      var rowStep = cam.distance > 90 ? 10 : (cam.distance > 48 ? 5 : (cam.distance > 22 ? 2 : 1));
      for (var row = 0; row < WW.GRID_H; row += rowStep) {
        var pSide = this.projectWrapped(cam.targetX, 0.05, row + 0.5, vp, w, h, cam.targetX);
        if (pSide && pSide.y >= 68 && pSide.y <= h - 40) {
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(4, pSide.y - 7, 28, 14);
          ctx.fillStyle = '#888888';
          ctx.fillText(WW.rowToNumber(row), 6, pSide.y);
        }
      }
    }

    // 2. Clean Region Names inside territories when zoomed mid/close
    if (!this.cachedRegions || state.dirty.borders) {
      this.cachedRegions = WW.MapGenerator.computeRegionCenters(state.tiles);
    }
    if (cam.distance <= 62 && cam.distance >= 5.5) {
      ctx.font = '10px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var r = 0; r < this.cachedRegions.length; r++) {
        var reg = this.cachedRegions[r];
        if (reg.tileCount < 3) continue;
        var rpt = this.projectWrapped(reg.x, 0.03, reg.y, vp, w, h, cam.targetX);
        if (!rpt || rpt.x < 40 || rpt.x > w - 40 || rpt.y < 64 || rpt.y > h - 40) continue;
        ctx.fillStyle = 'rgba(145, 160, 168, 0.68)';
        ctx.fillText(reg.name.toUpperCase(), rpt.x, rpt.y);
      }
    }

    // 3. Projected Capital & City Labels
    var bKeys = Object.keys(state.buildings);
    for (var i = 0; i < bKeys.length; i++) {
      var b = state.buildings[bKeys[i]];
      if (!b.isCapital && cam.distance > 28) continue;
      if (!b.isCapital && b.type !== 'CITY' && cam.distance > 18) continue;

      var yOffset = b.isCapital ? 2.0 : 1.05;
      var pt = this.projectWrapped(b.x + 0.5, yOffset, b.y + 0.5, vp, w, h, cam.targetX);
      if (!pt || pt.x < 30 || pt.x > w - 30 || pt.y < 58 || pt.y > h - 30) continue;

      var isSelBldg = uiContext && uiContext.selectedTile && !uiContext.selectedUnitId &&
        uiContext.selectedTile.x === b.x && uiContext.selectedTile.y === b.y;
      var ownerTag = WW.NATIONS[b.owner] ? WW.NATIONS[b.owner].tag : b.owner;
      var label = b.isCapital
        ? ('★ ' + b.name.toUpperCase() + ' [' + ownerTag + ']')
        : (b.type === 'CITY' ? (b.name + ' L' + b.level) : ('[' + WW.BUILDINGS[b.type].code + ']'));

      ctx.font = b.isCapital ? 'bold 10.5px "JetBrains Mono", Consolas, monospace' : '9.5px "JetBrains Mono", Consolas, monospace';
      var tw = ctx.measureText(label).width + 8;
      ctx.fillStyle = isSelBldg ? '#88FFEE' : 'rgba(0, 0, 0, 0.85)';
      ctx.fillRect(pt.x - tw * 0.5, pt.y - 8, tw, 15);
      ctx.strokeStyle = isSelBldg ? '#88FFEE' : (b.owner === state.playerNationId ? '#DDEEFF' : '#777777');
      ctx.lineWidth = isSelBldg ? 1.5 : 1;
      ctx.strokeRect(pt.x - tw * 0.5, pt.y - 8, tw, 15);

      ctx.fillStyle = isSelBldg ? '#000000' : (b.owner === state.playerNationId ? '#FFFFFF' : '#CCCCCC');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x, pt.y - 0.5);
    }

    // 4. Projected Unit Callouts
    var uKeys = Object.keys(state.units);
    var pId = state.playerNationId;
    var showAllClose = cam.distance <= 24.0;
    for (var j = 0; j < uKeys.length; j++) {
      var u = state.units[uKeys[j]];
      if (WW.UNITS[u.type].stealth && !WW.Combat.isSubmarineVisibleTo(state, u, pId)) continue;
      var isSelected = uiContext && uiContext.selectedUnitId === u.id;
      var isHovered = uiContext && uiContext.hoveredTile && uiContext.hoveredTile.x === u.x && uiContext.hoveredTile.y === u.y;
      if (!showAllClose && !isSelected && !isHovered) continue;

      var vis = this.renderer.unitVisuals ? this.renderer.unitVisuals[u.id] : null;
      var vx = (vis ? vis.x : u.x) + 0.5;
      var vz = (vis ? vis.z : u.y) + 0.5;
      var hasBldg = !!WW.State.getBuildingAt(state, u.x, u.y);
      if (hasBldg) { vx += 0.24; vz += 0.24; }

      var def = WW.UNITS[u.type];
      var uY = (def.domain === WW.DOMAIN.AIR ? 1.45 : 0.80);
      var upt = this.projectWrapped(vx, uY, vz, vp, w, h, cam.targetX);
      if (!upt || upt.x < 24 || upt.x > w - 24 || upt.y < 58 || upt.y > h - 30) continue;

      var uTag = WW.NATIONS[u.owner] ? WW.NATIONS[u.owner].tag : u.owner;
      var extra = '';
      if (u.type === 'CARRIER') extra = ' ' + u.embarkedAircraft.length + '/' + u.aircraftCapacity;
      if (u.type === 'TRANSPORT_PLANE' && u.cargoUnit) extra = '+INF';
      if (u.nukes > 0) extra += '*N';

      var hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
      var bars = Math.max(1, Math.round(hpRatio * 4));
      var hpStr = '█'.repeat(bars) + '░'.repeat(4 - bars);
      var text = uTag + ':' + def.code + extra + ' ' + hpStr;

      ctx.font = 'bold 9.5px "JetBrains Mono", Consolas, monospace';
      var utw = ctx.measureText(text).width + 8;

      ctx.fillStyle = isSelected ? '#88FFEE' : 'rgba(0, 0, 0, 0.85)';
      ctx.fillRect(upt.x - utw * 0.5, upt.y - 24, utw, 13);
      ctx.strokeStyle = isSelected ? '#88FFEE' : (u.owner === pId ? '#DDEEFF' : '#777777');
      ctx.lineWidth = isSelected ? 1.5 : 1;
      ctx.strokeRect(upt.x - utw * 0.5, upt.y - 24, utw, 13);

      ctx.fillStyle = isSelected ? '#000000' : (u.owner === pId ? '#FFFFFF' : '#CCCCCC');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, upt.x, upt.y - 17.5);
    }

    // 5. Long-Range Attack / Cruise / Nuclear KM Labels Along Range Rings
    if (uiContext && uiContext.rangeRings && uiContext.rangeRings.length > 0 && uiContext.selectedTile) {
      var stTile = uiContext.selectedTile;
      for (var ri = 0; ri < uiContext.rangeRings.length; ri++) {
        var ring = uiContext.rangeRings[ri];
        var angle = -Math.PI * 0.35 + ri * 0.55;
        var drawR = ring.global ? 48 : ring.radius;
        var lx = stTile.x + 0.5 + Math.cos(angle) * drawR;
        var lz = Math.max(1.5, Math.min(WW.GRID_H - 1.5, stTile.y + 0.5 + Math.sin(angle) * drawR));
        var lpt = this.projectWrapped(lx, 0.14, lz, vp, w, h, cam.targetX);
        if (!lpt || lpt.x < 45 || lpt.x > w - 45 || lpt.y < 60 || lpt.y > h - 40) continue;

        var rLabel = WW.i18n.t(ring.labelKey) + (ring.global ? '' : (' · ' + ring.km.toLocaleString() + ' KM'));
        if (ring.locked) rLabel += ' [' + WW.i18n.t('tech_locked') + ']';
        ctx.font = 'bold 9.5px "JetBrains Mono", Consolas, monospace';
        var ltw = ctx.measureText(rLabel).width + 10;
        var rStroke = ring.kind === 'NUKE' ? '#FF7578' : (ring.kind === 'CRUISE' ? '#FFE07A' : '#FFBD70');
        ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
        ctx.fillRect(lpt.x - ltw * 0.5, lpt.y - 8, ltw, 15);
        ctx.strokeStyle = rStroke;
        ctx.lineWidth = ring.locked ? 0.8 : 1.2;
        ctx.strokeRect(lpt.x - ltw * 0.5, lpt.y - 8, ltw, 15);
        ctx.fillStyle = ring.locked ? '#999999' : rStroke;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rLabel, lpt.x, lpt.y - 0.5);
      }
    }

    // 6. Right-Click Strike OR Motion Path Cost Cursor Badge
    if (uiContext && uiContext.hoverAttackArc) {
      var ha = uiContext.hoverAttackArc;
      var apt = this.projectWrapped(ha.x2 + 0.5, 0.35, ha.y2 + 0.5, vp, w, h, cam.targetX);
      if (apt) {
        var abg = ha.isNuke ? WW.i18n.t('rmb_nuke_badge') : (ha.isCruise ? WW.i18n.t('rmb_cruise_badge') : WW.i18n.t('rmb_attack_badge'));
        ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';
        var abw = ctx.measureText(abg).width + 10;
        ctx.fillStyle = ha.isNuke ? '#FF7578' : '#FFBD70';
        ctx.fillRect(apt.x - abw * 0.5, apt.y - 26, abw, 15);
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(abg, apt.x, apt.y - 18.5);
      }
    } else if (uiContext && uiContext.previewPath && uiContext.previewPath.length >= 2 && uiContext.selectedUnitId) {
      var selU = state.units[uiContext.selectedUnitId];
      var destPt = uiContext.previewPath[uiContext.previewPath.length - 1];
      var reachCell = uiContext.reachableMap && uiContext.reachableMap[destPt.y * WW.GRID_W + destPt.x];
      if (selU && reachCell) {
        var bpt = this.projectWrapped(destPt.x + 0.5, 0.30, destPt.y + 0.5, vp, w, h, cam.targetX);
        if (bpt) {
          var badge = 'RMB · ' + WW.i18n.t('move_path_cost', { cost: reachCell.cost, max: selU.moveLeft });
          if (reachCell.crossedNeutral) badge += ' (' + WW.i18n.t('move_path_neutral') + ')';
          ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';
          var btw = ctx.measureText(badge).width + 10;
          ctx.fillStyle = '#88FFEE';
          ctx.fillRect(bpt.x - btw * 0.5, bpt.y - 24, btw, 15);
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badge, bpt.x, bpt.y - 16.5);
        }
      }
    }

    ctx.restore();
  };
})(window.WW = window.WW || {});
