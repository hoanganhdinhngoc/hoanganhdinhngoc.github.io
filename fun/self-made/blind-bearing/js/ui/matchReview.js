(function (BB) {
  'use strict';

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtNum(n) {
    var v = Number(n) || 0;
    return Math.round(v).toLocaleString('en-US');
  }

  function fmtDelta(n) {
    var v = Math.round(Number(n) || 0);
    return (v > 0 ? '+' : '') + v.toLocaleString('en-US');
  }

  function pct(num, den) {
    if (!den || den <= 0) return 0;
    return Math.round((num / den) * 100);
  }

  function computeGrade(winnerStats, loserStats, isWinner, victoryReason) {
    if (!winnerStats) return 'B';
    var acc = pct(winnerStats.shotsHit, winnerStats.shotsFired);
    var survival = 1 - Math.min(1, (winnerStats.shipsLost || 0) / 6);
    var kills = winnerStats.shipsSunk || 0;
    var recon = (winnerStats.radarSweeps || 0) + (winnerStats.sonarPings || 0) + (winnerStats.satellitesUsed || 0);
    var score = acc * 0.42 + survival * 38 + Math.min(20, kills * 3.4) + Math.min(10, recon * 1.1);
    if (victoryReason === 'ANNIHILATION' && (winnerStats.shipsLost || 0) <= 1) score += 8;
    if (!isWinner) score *= 0.68;
    if (score >= 82) return 'S';
    if (score >= 68) return 'A';
    if (score >= 52) return 'B';
    if (score >= 38) return 'C';
    return 'D';
  }

  function reasonLabelKey(reason) {
    if (reason === 'DEADLOCK_CONTROL') return 'win_reason_deadlock';
    if (reason === 'COMBAT_INEFFECTIVE') return 'win_reason_ineffective';
    if (reason === 'STRATEGIC_DOMINANCE') return 'win_reason_dominance';
    return 'win_reason_annihilation';
  }

  function getWeaponCats() {
    return [
      { key: 'artillery', label: BB.i18n.t('rv_cat_artillery') },
      { key: 'cruise',    label: BB.i18n.t('rv_cat_cruise') },
      { key: 'air',       label: BB.i18n.t('rv_cat_air') },
      { key: 'torpedo',   label: BB.i18n.t('rv_cat_torpedo') },
      { key: 'asw',       label: BB.i18n.t('rv_cat_asw') },
      { key: 'mine',      label: BB.i18n.t('rv_cat_mine') }
    ];
  }

  function normalizeTimeline(timeline, blueTotal, redTotal) {
    var raw = (timeline && timeline.length >= 2) ? timeline : [
      { turn: 0, blueHp: 100, redHp: 100, blueAlive: blueTotal || 0, redAlive: redTotal || 0 },
      { turn: 1, blueHp: 100, redHp: 100, blueAlive: blueTotal || 0, redAlive: redTotal || 0 }
    ];
    var startB = raw[0].blueHp || 0;
    var startR = raw[0].redHp || 0;
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      out.push({
        turn: Number(p.turn) || 0,
        blueHp: Number(p.blueHp) || 0,
        redHp: Number(p.redHp) || 0,
        blueAlive: p.blueAlive !== undefined ? (Number(p.blueAlive) || 0) : (blueTotal || 0),
        redAlive: p.redAlive !== undefined ? (Number(p.redAlive) || 0) : (redTotal || 0),
        blueDmg: p.blueDmg !== undefined ? (Number(p.blueDmg) || 0) : Math.max(0, startR - (Number(p.redHp) || 0)),
        redDmg: p.redDmg !== undefined ? (Number(p.redDmg) || 0) : Math.max(0, startB - (Number(p.blueHp) || 0)),
        deadlockActive: !!p.deadlockActive
      });
    }
    return out;
  }

  function getTimelineGeom(pts, mode) {
    var W = 520, H = 198, padL = 44, padR = 16, padT = 22, padB = 28;
    var pw = W - padL - padR, ph = H - padT - padB;
    var maxTurn = Math.max(1, pts[pts.length - 1].turn);
    var maxY = 1;
    for (var i = 0; i < pts.length; i++) {
      if (mode === 'ships') {
        maxY = Math.max(maxY, pts[i].blueAlive, pts[i].redAlive);
      } else if (mode === 'dmg') {
        maxY = Math.max(maxY, pts[i].blueDmg, pts[i].redDmg);
      } else {
        maxY = Math.max(maxY, pts[i].blueHp, pts[i].redHp);
      }
    }
    if (mode === 'ships') {
      maxY = Math.max(2, Math.ceil(maxY));
    } else if (mode === 'dmg') {
      maxY = Math.max(50, Math.ceil(maxY / 50) * 50);
    } else {
      maxY = Math.max(100, Math.ceil(maxY / 100) * 100);
    }
    return {
      W: W, H: H, padL: padL, padR: padR, padT: padT, padB: padB,
      pw: pw, ph: ph, maxTurn: maxTurn, maxY: maxY,
      sx: function (t) { return padL + (t / maxTurn) * pw; },
      sy: function (v) { return padT + ph - ((v || 0) / maxY) * ph; }
    };
  }

  function getTlVal(pt, side, mode) {
    if (mode === 'ships') return side === 'BLUE' ? pt.blueAlive : pt.redAlive;
    if (mode === 'dmg') return side === 'BLUE' ? pt.blueDmg : pt.redDmg;
    return side === 'BLUE' ? pt.blueHp : pt.redHp;
  }

  function buildTimelineSvg(pts, deadlockTurn, blueFac, redFac, mode, hidden) {
    var m = mode || 'hp';
    var h = hidden || { blue: false, red: false };
    var g = getTimelineGeom(pts, m);
    var bPath = '', rPath = '', bDots = '', rDots = '';
    for (var k = 0; k < pts.length; k++) {
      var x = g.sx(pts[k].turn).toFixed(1);
      var bv = getTlVal(pts[k], 'BLUE', m);
      var rv = getTlVal(pts[k], 'RED', m);
      var by = g.sy(bv).toFixed(1);
      var ry = g.sy(rv).toFixed(1);
      bPath += (k === 0 ? 'M' : 'L') + x + ',' + by + ' ';
      rPath += (k === 0 ? 'M' : 'L') + x + ',' + ry + ' ';
      bDots += '<circle cx="' + x + '" cy="' + by + '" r="2.6" fill="#3cf2d8" stroke="#041016" stroke-width="1"/>';
      rDots += '<circle cx="' + x + '" cy="' + ry + '" r="2.6" fill="#ff6b5e" stroke="#041016" stroke-width="1"/>';
    }
    var x0 = g.sx(pts[0].turn).toFixed(1);
    var xN = g.sx(pts[pts.length - 1].turn).toFixed(1);
    var yB = (g.padT + g.ph).toFixed(1);
    var bArea = bPath + 'L' + xN + ',' + yB + ' L' + x0 + ',' + yB + ' Z';
    var rArea = rPath + 'L' + xN + ',' + yB + ' L' + x0 + ',' + yB + ' Z';

    var grid = '';
    var ySteps = (m === 'ships') ? Math.min(6, g.maxY) : 4;
    for (var gy = 0; gy <= ySteps; gy++) {
      var val = Math.round((g.maxY * gy) / ySteps);
      var yy = (g.padT + g.ph - (g.ph * gy) / ySteps).toFixed(1);
      grid += '<line x1="' + g.padL + '" y1="' + yy + '" x2="' + (g.W - g.padR) + '" y2="' + yy + '" stroke="rgba(160,190,210,0.14)" stroke-width="1"/>';
      grid += '<text x="' + (g.padL - 6) + '" y="' + (parseFloat(yy) + 3) + '" text-anchor="end" fill="#7c96aa" font-size="9">' + val + '</text>';
    }
    var xStep = g.maxTurn <= 8 ? 1 : (g.maxTurn <= 16 ? 2 : 5);
    for (var xt = 0; xt <= g.maxTurn; xt += xStep) {
      var xx = g.sx(xt).toFixed(1);
      grid += '<text x="' + xx + '" y="' + (g.H - 8) + '" text-anchor="middle" fill="#7c96aa" font-size="9">T' + xt + '</text>';
    }

    var dlLine = '';
    if (deadlockTurn && deadlockTurn > 0 && deadlockTurn <= g.maxTurn) {
      var dx = g.sx(deadlockTurn).toFixed(1);
      dlLine =
        '<line x1="' + dx + '" y1="' + g.padT + '" x2="' + dx + '" y2="' + (g.padT + g.ph) + '" stroke="#ff5e52" stroke-width="1.5" stroke-dasharray="4 3"/>' +
        '<text x="' + dx + '" y="' + (g.padT - 6) + '" text-anchor="middle" fill="#ff766a" font-size="8.5" font-weight="bold">DEADLOCK T' + deadlockTurn + '</text>';
    }

    var blueLayer = h.blue ? '' : (
      '<path d="' + bArea + '" fill="rgba(60,242,216,0.12)"/>' +
      '<path d="' + bPath + '" fill="none" stroke="#3cf2d8" stroke-width="2.2"/>' +
      bDots
    );
    var redLayer = h.red ? '' : (
      '<path d="' + rArea + '" fill="rgba(255,107,94,0.12)"/>' +
      '<path d="' + rPath + '" fill="none" stroke="#ff6b5e" stroke-width="2.2"/>' +
      rDots
    );

    var hoverOverlay =
      '<g class="rv-tl-hover" style="display:none;pointer-events:none;">' +
      '  <line class="rv-crosshair" x1="0" y1="' + g.padT + '" x2="0" y2="' + (g.padT + g.ph) + '" stroke="rgba(220,246,255,0.55)" stroke-width="1.2" stroke-dasharray="3 2"/>' +
      '  <rect class="rv-turn-tag-bg" x="0" y="' + (g.padT + g.ph + 3) + '" width="30" height="14" rx="2" fill="#3cf2d8"/>' +
      '  <text class="rv-turn-tag-txt" x="15" y="' + (g.padT + g.ph + 13) + '" text-anchor="middle" fill="#041518" font-size="8.5" font-weight="bold">T0</text>' +
      '  <circle class="rv-dot-blue-halo" cx="0" cy="0" r="8" fill="rgba(60,242,216,0.22)"' + (h.blue ? ' style="display:none"' : '') + '/>' +
      '  <circle class="rv-dot-blue" cx="0" cy="0" r="4.2" fill="#3cf2d8" stroke="#ffffff" stroke-width="1.5"' + (h.blue ? ' style="display:none"' : '') + '/>' +
      '  <circle class="rv-dot-red-halo" cx="0" cy="0" r="8" fill="rgba(255,107,94,0.22)"' + (h.red ? ' style="display:none"' : '') + '/>' +
      '  <circle class="rv-dot-red" cx="0" cy="0" r="4.2" fill="#ff6b5e" stroke="#ffffff" stroke-width="1.5"' + (h.red ? ' style="display:none"' : '') + '/>' +
      '</g>';

    return (
      '<svg viewBox="0 0 ' + g.W + ' ' + g.H + '" class="rv-svg rv-tl-svg" data-tl-mode="' + esc(m) + '">' +
      grid + dlLine + blueLayer + redLayer + hoverOverlay +
      '<rect class="rv-tl-hit" x="' + g.padL + '" y="' + g.padT + '" width="' + g.pw + '" height="' + g.ph + '" fill="transparent"/>' +
      '</svg>'
    );
  }

  function sumWeaponDmg(wpnObj) {
    var cats = ['artillery', 'cruise', 'air', 'torpedo', 'asw', 'mine'];
    var total = 0;
    for (var i = 0; i < cats.length; i++) total += Number(wpnObj[cats[i]]) || 0;
    return total;
  }

  function buildWeaponChartSvg(blueWpn, redWpn, blueFac, redFac, mode) {
    var m = mode || 'raw';
    var cats = getWeaponCats();
    var bSum = sumWeaponDmg(blueWpn);
    var rSum = sumWeaponDmg(redWpn);
    var W = 520, H = 198, padL = 44, padR = 14, padT = 22, padB = 34;
    var pw = W - padL - padR, ph = H - padT - padB;
    var maxV = m === 'share' ? 100 : 50;
    if (m === 'raw') {
      for (var i = 0; i < cats.length; i++) {
        maxV = Math.max(maxV, (blueWpn[cats[i].key] || 0), (redWpn[cats[i].key] || 0));
      }
      maxV = Math.ceil(maxV / 50) * 50;
    }

    var g = '';
    for (var gy = 0; gy <= 4; gy++) {
      var val = Math.round((maxV * gy) / 4);
      var yy = (padT + ph - (ph * gy) / 4).toFixed(1);
      g += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '" stroke="rgba(160,190,210,0.14)" stroke-width="1"/>';
      g += '<text x="' + (padL - 6) + '" y="' + (parseFloat(yy) + 3) + '" text-anchor="end" fill="#7c96aa" font-size="9">' + val + (m === 'share' ? '%' : '') + '</text>';
    }

    var slotW = pw / cats.length;
    var barW = Math.min(20, slotW * 0.30);
    for (var c = 0; c < cats.length; c++) {
      var ck = cats[c].key;
      var rawB = Number(blueWpn[ck]) || 0;
      var rawR = Number(redWpn[ck]) || 0;
      var bv = m === 'share' ? pct(rawB, bSum) : rawB;
      var rv = m === 'share' ? pct(rawR, rSum) : rawR;
      var sx0 = padL + c * slotW;
      var cx = sx0 + slotW * 0.5;
      var bh = (bv / maxV) * ph, rh = (rv / maxV) * ph;
      var by = padT + ph - bh, ry = padT + ph - rh;
      var bLbl = m === 'share' ? (bv + '%') : String(bv);
      var rLbl = m === 'share' ? (rv + '%') : String(rv);
      g += '<g class="rv-wpn-slot" data-cat="' + esc(ck) + '">';
      g += '<rect class="rv-wpn-bg" x="' + (sx0 + 2).toFixed(1) + '" y="' + padT + '" width="' + (slotW - 4).toFixed(1) + '" height="' + (ph + 24) + '" rx="3"/>';
      g += '<rect x="' + (cx - barW - 2).toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, bh).toFixed(1) + '" fill="#3cf2d8" opacity="0.90"/>';
      g += '<rect x="' + (cx + 2).toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, rh).toFixed(1) + '" fill="#ff6b5e" opacity="0.90"/>';
      if (bv > 0) g += '<text x="' + (cx - barW * 0.5 - 2).toFixed(1) + '" y="' + (by - 4).toFixed(1) + '" text-anchor="middle" fill="#a8f7ea" font-size="8.2">' + bLbl + '</text>';
      if (rv > 0) g += '<text x="' + (cx + barW * 0.5 + 2).toFixed(1) + '" y="' + (ry - 4).toFixed(1) + '" text-anchor="middle" fill="#ffc4be" font-size="8.2">' + rLbl + '</text>';
      g += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" fill="#9fb6c8" font-size="9">' + esc(cats[c].label) + '</text>';
      g += '</g>';
    }

    return (
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="rv-svg rv-wpn-svg" data-wpn-mode="' + esc(m) + '">' +
      g +
      '<g font-size="9" font-weight="bold">' +
      '<rect x="' + (W - 108) + '" y="4" width="9" height="8" fill="#3cf2d8"/>' +
      '<text x="' + (W - 95) + '" y="11" fill="#b9f8ee">' + esc(blueFac) + '</text>' +
      '<rect x="' + (W - 58) + '" y="4" width="9" height="8" fill="#ff6b5e"/>' +
      '<text x="' + (W - 45) + '" y="11" fill="#ffc4be">' + esc(redFac) + '</text>' +
      '</g>' +
      '</svg>'
    );
  }

  function buildEfficiencyGauges(bStat, rStat, blueFac, redFac, blueTotal, redTotal) {
    var bAcc = pct(bStat.shotsHit, bStat.shotsFired);
    var rAcc = pct(rStat.shotsHit, rStat.shotsFired);
    var bTot = Math.max(1, blueTotal || 6);
    var rTot = Math.max(1, redTotal || 6);
    var bSurv = pct(Math.max(0, bTot - (bStat.shipsLost || 0)), bTot);
    var rSurv = pct(Math.max(0, rTot - (rStat.shipsLost || 0)), rTot);
    var bInt = pct(rStat.cruiseIntercepted, rStat.cruiseFired);
    var rInt = pct(bStat.cruiseIntercepted, bStat.cruiseFired);

    function gauge(key, label, bVal, rVal) {
      return (
        '<div class="rv-gauge-row" data-gauge="' + key + '">' +
        '  <div class="rv-gauge-lbl"><span>' + esc(blueFac) + ' ' + bVal + '%</span><strong>' + esc(label) + '</strong><span>' + rVal + '% ' + esc(redFac) + '</span></div>' +
        '  <div class="rv-gauge-track">' +
        '    <div class="rv-gauge-left"><div class="rv-bar-blue" style="width:' + Math.min(100, bVal) + '%"></div></div>' +
        '    <div class="rv-gauge-right"><div class="rv-bar-red" style="width:' + Math.min(100, rVal) + '%"></div></div>' +
        '  </div>' +
        '</div>'
      );
    }

    return (
      '<div class="rv-eff-wrap">' +
      '<div class="rv-gauges">' +
      gauge('acc', BB.i18n.t('rv_g_accuracy'), bAcc, rAcc) +
      gauge('surv', BB.i18n.t('rv_g_survival'), bSurv, rSurv) +
      gauge('int', BB.i18n.t('rv_g_intercept'), bInt, rInt) +
      '<div class="rv-gauge-extras">' +
      '  <div><span>' + esc(BB.i18n.t('rv_radar_pings')) + ':</span> <b class="rv-blue">' + (bStat.radarSweeps || 0) + '/' + (bStat.sonarPings || 0) + '</b> · <b class="rv-red">' + (rStat.radarSweeps || 0) + '/' + (rStat.sonarPings || 0) + '</b></div>' +
      '  <div><span>' + esc(BB.i18n.t('rv_air_ops')) + ':</span> <b class="rv-blue">' + (bStat.airStrikes || 0) + '/' + (bStat.capLaunched || 0) + '</b> · <b class="rv-red">' + (rStat.airStrikes || 0) + '/' + (rStat.capLaunched || 0) + '</b></div>' +
      '  <div><span>' + esc(BB.i18n.t('rv_mines_ops')) + ':</span> <b class="rv-blue">' + (bStat.minesLaid || 0) + ' (' + (bStat.minesTriggered || 0) + ')</b> · <b class="rv-red">' + (rStat.minesLaid || 0) + ' (' + (rStat.minesTriggered || 0) + ')</b></div>' +
      '</div>' +
      '</div>' +
      '<div class="rv-tooltip rv-eff-tip"></div>' +
      '</div>'
    );
  }

  function buildShipRowsData(state, stats, mvpOut) {
    var rows = [];
    var blueTotal = 0, redTotal = 0;
    var shipKeys = Object.keys(state.ships || {});
    var mvpId = null, mvpScore = -1;
    for (var i = 0; i < shipKeys.length; i++) {
      var s = state.ships[shipKeys[i]];
      if (s.side === 'BLUE') blueTotal++;
      else if (s.side === 'RED') redTotal++;
      var ps = (stats.perShip && stats.perShip[s.id]) || { shots: 0, hits: 0, dmgDealt: 0, dmgTaken: 0, kills: 0, minesLaid: 0, weaponDamage: {} };
      var mScore = (ps.dmgDealt || 0) + (ps.kills || 0) * 140 + (s.sunk ? 0 : 40);
      if (mScore > mvpScore) { mvpScore = mScore; mvpId = s.id; }
      var tot = BB.getShipTotalHp(s);
      var v = BB.getVariant(s.variantId);
      var cls = BB.CLASSES[s.classId];
      var name = v ? BB.i18n.t(v.nameKey) : (cls ? BB.i18n.t(cls.nameKey) : s.classId);
      rows.push({
        ship: s, ps: ps, name: name,
        hp: tot.hp, maxHp: tot.maxHp,
        acc: pct(ps.hits, ps.shots),
        dmgDealt: ps.dmgDealt || 0,
        dmgTaken: ps.dmgTaken || 0,
        kills: ps.kills || 0
      });
    }
    if (mvpOut) {
      mvpOut.mvpId = mvpId;
      mvpOut.mvpScore = mvpScore;
      mvpOut.blueTotal = blueTotal;
      mvpOut.redTotal = redTotal;
    }
    return rows;
  }

  function sortRows(rows, sortKey, sortDir) {
    var copy = rows.slice();
    var dir = sortDir === 'asc' ? 1 : -1;
    copy.sort(function (a, b) {
      if (sortKey === 'side') {
        if (a.ship.side !== b.ship.side) return (a.ship.side === 'BLUE' ? -1 : 1) * dir;
        return b.dmgDealt - a.dmgDealt;
      }
      if (sortKey === 'name') return a.name.localeCompare(b.name) * dir;
      var va = Number(a[sortKey]) || 0;
      var vb = Number(b[sortKey]) || 0;
      if (va !== vb) return (va - vb) * dir;
      return (b.dmgDealt - a.dmgDealt);
    });
    return copy;
  }

  function buildLedgerBodyHtml(rows, filterSide, sortKey, sortDir, expandedIds, blueFacCode, redFacCode, mvpId, mvpScore) {
    var sorted = sortRows(rows, sortKey || 'side', sortDir || 'asc');
    var cats = getWeaponCats();
    var html = '';
    for (var r = 0; r < sorted.length; r++) {
      var it = sorted[r];
      var sh = it.ship;
      if (filterSide && filterSide !== 'ALL' && sh.side !== filterSide) continue;
      var isMvp = sh.id === mvpId && mvpScore > 0;
      var fCode = sh.side === 'RED' ? redFacCode : blueFacCode;
      var isExp = !!(expandedIds && expandedIds[sh.id]);

      html +=
        '<tr class="rv-ship-row' + (sh.sunk ? ' rv-sunk' : '') + (isMvp ? ' rv-mvp' : '') + (isExp ? ' expanded' : '') + '" data-ship-id="' + esc(sh.id) + '">' +
        '  <td><span class="rv-side-tag ' + (sh.side === 'BLUE' ? 'tag-blue' : 'tag-red') + '">' + esc(fCode) + '</span></td>' +
        '  <td><span class="rv-caret">' + (isExp ? '▾' : '▸') + '</span>' + (isMvp ? '<span class="rv-star">★ MVP</span> ' : '') + esc(it.name) + '</td>' +
        '  <td class="rv-num">' + (sh.sunk ? '<span class="rv-dead">' + esc(BB.i18n.t('rv_sunk')) + '</span>' : (it.hp + '/' + it.maxHp)) + '</td>' +
        '  <td class="rv-num">' + (it.ps.shots || 0) + '/' + (it.ps.hits || 0) + ' (' + it.acc + '%)</td>' +
        '  <td class="rv-num"><b>' + it.dmgDealt + '</b></td>' +
        '  <td class="rv-num">' + it.dmgTaken + '</td>' +
        '  <td class="rv-num">' + it.kills + '</td>' +
        '</tr>';

      if (isExp) {
        var secsHtml = '';
        var secs = sh.sections || [];
        for (var si = 0; si < secs.length; si++) {
          var sec = secs[si];
          var sp = pct(Math.max(0, sec.hp), sec.maxHp);
          var cls = sec.hp <= 0 ? 'dead' : (sec.hp < sec.maxHp * 0.65 ? 'dmg' : 'ok');
          var sLbl = sec.labelKey ? BB.i18n.t(sec.labelKey) : (sec.id || ('S' + (si + 1)));
          secsHtml +=
            '<div class="rv-sec-chip">' +
            '  <div class="rv-sec-top"><span>' + esc(sLbl) + '</span><b>' + Math.max(0, sec.hp) + '/' + sec.maxHp + '</b></div>' +
            '  <div class="rv-sec-bar"><div class="rv-sec-fill ' + cls + '" style="width:' + sp + '%"></div></div>' +
            '</div>';
        }
        var wd = it.ps.weaponDamage || {};
        var wPills = '';
        for (var ci = 0; ci < cats.length; ci++) {
          var dVal = Number(wd[cats[ci].key]) || 0;
          if (dVal > 0) {
            wPills += '<span class="rv-wpn-pill">' + esc(cats[ci].label) + ': <b>' + dVal + '</b></span>';
          }
        }
        if (!wPills) wPills = '<span class="rv-hint">' + esc(BB.i18n.t('rv_no_dmg')) + '</span>';
        var net = it.dmgDealt - it.dmgTaken;
        html +=
          '<tr class="rv-detail-row"><td colspan="7">' +
          '  <div class="rv-detail-grid">' +
          '    <div><div class="rv-detail-lbl">' + esc(BB.i18n.t('rv_compartments')) + '</div><div class="rv-sec-grid">' + secsHtml + '</div></div>' +
          '    <div>' +
          '      <div class="rv-detail-lbl">' + esc(BB.i18n.t('rv_wpn_mix')) + '</div>' +
          '      <div class="rv-wpn-pills">' + wPills + '</div>' +
          '      <div class="rv-detail-meta">' +
          '        <span>' + esc(BB.i18n.t('rv_net_dmg')) + ': <b class="' + (net >= 0 ? 'rv-blue' : 'rv-red') + '">' + fmtDelta(net) + '</b></span>' +
          '        <span>' + esc(BB.i18n.t('rv_col_shots')) + ': <b>' + (it.ps.shots || 0) + '/' + (it.ps.hits || 0) + ' (' + it.acc + '%)</b></span>' +
          ((it.ps.minesLaid || 0) > 0 ? '<span>' + esc(BB.i18n.t('rv_cat_mine')) + ': <b>' + it.ps.minesLaid + '</b></span>' : '') +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '</td></tr>';
      }
    }
    return html;
  }

  function positionTooltip(tipEl, wrapEl, clientX, clientY) {
    var rect = wrapEl.getBoundingClientRect();
    var relX = clientX - rect.left;
    var relY = clientY - rect.top;
    var tipW = tipEl.offsetWidth || 190;
    var tipH = tipEl.offsetHeight || 86;
    var left = (relX > rect.width * 0.56) ? (relX - tipW - 14) : (relX + 14);
    var top = relY - tipH * 0.45;
    left = Math.max(4, Math.min(rect.width - tipW - 4, left));
    top = Math.max(4, Math.min(rect.height - tipH - 4, top));
    tipEl.style.left = Math.round(left) + 'px';
    tipEl.style.top = Math.round(top) + 'px';
  }

  BB.MatchReview = {
    renderHtml: function (state) {
      var stats = state.stats || { sides: { BLUE: {}, RED: {} }, perShip: {}, timeline: [] };
      var bStat = (stats.sides && stats.sides.BLUE) || {};
      var rStat = (stats.sides && stats.sides.RED) || {};
      var bWpn = bStat.weaponDamage || {};
      var rWpn = rStat.weaponDamage || {};

      var blueFacCode = (state.factions && state.factions.BLUE) || 'UFN';
      var redFacCode = (state.factions && state.factions.RED) || 'CRN';
      var imgFacs = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.images && BB.ASSET_MANIFEST.images.factions) || {};
      var blueFacDef = (BB.FACTIONS && BB.FACTIONS[blueFacCode]) || null;
      var redFacDef = (BB.FACTIONS && BB.FACTIONS[redFacCode]) || null;
      var blueFacName = blueFacDef ? BB.i18n.t(blueFacDef.nameKey) : blueFacCode;
      var redFacName = redFacDef ? BB.i18n.t(redFacDef.nameKey) : redFacCode;
      var blueLogo = imgFacs[blueFacCode] || '';
      var redLogo = imgFacs[redFacCode] || '';

      var winSide = state.winner || null;
      var isDraw = !winSide || winSide === 'DRAW';
      var winFacCode = winSide === 'RED' ? redFacCode : blueFacCode;
      var winFacName = winSide === 'RED' ? redFacName : blueFacName;
      var winLogo = isDraw ? '' : (winSide === 'RED' ? redLogo : blueLogo);
      var winStats = winSide === 'RED' ? rStat : bStat;
      var loseStats = winSide === 'RED' ? bStat : rStat;
      var winBannerText = isDraw
        ? BB.i18n.t('win_draw')
        : BB.i18n.t('win_victory_banner', { winner: winFacName + ' (' + winFacCode + ')' });

      var preset = (BB.MAP_PRESETS && BB.MAP_PRESETS[state.mapPresetId]) || null;
      var theaterName = preset ? BB.i18n.t(preset.nameKey) : (state.mapPresetId || 'UNKNOWN');
      var dlTurn = (state.deadlock && state.deadlock.active) ? (state.deadlock.activatedOnTurn || 0) : 0;

      var meta = {};
      var rows = buildShipRowsData(state, stats, meta);
      var grade = computeGrade(winStats, loseStats, !isDraw, state.victoryReason);
      var tlPts = normalizeTimeline(stats.timeline, meta.blueTotal, meta.redTotal);
      var ledgerHtml = buildLedgerBodyHtml(rows, 'ALL', 'side', 'asc', {}, blueFacCode, redFacCode, meta.mvpId, meta.mvpScore);

      return (
        '<div class="rv-head">' +
        '  <div class="rv-head-left">' +
        (winLogo ? '    <img src="' + esc(winLogo) + '" class="rv-logo" alt="">' : '') +
        '    <div>' +
        '      <div class="rv-eyebrow">' + esc(BB.i18n.t('rv_title')) + ' · ' + esc(theaterName) + '</div>' +
        '      <h2 class="rv-winner">' + esc(winBannerText) + '</h2>' +
        '      <div class="rv-reason">' + esc(BB.i18n.t(reasonLabelKey(state.victoryReason))) + ' · ' + state.turn + ' ' + esc(BB.i18n.t('rv_turns_unit')) + ' (' + state.turn + 'h)</div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="rv-head-right">' +
        '    <div class="rv-grade-box"><span class="rv-grade-lbl">' + esc(BB.i18n.t('rv_grade')) + '</span><span class="rv-grade grade-' + grade + '">' + grade + '</span></div>' +
        '    <button id="btn-review-close" class="tb-btn">' + esc(BB.i18n.t('rv_close')) + '</button>' +
        '  </div>' +
        '</div>' +

        '<div class="rv-kpi-wrap">' +
        '<div class="rv-kpi-grid">' +
        '  <div class="rv-kpi" data-kpi="dmg"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_dmg')) + '</span><div class="rv-kpi-val"><b class="rv-blue">' + (bStat.totalDamageDealt || 0) + '</b> <small>vs</small> <b class="rv-red">' + (rStat.totalDamageDealt || 0) + '</b></div></div>' +
        '  <div class="rv-kpi" data-kpi="sunk"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_sunk')) + '</span><div class="rv-kpi-val"><b class="rv-blue">' + (bStat.shipsSunk || 0) + '</b> <small>vs</small> <b class="rv-red">' + (rStat.shipsSunk || 0) + '</b></div></div>' +
        '  <div class="rv-kpi" data-kpi="acc"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_acc')) + '</span><div class="rv-kpi-val"><b class="rv-blue">' + pct(bStat.shotsHit, bStat.shotsFired) + '%</b> <small>vs</small> <b class="rv-red">' + pct(rStat.shotsHit, rStat.shotsFired) + '%</b></div></div>' +
        '  <div class="rv-kpi" data-kpi="dl"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_deadlock')) + '</span><div class="rv-kpi-val">' + (dlTurn > 0 ? ('<b class="rv-amber">T' + dlTurn + '</b>') : '<span>—</span>') + '</div></div>' +
        '</div>' +
        '<div class="rv-tooltip rv-kpi-tip"></div>' +
        '</div>' +

        '<div class="rv-charts-grid">' +
        '  <section class="rv-card rv-timeline-card">' +
        '    <div class="rv-card-hdr">' +
        '      <div class="rv-card-title">' + esc(BB.i18n.t('rv_chart_hp')) + '</div>' +
        '      <div class="rv-mode-tabs">' +
        '        <button type="button" class="rv-tab active" data-tl-mode="hp">' + esc(BB.i18n.t('rv_mode_hp')) + '</button>' +
        '        <button type="button" class="rv-tab" data-tl-mode="ships">' + esc(BB.i18n.t('rv_mode_ships')) + '</button>' +
        '        <button type="button" class="rv-tab" data-tl-mode="dmg">' + esc(BB.i18n.t('rv_mode_dmg')) + '</button>' +
        '      </div>' +
        '    </div>' +
        '    <div class="rv-legend-bar">' +
        '      <div class="rv-legend-btns">' +
        '        <button type="button" class="rv-legend-btn" data-series="blue"><span class="rv-swatch blue"></span>' + esc(blueFacCode) + '</button>' +
        '        <button type="button" class="rv-legend-btn" data-series="red"><span class="rv-swatch red"></span>' + esc(redFacCode) + '</button>' +
        '      </div>' +
        '      <span class="rv-hint">' + esc(BB.i18n.t('rv_hover_hint')) + '</span>' +
        '    </div>' +
        '    <div class="rv-chart-wrap rv-tl-wrap">' +
        '      <div class="rv-tl-svg-host">' + buildTimelineSvg(tlPts, dlTurn, blueFacCode, redFacCode, 'hp', { blue: false, red: false }) + '</div>' +
        '      <div class="rv-tooltip rv-tl-tip"></div>' +
        '    </div>' +
        '  </section>' +

        '  <section class="rv-card rv-weapon-card">' +
        '    <div class="rv-card-hdr">' +
        '      <div class="rv-card-title">' + esc(BB.i18n.t('rv_chart_weapons')) + '</div>' +
        '      <div class="rv-mode-tabs">' +
        '        <button type="button" class="rv-tab active" data-wpn-mode="raw">' + esc(BB.i18n.t('rv_mode_raw')) + '</button>' +
        '        <button type="button" class="rv-tab" data-wpn-mode="share">' + esc(BB.i18n.t('rv_mode_share')) + '</button>' +
        '      </div>' +
        '    </div>' +
        '    <div class="rv-chart-wrap rv-wpn-wrap">' +
        '      <div class="rv-wpn-svg-host">' + buildWeaponChartSvg(bWpn, rWpn, blueFacCode, redFacCode, 'raw') + '</div>' +
        '      <div class="rv-tooltip rv-wpn-tip"></div>' +
        '    </div>' +
        '  </section>' +
        '</div>' +

        '<section class="rv-card rv-eff-card"><div class="rv-card-title">' + esc(BB.i18n.t('rv_chart_eff')) + '</div>' + buildEfficiencyGauges(bStat, rStat, blueFacCode, redFacCode, meta.blueTotal, meta.redTotal) + '</section>' +

        '<section class="rv-card rv-ledger-card">' +
        '  <div class="rv-card-hdr">' +
        '    <div class="rv-card-title">' + esc(BB.i18n.t('rv_ledger_title')) + '</div>' +
        '    <div class="rv-filter-bar">' +
        '      <span class="rv-hint">' + esc(BB.i18n.t('rv_click_expand')) + '</span>' +
        '      <div class="rv-mode-tabs">' +
        '        <button type="button" class="rv-tab active" data-filter="ALL">' + esc(BB.i18n.t('rv_filter_all')) + '</button>' +
        '        <button type="button" class="rv-tab" data-filter="BLUE">' + esc(blueFacCode) + '</button>' +
        '        <button type="button" class="rv-tab" data-filter="RED">' + esc(redFacCode) + '</button>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="rv-table-wrap">' +
        '    <table class="rv-table">' +
        '      <thead><tr>' +
        '        <th class="rv-sort-th active" data-sort="side">' + esc(BB.i18n.t('rv_col_side')) + '<span class="rv-sort-ind">▲</span></th>' +
        '        <th class="rv-sort-th" data-sort="name">' + esc(BB.i18n.t('rv_col_ship')) + '<span class="rv-sort-ind"></span></th>' +
        '        <th class="rv-sort-th rv-num" data-sort="hp">' + esc(BB.i18n.t('rv_col_hp')) + '<span class="rv-sort-ind"></span></th>' +
        '        <th class="rv-sort-th rv-num" data-sort="acc">' + esc(BB.i18n.t('rv_col_shots')) + '<span class="rv-sort-ind"></span></th>' +
        '        <th class="rv-sort-th rv-num" data-sort="dmgDealt">' + esc(BB.i18n.t('rv_col_dealt')) + '<span class="rv-sort-ind"></span></th>' +
        '        <th class="rv-sort-th rv-num" data-sort="dmgTaken">' + esc(BB.i18n.t('rv_col_taken')) + '<span class="rv-sort-ind"></span></th>' +
        '        <th class="rv-sort-th rv-num" data-sort="kills">' + esc(BB.i18n.t('rv_col_kills')) + '<span class="rv-sort-ind"></span></th>' +
        '      </tr></thead>' +
        '      <tbody>' + ledgerHtml + '</tbody>' +
        '    </table>' +
        '  </div>' +
        '</section>'
      );
    },

    attachInteractions: function (rootEl, state) {
      if (!rootEl || !state) return;
      var stats = state.stats || { sides: { BLUE: {}, RED: {} }, perShip: {}, timeline: [] };
      var bStat = (stats.sides && stats.sides.BLUE) || {};
      var rStat = (stats.sides && stats.sides.RED) || {};
      var bWpn = bStat.weaponDamage || {};
      var rWpn = rStat.weaponDamage || {};
      var blueFac = (state.factions && state.factions.BLUE) || 'UFN';
      var redFac = (state.factions && state.factions.RED) || 'CRN';
      var dlTurn = (state.deadlock && state.deadlock.active) ? (state.deadlock.activatedOnTurn || 0) : 0;

      var meta = {};
      var shipRows = buildShipRowsData(state, stats, meta);
      var tlPts = normalizeTimeline(stats.timeline, meta.blueTotal, meta.redTotal);

      // -------- A. Interactive Timeline Chart --------
      var tlState = { mode: 'hp', hidden: { blue: false, red: false }, pinnedIdx: null };
      var tlWrap = rootEl.querySelector('.rv-tl-wrap');
      var tlHost = rootEl.querySelector('.rv-tl-svg-host');
      var tlTip = rootEl.querySelector('.rv-tl-tip');

      function updateTimelineHover(idx, clientX, clientY, fromPin) {
        if (!tlHost || !tlTip || !tlWrap) return;
        var svg = tlHost.querySelector('.rv-tl-svg');
        if (!svg) return;
        var hoverG = svg.querySelector('.rv-tl-hover');
        if (!hoverG) return;

        var g = getTimelineGeom(tlPts, tlState.mode);
        var pt = tlPts[idx];
        var prev = idx > 0 ? tlPts[idx - 1] : pt;
        var sx = g.sx(pt.turn);
        var bv = getTlVal(pt, 'BLUE', tlState.mode);
        var rv = getTlVal(pt, 'RED', tlState.mode);
        var dB = bv - getTlVal(prev, 'BLUE', tlState.mode);
        var dR = rv - getTlVal(prev, 'RED', tlState.mode);
        var by = g.sy(bv);
        var ry = g.sy(rv);

        hoverG.style.display = '';
        var lineEl = hoverG.querySelector('.rv-crosshair');
        if (lineEl) { lineEl.setAttribute('x1', sx.toFixed(1)); lineEl.setAttribute('x2', sx.toFixed(1)); }

        var tagBg = hoverG.querySelector('.rv-turn-tag-bg');
        var tagTxt = hoverG.querySelector('.rv-turn-tag-txt');
        var tagW = pt.turn >= 10 ? 34 : 28;
        if (tagBg) {
          tagBg.setAttribute('x', (sx - tagW * 0.5).toFixed(1));
          tagBg.setAttribute('width', String(tagW));
        }
        if (tagTxt) {
          tagTxt.setAttribute('x', sx.toFixed(1));
          tagTxt.textContent = 'T' + pt.turn;
        }

        var bh = hoverG.querySelector('.rv-dot-blue-halo');
        var bd = hoverG.querySelector('.rv-dot-blue');
        var rh = hoverG.querySelector('.rv-dot-red-halo');
        var rd = hoverG.querySelector('.rv-dot-red');
        if (bh) { bh.setAttribute('cx', sx.toFixed(1)); bh.setAttribute('cy', by.toFixed(1)); bh.style.display = tlState.hidden.blue ? 'none' : ''; }
        if (bd) { bd.setAttribute('cx', sx.toFixed(1)); bd.setAttribute('cy', by.toFixed(1)); bd.style.display = tlState.hidden.blue ? 'none' : ''; }
        if (rh) { rh.setAttribute('cx', sx.toFixed(1)); rh.setAttribute('cy', ry.toFixed(1)); rh.style.display = tlState.hidden.red ? 'none' : ''; }
        if (rd) { rd.setAttribute('cx', sx.toFixed(1)); rd.setAttribute('cy', ry.toFixed(1)); rd.style.display = tlState.hidden.red ? 'none' : ''; }

        var unit = tlState.mode === 'ships' ? (' ' + BB.i18n.t('rv_ships_unit')) : (tlState.mode === 'dmg' ? ' DMG' : ' HP');
        var bSub = tlState.mode === 'hp' ? (' (' + pt.blueAlive + '/' + (meta.blueTotal || 0) + ')') : '';
        var rSub = tlState.mode === 'hp' ? (' (' + pt.redAlive + '/' + (meta.redTotal || 0) + ')') : '';
        var diff = bv - rv;
        var leadStr = diff === 0 ? 'EVEN' : (diff > 0 ? ('+' + fmtNum(diff) + ' ' + blueFac) : ('+' + fmtNum(-diff) + ' ' + redFac));
        var leadCls = diff > 0 ? 'rv-blue' : (diff < 0 ? 'rv-red' : '');

        tlTip.innerHTML =
          '<div class="rv-tip-hdr">' +
          '  <span>' + esc(BB.i18n.t('rv_turn_lbl', { t: pt.turn })) + ' (' + pt.turn + 'h)</span>' +
          '  <span>' + (pt.deadlockActive ? '<span class="rv-tip-dl">DEADLOCK</span> ' : '') + (tlState.pinnedIdx === idx ? '<span class="rv-tip-pin">' + esc(BB.i18n.t('rv_pinned')) + '</span>' : '') + '</span>' +
          '</div>' +
          (tlState.hidden.blue ? '' :
            '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><span><b>' + fmtNum(bv) + unit + '</b>' + bSub + '</span></div>' +
            (idx > 0 ? '<div class="rv-tip-row"><span class="rv-hint">' + esc(BB.i18n.t('rv_delta')) + '</span><span class="' + (dB > 0 ? 'rv-blue' : (dB < 0 ? 'rv-red' : '')) + '">' + fmtDelta(dB) + '</span></div>' : '')
          ) +
          (tlState.hidden.red ? '' :
            '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><span><b>' + fmtNum(rv) + unit + '</b>' + rSub + '</span></div>' +
            (idx > 0 ? '<div class="rv-tip-row"><span class="rv-hint">' + esc(BB.i18n.t('rv_delta')) + '</span><span class="' + (dR > 0 ? 'rv-blue' : (dR < 0 ? 'rv-red' : '')) + '">' + fmtDelta(dR) + '</span></div>' : '')
          ) +
          '<div class="rv-tip-sep"></div>' +
          '<div class="rv-tip-row"><span class="rv-hint">' + esc(BB.i18n.t('rv_lead')) + '</span><b class="' + leadCls + '">' + esc(leadStr) + '</b></div>';

        tlTip.classList.add('visible');
        if (fromPin) {
          var rect = svg.getBoundingClientRect();
          positionTooltip(tlTip, tlWrap, rect.left + (sx / g.W) * rect.width, rect.top + (Math.min(by, ry) / g.H) * rect.height);
        } else {
          positionTooltip(tlTip, tlWrap, clientX, clientY);
        }
      }

      function hideTimelineHover() {
        if (!tlHost || !tlTip) return;
        if (tlState.pinnedIdx !== null) {
          updateTimelineHover(tlState.pinnedIdx, 0, 0, true);
          return;
        }
        var svg = tlHost.querySelector('.rv-tl-svg');
        var hoverG = svg && svg.querySelector('.rv-tl-hover');
        if (hoverG) hoverG.style.display = 'none';
        tlTip.classList.remove('visible');
      }

      function nearestTlIndex(svg, clientX) {
        var rect = svg.getBoundingClientRect();
        var g = getTimelineGeom(tlPts, tlState.mode);
        var svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * g.W;
        var best = 0, bestD = Infinity;
        for (var i = 0; i < tlPts.length; i++) {
          var d = Math.abs(g.sx(tlPts[i].turn) - svgX);
          if (d < bestD) { bestD = d; best = i; }
        }
        return best;
      }

      function bindTimelineSvg() {
        if (!tlHost) return;
        var svg = tlHost.querySelector('.rv-tl-svg');
        if (!svg) return;
        svg.addEventListener('mousemove', function (e) {
          if (tlState.pinnedIdx !== null) return;
          updateTimelineHover(nearestTlIndex(svg, e.clientX), e.clientX, e.clientY, false);
        });
        svg.addEventListener('click', function (e) {
          if (BB.Audio && BB.Audio.playSelect) BB.Audio.playSelect();
          var idx = nearestTlIndex(svg, e.clientX);
          if (tlState.pinnedIdx === idx) {
            tlState.pinnedIdx = null;
            updateTimelineHover(idx, e.clientX, e.clientY, false);
          } else {
            tlState.pinnedIdx = idx;
            updateTimelineHover(idx, e.clientX, e.clientY, true);
          }
        });
        svg.addEventListener('mouseleave', hideTimelineHover);
        if (tlState.pinnedIdx !== null) updateTimelineHover(tlState.pinnedIdx, 0, 0, true);
      }

      function rerenderTimeline() {
        if (!tlHost) return;
        tlHost.innerHTML = buildTimelineSvg(tlPts, dlTurn, blueFac, redFac, tlState.mode, tlState.hidden);
        bindTimelineSvg();
      }

      var tlModeBtns = rootEl.querySelectorAll('[data-tl-mode]');
      for (var tmb = 0; tmb < tlModeBtns.length; tmb++) {
        tlModeBtns[tmb].addEventListener('click', function () {
          if (BB.Audio && BB.Audio.playClick) BB.Audio.playClick();
          tlState.mode = this.dataset.tlMode || 'hp';
          for (var j = 0; j < tlModeBtns.length; j++) tlModeBtns[j].classList.toggle('active', tlModeBtns[j] === this);
          rerenderTimeline();
        });
      }
      var legBtns = rootEl.querySelectorAll('[data-series]');
      for (var lb = 0; lb < legBtns.length; lb++) {
        legBtns[lb].addEventListener('click', function () {
          var key = this.dataset.series;
          var other = key === 'blue' ? 'red' : 'blue';
          // Prevent hiding both series at once
          if (!tlState.hidden[key] && tlState.hidden[other]) return;
          if (BB.Audio && BB.Audio.playClick) BB.Audio.playClick();
          tlState.hidden[key] = !tlState.hidden[key];
          this.classList.toggle('off', tlState.hidden[key]);
          rerenderTimeline();
        });
      }
      bindTimelineSvg();

      // -------- B. Interactive Weapon Breakdown Bar Chart --------
      var wpnMode = 'raw';
      var wpnWrap = rootEl.querySelector('.rv-wpn-wrap');
      var wpnHost = rootEl.querySelector('.rv-wpn-svg-host');
      var wpnTip = rootEl.querySelector('.rv-wpn-tip');
      var cats = getWeaponCats();
      var bWpnSum = sumWeaponDmg(bWpn);
      var rWpnSum = sumWeaponDmg(rWpn);

      function bindWeaponSvg() {
        if (!wpnHost || !wpnTip || !wpnWrap) return;
        var svg = wpnHost.querySelector('.rv-wpn-svg');
        if (!svg) return;
        var slots = svg.querySelectorAll('.rv-wpn-slot');
        for (var i = 0; i < slots.length; i++) {
          slots[i].addEventListener('mouseenter', function () {
            svg.classList.add('has-hover');
            for (var j = 0; j < slots.length; j++) slots[j].classList.remove('active');
            this.classList.add('active');
          });
          slots[i].addEventListener('mousemove', function (e) {
            var ck = this.dataset.cat;
            var catLabel = ck;
            for (var c = 0; c < cats.length; c++) if (cats[c].key === ck) { catLabel = cats[c].label; break; }
            var bv = Number(bWpn[ck]) || 0;
            var rv = Number(rWpn[ck]) || 0;
            var bs = pct(bv, bWpnSum);
            var rs = pct(rv, rWpnSum);
            var diff = bv - rv;
            var advStr = diff === 0 ? 'EVEN' : (diff > 0 ? ('+' + fmtNum(diff) + ' ' + blueFac) : ('+' + fmtNum(-diff) + ' ' + redFac));
            wpnTip.innerHTML =
              '<div class="rv-tip-hdr"><span>' + esc(catLabel) + '</span><span>' + esc(BB.i18n.t(wpnMode === 'share' ? 'rv_mode_share' : 'rv_mode_raw')) + '</span></div>' +
              '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><span><b>' + fmtNum(bv) + '</b> (' + bs + '%)</span></div>' +
              '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><span><b>' + fmtNum(rv) + '</b> (' + rs + '%)</span></div>' +
              '<div class="rv-tip-sep"></div>' +
              '<div class="rv-tip-row"><span class="rv-hint">' + esc(BB.i18n.t('rv_total')) + '</span><b>' + fmtNum(bv + rv) + '</b></div>' +
              '<div class="rv-tip-row"><span class="rv-hint">' + esc(BB.i18n.t('rv_lead')) + '</span><b class="' + (diff > 0 ? 'rv-blue' : (diff < 0 ? 'rv-red' : '')) + '">' + esc(advStr) + '</b></div>';
            wpnTip.classList.add('visible');
            positionTooltip(wpnTip, wpnWrap, e.clientX, e.clientY);
          });
        }
        svg.addEventListener('mouseleave', function () {
          svg.classList.remove('has-hover');
          for (var j = 0; j < slots.length; j++) slots[j].classList.remove('active');
          wpnTip.classList.remove('visible');
        });
      }
      var wpnModeBtns = rootEl.querySelectorAll('[data-wpn-mode]');
      for (var wmb = 0; wmb < wpnModeBtns.length; wmb++) {
        wpnModeBtns[wmb].addEventListener('click', function () {
          if (BB.Audio && BB.Audio.playClick) BB.Audio.playClick();
          wpnMode = this.dataset.wpnMode || 'raw';
          for (var j = 0; j < wpnModeBtns.length; j++) wpnModeBtns[j].classList.toggle('active', wpnModeBtns[j] === this);
          if (wpnHost) {
            wpnHost.innerHTML = buildWeaponChartSvg(bWpn, rWpn, blueFac, redFac, wpnMode);
            bindWeaponSvg();
          }
        });
      }
      bindWeaponSvg();

      // -------- C. Interactive KPI Cards & Efficiency Gauges --------
      var kpiWrap = rootEl.querySelector('.rv-kpi-wrap');
      var kpiTip = rootEl.querySelector('.rv-kpi-tip');
      var kpiCards = rootEl.querySelectorAll('.rv-kpi[data-kpi]');
      function buildKpiTip(kind) {
        if (kind === 'dmg') {
          var bAvg = (bStat.shotsHit || 0) > 0 ? Math.round((bStat.totalDamageDealt || 0) / bStat.shotsHit) : 0;
          var rAvg = (rStat.shotsHit || 0) > 0 ? Math.round((rStat.totalDamageDealt || 0) / rStat.shotsHit) : 0;
          return '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_kpi_dmg')) + '</span></div>' +
            '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><span><b>' + fmtNum(bStat.totalDamageDealt) + '</b> (' + bAvg + '/hit)</span></div>' +
            '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><span><b>' + fmtNum(rStat.totalDamageDealt) + '</b> (' + rAvg + '/hit)</span></div>' +
            '<div class="rv-tip-sep"></div>' +
            '<div class="rv-tip-row"><span class="rv-hint">' + esc(BB.i18n.t('rv_col_taken')) + '</span><span><b class="rv-blue">' + fmtNum(bStat.totalDamageTaken) + '</b> / <b class="rv-red">' + fmtNum(rStat.totalDamageTaken) + '</b></span></div>';
        }
        if (kind === 'sunk') {
          return '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_kpi_sunk')) + '</span></div>' +
            '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><span>' + (bStat.shipsSunk || 0) + ' sunk · ' + (bStat.shipsLost || 0) + ' lost</span></div>' +
            '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><span>' + (rStat.shipsSunk || 0) + ' sunk · ' + (rStat.shipsLost || 0) + ' lost</span></div>';
        }
        if (kind === 'acc') {
          return '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_kpi_acc')) + '</span></div>' +
            '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><span>' + (bStat.shotsHit || 0) + '/' + (bStat.shotsFired || 0) + ' (' + pct(bStat.shotsHit, bStat.shotsFired) + '%)</span></div>' +
            '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><span>' + (rStat.shotsHit || 0) + '/' + (rStat.shotsFired || 0) + ' (' + pct(rStat.shotsHit, rStat.shotsFired) + '%)</span></div>';
        }
        return '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_kpi_deadlock')) + '</span></div>' +
          '<div class="rv-tip-row"><span>Status</span><b>' + (dlTurn > 0 ? ('ACTIVE @ T' + dlTurn) : '—') + '</b></div>';
      }
      if (kpiWrap && kpiTip) {
        for (var ki = 0; ki < kpiCards.length; ki++) {
          kpiCards[ki].addEventListener('mousemove', function (e) {
            kpiTip.innerHTML = buildKpiTip(this.dataset.kpi);
            kpiTip.classList.add('visible');
            positionTooltip(kpiTip, kpiWrap, e.clientX, e.clientY);
          });
          kpiCards[ki].addEventListener('mouseleave', function () { kpiTip.classList.remove('visible'); });
        }
      }

      var effWrap = rootEl.querySelector('.rv-eff-wrap');
      var effTip = rootEl.querySelector('.rv-eff-tip');
      var gaugeRows = rootEl.querySelectorAll('.rv-gauge-row[data-gauge]');
      if (effWrap && effTip) {
        for (var gi = 0; gi < gaugeRows.length; gi++) {
          gaugeRows[gi].addEventListener('mousemove', function (e) {
            var gk = this.dataset.gauge;
            var html = '';
            if (gk === 'acc') {
              html = '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_g_accuracy')) + '</span></div>' +
                '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><b>' + (bStat.shotsHit || 0) + '/' + (bStat.shotsFired || 0) + ' (' + pct(bStat.shotsHit, bStat.shotsFired) + '%)</b></div>' +
                '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><b>' + (rStat.shotsHit || 0) + '/' + (rStat.shotsFired || 0) + ' (' + pct(rStat.shotsHit, rStat.shotsFired) + '%)</b></div>';
            } else if (gk === 'surv') {
              var bAlive = Math.max(0, (meta.blueTotal || 0) - (bStat.shipsLost || 0));
              var rAlive = Math.max(0, (meta.redTotal || 0) - (rStat.shipsLost || 0));
              html = '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_g_survival')) + '</span></div>' +
                '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><b>' + bAlive + '/' + (meta.blueTotal || 0) + ' ' + esc(BB.i18n.t('rv_ships_unit')) + '</b></div>' +
                '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><b>' + rAlive + '/' + (meta.redTotal || 0) + ' ' + esc(BB.i18n.t('rv_ships_unit')) + '</b></div>';
            } else {
              html = '<div class="rv-tip-hdr"><span>' + esc(BB.i18n.t('rv_g_intercept')) + '</span></div>' +
                '<div class="rv-tip-row"><span class="rv-blue">' + esc(blueFac) + '</span><b>' + (rStat.cruiseIntercepted || 0) + '/' + (rStat.cruiseFired || 0) + '</b></div>' +
                '<div class="rv-tip-row"><span class="rv-red">' + esc(redFac) + '</span><b>' + (bStat.cruiseIntercepted || 0) + '/' + (bStat.cruiseFired || 0) + '</b></div>' +
                '<div class="rv-tip-sep"></div>' +
                '<div class="rv-tip-row"><span class="rv-hint">Dogfights</span><b>' + (bStat.dogfights || 0) + '</b></div>';
            }
            effTip.innerHTML = html;
            effTip.classList.add('visible');
            positionTooltip(effTip, effWrap, e.clientX, e.clientY);
          });
          gaugeRows[gi].addEventListener('mouseleave', function () { effTip.classList.remove('visible'); });
        }
      }

      // -------- D. Interactive Fleet Combat Ledger (Filter, Sort, Expand) --------
      var ledgerCard = rootEl.querySelector('.rv-ledger-card');
      if (ledgerCard) {
        var tbody = ledgerCard.querySelector('tbody');
        var filterBtns = ledgerCard.querySelectorAll('[data-filter]');
        var sortThs = ledgerCard.querySelectorAll('.rv-sort-th');
        var ledgerState = { filter: 'ALL', sortKey: 'side', sortDir: 'asc', expanded: {} };

        function renderLedger() {
          if (!tbody) return;
          tbody.innerHTML = buildLedgerBodyHtml(
            shipRows, ledgerState.filter, ledgerState.sortKey, ledgerState.sortDir,
            ledgerState.expanded, blueFac, redFac, meta.mvpId, meta.mvpScore
          );
          for (var i = 0; i < sortThs.length; i++) {
            var th = sortThs[i];
            var active = th.dataset.sort === ledgerState.sortKey;
            th.classList.toggle('active', active);
            var ind = th.querySelector('.rv-sort-ind');
            if (ind) ind.textContent = active ? (ledgerState.sortDir === 'asc' ? '▲' : '▼') : '';
          }
        }

        for (var fb = 0; fb < filterBtns.length; fb++) {
          filterBtns[fb].addEventListener('click', function () {
            if (BB.Audio && BB.Audio.playClick) BB.Audio.playClick();
            ledgerState.filter = this.dataset.filter || 'ALL';
            for (var j = 0; j < filterBtns.length; j++) filterBtns[j].classList.toggle('active', filterBtns[j] === this);
            renderLedger();
          });
        }
        for (var shI = 0; shI < sortThs.length; shI++) {
          sortThs[shI].addEventListener('click', function () {
            if (BB.Audio && BB.Audio.playClick) BB.Audio.playClick();
            var sk = this.dataset.sort;
            if (ledgerState.sortKey === sk) {
              ledgerState.sortDir = ledgerState.sortDir === 'asc' ? 'desc' : 'asc';
            } else {
              ledgerState.sortKey = sk;
              ledgerState.sortDir = (sk === 'side' || sk === 'name') ? 'asc' : 'desc';
            }
            renderLedger();
          });
        }
        if (tbody) {
          tbody.addEventListener('click', function (e) {
            var row = e.target.closest ? e.target.closest('tr.rv-ship-row') : null;
            if (!row || !row.dataset.shipId) return;
            if (BB.Audio && BB.Audio.playSelect) BB.Audio.playSelect();
            var sid = row.dataset.shipId;
            ledgerState.expanded[sid] = !ledgerState.expanded[sid];
            renderLedger();
          });
        }
      }
    }
  };
})(window.BB = window.BB || {});
