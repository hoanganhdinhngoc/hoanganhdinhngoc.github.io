(function (BB) {
  'use strict';

  var GRID_N = 30;
  var CELL_SIZE = 10; // 30 x 10 km = 300 km theater
  var GRID_LEN = GRID_N * GRID_N;

  var OPEN_PRESETS = {
    OPEN_OCEAN: 1, TWIN_CORNERS: 1, SPARSE_OUTPOSTS: 1, COASTAL_SHELF: 1
  };
  var WEATHER_PRESETS = {
    FOG_BANK_BASIN: 1, TYPHOON_ALLEY: 1
  };
  var CONFINED_PRESETS = {
    DENSE_ATOLLS: 1, STRAIT_CHOKEPOINT: 1, CORRIDOR_FJORD: 1, SHATTERED_ISLES: 1,
    TWIN_BARRIERS: 1, CENTRAL_VOLCANO: 1, DIAGONAL_CHAIN: 1, RING_ATOLL: 1, FOUR_QUADRANTS: 1
  };

  // Distinct capability matrix across all 5 fair AI tiers (STRICT ZERO-MAPHACKING)
  var PROFILES = {
    EASY: {
      id: 'EASY',
      draftTier: 0,
      deployTier: 0,
      radarRate: 0.34,
      useSonarSweep: false,
      maxSatellites: 0,
      useBearingClues: false,
      useBeliefGrid: false,
      useTMA: false,
      useEmcon: false,
      reactiveEvasion: false,
      multiStepJuke: false,
      aegisEscort: false,
      focusFire: false,
      aegisSaturation: false,
      blindFire: 'NONE',
      aswHunterSweep: 'NONE',
      useFogConceal: false,
      useMinesSmart: false,
      moveFrac: 0.62
    },
    NORMAL: {
      id: 'NORMAL',
      draftTier: 1,
      deployTier: 1,
      radarRate: 0.50,
      useSonarSweep: true,
      maxSatellites: 0,
      useBearingClues: false,
      useBeliefGrid: false,
      useTMA: false,
      useEmcon: false,
      reactiveEvasion: false,
      multiStepJuke: false,
      aegisEscort: false,
      focusFire: false,
      aegisSaturation: false,
      blindFire: 'NONE',
      aswHunterSweep: 'NONE',
      useFogConceal: false,
      useMinesSmart: false,
      satCapSplit: false,
      cvHoldDist: 72,
      moveFrac: 0.72
    },
    HARD: {
      id: 'HARD',
      draftTier: 2,
      deployTier: 2,
      radarRate: 0.85,
      useSonarSweep: true,
      maxSatellites: 2,
      useBearingClues: true,
      useBeliefGrid: false,
      useTMA: false,
      useEmcon: false,
      reactiveEvasion: true,
      multiStepJuke: false,
      aegisEscort: true,
      focusFire: true,
      aegisSaturation: false,
      blindFire: 'NONE',
      aswHunterSweep: 'REACTIVE',
      useFogConceal: false,
      useMinesSmart: true,
      satCapSplit: false,
      cvHoldDist: 86,
      moveFrac: 0.92
    },
    VERY_HARD: {
      id: 'VERY_HARD',
      draftTier: 3,
      deployTier: 3,
      radarRate: 0.92,
      useSonarSweep: true,
      maxSatellites: 3,
      useBearingClues: true,
      useBeliefGrid: true,
      useTMA: false,
      useEmcon: false,
      reactiveEvasion: true,
      multiStepJuke: true,
      aegisEscort: true,
      focusFire: true,
      aegisSaturation: false,
      blindFire: 'LKP_AIR',
      aswHunterSweep: 'BELIEF',
      useFogConceal: true,
      useMinesSmart: true,
      satCapSplit: false,
      cvHoldDist: 92,
      moveFrac: 1.00
    },
    ELITE: {
      id: 'ELITE',
      draftTier: 4,
      deployTier: 4,
      radarRate: 1.00,
      useSonarSweep: true,
      maxSatellites: 3,
      useBearingClues: true,
      useBeliefGrid: true,
      useTMA: true,
      useEmcon: true,
      reactiveEvasion: true,
      multiStepJuke: true,
      aegisEscort: true,
      focusFire: true,
      aegisSaturation: true,
      blindFire: 'TMA_FULL',
      aswHunterSweep: 'GRID',
      useFogConceal: true,
      useMinesSmart: true,
      satCapSplit: true,
      cvHoldDist: 108,
      moveFrac: 1.00
    }
  };

  function getProfile(diffId) {
    return PROFILES[diffId] || PROFILES.NORMAL;
  }

  function getArchetype(mapPresetId) {
    if (OPEN_PRESETS[mapPresetId]) return 'OPEN';
    if (WEATHER_PRESETS[mapPresetId]) return 'WEATHER';
    if (CONFINED_PRESETS[mapPresetId]) return 'CONFINED';
    return 'CLASSIC';
  }

  // Doctrinal & map-aware 6-ship rosters per (faction, difficulty, theater archetype)
  // NEVER peeks at the opponent's draft!
  var DRAFT_POOLS = {
    UFN: {
      EASY: {
        DEFAULT: [
          ['UFN_DREADNOUGHT_BB', 'UFN_ESCORT_CV', 'UFN_STRIKE_CA', 'UFN_DDG_MISSILE', 'UFN_TORP_FSG', 'UFN_ATTACK_SS'],
          ['UFN_FAST_BB', 'UFN_ESCORT_CV', 'UFN_STRIKE_CA', 'UFN_DDG_MISSILE', 'UFN_TORP_FSG', 'UFN_TORP_FSG']
        ]
      },
      NORMAL: {
        DEFAULT: [
          ['UFN_DREADNOUGHT_BB', 'UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_DDG_MISSILE', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE'],
          ['UFN_FAST_BB', 'UFN_SUPERCARRIER_CV', 'UFN_STRIKE_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE']
        ]
      },
      HARD: {
        OPEN: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_FAST_BB', 'UFN_ASW_DD', 'UFN_DDG_MISSILE', 'UFN_SSGN_MISSILE']
        ],
        CONFINED: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE']
        ],
        WEATHER: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_DDG_MISSILE', 'UFN_ATTACK_SS']
        ],
        DEFAULT: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_DREADNOUGHT_BB', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE']
        ]
      },
      VERY_HARD: {
        OPEN: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_DDG_MISSILE', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE'],
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_FAST_BB', 'UFN_DDG_MISSILE', 'UFN_SSGN_MISSILE']
        ],
        CONFINED: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE']
        ],
        WEATHER: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE']
        ],
        DEFAULT: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_DDG_MISSILE', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE']
        ]
      },
      ELITE: {
        OPEN: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_DDG_MISSILE', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE'],
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_ATTACK_SS', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE']
        ],
        CONFINED: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_ASW_DD', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE'],
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE']
        ],
        WEATHER: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_ASW_DD', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE'],
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_RECON_FSG', 'UFN_ATTACK_SS', 'UFN_SSGN_MISSILE']
        ],
        DEFAULT: [
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_DDG_MISSILE', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE'],
          ['UFN_SUPERCARRIER_CV', 'UFN_AEGIS_CA', 'UFN_ASW_DD', 'UFN_ATTACK_SS', 'UFN_RECON_FSG', 'UFN_SSGN_MISSILE']
        ]
      }
    },
    CRN: {
      EASY: {
        DEFAULT: [
          ['CRN_BASTION_BB', 'CRN_SKIJUMP_CV', 'CRN_RADAR_CA', 'CRN_DDG_MISSILE', 'CRN_MISSILE_FSG', 'CRN_ATTACK_SS'],
          ['CRN_BASTION_BB', 'CRN_SKIJUMP_CV', 'CRN_RADAR_CA', 'CRN_MISSILE_FSG', 'CRN_MISSILE_FSG', 'CRN_ATTACK_SS']
        ]
      },
      NORMAL: {
        DEFAULT: [
          ['CRN_BASTION_BB', 'CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_DDG_MISSILE', 'CRN_MISSILE_FSG', 'CRN_SSGN_MISSILE'],
          ['CRN_MISSILE_BB', 'CRN_EMALS_CV', 'CRN_RADAR_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE']
        ]
      },
      HARD: {
        OPEN: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_MISSILE_BB', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE']
        ],
        CONFINED: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ],
        WEATHER: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_DDG_MISSILE', 'CRN_ATTACK_SS']
        ],
        DEFAULT: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_MISSILE_BB', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE']
        ]
      },
      VERY_HARD: {
        OPEN: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_MISSILE_BB', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE'],
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_DDG_MISSILE', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE']
        ],
        CONFINED: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ],
        WEATHER: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ],
        DEFAULT: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_DDG_MISSILE', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE']
        ]
      },
      ELITE: {
        OPEN: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_MISSILE_BB', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE'],
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_DDG_MISSILE', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ],
        CONFINED: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_ASW_DD', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE'],
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ],
        WEATHER: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_ASW_DD', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE'],
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_RECON_FSG', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ],
        DEFAULT: [
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_MISSILE_BB', 'CRN_RECON_FSG', 'CRN_SSGN_MISSILE'],
          ['CRN_EMALS_CV', 'CRN_RENHAI_CA', 'CRN_ASW_DD', 'CRN_DDG_MISSILE', 'CRN_ATTACK_SS', 'CRN_SSGN_MISSILE']
        ]
      }
    }
  };

  function selectFleetDraft(factionId, difficulty, mapPresetId, seedStr) {
    var fac = factionId === 'UFN' ? 'UFN' : 'CRN';
    var diff = PROFILES[difficulty] ? difficulty : 'NORMAL';
    var arch = getArchetype(mapPresetId);
    var tierPools = DRAFT_POOLS[fac][diff] || DRAFT_POOLS[fac].NORMAL;
    var list = tierPools[arch] || tierPools.DEFAULT;
    var rng = BB.createRNG((seedStr || 'BB') + ':AIDRAFT:' + fac + ':' + diff);
    var idx = Math.floor(rng() * list.length);
    return list[idx].slice();
  }

  function hasWeapon(shipOrVariant, weaponId) {
    var v = shipOrVariant.weapons ? shipOrVariant : BB.getVariant(shipOrVariant.variantId);
    return !!(v && v.weapons && v.weapons.indexOf(weaponId) >= 0);
  }

  function isWeaponReady(ship, weaponId) {
    if (!ship || ship.sunk || ship.hasFired) return false;
    var ws = ship.weaponStates && ship.weaponStates[weaponId];
    if (!ws) return false;
    if (ws.ammo === 0 || ws.cooldown > 0) return false;
    if (ship.submerged && weaponId !== 'SILENT_TORPEDO' && weaponId !== 'SEA_MINE' && weaponId !== 'CRUISE_MISSILE') return false;
    return true;
  }

  function isAntiSubShip(ship) {
    var v = BB.getVariant(ship.variantId);
    if (!v || !v.weapons) return false;
    for (var i = 0; i < v.weapons.length; i++) {
      var w = BB.WEAPONS[v.weapons[i]];
      if (w && w.antiSub && !w.isMine) return true;
    }
    return false;
  }

  function isAegisVariantId(variantId) {
    var v = BB.getVariant(variantId);
    return !!(v && v.aegisRadius && v.aegisRadius > 0);
  }

  function isAswVariantId(variantId) {
    var v = BB.getVariant(variantId);
    return !!(v && v.weapons && v.weapons.indexOf('DEPTH_MISSILE') >= 0 && v.classId === 'DD');
  }

  function hasAntiSubReady(ship) {
    var v = BB.getVariant(ship.variantId);
    if (!v || !v.weapons) return false;
    for (var i = 0; i < v.weapons.length; i++) {
      var wid = v.weapons[i];
      var w = BB.WEAPONS[wid];
      if (w && w.antiSub && !w.isMine && isWeaponReady(ship, wid)) return true;
    }
    return false;
  }

  function getShipMaxAntiSubRange(ship) {
    var v = BB.getVariant(ship.variantId);
    var best = 0;
    if (!v || !v.weapons) return 0;
    for (var i = 0; i < v.weapons.length; i++) {
      var wid = v.weapons[i];
      var w = BB.WEAPONS[wid];
      if (w && w.antiSub && !w.isMine && isWeaponReady(ship, wid)) {
        best = Math.max(best, BB.getEffectiveWeaponRange(ship, wid));
      }
    }
    return best;
  }

  function distPointToSeg(px, pz, ax, az, bx, bz) {
    var abx = bx - ax, abz = bz - az;
    var len2 = abx * abx + abz * abz;
    if (len2 < 1e-6) return Math.hypot(px - ax, pz - az);
    var t = BB.clamp(((px - ax) * abx + (pz - az) * abz) / len2, 0, 1);
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  }

  // ======================== TACTICAL SECRET DEPLOYMENT ========================
  function scoreCoverWaterTile(map, side, x, z) {
    if (BB.MapGenerator.isLand(map, x, z)) return -999;
    var score = 0;
    var wx = BB.MapGenerator.getWeatherAt(map, x, z);
    if (wx === BB.WEATHER.FOG) score += 26;
    var foeDirZ = side === 'RED' ? 1 : -1;
    // Prefer radar-shadow island between CV and enemy half
    for (var d = 14; d <= 52; d += 12) {
      var cz = BB.clamp(z + foeDirZ * d, 2, BB.MAP_SIZE - 2);
      var h = BB.MapGenerator.getHeight(map, x, cz);
      if (h >= BB.LOS_BLOCK_HEIGHT) {
        score += 22;
        break;
      }
    }
    // Slight preference away from map edges so Aegis dome & movement stay flexible
    score -= Math.abs(x - 150) * 0.08;
    return score;
  }

  function pickSpacedWater(map, zone, list, targetX, targetZ, minSep, rng) {
    var chosen = BB.MapGenerator.findNearestWaterTile(
      map,
      BB.clamp(targetX, 18, BB.MAP_SIZE - 18),
      BB.clamp(targetZ, zone.minZ + 2, zone.maxZ - 2)
    );
    for (var tries = 0; tries < 20; tries++) {
      var ok = chosen.z >= zone.minZ + 1.5 && chosen.z <= zone.maxZ - 1.5 && !BB.MapGenerator.isLand(map, chosen.x, chosen.z);
      if (ok) {
        for (var j = 0; j < list.length; j++) {
          if (BB.dist(chosen.x, chosen.z, list[j].x, list[j].z) < minSep) {
            ok = false;
            break;
          }
        }
      }
      if (ok) return chosen;
      var ang = tries * 2.15 + rng() * 0.5;
      var rad = 14 + tries * 4.2;
      var cx = BB.clamp(targetX + Math.cos(ang) * rad, 18, BB.MAP_SIZE - 18);
      var cz = BB.clamp(targetZ + Math.sin(ang) * rad * 0.42, zone.minZ + 2, zone.maxZ - 2);
      chosen = BB.MapGenerator.findNearestWaterTile(map, cx, cz);
    }
    return chosen;
  }

  function deployFleet(map, side, draftIds, difficulty, createShipFn) {
    var prof = getProfile(difficulty);
    var zone = BB.ZONES[side];
    var isRed = side === 'RED';
    var rearZ = isRed ? (zone.minZ + 6) : (zone.maxZ - 6);
    var midZ = isRed ? (zone.minZ + 24) : (zone.maxZ - 24);
    var frontZ = isRed ? (zone.maxZ - 4) : (zone.minZ + 4);
    var heading = isRed ? (Math.PI * 0.5) : (-Math.PI * 0.5);
    var rng = BB.createRNG(map.seed + ':' + side + ':AIDEPLOY:' + prof.id);
    var usedNames = {};
    var placed = [];
    var slots = draftIds.map(function (vid, i) { return { vid: vid, idx: i, v: BB.getVariant(vid) }; });

    if (prof.deployTier <= 0) {
      // EASY: simple loose spread across deployment zone
      var span = Math.round(BB.MAP_SIZE * 0.56);
      var startX = Math.round((BB.MAP_SIZE - span) * 0.5);
      var n = Math.max(1, slots.length);
      for (var e = 0; e < n; e++) {
        var frac = n === 1 ? 0.5 : (e / (n - 1));
        var bx = startX + frac * span + (rng() - 0.5) * 14;
        var bz = midZ + (rng() - 0.5) * 16;
        var ptE = pickSpacedWater(map, zone, placed, bx, bz, 18, rng);
        placed.push(createShipFn(side, slots[e].idx, slots[e].vid, ptE.x, ptE.z, heading, usedNames));
      }
      return placed;
    }

    if (prof.deployTier === 1) {
      // NORMAL: CV rear, escorts mid/front
      var spanN = Math.round(BB.MAP_SIZE * 0.62);
      var startXN = Math.round((BB.MAP_SIZE - spanN) * 0.5);
      var nN = Math.max(1, slots.length);
      for (var ni = 0; ni < nN; ni++) {
        var fracN = nN === 1 ? 0.5 : (ni / (nN - 1));
        var sl = slots[ni];
        var bzN = sl.v.classId === 'CV' ? rearZ + (isRed ? 6 : -6) :
                  (sl.v.classId === 'FSG' || sl.v.classId === 'DD' || sl.v.classId === 'SS' ? frontZ : midZ);
        var bxN = startXN + fracN * spanN + (rng() - 0.5) * 12;
        var ptN = pickSpacedWater(map, zone, placed, bxN, bzN, 20, rng);
        placed.push(createShipFn(side, sl.idx, sl.vid, ptN.x, ptN.z, heading, usedNames));
      }
      return placed;
    }

    // HARD / VERY_HARD / ELITE: Doctrinal task-force layering
    var cvPos = null;
    var placedIdx = {};

    // 1. Place Carrier deep behind cover / fog
    for (var i1 = 0; i1 < slots.length; i1++) {
      if (slots[i1].v.classId === 'CV') {
        var bestCv = { x: 150, z: rearZ, score: -9999 };
        for (var cx = 75; cx <= 225; cx += 15) {
          var cz = rearZ + (isRed ? 3 : -3);
          var sc = scoreCoverWaterTile(map, side, cx, cz) + (rng() * 3);
          if (sc > bestCv.score) bestCv = { x: cx, z: cz, score: sc };
        }
        var ptCv = pickSpacedWater(map, zone, placed, bestCv.x, bestCv.z, 22, rng);
        cvPos = ptCv;
        placed.push(createShipFn(side, slots[i1].idx, slots[i1].vid, ptCv.x, ptCv.z, heading, usedNames));
        placedIdx[i1] = true;
        break;
      }
    }

    // 2. Place Aegis/Renhai CA directly screening the CV (22-28 km forward)
    for (var i2 = 0; i2 < slots.length; i2++) {
      if (!placedIdx[i2] && isAegisVariantId(slots[i2].vid)) {
        var ax = cvPos ? BB.clamp(cvPos.x + (rng() - 0.5) * 16, 40, 260) : 150;
        var az = cvPos ? BB.clamp(cvPos.z + (isRed ? 24 : -24), zone.minZ + 3, zone.maxZ - 3) : midZ;
        var ptA = pickSpacedWater(map, zone, placed, ax, az, 19, rng);
        placed.push(createShipFn(side, slots[i2].idx, slots[i2].vid, ptA.x, ptA.z, heading, usedNames));
        placedIdx[i2] = true;
      }
    }

    // 3. Place forward ASW & recon picket line (wide horizontal spread for huge turn-1 sonar/radar net!)
    var picketX = [62, 150, 238, 106, 194];
    var pCursor = 0;
    for (var i3 = 0; i3 < slots.length; i3++) {
      if (!placedIdx[i3] && (isAswVariantId(slots[i3].vid) || slots[i3].v.classId === 'FSG')) {
        var px = picketX[pCursor % picketX.length] + (rng() - 0.5) * 10;
        pCursor++;
        var ptP = pickSpacedWater(map, zone, placed, px, frontZ, 26, rng);
        placed.push(createShipFn(side, slots[i3].idx, slots[i3].vid, ptP.x, ptP.z, heading, usedNames));
        placedIdx[i3] = true;
      }
    }

    // 4. Place Submarines on forward flanks submerged (fast ambush & counter-sub screen)
    var subFlanks = [52, 248, 128, 172];
    var sCursor = 0;
    for (var i4 = 0; i4 < slots.length; i4++) {
      if (!placedIdx[i4] && slots[i4].v.classId === 'SS') {
        var sx = subFlanks[sCursor % subFlanks.length] + (rng() - 0.5) * 16;
        sCursor++;
        var ptS = pickSpacedWater(map, zone, placed, sx, frontZ, 22, rng);
        placed.push(createShipFn(side, slots[i4].idx, slots[i4].vid, ptS.x, ptS.z, heading, usedNames));
        placedIdx[i4] = true;
      }
    }

    // 5. Place remaining BB / CA / DDG / CV mid-line
    var remX = [104, 196, 150, 68, 232];
    var rCursor = 0;
    for (var i5 = 0; i5 < slots.length; i5++) {
      if (!placedIdx[i5]) {
        var rx = remX[rCursor % remX.length] + (rng() - 0.5) * 12;
        var rz = slots[i5].v.classId === 'CV' ? rearZ : midZ + (rng() - 0.5) * 8;
        rCursor++;
        var ptR = pickSpacedWater(map, zone, placed, rx, rz, 22, rng);
        placed.push(createShipFn(side, slots[i5].idx, slots[i5].vid, ptR.x, ptR.z, heading, usedNames));
        placedIdx[i5] = true;
      }
    }

    return placed;
  }

  // ======================== ZERO-MAPHACK BELIEF GRID & TMA ========================
  function cellIndex(cx, cz) {
    return cz * GRID_N + cx;
  }

  function cellCenterX(cx) { return (cx + 0.5) * CELL_SIZE; }
  function cellCenterZ(cz) { return (cz + 0.5) * CELL_SIZE; }

  function worldToCell(v) {
    return BB.clamp(Math.floor(v / CELL_SIZE), 0, GRID_N - 1);
  }

  function normalizeGrid(grid, waterMask) {
    var sum = 0;
    for (var i = 0; i < GRID_LEN; i++) {
      if (waterMask[i]) sum += grid[i];
      else grid[i] = 0;
    }
    if (sum <= 1e-8) {
      var wCount = 0;
      for (var j = 0; j < GRID_LEN; j++) if (waterMask[j]) wCount++;
      var val = wCount > 0 ? (1.0 / wCount) : 0;
      for (var k = 0; k < GRID_LEN; k++) grid[k] = waterMask[k] ? val : 0;
      return;
    }
    var inv = 1.0 / sum;
    for (var m = 0; m < GRID_LEN; m++) grid[m] *= inv;
  }

  function ensureMemory(state, side) {
    state.aiMemory = state.aiMemory || {};
    var mem = state.aiMemory[side];
    if (mem && mem.mapSeed === state.map.seed) return mem;

    var waterMask = new Uint8Array(GRID_LEN);
    var surfGrid = new Float32Array(GRID_LEN);
    var subGrid = new Float32Array(GRID_LEN);
    var lastSonarTurn = new Int16Array(GRID_LEN);
    var lastSurfScanTurn = new Int16Array(GRID_LEN);
    var foeZone = BB.ZONES[side === 'BLUE' ? 'RED' : 'BLUE'];

    for (var cz = 0; cz < GRID_N; cz++) {
      for (var cx = 0; cx < GRID_N; cx++) {
        var idx = cellIndex(cx, cz);
        var wx = cellCenterX(cx), wz = cellCenterZ(cz);
        var isLand = BB.MapGenerator.isLand(state.map, wx, wz);
        // Check a few sub-samples so narrow water straits remain navigable on the belief grid
        if (isLand) {
          isLand = BB.MapGenerator.isLand(state.map, wx - 3, wz) &&
                   BB.MapGenerator.isLand(state.map, wx + 3, wz) &&
                   BB.MapGenerator.isLand(state.map, wx, wz - 3) &&
                   BB.MapGenerator.isLand(state.map, wx, wz + 3);
        }
        waterMask[idx] = isLand ? 0 : 1;
        lastSonarTurn[idx] = -20;
        lastSurfScanTurn[idx] = -20;
        if (!isLand) {
          var inFoe = wz >= foeZone.minZ - 16 && wz <= foeZone.maxZ + 16;
          var nearFoe = Math.abs(wz - (foeZone.minZ + foeZone.maxZ) * 0.5);
          surfGrid[idx] = inFoe ? 1.0 : Math.max(0.05, 0.30 * Math.exp(-nearFoe / 95));
          subGrid[idx] = inFoe ? 0.85 : Math.max(0.08, 0.45 * Math.exp(-nearFoe / 110));
        }
      }
    }
    normalizeGrid(surfGrid, waterMask);
    normalizeGrid(subGrid, waterMask);

    mem = {
      mapSeed: state.map.seed,
      lastUpdatedTurn: 0,
      waterMask: waterMask,
      surfGrid: surfGrid,
      subGrid: subGrid,
      scratch: new Float32Array(GRID_LEN),
      lastSonarTurn: lastSonarTurn,
      lastSurfScanTurn: lastSurfScanTurn,
      lastShipHp: {},
      subEvadeUntil: {},
      evadeShipUntil: {},
      aswHotspots: [],
      seenClueIds: {},
      recentClues: [],
      tma: {},
      confirmedSunkIds: {},
      knownEnemySubs: {},
      satsUsedCount: 0,
      lastKnownEnemySurfaceCount: 0
    };
    state.aiMemory[side] = mem;
    return mem;
  }

  function diffuseGrid(grid, scratch, waterMask, passes, floorVal) {
    // Separable 5-tap diffusion (~50 km max realistic ship motion per turn)
    var k0 = 0.32, k1 = 0.22, k2 = 0.12;
    for (var p = 0; p < passes; p++) {
      // Horizontal
      for (var cz = 0; cz < GRID_N; cz++) {
        var rowOff = cz * GRID_N;
        for (var cx = 0; cx < GRID_N; cx++) {
          var idx = rowOff + cx;
          if (!waterMask[idx]) { scratch[idx] = 0; continue; }
          var sum = grid[idx] * k0;
          if (cx >= 1 && waterMask[idx - 1]) sum += grid[idx - 1] * k1; else sum += grid[idx] * k1 * 0.6;
          if (cx + 1 < GRID_N && waterMask[idx + 1]) sum += grid[idx + 1] * k1; else sum += grid[idx] * k1 * 0.6;
          if (cx >= 2 && waterMask[idx - 2]) sum += grid[idx - 2] * k2;
          if (cx + 2 < GRID_N && waterMask[idx + 2]) sum += grid[idx + 2] * k2;
          scratch[idx] = sum;
        }
      }
      // Vertical
      for (var cz2 = 0; cz2 < GRID_N; cz2++) {
        for (var cx2 = 0; cx2 < GRID_N; cx2++) {
          var i2 = cz2 * GRID_N + cx2;
          if (!waterMask[i2]) { grid[i2] = 0; continue; }
          var s2 = scratch[i2] * k0;
          if (cz2 >= 1 && waterMask[i2 - GRID_N]) s2 += scratch[i2 - GRID_N] * k1; else s2 += scratch[i2] * k1 * 0.6;
          if (cz2 + 1 < GRID_N && waterMask[i2 + GRID_N]) s2 += scratch[i2 + GRID_N] * k1; else s2 += scratch[i2] * k1 * 0.6;
          if (cz2 >= 2 && waterMask[i2 - GRID_N * 2]) s2 += scratch[i2 - GRID_N * 2] * k2;
          if (cz2 + 2 < GRID_N && waterMask[i2 + GRID_N * 2]) s2 += scratch[i2 + GRID_N * 2] * k2;
          grid[i2] = s2 + floorVal;
        }
      }
    }
    normalizeGrid(grid, waterMask);
  }

  function addGaussian(grid, waterMask, px, pz, sigma, weight) {
    var r = Math.ceil((sigma * 2.6) / CELL_SIZE);
    var c0 = worldToCell(px), z0 = worldToCell(pz);
    var inv2s2 = 1.0 / (2 * sigma * sigma);
    for (var dz = -r; dz <= r; dz++) {
      var cz = z0 + dz;
      if (cz < 0 || cz >= GRID_N) continue;
      var wz = cellCenterZ(cz);
      for (var dx = -r; dx <= r; dx++) {
        var cx = c0 + dx;
        if (cx < 0 || cx >= GRID_N) continue;
        var idx = cellIndex(cx, cz);
        if (!waterMask[idx]) continue;
        var wx = cellCenterX(cx);
        var d2 = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
        grid[idx] += weight * Math.exp(-d2 * inv2s2);
      }
    }
  }

  function addAnnulus(grid, waterMask, px, pz, minR, maxR, weight) {
    var r = Math.ceil(maxR / CELL_SIZE);
    var c0 = worldToCell(px), z0 = worldToCell(pz);
    var mid = (minR + maxR) * 0.5;
    var halfW = Math.max(8, (maxR - minR) * 0.55);
    for (var dz = -r; dz <= r; dz++) {
      var cz = z0 + dz;
      if (cz < 0 || cz >= GRID_N) continue;
      var wz = cellCenterZ(cz);
      for (var dx = -r; dx <= r; dx++) {
        var cx = c0 + dx;
        if (cx < 0 || cx >= GRID_N) continue;
        var idx = cellIndex(cx, cz);
        if (!waterMask[idx]) continue;
        var d = Math.hypot(cellCenterX(cx) - px, wz - pz);
        if (d >= minR && d <= maxR) {
          var peak = Math.exp(-((d - mid) * (d - mid)) / (2 * halfW * halfW));
          grid[idx] += weight * (0.45 + 0.55 * peak);
        }
      }
    }
  }

  function boostBearingRay(grid, waterMask, ox, oz, angleRad, minT, maxT, weight) {
    // STRICT: uses angleRad (bc.angle math radians), NEVER bc.bearingDeg!
    var dx = Math.cos(angleRad), dz = Math.sin(angleRad);
    for (var cz = 0; cz < GRID_N; cz++) {
      var wz = cellCenterZ(cz);
      for (var cx = 0; cx < GRID_N; cx++) {
        var idx = cellIndex(cx, cz);
        if (!waterMask[idx]) continue;
        var rx = cellCenterX(cx) - ox, rz = wz - oz;
        var t = rx * dx + rz * dz;
        if (t < minT || t > maxT) continue;
        var perp = Math.abs(-rx * dz + rz * dx);
        var sig = Math.max(9.0, t * 0.11);
        if (perp <= sig * 2.4) {
          grid[idx] += weight * Math.exp(-(perp * perp) / (2 * sig * sig));
        }
      }
    }
  }

  function intersectRays(c1, c2) {
    var d1x = Math.cos(c1.angle), d1z = Math.sin(c1.angle);
    var d2x = Math.cos(c2.angle), d2z = Math.sin(c2.angle);
    var det = d1x * d2z - d1z * d2x;
    if (Math.abs(det) < 0.21) return null; // < ~12 deg separation too noisy
    var rx = c2.ox - c1.ox, rz = c2.oz - c1.oz;
    var t1 = (rx * d2z - rz * d2x) / det;
    var t2 = (rx * d1z - rz * d1x) / det;
    if (t1 < 10 || t2 < 10 || t1 > 270 || t2 > 270) return null;
    var ix = c1.ox + d1x * t1;
    var iz = c1.oz + d1z * t1;
    if (ix < 5 || ix > BB.MAP_SIZE - 5 || iz < 5 || iz > BB.MAP_SIZE - 5) return null;
    return { x: ix, z: iz };
  }

  function pushAswHotspot(mem, x, z, turn, priority) {
    var cx = BB.clamp(x, 12, BB.MAP_SIZE - 12);
    var cz = BB.clamp(z, 12, BB.MAP_SIZE - 12);
    for (var i = 0; i < mem.aswHotspots.length; i++) {
      var h = mem.aswHotspots[i];
      if (BB.dist(h.x, h.z, cx, cz) < 26) {
        h.x = (h.x + cx) * 0.5;
        h.z = (h.z + cz) * 0.5;
        h.turn = turn;
        h.priority = Math.max(h.priority, priority);
        return;
      }
    }
    mem.aswHotspots.push({ x: cx, z: cz, turn: turn, priority: priority });
    if (mem.aswHotspots.length > 10) {
      mem.aswHotspots.sort(function (a, b) { return (b.turn * 2 + b.priority) - (a.turn * 2 + a.priority); });
      mem.aswHotspots.length = 10;
    }
  }

  function detectDamageEvents(view, mem, side, prof) {
    var turn = view.turn;
    var keys = Object.keys(view.ships);
    var visibleSurface = [];
    for (var v = 0; v < keys.length; v++) {
      var es = view.ships[keys[v]];
      if (es.side !== side && !es.sunk && !es.submerged) visibleSurface.push(es);
    }

    var missileClues = (view.bearingClues || []).filter(function (c) {
      return c.kind === 'MISSILE_BEARING' && (turn - c.turn) <= 1;
    });

    var prevIds = Object.keys(mem.lastShipHp);
    for (var i = 0; i < prevIds.length; i++) {
      var id = prevIds[i];
      var prev = mem.lastShipHp[id];
      if (!prev || !prev.alive) continue;
      var s = view.ships[id];
      var curHp = (!s || s.sunk) ? 0 : BB.getShipTotalHp(s).hp;
      if (curHp < prev.hp - 1) {
        var hadMissileNear = false;
        for (var mc = 0; mc < missileClues.length; mc++) {
          if (BB.dist(missileClues[mc].ox, missileClues[mc].oz, prev.x, prev.z) <= 24) {
            hadMissileNear = true;
            break;
          }
        }
        var hadSurfaceClose = false;
        for (var vs = 0; vs < visibleSurface.length; vs++) {
          if (BB.dist(visibleSurface[vs].x, visibleSurface[vs].z, prev.x, prev.z) <= 55) {
            hadSurfaceClose = true;
            break;
          }
        }

        if (prev.submerged) {
          mem.subEvadeUntil[id] = turn + 2;
          pushAswHotspot(mem, prev.x, prev.z, turn, 5.0);
          addGaussian(mem.surfGrid, mem.waterMask, prev.x, prev.z, 34, 0.20);
          addAnnulus(mem.subGrid, mem.waterMask, prev.x, prev.z, 6, 48, 0.26);
        } else if (!hadMissileNear && !hadSurfaceClose) {
          mem.evadeShipUntil[id] = turn + 1;
          pushAswHotspot(mem, prev.x, prev.z, turn, 4.4);
          addGaussian(mem.surfGrid, mem.waterMask, prev.x, prev.z, 34, 0.16);
          addAnnulus(mem.subGrid, mem.waterMask, prev.x, prev.z, 6, 50, 0.26);
        } else {
          mem.evadeShipUntil[id] = turn + 1;
          if (!hadSurfaceClose && !hadMissileNear) {
            addGaussian(mem.surfGrid, mem.waterMask, prev.x, prev.z, 36, 0.14);
          } else if (prof.useBeliefGrid && !hadSurfaceClose) {
            addGaussian(mem.surfGrid, mem.waterMask, prev.x, prev.z, 40, 0.08);
          }
        }
      }
    }
  }

  function collectVisibleEnemyCells(view, side) {
    var visSurfCells = {};
    var visSubCells = {};
    var sKeys = Object.keys(view.ships);
    for (var i = 0; i < sKeys.length; i++) {
      var s = view.ships[sKeys[i]];
      if (s.sunk || s.side === side) continue;
      var cidx = cellIndex(worldToCell(s.x), worldToCell(s.z));
      if (s.submerged) visSubCells[cidx] = true;
      else visSurfCells[cidx] = true;
    }
    return { surf: visSurfCells, sub: visSubCells };
  }

  function markZoneNegativeSpace(view, mem, zn, visSurfCells) {
    if (!zn) return;
    var turn = view.turn;
    var maxR = zn.radius || 36;
    var rCells = Math.ceil(maxR / CELL_SIZE);
    var c0 = worldToCell(zn.x), z0 = worldToCell(zn.z);
    for (var dz = -rCells; dz <= rCells; dz++) {
      var cz = z0 + dz;
      if (cz < 0 || cz >= GRID_N) continue;
      var wz = cellCenterZ(cz);
      for (var dx = -rCells; dx <= rCells; dx++) {
        var cx = c0 + dx;
        if (cx < 0 || cx >= GRID_N) continue;
        var idx = cellIndex(cx, cz);
        if (!mem.waterMask[idx] || visSurfCells[idx]) continue;
        var wx = cellCenterX(cx);
        var zWx = BB.MapGenerator.getWeatherAt(view.map, wx, wz);
        var rEff = maxR * (zWx === BB.WEATHER.FOG ? (zn.isSatellite ? 0.62 : 0.42) : 0.96);
        if (BB.dist(zn.x, zn.z, wx, wz) <= rEff) {
          mem.surfGrid[idx] *= 0.08;
          mem.lastSurfScanTurn[idx] = turn;
        }
      }
    }
  }

  function markShipNegativeSpace(view, mem, fs, visSurfCells, visSubCells, doSurf, doSub) {
    if (!fs || fs.sunk) return;
    var turn = view.turn;
    var fVar = BB.getVariant(fs.variantId);
    var fWx = BB.MapGenerator.getWeatherAt(view.map, fs.x, fs.z);
    var sonMax = (doSub && fs.sonarActiveThisTurn)
      ? BB.getEffectiveSonarRange(fs) * (fWx === BB.WEATHER.STORM ? 0.82 : 0.95)
      : 0;
    var visR = 0;
    var rdrMax = 0;
    var halfArc = 0;
    if (doSurf) {
      visR = fs.submerged ? (BB.SUB_SUBMERGED_VISION || 8) : (fVar.visualRange || 24);
      if (fWx === BB.WEATHER.FOG) visR *= 0.28;
      else if (fWx === BB.WEATHER.STORM) visR *= 0.68;
      if (fs.radarActive && !fs.submerged) {
        rdrMax = BB.getEffectiveRadarRange(fs) * (fWx === BB.WEATHER.STORM ? 0.76 : 0.92) * 0.68;
        halfArc = BB.degToRad((fVar.radarArcDeg || 80) * 0.46);
      }
    }
    var maxR = Math.max(sonMax, visR * 0.92, rdrMax);
    if (maxR < 1) return;

    var rCells = Math.ceil(maxR / CELL_SIZE);
    var c0 = worldToCell(fs.x), z0 = worldToCell(fs.z);
    for (var dz = -rCells; dz <= rCells; dz++) {
      var cz = z0 + dz;
      if (cz < 0 || cz >= GRID_N) continue;
      var wz = cellCenterZ(cz);
      for (var dx = -rCells; dx <= rCells; dx++) {
        var cx = c0 + dx;
        if (cx < 0 || cx >= GRID_N) continue;
        var idx = cellIndex(cx, cz);
        if (!mem.waterMask[idx]) continue;
        var wx = cellCenterX(cx);
        var d = Math.hypot(wx - fs.x, wz - fs.z);
        if (d > maxR) continue;

        var subCovered = false;
        var surfCovered = false;
        if (sonMax > 0 && d <= sonMax) {
          if (BB.MapGenerator.checkLoS(view.map, fs.x, fs.z, wx, wz, 0.25).clear) {
            subCovered = true;
            surfCovered = true;
          }
        }
        if (doSurf && !surfCovered) {
          var pWx = BB.MapGenerator.getWeatherAt(view.map, wx, wz);
          var cellVis = visR * (fWx !== BB.WEATHER.FOG && pWx === BB.WEATHER.FOG ? 0.28 : (fWx !== BB.WEATHER.STORM && pWx === BB.WEATHER.STORM ? 0.68 : 1.0));
          if (d <= cellVis * 0.92) {
            if (BB.MapGenerator.checkLoS(view.map, fs.x, fs.z, wx, wz, BB.LOS_BLOCK_HEIGHT).clear) surfCovered = true;
          } else if (rdrMax > 0 && d <= rdrMax) {
            var angTo = Math.atan2(wz - fs.z, wx - fs.x);
            if (Math.abs(BB.angleDiff(fs.radarYaw, angTo)) <= halfArc) {
              if (BB.MapGenerator.checkLoS(view.map, fs.x, fs.z, wx, wz, BB.LOS_BLOCK_HEIGHT).clear) surfCovered = true;
            }
          }
        }
        if (surfCovered && !visSurfCells[idx]) {
          mem.surfGrid[idx] *= 0.08;
          mem.lastSurfScanTurn[idx] = turn;
        }
        if (subCovered && !visSubCells[idx]) {
          mem.subGrid[idx] *= 0.04;
          mem.lastSonarTurn[idx] = turn;
        }
      }
    }
  }

  function applyNegativeSpace(view, mem, side, sonarOnly) {
    var vis = collectVisibleEnemyCells(view, side);
    if (!sonarOnly) {
      var airZones = (view.reconZones || []).concat(view.satelliteZones || []);
      for (var c = 0; c < (view.capZones || []).length; c++) {
        var czItem = view.capZones[c];
        if (czItem.side === side && czItem.arrived !== false) airZones.push(czItem);
      }
      for (var z = 0; z < airZones.length; z++) {
        markZoneNegativeSpace(view, mem, airZones[z], vis.surf);
      }
    }
    var sKeys = Object.keys(view.ships);
    for (var i = 0; i < sKeys.length; i++) {
      var fs = view.ships[sKeys[i]];
      if (fs.side === side && !fs.sunk) {
        markShipNegativeSpace(view, mem, fs, vis.surf, vis.sub, !sonarOnly, true);
      }
    }
    normalizeGrid(mem.surfGrid, mem.waterMask);
    normalizeGrid(mem.subGrid, mem.waterMask);
  }

  function updateMemoryForTurn(view, mem, side, prof) {
    var turn = view.turn;
    if (mem.lastUpdatedTurn === turn) return;
    mem.lastUpdatedTurn = turn;

    // Prune stale hotspots & clues
    mem.aswHotspots = mem.aswHotspots.filter(function (h) { return (turn - h.turn) <= 5; });
    mem.recentClues = mem.recentClues.filter(function (c) { return (turn - c.turn) <= 2; });

    // 1. Detect unspotted hits on our ships/subs BEFORE overwriting lastShipHp
    detectDamageEvents(view, mem, side, prof);

    // 2. Diffuse prior beliefs smoothly over water
    diffuseGrid(mem.surfGrid, mem.scratch, mem.waterMask, 2, 0.00018);
    diffuseGrid(mem.subGrid, mem.scratch, mem.waterMask, 1, 0.00022);

    // 3. Ingest visible ships, confirmed sinks & TMA velocities
    var sKeys = Object.keys(view.ships);
    var visibleSurfCount = 0;
    for (var i = 0; i < sKeys.length; i++) {
      var s = view.ships[sKeys[i]];
      if (s.side === side) continue;
      if (s.sunk) {
        mem.confirmedSunkIds[s.id] = true;
        delete mem.tma[s.id];
        continue;
      }
      if (s.classId === 'SS') mem.knownEnemySubs[s.id] = true;
      else visibleSurfCount++;

      var prevT = mem.tma[s.id];
      var vx = 0, vz = 0;
      if (prevT && turn > prevT.turn) {
        var dt = turn - prevT.turn;
        var rawVx = (s.x - prevT.x) / dt;
        var rawVz = (s.z - prevT.z) / dt;
        var spd = Math.hypot(rawVx, rawVz);
        var maxSpd = (BB.getVariant(s.variantId).speed || 50) * 0.85;
        if (spd > maxSpd) { rawVx *= maxSpd / spd; rawVz *= maxSpd / spd; }
        vx = prevT.vx * 0.35 + rawVx * 0.65;
        vz = prevT.vz * 0.35 + rawVz * 0.65;
      }
      mem.tma[s.id] = { x: s.x, z: s.z, turn: turn, vx: vx, vz: vz, classId: s.classId, variantId: s.variantId, submerged: s.submerged };

      if (s.submerged) {
        addGaussian(mem.subGrid, mem.waterMask, s.x, s.z, 10, 0.55);
        pushAswHotspot(mem, s.x, s.z, turn, 5.0);
      } else {
        addGaussian(mem.surfGrid, mem.waterMask, s.x, s.z, 10, 0.48);
      }
    }
    mem.lastKnownEnemySurfaceCount = Math.max(mem.lastKnownEnemySurfaceCount, visibleSurfCount);

    // 4. Ingest LKPs with optional TMA extrapolation
    var lkps = view.lkps || [];
    for (var l = 0; l < lkps.length; l++) {
      var lkp = lkps[l];
      if (mem.confirmedSunkIds[lkp.shipId]) continue;
      var age = Math.max(1, lkp.ageTurns || (turn - lkp.turnSeen));
      var px = lkp.x, pz = lkp.z;
      if (prof.useTMA && mem.tma[lkp.shipId]) {
        var tm = mem.tma[lkp.shipId];
        var step = Math.min(age, 2);
        var ex = BB.clamp(px + tm.vx * step, 12, BB.MAP_SIZE - 12);
        var ez = BB.clamp(pz + tm.vz * step, 12, BB.MAP_SIZE - 12);
        if (!BB.MapGenerator.isLand(view.map, ex, ez)) { px = ex; pz = ez; }
      }
      var sig = 14 + Math.min(age, 4) * 14;
      var wt = 0.28 / (1 + age * 0.5);
      if (lkp.classId === 'SS') {
        mem.knownEnemySubs[lkp.shipId] = true;
        addGaussian(mem.subGrid, mem.waterMask, px, pz, sig, wt * 1.6);
        if (age <= 2) pushAswHotspot(mem, px, pz, turn, 3.6);
      } else {
        addGaussian(mem.surfGrid, mem.waterMask, px, pz, sig, wt);
      }
    }

    // 5. Ingest Bearing Clues (using true bc.angle math radians!) + Ray-Ray Triangulation
    var clues = view.bearingClues || [];
    for (var b = 0; b < clues.length; b++) {
      var bc = clues[b];
      if (mem.seenClueIds[bc.id]) continue;
      mem.seenClueIds[bc.id] = true;
      var ang = (typeof bc.angle === 'number' && Number.isFinite(bc.angle)) ? bc.angle : BB.degToRad((bc.bearingDeg || 0) - 90);
      var clueObj = { ox: bc.ox, oz: bc.oz, angle: ang, kind: bc.kind, turn: bc.turn || turn };

      if (bc.kind === 'SONAR') {
        boostBearingRay(mem.subGrid, mem.waterMask, bc.ox, bc.oz, ang, 8, 95, 0.22);
        boostBearingRay(mem.surfGrid, mem.waterMask, bc.ox, bc.oz, ang, 10, 95, 0.14);
        var hpx = BB.clamp(bc.ox + Math.cos(ang) * 44, 15, BB.MAP_SIZE - 15);
        var hpz = BB.clamp(bc.oz + Math.sin(ang) * 44, 15, BB.MAP_SIZE - 15);
        pushAswHotspot(mem, hpx, hpz, turn, 2.8);
      } else if (bc.kind === 'MISSILE_BEARING') {
        boostBearingRay(mem.surfGrid, mem.waterMask, bc.ox, bc.oz, ang, 25, 290, 0.16);
        boostBearingRay(mem.subGrid, mem.waterMask, bc.ox, bc.oz, ang, 25, 290, 0.12);
      } else {
        boostBearingRay(mem.surfGrid, mem.waterMask, bc.ox, bc.oz, ang, 15, 145, 0.18);
      }

      if (prof.useBeliefGrid) {
        for (var rc = 0; rc < mem.recentClues.length; rc++) {
          var prevC = mem.recentClues[rc];
          var hit = intersectRays(clueObj, prevC);
          if (hit && !BB.MapGenerator.isLand(view.map, hit.x, hit.z)) {
            var isSubPair = (clueObj.kind === 'SONAR' || prevC.kind === 'SONAR');
            var isMslPair = (clueObj.kind === 'MISSILE_BEARING' || prevC.kind === 'MISSILE_BEARING');
            addGaussian(mem.surfGrid, mem.waterMask, hit.x, hit.z, 15, isMslPair ? 0.34 : 0.26);
            if (isSubPair || isMslPair) {
              addGaussian(mem.subGrid, mem.waterMask, hit.x, hit.z, 15, isSubPair ? 0.38 : 0.20);
            }
          }
        }
      }
      mem.recentClues.push(clueObj);
    }

    normalizeGrid(mem.surfGrid, mem.waterMask);
    normalizeGrid(mem.subGrid, mem.waterMask);

    // 6. Apply negative space from current friendly vision/recon/sat/CAP
    applyNegativeSpace(view, mem, side, false);
  }

  function snapshotOwnHp(view, mem, side) {
    var keys = Object.keys(view.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = view.ships[keys[i]];
      if (s.side !== side) continue;
      mem.lastShipHp[s.id] = {
        hp: s.sunk ? 0 : BB.getShipTotalHp(s).hp,
        x: s.x,
        z: s.z,
        submerged: !!s.submerged,
        alive: !s.sunk
      };
    }
  }

  // ======================== SPATIAL & SCORING HELPERS ========================
  function findBestGridPeak(view, mem, grid, opts) {
    opts = opts || {};
    var best = { x: 150, z: 150, score: -Infinity };
    var minX = opts.minX || 12, maxX = opts.maxX || BB.MAP_SIZE - 12;
    var avoid = opts.avoidPoints || [];
    var minAvoid = opts.minAvoidDist || 48;
    var stalenessGrid = opts.stalenessGrid || null;
    var turn = view.turn;
    var ox = opts.ox, oz = opts.oz;
    var preferOpen = !!opts.preferNonFog;

    for (var cz = 1; cz < GRID_N - 1; cz++) {
      var wz = cellCenterZ(cz);
      for (var cx = 1; cx < GRID_N - 1; cx++) {
        var idx = cellIndex(cx, cz);
        if (!mem.waterMask[idx]) continue;
        var wx = cellCenterX(cx);
        if (wx < minX || wx > maxX) continue;
        var sc = grid[idx] * 900.0;
        if (stalenessGrid) {
          var stale = BB.clamp(turn - stalenessGrid[idx], 0, 8);
          sc += stale * (opts.staleWeight !== undefined ? opts.staleWeight : 0.08);
        }
        if (preferOpen && BB.MapGenerator.getWeatherAt(view.map, wx, wz) === BB.WEATHER.FOG) {
          sc *= 0.65;
        }
        if (ox !== undefined && oz !== undefined) {
          var d = Math.hypot(wx - ox, wz - oz);
          if (opts.maxRange !== undefined && d > opts.maxRange) continue;
          if (opts.minRange !== undefined && d < opts.minRange) continue;
          sc -= d * (opts.distPenalty !== undefined ? opts.distPenalty : 0.0025);
        }
        for (var a = 0; a < avoid.length; a++) {
          var ad = Math.hypot(wx - avoid[a].x, wz - avoid[a].z);
          if (ad < minAvoid) sc -= (1.0 - ad / minAvoid) * (opts.avoidPenalty || 4.8);
        }
        if (sc > best.score) best = { x: wx, z: wz, score: sc };
      }
    }
    return best;
  }

  function findBestSonarSweepPoint(view, mem, ship, assigned, sonarR, useHotspots) {
    var turn = view.turn;
    var best = { x: ship.x, z: ship.z, score: -Infinity };
    var rem = BB.getRemainingMoveRange(ship);
    var reach = Math.max(0, rem);
    var maxChecks = 10;
    var globalTarget = null;
    for (var cz = 1; cz < GRID_N - 1; cz += 2) {
      var wz = cellCenterZ(cz);
      for (var cx = 1; cx < GRID_N - 1; cx += 2) {
        var idx = cellIndex(cx, cz);
        if (!mem.waterMask[idx]) continue;
        var wx = cellCenterX(cx);
        var stale = BB.clamp(turn - mem.lastSonarTurn[idx], 0, 8);
        // Sonar detects BOTH submerged subs AND surface ships (e.g., untouched rear enemy CV!)
        var gScore = mem.subGrid[idx] * 900.0 + mem.surfGrid[idx] * 350.0 + stale * 0.12;
        if (useHotspots !== false) {
          for (var h = 0; h < mem.aswHotspots.length; h++) {
            var hs = mem.aswHotspots[h];
            var hd = BB.dist(wx, wz, hs.x, hs.z);
            if (hd < 44) gScore += (hs.priority * 1.4) * (1 - hd / 52);
          }
        }
        for (var a = 0; a < assigned.length; a++) {
          var ad = BB.dist(wx, wz, assigned[a].x, assigned[a].z);
          var sep = Math.max(60, (sonarR + assigned[a].r) * 0.72);
          if (ad < sep) gScore -= (1.0 - ad / sep) * 4.8;
        }
        gScore -= BB.dist(ship.x, ship.z, wx, wz) * 0.003;
        if (!globalTarget || gScore > globalTarget.score) {
          globalTarget = { x: wx, z: wz, score: gScore };
        }
      }
    }
    if (!globalTarget) return best;

    var dG = BB.dist(ship.x, ship.z, globalTarget.x, globalTarget.z);
    if (dG <= reach && !BB.MapGenerator.isLand(view.map, globalTarget.x, globalTarget.z)) {
      return globalTarget;
    }
    if (reach < 2) return best;
    var baseAng = Math.atan2(globalTarget.z - ship.z, globalTarget.x - ship.x);
    for (var k = 0; k < maxChecks; k++) {
      var off = (k === 0 ? 0 : ((k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * 0.34));
      var ang = baseAng + off;
      var cx2 = BB.clamp(ship.x + Math.cos(ang) * reach, 12, BB.MAP_SIZE - 12);
      var cz2 = BB.clamp(ship.z + Math.sin(ang) * reach, 12, BB.MAP_SIZE - 12);
      var wpt = BB.MapGenerator.findNearestWaterTile(view.map, cx2, cz2);
      var sc = -BB.dist(wpt.x, wpt.z, globalTarget.x, globalTarget.z) * 0.06;
      var rCells = Math.max(2, Math.floor((sonarR * 0.85) / CELL_SIZE));
      var c0 = worldToCell(wpt.x), z0 = worldToCell(wpt.z);
      var gain = 0;
      for (var dz = -rCells; dz <= rCells; dz += 2) {
        var nz = z0 + dz; if (nz < 0 || nz >= GRID_N) continue;
        for (var dx = -rCells; dx <= rCells; dx += 2) {
          var nx = c0 + dx; if (nx < 0 || nx >= GRID_N) continue;
          var ni = cellIndex(nx, nz);
          if (!mem.waterMask[ni]) continue;
          var nd = Math.hypot(cellCenterX(nx) - wpt.x, cellCenterZ(nz) - wpt.z);
          if (nd <= sonarR * 0.9) {
            var ageS = BB.clamp(turn - mem.lastSonarTurn[ni], 0, 8);
            if (ageS >= 2) gain += (mem.subGrid[ni] * 35 + mem.surfGrid[ni] * 14) + ageS * 0.03;
          }
        }
      }
      sc += gain;
      for (var j = 0; j < assigned.length; j++) {
        var jd = BB.dist(wpt.x, wpt.z, assigned[j].x, assigned[j].z);
        var jSep = (sonarR + assigned[j].r) * 0.65;
        if (jd < jSep) sc -= (1 - jd / jSep) * 5.2;
      }
      if (sc > best.score) best = { x: wpt.x, z: wpt.z, score: sc };
    }
    return best;
  }

  function pickBestRadarAngle(view, mem, ship) {
    var bestAng = ship.heading;
    var bestScore = -Infinity;
    var rMax = BB.getEffectiveRadarRange(ship);
    var vDef = BB.getVariant(ship.variantId);
    var halfArc = BB.degToRad((vDef.radarArcDeg || 80) * 0.5);
    var turn = view.turn;

    for (var s = 0; s < 16; s++) {
      var ang = (s / 16) * Math.PI * 2;
      var score = 0;
      for (var r = 18; r <= rMax * 0.94; r += 16) {
        for (var aOff = -0.65; aOff <= 0.66; aOff += 0.65) {
          var a = ang + halfArc * aOff;
          var px = BB.clamp(ship.x + Math.cos(a) * r, 5, BB.MAP_SIZE - 5);
          var pz = BB.clamp(ship.z + Math.sin(a) * r, 5, BB.MAP_SIZE - 5);
          var idx = cellIndex(worldToCell(px), worldToCell(pz));
          if (!mem.waterMask[idx]) break;
          var age = BB.clamp(turn - mem.lastSurfScanTurn[idx], 0, 8);
          score += mem.surfGrid[idx] * 28 + age * 0.06;
        }
      }
      if (score > bestScore) { bestScore = score; bestAng = ang; }
    }
    return {
      x: BB.clamp(ship.x + Math.cos(bestAng) * 65, 5, BB.MAP_SIZE - 5),
      z: BB.clamp(ship.z + Math.sin(bestAng) * 65, 5, BB.MAP_SIZE - 5),
      angle: bestAng
    };
  }

  function isPathCrossedByEnemyAegis(enemies, x1, z1, x2, z2) {
    var count = 0;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (!BB.isAegisOperational(e)) continue;
      var r = BB.getVariant(e.variantId).aegisRadius || 0;
      if (distPointToSeg(e.x, e.z, x1, z1, x2, z2) <= r) count++;
    }
    return count;
  }

  function isPathCrossedByEnemyCap(view, side, x1, z1, x2, z2) {
    var caps = view.capZones || [];
    for (var i = 0; i < caps.length; i++) {
      var c = caps[i];
      if (c.side === side || c.arrived === false) continue;
      if (distPointToSeg(c.x, c.z, x1, z1, x2, z2) <= (c.radius || 46) + 6) return true;
    }
    return false;
  }

  function enemyValueScore(e) {
    if (e.classId === 'SS' && e.submerged) return 96;
    if (e.classId === 'CA' && BB.isAegisOperational(e)) return 88;
    if (e.classId === 'CV') return 86;
    if (isAswVariantId(e.variantId)) return 76;
    if (e.classId === 'BB') return 66;
    if (e.classId === 'DD') return 58;
    if (e.classId === 'CA') return 55;
    if (e.classId === 'SS') return 72;
    return 36;
  }

  function moveNearMine(view, side, tx, tz) {
    var mines = view.mines || [];
    for (var i = 0; i < mines.length; i++) {
      var mn = mines[i];
      if (mn.side === side) continue;
      if (BB.dist(mn.x, mn.z, tx, tz) <= (mn.triggerRadius || 4.5) + 3.0) return true;
    }
    return false;
  }

  function getWaterDistFromEnemies(view, side, px, pz, seenEnemies) {
    var minD = 999;
    for (var i = 0; i < seenEnemies.length; i++) {
      minD = Math.min(minD, BB.dist(px, pz, seenEnemies[i].x, seenEnemies[i].z));
    }
    return minD;
  }

  function findFiringPosition(view, ship, tgt, weaponId, remSpeed, side, seenEnemies) {
    var wpn = BB.WEAPONS[weaponId];
    if (!wpn) return null;
    var effR = BB.getEffectiveWeaponRange(ship, weaponId);
    var desiredR = wpn.antiSub ? effR * 0.72 : (effR * 0.84);
    var angToTgt = Math.atan2(tgt.z - ship.z, tgt.x - ship.x);
    var curD = BB.dist(ship.x, ship.z, tgt.x, tgt.z);
    var best = null;

    var rads = [remSpeed * 0.55, remSpeed * 0.94];
    for (var ri = 0; ri < rads.length; ri++) {
      var stepR = rads[ri];
      if (stepR < 2) continue;
      for (var k = 0; k < 12; k++) {
        var ang = angToTgt + (k - 5.5) * 0.48;
        var cx = BB.clamp(ship.x + Math.cos(ang) * stepR, 10, BB.MAP_SIZE - 10);
        var cz = BB.clamp(ship.z + Math.sin(ang) * stepR, 10, BB.MAP_SIZE - 10);
        if (BB.MapGenerator.isLand(view.map, cx, cz) || moveNearMine(view, side, cx, cz)) continue;
        var nd = BB.dist(cx, cz, tgt.x, tgt.z);
        if (nd < wpn.minRange + 1 || nd > effR - 1.5) continue;
        var losH = (wpn.projectileKind === 'TORPEDO') ? 0.08 : BB.LOS_BLOCK_HEIGHT;
        if (wpn.losBlocked && !BB.MapGenerator.checkLoS(view.map, cx, cz, tgt.x, tgt.z, losH).clear) continue;
        var sc = -Math.abs(nd - desiredR) * 0.4 + Math.min(nd, 42) * 0.3;
        if (BB.MapGenerator.getWeatherAt(view.map, cx, cz) === BB.WEATHER.FOG) sc += 10;
        if (curD <= effR) sc += 2;
        if (!best || sc > best.score) best = { x: cx, z: cz, score: sc };
      }
    }
    return best;
  }

  function findEvadePoint(view, ship, threatPts, distTarget, side, preferFog, preferShadow) {
    var rem = BB.getRemainingMoveRange(ship);
    var step = Math.min(rem, distTarget);
    if (step < 4) return null;

    var ax = 0, az = 0;
    for (var t = 0; t < threatPts.length; t++) {
      var dx = ship.x - threatPts[t].x, dz = ship.z - threatPts[t].z;
      var d = Math.max(1, Math.hypot(dx, dz));
      ax += (dx / d);
      az += (dz / d);
    }
    var baseAway = (Math.hypot(ax, az) > 0.05) ? Math.atan2(az, ax) : (side === 'RED' ? -Math.PI * 0.5 : Math.PI * 0.5);
    var best = null;
    var isCv = ship.classId === 'CV';

    for (var k = 0; k < 12; k++) {
      var offset = (k === 0) ? 0 : ((k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * 0.44);
      var ang = baseAway + offset;
      var cx = BB.clamp(ship.x + Math.cos(ang) * step, isCv ? 48 : 14, isCv ? (BB.MAP_SIZE - 48) : (BB.MAP_SIZE - 14));
      var cz = BB.clamp(ship.z + Math.sin(ang) * step, 14, BB.MAP_SIZE - 14);
      if (BB.MapGenerator.isLand(view.map, cx, cz) || moveNearMine(view, side, cx, cz)) continue;
      var sc = 0;
      for (var j = 0; j < threatPts.length; j++) {
        sc += Math.min(110, BB.dist(cx, cz, threatPts[j].x, threatPts[j].z));
      }
      var absOff = Math.abs(offset);
      if (absOff >= 0.9 && absOff <= 1.9) sc += 14;
      if (isCv && (cx < 58 || cx > BB.MAP_SIZE - 58)) sc -= 32;
      if (preferFog && BB.MapGenerator.getWeatherAt(view.map, cx, cz) === BB.WEATHER.FOG) sc += 26;
      if (preferShadow && threatPts.length > 0 && !BB.MapGenerator.checkLoS(view.map, cx, cz, threatPts[0].x, threatPts[0].z, BB.LOS_BLOCK_HEIGHT).clear) {
        sc += 24;
      }
      if (!best || sc > best.score) best = { x: cx, z: cz, score: sc };
    }
    return best;
  }

  // ======================== MAIN 6-PHASE COORDINATED TURN ========================
  function runTurn(state, side, difficultyOverride) {
    side = side || 'RED';
    var foeSide = side === 'BLUE' ? 'RED' : 'BLUE';
    var diff = difficultyOverride || state.aiDifficulty || 'NORMAL';
    var prof = getProfile(diff);
    var logs = [];
    var observedEvents = [];
    var mem = ensureMemory(state, side);
    var recordForBlue = (side === 'RED' && BB.BattleState && BB.BattleState.clipTrajectoryForViewer);
    var gridDirty = false;

    function refreshView() {
      return BB.Sensors.sanitizeStateForSide(state, side);
    }

    function flushGridNorm() {
      if (!gridDirty) return;
      gridDirty = false;
      normalizeGrid(mem.surfGrid, mem.waterMask);
      normalizeGrid(mem.subGrid, mem.waterMask);
    }

    var view = refreshView();
    updateMemoryForTurn(view, mem, side, prof);

    function getMyAlive() {
      var list = [];
      var ks = Object.keys(view.ships);
      for (var i = 0; i < ks.length; i++) {
        var s = view.ships[ks[i]];
        if (s.side === side && !s.sunk) list.push(s);
      }
      return list;
    }

    function getSeenEnemies() {
      var list = [];
      var ks = Object.keys(view.ships);
      for (var i = 0; i < ks.length; i++) {
        var s = view.ships[ks[i]];
        if (s.side === foeSide && !s.sunk) list.push(s);
      }
      return list;
    }

    function execMove(ship, tx, tz, maxStep) {
      if (!ship || ship.sunk) return { ok: false };
      var rem = BB.getRemainingMoveRange(ship);
      if (ship.hasMoved || rem < 0.5) return { ok: false };
      var d = BB.dist(ship.x, ship.z, tx, tz);
      if (d < 0.6) return { ok: false };
      var goalX = tx, goalZ = tz;
      var budget = (maxStep !== undefined) ? Math.min(rem, maxStep) : rem;
      if (budget < 0.6) return { ok: false };
      if (d > budget) {
        goalX = BB.clamp(ship.x + ((tx - ship.x) / d) * budget, 3, BB.MAP_SIZE - 3);
        goalZ = BB.clamp(ship.z + ((tz - ship.z) / d) * budget, 3, BB.MAP_SIZE - 3);
      }
      var waterDest = BB.MapGenerator.isLand(view.map, goalX, goalZ)
        ? BB.MapGenerator.findNearestWaterTile(view.map, goalX, goalZ)
        : { x: goalX, z: goalZ };
      var preX = ship.x, preZ = ship.z;
      var mv = BB.BattleState.moveShip(state, ship.id, waterDest.x, waterDest.z);
      if (mv.ok && recordForBlue && mv.path && mv.path.length >= 2) {
        var obsSeg = [];
        for (var pi = mv.path.length - 1; pi >= 0; pi--) {
          var pt = mv.path[pi];
          if (BB.Sensors.isPointObservedBySide(state, 'BLUE', pt.x, pt.z, { underwater: ship.submerged }).observed) {
            obsSeg.push({ x: pt.x, z: pt.z });
          } else {
            break;
          }
        }
        obsSeg.reverse();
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
      if (mv.mineHit && recordForBlue) {
        logs.push({ key: 'log_ai_hit_mine', vars: { callsign: ship.callsign, sunk: mv.mineHit.sunk } });
        observedEvents.push({
          type: 'MINE_HIT_OBSERVED',
          shipId: ship.id,
          classId: ship.classId,
          x: mv.mineHit.x,
          z: mv.mineHit.z,
          sunk: mv.mineHit.sunk
        });
      }
      if (mv.ok) {
        view = refreshView();
        var visM = collectVisibleEnemyCells(view, side);
        markShipNegativeSpace(view, mem, ship, visM.surf, visM.sub, true, false);
        gridDirty = true;
      }
      return mv;
    }

    function execRadar(ship, tx, tz) {
      if (!ship || ship.sunk || ship.submerged || ship.hasScanned) return { ok: false };
      var res = BB.BattleState.activateRadarSweep(state, ship.id, tx, tz);
      if (res.ok) {
        view = refreshView();
        var visR = collectVisibleEnemyCells(view, side);
        markShipNegativeSpace(view, mem, ship, visR.surf, visR.sub, true, false);
        gridDirty = true;
      }
      return res;
    }

    function execSonar(ship) {
      if (!ship || ship.sunk || ship.hasScanned) return { ok: false };
      var res = BB.BattleState.activateSonarPing(state, ship.id);
      if (res.ok) {
        view = refreshView();
        var visS = collectVisibleEnemyCells(view, side);
        markShipNegativeSpace(view, mem, ship, visS.surf, visS.sub, true, true);
        gridDirty = true;
      }
      return res;
    }

    function execFire(ship, weaponId, tx, tz) {
      if (!ship || ship.sunk || ship.hasFired) return { ok: false };
      var res = BB.BattleState.fireWeapon(state, ship.id, weaponId, tx, tz);
      if (res.ok) {
        if (recordForBlue && res.trajectoryMeta) {
          var meta = res.trajectoryMeta;
          var segs = BB.BattleState.clipTrajectoryForViewer(state, 'BLUE', meta);
          if (segs) {
            var endSeg = segs[segs.length - 1];
            var sStart = segs[0][0];
            var sEnd = endSeg[endSeg.length - 1];
            logs.push({
              key: 'log_obs_incoming',
              vars: { wpn: BB.WEAPONS[weaponId].nameKey, coord: BB.formatCoord(sEnd.x, sEnd.z) }
            });
            state.intel.BLUE.observedTrajectories.push({
              turn: state.turn + 1,
              kind: meta.kind,
              weaponId: weaponId,
              segments: segs
            });
            observedEvents.push({
              type: 'PROJECTILE_OBSERVED',
              weaponId: weaponId,
              attackerId: ship.id,
              attackerClassId: ship.classId,
              kind: meta.kind,
              segments: segs,
              x1: sStart.x,
              z1: sStart.z,
              x2: (res.hits.length > 0 || BB.Sensors.isPointObservedBySide(state, 'BLUE', meta.x2, meta.z2, { underwater: meta.underwater }).observed) ? meta.x2 : sEnd.x,
              z2: (res.hits.length > 0 || BB.Sensors.isPointObservedBySide(state, 'BLUE', meta.x2, meta.z2, { underwater: meta.underwater }).observed) ? meta.z2 : sEnd.z,
              hits: res.hits,
              intercepted: res.intercepted,
              dogfight: res.dogfight,
              durationMs: Math.min(3200, meta.durationMs),
              salvoCount: meta.salvoCount
            });
          }
        }
        view = refreshView();
        if (res.reconAdded || res.capDeployed) {
          var visZ = collectVisibleEnemyCells(view, side);
          var zList = res.capDeployed ? [res.capZone] : (view.reconZones || []).slice(-1);
          for (var zi = 0; zi < zList.length; zi++) markZoneNegativeSpace(view, mem, zList[zi], visZ.surf);
          gridDirty = true;
        }
        if (res.hits) {
          for (var h = 0; h < res.hits.length; h++) {
            if (res.hits[h].sunk) {
              mem.confirmedSunkIds[res.hits[h].targetId] = true;
              delete mem.tma[res.hits[h].targetId];
            }
          }
        }
      }
      return res;
    }

    var myShips = getMyAlive();
    var seenEnemies = getSeenEnemies();
    if (myShips.length === 0) return { logs: logs, observedEvents: observedEvents };

    // Ensure submarines stay submerged when not forced to surface for resupply
    for (var sm = 0; sm < myShips.length; sm++) {
      if (myShips[sm].classId === 'SS' && !myShips[sm].submerged && !(myShips[sm].subForcedSurfaceTurns > 0)) {
        BB.BattleState.toggleSubmerge(state, myShips[sm].id);
      }
    }
    view = refreshView();

    // ======================== PHASE 1: ORBITAL SATELLITE RECON ========================
    var foeHomeZ = side === 'RED' ? 258 : 42;
    var sat = view.satellite;
    var satUsedThisTurn = null;
    if (sat && sat.charges > 0 && sat.cooldown === 0 && mem.satsUsedCount < prof.maxSatellites) {
      var wantSat = false;
      var satTarget = null;
      if (prof.satCapSplit && state.turn === 1 && seenEnemies.length < 2) {
        satTarget = { x: 108, z: side === 'RED' ? 260 : 40 };
        wantSat = true;
      } else if (prof.satCapSplit && state.turn === 3 && seenEnemies.length < 2) {
        flushGridNorm();
        satTarget = findBestGridPeak(view, mem, mem.surfGrid, {
          stalenessGrid: mem.lastSurfScanTurn, staleWeight: 0.08, preferNonFog: true
        });
        wantSat = true;
      } else if (prof.maxSatellites >= 2 && seenEnemies.length < 2) {
        if (prof.useBeliefGrid) {
          flushGridNorm();
          satTarget = findBestGridPeak(view, mem, mem.surfGrid, {
            stalenessGrid: mem.lastSurfScanTurn,
            staleWeight: 0.08,
            preferNonFog: true
          });
          wantSat = (state.turn >= 1);
        } else if (view.lkps && view.lkps.length > 0 && (state.turn - view.lkps[0].turnSeen) <= 2) {
          satTarget = { x: view.lkps[0].x, z: view.lkps[0].z };
          wantSat = true;
        } else if (prof.useBearingClues && view.bearingClues && view.bearingClues.length > 0) {
          var sbc = view.bearingClues[view.bearingClues.length - 1];
          var sang = (typeof sbc.angle === 'number') ? sbc.angle : BB.degToRad((sbc.bearingDeg || 0) - 90);
          satTarget = {
            x: BB.clamp(sbc.ox + Math.cos(sang) * 85, 25, BB.MAP_SIZE - 25),
            z: BB.clamp(sbc.oz + Math.sin(sang) * 85, 25, BB.MAP_SIZE - 25)
          };
          wantSat = true;
        } else if (state.turn === 1 || state.turn === 3) {
          satTarget = { x: state.turn === 1 ? 150 : 95, z: side === 'RED' ? 250 : 50 };
          wantSat = true;
        }
      }
      if (wantSat && satTarget) {
        var satRes = BB.BattleState.deploySatelliteRecon(state, side, satTarget.x, satTarget.z);
        if (satRes.ok) {
          mem.satsUsedCount++;
          satUsedThisTurn = satTarget;
          view = refreshView();
          var visSat = collectVisibleEnemyCells(view, side);
          markZoneNegativeSpace(view, mem, { x: satTarget.x, z: satTarget.z, radius: BB.SATELLITE.RADIUS, isSatellite: true }, visSat.surf);
          gridDirty = true;
        }
      }
    }

    myShips = getMyAlive();
    seenEnemies = getSeenEnemies();

    // Compute ASW urgency purely from sanitized observations + damage memory
    var anyVisSub = false;
    var anyVisSurface = false;
    for (var se = 0; se < seenEnemies.length; se++) {
      if (seenEnemies[se].classId === 'SS') anyVisSub = true;
      else anyVisSurface = true;
    }
    var freshHotspot = mem.aswHotspots.some(function (h) { return (state.turn - h.turn) <= 2; });
    var freshSonarClue = (view.bearingClues || []).some(function (c) { return c.kind === 'SONAR' && (state.turn - c.turn) <= 1; });
    var aswUrgency = (anyVisSub || freshHotspot || freshSonarClue) ? 3
      : (seenEnemies.length === 0 && state.turn >= 4 ? 2
      : (state.turn >= 3 ? 1 : 0));

    // ======================== PHASE 2: RECON, CAP SCOUTING & ASW PICKET ========================
    var myCv = null;
    for (var cvIdx = 0; cvIdx < myShips.length; cvIdx++) {
      if (myShips[cvIdx].classId === 'CV') { myCv = myShips[cvIdx]; break; }
    }

    // Launch defensive/recon CAP early if CV has no surface strike target in range (or air strike on cooldown)
    if (myCv && prof.draftTier >= 1 && isWeaponReady(myCv, 'CARRIER_CAP')) {
      var capR = BB.getEffectiveWeaponRange(myCv, 'CARRIER_CAP');
      var airR = BB.getEffectiveWeaponRange(myCv, 'CARRIER_AIR');
      var surfaceInAirRange = seenEnemies.some(function (e) {
        return !e.submerged && BB.dist(myCv.x, myCv.z, e.x, e.z) <= airR;
      });
      var airReady = isWeaponReady(myCv, 'CARRIER_AIR');
      var shouldCap = (!airReady && !surfaceInAirRange) || (!surfaceInAirRange && seenEnemies.length === 0);
      if (prof.id === 'NORMAL') shouldCap = ((state.turn % 2 === 1) && !surfaceInAirRange);
      if (prof.satCapSplit && state.turn === 1 && !surfaceInAirRange) shouldCap = true;
      if (shouldCap) {
        var capGoal;
        if (prof.satCapSplit && state.turn === 1 && satUsedThisTurn) {
          var oppX = satUsedThisTurn.x < 150 ? 196 : 104;
          var angCap = Math.atan2((foeHomeZ - (side === 'RED' ? 14 : -14)) - myCv.z, oppX - myCv.x);
          var reachC = Math.min(capR - 2, BB.dist(myCv.x, myCv.z, oppX, foeHomeZ));
          capGoal = {
            x: BB.clamp(myCv.x + Math.cos(angCap) * reachC, 30, BB.MAP_SIZE - 30),
            z: BB.clamp(myCv.z + Math.sin(angCap) * reachC, 30, BB.MAP_SIZE - 30)
          };
        } else if (prof.useBeliefGrid) {
          flushGridNorm();
          var avoidSat = satUsedThisTurn ? [satUsedThisTurn] : [];
          capGoal = findBestGridPeak(view, mem, mem.surfGrid, {
            ox: myCv.x, oz: myCv.z, minRange: 55, maxRange: capR - 2,
            avoidPoints: avoidSat, minAvoidDist: 75,
            stalenessGrid: mem.lastSurfScanTurn, staleWeight: 0.10, preferNonFog: true
          });
        } else {
          capGoal = { x: myCv.x, z: BB.clamp(myCv.z + (side === 'RED' ? 125 : -125), 35, BB.MAP_SIZE - 35) };
        }
        execFire(myCv, 'CARRIER_CAP', capGoal.x, capGoal.z);
        seenEnemies = getSeenEnemies();
      }
    }

    // Order ships Recon-First so scouts/ASW reveal targets before shooters move & fire
    var roleOrder = { FSG: 0, DD: 1, CA: 2, SS: 3, BB: 4, CV: 5 };
    myShips = getMyAlive().sort(function (a, b) {
      var ra = isAswVariantId(a.variantId) ? 0.5 : (roleOrder[a.classId] !== undefined ? roleOrder[a.classId] : 3);
      var rb = isAswVariantId(b.variantId) ? 0.5 : (roleOrder[b.classId] !== undefined ? roleOrder[b.classId] : 3);
      return ra - rb;
    });

    var assignedSonarPts = [];
    var assignedSurfPts = [];
    var hotspotResponders = 0;
    var maxHotspotResponders = 2;
    var dlActive = !!(view.deadlock && view.deadlock.active && view.deadlock.zone);
    var dlZone = dlActive ? view.deadlock.zone : null;
    var dlFoeHolding = dlActive && view.deadlock.holder === foeSide;
    var dlHoldTarget = dlFoeHolding ? 3 : 1;
    var dlAssigned = 0;
    var defaultFocus = (seenEnemies[0]) || (view.lkps && view.lkps[0]) || (dlZone ? { x: dlZone.x, z: dlZone.z } : { x: 150, z: foeHomeZ });

    // Determine if Aegis CA should stay escorting CV or hunt late-game subs
    var keepAegisOnCv = prof.aegisEscort && myCv && !myCv.sunk && (anyVisSurface || state.turn < 8) && !dlFoeHolding;
    var activeAswHunters = myShips.filter(function (s) {
      return isAswVariantId(s.variantId) || s.classId === 'SS' || s.classId === 'FSG';
    }).length;

    for (var k = 0; k < myShips.length; k++) {
      var ship = myShips[k];
      if (ship.sunk) continue;
      var vDef = BB.getVariant(ship.variantId);
      var effSpd = BB.getEffectiveSpeed(ship);
      var remSpd = BB.getRemainingMoveRange(ship);
      var reserveFrac = (prof.multiStepJuke && (ship.classId === 'SS' || ship.classId === 'FSG' || isAswVariantId(ship.variantId))) ? 0.34 : 0.0;
      var phase2Budget = remSpd * prof.moveFrac * (1.0 - reserveFrac);
      var shipEvading = prof.reactiveEvasion && (
        (mem.subEvadeUntil[ship.id] >= state.turn) ||
        (mem.evadeShipUntil[ship.id] >= state.turn) ||
        (BB.getShipTotalHp(ship).hp / Math.max(1, BB.getShipTotalHp(ship).maxHp) < 0.45)
      );

      // EASY tier: simple forward patrol & rare radar
      if (prof.draftTier === 0) {
        if (!ship.hasScanned && ship.classId !== 'SS' && ((state.turn + k) % 3 === 0)) {
          execRadar(ship, defaultFocus.x, defaultFocus.z);
        }
        if (seenEnemies.length === 0 || BB.dist(ship.x, ship.z, seenEnemies[0].x, seenEnemies[0].z) > BB.getEffectiveWeaponRange(ship, ship.selectedWeaponId) * 0.85) {
          var ezDest = BB.clamp(ship.z + (side === 'RED' ? 28 : -28), 20, BB.MAP_SIZE - 20);
          if (ship.classId === 'CV') ezDest = BB.clamp(ship.z + (side === 'RED' ? 16 : -16), 24, side === 'RED' ? 115 : 276);
          execMove(ship, BB.clamp(ship.x + (defaultFocus.x - ship.x) * 0.25, 20, BB.MAP_SIZE - 20), ezDest, phase2Budget);
        }
        seenEnemies = getSeenEnemies();
        continue;
      }

      // Reactive emergency submarine evasion if hit recently or about to be forced to surface!
      var lowSubEnd = ship.classId === 'SS' && ship.submerged && (ship.subEndurance !== undefined && ship.subEndurance <= 1);
      if (ship.classId === 'SS' && prof.reactiveEvasion && ((mem.subEvadeUntil[ship.id] >= state.turn) || (lowSubEnd && seenEnemies.length > 0))) {
        var threatForSub = seenEnemies.length > 0 ? seenEnemies : mem.aswHotspots;
        if (hasAntiSubReady(ship)) {
          for (var es = 0; es < seenEnemies.length; es++) {
            var seTgt = seenEnemies[es];
            if (isWeaponReady(ship, 'SILENT_TORPEDO') && BB.dist(ship.x, ship.z, seTgt.x, seTgt.z) <= BB.getEffectiveWeaponRange(ship, 'SILENT_TORPEDO')) {
              if (BB.MapGenerator.checkLoS(view.map, ship.x, ship.z, seTgt.x, seTgt.z, BB.LOS_BLOCK_HEIGHT).clear) {
                execFire(ship, 'SILENT_TORPEDO', seTgt.x, seTgt.z);
                break;
              }
            }
          }
        }
        if (!ship.hasFired && isWeaponReady(ship, 'SEA_MINE')) {
          var emVec = threatForSub[0] || { x: ship.x, z: foeHomeZ };
          var emAng = Math.atan2(emVec.z - ship.z, emVec.x - ship.x);
          var emW = BB.MapGenerator.findNearestWaterTile(view.map, BB.clamp(ship.x + Math.cos(emAng) * 12, 10, BB.MAP_SIZE - 10), BB.clamp(ship.z + Math.sin(emAng) * 12, 10, BB.MAP_SIZE - 10));
          var emTooClose = (view.mines || []).some(function (mn) { return mn.side === side && BB.dist(mn.x, mn.z, emW.x, emW.z) < 11.0; });
          if (!emTooClose && BB.dist(ship.x, ship.z, emW.x, emW.z) <= BB.WEAPONS.SEA_MINE.range) execFire(ship, 'SEA_MINE', emW.x, emW.z);
        }
        var evPt = findEvadePoint(view, ship, threatForSub.length ? threatForSub : [{ x: ship.x, z: foeHomeZ }], 44, side, lowSubEnd || prof.useFogConceal, true);
        if (evPt) execMove(ship, evPt.x, evPt.z, remSpd * 0.96);
        seenEnemies = getSeenEnemies();
        continue;
      }

      // Choose movement destination by ship role
      var destX = ship.x, destZ = ship.z;
      var moveBudget = phase2Budget;
      var wantsMove = false;
      var preferSonar = false;

      // DEADLOCK PROTOCOL objective priority: move durable surface warships into zone to hold or contest!
      if (dlActive && dlZone && !ship.submerged && ship.classId !== 'CV' && dlAssigned < dlHoldTarget) {
        var inDl = BB.MapGenerator.isPointInDeadlockZone(dlZone, ship.x, ship.z);
        if (inDl || ship.classId === 'BB' || ship.classId === 'CA' || ship.classId === 'DD' || ship.classId === 'FSG') {
          dlAssigned++;
          if (!inDl) {
            var dlPt = BB.MapGenerator.findNearestWaterTile(view.map, dlZone.x + (dlAssigned - 1) * 8, dlZone.z);
            destX = dlPt.x;
            destZ = dlPt.z;
            wantsMove = true;
            moveBudget = remSpd * 0.94;
          }
          if (wantsMove && BB.dist(ship.x, ship.z, destX, destZ) > 3.5) {
            execMove(ship, destX, destZ, moveBudget);
          }
          if (!ship.sunk && !ship.hasScanned) {
            if (isAswVariantId(ship.variantId) || (!anyVisSurface && (vDef.sonarRange || 0) >= 24)) execSonar(ship);
            else if (!ship.submerged) execRadar(ship, defaultFocus.x, defaultFocus.z);
          }
          seenEnemies = getSeenEnemies();
          continue;
        }
      }

      if (ship.classId === 'CV') {
        var cvNearThreat = getWaterDistFromEnemies(view, side, ship.x, ship.z, seenEnemies);
        if (cvNearThreat < 105) {
          var cvEv = findEvadePoint(view, ship, seenEnemies, effSpd, side, prof.useFogConceal, true);
          if (cvEv) { destX = cvEv.x; destZ = cvEv.z; wantsMove = true; moveBudget = remSpd * 0.9; }
        } else if (seenEnemies.length === 0 && prof.draftTier >= 2) {
          var holdZ = side === 'RED' ? (prof.cvHoldDist || 92) : (BB.MAP_SIZE - (prof.cvHoldDist || 92));
          if ((side === 'RED' && ship.z < holdZ - 10) || (side === 'BLUE' && ship.z > holdZ + 10)) {
            destX = BB.clamp(ship.x, 70, BB.MAP_SIZE - 70);
            destZ = holdZ;
            wantsMove = true;
            moveBudget = Math.min(remSpd * 0.92, Math.abs(holdZ - ship.z));
          }
        } else if (seenEnemies.length > 0) {
          var cvAirR = BB.getEffectiveWeaponRange(ship, 'CARRIER_AIR');
          if (cvNearThreat > cvAirR * 0.92) {
            destX = seenEnemies[0].x; destZ = seenEnemies[0].z; wantsMove = true; moveBudget = Math.min(phase2Budget, cvNearThreat - cvAirR * 0.80);
          }
        }
        if (prof.useSonarSweep && !anyVisSurface && state.turn >= 10 && activeAswHunters <= 1) preferSonar = true;
      } else if (isAegisVariantId(ship.variantId) && keepAegisOnCv) {
        var fDir = side === 'RED' ? 24 : -24;
        var tgtX = myCv.x + (seenEnemies[0] ? BB.clamp((seenEnemies[0].x - myCv.x) * 0.25, -14, 14) : 0);
        var tgtZ = BB.clamp(myCv.z + fDir, 18, BB.MAP_SIZE - 18);
        if (BB.dist(ship.x, ship.z, tgtX, tgtZ) > 8) {
          destX = tgtX; destZ = tgtZ; wantsMove = true; moveBudget = remSpd * 0.88;
        }
        if (prof.useSonarSweep && aswUrgency >= 3 && (vDef.sonarRange || 0) >= 30 && !anyVisSurface) preferSonar = true;
      } else if (isAswVariantId(ship.variantId) || (ship.classId === 'FSG' && aswUrgency >= 2) || (ship.classId === 'SS' && aswUrgency >= 2)) {
        preferSonar = prof.useSonarSweep;
        var visSub = null;
        for (var vs2 = 0; vs2 < seenEnemies.length; vs2++) {
          if (seenEnemies[vs2].submerged) { visSub = seenEnemies[vs2]; break; }
        }
        var useHs = (hotspotResponders < maxHotspotResponders && mem.aswHotspots.length > 0);
        if (visSub && hasAntiSubReady(ship)) {
          var aswR = getShipMaxAntiSubRange(ship);
          var dSub = BB.dist(ship.x, ship.z, visSub.x, visSub.z);
          if (dSub > aswR * 0.85) {
            destX = visSub.x; destZ = visSub.z; wantsMove = true; moveBudget = remSpd * 0.96;
          }
        } else if (prof.aswHunterSweep === 'GRID' || prof.aswHunterSweep === 'BELIEF') {
          flushGridNorm();
          var sonR = BB.getEffectiveSonarRange(ship);
          var sweepPt = findBestSonarSweepPoint(view, mem, ship, assignedSonarPts, sonR, useHs);
          if (useHs) hotspotResponders++;
          if (BB.dist(ship.x, ship.z, sweepPt.x, sweepPt.z) > 4) {
            destX = sweepPt.x; destZ = sweepPt.z; wantsMove = true;
          }
          assignedSonarPts.push({ x: destX, z: destZ, r: sonR });
        } else if (prof.aswHunterSweep === 'REACTIVE' && useHs) {
          var hs = mem.aswHotspots[mem.aswHotspots.length - 1];
          hotspotResponders++;
          destX = hs.x; destZ = hs.z; wantsMove = true;
        } else {
          destX = BB.clamp(ship.x + (k % 2 === 0 ? -18 : 18), 24, BB.MAP_SIZE - 24);
          destZ = BB.clamp(ship.z + (side === 'RED' ? 44 : -44), 24, BB.MAP_SIZE - 24);
          wantsMove = true;
        }
      } else if (ship.classId === 'SS') {
        preferSonar = prof.useSonarSweep && (aswUrgency >= 1);
        var subTgt = seenEnemies.find(function (e) { return e.classId === 'CV' || e.classId === 'SS' || e.classId === 'BB'; }) || seenEnemies[0];
        if (subTgt) {
          var torpR = BB.getEffectiveWeaponRange(ship, 'SILENT_TORPEDO');
          var dSt = BB.dist(ship.x, ship.z, subTgt.x, subTgt.z);
          if (dSt > torpR * 0.78) {
            destX = subTgt.x; destZ = subTgt.z; wantsMove = true;
          }
        } else if (prof.useBeliefGrid) {
          flushGridNorm();
          var subGoal = findBestGridPeak(view, mem, mem.surfGrid, {
            ox: ship.x, oz: ship.z, avoidPoints: assignedSonarPts, minAvoidDist: 62, stalenessGrid: mem.lastSonarTurn, staleWeight: 0.12
          });
          destX = subGoal.x; destZ = subGoal.z; wantsMove = true;
          assignedSonarPts.push({ x: destX, z: destZ, r: BB.getEffectiveSonarRange(ship) });
        } else {
          destX = BB.clamp(ship.x + (side === 'RED' ? (k % 2 === 0 ? 18 : -18) : 0), 22, BB.MAP_SIZE - 22);
          destZ = BB.clamp(ship.z + (side === 'RED' ? 42 : -42), 22, BB.MAP_SIZE - 22);
          wantsMove = true;
        }
      } else {
        // BB, RADAR_CA, DDG, late-game AEGIS_CA, early FSG
        if (prof.useSonarSweep && !anyVisSurface && (aswUrgency >= 2) && (vDef.sonarRange || 0) >= 22 && prof.aswHunterSweep !== 'NONE') {
          preferSonar = true;
          var dSonR = BB.getEffectiveSonarRange(ship);
          if (prof.aswHunterSweep === 'GRID' || prof.aswHunterSweep === 'BELIEF') {
            flushGridNorm();
            var dSweep = findBestSonarSweepPoint(view, mem, ship, assignedSonarPts, dSonR, hotspotResponders < maxHotspotResponders);
            if (hotspotResponders < maxHotspotResponders) hotspotResponders++;
            destX = dSweep.x; destZ = dSweep.z; wantsMove = true;
            assignedSonarPts.push({ x: destX, z: destZ, r: dSonR });
          } else {
            destX = BB.clamp(ship.x + (defaultFocus.x - ship.x) * 0.25, 22, BB.MAP_SIZE - 22);
            destZ = BB.clamp(ship.z + (side === 'RED' ? 44 : -44), 22, BB.MAP_SIZE - 22);
            wantsMove = true;
          }
        } else if (shipEvading && ship.classId !== 'BB') {
          var sEv = findEvadePoint(view, ship, seenEnemies.length ? seenEnemies : [defaultFocus], effSpd * 0.85, side, prof.useFogConceal, true);
          if (sEv) { destX = sEv.x; destZ = sEv.z; wantsMove = true; }
        } else if (seenEnemies.length > 0 && seenEnemies.some(function (e) { return !e.submerged; })) {
          var surfEnemy = seenEnemies.filter(function (e) { return !e.submerged; })[0];
          var bestGunR = ship.classId === 'BB' ? BB.getEffectiveWeaponRange(ship, 'HEAVY_BROADSIDE') :
                         (ship.classId === 'FSG' ? BB.getEffectiveWeaponRange(ship, 'TORPEDO') :
                         (ship.classId === 'DD' && isWeaponReady(ship, 'TORPEDO')
                           ? Math.max(BB.getEffectiveWeaponRange(ship, 'TORPEDO'), BB.getEffectiveWeaponRange(ship, 'NAVAL_CANNON'))
                           : BB.getEffectiveWeaponRange(ship, 'NAVAL_CANNON')));
          var dEn = BB.dist(ship.x, ship.z, surfEnemy.x, surfEnemy.z);
          if (dEn > bestGunR * 0.84) {
            destX = surfEnemy.x; destZ = surfEnemy.z; wantsMove = true;
          }
        } else if (prof.useBeliefGrid) {
          flushGridNorm();
          var sPeak = findBestGridPeak(view, mem, mem.surfGrid, {
            ox: ship.x, oz: ship.z, avoidPoints: assignedSurfPts, minAvoidDist: 65, stalenessGrid: mem.lastSurfScanTurn, staleWeight: 0.10
          });
          destX = sPeak.x; destZ = sPeak.z; wantsMove = true;
          assignedSurfPts.push({ x: destX, z: destZ });
        } else if (prof.useBearingClues && view.bearingClues && view.bearingClues.length > 0) {
          var bc2 = view.bearingClues[view.bearingClues.length - 1];
          var br2 = (typeof bc2.angle === 'number') ? bc2.angle : BB.degToRad((bc2.bearingDeg || 0) - 90);
          destX = BB.clamp(bc2.ox + Math.cos(br2) * 80, 20, BB.MAP_SIZE - 20);
          destZ = BB.clamp(bc2.oz + Math.sin(br2) * 80, 20, BB.MAP_SIZE - 20);
          wantsMove = true;
        } else {
          destX = BB.clamp(ship.x + (defaultFocus.x - ship.x) * 0.30, 22, BB.MAP_SIZE - 22);
          destZ = BB.clamp(ship.z + (side === 'RED' ? 42 : -42), 22, BB.MAP_SIZE - 22);
          wantsMove = true;
        }
      }

      if (wantsMove && BB.dist(ship.x, ship.z, destX, destZ) > 3.5) {
        execMove(ship, destX, destZ, moveBudget);
      }
      if (ship.sunk) continue;

      // Sensor sweep after reaching recon position
      if (!ship.hasScanned) {
        var shouldUseSonar = preferSonar ||
          (prof.useSonarSweep && isAswVariantId(ship.variantId)) ||
          (prof.useSonarSweep && ship.classId === 'SS' && aswUrgency >= 1) ||
          (prof.useSonarSweep && ship.classId === 'FSG' && aswUrgency >= 2) ||
          (prof.useSonarSweep && !anyVisSurface && state.turn >= 5 && (vDef.sonarRange || 0) >= 24);

        if (shouldUseSonar) {
          var subPingOk = (ship.classId !== 'SS') || aswUrgency >= 2 || (state.turn >= 3 && mem.aswHotspots.length > 0);
          if (subPingOk) execSonar(ship);
        } else if (!ship.submerged) {
          // EMCON discipline: CV & BB stay radio-silent when escorts/air/sat already spot enemies!
          var emconHold = prof.useEmcon && (ship.classId === 'CV' || ship.classId === 'BB') && seenEnemies.length > 0;
          var doRadar = !emconHold && (prof.radarRate >= 0.99 || ((state.turn + k) % 2 === 0 || prof.radarRate >= 0.8));
          if (doRadar) {
            if (prof.useBeliefGrid) {
              var bestRdr = pickBestRadarAngle(view, mem, ship);
              execRadar(ship, bestRdr.x, bestRdr.z);
            } else {
              execRadar(ship, defaultFocus.x, defaultFocus.z);
            }
          }
        }
      }

      seenEnemies = getSeenEnemies();
    }

    // ======================== PHASE 3: PRE-FIRE TACTICAL CLOSING / LoS CLEAR ========================
    myShips = getMyAlive();
    seenEnemies = getSeenEnemies();
    if (prof.draftTier >= 2 && seenEnemies.length > 0) {
      for (var p3 = 0; p3 < myShips.length; p3++) {
        var s3 = myShips[p3];
        if (s3.sunk || s3.hasFired || s3.classId === 'CV') continue;
        var rem3 = BB.getRemainingMoveRange(s3);
        if (rem3 < 4.0) continue;
        var v3 = BB.getVariant(s3.variantId);
        // Check if ship can already hit a valid visible target
        var canHitNow = false;
        var bestWantTgt = null;
        var bestWantWpn = null;
        var bestWantPri = -1;
        for (var w3 = 0; w3 < v3.weapons.length; w3++) {
          var wid3 = v3.weapons[w3];
          var wDef3 = BB.WEAPONS[wid3];
          if (!wDef3 || wDef3.isMine || wDef3.isCap || wid3 === 'CRUISE_MISSILE') continue;
          if (!isWeaponReady(s3, wid3)) continue;
          for (var e3 = 0; e3 < seenEnemies.length; e3++) {
            var en3 = seenEnemies[e3];
            if (en3.submerged && !wDef3.antiSub) continue;
            var pri = enemyValueScore(en3);
            if (BB.Combat.validateShot(state, s3, wid3, en3.x, en3.z).ok) {
              canHitNow = true;
              break;
            }
            if (pri > bestWantPri) {
              bestWantPri = pri; bestWantTgt = en3; bestWantWpn = wid3;
            }
          }
          if (canHitNow) break;
        }
        if (!canHitNow && bestWantTgt && bestWantWpn) {
          var fp = findFiringPosition(view, s3, bestWantTgt, bestWantWpn, rem3, side, seenEnemies);
          if (fp) execMove(s3, fp.x, fp.z, rem3);
        }
      }
    }

    // ======================== PHASE 4: 3-WAVE COORDINATED FIRE & SALVO ========================
    myShips = getMyAlive();
    seenEnemies = getSeenEnemies();
    var estEnemyHp = {};
    for (var hpI = 0; hpI < seenEnemies.length; hpI++) {
      estEnemyHp[seenEnemies[hpI].id] = BB.getShipTotalHp(seenEnemies[hpI]).hp;
    }

    function pickBestTargetForWeapon(ship, wid, enemies) {
      var wDef = BB.WEAPONS[wid];
      if (!wDef || !isWeaponReady(ship, wid)) return null;
      var best = null;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.sunk || (estEnemyHp[e.id] !== undefined && estEnemyHp[e.id] <= 0)) continue;
        if (e.submerged && !wDef.antiSub) continue;
        if (!BB.Combat.validateShot(state, ship, wid, e.x, e.z).ok) continue;

        var remHp = estEnemyHp[e.id] !== undefined ? estEnemyHp[e.id] : BB.getShipTotalHp(e).hp;
        var estDmg = wDef.sectionDamage * (1 + (wDef.splashFactor || 0.35) * 1.15);
        var sc = enemyValueScore(e);

        if (prof.focusFire) {
          if (estDmg >= remHp) sc += 38; // Guaranteed kill confirmation!
          else sc += (1.0 - remHp / Math.max(1, BB.getShipTotalHp(e).maxHp)) * 24;
        }
        if (e.submerged && wDef.antiSub) sc += 52;
        if (wid === 'CRUISE_MISSILE') {
          if (e.classId === 'FSG' && prof.focusFire && enemies.length > 1) sc -= 35; // Save cruise missiles for high value!
          var aegisHits = isPathCrossedByEnemyAegis(enemies, ship.x, ship.z, e.x, e.z);
          if (aegisHits > 0) sc -= aegisHits * (prof.aegisSaturation ? 18 : 26);
        }
        if (wid === 'CARRIER_AIR') {
          if (isPathCrossedByEnemyCap(view, side, ship.x, ship.z, e.x, e.z)) sc -= 22;
          var aegAir = isPathCrossedByEnemyAegis(enemies, ship.x, ship.z, e.x, e.z);
          sc -= aegAir * 20;
        }
        if (!best || sc > best.score) best = { enemy: e, weaponId: wid, score: sc, estDmg: estDmg };
      }
      return best;
    }

    // WAVE 1: Direct / Uninterceptable / ASW weapons FIRST (drops Aegis, kills subs, preserves missiles)
    for (var w1 = 0; w1 < myShips.length; w1++) {
      var sh1 = myShips[w1];
      if (sh1.sunk || sh1.hasFired || sh1.classId === 'CV') continue;
      var v1 = BB.getVariant(sh1.variantId);
      var bestChoice = null;
      for (var wi = 0; wi < v1.weapons.length; wi++) {
        var wid1 = v1.weapons[wi];
        var wd1 = BB.WEAPONS[wid1];
        if (!wd1 || wd1.isMine || wd1.isCap || wid1 === 'CRUISE_MISSILE' || wid1 === 'CARRIER_AIR') continue;
        var cand = pickBestTargetForWeapon(sh1, wid1, seenEnemies);
        if (cand) {
          // Slight tiebreak toward harder-hitting / silent torpedo vs subs & capital ships
          var wScore = cand.score + (wd1.sectionDamage * 0.16) + (wd1.silent ? 6 : 0);
          if (!bestChoice || wScore > bestChoice.totalScore) {
            cand.totalScore = wScore;
            bestChoice = cand;
          }
        }
      }
      if (bestChoice) {
        var r1 = execFire(sh1, bestChoice.weaponId, bestChoice.enemy.x, bestChoice.enemy.z);
        if (r1.ok) {
          estEnemyHp[bestChoice.enemy.id] = Math.max(0, (estEnemyHp[bestChoice.enemy.id] || 0) - bestChoice.estDmg * 0.72);
        }
      }
    }

    // WAVE 2: CARRIER_AIR (Strikes surface targets OR recon-illuminates before Cruise Missiles!)
    seenEnemies = getSeenEnemies();
    for (var w2 = 0; w2 < myShips.length; w2++) {
      var sh2 = myShips[w2];
      if (sh2.sunk || sh2.hasFired || sh2.classId !== 'CV') continue;
      if (isWeaponReady(sh2, 'CARRIER_AIR')) {
        var airCand = pickBestTargetForWeapon(sh2, 'CARRIER_AIR', seenEnemies);
        if (airCand) {
          var rAir = execFire(sh2, 'CARRIER_AIR', airCand.enemy.x, airCand.enemy.z);
          if (rAir.ok) estEnemyHp[airCand.enemy.id] = Math.max(0, (estEnemyHp[airCand.enemy.id] || 0) - 42);
        } else if (prof.blindFire === 'LKP_AIR' || prof.blindFire === 'TMA_FULL') {
          var airR2 = BB.getEffectiveWeaponRange(sh2, 'CARRIER_AIR');
          var airAmmo = (sh2.weaponStates && sh2.weaponStates.CARRIER_AIR) ? sh2.weaponStates.CARRIER_AIR.ammo : 0;
          var probePt = null;
          if (view.lkps && view.lkps.length > 0) {
            for (var li = 0; li < view.lkps.length; li++) {
              var lp = view.lkps[li];
              if (lp.classId === 'SS' || (state.turn - lp.turnSeen) > 2) continue;
              if (BB.dist(sh2.x, sh2.z, lp.x, lp.z) <= airR2) { probePt = { x: lp.x, z: lp.z }; break; }
            }
          }
          if (!probePt && prof.useBeliefGrid && airAmmo >= 3) {
            flushGridNorm();
            var peakA = findBestGridPeak(view, mem, mem.surfGrid, {
              ox: sh2.x, oz: sh2.z, minRange: 55, maxRange: airR2 - 2, stalenessGrid: mem.lastSurfScanTurn, staleWeight: 0.08
            });
            if (peakA.score > 1.5) probePt = peakA;
          }
          if (probePt) execFire(sh2, 'CARRIER_AIR', probePt.x, probePt.z);
        }
      }
      if (!sh2.hasFired && isWeaponReady(sh2, 'NAVAL_CANNON')) {
        var cvGun = pickBestTargetForWeapon(sh2, 'NAVAL_CANNON', seenEnemies);
        if (cvGun) execFire(sh2, 'NAVAL_CANNON', cvGun.enemy.x, cvGun.enemy.z);
      } else if (!sh2.hasFired && isWeaponReady(sh2, 'LIGHT_CANNON')) {
        var cvLg = pickBestTargetForWeapon(sh2, 'LIGHT_CANNON', seenEnemies);
        if (cvLg) execFire(sh2, 'LIGHT_CANNON', cvLg.enemy.x, cvLg.enemy.z);
      }
    }

    // WAVE 3: CRUISE_MISSILE Map-Wide Precision & Aegis Saturation Salvo!
    seenEnemies = getSeenEnemies();
    var mslShooters = [];
    for (var w3m = 0; w3m < myShips.length; w3m++) {
      var sm3 = myShips[w3m];
      if (!sm3.sunk && !sm3.hasFired && isWeaponReady(sm3, 'CRUISE_MISSILE')) mslShooters.push(sm3);
    }
    if (mslShooters.length > 0) {
      var surfaceSeen = seenEnemies.filter(function (e) { return !e.submerged && !e.sunk; });
      if (surfaceSeen.length > 0) {
        for (var mi = 0; mi < mslShooters.length; mi++) {
          var ms = mslShooters[mi];
          var mChoice = pickBestTargetForWeapon(ms, 'CRUISE_MISSILE', surfaceSeen);
          if (!mChoice) continue;
          if (prof.focusFire && mChoice.enemy.classId === 'FSG' && surfaceSeen.length > 1 && ms.weaponStates.CRUISE_MISSILE.ammo <= 1) continue;
          var mRes = execFire(ms, 'CRUISE_MISSILE', mChoice.enemy.x, mChoice.enemy.z);
          if (mRes.ok && !mRes.intercepted) {
            estEnemyHp[mChoice.enemy.id] = Math.max(0, (estEnemyHp[mChoice.enemy.id] || 0) - 92);
          }
        }
      } else if (prof.blindFire === 'TMA_FULL' && view.lkps && view.lkps.length > 0) {
        // ELITE TMA predictive blind-fire on fresh high-value LKP (keeps >=1 missile in reserve!)
        var freshLkp = view.lkps.filter(function (l) {
          return l.classId !== 'SS' && l.classId !== 'FSG' && (state.turn - l.turnSeen) <= 1;
        })[0];
        if (freshLkp && mslShooters[0].weaponStates.CRUISE_MISSILE.ammo >= 2) {
          var txM = freshLkp.x, tzM = freshLkp.z;
          var tmM = mem.tma[freshLkp.shipId];
          if (tmM) {
            var exM = BB.clamp(txM + tmM.vx * 0.65, 10, BB.MAP_SIZE - 10);
            var ezM = BB.clamp(tzM + tmM.vz * 0.65, 10, BB.MAP_SIZE - 10);
            if (!BB.MapGenerator.isLand(view.map, exM, ezM)) { txM = exM; tzM = ezM; }
          }
          execFire(mslShooters[0], 'CRUISE_MISSILE', txM, tzM);
        }
      }
    }

    // WAVE 4: Covert Submarine SEA_MINE Traps on approach vectors
    seenEnemies = getSeenEnemies();
    for (var w4 = 0; w4 < myShips.length; w4++) {
      var sh4 = myShips[w4];
      if (sh4.sunk || sh4.hasFired || !isWeaponReady(sh4, 'SEA_MINE')) continue;
      var threatVec = seenEnemies[0] || mem.aswHotspots[mem.aswHotspots.length - 1] || defaultFocus;
      var angM = Math.atan2(threatVec.z - sh4.z, threatVec.x - sh4.x);
      var distM = prof.useMinesSmart ? 14 : 10;
      var mx = BB.clamp(sh4.x + Math.cos(angM) * distM, 10, BB.MAP_SIZE - 10);
      var mz = BB.clamp(sh4.z + Math.sin(angM) * distM, 10, BB.MAP_SIZE - 10);
      var mw = BB.MapGenerator.findNearestWaterTile(view.map, mx, mz);
      var tooClose = false;
      var myMines = view.mines || [];
      for (var mni = 0; mni < myMines.length; mni++) {
        if (myMines[mni].side === side && BB.dist(mw.x, mw.z, myMines[mni].x, myMines[mni].z) < 11.0) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose && BB.dist(sh4.x, sh4.z, mw.x, mw.z) <= BB.WEAPONS.SEA_MINE.range) {
        execFire(sh4, 'SEA_MINE', mw.x, mw.z);
      }
    }

    // ======================== PHASE 5: POST-FIRE DISENGAGE, STEALTH JUKE & REGROUP ========================
    if (prof.reactiveEvasion || prof.multiStepJuke) {
      myShips = getMyAlive();
      seenEnemies = getSeenEnemies();
      for (var p5 = 0; p5 < myShips.length; p5++) {
        var s5 = myShips[p5];
        if (s5.sunk) continue;
        var rem5 = BB.getRemainingMoveRange(s5);
        if (rem5 < 8) continue;

        var threats5 = seenEnemies.length > 0 ? seenEnemies : (mem.aswHotspots.length > 0 ? mem.aswHotspots : [{ x: s5.x, z: foeHomeZ }]);

        // Submarines ALWAYS shoot-and-scoot after firing or sonar pinging (breaks counter-ping & missile bearing!)
        if (s5.classId === 'SS' && (s5.hasFired || s5.sonarActiveThisTurn || mem.subEvadeUntil[s5.id] >= state.turn)) {
          var ssJuke = findEvadePoint(view, s5, threats5, Math.min(rem5, 36), side, false, true);
          if (ssJuke) execMove(s5, ssJuke.x, ssJuke.z, rem5);
        } else if (prof.multiStepJuke && s5.classId === 'CV' && getWaterDistFromEnemies(view, side, s5.x, s5.z, seenEnemies) < 115) {
          var cvJuke = findEvadePoint(view, s5, seenEnemies, rem5, side, prof.useFogConceal, true);
          if (cvJuke) execMove(s5, cvJuke.x, cvJuke.z, rem5);
        } else if (prof.multiStepJuke && (s5.classId === 'FSG' || s5.classId === 'DD' || s5.classId === 'CA')) {
          var hpObj = BB.getShipTotalHp(s5);
          var lowHp = (hpObj.hp / Math.max(1, hpObj.maxHp)) < 0.55;
          var nearBb = seenEnemies.some(function (e) { return e.classId === 'BB' && BB.dist(s5.x, s5.z, e.x, e.z) <= 46; });
          if (lowHp || (s5.classId === 'FSG' && nearBb)) {
            var dkJuke = findEvadePoint(view, s5, seenEnemies.length ? seenEnemies : threats5, rem5, side, prof.useFogConceal, true);
            if (dkJuke) execMove(s5, dkJuke.x, dkJuke.z, rem5);
          }
        }
      }
    }

    // ======================== PHASE 6: SNAPSHOT OWN HP FOR NEXT-TURN HIT DETECTION ========================
    view = refreshView();
    snapshotOwnHp(view, mem, side);

    return { logs: logs, observedEvents: observedEvents };
  }

  BB.AI = {
    PROFILES: PROFILES,
    selectFleetDraft: selectFleetDraft,
    deployFleet: deployFleet,
    runTurn: runTurn
  };
})(window.BB = window.BB || {});
