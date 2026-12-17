(function (BB) {
  'use strict';

  var DEFAULT_BLUE_DRAFT = [
    'DREADNOUGHT_BB',
    'FLEET_CV',
    'AEGIS_CA',
    'DDG_MISSILE',
    'RECON_FSG',
    'SSGN_MISSILE'
  ];

  var DEFAULT_RED_DRAFT = [
    'FAST_BB',
    'ESCORT_CV',
    'RADAR_CA',
    'ASW_DD',
    'TORP_FSG',
    'ATTACK_SS'
  ];

  function createEmptyIntel() {
    return {
      visibleShipIds: {},
      visibleMineIds: {},
      lkps: {},
      bearingClues: [],
      reconZones: [],
      satelliteZones: [],
      capZones: [],
      observedTrajectories: []
    };
  }

  function createWeaponStates(variant) {
    var ws = {};
    for (var i = 0; i < variant.weapons.length; i++) {
      var wid = variant.weapons[i];
      var def = BB.WEAPONS[wid];
      ws[wid] = {
        ammo: def ? def.ammo : -1,
        cooldown: 0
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
      submerged: v.classId === 'SS',
      emconSilent: v.classId === 'SS',
      radarActive: false,
      sonarActiveThisTurn: false,
      selectedWeaponId: v.weapons[0],
      weaponStates: createWeaponStates(v),
      sections: BB.buildSectionsForVariant(variantId),
      hasMoved: false,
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
    var span = 96;
    var count = Math.max(1, draftIds.length);

    for (var i = 0; i < draftIds.length; i++) {
      var frac = count === 1 ? 0.5 : (i / (count - 1));
      var baseX = 32 + frac * span + (rng() - 0.5) * 8;
      var baseZ = centerZ + (rng() - 0.5) * 10;
      var water = BB.MapGenerator.findNearestWaterTile(map, baseX, BB.clamp(baseZ, zone.minZ + 1, zone.maxZ - 1));
      list.push(createShipEntity(side, i, draftIds[i], water.x, water.z, heading, usedNames));
    }
    return list;
  }

  function refreshSideTurnState(state, side) {
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      if (s.side !== side || s.sunk) continue;
      s.hasMoved = false;
      s.hasScanned = false;
      s.hasFired = false;
      s.sonarActiveThisTurn = false;
      if (s.weaponStates) {
        var wKeys = Object.keys(s.weaponStates);
        for (var w = 0; w < wKeys.length; w++) {
          if (s.weaponStates[wKeys[w]].cooldown > 0) s.weaponStates[wKeys[w]].cooldown--;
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
      return state.winner;
    }
    return null;
  }

  function clipTrajectoryForViewer(state, viewerSide, meta) {
    if (!meta || meta.kind === 'MINE') return null;
    var steps = 36;
    var observedPts = [];
    var currentSeg = [];
    var segments = [];

    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var px = meta.x1 + (meta.x2 - meta.x1) * t;
      var pz = meta.z1 + (meta.z2 - meta.z1) * t;
      var py = meta.underwater ? -1.9 :
        (meta.kind === 'SHELL' ? Math.sin(t * Math.PI) * 2.4 + 0.3 :
        (meta.kind === 'ROCKET' ? Math.sin(t * Math.PI) * 2.2 :
        (meta.kind === 'MISSILE' ? Math.sin(t * Math.PI) * 4.8 + 0.35 : 4.2)));

      // Points near friendly ships/impact or directly inside viewer's sensors are visible
      var nearImpact = BB.dist(px, pz, meta.x2, meta.z2) <= 9.0 && !meta.underwater;
      var obs = BB.Sensors.isPointObservedBySide(state, viewerSide, px, pz, {
        underwater: meta.underwater,
        airborne: meta.airborne
      });
      var isVis = obs.observed || (nearImpact && BB.Sensors.isPointObservedBySide(state, viewerSide, meta.x2, meta.z2, { underwater: meta.underwater, airborne: true }).observed);

      // Special: submarine launch points remain covert unless active sonar specifically catches them
      if (i < 5 && meta.underwater) isVis = obs.observed && obs.by === 'SONAR';

      if (isVis) {
        var pt = { x: px, y: py, z: pz, t: t };
        currentSeg.push(pt);
        observedPts.push(pt);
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
    var midTarget = seenEnemies[0] || (view.lkps[0] || { x: 80, z: 118 });

    for (var k = 0; k < myShips.length; k++) {
      var ship = myShips[k];
      if (ship.sunk) continue;
      var aimX = midTarget.x, aimZ = midTarget.z;
      var dToFocus = BB.dist(ship.x, ship.z, aimX, aimZ);

      // 1. Sensor sweeps
      if (!ship.hasScanned && ship.classId !== 'SS' && ((state.turn + k) % 2 === 0)) {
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

      // 2. Movement & FoW-sanitized movement observation
      var primaryWid = ship.selectedWeaponId;
      var primaryR = BB.getEffectiveWeaponRange(ship, primaryWid);
      if (!ship.hasMoved && (seenEnemies.length === 0 || dToFocus > primaryR * 0.85)) {
        var desiredZ = ship.classId === 'CV' ? BB.clamp(ship.z + 4, 18, 65) : BB.clamp(ship.z + 8, 20, 122);
        var desiredX = BB.clamp(ship.x + (aimX - ship.x) * 0.25, 16, BB.MAP_SIZE - 16);
        var dest = BB.MapGenerator.findNearestWaterTile(state.map, desiredX, desiredZ);
        var preX = ship.x, preZ = ship.z;
        var mv = BB.BattleState.moveShip(state, ship.id, dest.x, dest.z);
        if (mv.ok && mv.path && mv.path.length >= 2) {
          var obsSeg = [];
          for (var pi = 0; pi < mv.path.length; pi++) {
            var p = mv.path[pi];
            if (BB.Sensors.isPointObservedBySide(state, 'BLUE', p.x, p.z, { underwater: ship.submerged }).observed) {
              obsSeg.push({ x: p.x, z: p.z });
            }
          }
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
        // Carrier periodically deploys defensive/forward Fighter CAP
        if (ship.classId === 'CV' && (state.turn + k) % 2 === 1 && ship.weaponStates.CARRIER_CAP && ship.weaponStates.CARRIER_CAP.ammo > 0) {
          var capTgtX = BB.clamp(ship.x + (aimX - ship.x) * 0.4, 24, BB.MAP_SIZE - 24);
          var capTgtZ = BB.clamp(ship.z + 26, 28, 92);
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
                  kind: meta.kind,
                  segments: segs,
                  x1: sStart.x,
                  z1: sStart.z,
                  x2: res.hits.length > 0 || BB.Sensors.isPointObservedBySide(state, 'BLUE', meta.x2, meta.z2, { underwater: meta.underwater }).observed ? meta.x2 : sEnd.x,
                  z2: res.hits.length > 0 || BB.Sensors.isPointObservedBySide(state, 'BLUE', meta.x2, meta.z2, { underwater: meta.underwater }).observed ? meta.z2 : sEnd.z,
                  hits: res.hits,
                  intercepted: res.intercepted,
                  dogfight: res.dogfight,
                  durationMs: Math.min(2800, meta.durationMs),
                  salvoCount: meta.salvoCount
                });
              }
            }
          }
        }

        if (!fired && ship.classId === 'SS' && ship.weaponStates.SEA_MINE && ship.weaponStates.SEA_MINE.ammo > 0 && ship.weaponStates.SEA_MINE.cooldown === 0) {
          var mWater = BB.MapGenerator.findNearestWaterTile(state.map, ship.x + 2, ship.z + 5);
          if (BB.dist(ship.x, ship.z, mWater.x, mWater.z) <= BB.WEAPONS.SEA_MINE.range) {
            BB.BattleState.fireWeapon(state, ship.id, 'SEA_MINE', mWater.x, mWater.z);
          }
        }
      }
    }
    return { logs: logs, observedEvents: observedEvents };
  }

  BB.BattleState = {
    DEFAULT_BLUE_DRAFT: DEFAULT_BLUE_DRAFT,
    DEFAULT_RED_DRAFT: DEFAULT_RED_DRAFT,

    createState: function (seedStr, mode, startPhase, mapPresetId) {
      var map = BB.MapGenerator.generateMap(seedStr, mapPresetId || 'ARCHIPELAGO_CLASSIC');
      var state = {
        version: BB.VERSION,
        phase: startPhase || 'FLEET_BUILDER',
        mode: mode || 'SKIRMISH',
        turn: 1,
        activeSide: 'BLUE',
        handoffPending: null,
        winner: null,
        mapPresetId: map.presetId,
        map: map,
        drafts: {
          BLUE: DEFAULT_BLUE_DRAFT.slice(),
          RED: DEFAULT_RED_DRAFT.slice()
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

      if (startPhase === 'DEPLOY' || startPhase === 'BATTLE') {
        BB.BattleState.finalizeDraftsAndDeploy(state, startPhase);
      }
      return state;
    },

    setMapPreset: function (state, presetId, seedStr) {
      if (!state) return false;
      var newMap = BB.MapGenerator.generateMap(seedStr || (state.map ? state.map.seed : BB.randomSeedCode()), presetId);
      state.mapPresetId = newMap.presetId;
      state.map = newMap;
      state.dirty.map = true;
      state.dirty.weather = true;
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

    finalizeDraftsAndDeploy: function (state, targetPhase) {
      state.ships = {};
      state.shipOrder = { BLUE: [], RED: [] };
      var blueList = deploySideFormation(state.map, 'BLUE', state.drafts.BLUE);
      var redList = deploySideFormation(state.map, 'RED', state.drafts.RED);

      for (var i = 0; i < blueList.length; i++) {
        state.ships[blueList[i].id] = blueList[i];
        state.shipOrder.BLUE.push(blueList[i].id);
      }
      for (var j = 0; j < redList.length; j++) {
        state.ships[redList[j].id] = redList[j];
        state.shipOrder.RED.push(redList[j].id);
      }

      state.phase = targetPhase || 'DEPLOY';
      state.activeSide = 'BLUE';
      BB.Sensors.recomputeVisibility(state, 'BLUE');
      BB.Sensors.recomputeVisibility(state, 'RED');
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
      BB.Sensors.recomputeVisibility(state, 'BLUE');
      BB.Sensors.recomputeVisibility(state, 'RED');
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

    moveShip: function (state, shipId, tx, tz) {
      var ship = state.ships[shipId];
      if (!ship || ship.sunk) return { ok: false, reason: 'NO_SHIP' };
      if (ship.hasMoved) return { ok: false, reason: 'ALREADY_MOVED' };
      if (BB.MapGenerator.isLand(state.map, tx, tz)) return { ok: false, reason: 'LAND_BLOCKED' };

      var maxSpeed = BB.getEffectiveSpeed(ship);
      var path = BB.MapGenerator.findWaterPath(state.map, ship.x, ship.z, tx, tz, maxSpeed);
      if (!path || path.length < 2) return { ok: false, reason: 'OUT_OF_RANGE' };

      var totalLen = 0;
      for (var i = 0; i < path.length - 1; i++) {
        totalLen += BB.dist(path[i].x, path[i].z, path[i + 1].x, path[i + 1].z);
      }
      if (totalLen > maxSpeed + 0.75) return { ok: false, reason: 'OUT_OF_RANGE' };

      var mineHit = BB.Combat.checkMineTriggers(state, ship, path);
      if (mineHit) {
        ship.hasMoved = true;
        BB.Sensors.recomputeVisibility(state, 'BLUE');
        BB.Sensors.recomputeVisibility(state, 'RED');
        checkVictory(state);
        return { ok: true, path: [path[0], { x: mineHit.x, z: mineHit.z }], dist: BB.dist(path[0].x, path[0].z, mineHit.x, mineHit.z), mineHit: mineHit };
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
      ship.hasMoved = true;

      BB.Sensors.recomputeVisibility(state, 'BLUE');
      BB.Sensors.recomputeVisibility(state, 'RED');
      return { ok: true, path: path, dist: totalLen };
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

      BB.Sensors.emitEsmBearing(state, ship, 'SONAR');
      BB.Sensors.recomputeVisibility(state, ship.side);
      return { ok: true };
    },

    deploySatelliteRecon: function (state, side, tx, tz) {
      var sat = state.satellite[side];
      if (!sat || sat.charges <= 0 || sat.cooldown > 0) return { ok: false, reason: 'SAT_UNAVAILABLE' };
      sat.charges--;
      sat.cooldown = BB.SATELLITE.COOLDOWN;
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

    fireWeapon: function (state, attackerId, weaponId, tx, tz) {
      var res = BB.Combat.fireWeapon(state, attackerId, weaponId, tx, tz);
      if (res.ok) {
        BB.Sensors.recomputeVisibility(state, 'BLUE');
        BB.Sensors.recomputeVisibility(state, 'RED');
        checkVictory(state);
      }
      return res;
    },

    endTurn: function (state) {
      if (state.phase !== 'BATTLE') return { ok: false };
      if (state.mode === 'HOTSEAT') {
        if (state.activeSide === 'BLUE') {
          state.activeSide = 'RED';
          state.handoffPending = 'RED';
          refreshSideTurnState(state, 'RED');
        } else {
          state.turn++;
          state.activeSide = 'BLUE';
          state.handoffPending = 'BLUE';
          refreshSideTurnState(state, 'BLUE');
        }
        return { ok: true, turn: state.turn, activeSide: state.activeSide, aiLogs: [], observedEvents: [] };
      }

      // SKIRMISH vs Bot: Run RED turn via strictly sanitized state & record FoW-clipped observedEvents for BLUE!
      state.activeSide = 'RED';
      refreshSideTurnState(state, 'RED');
      var aiOut = runBasicOpponentTurn(state);
      var winner = checkVictory(state);
      if (winner) {
        return {
          ok: true,
          turn: state.turn,
          winner: winner,
          aiLogs: aiOut.logs,
          observedEvents: aiOut.observedEvents
        };
      }

      state.turn++;
      state.activeSide = 'BLUE';
      refreshSideTurnState(state, 'BLUE');
      checkVictory(state);
      return {
        ok: true,
        turn: state.turn,
        activeSide: 'BLUE',
        winner: state.winner,
        aiLogs: aiOut.logs,
        observedEvents: aiOut.observedEvents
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
