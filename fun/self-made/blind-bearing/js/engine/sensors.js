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
          if (z3.arrived === false) continue;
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

        // Visual (submerged submarines limited to close periscope horizon)
        if (!underwater) {
          var baseVis = fs.submerged
            ? (BB.SUB_SUBMERGED_VISION || 8)
            : (fs.classId === 'SS' ? (fVar.visualRange || BB.SUB_SURFACE_VISION || 14) : (fVar.visualRange || 24));
          var visR = baseVis * (airborne ? 1.45 : 1.0);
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

    recomputeVisibility: function (state, side, liveAirPositions, opts) {
      if (!state || !state.map) return;
      var shouldRecordLkp = (opts && opts.recordLkp !== undefined)
        ? !!opts.recordLkp
        : (state.phase === 'BATTLE' && side === state.activeSide);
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

      var intel = state.intel[side];
      if (!intel.knownMineIds) intel.knownMineIds = {};
      var activeMineIds = {};
      var allMines = state.mines || [];
      for (var am = 0; am < allMines.length; am++) {
        activeMineIds[allMines[am].id] = true;
      }
      var kmKeys = Object.keys(intel.knownMineIds);
      for (var km = 0; km < kmKeys.length; km++) {
        if (!activeMineIds[kmKeys[km]]) delete intel.knownMineIds[kmKeys[km]];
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
            var visRange = fs.submerged
              ? (BB.SUB_SUBMERGED_VISION || 8)
              : (fs.classId === 'SS' ? (fVar.visualRange || BB.SUB_SURFACE_VISION || 14) : (fVar.visualRange || 24));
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

        for (var m = 0; m < allMines.length; m++) {
          var mine = allMines[m];
          if (mine.side === side) continue;
          var md = BB.dist(fs.x, fs.z, mine.x, mine.z);
          if ((fs.sonarActiveThisTurn && md <= sonMax) || (md <= 6.0 && !fs.submerged)) {
            if (BB.MapGenerator.checkLoS(state.map, fs.x, fs.z, mine.x, mine.z, 0.25).clear) {
              visMines[mine.id] = true;
              if (!intel.knownMineIds[mine.id]) {
                intel.knownMineIds[mine.id] = { turnDetected: state.turn || 1, x: mine.x, z: mine.z };
              }
            }
          }
        }
      }

      for (var vm = 0; vm < allMines.length; vm++) {
        var vMine = allMines[vm];
        if (vMine.side === side || intel.knownMineIds[vMine.id]) {
          visMines[vMine.id] = true;
        }
      }

      // Active Aerial Recon, Orbital Satellite & ARRIVED CAP Fighter Patrol Zones
      var zones = (intel.reconZones || []).concat(intel.satelliteZones || []).concat(intel.capZones || []);
      for (var z = 0; z < zones.length; z++) {
        var zn = zones[z];
        if (zn.isCap && zn.arrived === false) continue;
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

      // Live Airborne Friendly Aircraft (High-altitude wide visual circle, unobstructed by island terrain!)
      if (liveAirPositions && liveAirPositions.length > 0) {
        for (var ap = 0; ap < liveAirPositions.length; ap++) {
          var air = liveAirPositions[ap];
          if (!air) continue;
          var baseAirR = air.radius || BB.AIR_VISION_RADIUS || 46;
          for (var ea = 0; ea < foes.length; ea++) {
            var esa = foes[ea];
            if (esa.submerged || visShips[esa.id]) continue;
            var eWxA = BB.MapGenerator.getWeatherAt(state.map, esa.x, esa.z);
            var rAir = baseAirR;
            if (eWxA === BB.WEATHER.FOG) rAir *= 0.55;
            if (BB.dist(air.x, air.z, esa.x, esa.z) <= rAir) {
              visShips[esa.id] = 'AIR_PATROL';
            }
          }
        }
      }

      // 1-Turn Tight Fire-Glow Reveal (ONLY the burning damaged enemy ship itself, NEVER neighboring ships!)
      for (var ef = 0; ef < foes.length; ef++) {
        var esf = foes[ef];
        if (!esf || esf.sunk || esf.submerged || visShips[esf.id]) continue;
        if (esf.fireRevealFor && esf.fireRevealFor[side] && state.turn <= esf.fireRevealFor[side]) {
          visShips[esf.id] = 'FIRE_GLOW';
        }
      }

      // Update Last Known Position (LKP) Ghosts strictly during active player/side observation in BATTLE
      for (var e3 = 0; e3 < foes.length; e3++) {
        var foe = foes[e3];
        if (visShips[foe.id]) {
          if (shouldRecordLkp) {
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
            intel.lkps[foe.id].isCurrentlyVisible = true;
          }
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
      var knownMines = (intel && intel.knownMineIds) || {};
      for (var m = 0; m < state.mines.length; m++) {
        var mn = state.mines[m];
        if (mn.side === side || (intel.visibleMineIds && intel.visibleMineIds[mn.id]) || knownMines[mn.id]) {
          visMines.push({
            id: mn.id,
            side: mn.side,
            x: mn.x,
            z: mn.z,
            triggerRadius: mn.triggerRadius,
            turnPlaced: mn.turnPlaced,
            charted: mn.side !== side,
            turnDetected: (mn.side !== side && knownMines[mn.id]) ? (knownMines[mn.id].turnDetected || state.turn) : null
          });
        }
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

      // Friendly CAP patrols (preserving arrived flag) + arrived opposing CAP observed inside our sensors
      var visibleCaps = [];
      var ownCaps = intel.capZones || [];
      for (var oc = 0; oc < ownCaps.length; oc++) visibleCaps.push(ownCaps[oc]);
      var foeCaps = (foeIntel && foeIntel.capZones) || [];
      for (var fc = 0; fc < foeCaps.length; fc++) {
        var fCap = foeCaps[fc];
        if (fCap.arrived === false) continue;
        if (BB.Sensors.isPointObservedBySide(state, side, fCap.x, fCap.z, { airborne: true }).observed) {
          visibleCaps.push({
            id: fCap.id,
            side: fCap.side,
            x: fCap.x,
            z: fCap.z,
            radius: fCap.radius,
            turn: fCap.turn,
            isCap: true,
            arrived: true
          });
        }
      }

      return {
        version: state.version,
        phase: state.phase,
        mode: state.mode,
        turn: state.turn,
        activeSide: state.activeSide,
        localSide: state.localSide || 'BLUE',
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
        deadlock: state.deadlock || null,
        fxEvents: state.fxEvents || [],
        dirty: state.dirty
      };
    },

    // GPU Fog-of-War Mask Builder (200x200 RGBA texture across 300x300 km theater; R = 0 shrouded .. 255 illuminated)
    fillFogTexture: function (sanitizedState, liveAirPositions, shipVisuals, outRGBA, gridN) {
      var N = gridN || 200;
      var total = N * N;
      if (!outRGBA || outRGBA.length < total * 4) return outRGBA;

      // Menu & Setup showcase full sunlit ocean beneath CRT radar overlay
      if (!sanitizedState || !sanitizedState.map ||
          sanitizedState.phase === 'MAIN_MENU' || sanitizedState.phase === 'FLEET_BUILDER') {
        outRGBA.fill(255);
        return outRGBA;
      }

      // Clear entire map to translucent gray Fog of War baseline (R=0, A=255)
      if (typeof Uint32Array !== 'undefined' && (outRGBA.byteOffset % 4) === 0 && outRGBA.length >= total * 4) {
        new Uint32Array(outRGBA.buffer, outRGBA.byteOffset, total).fill(0xFF000000);
      } else {
        outRGBA.fill(0);
      }

      var map = sanitizedState.map;
      var mapSize = BB.MAP_SIZE || 300;
      var cellKm = mapSize / N;
      var viewerSide = sanitizedState.viewerSide || 'BLUE';
      var TWO_PI = Math.PI * 2;
      var featherKm = 4.0;

      var polarScratch = BB._fowPolarScratch || (BB._fowPolarScratch = new Float32Array(128));
      var polarScratch2 = BB._fowPolarScratch2 || (BB._fowPolarScratch2 = new Float32Array(128));

      function paintUnobstructedCircle(cx, cz, radius) {
        if (radius <= 0.5) return;
        var minGX = Math.max(0, Math.floor((cx - radius) / cellKm));
        var maxGX = Math.min(N - 1, Math.ceil((cx + radius) / cellKm));
        var minGZ = Math.max(0, Math.floor((cz - radius) / cellKm));
        var maxGZ = Math.min(N - 1, Math.ceil((cz + radius) / cellKm));
        var r2 = radius * radius;
        var innerR = Math.max(0, radius - featherKm);
        var innerR2 = innerR * innerR;
        var invFeather = 1.0 / featherKm;
        for (var gz = minGZ; gz <= maxGZ; gz++) {
          var wz = (gz + 0.5) * cellKm;
          var dz = wz - cz;
          var dz2 = dz * dz;
          var rowOff = gz * N;
          for (var gx = minGX; gx <= maxGX; gx++) {
            var wx = (gx + 0.5) * cellKm;
            var dx = wx - cx;
            var d2 = dx * dx + dz2;
            if (d2 >= r2) continue;
            var idx = (rowOff + gx) * 4;
            if (d2 <= innerR2) {
              outRGBA[idx] = 255;
              continue;
            }
            var t = (radius - Math.sqrt(d2)) * invFeather;
            var val = (t * t * (3 - 2 * t) * 255) | 0;
            if (val > outRGBA[idx]) outRGBA[idx] = val;
          }
        }
      }

      function paintOccludedPolar(cx, cz, maxR, blockH, penetrateKm, rayCount, centerYaw, halfArc) {
        if (maxR <= 0.5) return;
        var isFull = halfArc === undefined || halfArc >= Math.PI - 0.01;
        if (isFull && (!map.islands || map.islands.length === 0)) {
          paintUnobstructedCircle(cx, cz, maxR);
          return;
        }
        var numRays = rayCount || 64;
        if (numRays > 128) numRays = 128;
        var polarMax = polarScratch;
        var polarMax2 = polarScratch2;
        var startAng = isFull ? -Math.PI : (centerYaw - halfArc);
        var spanAng = isFull ? TWO_PI : (halfArc * 2);
        var invSpan = numRays / spanAng;
        var stepKm = 2.0;
        var hMap = map.heightMap;
        var hasIslands = !!(map.islands && map.islands.length > 0 && hMap);

        for (var r = 0; r < numRays; r++) {
          var hitR = maxR;
          if (hasIslands) {
            var ang = startAng + ((r + 0.5) / numRays) * spanAng;
            var dirX = Math.cos(ang), dirZ = Math.sin(ang);
            for (var dist = stepKm; dist < maxR; dist += stepKm) {
              var sx = cx + dirX * dist;
              var sz = cz + dirZ * dist;
              if (sx < 0 || sx >= mapSize || sz < 0 || sz >= mapSize) { hitR = dist; break; }
              if (hMap[(sz | 0) * mapSize + (sx | 0)] >= blockH) {
                hitR = Math.min(maxR, dist + penetrateKm);
                break;
              }
            }
          }
          polarMax[r] = hitR;
          polarMax2[r] = hitR * hitR;
        }

        var minGX = Math.max(0, Math.floor((cx - maxR) / cellKm));
        var maxGX = Math.min(N - 1, Math.ceil((cx + maxR) / cellKm));
        var minGZ = Math.max(0, Math.floor((cz - maxR) / cellKm));
        var maxGZ = Math.min(N - 1, Math.ceil((cz + maxR) / cellKm));
        var maxR2 = maxR * maxR;
        var edgeFeather = isFull ? 3.8 : 2.8;
        var invFeather = 1.0 / edgeFeather;

        for (var gz = minGZ; gz <= maxGZ; gz++) {
          var wz = (gz + 0.5) * cellKm;
          var dz = wz - cz;
          var dz2 = dz * dz;
          var rowOff = gz * N;
          for (var gx = minGX; gx <= maxGX; gx++) {
            var wx = (gx + 0.5) * cellKm;
            var dx = wx - cx;
            var d2 = dx * dx + dz2;
            if (d2 >= maxR2) continue;
            var a = Math.atan2(dz, dx);
            var rIdx;
            if (isFull) {
              rIdx = ((a + Math.PI) * invSpan) | 0;
            } else {
              var rel = a - centerYaw;
              if (rel > Math.PI) rel -= TWO_PI;
              else if (rel < -Math.PI) rel += TWO_PI;
              if (rel > halfArc || rel < -halfArc) continue;
              rIdx = ((rel + halfArc) * invSpan) | 0;
            }
            if (rIdx >= numRays) rIdx = numRays - 1;
            else if (rIdx < 0) rIdx = 0;
            if (d2 >= polarMax2[rIdx]) continue;
            var limit = polarMax[rIdx];
            var idx = (rowOff + gx) * 4;
            var innerL = limit - edgeFeather;
            if (innerL > 0 && d2 <= innerL * innerL) {
              outRGBA[idx] = 255;
              continue;
            }
            var t = (limit - Math.sqrt(d2)) * invFeather;
            if (t > 1) t = 1;
            var val = (t * t * (3 - 2 * t) * 255) | 0;
            if (val > outRGBA[idx]) outRGBA[idx] = val;
          }
        }
      }

      // Deploy phase: reveal own maritime deployment zone softly + friendly ship visual circles
      if (sanitizedState.phase === 'DEPLOY') {
        var zone = BB.ZONES[viewerSide];
        if (zone) {
          var minZ = zone.minZ - 3, maxZ = zone.maxZ + 3;
          for (var gzD = 0; gzD < N; gzD++) {
            var wzD = (gzD + 0.5) * cellKm;
            if (wzD < minZ || wzD > maxZ) continue;
            var edgeD = Math.min(wzD - minZ, maxZ - wzD) / 5.0;
            if (edgeD > 1) edgeD = 1;
            var vD = (edgeD * edgeD * (3 - 2 * edgeD) * 215) | 0;
            var rOffD = gzD * N;
            for (var gxD = 0; gxD < N; gxD++) {
              outRGBA[(rOffD + gxD) * 4] = vD;
            }
          }
        }
      }

      // 1. Friendly ship sensors (Visual circles, Directional Radar Cones, Active Sonar Pings)
      var shipKeys = Object.keys(sanitizedState.ships || {});
      for (var si = 0; si < shipKeys.length; si++) {
        var s = sanitizedState.ships[shipKeys[si]];
        if (!s || s.sunk || s.side !== viewerSide) continue;
        var vis = shipVisuals && shipVisuals[s.id];
        var sx = vis ? vis.x : s.x;
        var sz = vis ? vis.z : s.z;
        var sVar = BB.getVariant(s.variantId);
        var sWx = BB.MapGenerator.getWeatherAt(map, sx, sz);

        var visR = s.submerged
          ? (BB.SUB_SUBMERGED_VISION || 8)
          : (s.classId === 'SS' ? (sVar.visualRange || BB.SUB_SURFACE_VISION || 14) : (sVar.visualRange || 24));
        if (sWx === BB.WEATHER.FOG) visR *= 0.38;
        else if (sWx === BB.WEATHER.STORM) visR *= 0.72;
        paintOccludedPolar(sx, sz, visR, BB.LOS_BLOCK_HEIGHT || 0.38, 3.2, 64);

        if (s.radarActive && !s.submerged) {
          var rdrMax = BB.getEffectiveRadarRange(s);
          if (sWx === BB.WEATHER.STORM) rdrMax *= 0.78;
          var halfArc = BB.degToRad((sVar.radarArcDeg || 80) * 0.5);
          paintOccludedPolar(sx, sz, rdrMax, BB.LOS_BLOCK_HEIGHT || 0.38, 3.2, 48, s.radarYaw, halfArc);
        }

        if (s.sonarActiveThisTurn) {
          var sonMax = BB.getEffectiveSonarRange(s);
          if (sWx === BB.WEATHER.STORM) sonMax *= 0.85;
          paintOccludedPolar(sx, sz, sonMax, 0.25, 2.0, 48);
        }
      }

      // 2. Active Orbital Satellite Scans, Aerial Recon Zones & ARRIVED CAP Patrol Zones
      var satZ = sanitizedState.satelliteZones || [];
      for (var szI = 0; szI < satZ.length; szI++) {
        paintUnobstructedCircle(satZ[szI].x, satZ[szI].z, satZ[szI].radius || 36);
      }
      var recZ = sanitizedState.reconZones || [];
      for (var rzI = 0; rzI < recZ.length; rzI++) {
        paintUnobstructedCircle(recZ[rzI].x, recZ[rzI].z, recZ[rzI].radius || 44);
      }
      var capZ = sanitizedState.capZones || [];
      for (var czI = 0; czI < capZ.length; czI++) {
        var cp = capZ[czI];
        if (cp.side !== viewerSide || cp.arrived === false) continue;
        paintUnobstructedCircle(cp.x, cp.z, cp.radius || BB.AIR_VISION_RADIUS || 46);
      }

      // 3. Live In-Flight Friendly Aircraft Squadrons (high altitude, wide vision radius!)
      if (liveAirPositions && liveAirPositions.length > 0) {
        for (var ai = 0; ai < liveAirPositions.length; ai++) {
          var airP = liveAirPositions[ai];
          if (!airP) continue;
          paintUnobstructedCircle(airP.x, airP.z, airP.radius || BB.AIR_VISION_RADIUS || 46);
        }
      }

      // 4. 1-Turn Tight Fire-Glow Reveal around burning damaged enemy ships (hugging ONLY that hull!)
      var prevFeather = featherKm;
      featherKm = 1.1;
      for (var fi = 0; fi < shipKeys.length; fi++) {
        var fs = sanitizedState.ships[shipKeys[fi]];
        if (!fs || fs.sunk || fs.submerged || fs.side === viewerSide) continue;
        if (fs.fireRevealFor && fs.fireRevealFor[viewerSide] && sanitizedState.turn <= fs.fireRevealFor[viewerSide]) {
          var fvis = shipVisuals && shipVisuals[fs.id];
          var fx = fvis ? fvis.x : fs.x;
          var fz = fvis ? fvis.z : fs.z;
          paintUnobstructedCircle(fx, fz, Math.max(4.2, (fs.length || 5.0) * 0.82));
        }
      }
      featherKm = prevFeather;

      return outRGBA;
    }
  };
})(window.BB = window.BB || {});
