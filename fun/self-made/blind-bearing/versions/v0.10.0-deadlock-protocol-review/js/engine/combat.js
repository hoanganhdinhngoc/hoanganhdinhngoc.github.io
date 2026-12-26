(function (BB) {
  'use strict';

  function distPointToSeg(px, pz, ax, az, bx, bz) {
    var abx = bx - ax, abz = bz - az;
    var len2 = abx * abx + abz * abz;
    if (len2 < 1e-6) return Math.hypot(px - ax, pz - az);
    var t = BB.clamp(((px - ax) * abx + (pz - az) * abz) / len2, 0, 1);
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  }

  function statCategoryForWeapon(weaponId) {
    if (!weaponId) return 'artillery';
    if (weaponId === 'CRUISE_MISSILE') return 'cruise';
    if (weaponId === 'CARRIER_AIR') return 'air';
    if (weaponId === 'DEPTH_MISSILE') return 'asw';
    if (weaponId === 'TORPEDO' || weaponId === 'SILENT_TORPEDO') return 'torpedo';
    if (weaponId === 'SEA_MINE') return 'mine';
    return 'artillery';
  }

  function ensureShipStat(state, ship) {
    if (!state || !state.stats || !ship) return null;
    state.stats.perShip = state.stats.perShip || {};
    if (!state.stats.perShip[ship.id]) {
      state.stats.perShip[ship.id] = {
        id: ship.id, side: ship.side, callsign: ship.callsign,
        variantId: ship.variantId, classId: ship.classId,
        shots: 0, hits: 0, dmgDealt: 0, dmgTaken: 0, kills: 0, minesLaid: 0,
        weaponDamage: {}
      };
    } else if (!state.stats.perShip[ship.id].weaponDamage) {
      state.stats.perShip[ship.id].weaponDamage = {};
    }
    return state.stats.perShip[ship.id];
  }

  function ensureSideStat(state, side) {
    if (!state || !state.stats || !state.stats.sides || !state.stats.sides[side]) return null;
    return state.stats.sides[side];
  }

  BB.Combat = {
    // Variable-compartment hull damage with adjacent splash & overkill cascade (1-shots small 2-section corvettes/frigates!)
    applyHullDamage: function (targetShip, sectionIndex, rawDamage, splashFactor) {
      var secs = targetShip.sections;
      var n = secs.length;
      if (n === 0) return { sunk: true, damages: [] };
      var hitIdx = BB.clamp(sectionIndex, 0, n - 1);
      var sp = splashFactor !== undefined ? splashFactor : 0.35;
      var damages = [];

      function damageSlot(idx, dmg) {
        if (idx < 0 || idx >= n || dmg <= 0) return 0;
        var s = secs[idx];
        var before = s.hp;
        var next = before - dmg;
        var overkill = next < 0 ? Math.abs(next) : 0;
        s.hp = Math.max(0, next);
        if (before > s.hp) damages.push({ id: s.id, before: before, after: s.hp, dmg: before - s.hp });
        return overkill;
      }

      var overkill = damageSlot(hitIdx, rawDamage);
      var splashDmg = Math.round(rawDamage * sp);
      if (splashDmg > 0) {
        overkill += Math.round(damageSlot(hitIdx - 1, splashDmg) * 0.5);
        overkill += Math.round(damageSlot(hitIdx + 1, splashDmg) * 0.5);
      }

      var pass = 0;
      while (overkill > 4 && pass < n) {
        pass++;
        var aliveIdx = [];
        for (var i = 0; i < n; i++) {
          if (secs[i].hp > 0) aliveIdx.push(i);
        }
        if (aliveIdx.length === 0) break;
        aliveIdx.sort(function (a, b) { return Math.abs(a - hitIdx) - Math.abs(b - hitIdx); });
        var share = Math.max(8, Math.round(overkill * 0.65 / Math.min(2, aliveIdx.length)));
        var nextOver = 0;
        for (var k = 0; k < Math.min(2, aliveIdx.length); k++) {
          nextOver += damageSlot(aliveIdx[k], share);
        }
        overkill = Math.round(nextOver * 0.5);
      }

      var tot = BB.getShipTotalHp(targetShip);
      if (tot.hp <= 0 || tot.intactCount === 0) {
        targetShip.sunk = true;
      }
      return { sunk: !!targetShip.sunk, damages: damages, remainingHp: tot.hp };
    },

    validateShot: function (state, attacker, weaponId, tx, tz) {
      if (!attacker || attacker.sunk) return { ok: false, reason: 'SHIP_SUNK' };
      if (attacker.hasFired) return { ok: false, reason: 'ALREADY_FIRED' };
      var wpn = BB.WEAPONS[weaponId];
      if (!wpn) return { ok: false, reason: 'UNKNOWN_WEAPON' };

      var wState = attacker.weaponStates && attacker.weaponStates[weaponId];
      if (wState) {
        if (wState.ammo === 0) return { ok: false, reason: 'OUT_OF_AMMO' };
        if (wState.cooldown > 0) return { ok: false, reason: 'ON_COOLDOWN' };
      }

      if (attacker.submerged && weaponId !== 'SILENT_TORPEDO' && weaponId !== 'SEA_MINE' && weaponId !== 'CRUISE_MISSILE') {
        return { ok: false, reason: 'SUBMERGED_RESTRICTION' };
      }

      var d = BB.dist(attacker.x, attacker.z, tx, tz);
      var effR = BB.getEffectiveWeaponRange(attacker, weaponId);
      if (d < wpn.minRange || d > effR) {
        return { ok: false, reason: 'OUT_OF_RANGE', dist: d, maxRange: effR };
      }

      if (wpn.isMine) {
        if (BB.MapGenerator.isLand(state.map, tx, tz)) {
          return { ok: false, reason: 'MINE_NEEDS_WATER' };
        }
        for (var em = 0; em < (state.mines || []).length; em++) {
          var existingMine = state.mines[em];
          if (existingMine.side === attacker.side && BB.dist(existingMine.x, existingMine.z, tx, tz) < 10.0) {
            return { ok: false, reason: 'MINE_TOO_CLOSE' };
          }
        }
      }

      if (wpn.losBlocked) {
        var losBlockH = (wpn.projectileKind === 'TORPEDO') ? 0.08 : BB.LOS_BLOCK_HEIGHT;
        var los = BB.MapGenerator.checkLoS(state.map, attacker.x, attacker.z, tx, tz, losBlockH);
        if (!los.clear) {
          return { ok: false, reason: 'ISLAND_BLOCKED', los: los };
        }
      }

      return { ok: true, dist: d, maxRange: effR };
    },

    fireWeapon: function (state, attackerId, weaponId, tx, tz, opts) {
      opts = opts || {};
      var attacker = state.ships[attackerId];
      var check = BB.Combat.validateShot(state, attacker, weaponId, tx, tz);
      if (!check.ok) return check;

      var wpn = BB.WEAPONS[weaponId];
      var wState = attacker.weaponStates && attacker.weaponStates[weaponId];
      if (wState) {
        if (wState.ammo > 0) {
          wState.ammo--;
          if (wState.ammo === 0 && wpn.reserveReloadTurns > 0) {
            wState.reloadLeft = wpn.reserveReloadTurns;
          }
        }
        if (wpn.cooldown > 0) wState.cooldown = wpn.cooldown;
      }

      attacker.hasFired = true;
      var aimAng = Math.atan2(tz - attacker.z, tx - attacker.x);
      if (wpn.turreted) {
        attacker.turretYaw = aimAng;
        attacker.turretAimTargetYaw = aimAng;
      }

      var sStat = ensureSideStat(state, attacker.side);
      var shStat = ensureShipStat(state, attacker);
      if (sStat) {
        if (wpn.isCap) sStat.capLaunched++;
        else if (wpn.isMine) sStat.minesLaid++;
        else {
          sStat.shotsFired++;
          if (weaponId === 'CRUISE_MISSILE') sStat.cruiseFired++;
          if (weaponId === 'CARRIER_AIR') sStat.airStrikes++;
        }
      }
      if (shStat) {
        if (wpn.isMine) shStat.minesLaid++;
        else if (!wpn.isCap) shStat.shots++;
      }

      var foeSide = attacker.side === 'BLUE' ? 'RED' : 'BLUE';
      var projKind = wpn.projectileKind || 'SHELL';
      var isUnder = projKind === 'TORPEDO' || projKind === 'MINE';
      var isAir = projKind === 'MISSILE' || projKind === 'AIR_STRIKE' || projKind === 'AIR_CAP';
      var dFlight = BB.dist(attacker.x, attacker.z, tx, tz);
      var durationMs = projKind === 'AIR_STRIKE' ? BB.clamp(4800 + dFlight * 18, 5200, 8200) :
        (projKind === 'AIR_CAP' ? BB.clamp(3400 + dFlight * 14, 3800, 5600) :
        (projKind === 'TORPEDO' ? BB.clamp(1700 + dFlight * 42, 1800, 3800) :
        (projKind === 'MISSILE' ? BB.clamp(1900 + dFlight * 14, 2100, 4800) :
        (projKind === 'ROCKET' ? BB.clamp(1400 + dFlight * 24, 1500, 2600) :
        BB.clamp(1150 + dFlight * 18, 1200, 2200)))));

      var result = {
        ok: true,
        weaponId: weaponId,
        tx: tx,
        tz: tz,
        hits: [],
        intercepted: false,
        deferred: false,
        pendingImpact: null,
        dogfight: null,
        capDeployed: false,
        mineLaid: null,
        reconAdded: false,
        trajectoryMeta: {
          kind: projKind,
          weaponId: weaponId,
          attackerId: attacker.id,
          carrierHeading: attacker.heading,
          x1: attacker.x,
          z1: attacker.z,
          x2: tx,
          z2: tz,
          underwater: isUnder,
          airborne: isAir,
          durationMs: durationMs,
          salvoCount: weaponId === 'HEAVY_BROADSIDE' ? 3 : ((weaponId === 'NAVAL_CANNON' || weaponId === 'TORPEDO') ? 2 : 1)
        }
      };

      // 1. Submarine Covert Sea Mine Deployment (instant)
      if (wpn.isMine) {
        var mineId = 'MINE-' + state.nextMineSeq++;
        var mine = {
          id: mineId,
          side: attacker.side,
          ownerId: attacker.id,
          x: tx,
          z: tz,
          triggerRadius: wpn.triggerRadius || 4.5,
          damage: wpn.sectionDamage,
          splashFactor: wpn.splashFactor,
          turnPlaced: state.turn
        };
        state.mines.push(mine);
        result.mineLaid = mine;
        return result;
      }

      // 2. Carrier Combat Air Patrol (CAP Fighter Squadron) — defer patrol reveal until physical arrival!
      if (wpn.isCap) {
        var capZone = {
          id: 'CAP-' + attacker.id + '-' + state.turn + '-' + state.intel[attacker.side].capZones.length,
          side: attacker.side,
          carrierId: attacker.id,
          x: tx,
          z: tz,
          radius: wpn.patrolRadius || BB.AIR_VISION_RADIUS || 46,
          turn: state.turn,
          isCap: true,
          arrived: !opts.deferImpact
        };
        state.intel[attacker.side].capZones.push(capZone);
        result.capDeployed = true;
        result.capZone = capZone;
        result.trajectoryMeta.capZoneId = capZone.id;
        result.trajectoryMeta.patrolRadius = capZone.radius;
        if (opts.deferImpact) {
          result.deferred = true;
          result.pendingCapArrival = {
            type: 'CAP_ARRIVAL',
            capZoneId: capZone.id,
            side: attacker.side,
            tx: tx,
            tz: tz,
            carrierCallsign: attacker.callsign,
            committed: false
          };
        }
        return result;
      }

      // 3. Carrier Air-to-Air Dogfight vs opposing Fighter CAP
      var aegisDmgMul = 1.0;
      if (weaponId === 'CARRIER_AIR') {
        var foeCaps = (state.intel[foeSide] && state.intel[foeSide].capZones) || [];
        for (var ci = 0; ci < foeCaps.length; ci++) {
          var fCap = foeCaps[ci];
          var capSegD = distPointToSeg(fCap.x, fCap.z, attacker.x, attacker.z, tx, tz);
          if (capSegD <= (fCap.radius || 34) + 6) {
            aegisDmgMul *= 0.45;
            result.dogfight = {
              capX: fCap.x,
              capZ: fCap.z,
              interceptorSide: foeSide,
              carrierId: fCap.carrierId
            };
            result.trajectoryMeta.dogfight = result.dogfight;
            break;
          }
        }
      }

      // 4. Aegis AA / CIWS Interception along flight corridor
      var intercepted = false;
      var interceptorCallsign = null;
      var interceptX = (attacker.x + tx) * 0.5;
      var interceptZ = (attacker.z + tz) * 0.5;
      if (wpn.aegisInterceptable) {
        var shipKeys = Object.keys(state.ships);
        for (var a = 0; a < shipKeys.length; a++) {
          var aegisShip = state.ships[shipKeys[a]];
          if (aegisShip.side !== foeSide || !BB.isAegisOperational(aegisShip)) continue;
          var aegisR = BB.getVariant(aegisShip.variantId).aegisRadius;
          var segD = distPointToSeg(aegisShip.x, aegisShip.z, attacker.x, attacker.z, tx, tz);
          if (segD <= aegisR) {
            var hVal = BB.hashSeed(state.map.seed + ':' + state.turn + ':' + attackerId + ':' + Math.round(tx + tz));
            if (weaponId === 'CRUISE_MISSILE') {
              if ((hVal % 100) < 72) {
                intercepted = true;
                interceptorCallsign = aegisShip.callsign;
                interceptX = aegisShip.x;
                interceptZ = aegisShip.z;
                result.intercepted = true;
                result.interceptorCallsign = interceptorCallsign;
                result.trajectoryMeta.intercepted = true;
                result.trajectoryMeta.interceptX = interceptX;
                result.trajectoryMeta.interceptZ = interceptZ;
                break;
              }
            } else if (weaponId === 'CARRIER_AIR') {
              aegisDmgMul *= 0.45;
              interceptorCallsign = aegisShip.callsign;
              result.interceptorCallsign = interceptorCallsign;
            }
          }
        }
      }

      // Launch trajectory line FX (non-destructive)
      state.fxEvents.push({
        kind: projKind,
        x1: attacker.x, z1: attacker.z,
        x2: intercepted ? interceptX : tx,
        z2: intercepted ? interceptZ : tz,
        color: wpn.color,
        bornAt: Date.now()
      });

      var pendingImpact = {
        attackerId: attacker.id,
        attackerCallsign: attacker.callsign,
        attackerSide: attacker.side,
        weaponId: weaponId,
        x1: attacker.x,
        z1: attacker.z,
        tx: tx,
        tz: tz,
        intercepted: intercepted,
        interceptorCallsign: interceptorCallsign,
        interceptX: interceptX,
        interceptZ: interceptZ,
        dogfight: result.dogfight,
        aegisDmgMul: aegisDmgMul,
        committed: false
      };

      if (opts.deferImpact) {
        // Strictly DO NOT mutate target HP, sunk, reconZones, bearingClues, or blast FX until physical impact!
        result.deferred = true;
        result.pendingImpact = pendingImpact;
        return result;
      }

      var resolved = BB.Combat.resolvePendingImpact(state, pendingImpact);
      result.hits = resolved.hits;
      result.reconAdded = resolved.reconAdded;
      result.intercepted = resolved.intercepted;
      return result;
    },

    resolvePendingImpact: function (state, pi) {
      if (!state || !pi || pi.committed) {
        return { ok: false, alreadyCommitted: true, hits: [], reconAdded: false, intercepted: false, impactX: 0, impactZ: 0 };
      }
      pi.committed = true;

      var attacker = state.ships[pi.attackerId];
      var attackerSide = pi.attackerSide || (attacker && attacker.side) || 'BLUE';
      var foeSide = attackerSide === 'BLUE' ? 'RED' : 'BLUE';
      var wpn = BB.WEAPONS[pi.weaponId];
      var tx = pi.tx, tz = pi.tz;

      if (pi.intercepted) {
        var defStatI = ensureSideStat(state, foeSide);
        if (defStatI) defStatI.cruiseIntercepted++;
        state.fxEvents.push({
          kind: 'AEGIS_INTERCEPT',
          x1: pi.interceptX, z1: pi.interceptZ,
          x2: (pi.x1 + tx) * 0.5, z2: (pi.z1 + tz) * 0.5,
          bornAt: Date.now()
        });
        return {
          ok: true,
          intercepted: true,
          interceptorCallsign: pi.interceptorCallsign,
          hits: [],
          reconAdded: false,
          impactX: pi.interceptX,
          impactZ: pi.interceptZ
        };
      }

      if (pi.dogfight) {
        var attStatD = ensureSideStat(state, attackerSide);
        var foeStatD = ensureSideStat(state, foeSide);
        if (attStatD) attStatD.dogfights++;
        if (foeStatD) foeStatD.dogfights++;
      }

      var reconAdded = false;
      if (wpn && wpn.reconRadius > 0) {
        var vAtt = attacker ? BB.getVariant(attacker.variantId) : {};
        state.intel[attackerSide].reconZones.push({
          x: tx, z: tz,
          radius: wpn.reconRadius + (vAtt.airReconBonus || 0),
          turn: state.turn,
          isSatellite: false
        });
        reconAdded = true;
      }

      if (pi.weaponId === 'CRUISE_MISSILE' && attacker) {
        BB.Sensors.emitIncomingMissileBearing(state, attacker, tx, tz);
      }

      var hitRadius = (wpn && wpn.overIslands) ? 2.4 : 2.0;
      var hits = [];
      var foeKeys = Object.keys(state.ships);
      var attSideStat = ensureSideStat(state, attackerSide);
      var foeSideStat = ensureSideStat(state, foeSide);
      var attShipStat = attacker ? ensureShipStat(state, attacker) : null;
      var cat = statCategoryForWeapon(pi.weaponId);

      for (var e = 0; e < foeKeys.length; e++) {
        var target = state.ships[foeKeys[e]];
        if (target.side !== foeSide || target.sunk) continue;
        if (target.submerged && (!wpn || !wpn.antiSub)) continue;

        var cosT = Math.cos(target.heading), sinT = Math.sin(target.heading);
        var dxT = tx - target.x, dzT = tz - target.z;
        var relX = dxT * cosT + dzT * sinT;
        var relZ = -dxT * sinT + dzT * cosT;
        var halfLenHit = target.length * 0.50 + hitRadius;
        var halfBeamHit = Math.max((target.beam || 2.0) * 0.65, 2.2) + hitRadius;
        if (Math.abs(relX) <= halfLenHit && Math.abs(relZ) <= halfBeamHit) {
          var fracFromBow = BB.clamp(0.5 - (relX / Math.max(1.0, target.length)), 0.0, 0.999);
          var secIdx = Math.floor(fracFromBow * target.sections.length);
          var rawDmg = Math.round((wpn ? wpn.sectionDamage : 40) * (pi.aegisDmgMul !== undefined ? pi.aegisDmgMul : 1.0));
          if (BB.MapGenerator.getWeatherAt(state.map, tx, tz) === BB.WEATHER.STORM && wpn && wpn.tier === BB.WEAPON_TIERS.MID_ARTILLERY) {
            rawDmg = Math.round(rawDmg * 0.85);
          }

          var outcome = BB.Combat.applyHullDamage(target, secIdx, rawDmg, wpn ? wpn.splashFactor : 0.35);
          var actualDmg = 0;
          if (outcome.damages) {
            for (var di = 0; di < outcome.damages.length; di++) actualDmg += outcome.damages[di].dmg;
          }
          if (actualDmg > 0 && state.deadlock) {
            state.deadlock.damageThisRound = (state.deadlock.damageThisRound || 0) + actualDmg;
          }
          var tgtShipStat = ensureShipStat(state, target);
          if (attSideStat) {
            attSideStat.totalDamageDealt += actualDmg;
            attSideStat.weaponDamage[cat] = (attSideStat.weaponDamage[cat] || 0) + actualDmg;
            if (outcome.sunk) attSideStat.shipsSunk++;
          }
          if (foeSideStat) {
            foeSideStat.totalDamageTaken += actualDmg;
            if (outcome.sunk) foeSideStat.shipsLost++;
          }
          if (attShipStat) {
            attShipStat.dmgDealt += actualDmg;
            attShipStat.weaponDamage[cat] = (attShipStat.weaponDamage[cat] || 0) + actualDmg;
            if (outcome.sunk) attShipStat.kills++;
          }
          if (tgtShipStat) tgtShipStat.dmgTaken += actualDmg;

          if (outcome.damages && outcome.damages.length > 0 && !outcome.sunk && !target.submerged) {
            target.fireRevealFor = target.fireRevealFor || {};
            target.fireRevealFor[attackerSide] = state.turn + 1;
          }
          hits.push({
            targetId: target.id,
            callsign: target.callsign,
            x: target.x,
            z: target.z,
            sectionId: target.sections[secIdx].id,
            damage: rawDmg,
            actualDamage: actualDmg,
            sunk: outcome.sunk,
            wasDetected: !!state.intel[attackerSide].visibleShipIds[target.id]
          });
          state.fxEvents.push({
            kind: outcome.sunk ? 'SINK_BLAST' : 'HIT_BLAST',
            x1: target.x, z1: target.z, x2: target.x, z2: target.z,
            bornAt: Date.now()
          });
        }
      }

      if (hits.length > 0) {
        if (attSideStat) attSideStat.shotsHit++;
        if (attShipStat) attShipStat.hits++;
      } else {
        state.fxEvents.push({ kind: 'SPLASH', x1: tx, z1: tz, x2: tx, z2: tz, bornAt: Date.now() });
      }

      return {
        ok: true,
        intercepted: false,
        hits: hits,
        reconAdded: reconAdded,
        impactX: tx,
        impactZ: tz
      };
    },

    checkMineTriggers: function (state, movingShip, path) {
      if (!movingShip || movingShip.sunk || !path || path.length < 2) return null;
      var foeSide = movingShip.side === 'BLUE' ? 'RED' : 'BLUE';

      for (var p = 0; p < path.length - 1; p++) {
        var a = path[p], b = path[p + 1];
        for (var m = 0; m < state.mines.length; m++) {
          var mine = state.mines[m];
          if (mine.side !== foeSide) continue;
          if (distPointToSeg(mine.x, mine.z, a.x, a.z, b.x, b.z) <= mine.triggerRadius) {
            var bx = mine.x, bz = mine.z;
            var symR = (mine.triggerRadius || 4.5) * 1.6;
            // Remove triggered mine AND sympathetically clear any overlapping enemy mines so a ship is never trapped!
            var removedIds = [];
            for (var rm = state.mines.length - 1; rm >= 0; rm--) {
              var candM = state.mines[rm];
              if (candM.id === mine.id || (candM.side === foeSide && BB.dist(candM.x, candM.z, bx, bz) <= symR)) {
                removedIds.push(candM.id);
                state.mines.splice(rm, 1);
              }
            }
            for (var ri = 0; ri < removedIds.length; ri++) {
              if (state.intel && state.intel.BLUE && state.intel.BLUE.visibleMineIds) delete state.intel.BLUE.visibleMineIds[removedIds[ri]];
              if (state.intel && state.intel.RED && state.intel.RED.visibleMineIds) delete state.intel.RED.visibleMineIds[removedIds[ri]];
              if (state.intel && state.intel.BLUE && state.intel.BLUE.knownMineIds) delete state.intel.BLUE.knownMineIds[removedIds[ri]];
              if (state.intel && state.intel.RED && state.intel.RED.knownMineIds) delete state.intel.RED.knownMineIds[removedIds[ri]];
            }

            movingShip.x = bx;
            movingShip.z = bz;
            var out = BB.Combat.applyHullDamage(movingShip, 0, mine.damage, mine.splashFactor);
            var actualDmg = 0;
            if (out.damages) {
              for (var di = 0; di < out.damages.length; di++) actualDmg += out.damages[di].dmg;
            }
            if (actualDmg > 0 && state.deadlock) {
              state.deadlock.damageThisRound = (state.deadlock.damageThisRound || 0) + actualDmg;
            }
            var mAttStat = ensureSideStat(state, foeSide);
            var mVicStat = ensureSideStat(state, movingShip.side);
            var mVicShip = ensureShipStat(state, movingShip);
            var mOwnerShip = (mine.ownerId && state.ships[mine.ownerId]) ? ensureShipStat(state, state.ships[mine.ownerId]) : null;
            if (mAttStat) {
              mAttStat.minesTriggered++;
              mAttStat.totalDamageDealt += actualDmg;
              mAttStat.weaponDamage.mine = (mAttStat.weaponDamage.mine || 0) + actualDmg;
              if (out.sunk) mAttStat.shipsSunk++;
            }
            if (mVicStat) {
              mVicStat.totalDamageTaken += actualDmg;
              if (out.sunk) mVicStat.shipsLost++;
            }
            if (mOwnerShip) {
              mOwnerShip.dmgDealt += actualDmg;
              mOwnerShip.weaponDamage.mine = (mOwnerShip.weaponDamage.mine || 0) + actualDmg;
              if (out.sunk) mOwnerShip.kills++;
            }
            if (mVicShip) mVicShip.dmgTaken += actualDmg;

            if (!out.sunk && !movingShip.submerged) {
              movingShip.fireRevealFor = movingShip.fireRevealFor || {};
              movingShip.fireRevealFor[foeSide] = state.turn + 1;
            }
            state.fxEvents.push({ kind: 'MINE_BLAST', x1: bx, z1: bz, x2: bx, z2: bz, bornAt: Date.now() });
            return {
              triggered: true,
              mineId: mine.id,
              clearedCount: removedIds.length,
              x: bx,
              z: bz,
              damage: mine.damage,
              actualDamage: actualDmg,
              sunk: out.sunk
            };
          }
        }
      }
      return null;
    },

    resolvePendingCapArrival: function (state, pendingCap) {
      if (!state || !pendingCap || pendingCap.committed) {
        return { ok: false, alreadyCommitted: true };
      }
      pendingCap.committed = true;
      var intel = state.intel && state.intel[pendingCap.side];
      if (!intel || !intel.capZones) return { ok: false };
      var found = null;
      for (var i = 0; i < intel.capZones.length; i++) {
        var cz = intel.capZones[i];
        if (cz.id === pendingCap.capZoneId) {
          cz.arrived = true;
          found = cz;
          break;
        }
      }
      return { ok: !!found, capZone: found };
    }
  };
})(window.BB = window.BB || {});
