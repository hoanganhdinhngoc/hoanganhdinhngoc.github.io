(function (WW) {
  'use strict';

  WW.AI = {
    runTurnForAllAI: function (state) {
      for (var i = 0; i < WW.PLAYABLE_IDS.length; i++) {
        var nid = WW.PLAYABLE_IDS[i];
        if (nid === state.playerNationId) continue;
        if (!state.countries[nid].alive) continue;
        WW.AI.runSingleNation(state, nid);
      }
    },

    runSingleNation: function (state, nationId) {
      var c = state.countries[nationId];
      var dp = WW.DIFFICULTY_PARAMS[state.difficulty] || WW.DIFFICULTY_PARAMS.NORMAL;

      // 1. Collect taxes & reset turn flags
      WW.Economy.collectMonthlyTaxes(state, nationId);

      // 2. Diplomacy: maintain allies, occasionally escalate against deep rivals
      WW.AI.handleDiplomacy(state, nationId, dp);

      // 3. Tech Research
      if (state.rng.next() < dp.techPriority) {
        WW.AI.handleResearch(state, nationId, dp);
      }

      // 4. Economy & Construction (City upgrades, Tech centers, Nuclear silos)
      WW.AI.handleEconomyAndBuildings(state, nationId, dp);

      // 5. Recruitment & Carrier equipping
      WW.AI.handleRecruitment(state, nationId, dp);

      // 6. Tactical Unit Combat & Movement + Nuclear Strikes
      WW.AI.handleForces(state, nationId, dp);
    },

    handleDiplomacy: function (state, nationId, dp) {
      // Never attack close allies (score >= 60)
      for (var i = 0; i < WW.PLAYABLE_IDS.length; i++) {
        var other = WW.PLAYABLE_IDS[i];
        if (other === nationId || !state.countries[other].alive) continue;
        var score = WW.Diplomacy.getRelationScore(state, nationId, other);
        if (!WW.Diplomacy.isAtWar(state, nationId, other)) {
          // Only declare war against strong rivals (< -60) depending on aggro & turn
          if (score <= -62 && state.turn >= 2 && state.rng.next() < 0.04 * dp.aggro) {
            WW.Diplomacy.declareWar(state, nationId, other);
          }
        }
      }
    },

    handleResearch: function (state, nationId, dp) {
      var priority = [
        'TAX_REFORM', 'RADAR_INTELLIGENCE', 'SONAR_NETWORK', 'HEAVY_ARTILLERY',
        'INDUSTRIALIZATION', 'AERODYNAMICS', 'ARMORED_BLITZ', 'CRUISE_MISSILES',
        'SUPER_CARRIERS', 'ATOMIC_PHYSICS', 'NUCLEAR_WEAPONS', 'ICBM_GUIDANCE',
        'STRATEGIC_BOMBING', 'METROPOLITAN_PLANNING', 'AIRBORNE_DOCTRINE'
      ];
      for (var i = 0; i < priority.length; i++) {
        var tid = priority[i];
        var check = WW.Economy.canResearchTech(state, nationId, tid);
        if (check.ok) {
          WW.Economy.researchTech(state, nationId, tid);
          break;
        }
      }
    },

    handleEconomyAndBuildings: function (state, nationId, dp) {
      var c = state.countries[nationId];
      // Ensure at least 1 Tech Center when affordable
      if (WW.State.countCountryTechCenters(state, nationId) === 0 && c.money >= 900) {
        var cap = c.capitalCoord;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            var ny = cap.y + dy;
            if (!WW.inBoundsY(ny)) continue;
            var nx = WW.wrapX(cap.x + dx);
            if (WW.Economy.canBuildAt(state, nationId, nx, ny, 'TECH_CENTER').ok) {
              WW.Economy.buildStructure(state, nationId, nx, ny, 'TECH_CENTER');
              dx = 99; dy = 99;
            }
          }
        }
      }

      // Upgrade capital / high-level cities if spare cash
      if (c.money >= 650) {
        var bKeys = Object.keys(state.buildings);
        for (var i = 0; i < bKeys.length; i++) {
          var b = state.buildings[bKeys[i]];
          if (b.owner === nationId && b.type === 'CITY' && b.level < 4) {
            if (WW.Economy.upgradeCity(state, nationId, b.id).ok) break;
          }
        }
      }

      // Hard+ builds Nuclear Silo & arms warheads once unlocked
      if (dp.nukeAllowed && WW.Economy.hasTech(state, nationId, 'NUCLEAR_WEAPONS') && c.money >= 1700) {
        var cap2 = c.capitalCoord;
        for (var dy2 = -2; dy2 <= 2; dy2++) {
          for (var dx2 = -2; dx2 <= 2; dx2++) {
            var ny2 = cap2.y + dy2;
            if (!WW.inBoundsY(ny2)) continue;
            var nx2 = WW.wrapX(cap2.x + dx2);
            if (WW.Economy.canBuildAt(state, nationId, nx2, ny2, 'NUCLEAR_SILO').ok) {
              WW.Economy.buildStructure(state, nationId, nx2, ny2, 'NUCLEAR_SILO');
              dx2 = 99; dy2 = 99;
            }
          }
        }
      }
    },

    handleRecruitment: function (state, nationId, dp) {
      var c = state.countries[nationId];
      if (c.money < 200) return;

      // Equip Carriers with Fighters if deck has space
      var uKeys = Object.keys(state.units);
      for (var u = 0; u < uKeys.length; u++) {
        var unit = state.units[uKeys[u]];
        if (unit.owner === nationId && unit.type === 'CARRIER' && unit.embarkedAircraft.length < unit.aircraftCapacity && c.money >= 600) {
          WW.Combat.equipCarrierAircraft(state, nationId, unit.id, 'FIGHTER');
        }
        if (dp.nukeAllowed && unit.owner === nationId && unit.type === 'SUBMARINE' && unit.nukes === 0 && WW.Economy.hasTech(state, nationId, 'NUCLEAR_WEAPONS') && c.money >= 900) {
          WW.Combat.armNuclearWarhead(state, nationId, 'UNIT', unit.id);
        }
      }

      var bKeys = Object.keys(state.buildings);
      var builtCount = 0;
      for (var i = 0; i < bKeys.length && builtCount < 3; i++) {
        var b = state.buildings[bKeys[i]];
        if (b.owner !== nationId || b.recruitedThisTurn) continue;
        if (b.type === 'BARRACKS') {
          var landPick = c.money > 600 ? 'TANK' : (c.money > 400 ? 'ARTILLERY' : 'INFANTRY');
          if (WW.Economy.recruitUnit(state, nationId, b.id, landPick).ok) builtCount++;
        } else if (b.type === 'HARBOR' && c.money > 550) {
          var seaChoices = ['DESTROYER', 'SUBMARINE', 'CRUISER', 'BATTLESHIP'];
          var seaPick = seaChoices[state.rng.int(0, seaChoices.length - 1)];
          if (WW.Economy.recruitUnit(state, nationId, b.id, seaPick).ok) builtCount++;
        } else if (b.type === 'AIRBASE' && c.money > 600) {
          var airPick = c.money > 900 ? 'BOMBER' : 'FIGHTER';
          if (WW.Economy.recruitUnit(state, nationId, b.id, airPick).ok) builtCount++;
        }
      }
    },

    findNearestHostileTarget: function (state, nationId, x, y, domain) {
      var best = null;
      var bestDist = 9999;

      // Priority 1: Enemy Major Power Capital (if Land capturer) or enemy units
      var uKeys = Object.keys(state.units);
      for (var i = 0; i < uKeys.length; i++) {
        var u = state.units[uKeys[i]];
        if (u.owner === nationId) continue;
        var enemyMajor = state.countries[u.owner];
        if (!enemyMajor || !enemyMajor.playable) continue; // Prefer warring majors over unprovoked neutrals first
        if (!WW.Diplomacy.isAtWar(state, nationId, u.owner)) continue;
        if (WW.UNITS[u.type].stealth && !WW.Combat.isSubmarineVisibleTo(state, u, nationId)) continue;
        var d = WW.gridDist(x, y, u.x, u.y);
        if (d < bestDist) {
          bestDist = d;
          best = { x: u.x, y: u.y };
        }
      }
      if (best) return best;

      // Priority 2: Enemy Major Power Capital
      for (var m = 0; m < WW.PLAYABLE_IDS.length; m++) {
        var eid = WW.PLAYABLE_IDS[m];
        if (eid === nationId || !state.countries[eid].alive) continue;
        if (!WW.Diplomacy.isAtWar(state, nationId, eid)) continue;
        var cap = state.countries[eid].capitalCoord;
        var d2 = WW.gridDist(x, y, cap.x, cap.y);
        if (d2 < bestDist) {
          bestDist = d2;
          best = { x: cap.x, y: cap.y };
        }
      }
      if (best) return best;

      // Priority 3: Opportunistic nearby Neutral Capital if land army idle on Hard+
      if (domain === WW.DOMAIN.LAND) {
        var cKeys = Object.keys(state.countries);
        for (var n = 0; n < cKeys.length; n++) {
          var cid = cKeys[n];
          var nc = state.countries[cid];
          if (!nc.alive || nc.playable) continue;
          var d3 = WW.gridDist(x, y, nc.capitalCoord.x, nc.capitalCoord.y);
          if (d3 < 10 && d3 < bestDist) {
            bestDist = d3;
            best = { x: nc.capitalCoord.x, y: nc.capitalCoord.y };
          }
        }
      }
      return best;
    },

    handleForces: function (state, nationId, dp) {
      // Launch Carrier fighters if enemy nearby
      var uKeys = Object.keys(state.units);
      for (var k = 0; k < uKeys.length; k++) {
        var unit = state.units[uKeys[k]];
        if (!unit || unit.owner !== nationId) continue;

        if (unit.type === 'CARRIER' && unit.embarkedAircraft.length > 0) {
          var targetNear = WW.AI.findNearestHostileTarget(state, nationId, unit.x, unit.y, WW.DOMAIN.AIR);
          if (targetNear && WW.gridDist(unit.x, unit.y, targetNear.x, targetNear.y) <= 8) {
            var af = unit.embarkedAircraft[0];
            var launchDx = Math.sign(WW.wrappedSignedDx(unit.x, targetNear.x));
            var launchDy = Math.sign(targetNear.y - unit.y);
            var lx = WW.wrapX(unit.x + launchDx);
            var ly = unit.y + launchDy;
            if (WW.inBoundsY(ly) && !WW.State.getUnitAt(state, lx, ly)) {
              WW.Combat.launchCarrierAircraft(state, nationId, unit.id, af.id, lx, ly);
            }
          }
        }

        // Nuclear strike on Hard+ if armed submarine/silo finds enemy capital/cluster
        if (dp.nukeAllowed && unit.nukes > 0) {
          var nukeTarget = WW.AI.findNearestHostileTarget(state, nationId, unit.x, unit.y, WW.DOMAIN.AIR);
          if (nukeTarget && WW.gridDist(unit.x, unit.y, nukeTarget.x, nukeTarget.y) <= (WW.UNITS[unit.type].nukeRange || 6)) {
            WW.Combat.launchNuclearStrike(state, nationId, 'UNIT', unit.id, nukeTarget.x, nukeTarget.y);
            continue;
          }
        }

        // Attack immediately if hostile in range
        var targets = WW.Combat.getAttackableTargets(state, unit);
        if (targets.length > 0) {
          targets.sort(function (a, b) {
            var aMajor = (a.unit && state.countries[a.unit.owner].playable) ? 1 : 0;
            var bMajor = (b.unit && state.countries[b.unit.owner].playable) ? 1 : 0;
            return bMajor - aMajor;
          });
          WW.Combat.attackTarget(state, unit.id, targets[0].x, targets[0].y);
        }

        // Move toward nearest hostile objective
        if (!state.units[unit.id] || unit.moveLeft <= 0) continue;
        var def = WW.UNITS[unit.type];
        var goal = WW.AI.findNearestHostileTarget(state, nationId, unit.x, unit.y, def.domain);
        if (goal) {
          var reach = WW.Combat.getReachableTiles(state, unit);
          var rKeys = Object.keys(reach);
          var bestStep = null;
          var bestScore = WW.gridDist(unit.x, unit.y, goal.x, goal.y);
          for (var r = 0; r < rKeys.length; r++) {
            var cell = reach[rKeys[r]];
            var d = WW.gridDist(cell.x, cell.y, goal.x, goal.y);
            if (d < bestScore) {
              bestScore = d;
              bestStep = cell;
            }
          }
          if (bestStep) {
            WW.Combat.moveUnit(state, unit.id, bestStep.x, bestStep.y);
            // Try attack after moving!
            if (state.units[unit.id] && !state.units[unit.id].hasAttacked) {
              var postTargets = WW.Combat.getAttackableTargets(state, state.units[unit.id]);
              if (postTargets.length > 0) {
                WW.Combat.attackTarget(state, unit.id, postTargets[0].x, postTargets[0].y);
              }
            }
          }
        }
      }
    }
  };
})(window.WW = window.WW || {});
