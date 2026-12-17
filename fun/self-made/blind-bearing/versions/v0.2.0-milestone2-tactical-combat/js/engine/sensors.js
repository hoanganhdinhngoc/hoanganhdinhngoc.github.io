(function (BB) {
  'use strict';

  function otherSide(side) {
    return side === 'BLUE' ? 'RED' : 'BLUE';
  }

  BB.Sensors = {
    recomputeVisibility: function (state, side) {
      if (!state || !state.map) return;
      var foeSide = otherSide(side);
      var visShips = {};
      var visMines = {};
      var friendly = [];
      var foes = [];

      var shipKeys = Object.keys(state.ships);
      for (var i = 0; i < shipKeys.length; i++) {
        var s = state.ships[shipKeys[i]];
        if (s.sunk) continue;
        if (s.side === side) friendly.push(s);
        else if (s.side === foeSide) foes.push(s);
      }

      // Check ship sensors: Direct Visual, Directional Radar Cone, Active Sonar
      for (var f = 0; f < friendly.length; f++) {
        var fs = friendly[f];
        var fVar = BB.getVariant(fs.variantId);
        var fWx = BB.MapGenerator.getWeatherAt(state.map, fs.x, fs.z);
        var rdrMax = BB.getEffectiveRadarRange(fs);
        if (fWx === BB.WEATHER.STORM) rdrMax *= 0.78;
        var halfArc = BB.degToRad((fVar.radarArcDeg || 80) * 0.5);
        var sonMax = BB.getEffectiveSonarRange(fs);
        if (fWx === BB.WEATHER.STORM) sonMax *= 0.85;

        for (var e = 0; e < foes.length; e++) {
          var es = foes[e];
          if (visShips[es.id]) continue;
          var eVar = BB.getVariant(es.variantId);
          var d = BB.dist(fs.x, fs.z, es.x, es.z);
          var eWx = BB.MapGenerator.getWeatherAt(state.map, es.x, es.z);

          // 1. Direct Visual Sightline (blocked by islands, drastically reduced by FOG)
          if (!es.submerged) {
            var visRange = fVar.visualRange || 14;
            if (fWx === BB.WEATHER.FOG || eWx === BB.WEATHER.FOG) visRange *= 0.30;
            else if (fWx === BB.WEATHER.STORM || eWx === BB.WEATHER.STORM) visRange *= 0.70;
            if (d <= visRange) {
              if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, es.x, es.z, BB.LOS_BLOCK_HEIGHT).clear) {
                visShips[es.id] = 'VISUAL';
                continue;
              }
            }
          }

          // 2. Directional Radar Cone (blocked by islands, ineffective vs submerged Subs)
          if (fs.radarActive && !fs.submerged && !es.submerged) {
            var effRdr = rdrMax * (eVar.signature || 1.0);
            if (d <= effRdr) {
              var angTo = Math.atan2(es.z - fs.z, es.x - fs.x);
              if (Math.abs(BB.angleDiff(fs.radarYaw, angTo)) <= halfArc) {
                if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, es.x, es.z, BB.LOS_BLOCK_HEIGHT).clear) {
                  visShips[es.id] = 'RADAR';
                  continue;
                }
              }
            }
          }

          // 3. Active Sonar Ping (detects submerged Subs & mines within range when sonar pinged)
          if (fs.sonarActiveThisTurn && d <= sonMax) {
            if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, es.x, es.z, 0.25).clear) {
              visShips[es.id] = 'SONAR';
              continue;
            }
          }
        }

        // Detect Sea Mines using Sonar or close hull proximity
        for (var m = 0; m < state.mines.length; m++) {
          var mine = state.mines[m];
          if (mine.side === side) {
            visMines[mine.id] = true;
            continue;
          }
          var md = BB.dist(fs.x, fs.z, mine.x, mine.z);
          if ((fs.sonarActiveThisTurn && md <= sonMax) || (md <= 3.8 && !fs.submerged)) {
            if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, mine.x, mine.z, 0.25).clear) {
              visMines[mine.id] = true;
            }
          }
        }
      }

      // 4. Active Carrier Aerial Recon & Orbital Satellite Zones
      var intel = state.intel[side];
      var zones = (intel.reconZones || []).concat(intel.satelliteZones || []);
      for (var z = 0; z < zones.length; z++) {
        var zn = zones[z];
        for (var e2 = 0; e2 < foes.length; e2++) {
          var es2 = foes[e2];
          if (es2.submerged || visShips[es2.id]) continue;
          var eWx2 = BB.MapGenerator.getWeatherAt(state.map, es2.x, es2.z);
          var rEff = zn.radius;
          if (eWx2 === BB.WEATHER.FOG) rEff *= (zn.isSatellite ? 0.65 : 0.45);
          if (BB.dist(zn.x, zn.z, es2.x, es2.z) <= rEff) {
            visShips[es2.id] = zn.isSatellite ? 'SATELLITE' : 'AIR_RECON';
          }
        }
      }

      // 5. Update Last Known Position (LKP) Ghosts
      for (var e3 = 0; e3 < foes.length; e3++) {
        var foe = foes[e3];
        if (visShips[foe.id]) {
          intel.lkps[foe.id] = {
            shipId: foe.id,
            callsign: foe.callsign,
            classId: foe.classId,
            variantId: foe.variantId,
            x: foe.x,
            z: foe.z,
            heading: foe.heading,
            turnSeen: state.turn,
            sectionCount: foe.sections.length,
            isCurrentlyVisible: true
          };
        } else if (intel.lkps[foe.id]) {
          intel.lkps[foe.id].isCurrentlyVisible = false;
        }
      }

      intel.visibleShipIds = visShips;
      intel.visibleMineIds = visMines;
    },

    // Emit vague ESM Bearing Line (direction vector only, NEVER exact coordinates!) to opposing listeners
    emitEsmBearing: function (state, emitterShip, kind) {
      if (!state || !emitterShip) return;
      var foeSide = otherSide(emitterShip.side);
      var foeIntel = state.intel[foeSide];
      if (!foeIntel) return;

      // Pick nearest sensor-equipped enemy ship as listener
      var listener = null;
      var bestD = Infinity;
      var shipKeys = Object.keys(state.ships);
      for (var i = 0; i < shipKeys.length; i++) {
        var s = state.ships[shipKeys[i]];
        if (s.side !== foeSide || s.sunk) continue;
        var d = BB.dist(s.x, s.z, emitterShip.x, emitterShip.z);
        if (d < bestD) { bestD = d; listener = s; }
      }
      if (!listener) return;

      var trueAng = Math.atan2(emitterShip.z - listener.z, emitterShip.x - listener.x);
      var seedHash = BB.hashSeed(state.map.seed + ':' + state.turn + ':' + emitterShip.id + ':' + kind);
      var jitter = (((seedHash % 1000) / 1000) - 0.5) * BB.degToRad(7.0); // +/- 3.5 deg ESM inaccuracy
      var estAng = trueAng + jitter;

      foeIntel.bearingClues.push({
        id: 'ESM-' + state.turn + '-' + foeIntel.bearingClues.length,
        kind: kind || 'ESM',
        ox: listener.x,
        oz: listener.z,
        angle: estAng,
        bearingDeg: BB.headingToBearingDeg(estAng),
        length: 95,
        turn: state.turn
      });
    },

    // Incoming cruise missile bearing clue pointing FROM target back toward launch corridor (stealth sub safe)
    emitIncomingMissileBearing: function (state, attackerShip, tx, tz) {
      if (!state || !attackerShip) return;
      var foeSide = otherSide(attackerShip.side);
      var foeIntel = state.intel[foeSide];
      if (!foeIntel) return;

      var trueBackAng = Math.atan2(attackerShip.z - tz, attackerShip.x - tx);
      var seedHash = BB.hashSeed(state.map.seed + ':' + state.turn + ':MSL:' + Math.round(tx + tz));
      var jitter = (((seedHash % 1000) / 1000) - 0.5) * BB.degToRad(5.0);
      var estAng = trueBackAng + jitter;

      foeIntel.bearingClues.push({
        id: 'MSL-' + state.turn + '-' + foeIntel.bearingClues.length,
        kind: 'MISSILE_BEARING',
        ox: tx,
        oz: tz,
        angle: estAng,
        bearingDeg: BB.headingToBearingDeg(estAng),
        length: 90,
        turn: state.turn
      });
    },

    pruneExpiredIntel: function (state, side) {
      var intel = state.intel[side];
      if (!intel) return;
      intel.reconZones = (intel.reconZones || []).filter(function (z) { return state.turn - z.turn < 1; });
      intel.satelliteZones = (intel.satelliteZones || []).filter(function (z) { return state.turn - z.turn < 2; });
      intel.bearingClues = (intel.bearingClues || []).filter(function (c) { return state.turn - c.turn < 2; });
    },

    // Zero-Maphacking: Strictly strips ALL hidden enemy coordinates & mines before passing to AI, Renderer, or Net Client
    sanitizeStateForSide: function (state, side) {
      var intel = state.intel[side];
      var visShips = {};
      var shipKeys = Object.keys(state.ships);
      for (var i = 0; i < shipKeys.length; i++) {
        var s = state.ships[shipKeys[i]];
        if (s.side === side || (!s.sunk && intel.visibleShipIds[s.id]) || s.sunk) {
          if (s.sunk && s.side !== side && !intel.lkps[s.id]) continue;
          visShips[s.id] = s;
        }
      }
      var visMines = [];
      for (var m = 0; m < state.mines.length; m++) {
        var mn = state.mines[m];
        if (mn.side === side || intel.visibleMineIds[mn.id]) visMines.push(mn);
      }
      var ghostList = [];
      var lkpKeys = Object.keys(intel.lkps);
      for (var k = 0; k < lkpKeys.length; k++) {
        var lkp = intel.lkps[lkpKeys[k]];
        var foeShip = state.ships[lkp.shipId];
        if (foeShip && !foeShip.sunk && !intel.visibleShipIds[lkp.shipId]) {
          ghostList.push({
            shipId: lkp.shipId,
            callsign: lkp.callsign,
            classId: lkp.classId,
            variantId: lkp.variantId,
            x: lkp.x,
            z: lkp.z,
            heading: lkp.heading,
            turnSeen: lkp.turnSeen,
            ageTurns: Math.max(1, state.turn - lkp.turnSeen),
            sectionCount: lkp.sectionCount
          });
        }
      }

      return {
        version: state.version,
        phase: state.phase,
        mode: state.mode,
        turn: state.turn,
        activeSide: state.activeSide,
        winner: state.winner,
        viewerSide: side,
        map: state.map,
        ships: visShips,
        mines: visMines,
        lkps: ghostList,
        bearingClues: intel.bearingClues || [],
        reconZones: intel.reconZones || [],
        satelliteZones: intel.satelliteZones || [],
        satellite: state.satellite[side],
        fxEvents: state.fxEvents || [],
        dirty: state.dirty
      };
    }
  };
})(window.BB = window.BB || {});
