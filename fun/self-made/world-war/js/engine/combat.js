(function (WW) {
  'use strict';

  function getTechAtkMult(state, nationId, unit) {
    var m = 1.0;
    if (unit.type === 'ARTILLERY' && WW.Economy.hasTech(state, nationId, 'HEAVY_ARTILLERY')) m += 0.20;
    if (unit.type === 'TANK' && WW.Economy.hasTech(state, nationId, 'ARMORED_BLITZ')) m += 0.25;
    if (WW.UNITS[unit.type].domain === WW.DOMAIN.AIR && WW.Economy.hasTech(state, nationId, 'AERODYNAMICS')) m += 0.15;
    if (unit.type === 'BOMBER' && WW.Economy.hasTech(state, nationId, 'STRATEGIC_BOMBING')) m += 0.35;
    return m;
  }

  function getEffectiveRange(state, unit) {
    var def = WW.UNITS[unit.type];
    var r = def.range;
    if (unit.type === 'ARTILLERY' && WW.Economy.hasTech(state, unit.owner, 'HEAVY_ARTILLERY')) r += 1;
    return r;
  }

  function getEffectiveSonar(state, unit) {
    var def = WW.UNITS[unit.type];
    var s = def.sonarRange || 0;
    if (s > 0 && WW.Economy.hasTech(state, unit.owner, 'SONAR_NETWORK')) s += 2;
    return s;
  }

  function pushEffect(state, eff) {
    if (!state.activeEffects) state.activeEffects = [];
    eff.createdAt = Date.now();
    state.activeEffects.push(eff);
  }

  WW.Combat = {
    getEffectiveRange: getEffectiveRange,
    getEffectiveSonar: getEffectiveSonar,

    isSubmarineVisibleTo: function (state, subUnit, observerId) {
      if (!subUnit) return false;
      var def = WW.UNITS[subUnit.type];
      if (!def.stealth) return true;
      if (subUnit.owner === observerId) return true;
      if (subUnit.revealedTurns > 0) return true;
      if (WW.Diplomacy.isAllied(state, subUnit.owner, observerId)) return true;

      var uKeys = Object.keys(state.units);
      for (var i = 0; i < uKeys.length; i++) {
        var u = state.units[uKeys[i]];
        if (u.owner !== observerId) continue;
        var sr = getEffectiveSonar(state, u);
        if (sr > 0 && WW.gridDist(u.x, u.y, subUnit.x, subUnit.y) <= sr) {
          return true;
        }
      }

      if (WW.Economy.hasTech(state, observerId, 'RADAR_INTELLIGENCE')) {
        var bKeys = Object.keys(state.buildings);
        for (var j = 0; j < bKeys.length; j++) {
          var b = state.buildings[bKeys[j]];
          if (b.owner !== observerId) continue;
          if ((b.type === 'CITY' || b.type === 'HARBOR') && WW.gridDist(b.x, b.y, subUnit.x, subUnit.y) <= 3) {
            return true;
          }
        }
      }
      return false;
    },

    getReachableTiles: function (state, unit) {
      var results = {};
      if (!unit || unit.moveLeft <= 0) return results;
      var def = WW.UNITS[unit.type];
      var W = WW.GRID_W;
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      var bestCost = {};
      var parentOf = {};
      var neutralCrossed = {};
      var startKey = unit.y * W + unit.x;
      bestCost[startKey] = 0;
      parentOf[startKey] = null;
      neutralCrossed[startKey] = false;
      var queue = [{ x: unit.x, y: unit.y, cost: 0 }];

      while (queue.length > 0) {
        var minIdx = 0;
        for (var q = 1; q < queue.length; q++) {
          if (queue[q].cost < queue[minIdx].cost) minIdx = q;
        }
        var cur = queue.splice(minIdx, 1)[0];
        var curKey = cur.y * W + cur.x;

        for (var d = 0; d < 4; d++) {
          var ny = cur.y + dirs[d][1];
          if (!WW.inBoundsY(ny)) continue;
          var nx = WW.wrapX(cur.x + dirs[d][0]);
          var key = ny * W + nx;
          var tile = state.tiles[key];

          var stepCost = 999;
          var stepNeutral = false;
          if (def.domain === WW.DOMAIN.AIR) {
            stepCost = 1;
          } else if (def.domain === WW.DOMAIN.SEA) {
            if (tile.isLand) continue;
            stepCost = 1;
          } else {
            if (tile.isLand) {
              var tCost = WW.TERRAIN_STATS[tile.terrain].moveCost;
              var penalty = (tile.owner !== unit.owner) ? 1 : 0;
              stepNeutral = penalty > 0;
              stepCost = tCost + penalty;
            } else if (def.canEmbark) {
              stepCost = 2;
            } else {
              continue;
            }
          }

          var occ = WW.State.getUnitAt(state, nx, ny);
          if (occ && occ.owner !== unit.owner) {
            if (!WW.UNITS[occ.type].stealth || WW.Combat.isSubmarineVisibleTo(state, occ, unit.owner)) {
              continue;
            }
          }

          var bldg = WW.State.getBuildingAt(state, nx, ny);
          if (bldg && bldg.isCapital && bldg.owner !== unit.owner) {
            var victimCountry = state.countries[bldg.owner];
            if (victimCountry && victimCountry.playable && !WW.Diplomacy.isAtWar(state, unit.owner, bldg.owner)) {
              continue;
            }
          }

          var nextCost = cur.cost + stepCost;
          if (cur.cost === 0 && nextCost > unit.moveLeft && unit.moveLeft >= 2 && stepCost <= 3) {
            nextCost = unit.moveLeft;
          }
          if (nextCost > unit.moveLeft) continue;

          if (bestCost[key] === undefined || nextCost < bestCost[key]) {
            bestCost[key] = nextCost;
            parentOf[key] = curKey;
            neutralCrossed[key] = !!(neutralCrossed[curKey] || stepNeutral);
            queue.push({ x: nx, y: ny, cost: nextCost });
            var canStop = !occ || (def.domain === WW.DOMAIN.AIR && occ.type === 'CARRIER' && occ.owner === unit.owner && occ.embarkedAircraft.length < occ.aircraftCapacity);
            if (canStop) {
              results[key] = {
                x: nx,
                y: ny,
                cost: nextCost,
                parentKey: curKey,
                crossedNeutral: neutralCrossed[key]
              };
            }
          }
        }
      }
      Object.defineProperty(results, '_meta', {
        value: { startKey: startKey, parentOf: parentOf, bestCost: bestCost, neutralCrossed: neutralCrossed },
        enumerable: false
      });
      return results;
    },

    getPathTo: function (reachableMap, startX, startY, tx, ty) {
      if (!reachableMap) return [];
      var W = WW.GRID_W;
      var wx = WW.wrapX(tx);
      var targetKey = ty * W + wx;
      if (!reachableMap[targetKey]) return [];
      var meta = reachableMap._meta;
      var path = [];
      var curKey = targetKey;
      var guard = 0;
      while (curKey !== null && curKey !== undefined && guard < 120) {
        var cy = Math.floor(curKey / W);
        var cx = curKey % W;
        var cCost = meta ? (meta.bestCost[curKey] || 0) : (reachableMap[curKey] ? reachableMap[curKey].cost : 0);
        path.unshift({ x: cx, y: cy, cost: cCost });
        if (meta && curKey === meta.startKey) break;
        if (meta && meta.parentOf) {
          curKey = meta.parentOf[curKey];
        } else {
          break;
        }
        guard++;
      }
      return path;
    },

    moveUnit: function (state, unitId, tx, ty) {
      var unit = state.units[unitId];
      if (!unit) return { ok: false };
      var wx = WW.wrapX(tx);
      var reachable = WW.Combat.getReachableTiles(state, unit);
      var key = ty * WW.GRID_W + wx;
      var step = reachable[key];
      if (!step) return { ok: false, reason: 'UNREACHABLE' };

      var path = WW.Combat.getPathTo(reachable, unit.x, unit.y, wx, ty);

      // Update unit 360-degree heading to match final movement segment
      if (path.length >= 2) {
        var prevPt = path[path.length - 2];
        var lastPt = path[path.length - 1];
        var sdx = WW.wrappedSignedDx(prevPt.x, lastPt.x);
        var sdy = lastPt.y - prevPt.y;
        if (sdx !== 0 || sdy !== 0) {
          unit.heading = Math.atan2(sdy, sdx);
        }
      }

      // Check landing on Carrier
      var targetOcc = WW.State.getUnitAt(state, wx, ty);
      if (targetOcc && targetOcc.type === 'CARRIER' && targetOcc.owner === unit.owner && WW.UNITS[unit.type].domain === WW.DOMAIN.AIR) {
        var landRes = WW.Combat.landOnCarrier(state, unitId, targetOcc.id);
        landRes.path = path;
        return landRes;
      }

      var tile = state.tiles[key];
      var def = WW.UNITS[unit.type];
      unit.x = wx;
      unit.y = ty;
      unit.moveLeft = Math.max(0, unit.moveLeft - step.cost);
      if (def.domain === WW.DOMAIN.LAND) {
        unit.embarked = !tile.isLand;
      }

      var captured = false;
      var bldg = WW.State.getBuildingAt(state, wx, ty);
      if (bldg && bldg.owner !== unit.owner && def.canCapture && tile.isLand) {
        if (WW.Diplomacy.canAttackTargetOwner(state, unit.owner, bldg.owner)) {
          captured = true;
          if (bldg.isCapital) {
            WW.Diplomacy.annexCountry(state, unit.owner, bldg.owner);
          } else {
            bldg.owner = unit.owner;
            tile.owner = unit.owner;
            state.dirty.terrain = true;
            state.dirty.borders = true;
            state.dirty.buildings = true;
          }
        }
      } else if (def.canCapture && tile.isLand && tile.owner && tile.owner !== unit.owner) {
        var tCountry = state.countries[tile.owner];
        if (tCountry && tCountry.playable && WW.Diplomacy.isAtWar(state, unit.owner, tile.owner)) {
          tile.owner = unit.owner;
          state.dirty.terrain = true;
          state.dirty.borders = true;
        }
      }

      state.dirty.units = true;
      return { ok: true, unit: unit, path: path, captured: captured };
    },

    getAttackableTargets: function (state, unit) {
      var targets = [];
      if (!unit || unit.hasAttacked) return targets;
      var def = WW.UNITS[unit.type];
      if (def.atk <= 0) return targets;
      var range = getEffectiveRange(state, unit);

      var uKeys = Object.keys(state.units);
      for (var i = 0; i < uKeys.length; i++) {
        var enemy = state.units[uKeys[i]];
        if (enemy.owner === unit.owner) continue;
        if (!WW.Diplomacy.canAttackTargetOwner(state, unit.owner, enemy.owner)) continue;
        if (WW.UNITS[enemy.type].stealth && !WW.Combat.isSubmarineVisibleTo(state, enemy, unit.owner)) continue;
        var dist = WW.gridDist(unit.x, unit.y, enemy.x, enemy.y);
        if (dist <= range) {
          targets.push({ x: enemy.x, y: enemy.y, kind: 'UNIT', unit: enemy, dist: dist });
        }
      }

      var bKeys = Object.keys(state.buildings);
      for (var j = 0; j < bKeys.length; j++) {
        var bldg = state.buildings[bKeys[j]];
        if (bldg.owner === unit.owner) continue;
        if (!WW.Diplomacy.canAttackTargetOwner(state, unit.owner, bldg.owner)) continue;
        var distB = WW.gridDist(unit.x, unit.y, bldg.x, bldg.y);
        if (distB <= range && !WW.State.getUnitAt(state, bldg.x, bldg.y)) {
          targets.push({ x: bldg.x, y: bldg.y, kind: 'BUILDING', building: bldg, dist: distB });
        }
      }
      return targets;
    },

    computeDamage: function (state, atkUnit, targetDefVal, targetDomain, terrainDefMod, extraMult) {
      var aDef = WW.UNITS[atkUnit.type];
      var hpFactor = (atkUnit.hp / atkUnit.maxHp) * 0.4 + 0.6;
      var atkPower = aDef.atk * getTechAtkMult(state, atkUnit.owner, atkUnit);
      var domMod = (aDef.domainMods && aDef.domainMods[targetDomain]) ? aDef.domainMods[targetDomain] : 1.0;
      if (atkUnit.embarked) atkPower *= 0.6;
      var mult = extraMult || 1.0;
      var raw = atkPower * hpFactor * domMod * mult * (100 / (100 + targetDefVal * terrainDefMod));
      return Math.max(8, Math.round(raw));
    },

    attackTarget: function (state, unitId, tx, ty) {
      var atk = state.units[unitId];
      if (!atk || atk.hasAttacked) return { ok: false };
      var wx = WW.wrapX(tx);
      var range = getEffectiveRange(state, atk);
      var dist = WW.gridDist(atk.x, atk.y, wx, ty);
      if (dist > range) return { ok: false, reason: 'OUT_OF_RANGE' };

      var defUnit = WW.State.getUnitAt(state, wx, ty);
      var defBldg = WW.State.getBuildingAt(state, wx, ty);
      if (!defUnit && !defBldg) return { ok: false, reason: 'NO_TARGET' };

      var targetOwner = defUnit ? defUnit.owner : defBldg.owner;
      if (!WW.Diplomacy.canAttackTargetOwner(state, atk.owner, targetOwner)) {
        return { ok: false, reason: 'NOT_AT_WAR' };
      }

      atk.hasAttacked = true;
      var fdx = WW.wrappedSignedDx(atk.x, wx);
      var fdy = ty - atk.y;
      if (fdx !== 0 || fdy !== 0) {
        atk.heading = Math.atan2(fdy, fdx);
      }
      if (WW.UNITS[atk.type].stealth) {
        atk.revealedTurns = 1; // Firing reveals submarine briefly
      }

      var tile = state.tiles[ty * WW.GRID_W + wx];
      var tDefMod = WW.TERRAIN_STATS[tile.terrain].defMod;

      pushEffect(state, {
        type: 'PROJECTILE',
        x1: atk.x, y1: atk.y,
        x2: wx, y2: ty,
        duration: 480
      });

      var dmg = 0;
      var targetDestroyed = false;
      var attackerDestroyed = false;
      var targetDomain = defUnit ? WW.UNITS[defUnit.type].domain : 'land';
      var attackerDomain = WW.UNITS[atk.type].domain;

      if (defUnit) {
        var duDef = WW.UNITS[defUnit.type];
        var domKey = (defUnit.type === 'SUBMARINE' && WW.UNITS[atk.type].domainMods.submarine)
          ? 'submarine' : duDef.domain;
        var extra = 1.0;
        if (defUnit.type === 'SUBMARINE' && WW.Economy.hasTech(state, atk.owner, 'SONAR_NETWORK')) extra += 0.20;
        var effDef = defUnit.embarked ? duDef.def * 0.5 : duDef.def;

        dmg = WW.Combat.computeDamage(state, atk, effDef, domKey, tDefMod, extra);
        defUnit.hp -= dmg;

        WW.State.addLog(state, 'log_attack', {
          atk: WW.i18n.t('unit_' + atk.type),
          atkNat: WW.NATIONS[atk.owner].tag,
          def: WW.i18n.t('unit_' + defUnit.type),
          coord: WW.tileCoordLabel(wx, ty),
          dmg: dmg
        }, 'combat');

        if (defUnit.hp <= 0) {
          targetDestroyed = true;
          delete state.units[defUnit.id];
          if (state.countries[defUnit.owner]) state.countries[defUnit.owner].stats.unitsLost += 1;
          if (state.countries[atk.owner]) state.countries[atk.owner].stats.enemiesDestroyed += 1;
          WW.State.addLog(state, 'log_unit_destroyed', {
            target: WW.i18n.t('unit_' + defUnit.type),
            nat: WW.NATIONS[defUnit.owner].tag,
            coord: WW.tileCoordLabel(wx, ty)
          }, 'alert');

          // If melee land capturer destroyed garrison on a building/capital, capture if moving into it or building weak
          if (defBldg && WW.UNITS[atk.type].canCapture && dist === 1) {
            atk.x = wx;
            atk.y = ty;
            atk.moveLeft = 0;
            if (defBldg.isCapital) {
              WW.Diplomacy.annexCountry(state, atk.owner, defBldg.owner);
            } else {
              defBldg.owner = atk.owner;
              tile.owner = atk.owner;
              state.dirty.terrain = true;
              state.dirty.borders = true;
              state.dirty.buildings = true;
            }
          }
        } else {
          // Counter-fire if defender in range & domain can retaliate
          var defRange = getEffectiveRange(state, defUnit);
          if (dist <= defRange && duDef.atk > 0) {
            var aDom = WW.UNITS[atk.type].domain;
            var counterDmg = Math.round(WW.Combat.computeDamage(state, defUnit, WW.UNITS[atk.type].def, aDom, 1.0, 0.55));
            atk.hp -= counterDmg;
            if (atk.hp <= 0) {
              attackerDestroyed = true;
              delete state.units[atk.id];
              if (state.countries[atk.owner]) state.countries[atk.owner].stats.unitsLost += 1;
            }
          }
        }
      } else if (defBldg) {
        dmg = WW.Combat.computeDamage(state, atk, 32, 'building', 1.1, 1.0);
        defBldg.hp -= dmg;
        WW.State.addLog(state, 'log_attack', {
          atk: WW.i18n.t('unit_' + atk.type),
          atkNat: WW.NATIONS[atk.owner].tag,
          def: defBldg.name,
          coord: WW.tileCoordLabel(wx, ty),
          dmg: dmg
        }, 'combat');

        if (defBldg.hp <= 0) {
          targetDestroyed = true;
          if (defBldg.isCapital) {
            defBldg.hp = 20;
            if (WW.UNITS[atk.type].canCapture && dist <= 1) {
              WW.Diplomacy.annexCountry(state, atk.owner, defBldg.owner);
            }
          } else {
            delete state.buildings[defBldg.id];
            state.dirty.buildings = true;
          }
        }
      }

      pushEffect(state, { type: 'EXPLOSION', x: wx, y: ty, radius: targetDestroyed ? 1.8 : 1.2, duration: targetDestroyed ? 750 : 550 });
      state.dirty.units = true;
      return {
        ok: true,
        dmg: dmg,
        attackerType: atk.type,
        targetDestroyed: targetDestroyed,
        attackerDestroyed: attackerDestroyed,
        targetDomain: targetDomain,
        attackerDomain: attackerDomain
      };
    },

    // === CARRIER OPERATIONS ===
    equipCarrierAircraft: function (state, nationId, carrierId, airType) {
      var carrier = state.units[carrierId];
      var c = state.countries[nationId];
      var def = WW.UNITS[airType];
      if (!carrier || carrier.owner !== nationId || carrier.type !== 'CARRIER') return { ok: false };
      if (airType !== 'FIGHTER' && airType !== 'BOMBER') return { ok: false };
      if (carrier.embarkedAircraft.length >= carrier.aircraftCapacity) return { ok: false, reason: 'DECK_FULL' };
      if (c.money < def.cost) return { ok: false, reason: 'NO_FUNDS' };

      c.money -= def.cost;
      carrier.embarkedAircraft.push({
        id: WW.State.nextId(state, 'af'),
        type: airType,
        hp: def.maxHp,
        maxHp: def.maxHp
      });
      c.stats.unitsBuilt += 1;
      WW.Economy.recalcCountryBudget(state, nationId);
      state.dirty.units = true;
      return { ok: true };
    },

    launchCarrierAircraft: function (state, nationId, carrierId, aircraftId, tx, ty) {
      var carrier = state.units[carrierId];
      if (!carrier || carrier.owner !== nationId) return { ok: false };
      var idx = -1;
      for (var i = 0; i < carrier.embarkedAircraft.length; i++) {
        if (carrier.embarkedAircraft[i].id === aircraftId) { idx = i; break; }
      }
      if (idx === -1) return { ok: false };
      var wx = WW.wrapX(tx);
      var dist = WW.gridDist(carrier.x, carrier.y, wx, ty);
      var af = carrier.embarkedAircraft[idx];
      var def = WW.UNITS[af.type];
      var maxRange = def.move + (WW.Economy.hasTech(state, nationId, 'AERODYNAMICS') ? 2 : 0);
      if (dist > maxRange || dist === 0) return { ok: false, reason: 'OUT_OF_RANGE' };
      if (WW.State.getUnitAt(state, wx, ty)) return { ok: false, reason: 'OCCUPIED' };

      carrier.embarkedAircraft.splice(idx, 1);
      var spawned = WW.State.createUnit(state, af.type, nationId, wx, ty);
      spawned.hp = af.hp;
      spawned.moveLeft = Math.max(0, maxRange - dist);
      state.dirty.units = true;
      return { ok: true, unit: spawned };
    },

    landOnCarrier: function (state, aircraftId, carrierId) {
      var air = state.units[aircraftId];
      var carrier = state.units[carrierId];
      if (!air || !carrier || carrier.type !== 'CARRIER' || air.owner !== carrier.owner) return { ok: false };
      if (carrier.embarkedAircraft.length >= carrier.aircraftCapacity) return { ok: false };
      carrier.embarkedAircraft.push({
        id: air.id,
        type: air.type,
        hp: air.hp,
        maxHp: air.maxHp
      });
      delete state.units[air.id];
      state.dirty.units = true;
      return { ok: true };
    },

    // === TRANSPORT PLANE AIRDROP ===
    loadTransportUnit: function (state, nationId, transportId) {
      var trp = state.units[transportId];
      if (!trp || trp.owner !== nationId || trp.type !== 'TRANSPORT_PLANE' || trp.cargoUnit) return { ok: false };

      // Look for adjacent or same-tile friendly INFANTRY / ARTILLERY
      var uKeys = Object.keys(state.units);
      var best = null;
      for (var i = 0; i < uKeys.length; i++) {
        var u = state.units[uKeys[i]];
        if (u.owner !== nationId || u.id === trp.id) continue;
        if (u.type !== 'INFANTRY' && u.type !== 'ARTILLERY') continue;
        if (WW.gridDist(trp.x, trp.y, u.x, u.y) <= 1) {
          best = u;
          break;
        }
      }
      if (!best) return { ok: false, reason: 'NO_NEARBY_TROOPS' };
      trp.cargoUnit = { type: best.type, hp: best.hp, maxHp: best.maxHp };
      delete state.units[best.id];
      state.dirty.units = true;
      return { ok: true };
    },

    airdropUnit: function (state, nationId, transportId, tx, ty) {
      var trp = state.units[transportId];
      if (!trp || trp.owner !== nationId || !trp.cargoUnit) return { ok: false };
      var wx = WW.wrapX(tx);
      if (WW.gridDist(trp.x, trp.y, wx, ty) > 2) return { ok: false, reason: 'OUT_OF_RANGE' };
      var tile = state.tiles[ty * WW.GRID_W + wx];
      if (!tile.isLand || WW.State.getUnitAt(state, wx, ty)) return { ok: false, reason: 'INVALID_DROP' };

      var dropped = WW.State.createUnit(state, trp.cargoUnit.type, nationId, wx, ty);
      dropped.hp = trp.cargoUnit.hp;
      dropped.moveLeft = 1;
      trp.cargoUnit = null;

      var bldg = WW.State.getBuildingAt(state, wx, ty);
      if (bldg && bldg.owner !== nationId && WW.UNITS[dropped.type].canCapture) {
        if (WW.Diplomacy.canAttackTargetOwner(state, nationId, bldg.owner)) {
          if (bldg.isCapital) WW.Diplomacy.annexCountry(state, nationId, bldg.owner);
          else {
            bldg.owner = nationId;
            tile.owner = nationId;
            state.dirty.terrain = true;
            state.dirty.borders = true;
          }
        }
      }

      WW.State.addLog(state, 'log_airdrop', {
        nat: WW.NATIONS[nationId].tag,
        coord: WW.tileCoordLabel(wx, ty)
      }, 'combat');
      state.dirty.units = true;
      return { ok: true, unit: dropped };
    },

    // === CRUISE MISSILE & NUCLEAR STRIKES ===
    fireCruiseMissile: function (state, nationId, unitId, tx, ty) {
      var u = state.units[unitId];
      if (!u || u.owner !== nationId) return { ok: false };
      if (!WW.Economy.hasTech(state, nationId, 'CRUISE_MISSILES')) return { ok: false, reason: 'NEEDS_TECH' };
      var def = WW.UNITS[u.type];
      if (!def.canCarryCruise || u.cruiseCooldown > 0) return { ok: false };
      var wx = WW.wrapX(tx);
      var dist = WW.gridDist(u.x, u.y, wx, ty);
      if (dist > (def.cruiseRange || 6)) return { ok: false, reason: 'OUT_OF_RANGE' };

      var c = state.countries[nationId];
      if (c.money < 180) return { ok: false, reason: 'NO_FUNDS' };
      c.money -= 180;
      u.cruiseCooldown = 2;
      if (def.stealth) u.revealedTurns = 1;

      var dmg = 85;
      var tUnit = WW.State.getUnitAt(state, wx, ty);
      var tBldg = WW.State.getBuildingAt(state, wx, ty);
      if (tUnit && tUnit.owner !== nationId) {
        tUnit.hp -= dmg;
        if (tUnit.hp <= 0) {
          delete state.units[tUnit.id];
          c.stats.enemiesDestroyed += 1;
        }
      }
      if (tBldg && tBldg.owner !== nationId) {
        tBldg.hp -= Math.round(dmg * 0.85);
        if (tBldg.hp <= 0 && !tBldg.isCapital) {
          delete state.buildings[tBldg.id];
          state.dirty.buildings = true;
        }
      }

      pushEffect(state, { type: 'MISSILE_ARC', x1: u.x, y1: u.y, x2: wx, y2: ty, isNuke: false, duration: 750 });
      pushEffect(state, { type: 'EXPLOSION', x: wx, y: ty, radius: 1.5, duration: 600 });
      WW.State.addLog(state, 'log_cruise_launch', {
        nat: WW.NATIONS[nationId].tag,
        coord: WW.tileCoordLabel(wx, ty),
        dmg: dmg
      }, 'combat');
      state.dirty.units = true;
      return { ok: true, dmg: dmg };
    },

    armNuclearWarhead: function (state, nationId, sourceKind, sourceId) {
      if (!WW.Economy.hasTech(state, nationId, 'NUCLEAR_WEAPONS')) return { ok: false, reason: 'NEEDS_TECH' };
      var c = state.countries[nationId];
      var cost = 750;
      if (c.money < cost) return { ok: false, reason: 'NO_FUNDS' };

      if (sourceKind === 'BUILDING') {
        var b = state.buildings[sourceId];
        if (!b || b.owner !== nationId || b.type !== 'NUCLEAR_SILO') return { ok: false };
        if (b.nukes >= WW.BUILDINGS.NUCLEAR_SILO.nukeCapacity) return { ok: false, reason: 'FULL' };
        c.money -= cost;
        b.nukes += 1;
        return { ok: true };
      } else {
        var u = state.units[sourceId];
        if (!u || u.owner !== nationId || !WW.UNITS[u.type].canCarryNuke) return { ok: false };
        if (u.nukes >= 1) return { ok: false, reason: 'FULL' };
        c.money -= cost;
        u.nukes += 1;
        return { ok: true };
      }
    },

    launchNuclearStrike: function (state, nationId, sourceKind, sourceId, tx, ty) {
      if (!WW.Economy.hasTech(state, nationId, 'NUCLEAR_WEAPONS')) return { ok: false };
      var wx = WW.wrapX(tx);
      var src = sourceKind === 'BUILDING' ? state.buildings[sourceId] : state.units[sourceId];
      if (!src || src.owner !== nationId || src.nukes <= 0) return { ok: false, reason: 'NO_WARHEAD' };

      var maxRange = 8;
      if (sourceKind === 'BUILDING') {
        maxRange = WW.Economy.hasTech(state, nationId, 'ICBM_GUIDANCE') ? 999 : WW.BUILDINGS.NUCLEAR_SILO.nukeRange;
      } else {
        maxRange = WW.UNITS[src.type].nukeRange || 6;
      }

      if (WW.gridDist(src.x, src.y, wx, ty) > maxRange) return { ok: false, reason: 'OUT_OF_RANGE' };

      src.nukes -= 1;
      if (sourceKind === 'UNIT' && WW.UNITS[src.type].stealth) src.revealedTurns = 2;

      var c = state.countries[nationId];
      c.stats.nukesLaunched += 1;

      // Radius 2 nuclear blast wave!
      for (var dy = -2; dy <= 2; dy++) {
        var ny = ty + dy;
        if (!WW.inBoundsY(ny)) continue;
        for (var dx = -2; dx <= 2; dx++) {
          var r = Math.abs(dx) + Math.abs(dy);
          if (r > 2) continue;
          var nx = WW.wrapX(wx + dx);
          var dmg = r === 0 ? 220 : (r === 1 ? 130 : 70);

          var u = WW.State.getUnitAt(state, nx, ny);
          if (u) {
            u.hp -= dmg;
            if (u.hp <= 0) {
              if (state.countries[u.owner]) state.countries[u.owner].stats.unitsLost += 1;
              if (u.owner !== nationId) c.stats.enemiesDestroyed += 1;
              delete state.units[u.id];
            }
          }
          var b = WW.State.getBuildingAt(state, nx, ny);
          if (b) {
            b.hp -= dmg;
            if (b.type === 'CITY') {
              b.population = Math.max(20, Math.round(b.population * 0.5));
              if (b.level > 1 && r === 0) b.level -= 1;
              if (b.hp <= 0) b.hp = 20;
            } else if (b.hp <= 0) {
              delete state.buildings[b.id];
            }
          }
        }
      }

      pushEffect(state, { type: 'MISSILE_ARC', x1: src.x, y1: src.y, x2: wx, y2: ty, isNuke: true, duration: 1100 });
      pushEffect(state, { type: 'NUKE_MUSHROOM', x: wx, y: ty, radius: 2.8, duration: 2200 });

      WW.State.addLog(state, 'log_nuke_launch', {
        nat: WW.NATIONS[nationId].tag,
        coord: WW.tileCoordLabel(wx, ty)
      }, 'nuke');
      WW.Economy.recalcCountryBudget(state, nationId);
      state.dirty.buildings = true;
      state.dirty.units = true;
      return { ok: true };
    }
  };
})(window.WW = window.WW || {});
