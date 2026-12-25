(function (BB) {
  'use strict';

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

  function buildTimelineSvg(timeline, deadlockTurn, blueFac, redFac) {
    var W = 520, H = 190, padL = 42, padR = 16, padT = 18, padB = 28;
    var pw = W - padL - padR, ph = H - padT - padB;
    var pts = (timeline && timeline.length >= 2) ? timeline : [
      { turn: 0, blueHp: 100, redHp: 100 },
      { turn: 1, blueHp: 100, redHp: 100 }
    ];
    var maxTurn = Math.max(1, pts[pts.length - 1].turn);
    var maxHp = 100;
    for (var i = 0; i < pts.length; i++) {
      maxHp = Math.max(maxHp, pts[i].blueHp || 0, pts[i].redHp || 0);
    }
    maxHp = Math.ceil(maxHp / 100) * 100;

    function sx(t) { return padL + (t / maxTurn) * pw; }
    function sy(hp) { return padT + ph - ((hp || 0) / maxHp) * ph; }

    var bPath = '', rPath = '';
    var bArea = '', rArea = '';
    for (var k = 0; k < pts.length; k++) {
      var x = sx(pts[k].turn).toFixed(1);
      var by = sy(pts[k].blueHp).toFixed(1);
      var ry = sy(pts[k].redHp).toFixed(1);
      bPath += (k === 0 ? 'M' : 'L') + x + ',' + by + ' ';
      rPath += (k === 0 ? 'M' : 'L') + x + ',' + ry + ' ';
    }
    var x0 = sx(pts[0].turn).toFixed(1), xN = sx(pts[pts.length - 1].turn).toFixed(1), yB = (padT + ph).toFixed(1);
    bArea = bPath + 'L' + xN + ',' + yB + ' L' + x0 + ',' + yB + ' Z';
    rArea = rPath + 'L' + xN + ',' + yB + ' L' + x0 + ',' + yB + ' Z';

    var grid = '';
    for (var gy = 0; gy <= 4; gy++) {
      var val = Math.round((maxHp * gy) / 4);
      var yy = (padT + ph - (ph * gy) / 4).toFixed(1);
      grid += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '" stroke="rgba(160,190,210,0.14)" stroke-width="1"/>';
      grid += '<text x="' + (padL - 6) + '" y="' + (parseFloat(yy) + 3) + '" text-anchor="end" fill="#7c96aa" font-size="9">' + val + '</text>';
    }
    var xStep = maxTurn <= 8 ? 1 : (maxTurn <= 16 ? 2 : 5);
    for (var xt = 0; xt <= maxTurn; xt += xStep) {
      var xx = sx(xt).toFixed(1);
      grid += '<text x="' + xx + '" y="' + (H - 8) + '" text-anchor="middle" fill="#7c96aa" font-size="9">T' + xt + '</text>';
    }

    var dlLine = '';
    if (deadlockTurn && deadlockTurn > 0 && deadlockTurn <= maxTurn) {
      var dx = sx(deadlockTurn).toFixed(1);
      dlLine =
        '<line x1="' + dx + '" y1="' + padT + '" x2="' + dx + '" y2="' + (padT + ph) + '" stroke="#ff5e52" stroke-width="1.5" stroke-dasharray="4 3"/>' +
        '<text x="' + dx + '" y="' + (padT - 5) + '" text-anchor="middle" fill="#ff766a" font-size="8.5" font-weight="bold">DEADLOCK T' + deadlockTurn + '</text>';
    }

    return (
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="rv-svg">' +
      grid + dlLine +
      '<path d="' + bArea + '" fill="rgba(60,242,216,0.12)"/>' +
      '<path d="' + rArea + '" fill="rgba(255,107,94,0.12)"/>' +
      '<path d="' + bPath + '" fill="none" stroke="#3cf2d8" stroke-width="2.2"/>' +
      '<path d="' + rPath + '" fill="none" stroke="#ff6b5e" stroke-width="2.2"/>' +
      '<g font-size="9.5" font-weight="bold">' +
      '<rect x="' + (padL + 6) + '" y="' + (padT + 4) + '" width="10" height="3" fill="#3cf2d8"/>' +
      '<text x="' + (padL + 20) + '" y="' + (padT + 9) + '" fill="#b9f8ee">' + esc(blueFac) + '</text>' +
      '<rect x="' + (padL + 64) + '" y="' + (padT + 4) + '" width="10" height="3" fill="#ff6b5e"/>' +
      '<text x="' + (padL + 78) + '" y="' + (padT + 9) + '" fill="#ffc4be">' + esc(redFac) + '</text>' +
      '</g>' +
      '</svg>'
    );
  }

  function buildWeaponChartSvg(blueWpn, redWpn, blueFac, redFac) {
    var cats = [
      { key: 'artillery', label: BB.i18n.t('rv_cat_artillery') },
      { key: 'cruise',    label: BB.i18n.t('rv_cat_cruise') },
      { key: 'air',       label: BB.i18n.t('rv_cat_air') },
      { key: 'torpedo',   label: BB.i18n.t('rv_cat_torpedo') },
      { key: 'asw',       label: BB.i18n.t('rv_cat_asw') },
      { key: 'mine',      label: BB.i18n.t('rv_cat_mine') }
    ];
    var W = 520, H = 190, padL = 42, padR = 14, padT = 18, padB = 34;
    var pw = W - padL - padR, ph = H - padT - padB;
    var maxV = 50;
    for (var i = 0; i < cats.length; i++) {
      maxV = Math.max(maxV, (blueWpn[cats[i].key] || 0), (redWpn[cats[i].key] || 0));
    }
    maxV = Math.ceil(maxV / 50) * 50;

    var g = '';
    for (var gy = 0; gy <= 4; gy++) {
      var val = Math.round((maxV * gy) / 4);
      var yy = (padT + ph - (ph * gy) / 4).toFixed(1);
      g += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '" stroke="rgba(160,190,210,0.14)" stroke-width="1"/>';
      g += '<text x="' + (padL - 6) + '" y="' + (parseFloat(yy) + 3) + '" text-anchor="end" fill="#7c96aa" font-size="9">' + val + '</text>';
    }

    var slotW = pw / cats.length;
    var barW = Math.min(20, slotW * 0.30);
    for (var c = 0; c < cats.length; c++) {
      var ck = cats[c].key;
      var bv = blueWpn[ck] || 0, rv = redWpn[ck] || 0;
      var cx = padL + c * slotW + slotW * 0.5;
      var bh = (bv / maxV) * ph, rh = (rv / maxV) * ph;
      var by = padT + ph - bh, ry = padT + ph - rh;
      g += '<rect x="' + (cx - barW - 2).toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, bh).toFixed(1) + '" fill="#3cf2d8" opacity="0.88"/>';
      g += '<rect x="' + (cx + 2).toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, rh).toFixed(1) + '" fill="#ff6b5e" opacity="0.88"/>';
      if (bv > 0) g += '<text x="' + (cx - barW * 0.5 - 2).toFixed(1) + '" y="' + (by - 3).toFixed(1) + '" text-anchor="middle" fill="#a8f7ea" font-size="8">' + bv + '</text>';
      if (rv > 0) g += '<text x="' + (cx + barW * 0.5 + 2).toFixed(1) + '" y="' + (ry - 3).toFixed(1) + '" text-anchor="middle" fill="#ffc4be" font-size="8">' + rv + '</text>';
      g += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" fill="#9fb6c8" font-size="9">' + esc(cats[c].label) + '</text>';
    }

    return (
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="rv-svg">' +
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

    function gauge(label, bVal, rVal) {
      return (
        '<div class="rv-gauge-row">' +
        '  <div class="rv-gauge-lbl"><span>' + esc(blueFac) + ' ' + bVal + '%</span><strong>' + esc(label) + '</strong><span>' + rVal + '% ' + esc(redFac) + '</span></div>' +
        '  <div class="rv-gauge-track">' +
        '    <div class="rv-gauge-left"><div class="rv-bar-blue" style="width:' + Math.min(100, bVal) + '%"></div></div>' +
        '    <div class="rv-gauge-right"><div class="rv-bar-red" style="width:' + Math.min(100, rVal) + '%"></div></div>' +
        '  </div>' +
        '</div>'
      );
    }

    return (
      '<div class="rv-gauges">' +
      gauge(BB.i18n.t('rv_g_accuracy'), bAcc, rAcc) +
      gauge(BB.i18n.t('rv_g_survival'), bSurv, rSurv) +
      gauge(BB.i18n.t('rv_g_intercept'), bInt, rInt) +
      '<div class="rv-gauge-extras">' +
      '  <div><span>' + esc(BB.i18n.t('rv_radar_pings')) + ':</span> <b class="rv-blue">' + (bStat.radarSweeps || 0) + '/' + (bStat.sonarPings || 0) + '</b> · <b class="rv-red">' + (rStat.radarSweeps || 0) + '/' + (rStat.sonarPings || 0) + '</b></div>' +
      '  <div><span>' + esc(BB.i18n.t('rv_air_ops')) + ':</span> <b class="rv-blue">' + (bStat.airStrikes || 0) + '/' + (bStat.capLaunched || 0) + '</b> · <b class="rv-red">' + (rStat.airStrikes || 0) + '/' + (rStat.capLaunched || 0) + '</b></div>' +
      '  <div><span>' + esc(BB.i18n.t('rv_mines_ops')) + ':</span> <b class="rv-blue">' + (bStat.minesLaid || 0) + ' (' + (bStat.minesTriggered || 0) + ')</b> · <b class="rv-red">' + (rStat.minesLaid || 0) + ' (' + (rStat.minesTriggered || 0) + ')</b></div>' +
      '</div>' +
      '</div>'
    );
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

      // Determine MVP and actual fleet sizes across all ships
      var rows = [];
      var blueTotal = 0, redTotal = 0;
      var shipKeys = Object.keys(state.ships || {});
      var mvpId = null, mvpScore = -1;
      for (var i = 0; i < shipKeys.length; i++) {
        var s = state.ships[shipKeys[i]];
        if (s.side === 'BLUE') blueTotal++;
        else if (s.side === 'RED') redTotal++;
        var ps = (stats.perShip && stats.perShip[s.id]) || { shots: 0, hits: 0, dmgDealt: 0, dmgTaken: 0, kills: 0, minesLaid: 0 };
        var mScore = (ps.dmgDealt || 0) + (ps.kills || 0) * 140 + (s.sunk ? 0 : 40);
        if (mScore > mvpScore) { mvpScore = mScore; mvpId = s.id; }
        var tot = BB.getShipTotalHp(s);
        rows.push({ ship: s, ps: ps, hp: tot.hp, maxHp: tot.maxHp });
      }
      var grade = computeGrade(winStats, loseStats, !isDraw, state.victoryReason);
      rows.sort(function (a, b) {
        if (a.ship.side !== b.ship.side) return a.ship.side === 'BLUE' ? -1 : 1;
        return (b.ps.dmgDealt || 0) - (a.ps.dmgDealt || 0);
      });

      var ledgerHtml = '';
      for (var r = 0; r < rows.length; r++) {
        var it = rows[r];
        var sh = it.ship;
        var v = BB.getVariant(sh.variantId);
        var cls = BB.CLASSES[sh.classId];
        var name = v ? BB.i18n.t(v.nameKey) : (cls ? BB.i18n.t(cls.nameKey) : sh.classId);
        var isMvp = sh.id === mvpId && mvpScore > 0;
        var fCode = sh.side === 'RED' ? redFacCode : blueFacCode;
        var acc = pct(it.ps.hits, it.ps.shots);
        ledgerHtml +=
          '<tr class="' + (sh.sunk ? 'rv-sunk' : '') + (isMvp ? ' rv-mvp' : '') + '">' +
          '  <td><span class="rv-side-tag ' + (sh.side === 'BLUE' ? 'tag-blue' : 'tag-red') + '">' + esc(fCode) + '</span></td>' +
          '  <td>' + (isMvp ? '<span class="rv-star">★ MVP</span> ' : '') + esc(name) + '</td>' +
          '  <td class="rv-num">' + (sh.sunk ? '<span class="rv-dead">' + esc(BB.i18n.t('rv_sunk')) + '</span>' : (it.hp + '/' + it.maxHp)) + '</td>' +
          '  <td class="rv-num">' + (it.ps.shots || 0) + '/' + (it.ps.hits || 0) + ' (' + acc + '%)</td>' +
          '  <td class="rv-num"><b>' + (it.ps.dmgDealt || 0) + '</b></td>' +
          '  <td class="rv-num">' + (it.ps.dmgTaken || 0) + '</td>' +
          '  <td class="rv-num">' + (it.ps.kills || 0) + '</td>' +
          '</tr>';
      }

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

        '<div class="rv-kpi-grid">' +
        '  <div class="rv-kpi"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_dmg')) + '</span><div class="rv-kpi-val"><b class="rv-blue">' + (bStat.totalDamageDealt || 0) + '</b> <small>vs</small> <b class="rv-red">' + (rStat.totalDamageDealt || 0) + '</b></div></div>' +
        '  <div class="rv-kpi"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_sunk')) + '</span><div class="rv-kpi-val"><b class="rv-blue">' + (bStat.shipsSunk || 0) + '</b> <small>vs</small> <b class="rv-red">' + (rStat.shipsSunk || 0) + '</b></div></div>' +
        '  <div class="rv-kpi"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_acc')) + '</span><div class="rv-kpi-val"><b class="rv-blue">' + pct(bStat.shotsHit, bStat.shotsFired) + '%</b> <small>vs</small> <b class="rv-red">' + pct(rStat.shotsHit, rStat.shotsFired) + '%</b></div></div>' +
        '  <div class="rv-kpi"><span class="rv-kpi-lbl">' + esc(BB.i18n.t('rv_kpi_deadlock')) + '</span><div class="rv-kpi-val">' + (dlTurn > 0 ? ('<b class="rv-amber">T' + dlTurn + '</b>') : '<span>—</span>') + '</div></div>' +
        '</div>' +

        '<div class="rv-charts-grid">' +
        '  <section class="rv-card"><div class="rv-card-title">' + esc(BB.i18n.t('rv_chart_hp')) + '</div>' + buildTimelineSvg(stats.timeline, dlTurn, blueFacCode, redFacCode) + '</section>' +
        '  <section class="rv-card"><div class="rv-card-title">' + esc(BB.i18n.t('rv_chart_weapons')) + '</div>' + buildWeaponChartSvg(bWpn, rWpn, blueFacCode, redFacCode) + '</section>' +
        '</div>' +

        '<section class="rv-card rv-eff-card"><div class="rv-card-title">' + esc(BB.i18n.t('rv_chart_eff')) + '</div>' + buildEfficiencyGauges(bStat, rStat, blueFacCode, redFacCode, blueTotal, redTotal) + '</section>' +

        '<section class="rv-card">' +
        '  <div class="rv-card-title">' + esc(BB.i18n.t('rv_ledger_title')) + '</div>' +
        '  <div class="rv-table-wrap">' +
        '    <table class="rv-table">' +
        '      <thead><tr><th>' + esc(BB.i18n.t('rv_col_side')) + '</th><th>' + esc(BB.i18n.t('rv_col_ship')) + '</th><th class="rv-num">' + esc(BB.i18n.t('rv_col_hp')) + '</th><th class="rv-num">' + esc(BB.i18n.t('rv_col_shots')) + '</th><th class="rv-num">' + esc(BB.i18n.t('rv_col_dealt')) + '</th><th class="rv-num">' + esc(BB.i18n.t('rv_col_taken')) + '</th><th class="rv-num">' + esc(BB.i18n.t('rv_col_kills')) + '</th></tr></thead>' +
        '      <tbody>' + ledgerHtml + '</tbody>' +
        '    </table>' +
        '  </div>' +
        '</section>'
      );
    }
  };
})(window.BB = window.BB || {});
