(function (BB) {
  'use strict';

  function otherSide(side) {
    return side === 'BLUE' ? 'RED' : 'BLUE';
  }

  BB.Sensors = {
    isPointObservedBySide: function (state, side, tx, tz, opts) {
      if (!state || !state.map) return { observed: false };
      var o = opts || {};
      var underwater = !!o.underwater;
      var airborne = !!o.airborne;
      var intel = state.intel[side];

      // 1. Satellite, Carrier Air Recon & CAP zones (surface & airborne only, never underwater)
      if (!underwater && intel) {
        var sat = intel.satelliteZones || [];
        for (var sz = 0; sz < sat.length; sz++) {
          var z1 = sat[sz];
          var wx1 = BB.MapGenerator.getWeatherAt(state.map, tx, tz);
          var r1 = airborne ? z1.radius * 1.15 : (wx1 === BB.WEATHER.FOG ? z1.radius * 0.65 : z1.radius);
          if (BB.dist(z1.x, z1.z, tx, tz) <= r1) return { observed: true, by: 'SATELLITE' };
        }
        var rec = intel.reconZones || [];
        for (var rz = 0; rz < rec.length; rz++) {
          var z2 = rec[rz];
          var wx2 = BB.MapGenerator.getWeatherAt(state.map, tx, tz);
          var r2 = airborne ? z2.radius * 1.10 : (wx2 === BB.WEATHER.FOG ? z2.radius * 0.45 : z2.radius);
          if (BB.dist(z2.x, z2.z, tx, tz) <= r2) return { observed: true, by: 'AIR_RECON' };
        }
        var cap = intel.capZones || [];
        for (var cz = 0; cz < cap.length; cz++) {
          var z3 = cap[cz];
          if (BB.dist(z3.x, z3.z, tx, tz) <= z3.radius) return { observed: true, by: 'CAP' };
        }
      }

      // 2. Friendly ship sensors (Visual, Directional Radar, Active Sonar)
      var keys = Object.keys(state.ships);
      var pWx = BB.MapGenerator.getWeatherAt(state.map, tx, tz);
      for (var i = 0; i < keys.length; i++) {
        var fs = state.ships[keys[i]];
        if (fs.side !== side || fs.sunk) continue;
        var fVar = BB.getVariant(fs.variantId);
        var fWx = BB.MapGenerator.getWeatherAt(state.map, fs.x, fs.z);
        var d = BB.dist(fs.x, fs.z, tx, tz);

        // Visual
        if (!underwater) {
          var visR = (fVar.visualRange || 14) * (airborne ? 1.45 : 1.0);
          if (!airborne && (fWx === BB.WEATHER.FOG || pWx === BB.WEATHER.FOG)) visR *= 0.30;
          else if (!airborne && (fWx === BB.WEATHER.STORM || pWx === BB.WEATHER.STORM)) visR *= 0.70;
          if (d <= visR) {
            if (airborne || BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, tx, tz, BB.LOS_BLOCK_HEIGHT).clear) {
              return { observed: true, by: 'VISUAL' };
            }
          }
        }

        // Directional Radar Cone (detects surface ships & high-flying missiles/air within cone; high-flying ignores terrain LoS near peaks unless clipped low)
        if (fs.radarActive && !fs.submerged && !underwater) {
          var rdrMax = BB.getEffectiveRadarRange(fs);
          if (fWx === BB.WEATHER.STORM) rdrMax *= 0.78;
          if (airborne) rdrMax *= 1.15;
          var halfArc = BB.degToRad((fVar.radarArcDeg || 80) * 0.5);
          if (d <= rdrMax) {
            var angTo = Math.atan2(tz - fs.z, tx - fs.x);
            if (Math.abs(BB.angleDiff(fs.radarYaw, angTo)) <= halfArc) {
              if (airborne || BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, tx, tz, BB.LOS_BLOCK_HEIGHT).clear) {
                return { observed: true, by: 'RADAR' };
              }
            }
          }
        }

        // Active Sonar Ping (detects underwater & surface contacts in ping radius)
        if (fs.sonarActiveThisTurn) {
          var sonMax = BB.getEffectiveSonarRange(fs);
          if (fWx === BB.WEATHER.STORM) sonMax *= 0.85;
          if (d <= sonMax && BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, tx, tz, 0.25).clear) {
            return { observed: true, by: 'SONAR' };
          }
        }
      }

      return { observed: false };
    },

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

          if (fs.sonarActiveThisTurn && d <= sonMax) {
            if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, es.x, es.z, 0.25).clear) {
              visShips[es.id] = 'SONAR';
              continue;
            }
          }
        }

        for (var m = 0; m < state.mines.length; m++) {
          var mine = state.mines[m];
          if (mine.side === side) {
            visMines[mine.id] = true;
            continue;
          }
          var md = BB.dist(fs.x, fs.z, mine.x, mine.z);
          if ((fs.sonarActiveThisTurn && md <= sonMax) || (md <= 6.0 && !fs.submerged)) {
            if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, mine.x, mine.z, 0.25).clear) {
              visMines[mine.id] = true;
            }
          }
        }
      }

      // Active Aerial Recon, Orbital Satellite & CAP Fighter Patrol Zones
      var intel = state.intel[side];
      var zones = (intel.reconZones || []).concat(intel.satelliteZones || []).concat(intel.capZones || []);
      for (var z = 0; z < zones.length; z++) {
        var zn = zones[z];
        for (var e2 = 0; e2 < foes.length; e2++) {
          var es2 = foes[e2];
          if (es2.submerged || visShips[es2.id]) continue;
          var eWx2 = BB.MapGenerator.getWeatherAt(state.map, es2.x, es2.z);
          var rEff = zn.radius;
          if (eWx2 === BB.WEATHER.FOG) rEff *= (zn.isSatellite ? 0.65 : 0.45);
          if (BB.dist(zn.x, zn.z, es2.x, es2.z) <= rEff) {
            visShips[es2.id] = zn.isSatellite ? 'SATELLITE' : (zn.isCap ? 'CAP' : 'AIR_RECON');
          }
        }
      }

      // Update Last Known Position (LKP) Ghosts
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

    emitEsmBearing: function (state, emitterShip, kind) {
      if (!state || !emitterShip) return;
      var foeSide = otherSide(emitterShip.side);
      var foeIntel = state.intel[foeSide];
      if (!foeIntel) return;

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
      var jitter = (((seedHash % 1000) / 1000) - 0.5) * BB.degToRad(7.0);
      var estAng = trueAng + jitter;

      foeIntel.bearingClues.push({
        id: 'ESM-' + state.turn + '-' + foeIntel.bearingClues.length,
        kind: kind || 'ESM',
        ox: listener.x,
        oz: listener.z,
        angle: estAng,
        bearingDeg: BB.headingToBearingDeg(estAng),
        length: 175,
        turn: state.turn
      });
    },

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
        length: 170,
        turn: state.turn
      });
    },

    pruneExpiredIntel: function (state, side) {
      var intel = state.intel[side];
      if (!intel) return;
      intel.reconZones = (intel.reconZones || []).filter(function (z) { return state.turn - z.turn < 1; });
      intel.satelliteZones = (intel.satelliteZones || []).filter(function (z) { return state.turn - z.turn < 2; });
      intel.capZones = (intel.capZones || []).filter(function (z) { return state.turn - z.turn < 2; });
      intel.bearingClues = (intel.bearingClues || []).filter(function (c) { return state.turn - c.turn < 2; });
      intel.observedTrajectories = (intel.observedTrajectories || []).filter(function (t) { return state.turn - t.turn < 2; });
    },

    // Zero-Maphacking: Strictly strips ALL hidden enemy coordinates & mines before passing to AI, Renderer, or Net Client
    sanitizeStateForSide: function (state, side) {
      var intel = state.intel[side];
      var foeSide = otherSide(side);
      var foeIntel = state.intel[foeSide];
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

      // Friendly CAP patrols + any opposing CAP patrol observed inside our sensors (without leaking hidden carrier pos!)
      var visibleCaps = [];
      var ownCaps = intel.capZones || [];
      for (var oc = 0; oc < ownCaps.length; oc++) visibleCaps.push(ownCaps[oc]);
      var foeCaps = (foeIntel && foeIntel.capZones) || [];
      for (var fc = 0; fc < foeCaps.length; fc++) {
        var fCap = foeCaps[fc];
        if (BB.Sensors.isPointObservedBySide(state, side, fCap.x, fCap.z, { airborne: true }).observed) {
          visibleCaps.push({
            id: fCap.id,
            side: fCap.side,
            x: fCap.x,
            z: fCap.z,
            radius: fCap.radius,
            turn: fCap.turn,
            isCap: true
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
        capZones: visibleCaps,
        observedTrajectories: intel.observedTrajectories || [],
        satellite: state.satellite[side],
        fxEvents: state.fxEvents || [],
        dirty: state.dirty
      };
    }
  };
})(window.BB = window.BB || {});
