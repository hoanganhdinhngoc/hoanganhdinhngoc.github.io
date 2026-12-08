(function (WW) {
  'use strict';

  var SAVE_KEY = 'ww_autosave_v3';

  function nextId(state, prefix) {
    state.nextEntityId = (state.nextEntityId || 100) + 1;
    return prefix + '_' + state.nextEntityId;
  }

  function getBuildingAt(state, x, y) {
    var keys = Object.keys(state.buildings);
    var wx = WW.wrapX(x);
    for (var i = 0; i < keys.length; i++) {
      var b = state.buildings[keys[i]];
      if (b.x === wx && b.y === y) return b;
    }
    return null;
  }

  function getUnitAt(state, x, y, domainFilter) {
    var keys = Object.keys(state.units);
    var wx = WW.wrapX(x);
    for (var i = 0; i < keys.length; i++) {
      var u = state.units[keys[i]];
      if (u.x === wx && u.y === y) {
        if (!domainFilter) return u;
        var def = WW.UNITS[u.type];
        if (def && def.domain === domainFilter) return u;
      }
    }
    return null;
  }

  function getUnitsAt(state, x, y) {
    var keys = Object.keys(state.units);
    var wx = WW.wrapX(x);
    var out = [];
    for (var i = 0; i < keys.length; i++) {
      var u = state.units[keys[i]];
      if (u.x === wx && u.y === y) out.push(u);
    }
    return out;
  }

  function findOpenOwnedLandNear(state, ownerId, cx, cy, allowOccupiedBuilding) {
    var best = null;
    var bestDist = 9999;
    for (var i = 0; i < state.tiles.length; i++) {
      var t = state.tiles[i];
      if (!t.isLand || t.owner !== ownerId) continue;
      if (!allowOccupiedBuilding && getBuildingAt(state, t.x, t.y)) continue;
      var d = WW.gridDist(cx, cy, t.x, t.y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  function findCoastalOwnedNear(state, ownerId, cx, cy) {
    var best = null;
    var bestDist = 9999;
    for (var i = 0; i < state.tiles.length; i++) {
      var t = state.tiles[i];
      if (!t.isLand || t.owner !== ownerId || !t.isCoastal) continue;
      if (getBuildingAt(state, t.x, t.y)) continue;
      var d = WW.gridDist(cx, cy, t.x, t.y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (best) return best;
    // Fallback: allow sharing a coastal non-capital tile or capital if tiny island
    for (var j = 0; j < state.tiles.length; j++) {
      var t2 = state.tiles[j];
      if (t2.isLand && t2.owner === ownerId && t2.isCoastal) return t2;
    }
    return null;
  }

  function findNearbyOpenTileForUnit(state, cx, cy, isSea, preferSpaced) {
    var best = null;
    var bestScore = 9999;
    for (var r = (preferSpaced ? 2 : 0); r <= 14; r++) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          var ny = cy + dy;
          if (!WW.inBoundsY(ny)) continue;
          var nx = WW.wrapX(cx + dx);
          var t = state.tiles[ny * WW.GRID_W + nx];
          if (isSea && t.isLand) continue;
          if (!isSea && !t.isLand) continue;
          if (getUnitAt(state, nx, ny)) continue;
          var hasBldg = !!getBuildingAt(state, nx, ny);
          var score = WW.gridDist(cx, cy, nx, ny) + (preferSpaced && hasBldg ? 4 : 0);
          if (preferSpaced) {
            var uKeys = Object.keys(state.units);
            for (var k = 0; k < uKeys.length; k++) {
              var ou = state.units[uKeys[k]];
              if (WW.gridDist(nx, ny, ou.x, ou.y) <= 2) {
                score += 3.5;
                break;
              }
            }
          }
          if (score < bestScore) {
            bestScore = score;
            best = t;
          }
        }
      }
      if (best && (!preferSpaced || bestScore < r + 2.8)) return best;
    }
    return best;
  }

  function createBuilding(state, type, ownerId, x, y, name, isCapital, level) {
    var def = WW.BUILDINGS[type];
    var id = nextId(state, 'b');
    var lvl = level || 1;
    var maxHp = isCapital ? def.capitalMaxHp : def.maxHp;
    var pop = 0;
    if (type === 'CITY') {
      pop = isCapital ? def.capitalPop : Math.round(def.basePop * (1 + (lvl - 1) * 0.45));
    }
    var bldg = {
      id: id,
      type: type,
      owner: ownerId,
      x: WW.wrapX(x),
      y: y,
      name: name || WW.i18n.t('bldg_' + type),
      isCapital: !!isCapital,
      level: lvl,
      population: pop,
      hp: maxHp,
      maxHp: maxHp,
      nukes: 0,
      recruitedThisTurn: false
    };
    state.buildings[id] = bldg;
    return bldg;
  }

  function createUnit(state, type, ownerId, x, y) {
    var def = WW.UNITS[type];
    var id = nextId(state, 'u');
    var cap = def.carrierSlots || 0;
    var country = state.countries[ownerId];
    var maxHp = def.maxHp;
    var move = def.move;
    if (country && country.techs) {
      if (type === 'TANK' && country.techs.indexOf('ARMORED_BLITZ') !== -1) {
        maxHp = Math.round(maxHp * 1.25);
        move += 2;
      }
      if (def.domain === WW.DOMAIN.SEA && country.techs.indexOf('SUPER_CARRIERS') !== -1) {
        maxHp = Math.round(maxHp * 1.15);
        if (type === 'CARRIER') cap += 2;
      }
      if (def.domain === WW.DOMAIN.AIR && country.techs.indexOf('AERODYNAMICS') !== -1) {
        move += 3;
      }
      if (type === 'TRANSPORT_PLANE' && country.techs.indexOf('AIRBORNE_DOCTRINE') !== -1) {
        move += 3;
      }
    }

    var defaultHeading = (ownerId === 'CHN' || ownerId === 'RUS') ? Math.PI : 0.35;
    var unit = {
      id: id,
      type: type,
      owner: ownerId,
      x: WW.wrapX(x),
      y: y,
      heading: defaultHeading,
      hp: maxHp,
      maxHp: maxHp,
      moveLeft: move,
      maxMove: move,
      hasAttacked: false,
      embarked: false,
      stealthed: !!def.stealth,
      revealedTurns: 0,
      nukes: 0,
      cruiseCooldown: 0,
      aircraftCapacity: cap,
      embarkedAircraft: [],
      cargoUnit: null
    };
    state.units[id] = unit;
    return unit;
  }

  WW.State = {
    createNewGame: function (options) {
      var opts = options || {};
      var playerNationId = opts.playerNationId || 'USA';
      var difficulty = opts.difficulty || WW.DIFFICULTY.NORMAL;
      var startMode = opts.startMode || WW.START_MODE.FLASHPOINT;
      var seed = opts.seed || (Date.now() & 0x7FFFFFFF) || 19200101;

      var tiles = WW.MapGenerator.generateTiles();
      var state = {
        version: WW.VERSION,
        seed: seed,
        rng: WW.RNG.create(seed),
        turn: 1,
        year: WW.START_YEAR,
        month: WW.START_MONTH,
        playerNationId: playerNationId,
        difficulty: difficulty,
        startMode: startMode,
        status: 'PLAYING',
        winnerId: null,
        nextEntityId: 100,
        tiles: tiles,
        countries: {},
        diplomacy: {},
        buildings: {},
        units: {},
        combatLog: [],
        statsHistory: [],
        activeEffects: [],
        dirty: {
          terrain: true,
          borders: true,
          buildings: true,
          units: true
        }
      };

      // Initialize all country entries & place capitals
      var nationKeys = Object.keys(WW.NATIONS);
      for (var i = 0; i < nationKeys.length; i++) {
        var nid = nationKeys[i];
        var nat = WW.NATIONS[nid];

        // Find exact capital tile
        var capTile = null;
        for (var ti = 0; ti < tiles.length; ti++) {
          if (tiles[ti].owner === nid && tiles[ti].isCapital) {
            capTile = tiles[ti];
            break;
          }
        }

        state.countries[nid] = {
          id: nid,
          playable: !!nat.playable,
          alive: true,
          capitalCoord: capTile ? { x: capTile.x, y: capTile.y } : { x: 0, y: 0 },
          money: nat.playable ? nat.startMoney : 400,
          lastIncome: 0,
          lastUpkeep: 0,
          techs: [],
          stats: {
            unitsBuilt: 0,
            unitsLost: 0,
            enemiesDestroyed: 0,
            nukesLaunched: 0,
            citiesCaptured: 0
          }
        };

        if (capTile) {
          createBuilding(state, 'CITY', nid, capTile.x, capTile.y, nat.capital.name, true, nat.playable ? 2 : 1);
        }

        // Playable Major Powers: secondary cities, military bases, starting forces
        if (nat.playable && capTile) {
          if (nat.cities) {
            for (var c = 0; c < nat.cities.length; c++) {
              var cInfo = nat.cities[c];
              var pos = WW.lonLatToGrid(cInfo.lon, cInfo.lat);
              var cTile = tiles[pos.y * WW.GRID_W + pos.x];
              if (!cTile.isLand || cTile.owner !== nid || getBuildingAt(state, cTile.x, cTile.y)) {
                cTile = findOpenOwnedLandNear(state, nid, pos.x, pos.y, false);
              }
              if (cTile) {
                createBuilding(state, 'CITY', nid, cTile.x, cTile.y, cInfo.name, false, cInfo.level || 1);
              }
            }
          }

          // Barracks + Airbase cleanly spaced
          var brkTile = findOpenOwnedLandNear(state, nid, capTile.x + 2, capTile.y + 1, false);
          if (brkTile) createBuilding(state, 'BARRACKS', nid, brkTile.x, brkTile.y, WW.i18n.t('bldg_BARRACKS'), false, 1);

          var airTile = findOpenOwnedLandNear(state, nid, capTile.x - 2, capTile.y - 1, false);
          if (airTile) createBuilding(state, 'AIRBASE', nid, airTile.x, airTile.y, WW.i18n.t('bldg_AIRBASE'), false, 1);

          // Coastal Harbor
          var hrbTile = findCoastalOwnedNear(state, nid, capTile.x, capTile.y);
          if (hrbTile && !getBuildingAt(state, hrbTile.x, hrbTile.y)) {
            createBuilding(state, 'HARBOR', nid, hrbTile.x, hrbTile.y, WW.i18n.t('bldg_HARBOR'), false, 1);
          }

          // Starting Land & Air units (spaced apart so 3D models never crowd or clip)
          var landSpawns = ['INFANTRY', 'INFANTRY', 'TANK', 'ARTILLERY', 'MOBILE_MISSILE', 'FIGHTER', 'TRANSPORT_PLANE'];
          for (var u = 0; u < landSpawns.length; u++) {
            var spTile = findNearbyOpenTileForUnit(state, capTile.x, capTile.y, false, true);
            if (spTile) createUnit(state, landSpawns[u], nid, spTile.x, spTile.y);
          }

          // Starting Naval Fleet near Harbor (Carrier w/ Fighter, Destroyer, Battleship, Submarine)
          var seaAnchor = hrbTile || capTile;
          var seaTile0 = WW.MapGenerator.getAdjacentOceanTile(tiles, seaAnchor.x, seaAnchor.y);
          if (seaTile0) {
            var fleet = ['CARRIER', 'DESTROYER', 'BATTLESHIP', 'SUBMARINE'];
            for (var f = 0; f < fleet.length; f++) {
              var sTile = findNearbyOpenTileForUnit(state, seaTile0.x, seaTile0.y, true, true);
              if (sTile) {
                var ship = createUnit(state, fleet[f], nid, sTile.x, sTile.y);
                if (fleet[f] === 'CARRIER') {
                  ship.embarkedAircraft.push({
                    id: nextId(state, 'af'),
                    type: 'FIGHTER',
                    hp: WW.UNITS.FIGHTER.maxHp,
                    maxHp: WW.UNITS.FIGHTER.maxHp
                  });
                }
              }
            }
          }
        } else if (capTile) {
          // Neutral capital defense garrison
          createUnit(state, 'INFANTRY', nid, capTile.x, capTile.y);
        }
      }

      // Initialize geopolitics
      WW.Diplomacy.initRelations(state);

      // Compute initial economy figures
      for (var n = 0; n < WW.PLAYABLE_IDS.length; n++) {
        WW.Economy.recalcCountryBudget(state, WW.PLAYABLE_IDS[n]);
      }

      WW.State.addLog(state, 'log_game_start', {
        date: WW.formatDate(state.year, state.month),
        nation: WW.i18n.t('nation_' + playerNationId),
        city: WW.NATIONS[playerNationId].capital.name
      }, 'system');

      WW.State.recordTurnStats(state);
      return state;
    },

    getBuildingAt: getBuildingAt,
    getUnitAt: getUnitAt,
    getUnitsAt: getUnitsAt,
    createBuilding: createBuilding,
    createUnit: createUnit,
    nextId: nextId,

    addLog: function (state, key, params, kind) {
      state.combatLog.unshift({
        turn: state.turn,
        date: WW.formatDate(state.year, state.month),
        key: key,
        params: params || {},
        kind: kind || 'info'
      });
      if (state.combatLog.length > 60) {
        state.combatLog.length = 60;
      }
    },

    recordTurnStats: function (state) {
      var snapshot = { turn: state.turn, date: WW.formatDate(state.year, state.month), nations: {} };
      for (var i = 0; i < WW.PLAYABLE_IDS.length; i++) {
        var id = WW.PLAYABLE_IDS[i];
        var c = state.countries[id];
        snapshot.nations[id] = {
          alive: c.alive,
          money: c.money,
          netIncome: c.lastIncome - c.lastUpkeep,
          tiles: WW.State.countCountryTiles(state, id),
          units: WW.State.countCountryUnits(state, id),
          techs: c.techs.length
        };
      }
      state.statsHistory.push(snapshot);
      if (state.statsHistory.length > 240) state.statsHistory.shift();
    },

    countCountryTiles: function (state, countryId) {
      var cnt = 0;
      for (var i = 0; i < state.tiles.length; i++) {
        if (state.tiles[i].owner === countryId) cnt++;
      }
      return cnt;
    },

    countCountryUnits: function (state, countryId) {
      var cnt = 0;
      var keys = Object.keys(state.units);
      for (var i = 0; i < keys.length; i++) {
        if (state.units[keys[i]].owner === countryId) cnt++;
      }
      return cnt;
    },

    countCountryCities: function (state, countryId) {
      var cnt = 0;
      var keys = Object.keys(state.buildings);
      for (var i = 0; i < keys.length; i++) {
        var b = state.buildings[keys[i]];
        if (b.owner === countryId && b.type === 'CITY') cnt++;
      }
      return cnt;
    },

    countCountryTechCenters: function (state, countryId) {
      var cnt = 0;
      var keys = Object.keys(state.buildings);
      for (var i = 0; i < keys.length; i++) {
        var b = state.buildings[keys[i]];
        if (b.owner === countryId && b.type === 'TECH_CENTER') cnt++;
      }
      return cnt;
    },

    saveToStorage: function (state) {
      try {
        localStorage.setItem(SAVE_KEY, WW.State.exportJSON(state, true));
        return true;
      } catch (e) {
        return false;
      }
    },

    hasSavedGame: function () {
      try {
        return !!localStorage.getItem(SAVE_KEY);
      } catch (e) {
        return false;
      }
    },

    loadFromStorage: function () {
      try {
        var raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        return WW.State.hydrate(JSON.parse(raw));
      } catch (e) {
        return null;
      }
    },

    exportJSON: function (state, compactFormat) {
      var clone = Object.assign({}, state);
      clone.rngSeed = state.rng ? state.rng.getSeed() : state.seed;
      delete clone.rng;
      delete clone.activeEffects;

      var overrides = [];
      for (var i = 0; i < state.tiles.length; i++) {
        var t = state.tiles[i];
        if (t.owner !== t.originalCountry || (t.isLand && !t.originalCountry) || t.isCapital) {
          overrides.push({
            idx: i,
            owner: t.owner,
            isLand: t.isLand,
            isCapital: t.isCapital,
            originalCountry: t.originalCountry
          });
        }
      }
      clone.compactTiles = true;
      clone.gridW = WW.GRID_W;
      clone.gridH = WW.GRID_H;
      clone.ownerOverrides = overrides;
      delete clone.tiles;

      return compactFormat ? JSON.stringify(clone) : JSON.stringify(clone, null, 2);
    },

    hydrate: function (parsed) {
      if (!parsed || !parsed.countries) return null;
      if (parsed.compactTiles) {
        if (parsed.gridW !== WW.GRID_W || parsed.gridH !== WW.GRID_H) return null;
        var fresh = WW.MapGenerator.generateTiles();
        for (var c = 0; c < fresh.length; c++) fresh[c].isCapital = false;
        var ovs = parsed.ownerOverrides || [];
        for (var i = 0; i < ovs.length; i++) {
          var ov = ovs[i];
          var tile = fresh[ov.idx];
          if (!tile) continue;
          tile.owner = ov.owner;
          tile.isLand = !!ov.isLand;
          tile.isCapital = !!ov.isCapital;
          if (ov.originalCountry !== undefined) tile.originalCountry = ov.originalCountry;
        }
        WW.MapGenerator.updateCoastalFlags(fresh);
        WW.MapGenerator.assignRegions(fresh);
        parsed.tiles = fresh;
        delete parsed.ownerOverrides;
      }
      if (!parsed.tiles || parsed.tiles.length !== WW.GRID_W * WW.GRID_H) return null;

      parsed.rng = WW.RNG.create(parsed.rngSeed || parsed.seed || 19200101);
      parsed.activeEffects = [];
      parsed.dirty = { terrain: true, borders: true, buildings: true, units: true };
      if (parsed.tiles.length > 0 && parsed.tiles[0].regionId === undefined) {
        WW.MapGenerator.assignRegions(parsed.tiles);
      } else {
        for (var ti = 0; ti < parsed.tiles.length; ti++) parsed.tiles[ti].elevation = 0.0;
      }
      var uKeys = Object.keys(parsed.units || {});
      for (var ui = 0; ui < uKeys.length; ui++) {
        var u = parsed.units[uKeys[ui]];
        if (u.heading === undefined) u.heading = 0.35;
      }
      return parsed;
    }
  };
})(window.WW = window.WW || {});
