(function (WW) {
  'use strict';

  WW.Economy = {
    hasTech: function (state, nationId, techId) {
      var c = state.countries[nationId];
      return !!(c && c.techs && c.techs.indexOf(techId) !== -1);
    },

    getTaxMultiplier: function (state, nationId) {
      var mult = 1.0;
      if (WW.Economy.hasTech(state, nationId, 'TAX_REFORM')) mult += 0.15;
      if (WW.Economy.hasTech(state, nationId, 'INDUSTRIALIZATION')) mult += 0.25;
      if (WW.Economy.hasTech(state, nationId, 'METROPOLITAN_PLANNING')) mult += 0.35;
      // AI difficulty scaling
      if (nationId !== state.playerNationId) {
        var dp = WW.DIFFICULTY_PARAMS[state.difficulty] || WW.DIFFICULTY_PARAMS.NORMAL;
        mult *= dp.incomeMult;
      }
      return mult;
    },

    getBuildCostMultiplier: function (state, nationId) {
      return WW.Economy.hasTech(state, nationId, 'INDUSTRIALIZATION') ? 0.90 : 1.0;
    },

    getTechDiscountRatio: function (state, nationId) {
      var centers = WW.State.countCountryTechCenters(state, nationId);
      return Math.min(0.30, centers * 0.10);
    },

    getCityMonthlyIncome: function (state, bldg) {
      if (bldg.type === 'HARBOR') {
        return WW.BUILDINGS.HARBOR.baseIncome;
      }
      if (bldg.type !== 'CITY') return 0;
      var def = WW.BUILDINGS.CITY;
      var taxMult = WW.Economy.getTaxMultiplier(state, bldg.owner);
      var popFactor = Math.max(0.4, (bldg.population || def.basePop) / 100);
      var levelMult = 1 + (bldg.level - 1) * 0.45;
      return Math.round(def.baseIncome * popFactor * levelMult * taxMult);
    },

    recalcCountryBudget: function (state, nationId) {
      var c = state.countries[nationId];
      if (!c || !c.alive) return { tax: 0, upkeep: 0, net: 0 };

      var tax = 0;
      var upkeep = 0;
      var bKeys = Object.keys(state.buildings);
      for (var i = 0; i < bKeys.length; i++) {
        var b = state.buildings[bKeys[i]];
        if (b.owner !== nationId) continue;
        tax += WW.Economy.getCityMonthlyIncome(state, b);
        var bDef = WW.BUILDINGS[b.type];
        if (bDef && bDef.upkeep) upkeep += bDef.upkeep;
      }

      var uKeys = Object.keys(state.units);
      for (var j = 0; j < uKeys.length; j++) {
        var u = state.units[uKeys[j]];
        if (u.owner !== nationId) continue;
        var uDef = WW.UNITS[u.type];
        if (uDef && uDef.upkeep) upkeep += uDef.upkeep;
        if (u.embarkedAircraft) {
          for (var k = 0; k < u.embarkedAircraft.length; k++) {
            var acDef = WW.UNITS[u.embarkedAircraft[k].type];
            if (acDef) upkeep += Math.round(acDef.upkeep * 0.5);
          }
        }
      }

      c.lastIncome = tax;
      c.lastUpkeep = upkeep;
      return { tax: tax, upkeep: upkeep, net: tax - upkeep };
    },

    collectMonthlyTaxes: function (state, nationId) {
      var c = state.countries[nationId];
      if (!c || !c.alive) return;
      var growthBoost = WW.Economy.hasTech(state, nationId, 'METROPOLITAN_PLANNING') ? 2 : 1;

      // Natural slight city population growth each month
      var bKeys = Object.keys(state.buildings);
      for (var i = 0; i < bKeys.length; i++) {
        var b = state.buildings[bKeys[i]];
        if (b.owner === nationId && b.type === 'CITY') {
          b.population = Math.min(999, (b.population || 85) + growthBoost);
          b.hp = Math.min(b.maxHp, b.hp + 10);
        }
        if (b.owner === nationId) {
          b.recruitedThisTurn = false;
        }
      }

      var budget = WW.Economy.recalcCountryBudget(state, nationId);
      c.money = Math.max(0, c.money + budget.net);
    },

    canBuildAt: function (state, nationId, x, y, buildingType) {
      var wx = WW.wrapX(x);
      if (!WW.inBoundsY(y)) return { ok: false, reason: 'OUT_OF_BOUNDS' };
      var tile = state.tiles[y * WW.GRID_W + wx];
      if (!tile.isLand) return { ok: false, reason: 'NOT_LAND' };
      if (tile.owner !== nationId) return { ok: false, reason: 'NOT_OWNED' };
      if (WW.State.getBuildingAt(state, wx, y)) return { ok: false, reason: 'OCCUPIED' };

      var def = WW.BUILDINGS[buildingType];
      if (!def) return { ok: false, reason: 'UNKNOWN_TYPE' };
      if (def.requiresCoastal && !tile.isCoastal) return { ok: false, reason: 'NEEDS_COAST' };
      if (def.requiresTech && !WW.Economy.hasTech(state, nationId, def.requiresTech)) {
        return { ok: false, reason: 'NEEDS_TECH' };
      }

      var cost = Math.round(def.cost * WW.Economy.getBuildCostMultiplier(state, nationId));
      var c = state.countries[nationId];
      if (!c || c.money < cost) return { ok: false, reason: 'NO_FUNDS', cost: cost };
      return { ok: true, cost: cost };
    },

    buildStructure: function (state, nationId, x, y, buildingType) {
      var check = WW.Economy.canBuildAt(state, nationId, x, y, buildingType);
      if (!check.ok) return check;
      var c = state.countries[nationId];
      c.money -= check.cost;
      var bldg = WW.State.createBuilding(state, buildingType, nationId, x, y, null, false, 1);
      state.dirty.buildings = true;
      WW.Economy.recalcCountryBudget(state, nationId);
      WW.State.addLog(state, 'log_city_built', {
        nat: WW.i18n.t('nation_' + nationId),
        bldg: WW.i18n.t('bldg_' + buildingType),
        coord: WW.tileCoordLabel(x, y)
      }, 'econ');
      return { ok: true, building: bldg };
    },

    getCityUpgradeCost: function (state, building) {
      if (!building || building.type !== 'CITY') return null;
      var def = WW.BUILDINGS.CITY;
      if (building.level >= def.maxLevel) return null;
      var base = def.upgradeCosts[building.level];
      return Math.round(base * WW.Economy.getBuildCostMultiplier(state, building.owner));
    },

    upgradeCity: function (state, nationId, buildingId) {
      var b = state.buildings[buildingId];
      if (!b || b.owner !== nationId || b.type !== 'CITY') return { ok: false };
      var cost = WW.Economy.getCityUpgradeCost(state, b);
      if (cost === null) return { ok: false, reason: 'MAX_LEVEL' };
      var c = state.countries[nationId];
      if (c.money < cost) return { ok: false, reason: 'NO_FUNDS' };
      c.money -= cost;
      b.level += 1;
      b.population = Math.min(999, (b.population || 90) + 55);
      b.maxHp += 40;
      b.hp = Math.min(b.maxHp, b.hp + 50);
      state.dirty.buildings = true;
      WW.Economy.recalcCountryBudget(state, nationId);
      WW.State.addLog(state, 'log_city_upgraded', {
        nat: WW.i18n.t('nation_' + nationId),
        city: b.name,
        lvl: b.level
      }, 'econ');
      return { ok: true, building: b };
    },

    getTechCost: function (state, nationId, techId) {
      var tech = WW.TECHS[techId];
      if (!tech) return 99999;
      var disc = WW.Economy.getTechDiscountRatio(state, nationId);
      return Math.round(tech.cost * (1 - disc));
    },

    canResearchTech: function (state, nationId, techId) {
      var c = state.countries[nationId];
      var tech = WW.TECHS[techId];
      if (!c || !tech) return { ok: false, reason: 'INVALID' };
      if (c.techs.indexOf(techId) !== -1) return { ok: false, reason: 'OWNED' };
      for (var i = 0; i < tech.prereqs.length; i++) {
        if (c.techs.indexOf(tech.prereqs[i]) === -1) {
          return { ok: false, reason: 'PREREQ' };
        }
      }
      if (tech.requiresTechCenter && WW.State.countCountryTechCenters(state, nationId) < 1) {
        return { ok: false, reason: 'NEEDS_TECH_CENTER' };
      }
      var cost = WW.Economy.getTechCost(state, nationId, techId);
      if (c.money < cost) return { ok: false, reason: 'NO_FUNDS', cost: cost };
      return { ok: true, cost: cost };
    },

    researchTech: function (state, nationId, techId) {
      var check = WW.Economy.canResearchTech(state, nationId, techId);
      if (!check.ok) return check;
      var c = state.countries[nationId];
      c.money -= check.cost;
      c.techs.push(techId);

      // Apply retroactive upgrades to existing units!
      var uKeys = Object.keys(state.units);
      for (var i = 0; i < uKeys.length; i++) {
        var u = state.units[uKeys[i]];
        if (u.owner !== nationId) continue;
        var def = WW.UNITS[u.type];
        if (techId === 'SUPER_CARRIERS' && def.domain === WW.DOMAIN.SEA) {
          u.maxHp = Math.round(u.maxHp * 1.15);
          u.hp = Math.min(u.maxHp, u.hp + 25);
          if (u.type === 'CARRIER') u.aircraftCapacity += 2;
        }
        if (techId === 'ARMORED_BLITZ' && u.type === 'TANK') {
          u.maxHp = Math.round(u.maxHp * 1.25);
          u.hp = Math.min(u.maxHp, u.hp + 30);
          u.maxMove += 1;
          u.moveLeft += 1;
        }
        if (techId === 'AERODYNAMICS' && def.domain === WW.DOMAIN.AIR) {
          u.maxMove += 2;
          u.moveLeft += 2;
        }
        if (techId === 'AIRBORNE_DOCTRINE' && u.type === 'TRANSPORT_PLANE') {
          u.maxMove += 2;
          u.moveLeft += 2;
        }
      }

      WW.Economy.recalcCountryBudget(state, nationId);
      WW.State.addLog(state, 'log_tech_done', {
        nat: WW.i18n.t('nation_' + nationId),
        tech: WW.i18n.t('tech_' + techId)
      }, 'tech');
      return { ok: true };
    },

    recruitUnit: function (state, nationId, buildingId, unitType) {
      var b = state.buildings[buildingId];
      var c = state.countries[nationId];
      var uDef = WW.UNITS[unitType];
      if (!b || !c || !uDef || b.owner !== nationId) return { ok: false };
      if (b.recruitedThisTurn) return { ok: false, reason: 'ALREADY_RECRUITED' };
      var bDef = WW.BUILDINGS[b.type];
      if (!bDef || bDef.recruits.indexOf(unitType) === -1) return { ok: false, reason: 'WRONG_FACILITY' };
      if (c.money < uDef.cost) return { ok: false, reason: 'NO_FUNDS' };

      // Find spawn tile (if naval, must be adjacent ocean tile; otherwise building tile or adjacent land)
      var spawnTile = null;
      if (uDef.domain === WW.DOMAIN.SEA) {
        var dirs = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]];
        for (var d = 0; d < dirs.length; d++) {
          var ny = b.y + dirs[d][1];
          if (!WW.inBoundsY(ny)) continue;
          var nx = WW.wrapX(b.x + dirs[d][0]);
          var t = state.tiles[ny * WW.GRID_W + nx];
          if (!t.isLand && !WW.State.getUnitAt(state, nx, ny)) {
            spawnTile = t;
            break;
          }
        }
      } else {
        // Check building tile first, then adjacent land
        if (!WW.State.getUnitAt(state, b.x, b.y)) {
          spawnTile = state.tiles[b.y * WW.GRID_W + b.x];
        } else {
          var lDirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
          for (var ld = 0; ld < lDirs.length; ld++) {
            var ny2 = b.y + lDirs[ld][1];
            if (!WW.inBoundsY(ny2)) continue;
            var nx2 = WW.wrapX(b.x + lDirs[ld][0]);
            var t2 = state.tiles[ny2 * WW.GRID_W + nx2];
            if (t2.isLand && !WW.State.getUnitAt(state, nx2, ny2)) {
              spawnTile = t2;
              break;
            }
          }
        }
      }

      if (!spawnTile) return { ok: false, reason: 'NO_SPACE' };
      c.money -= uDef.cost;
      b.recruitedThisTurn = true;
      var unit = WW.State.createUnit(state, unitType, nationId, spawnTile.x, spawnTile.y);
      c.stats.unitsBuilt += 1;
      state.dirty.units = true;
      WW.Economy.recalcCountryBudget(state, nationId);
      return { ok: true, unit: unit };
    }
  };
})(window.WW = window.WW || {});
