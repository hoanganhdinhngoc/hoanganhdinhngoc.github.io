(function (BB) {
  'use strict';

  function distPointToSeg(px, pz, ax, az, bx, bz) {
    var abx = bx - ax, abz = bz - az;
    var len2 = abx * abx + abz * abz;
    if (len2 < 1e-6) return Math.hypot(px - ax, pz - az);
    var t = BB.clamp(((px - ax) * abx + (pz - az) * abz) / len2, 0, 1);
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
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

      if (wpn.isMine && BB.MapGenerator.isLand(state.map, tx, tz)) {
        return { ok: false, reason: 'MINE_NEEDS_WATER' };
      }

      if (wpn.losBlocked) {
        var los = BB.MapGenerator.checkLoS(state.map, attacker.x, attacker.z, tx, tz, BB.LOS_BLOCK_HEIGHT);
        if (!los.clear) {
          return { ok: false, reason: 'ISLAND_BLOCKED', los: los };
        }
      }

      return { ok: true, dist: d, maxRange: effR };
    },

    fireWeapon: function (state, attackerId, weaponId, tx, tz) {
      var attacker = state.ships[attackerId];
      var check = BB.Combat.validateShot(state, attacker, weaponId, tx, tz);
      if (!check.ok) return check;

      var wpn = BB.WEAPONS[weaponId];
      var wState = attacker.weaponStates && attacker.weaponStates[weaponId];
      if (wState) {
        if (wState.ammo > 0) wState.ammo--;
        if (wpn.cooldown > 0) wState.cooldown = wpn.cooldown;
      }

      attacker.hasFired = true;
      var aimAng = Math.atan2(tz - attacker.z, tx - attacker.x);
      if (wpn.turreted) {
        attacker.turretYaw = aimAng;
        attacker.turretAimTargetYaw = aimAng;
      }

      var foeSide = attacker.side === 'BLUE' ? 'RED' : 'BLUE';
      var projKind = wpn.projectileKind || 'SHELL';
      var isUnder = projKind === 'TORPEDO' || projKind === 'MINE';
      var isAir = projKind === 'MISSILE' || projKind === 'AIR_STRIKE' || projKind === 'AIR_CAP';
      var durationMs = projKind === 'AIR_STRIKE' ? 7600 :
        (projKind === 'AIR_CAP' ? 4400 :
        (projKind === 'TORPEDO' ? 3400 :
        (projKind === 'MISSILE' ? 2800 : 1800)));

      var result = {
        ok: true,
        weaponId: weaponId,
        tx: tx,
        tz: tz,
        hits: [],
        intercepted: false,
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
          salvoCount: weaponId === 'HEAVY_BROADSIDE' ? 3 : (weaponId === 'NAVAL_CANNON' ? 2 : 1)
        }
      };

      // 1. Submarine Covert Sea Mine Deployment
      if (wpn.isMine) {
        var mineId = 'MINE-' + state.nextMineSeq++;
        var mine = {
          id: mineId,
          side: attacker.side,
          x: tx,
          z: tz,
          triggerRadius: wpn.triggerRadius || 2.5,
          damage: wpn.sectionDamage,
          splashFactor: wpn.splashFactor,
          turnPlaced: state.turn
        };
        state.mines.push(mine);
        result.mineLaid = mine;
        return result;
      }

      // 2. Carrier Combat Air Patrol (CAP Fighter Squadron)
      if (wpn.isCap) {
        var capZone = {
          id: 'CAP-' + attacker.id + '-' + state.turn + '-' + state.intel[attacker.side].capZones.length,
          side: attacker.side,
          carrierId: attacker.id,
          x: tx,
          z: tz,
          radius: wpn.patrolRadius || 18,
          turn: state.turn,
          isCap: true
        };
        state.intel[attacker.side].capZones.push(capZone);
        result.capDeployed = true;
        result.capZone = capZone;
        result.trajectoryMeta.capZoneId = capZone.id;
        result.trajectoryMeta.patrolRadius = capZone.radius;
        return result;
      }

      // 3. Carrier Air-to-Air Dogfight vs opposing Fighter CAP
      var aegisDmgMul = 1.0;
      if (weaponId === 'CARRIER_AIR') {
        var foeCaps = (state.intel[foeSide] && state.intel[foeSide].capZones) || [];
        for (var ci = 0; ci < foeCaps.length; ci++) {
          var fCap = foeCaps[ci];
          var capSegD = distPointToSeg(fCap.x, fCap.z, attacker.x, attacker.z, tx, tz);
          if (capSegD <= (fCap.radius || 18) + 4) {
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
                result.intercepted = true;
                result.interceptorCallsign = aegisShip.callsign;
                result.trajectoryMeta.intercepted = true;
                result.trajectoryMeta.interceptX = aegisShip.x;
                result.trajectoryMeta.interceptZ = aegisShip.z;
                state.fxEvents.push({
                  kind: 'AEGIS_INTERCEPT',
                  x1: aegisShip.x, z1: aegisShip.z,
                  x2: (attacker.x + tx) * 0.5, z2: (attacker.z + tz) * 0.5,
                  bornAt: Date.now()
                });
                return result;
              }
            } else if (weaponId === 'CARRIER_AIR') {
              aegisDmgMul *= 0.45;
              result.interceptorCallsign = aegisShip.callsign;
            }
          }
        }
      }

      // 5. Line FX Event
      state.fxEvents.push({
        kind: projKind,
        x1: attacker.x, z1: attacker.z,
        x2: tx, z2: tz,
        color: wpn.color,
        bornAt: Date.now()
      });

      // 6. Carrier Air Strike Recon Reveal
      if (wpn.reconRadius > 0) {
        var vAtt = BB.getVariant(attacker.variantId);
        state.intel[attacker.side].reconZones.push({
          x: tx, z: tz,
          radius: wpn.reconRadius + (vAtt.airReconBonus || 0),
          turn: state.turn,
          isSatellite: false
        });
        result.reconAdded = true;
      }

      // 7. Map-Wide Cruise Missile Incoming Bearing Clue
      if (weaponId === 'CRUISE_MISSILE') {
        BB.Sensors.emitIncomingMissileBearing(state, attacker, tx, tz);
      }

      // 8. Impact & Compartment Damage Calculation
      var hitRadius = wpn.overIslands ? 2.6 : 2.1;
      var foeKeys = Object.keys(state.ships);
      for (var e = 0; e < foeKeys.length; e++) {
        var target = state.ships[foeKeys[e]];
        if (target.side !== foeSide || target.sunk) continue;
        if (target.submerged && !wpn.antiSub) continue;

        var dt = BB.dist(target.x, target.z, tx, tz);
        if (dt <= hitRadius + target.length * 0.45) {
          var relX = (tx - target.x) * Math.cos(target.heading) + (tz - target.z) * Math.sin(target.heading);
          var fracFromBow = BB.clamp(0.5 - (relX / Math.max(1.0, target.length)), 0.0, 0.999);
          var secIdx = Math.floor(fracFromBow * target.sections.length);
          var rawDmg = Math.round(wpn.sectionDamage * aegisDmgMul);
          if (BB.MapGenerator.getWeatherAt(state.map, tx, tz) === BB.WEATHER.STORM && wpn.tier === BB.WEAPON_TIERS.MID_ARTILLERY) {
            rawDmg = Math.round(rawDmg * 0.85);
          }

          var outcome = BB.Combat.applyHullDamage(target, secIdx, rawDmg, wpn.splashFactor);
          result.hits.push({
            targetId: target.id,
            callsign: target.callsign,
            sectionId: target.sections[secIdx].id,
            damage: rawDmg,
            sunk: outcome.sunk,
            wasDetected: !!state.intel[attacker.side].visibleShipIds[target.id]
          });
          state.fxEvents.push({
            kind: outcome.sunk ? 'SINK_BLAST' : 'HIT_BLAST',
            x1: target.x, z1: target.z, x2: target.x, z2: target.z,
            bornAt: Date.now()
          });
        }
      }

      if (result.hits.length === 0) {
        state.fxEvents.push({ kind: 'SPLASH', x1: tx, z1: tz, x2: tx, z2: tz, bornAt: Date.now() });
      }
      return result;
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
            movingShip.x = mine.x;
            movingShip.z = mine.z;
            state.mines.splice(m, 1);
            var out = BB.Combat.applyHullDamage(movingShip, 0, mine.damage, mine.splashFactor);
            state.fxEvents.push({ kind: 'MINE_BLAST', x1: mine.x, z1: mine.z, x2: mine.x, z2: mine.z, bornAt: Date.now() });
            return {
              triggered: true,
              mineId: mine.id,
              x: mine.x,
              z: mine.z,
              damage: mine.damage,
              sunk: out.sunk
            };
          }
        }
      }
      return null;
    }
  };
})(window.BB = window.BB || {});
