(function (BB) {
  'use strict';

  var DEFAULT_BLUE_DRAFT = [
    'UFN_DREADNOUGHT_BB',
    'UFN_SUPERCARRIER_CV',
    'UFN_AEGIS_CA',
    'UFN_DDG_MISSILE',
    'UFN_RECON_FSG',
    'UFN_SSGN_MISSILE'
  ];

  var DEFAULT_RED_DRAFT = [
    'CRN_BASTION_BB',
    'CRN_EMALS_CV',
    'CRN_RENHAI_CA',
    'CRN_DDG_MISSILE',
    'CRN_MISSILE_FSG',
    'CRN_SSGN_MISSILE'
  ];

  function getDefaultFactionDraft(factionId) {
    if (BB.FACTIONS && BB.FACTIONS[factionId] && BB.FACTIONS[factionId].defaultDraft) {
      return BB.FACTIONS[factionId].defaultDraft.slice();
    }
    return factionId === 'CRN' ? DEFAULT_RED_DRAFT.slice() : DEFAULT_BLUE_DRAFT.slice();
  }

  function createEmptyIntel() {
    return {
      visibleShipIds: {},
      visibleMineIds: {},
      knownMineIds: {},
      lkps: {},
      bearingClues: [],
      reconZones: [],
      satelliteZones: [],
      capZones: [],
      observedTrajectories: []
    };
  }

  var FLEET_VALUE_BY_CLASS = { CV: 100, BB: 90, CA: 72, DD: 55, SS: 58, FSG: 36 };

  function createDeadlockState(map) {
    return {
      active: false,
      activatedOnTurn: null,
      justActivated: false,
      noDamageTurns: 0,
      damageThisRound: 0,
      quietTurnsAfterActive: 0,
      holder: null,
      holdTurns: 0,
      status: 'INACTIVE', // INACTIVE | NEUTRAL | HOLDING_BLUE | HOLDING_RED | CONTESTED
      zone: (map && map.deadlockZone) ? map.deadlockZone : {
        kind: 'SEA_BASIN', shape: 'CIRCLE', x: 150, z: 150, radius: 46,
        titleKey: 'dl_zone_sea', descKey: 'dl_goal_sea'
      }
    };
  }

  function createEmptySideStats() {
    return {
      shotsFired: 0,
      shotsHit: 0,
      totalDamageDealt: 0,
      totalDamageTaken: 0,
      shipsSunk: 0,
      shipsLost: 0,
      cruiseFired: 0,
      cruiseIntercepted: 0,
      airStrikes: 0,
      capLaunched: 0,
      dogfights: 0,
      minesLaid: 0,
      minesTriggered: 0,
      radarSweeps: 0,
      sonarPings: 0,
      satellitesUsed: 0,
      weaponDamage: { artillery: 0, cruise: 0, air: 0, torpedo: 0, asw: 0, mine: 0 }
    };
  }

  function createEmptyStats() {
    return {
      sides: { BLUE: createEmptySideStats(), RED: createEmptySideStats() },
      perShip: {},
      timeline: []
    };
  }

  function initMatchShipStats(state) {
    state.stats = createEmptyStats();
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      state.stats.perShip[s.id] = {
        id: s.id, side: s.side, callsign: s.callsign,
        variantId: s.variantId, classId: s.classId,
        shots: 0, hits: 0, dmgDealt: 0, dmgTaken: 0, kills: 0, minesLaid: 0,
        weaponDamage: {}
      };
    }
    snapshotTimeline(state, 0);
  }

  function snapshotTimeline(state, turnNum) {
    if (!state || !state.stats || !state.stats.timeline) return;
    var blueHp = 0, redHp = 0, blueAlive = 0, redAlive = 0;
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      if (s.sunk) continue;
      var hp = BB.getShipTotalHp(s).hp;
      if (s.side === 'BLUE') { blueHp += hp; blueAlive++; }
      else if (s.side === 'RED') { redHp += hp; redAlive++; }
    }
    var blueDmg = (state.stats.sides && state.stats.sides.BLUE && state.stats.sides.BLUE.totalDamageDealt) || 0;
    var redDmg = (state.stats.sides && state.stats.sides.RED && state.stats.sides.RED.totalDamageDealt) || 0;
    var tl = state.stats.timeline;
    var tVal = turnNum !== undefined ? turnNum : state.turn;
    var entry = {
      turn: tVal,
      blueHp: blueHp,
      redHp: redHp,
      blueAlive: blueAlive,
      redAlive: redAlive,
      blueDmg: blueDmg,
      redDmg: redDmg,
      deadlockActive: !!(state.deadlock && state.deadlock.active)
    };
    if (tl.length > 0 && tl[tl.length - 1].turn === tVal) {
      tl[tl.length - 1] = entry;
    } else {
      tl.push(entry);
    }
  }

  function computeDominanceBreakdown(state) {
    var out = {
      BLUE: { alive: 0, hp: 0, maxHp: 0, hpPct: 0, value: 0, damageDealt: 0 },
      RED:  { alive: 0, hp: 0, maxHp: 0, hpPct: 0, value: 0, damageDealt: 0 }
    };
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      var sideObj = out[s.side];
      if (!sideObj) continue;
      var tot = BB.getShipTotalHp(s);
      sideObj.maxHp += tot.maxHp;
      if (!s.sunk) {
        sideObj.alive++;
        sideObj.hp += tot.hp;
        sideObj.value += (FLEET_VALUE_BY_CLASS[s.classId] || 40);
      }
    }
    ['BLUE', 'RED'].forEach(function (sd) {
      out[sd].hpPct = out[sd].maxHp > 0 ? Math.round((out[sd].hp / out[sd].maxHp) * 1000) / 10 : 0;
      out[sd].damageDealt = (state.stats && state.stats.sides && state.stats.sides[sd]) ? state.stats.sides[sd].totalDamageDealt : 0;
    });
    return out;
  }

  function computeDominanceWinner(state) {
    var b = computeDominanceBreakdown(state);
    if (b.BLUE.alive !== b.RED.alive) return b.BLUE.alive > b.RED.alive ? 'BLUE' : 'RED';
    if (b.BLUE.hpPct !== b.RED.hpPct) return b.BLUE.hpPct > b.RED.hpPct ? 'BLUE' : 'RED';
    if (b.BLUE.value !== b.RED.value) return b.BLUE.value > b.RED.value ? 'BLUE' : 'RED';
    if (b.BLUE.damageDealt !== b.RED.damageDealt) return b.BLUE.damageDealt > b.RED.damageDealt ? 'BLUE' : 'RED';
    return 'DRAW';
  }

  function sideCanDamageOpponent(state, side) {
    var foeSide = side === 'BLUE' ? 'RED' : 'BLUE';
    var foeHasSurface = false, foeHasSub = false;
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var fs = state.ships[keys[i]];
      if (fs.side === foeSide && !fs.sunk) {
        if (fs.classId === 'SS') foeHasSub = true;
        else foeHasSurface = true;
      }
    }
    if (!foeHasSurface && !foeHasSub) return true;
    // Active mines belonging to side still threaten opponents
    for (var mn = 0; mn < (state.mines || []).length; mn++) {
      if (state.mines[mn].side === side) return true;
    }
    for (var j = 0; j < keys.length; j++) {
      var s = state.ships[keys[j]];
      if (s.side !== side || s.sunk) continue;
      var v = BB.getVariant(s.variantId);
      if (!v || !v.weapons) continue;
      for (var w = 0; w < v.weapons.length; w++) {
        var wid = v.weapons[w];
        var wd = BB.WEAPONS[wid];
        if (!wd || wd.isCap) continue;
        var ws = s.weaponStates && s.weaponStates[wid];
        var usableEventually = !ws || ws.ammo === -1 || ws.ammo > 0 || (wd.reserveReloadTurns > 0);
        if (!usableEventually) continue;
        // Since submarines must surface every 5 turns, any surface-hitting weapon can damage surfaced SS eventually!
        return true;
      }
    }
    return false;
  }

  function evaluateRoundEnd(state) {
    if (!state || state.phase !== 'BATTLE') return { winner: state ? state.winner : null };
    if (!state.deadlock) state.deadlock = createDeadlockState(state.map);
    var dl = state.deadlock;
    dl.justActivated = false;

    snapshotTimeline(state, state.turn);

    // 1. Annihilation check
    var ann = checkVictory(state);
    if (ann) return { winner: ann, reason: state.victoryReason };

    // 2. Combat-Ineffective check (both sides out of usable/reloadable weapons or mines)
    var blueCan = sideCanDamageOpponent(state, 'BLUE');
    var redCan = sideCanDamageOpponent(state, 'RED');
    if (!blueCan || !redCan) {
      state.phase = 'GAME_OVER';
      if (blueCan && !redCan) { state.winner = 'BLUE'; state.victoryReason = 'COMBAT_INEFFECTIVE'; }
      else if (redCan && !blueCan) { state.winner = 'RED'; state.victoryReason = 'COMBAT_INEFFECTIVE'; }
      else { state.winner = computeDominanceWinner(state); state.victoryReason = 'STRATEGIC_DOMINANCE'; }
      return { winner: state.winner, reason: state.victoryReason };
    }

    // 3. Quiet-round counters
    if ((dl.damageThisRound || 0) <= 0) {
      dl.noDamageTurns = (dl.noDamageTurns || 0) + 1;
      if (dl.active) dl.quietTurnsAfterActive = (dl.quietTurnsAfterActive || 0) + 1;
    } else {
      dl.noDamageTurns = 0;
      dl.quietTurnsAfterActive = 0;
    }
    dl.damageThisRound = 0;

    var cfg = BB.DEADLOCK || { START_TURN: 18, NO_DAMAGE_TURNS: 5, HOLD_TURNS_TO_WIN: 3, HARD_TURN_CAP: 35, POST_DEADLOCK_QUIET_CAP: 8 };

    // 4. Activate DEADLOCK PROTOCOL when quiet >= 5 turns OR entering turn >= 18
    if (!dl.active && ((state.turn + 1) >= cfg.START_TURN || dl.noDamageTurns >= cfg.NO_DAMAGE_TURNS)) {
      dl.active = true;
      dl.activatedOnTurn = state.turn + 1;
      dl.justActivated = true;
      dl.status = 'NEUTRAL';
      dl.holder = null;
      dl.holdTurns = 0;
      dl.quietTurnsAfterActive = 0;
      if (state.map && state.map.deadlockZone) dl.zone = state.map.deadlockZone;
      // Tighten submarine dive ceiling to 2 turns immediately under DEADLOCK PROTOCOL
      var dKeys = Object.keys(state.ships);
      for (var di = 0; di < dKeys.length; di++) {
        var ds = state.ships[dKeys[di]];
        if (!ds.sunk && ds.classId === 'SS') {
          var newMax = BB.getSubMaxEndurance ? BB.getSubMaxEndurance(ds, state) : 2;
          ds.subMaxEndurance = newMax;
          if (ds.subEndurance > newMax) ds.subEndurance = newMax;
        }
      }
    } else if (dl.active) {
      // 5. Strict single-side surface-only zone occupation (submerged SS never counts!)
      var blueIn = 0, redIn = 0;
      var zKeys = Object.keys(state.ships);
      for (var zi = 0; zi < zKeys.length; zi++) {
        var zs = state.ships[zKeys[zi]];
        if (zs.sunk || zs.submerged) continue;
        if (BB.MapGenerator.isPointInDeadlockZone(dl.zone, zs.x, zs.z)) {
          if (zs.side === 'BLUE') blueIn++;
          else if (zs.side === 'RED') redIn++;
        }
      }
      if (blueIn > 0 && redIn > 0) {
        dl.status = 'CONTESTED';
        dl.holder = null;
        dl.holdTurns = 0;
      } else if (blueIn > 0) {
        dl.holdTurns = (dl.holder === 'BLUE') ? (dl.holdTurns + 1) : 1;
        dl.holder = 'BLUE';
        dl.status = 'HOLDING_BLUE';
      } else if (redIn > 0) {
        dl.holdTurns = (dl.holder === 'RED') ? (dl.holdTurns + 1) : 1;
        dl.holder = 'RED';
        dl.status = 'HOLDING_RED';
      } else {
        dl.status = 'NEUTRAL';
        dl.holder = null;
        dl.holdTurns = 0;
      }
      if (dl.holder && dl.holdTurns >= cfg.HOLD_TURNS_TO_WIN) {
        state.phase = 'GAME_OVER';
        state.winner = dl.holder;
        state.victoryReason = 'DEADLOCK_CONTROL';
        return { winner: state.winner, reason: state.victoryReason };
      }
    }

    // 6. Hard turn cap & post-deadlock quiet cap
    if (state.turn >= cfg.HARD_TURN_CAP || dl.quietTurnsAfterActive >= cfg.POST_DEADLOCK_QUIET_CAP) {
      state.phase = 'GAME_OVER';
      state.winner = computeDominanceWinner(state);
      state.victoryReason = 'STRATEGIC_DOMINANCE';
      return { winner: state.winner, reason: state.victoryReason };
    }

    return { winner: null, deadlockJustActivated: dl.justActivated };
  }

  function validateFleetDraft(draftIds) {
    var list = Array.isArray(draftIds) ? draftIds : [];
    var maxPerClass = (BB.FLEET_RULES && BB.FLEET_RULES.MAX_PER_CLASS) || 2;
    var counts = { CV: 0, BB: 0, CA: 0, DD: 0, FSG: 0, SS: 0 };
    var hasSurfaceGun = false;
    var hasAsw = false;

    for (var i = 0; i < list.length; i++) {
      var v = BB.getVariant(list[i]);
      if (!v) continue;
      counts[v.classId] = (counts[v.classId] || 0) + 1;
      var ws = v.weapons || [];
      for (var w = 0; w < ws.length; w++) {
        var wd = BB.WEAPONS[ws[w]];
        if (!wd) continue;
        if (v.classId !== 'SS' && wd.ammo === -1) hasSurfaceGun = true;
        if (wd.antiSub && !wd.isMine) hasAsw = true;
      }
    }

    var overClassIds = [];
    var cKeys = Object.keys(counts);
    for (var c = 0; c < cKeys.length; c++) {
      if (counts[cKeys[c]] > maxPerClass) overClassIds.push(cKeys[c]);
    }
    var maxPerClassOk = overClassIds.length === 0;
    var sizeOk = list.length >= 1 && list.length <= 6;
    var violations = [];
    if (!sizeOk) violations.push('SIZE');
    if (!maxPerClassOk) violations.push('MAX_CLASS');
    if (!hasSurfaceGun) violations.push('NO_SURFACE_GUN');
    if (!hasAsw) violations.push('NO_ASW');
    return {
      ok: sizeOk && maxPerClassOk && hasSurfaceGun && hasAsw,
      checks: {
        sizeOk: sizeOk,
        maxPerClass: maxPerClassOk,
        hasSurfaceGun: hasSurfaceGun,
        hasAsw: hasAsw,
        counts: counts,
        overClassIds: overClassIds,
        limit: maxPerClass
      },
      violations: violations
    };
  }

  function createWeaponStates(variant) {
    var ws = {};
    for (var i = 0; i < variant.weapons.length; i++) {
      var wid = variant.weapons[i];
      var def = BB.WEAPONS[wid];
      ws[wid] = {
        ammo: def ? def.ammo : -1,
        maxAmmo: def ? def.ammo : -1,
        cooldown: 0,
        reloadLeft: 0
      };
    }
    return ws;
  }

  function pickFullShipName(side, classId, usedNames) {
    var pool = (BB.SHIP_NAME_POOLS && BB.SHIP_NAME_POOLS[side] && BB.SHIP_NAME_POOLS[side][classId]) || ['Warship'];
    for (var i = 0; i < pool.length; i++) {
      if (!usedNames[pool[i]]) {
        usedNames[pool[i]] = true;
        return pool[i];
      }
    }
    var base = pool[0];
    var suffix = 2;
    while (usedNames[base + ' ' + suffix]) suffix++;
    var nm = base + ' ' + suffix;
    usedNames[nm] = true;
    return nm;
  }

  function createShipEntity(side, idx, variantId, x, z, heading, usedNames) {
    var v = BB.getVariant(variantId);
    var cls = BB.CLASSES[v.classId];
    var numStr = String(idx + 1).padStart(2, '0');
    var fullName = pickFullShipName(side, v.classId, usedNames || {});
    var isSub = v.classId === 'SS';
    var maxSubE = (BB.SUB_ENDURANCE && BB.SUB_ENDURANCE.MAX) || 5;
    return {
      id: side + '-' + cls.code + '-' + numStr,
      callsign: fullName,
      side: side,
      classId: v.classId,
      variantId: variantId,
      x: x,
      z: z,
      heading: heading,
      turretYaw: heading,
      turretAimTargetYaw: heading,
      radarYaw: heading,
      radarAimTargetYaw: heading,
      submerged: isSub,
      subEndurance: isSub ? maxSubE : 0,
      subMaxEndurance: isSub ? maxSubE : 0,
      subForcedSurfaceTurns: 0,
      lastEnduranceTickTurn: 0,
      emconSilent: isSub,
      radarActive: false,
      sonarActiveThisTurn: false,
      selectedWeaponId: v.weapons[0],
      weaponStates: createWeaponStates(v),
      sections: BB.buildSectionsForVariant(variantId),
      hasMoved: false,
      moveUsed: 0,
      hasScanned: false,
      hasFired: false,
      sunk: false,
      length: cls.length,
      beam: cls.beam
    };
  }

  function deploySideFormation(map, side, draftIds) {
    var zone = BB.ZONES[side];
    var centerZ = Math.round((zone.minZ + zone.maxZ) * 0.5);
    var heading = (side === 'BLUE') ? (-Math.PI * 0.5) : (Math.PI * 0.5);
    var rng = BB.createRNG(map.seed + ':' + side + ':DEPLOY');
    var list = [];
    var usedNames = {};
    var span = Math.round(BB.MAP_SIZE * 0.60); // 180 km spread across 300 km front
    var count = Math.max(1, draftIds.length);
    var startX = Math.round((BB.MAP_SIZE - span) * 0.5);
    var minSep = 22.0;

    for (var i = 0; i < draftIds.length; i++) {
      var frac = count === 1 ? 0.5 : (i / (count - 1));
      var baseX = startX + frac * span + (rng() - 0.5) * 10;
      var baseZ = centerZ + (rng() - 0.5) * 14;
      var chosen = BB.MapGenerator.findNearestWaterTile(map, baseX, BB.clamp(baseZ, zone.minZ + 5, zone.maxZ - 5));
      for (var tries = 0; tries < 12; tries++) {
        var tooClose = false;
        for (var j = 0; j < list.length; j++) {
          if (BB.dist(chosen.x, chosen.z, list[j].x, list[j].z) < minSep) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) break;
        var angT = (tries * 2.15) + rng() * 0.4;
        var radT = 22.0 + tries * 3.8;
        var candX = BB.clamp(baseX + Math.cos(angT) * radT, 14, BB.MAP_SIZE - 14);
        var candZ = BB.clamp(baseZ + Math.sin(angT) * radT * 0.5, zone.minZ + 5, zone.maxZ - 5);
        chosen = BB.MapGenerator.findNearestWaterTile(map, candX, candZ);
      }
      list.push(createShipEntity(side, i, draftIds[i], chosen.x, chosen.z, heading, usedNames));
    }
    return list;
  }

  function refreshSideTurnState(state, side) {
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      if (s.side !== side || s.sunk) continue;
      s.hasMoved = false;
      s.moveUsed = 0;
      s.hasScanned = false;
      s.hasFired = false;
      s.radarActive = false;
      s.sonarActiveThisTurn = false;

      // Weapon cooldown & 3-turn Reserve Reload tick for ASW / Torpedoes / Carrier Air
      if (s.weaponStates) {
        var wKeys = Object.keys(s.weaponStates);
        for (var w = 0; w < wKeys.length; w++) {
          var wid = wKeys[w];
          var ws = s.weaponStates[wid];
          if (ws.cooldown > 0) ws.cooldown--;
          var wd = BB.WEAPONS[wid];
          if (ws.ammo === 0 && wd && wd.reserveReloadTurns > 0 && ws.reloadLeft > 0) {
            ws.reloadLeft--;
            if (ws.reloadLeft <= 0) {
              ws.ammo = 1;
              ws.reloadLeft = 0;
            }
          }
        }
      }

      // Submarine 5-turn submerged endurance & 1-turn forced surface resupply
      if (s.classId === 'SS' && state.turn > 1 && s.lastEnduranceTickTurn !== state.turn) {
        s.lastEnduranceTickTurn = state.turn;
        var maxE = BB.getSubMaxEndurance ? BB.getSubMaxEndurance(s, state) : ((BB.SUB_ENDURANCE && BB.SUB_ENDURANCE.MAX) || 5);
        s.subMaxEndurance = maxE;
        if (s.submerged) {
          var curE = (s.subEndurance !== undefined ? s.subEndurance : maxE);
          s.subEndurance = Math.min(maxE, curE) - 1;
          if (s.subEndurance <= 0) {
            s.submerged = false;
            s.subEndurance = 0;
            s.subForcedSurfaceTurns = (BB.SUB_ENDURANCE && BB.SUB_ENDURANCE.RESUPPLY_TURNS) || 1;
          }
        } else {
          if (s.subForcedSurfaceTurns > 0) s.subForcedSurfaceTurns--;
          if (s.subForcedSurfaceTurns <= 0) {
            s.subEndurance = maxE;
          }
        }
      }
    }
    if (state.satellite[side].cooldown > 0) {
      state.satellite[side].cooldown--;
    }
    BB.Sensors.pruneExpiredIntel(state, side);
    BB.Sensors.recomputeVisibility(state, side);
  }

  function checkVictory(state) {
    var blueAlive = 0, redAlive = 0;
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      if (s.sunk) continue;
      if (s.side === 'BLUE') blueAlive++;
      else if (s.side === 'RED') redAlive++;
    }
    if (blueAlive === 0 || redAlive === 0) {
      state.phase = 'GAME_OVER';
      state.winner = blueAlive > 0 ? 'BLUE' : (redAlive > 0 ? 'RED' : 'DRAW');
      if (!state.victoryReason) state.victoryReason = 'ANNIHILATION';
      return state.winner;
    }
    return null;
  }

  function sampleTrajFallback(kind, x1, z1, x2, z2, t) {
    if (BB.Math3D && BB.Math3D.sampleTrajectoryPoint) {
      return BB.Math3D.sampleTrajectoryPoint(kind, x1, z1, x2, z2, t);
    }
    var x = x1 + (x2 - x1) * t;
    var z = z1 + (z2 - z1) * t;
    var dTot = Math.hypot(x2 - x1, z2 - z1);
    var subY = BB.SUBSURFACE_Y !== undefined ? BB.SUBSURFACE_Y : -2.2;
    function ss(e0, e1, v) { var u = BB.clamp((v - e0) / Math.max(1e-6, e1 - e0), 0, 1); return u * u * (3 - 2 * u); }
    var y = 0.25;
    if (kind === 'TORPEDO') y = subY + 0.30;
    else if (kind === 'MISSILE') {
      var climb = ss(0, 0.22, t), dive = ss(0.76, 1.0, t);
      y = 0.36 + (BB.clamp(dTot * 0.055, 4.2, 13.5) * climb + Math.sin(t * Math.PI) * 1.6) * (1 - dive) + 0.14 * dive;
    } else if (kind === 'ROCKET') {
      var rp = BB.clamp(dTot * 0.14, 3.0, 9.5);
      var pl = ss(0.80, 1.0, t);
      y = (0.36 + 4.0 * rp * t * (1 - t)) * (1 - pl) + (subY + 0.5) * pl;
    } else if (kind === 'AIR_STRIKE' || kind === 'AIR_CAP') {
      y = 0.45 + 4.6 * ss(0, 0.18, t) * (1 - ss(0.82, 1, t) * 0.12);
    } else {
      y = 0.36 + 4.0 * BB.clamp(dTot * 0.16, 2.4, 14.5) * t * (1 - t);
    }
    return [x, y, z];
  }

  function clipTrajectoryForViewer(state, viewerSide, meta) {
    if (!meta || meta.kind === 'MINE') return null;
    var steps = 40;
    var currentSeg = [];
    var segments = [];

    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var pt3 = sampleTrajFallback(meta.kind, meta.x1, meta.z1, meta.x2, meta.z2, t);
      var px = pt3[0], py = pt3[1], pz = pt3[2];

      // Points near friendly ships/impact or directly inside viewer's sensors are visible
      var nearImpact = BB.dist(px, pz, meta.x2, meta.z2) <= 18.0 && !meta.underwater;
      var obs = BB.Sensors.isPointObservedBySide(state, viewerSide, px, pz, {
        underwater: meta.underwater,
        airborne: meta.airborne
      });
      var isVis = obs.observed || (nearImpact && BB.Sensors.isPointObservedBySide(state, viewerSide, meta.x2, meta.z2, { underwater: meta.underwater, airborne: true }).observed);

      // Special: submarine launch points remain covert unless active sonar specifically catches them
      if (i < 5 && meta.underwater) isVis = obs.observed && obs.by === 'SONAR';

      if (isVis) {
        currentSeg.push({ x: px, y: py, z: pz, t: t });
      } else if (currentSeg.length > 0) {
        if (currentSeg.length >= 2) segments.push(currentSeg);
        currentSeg = [];
      }
    }
    if (currentSeg.length >= 2) segments.push(currentSeg);
    if (segments.length === 0) return null;
    return segments;
  }

  // Basic Milestone 2.5 Fair Sparring AI (ZERO MAPHACKING: only reads sanitizeStateForSide(state, 'RED'))
  // Records Fog-of-War-clipped observedEvents so BLUE watches enemy activity occurring inside BLUE sensors!
  function runBasicOpponentTurn(state) {
    var view = BB.Sensors.sanitizeStateForSide(state, 'RED');
    var diff = state.aiDifficulty || 'NORMAL';
    var isEasy = diff === 'EASY';
    var isHard = diff === 'HARD' || diff === 'VERY_HARD' || diff === 'ELITE';
    var isTop = diff === 'VERY_HARD' || diff === 'ELITE';

    var myShips = [];
    var seenEnemies = [];
    var sKeys = Object.keys(view.ships);
    for (var i = 0; i < sKeys.length; i++) {
      var s = view.ships[sKeys[i]];
      if (s.sunk) continue;
      if (s.side === 'RED') myShips.push(s);
      else seenEnemies.push(s);
    }

    var logs = [];
    var observedEvents = [];
    var defaultFocus = { x: Math.round(BB.MAP_SIZE * 0.5), z: Math.round(BB.MAP_SIZE * 0.72) };
    if (view.lkps && view.lkps.length > 0) defaultFocus = view.lkps[0];

    for (var k = 0; k < myShips.length; k++) {
      var ship = myShips[k];
      if (ship.sunk) continue;

      // Highest-priority target from AI's sanitized Fog-of-War state (zero maphacking)
      var focus = null;
      if (seenEnemies.length > 0) {
        if (isTop) {
          seenEnemies.sort(function (a, b) {
            var aHp = 0, bHp = 0;
            for (var si1 = 0; si1 < a.sections.length; si1++) aHp += a.sections[si1].hp;
            for (var si2 = 0; si2 < b.sections.length; si2++) bHp += b.sections[si2].hp;
            var aVal = (a.classId === 'CV' ? -30 : (a.classId === 'BB' ? -15 : 0)) + aHp;
            var bVal = (b.classId === 'CV' ? -30 : (b.classId === 'BB' ? -15 : 0)) + bHp;
            return aVal - bVal;
          });
        }
        focus = seenEnemies[0];
      } else if (view.lkps && view.lkps.length > 0) {
        focus = view.lkps[0];
      } else if (isHard && view.bearingClues && view.bearingClues.length > 0) {
        var bc = view.bearingClues[view.bearingClues.length - 1];
        var br = BB.degToRad(bc.bearingDeg || 0);
        focus = {
          x: BB.clamp(bc.ox + Math.cos(br) * 70, 24, BB.MAP_SIZE - 24),
          z: BB.clamp(bc.oz + Math.sin(br) * 70, 24, BB.MAP_SIZE - 24)
        };
      } else {
        focus = defaultFocus;
      }

      var aimX = focus.x, aimZ = focus.z;
      var dToFocus = BB.dist(ship.x, ship.z, aimX, aimZ);

      // 1. Sensor sweeps by difficulty discipline
      var shouldScan = false;
      if (!ship.hasScanned) {
        if (isEasy) {
          shouldScan = (ship.classId !== 'SS' && ((state.turn + k) % 3 === 0));
        } else if (diff === 'NORMAL') {
          shouldScan = (ship.classId !== 'SS' && ((state.turn + k) % 2 === 0));
        } else if (diff === 'ELITE') {
          shouldScan = (ship.classId !== 'SS' && (ship.classId !== 'BB' || seenEnemies.length === 0));
        } else {
          shouldScan = (ship.classId !== 'SS');
        }
      }

      if (shouldScan) {
        if (ship.classId === 'DD') {
          BB.BattleState.activateSonarPing(state, ship.id);
        } else {
          BB.BattleState.activateRadarSweep(state, ship.id, aimX, aimZ);
        }
      }

      view = BB.Sensors.sanitizeStateForSide(state, 'RED');
      seenEnemies = [];
      var refreshedKeys = Object.keys(view.ships);
      for (var r = 0; r < refreshedKeys.length; r++) {
        var rs = view.ships[refreshedKeys[r]];
        if (!rs.sunk && rs.side === 'BLUE') seenEnemies.push(rs);
      }

      // 2. Movement & FoW-sanitized movement observation (scaled to real 1-hour km/h speeds)
      var primaryWid = ship.selectedWeaponId;
      var primaryR = BB.getEffectiveWeaponRange(ship, primaryWid);
      var needsApproach = seenEnemies.length === 0 || dToFocus > primaryR * (isHard ? 0.78 : 0.85);
      if (!ship.hasMoved && needsApproach) {
        var stepFwd = Math.min(BB.getEffectiveSpeed(ship) * 0.82, ship.classId === 'CV' ? 22 : (isHard ? 44 : 34));
        var desiredZ = ship.classId === 'CV' ? BB.clamp(ship.z + stepFwd, 24, 130) : BB.clamp(ship.z + stepFwd, 28, BB.MAP_SIZE - 56);
        var desiredX = BB.clamp(ship.x + (aimX - ship.x) * (isHard ? 0.36 : 0.28), 24, BB.MAP_SIZE - 24);
        var dest = BB.MapGenerator.findNearestWaterTile(state.map, desiredX, desiredZ);
        var preX = ship.x, preZ = ship.z;
        var mv = BB.BattleState.moveShip(state, ship.id, dest.x, dest.z);
        if (mv.ok && mv.path && mv.path.length >= 2) {
          var obsSeg = [];
          for (var pi = mv.path.length - 1; pi >= 0; pi--) {
            var p = mv.path[pi];
            if (BB.Sensors.isPointObservedBySide(state, 'BLUE', p.x, p.z, { underwater: ship.submerged }).observed) {
              obsSeg.push({ x: p.x, z: p.z });
            } else {
              break;
            }
          }
          obsSeg.reverse();
          if (obsSeg.length >= 2) {
            observedEvents.push({
              type: 'MOVE_OBSERVED',
              shipId: ship.id,
              classId: ship.classId,
              callsign: ship.callsign,
              submerged: ship.submerged,
              path: obsSeg,
              fromX: preX, fromZ: preZ
            });
          }
        }
        if (mv.mineHit) {
          logs.push({ key: 'log_ai_hit_mine', vars: { callsign: ship.callsign, sunk: mv.mineHit.sunk } });
          observedEvents.push({
            type: 'MINE_HIT_OBSERVED',
            shipId: ship.id,
            classId: ship.classId,
            x: mv.mineHit.x,
            z: mv.mineHit.z,
            sunk: mv.mineHit.sunk
          });
        }
      }
      if (ship.sunk) continue;

      // 3. Fire weapon / launch Carrier Air & CAP + record observed trajectories
      if (!ship.hasFired) {
        var fired = false;
        var capCadence = isEasy ? 3 : 2;
        if (ship.classId === 'CV' && ((state.turn + k) % capCadence === 1) && ship.weaponStates.CARRIER_CAP && ship.weaponStates.CARRIER_CAP.ammo > 0) {
          var capTgtX = BB.clamp(ship.x + (aimX - ship.x) * 0.45, 32, BB.MAP_SIZE - 32);
          var capTgtZ = BB.clamp(ship.z + 64, 34, BB.MAP_SIZE - 64);
          var capRes = BB.BattleState.fireWeapon(state, ship.id, 'CARRIER_CAP', capTgtX, capTgtZ);
          if (capRes.ok) fired = true;
        }

        for (var e = 0; e < seenEnemies.length && !fired; e++) {
          var tgt = seenEnemies[e];
          var vDef = BB.getVariant(ship.variantId);
          for (var w = 0; w < vDef.weapons.length && !fired; w++) {
            var wid = vDef.weapons[w];
            if (BB.WEAPONS[wid].isMine || BB.WEAPONS[wid].isCap) continue;
            var res = BB.BattleState.fireWeapon(state, ship.id, wid, tgt.x, tgt.z);
            if (res.ok) {
              fired = true;
              var meta = res.trajectoryMeta;
              var segs = clipTrajectoryForViewer(state, 'BLUE', meta);
              if (segs) {
                var endSeg = segs[segs.length - 1];
                var sStart = segs[0][0];
                var sEnd = endSeg[endSeg.length - 1];
                logs.push({
                  key: 'log_obs_incoming',
                  vars: { wpn: BB.WEAPONS[wid].nameKey, coord: BB.formatCoord(sEnd.x, sEnd.z) }
                });
                state.intel.BLUE.observedTrajectories.push({
                  turn: state.turn + 1,
                  kind: meta.kind,
                  weaponId: wid,
                  segments: segs
                });
                observedEvents.push({
                  type: 'PROJECTILE_OBSERVED',
                  weaponId: wid,
                  attackerId: ship.id,
                  attackerClassId: ship.classId,
                  kind: meta.kind,
                  segments: segs,
                  x1: sStart.x,
                  z1: sStart.z,
                  x2: res.hits.length > 0 || BB.Sensors.isPointObservedBySide(state, 'BLUE', meta.x2, meta.z2, { underwater: meta.underwater }).observed ? meta.x2 : sEnd.x,
                  z2: res.hits.length > 0 || BB.Sensors.isPointObservedBySide(state, 'BLUE', meta.x2, meta.z2, { underwater: meta.underwater }).observed ? meta.z2 : sEnd.z,
                  hits: res.hits,
                  intercepted: res.intercepted,
                  dogfight: res.dogfight,
                  durationMs: Math.min(3200, meta.durationMs),
                  salvoCount: meta.salvoCount
                });
              }
            }
          }
        }

        // Top AI can also probe fresh LKP coordinates with long-range strike/missiles
        if (!fired && isTop && seenEnemies.length === 0 && view.lkps && view.lkps.length > 0) {
          var lkpTgt = view.lkps[0];
          if ((state.turn - lkpTgt.turnSeen) <= 2) {
            var topDef = BB.getVariant(ship.variantId);
            for (var tw = 0; tw < topDef.weapons.length && !fired; tw++) {
              var twid = topDef.weapons[tw];
              if (BB.WEAPONS[twid].isMine || BB.WEAPONS[twid].isCap) continue;
              if (twid !== 'CARRIER_AIR' && twid !== 'CRUISE_MISSILE') continue;
              var lRes = BB.BattleState.fireWeapon(state, ship.id, twid, lkpTgt.x, lkpTgt.z);
              if (lRes.ok) fired = true;
            }
          }
        }

        if (!fired && ship.classId === 'SS' && ship.weaponStates.SEA_MINE && ship.weaponStates.SEA_MINE.ammo > 0 && ship.weaponStates.SEA_MINE.cooldown === 0) {
          var mWater = BB.MapGenerator.findNearestWaterTile(state.map, ship.x + 4, ship.z + 10);
          if (BB.dist(ship.x, ship.z, mWater.x, mWater.z) <= BB.WEAPONS.SEA_MINE.range) {
            BB.BattleState.fireWeapon(state, ship.id, 'SEA_MINE', mWater.x, mWater.z);
          }
        }
      }
    }
    return { logs: logs, observedEvents: observedEvents };
  }

  function refreshAiDraft(state) {
    if (!state || state.mode !== 'SKIRMISH' || !BB.AI || !BB.AI.selectFleetDraft) return;
    if (!state.factions || !state.map) return;
    state.drafts.RED = BB.AI.selectFleetDraft(
      state.factions.RED,
      state.aiDifficulty || 'NORMAL',
      state.mapPresetId || state.map.presetId,
      state.map.seed
    );
  }

  BB.BattleState = {
    DEFAULT_BLUE_DRAFT: DEFAULT_BLUE_DRAFT,
    DEFAULT_RED_DRAFT: DEFAULT_RED_DRAFT,
    clipTrajectoryForViewer: clipTrajectoryForViewer,
    createShipEntity: createShipEntity,
    deploySideFormation: deploySideFormation,
    validateFleetDraft: validateFleetDraft,
    evaluateRoundEnd: evaluateRoundEnd,
    computeDominanceBreakdown: computeDominanceBreakdown,
    triggerDeadlockNow: function (state) {
      if (!state) return false;
      if (!state.deadlock) state.deadlock = createDeadlockState(state.map);
      if (state.deadlock.active) return true;
      state.deadlock.active = true;
      state.deadlock.activatedOnTurn = state.turn;
      state.deadlock.justActivated = true;
      state.deadlock.status = 'NEUTRAL';
      state.deadlock.holder = null;
      state.deadlock.holdTurns = 0;
      state.deadlock.quietTurnsAfterActive = 0;
      if (state.map && state.map.deadlockZone) state.deadlock.zone = state.map.deadlockZone;
      var keys = Object.keys(state.ships || {});
      for (var i = 0; i < keys.length; i++) {
        var s = state.ships[keys[i]];
        if (!s.sunk && s.classId === 'SS') {
          var newMax = BB.getSubMaxEndurance ? BB.getSubMaxEndurance(s, state) : 2;
          s.subMaxEndurance = newMax;
          if (s.subEndurance > newMax) s.subEndurance = newMax;
        }
      }
      return true;
    },

    createState: function (seedStr, mode, startPhase, mapPresetId, opts) {
      opts = opts || {};
      var playerFaction = opts.playerFaction === 'CRN' ? 'CRN' : 'UFN';
      var aiFaction = playerFaction === 'UFN' ? 'CRN' : 'UFN';
      var aiDifficulty = opts.aiDifficulty || 'NORMAL';
      var localSide = opts.localSide === 'RED' ? 'RED' : 'BLUE';
      var map = BB.MapGenerator.generateMap(seedStr, mapPresetId || 'ARCHIPELAGO_CLASSIC');
      var blueFac = opts.blueFaction ? (opts.blueFaction === 'CRN' ? 'CRN' : 'UFN') : playerFaction;
      var redFac = opts.redFaction ? (opts.redFaction === 'CRN' ? 'CRN' : 'UFN') : aiFaction;
      var state = {
        version: BB.VERSION,
        phase: startPhase || 'FLEET_BUILDER',
        mode: mode || 'SKIRMISH',
        turn: 1,
        activeSide: 'BLUE',
        localSide: localSide,
        playerNames: opts.playerNames || { BLUE: 'PLAYER 1', RED: mode === 'HOTSEAT' ? 'PLAYER 2' : (mode === 'ONLINE' ? 'OPPONENT' : 'AI COMMANDER') },
        handoffPending: null,
        winner: null,
        victoryReason: null,
        strictFleetRules: opts.strictFleetRules !== undefined ? !!opts.strictFleetRules : true,
        mapPresetId: map.presetId,
        map: map,
        aiDifficulty: aiDifficulty,
        aiMemory: {},
        deadlock: createDeadlockState(map),
        stats: createEmptyStats(),
        factions: {
          BLUE: blueFac,
          RED: redFac
        },
        drafts: {
          BLUE: getDefaultFactionDraft(blueFac),
          RED: getDefaultFactionDraft(redFac)
        },
        ships: {},
        shipOrder: { BLUE: [], RED: [] },
        mines: [],
        nextMineSeq: 1,
        satellite: {
          BLUE: { charges: BB.SATELLITE.MAX_CHARGES, maxCharges: BB.SATELLITE.MAX_CHARGES, cooldown: 0 },
          RED:  { charges: BB.SATELLITE.MAX_CHARGES, maxCharges: BB.SATELLITE.MAX_CHARGES, cooldown: 0 }
        },
        intel: {
          BLUE: createEmptyIntel(),
          RED: createEmptyIntel()
        },
        fxEvents: [],
        dirty: { map: true, weather: true }
      };

      refreshAiDraft(state);

      if (startPhase === 'DEPLOY' || startPhase === 'BATTLE') {
        BB.BattleState.finalizeDraftsAndDeploy(state, startPhase);
      }
      return state;
    },

    setPlayerFaction: function (state, factionId) {
      if (!state) return false;
      var pf = factionId === 'CRN' ? 'CRN' : 'UFN';
      var rf = pf === 'UFN' ? 'CRN' : 'UFN';
      state.factions = { BLUE: pf, RED: rf };
      if (state.phase === 'MAIN_MENU' || state.phase === 'FLEET_BUILDER') {
        state.drafts.BLUE = getDefaultFactionDraft(pf);
        state.drafts.RED = getDefaultFactionDraft(rf);
        refreshAiDraft(state);
      }
      return true;
    },

    setDrafts: function (state, side, list) {
      if (!state || !list || !list.length) return false;
      if (side !== 'BLUE' && side !== 'RED') return false;
      state.drafts[side] = list.slice(0, 6);
      return true;
    },

    exportDeployPositions: function (state, side) {
      var list = BB.BattleState.getSideShips(state, side);
      return list.map(function (s) {
        return { id: s.id, variantId: s.variantId, x: s.x, z: s.z, heading: s.heading };
      });
    },

    applyRemoteDeployPositions: function (state, side, positions) {
      if (!state || !positions || !positions.length) return false;
      for (var i = 0; i < positions.length; i++) {
        var p = positions[i];
        var ship = state.ships[p.id];
        if (!ship || ship.side !== side) continue;
        ship.x = p.x;
        ship.z = p.z;
        if (p.heading !== undefined) ship.heading = p.heading;
      }
      BB.Sensors.recomputeVisibility(state, 'BLUE');
      BB.Sensors.recomputeVisibility(state, 'RED');
      return true;
    },

    setAiDifficulty: function (state, difficultyId) {
      if (!state) return false;
      state.aiDifficulty = difficultyId || 'NORMAL';
      if (state.phase === 'MAIN_MENU' || state.phase === 'FLEET_BUILDER') {
        refreshAiDraft(state);
      }
      return true;
    },

    setMapPreset: function (state, presetId, seedStr) {
      if (!state) return false;
      var newMap = BB.MapGenerator.generateMap(seedStr || (state.map ? state.map.seed : BB.randomSeedCode()), presetId);
      state.mapPresetId = newMap.presetId;
      state.map = newMap;
      state.deadlock = createDeadlockState(newMap);
      state.dirty.map = true;
      state.dirty.weather = true;
      if (state.phase === 'MAIN_MENU' || state.phase === 'FLEET_BUILDER') {
        refreshAiDraft(state);
      }
      return true;
    },

    addToDraft: function (state, side, variantId) {
      if (!state || state.phase !== 'FLEET_BUILDER') return false;
      var list = state.drafts[side];
      if (!list || list.length >= 6) return false;
      list.push(variantId);
      return true;
    },

    removeFromDraft: function (state, side, index) {
      if (!state || state.phase !== 'FLEET_BUILDER') return false;
      var list = state.drafts[side];
      if (!list || index < 0 || index >= list.length || list.length <= 1) return false;
      list.splice(index, 1);
      return true;
    },

    finalizeDraftsAndDeploy: function (state, targetPhase, opts) {
      opts = opts || {};
      if (state.mode === 'SKIRMISH' && !opts.keepRedDraft) {
        refreshAiDraft(state);
      }
      state.aiMemory = {};
      state.victoryReason = null;
      state.deadlock = createDeadlockState(state.map);
      state.ships = {};
      state.shipOrder = { BLUE: [], RED: [] };
      var blueList = deploySideFormation(state.map, 'BLUE', state.drafts.BLUE);
      var redList = (state.mode === 'SKIRMISH' && BB.AI && BB.AI.deployFleet)
        ? BB.AI.deployFleet(state.map, 'RED', state.drafts.RED, state.aiDifficulty || 'NORMAL', createShipEntity)
        : deploySideFormation(state.map, 'RED', state.drafts.RED);

      for (var i = 0; i < blueList.length; i++) {
        state.ships[blueList[i].id] = blueList[i];
        state.shipOrder.BLUE.push(blueList[i].id);
      }
      for (var j = 0; j < redList.length; j++) {
        state.ships[redList[j].id] = redList[j];
        state.shipOrder.RED.push(redList[j].id);
      }

      initMatchShipStats(state);
      if (state.intel && state.intel.BLUE) state.intel.BLUE.lkps = {};
      if (state.intel && state.intel.RED) state.intel.RED.lkps = {};
      state.phase = targetPhase || 'DEPLOY';
      state.activeSide = 'BLUE';
      BB.Sensors.recomputeVisibility(state, 'BLUE', null, { recordLkp: false });
      BB.Sensors.recomputeVisibility(state, 'RED', null, { recordLkp: false });
      return true;
    },

    placeShipInDeploy: function (state, shipId, tx, tz) {
      if (state.phase !== 'DEPLOY') return { ok: false, reason: 'NOT_DEPLOY' };
      var ship = state.ships[shipId];
      if (!ship || ship.side !== state.activeSide) return { ok: false };
      var zone = BB.ZONES[ship.side];
      if (tz < zone.minZ || tz > zone.maxZ) return { ok: false, reason: 'OUTSIDE_ZONE' };
      if (BB.MapGenerator.isLand(state.map, tx, tz)) return { ok: false, reason: 'LAND_BLOCKED' };
      ship.x = tx;
      ship.z = tz;
      return { ok: true };
    },

    startBattleFromDeploy: function (state) {
      if (state.phase === 'DEPLOY' && state.mode === 'HOTSEAT' && state.activeSide === 'BLUE') {
        state.activeSide = 'RED';
        state.handoffPending = 'RED';
        return { ok: true, handoff: 'RED' };
      }
      state.phase = 'BATTLE';
      state.activeSide = 'BLUE';
      state.turn = 1;
      state.handoffPending = null;
      if (state.intel && state.intel.BLUE) state.intel.BLUE.lkps = {};
      if (state.intel && state.intel.RED) state.intel.RED.lkps = {};
      BB.Sensors.recomputeVisibility(state, 'BLUE', null, { recordLkp: true });
      BB.Sensors.recomputeVisibility(state, 'RED', null, { recordLkp: false });
      return { ok: true, started: true };
    },

    getSideShips: function (state, side) {
      var order = state.shipOrder[side] || [];
      var out = [];
      for (var i = 0; i < order.length; i++) {
        if (state.ships[order[i]]) out.push(state.ships[order[i]]);
      }
      return out;
    },

    getKnownEnemyMines: function (state, side) {
      if (!state || !state.mines || !state.intel || !state.intel[side]) return [];
      var intel = state.intel[side];
      var known = intel.knownMineIds || {};
      var vis = intel.visibleMineIds || {};
      var out = [];
      for (var i = 0; i < state.mines.length; i++) {
        var mn = state.mines[i];
        if (mn.side !== side && (known[mn.id] || vis[mn.id])) {
          out.push(mn);
        }
      }
      return out;
    },

    moveShip: function (state, shipId, tx, tz) {
      var ship = state.ships[shipId];
      if (!ship || ship.sunk) return { ok: false, reason: 'NO_SHIP' };
      var remSpeed = BB.getRemainingMoveRange(ship);
      if (ship.hasMoved || remSpeed < 0.5) return { ok: false, reason: 'ALREADY_MOVED' };

      var avoidMines = BB.BattleState.getKnownEnemyMines(state, ship.side);
      var plan = BB.MapGenerator.findClampedWaterPath(state.map, ship.x, ship.z, tx, tz, remSpeed, avoidMines);
      if (!plan || !plan.path || plan.path.length < 2 || plan.dist < 0.25) {
        return { ok: false, reason: 'OUT_OF_RANGE' };
      }

      var path = plan.path;
      var totalLen = plan.dist;
      var mineHit = BB.Combat.checkMineTriggers(state, ship, path);
      if (mineHit) {
        var distToMine = BB.dist(path[0].x, path[0].z, mineHit.x, mineHit.z);
        ship.heading = Math.atan2(mineHit.z - path[0].z, mineHit.x - path[0].x);
        ship.turretAimTargetYaw = ship.heading;
        if (!ship.hasFired) ship.turretYaw = ship.heading;
        if (ship.radarActive) ship.radarYaw = ship.heading;
        ship.radarAimTargetYaw = ship.radarYaw;
        ship.moveUsed = (ship.moveUsed || 0) + distToMine;
        var remAfterMine = ship.sunk ? 0 : BB.getRemainingMoveRange(ship);
        ship.hasMoved = (ship.sunk || remAfterMine < 0.5);
        BB.Sensors.recomputeVisibility(state, 'BLUE');
        BB.Sensors.recomputeVisibility(state, 'RED');
        checkVictory(state);
        return {
          ok: true,
          path: [path[0], { x: mineHit.x, z: mineHit.z }],
          dist: distToMine,
          remainingRange: remAfterMine,
          clamped: plan.clamped,
          mineHit: mineHit
        };
      }

      var dest = path[path.length - 1];
      var last = path[path.length - 2];
      ship.x = dest.x;
      ship.z = dest.z;
      ship.heading = Math.atan2(dest.z - last.z, dest.x - last.x);
      ship.turretAimTargetYaw = ship.heading;
      if (!ship.hasFired) ship.turretYaw = ship.heading;
      if (ship.radarActive) ship.radarYaw = ship.heading;
      ship.radarAimTargetYaw = ship.radarYaw;
      ship.moveUsed = (ship.moveUsed || 0) + totalLen;
      var remAfter = BB.getRemainingMoveRange(ship);
      ship.hasMoved = (remAfter < 0.5);

      BB.Sensors.recomputeVisibility(state, 'BLUE');
      BB.Sensors.recomputeVisibility(state, 'RED');
      return { ok: true, path: path, dist: totalLen, remainingRange: remAfter, clamped: plan.clamped };
    },

    activateRadarSweep: function (state, shipId, tx, tz) {
      var ship = state.ships[shipId];
      if (!ship || ship.sunk) return { ok: false };
      if (ship.submerged) return { ok: false, reason: 'SUBMERGED_NO_RADAR' };
      if (ship.hasScanned) return { ok: false, reason: 'ALREADY_SCANNED' };

      if (tx !== undefined && tz !== undefined) {
        ship.radarYaw = Math.atan2(tz - ship.z, tx - ship.x);
        ship.radarAimTargetYaw = ship.radarYaw;
      }
      ship.radarActive = true;
      ship.emconSilent = false;
      ship.hasScanned = true;
      if (state.stats && state.stats.sides && state.stats.sides[ship.side]) state.stats.sides[ship.side].radarSweeps++;

      BB.Sensors.emitEsmBearing(state, ship, 'RADAR');
      BB.Sensors.recomputeVisibility(state, ship.side);
      return { ok: true, bearingDeg: BB.headingToBearingDeg(ship.radarYaw) };
    },

    activateSonarPing: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship || ship.sunk) return { ok: false };
      if (ship.hasScanned) return { ok: false, reason: 'ALREADY_SCANNED' };
      ship.hasScanned = true;
      ship.emconSilent = false;
      ship.sonarActiveThisTurn = true;
      if (state.stats && state.stats.sides && state.stats.sides[ship.side]) state.stats.sides[ship.side].sonarPings++;

      var intel = state.intel[ship.side];
      if (!intel.knownMineIds) intel.knownMineIds = {};
      var prevKnown = {};
      var pkKeys = Object.keys(intel.knownMineIds);
      for (var pki = 0; pki < pkKeys.length; pki++) prevKnown[pkKeys[pki]] = true;

      BB.Sensors.emitEsmBearing(state, ship, 'SONAR');
      BB.Sensors.recomputeVisibility(state, ship.side);

      var chartedMines = [];
      var allMines = state.mines || [];
      for (var mi = 0; mi < allMines.length; mi++) {
        var mn = allMines[mi];
        if (mn.side !== ship.side && intel.knownMineIds[mn.id] && !prevKnown[mn.id]) {
          chartedMines.push({ id: mn.id, x: mn.x, z: mn.z });
        }
      }
      return { ok: true, chartedMines: chartedMines };
    },

    deploySatelliteRecon: function (state, side, tx, tz) {
      var sat = state.satellite[side];
      if (!sat || sat.charges <= 0 || sat.cooldown > 0) return { ok: false, reason: 'SAT_UNAVAILABLE' };
      sat.charges--;
      sat.cooldown = BB.SATELLITE.COOLDOWN;
      if (state.stats && state.stats.sides && state.stats.sides[side]) state.stats.sides[side].satellitesUsed++;
      state.intel[side].satelliteZones.push({
        x: BB.clamp(tx, 1, BB.MAP_SIZE - 1),
        z: BB.clamp(tz, 1, BB.MAP_SIZE - 1),
        radius: BB.SATELLITE.RADIUS,
        turn: state.turn,
        isSatellite: true
      });
      state.fxEvents.push({ kind: 'SAT_SCAN', x1: tx, z1: tz, x2: tx, z2: tz, bornAt: Date.now() });
      BB.Sensors.recomputeVisibility(state, side);
      return { ok: true, chargesLeft: sat.charges };
    },

    toggleEmcon: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship || ship.sunk) return false;
      ship.emconSilent = !ship.emconSilent;
      if (ship.emconSilent) ship.radarActive = false;
      BB.Sensors.recomputeVisibility(state, ship.side);
      return ship.emconSilent;
    },

    toggleSubmerge: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship || ship.sunk || !BB.CLASSES[ship.classId].canSubmerge) return false;
      if (!ship.submerged && ship.subForcedSurfaceTurns > 0) return false;
      ship.submerged = !ship.submerged;
      if (ship.submerged) {
        ship.radarActive = false;
        ship.emconSilent = true;
      }
      BB.Sensors.recomputeVisibility(state, 'BLUE');
      BB.Sensors.recomputeVisibility(state, 'RED');
      return ship.submerged;
    },

    selectWeapon: function (state, shipId, weaponId) {
      var ship = state.ships[shipId];
      if (!ship || !BB.WEAPONS[weaponId]) return false;
      ship.selectedWeaponId = weaponId;
      return true;
    },

    fireWeapon: function (state, attackerId, weaponId, tx, tz, opts) {
      var res = BB.Combat.fireWeapon(state, attackerId, weaponId, tx, tz, opts);
      if (res.ok && !res.deferred) {
        BB.Sensors.recomputeVisibility(state, 'BLUE');
        BB.Sensors.recomputeVisibility(state, 'RED');
        checkVictory(state);
      }
      return res;
    },

    commitPendingImpact: function (state, pendingImpact) {
      var imp = BB.Combat.resolvePendingImpact(state, pendingImpact);
      if (imp.ok) {
        BB.Sensors.recomputeVisibility(state, 'BLUE');
        BB.Sensors.recomputeVisibility(state, 'RED');
        checkVictory(state);
      }
      return imp;
    },

    commitPendingCapArrival: function (state, pendingCap) {
      var res = BB.Combat.resolvePendingCapArrival(state, pendingCap);
      if (res.ok) {
        BB.Sensors.recomputeVisibility(state, 'BLUE');
        BB.Sensors.recomputeVisibility(state, 'RED');
      }
      return res;
    },

    endTurn: function (state) {
      if (state.phase !== 'BATTLE') return { ok: false };
      if (state.mode === 'ONLINE') {
        var nextSide = state.activeSide === 'BLUE' ? 'RED' : 'BLUE';
        var dlActO = false;
        if (nextSide === 'BLUE') {
          var evO = evaluateRoundEnd(state);
          dlActO = !!evO.deadlockJustActivated;
          if (state.winner) {
            return { ok: true, turn: state.turn, activeSide: state.activeSide, winner: state.winner, victoryReason: state.victoryReason, deadlockJustActivated: dlActO, aiLogs: [], observedEvents: [] };
          }
          state.turn++;
        }
        state.activeSide = nextSide;
        refreshSideTurnState(state, nextSide);
        checkVictory(state);
        return { ok: true, turn: state.turn, activeSide: state.activeSide, winner: state.winner, victoryReason: state.victoryReason, deadlockJustActivated: dlActO, aiLogs: [], observedEvents: [] };
      }
      if (state.mode === 'HOTSEAT') {
        if (state.activeSide === 'BLUE') {
          state.activeSide = 'RED';
          state.handoffPending = 'RED';
          refreshSideTurnState(state, 'RED');
          return { ok: true, turn: state.turn, activeSide: state.activeSide, aiLogs: [], observedEvents: [] };
        }
        var evH = evaluateRoundEnd(state);
        if (state.winner) {
          return { ok: true, turn: state.turn, activeSide: state.activeSide, winner: state.winner, victoryReason: state.victoryReason, deadlockJustActivated: !!evH.deadlockJustActivated, aiLogs: [], observedEvents: [] };
        }
        state.turn++;
        state.activeSide = 'BLUE';
        state.handoffPending = 'BLUE';
        refreshSideTurnState(state, 'BLUE');
        return { ok: true, turn: state.turn, activeSide: state.activeSide, deadlockJustActivated: !!evH.deadlockJustActivated, aiLogs: [], observedEvents: [] };
      }

      // SKIRMISH vs Bot: Run RED turn via strictly sanitized state & record FoW-clipped observedEvents for BLUE!
      state.activeSide = 'RED';
      refreshSideTurnState(state, 'RED');
      var aiOut = (BB.AI && BB.AI.runTurn)
        ? BB.AI.runTurn(state, 'RED')
        : runBasicOpponentTurn(state);
      var evS = evaluateRoundEnd(state);
      if (state.winner) {
        return {
          ok: true,
          turn: state.turn,
          winner: state.winner,
          victoryReason: state.victoryReason,
          deadlockJustActivated: !!evS.deadlockJustActivated,
          aiLogs: aiOut.logs,
          observedEvents: aiOut.observedEvents
        };
      }

      state.turn++;
      state.activeSide = 'BLUE';
      refreshSideTurnState(state, 'BLUE');
      checkVictory(state);
      var rawObs = aiOut.observedEvents || [];
      var filteredObs = [];
      var lastMoveIdxByShip = {};
      for (var roi = 0; roi < rawObs.length; roi++) {
        var roEv = rawObs[roi];
        if (roEv && roEv.type === 'MOVE_OBSERVED') {
          var liveShip = state.ships[roEv.shipId];
          if (!liveShip || liveShip.sunk || !state.intel.BLUE.visibleShipIds[roEv.shipId]) continue;
          var snappedPath = (roEv.path || []).slice();
          if (snappedPath.length >= 2) {
            snappedPath[snappedPath.length - 1] = { x: liveShip.x, z: liveShip.z };
            var cleanEv = Object.assign({}, roEv, { path: snappedPath });
            if (lastMoveIdxByShip[roEv.shipId] !== undefined) {
              filteredObs[lastMoveIdxByShip[roEv.shipId]] = cleanEv;
            } else {
              lastMoveIdxByShip[roEv.shipId] = filteredObs.length;
              filteredObs.push(cleanEv);
            }
          }
        } else if (roEv) {
          filteredObs.push(roEv);
        }
      }
      return {
        ok: true,
        turn: state.turn,
        activeSide: 'BLUE',
        winner: state.winner,
        victoryReason: state.victoryReason,
        deadlockJustActivated: !!evS.deadlockJustActivated,
        aiLogs: aiOut.logs,
        observedEvents: filteredObs
      };
    },

    computeShipRadarCone: function (state, ship, overrideYaw) {
      if (!ship || ship.sunk || ship.submerged) return null;
      if (overrideYaw === undefined && !ship.radarActive) return null;
      var variant = BB.getVariant(ship.variantId);
      var r = BB.getEffectiveRadarRange(ship);
      if (BB.MapGenerator.getWeatherAt(state.map, ship.x, ship.z) === BB.WEATHER.STORM) {
        r *= 0.78;
      }
      var halfArc = BB.degToRad((variant.radarArcDeg || 80) * 0.5);
      var yaw = overrideYaw !== undefined ? overrideYaw : ship.radarYaw;
      return BB.MapGenerator.computeOccludedRadarCone(state.map, ship.x, ship.z, yaw, halfArc, r, 72);
    }
  };
})(window.BB = window.BB || {});
