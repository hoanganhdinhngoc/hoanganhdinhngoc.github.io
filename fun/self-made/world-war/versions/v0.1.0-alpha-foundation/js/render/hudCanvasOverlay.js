(function (WW) {
  'use strict';

  WW.HudCanvasOverlay = function (canvas, renderer) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.renderer = renderer;
  };

  WW.HudCanvasOverlay.prototype.resize = function (w, h) {
    var width = Math.max(320, Math.floor(w));
    var height = Math.max(240, Math.floor(h));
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
    var w = this.canvas.width;
    var h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!state || !this.renderer) return;

    var vp = this.renderer.lastVP;
    var cam = this.renderer.camera;
    if (!vp) return;

    // 1. Battleship Coordinate Axis Rulers (Top Columns A..DH & Left Rows 01..56)
    ctx.save();
    ctx.font = 'bold 11px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var colStep = cam.distance > 48 ? 4 : (cam.distance > 25 ? 2 : 1);
    for (var col = 0; col < WW.GRID_W; col += colStep) {
      var pTop = this.projectWrapped(col + 0.5, 0.35, cam.targetZ, vp, w, h, cam.targetX);
      if (pTop && pTop.x >= 44 && pTop.x <= w - 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(pTop.x - 11, 46, 22, 15);
        ctx.fillStyle = '#BBBBBB';
        ctx.fillText(WW.colToLetters(col), pTop.x, 54);
      }
    }

    ctx.textAlign = 'left';
    var rowStep = cam.distance > 48 ? 4 : (cam.distance > 25 ? 2 : 1);
    for (var row = 0; row < WW.GRID_H; row += rowStep) {
      var pSide = this.projectWrapped(cam.targetX, 0.35, row + 0.5, vp, w, h, cam.targetX);
      if (pSide && pSide.y >= 68 && pSide.y <= h - 40) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(4, pSide.y - 8, 26, 15);
        ctx.fillStyle = '#BBBBBB';
        ctx.fillText(WW.rowToNumber(row), 7, pSide.y);
      }
    }

    // 2. Projected Capital & City Labels
    var bKeys = Object.keys(state.buildings);
    for (var i = 0; i < bKeys.length; i++) {
      var b = state.buildings[bKeys[i]];
      if (!b.isCapital && cam.distance > 22) continue;
      if (!b.isCapital && b.type !== 'CITY' && cam.distance > 16) continue;

      var tile = state.tiles[b.y * WW.GRID_W + b.x];
      var elev = tile ? tile.elevation : 0.45;
      var yOffset = b.isCapital ? elev + 2.05 : elev + 1.15;
      var pt = this.projectWrapped(b.x + 0.5, yOffset, b.y + 0.5, vp, w, h, cam.targetX);
      if (!pt || pt.x < 30 || pt.x > w - 30 || pt.y < 60 || pt.y > h - 30) continue;

      var ownerTag = WW.NATIONS[b.owner] ? WW.NATIONS[b.owner].tag : b.owner;
      var label = b.isCapital
        ? ('★ ' + b.name.toUpperCase() + ' [' + ownerTag + ']')
        : (b.type === 'CITY' ? (b.name + ' L' + b.level) : ('[' + WW.BUILDINGS[b.type].code + ']'));

      ctx.font = b.isCapital ? 'bold 11px "JetBrains Mono", Consolas, monospace' : '10px "JetBrains Mono", Consolas, monospace';
      var tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.fillRect(pt.x - tw * 0.5, pt.y - 9, tw, 16);
      ctx.strokeStyle = b.owner === state.playerNationId ? '#FFFFFF' : (b.isCapital ? '#AAAAAA' : '#555555');
      ctx.lineWidth = 1;
      ctx.strokeRect(pt.x - tw * 0.5, pt.y - 9, tw, 16);

      ctx.fillStyle = b.owner === state.playerNationId ? '#FFFFFF' : '#DDDDDD';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x, pt.y - 1);
    }

    // 3. Projected Unit Tactical Micro-Tags & ASCII HP Bars
    var uKeys = Object.keys(state.units);
    var pId = state.playerNationId;
    var showDetail = cam.distance <= 21;
    var showCompact = cam.distance <= 38;
    for (var j = 0; j < uKeys.length; j++) {
      var u = state.units[uKeys[j]];
      if (WW.UNITS[u.type].stealth && !WW.Combat.isSubmarineVisibleTo(state, u, pId)) continue;
      var isSelected = uiContext && uiContext.selectedUnitId === u.id;
      if (!showCompact && !isSelected) continue;
      if (!showDetail && u.owner !== pId && !isSelected) continue;

      var uTile = state.tiles[u.y * WW.GRID_W + u.x];
      var uElev = uTile ? uTile.elevation : 0.0;
      var def = WW.UNITS[u.type];
      var uY = (def.domain === WW.DOMAIN.AIR ? Math.max(uElev, 0.4) + 1.85 : uElev + 0.72);
      var hasBldg = !!WW.State.getBuildingAt(state, u.x, u.y);
      var ux = u.x + 0.5 + (hasBldg ? 0.24 : 0);
      var uz = u.y + 0.5 + (hasBldg ? 0.24 : 0);

      var upt = this.projectWrapped(ux, uY, uz, vp, w, h, cam.targetX);
      if (!upt || upt.x < 24 || upt.x > w - 24 || upt.y < 60 || upt.y > h - 30) continue;

      var uTag = WW.NATIONS[u.owner] ? WW.NATIONS[u.owner].tag : u.owner;
      var extra = '';
      if (u.type === 'CARRIER') extra = ' ' + u.embarkedAircraft.length + '/' + u.aircraftCapacity;
      if (u.type === 'TRANSPORT_PLANE' && u.cargoUnit) extra = '+INF';
      if (u.nukes > 0) extra += '*N';

      var hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
      var bars = Math.max(1, Math.round(hpRatio * 4));
      var hpStr = '█'.repeat(bars) + '░'.repeat(4 - bars);
      var text = (showDetail || isSelected) ? (uTag + ':' + def.code + extra + ' ' + hpStr) : def.code;

      ctx.font = 'bold 9.5px "JetBrains Mono", Consolas, monospace';
      var utw = ctx.measureText(text).width + 6;

      ctx.fillStyle = isSelected ? '#FFFFFF' : 'rgba(0, 0, 0, 0.82)';
      ctx.fillRect(upt.x - utw * 0.5, upt.y - 7, utw, 13);
      ctx.strokeStyle = u.owner === pId ? '#FFFFFF' : '#777777';
      ctx.lineWidth = isSelected ? 1.5 : 1;
      ctx.strokeRect(upt.x - utw * 0.5, upt.y - 7, utw, 13);

      ctx.fillStyle = isSelected ? '#000000' : (u.owner === pId ? '#FFFFFF' : '#CCCCCC');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, upt.x, upt.y - 0.5);
    }

    ctx.restore();
  };
})(window.WW = window.WW || {});
