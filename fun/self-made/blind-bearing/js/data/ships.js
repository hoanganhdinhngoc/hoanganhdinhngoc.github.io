(function (BB) {
  'use strict';

  BB.WEAPON_TIERS = {
    MAP_WIDE:      'MAP_WIDE',
    LONG_AIR:      'LONG_AIR',
    MID_ARTILLERY: 'MID_ARTILLERY',
    SHORT_TORPEDO: 'SHORT_TORPEDO'
  };

  BB.WEAPONS = {
    CRUISE_MISSILE: {
      id: 'CRUISE_MISSILE',
      nameKey: 'wpn_cruise',
      tier: BB.WEAPON_TIERS.MAP_WIDE,
      range: 450,
      minRange: 14,
      overIslands: true,
      losBlocked: false,
      ammo: 3,
      cooldown: 3,
      reconRadius: 0,
      silent: false,
      turreted: true,
      projectileKind: 'MISSILE',
      aegisInterceptable: true,
      sectionDamage: 105,
      splashFactor: 0.42,
      color: [1.0, 0.62, 0.25, 0.92],
      hex: '#FF9E40'
    },
    CARRIER_AIR: {
      id: 'CARRIER_AIR',
      nameKey: 'wpn_carrier_air',
      tier: BB.WEAPON_TIERS.LONG_AIR,
      range: 160,
      minRange: 8,
      overIslands: true,
      losBlocked: false,
      ammo: 6,
      cooldown: 1,
      reserveReloadTurns: 3,
      reconRadius: 44,
      silent: false,
      turreted: false,
      projectileKind: 'AIR_STRIKE',
      aegisInterceptable: true,
      sectionDamage: 64,
      splashFactor: 0.35,
      color: [0.48, 0.86, 1.0, 0.92],
      hex: '#7ADCFF'
    },
    CARRIER_CAP: {
      id: 'CARRIER_CAP',
      nameKey: 'wpn_carrier_cap',
      tier: BB.WEAPON_TIERS.LONG_AIR,
      range: 150,
      minRange: 6,
      overIslands: true,
      losBlocked: false,
      ammo: 6,
      cooldown: 0,
      reconRadius: 46,
      patrolRadius: 46,
      isCap: true,
      silent: false,
      turreted: false,
      projectileKind: 'AIR_CAP',
      aegisInterceptable: false,
      sectionDamage: 0,
      splashFactor: 0.0,
      color: [0.45, 1.0, 0.78, 0.92],
      hex: '#73FFC7'
    },
    HEAVY_BROADSIDE: {
      id: 'HEAVY_BROADSIDE',
      nameKey: 'wpn_heavy_broadside',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 42,
      minRange: 2,
      overIslands: false,
      losBlocked: true,
      ammo: -1,
      cooldown: 0,
      reconRadius: 0,
      silent: false,
      turreted: true,
      projectileKind: 'SHELL',
      aegisInterceptable: false,
      sectionDamage: 92,
      splashFactor: 0.40,
      color: [1.0, 0.82, 0.36, 0.92],
      hex: '#FFD15C'
    },
    NAVAL_CANNON: {
      id: 'NAVAL_CANNON',
      nameKey: 'wpn_naval_cannon',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 30,
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: -1,
      cooldown: 0,
      reconRadius: 0,
      silent: false,
      turreted: true,
      projectileKind: 'SHELL',
      aegisInterceptable: false,
      sectionDamage: 56,
      splashFactor: 0.32,
      color: [1.0, 0.82, 0.36, 0.92],
      hex: '#FFD15C'
    },
    LIGHT_CANNON: {
      id: 'LIGHT_CANNON',
      nameKey: 'wpn_light_cannon',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 22,
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: -1,
      cooldown: 0,
      reconRadius: 0,
      silent: false,
      turreted: true,
      projectileKind: 'SHELL',
      aegisInterceptable: false,
      sectionDamage: 36,
      splashFactor: 0.25,
      color: [0.95, 0.78, 0.42, 0.90],
      hex: '#F2C76B'
    },
    DEPTH_MISSILE: {
      id: 'DEPTH_MISSILE',
      nameKey: 'wpn_depth_missile',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 34,
      minRange: 2,
      overIslands: true,
      losBlocked: false,
      ammo: 5,
      cooldown: 1,
      reserveReloadTurns: 3,
      reconRadius: 0,
      silent: false,
      turreted: true,
      projectileKind: 'ROCKET',
      antiSub: true,
      aegisInterceptable: false,
      sectionDamage: 66,
      splashFactor: 0.35,
      color: [0.42, 0.98, 0.80, 0.92],
      hex: '#6BFACC'
    },
    TORPEDO: {
      id: 'TORPEDO',
      nameKey: 'wpn_torpedo',
      tier: BB.WEAPON_TIERS.SHORT_TORPEDO,
      range: 36,
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: 4,
      cooldown: 1,
      reserveReloadTurns: 3,
      reconRadius: 0,
      silent: true,
      turreted: true,
      projectileKind: 'TORPEDO',
      antiSub: true,
      aegisInterceptable: false,
      sectionDamage: 76,
      splashFactor: 0.40,
      color: [0.36, 0.94, 0.86, 0.92],
      hex: '#5CF0DB'
    },
    SILENT_TORPEDO: {
      id: 'SILENT_TORPEDO',
      nameKey: 'wpn_silent_torpedo',
      tier: BB.WEAPON_TIERS.SHORT_TORPEDO,
      range: 48,
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: 6,
      cooldown: 1,
      reserveReloadTurns: 3,
      reconRadius: 0,
      silent: true,
      turreted: true,
      projectileKind: 'TORPEDO',
      antiSub: true,
      aegisInterceptable: false,
      sectionDamage: 88,
      splashFactor: 0.42,
      color: [0.34, 0.95, 0.78, 0.95],
      hex: '#57F2C7'
    },
    SEA_MINE: {
      id: 'SEA_MINE',
      nameKey: 'wpn_sea_mine',
      tier: BB.WEAPON_TIERS.SHORT_TORPEDO,
      range: 18,
      minRange: 1,
      overIslands: false,
      losBlocked: false,
      ammo: 4,
      cooldown: 1,
      reconRadius: 0,
      silent: true,
      turreted: false,
      projectileKind: 'MINE',
      isMine: true,
      triggerRadius: 4.5,
      antiSub: true,
      aegisInterceptable: false,
      sectionDamage: 80,
      splashFactor: 0.45,
      color: [0.95, 0.52, 0.86, 0.92],
      hex: '#F285DC'
    }
  };

  BB.CLASS_ORDER = ['BB', 'CV', 'CA', 'DD', 'FSG', 'SS'];

  BB.SHIP_NAME_POOLS = {
    BLUE: {
      BB:  ['Vanguard', 'Missouri', 'Iowa', 'Hood', 'King George V', 'Yamato'],
      CV:  ['Enterprise', 'Nimitz', 'Yorktown', 'Ark Royal', 'Lexington', 'Hornet'],
      CA:  ['Ticonderoga', 'Belfast', 'Des Moines', 'Prinz Eugen', 'Takao', 'Baltimore'],
      DD:  ['Arleigh Burke', 'Zumwalt', 'Fletcher', 'Shimakaze', 'Daring', 'Spruance'],
      FSG: ['Visby', 'Freedom', 'Flower', 'Buyan', 'Saar', 'Braunschweig'],
      SS:  ['Seawolf', 'Virginia', 'Nautilus', 'Los Angeles', 'Astute', 'Ohio']
    },
    RED: {
      BB:  ['Sovetsky Soyuz', 'Kronshtadt', 'Bismarck', 'Tirpitz', 'Musashi', 'Richelieu'],
      CV:  ['Kuznetsov', 'Liaoning', 'Shandong', 'Graf Zeppelin', 'Zuikaku', 'Fujian'],
      CA:  ['Kirov', 'Moskva', 'Slava', 'Nanchang', 'Riga', 'Chapayev'],
      DD:  ['Udaloy', 'Sovremenny', 'Gorshkov', 'Renhai', 'Akizuki', 'Luyang'],
      FSG: ['Steregushchy', 'Karakurt', 'Nanuchka', 'Parchim', 'Jiangdao', 'Tarantul'],
      SS:  ['Yasen', 'Typhoon', 'Akula', 'Oscar', 'Kilo', 'Borei']
    }
  };

  // Distinct physical sizes & variable compartment topology per class:
  // CV=6 compartments, BB=5, CA=4, DD=3, SS=3, FSG=2 (vulnerable to 1-hit heavy kill!)
  BB.CLASSES = {
    CV: {
      id: 'CV',
      code: 'CV',
      nameKey: 'class_cv',
      length: 18.00,
      beam: 4.85,
      closeUpDist: 30.5,
      turretSlewRad: 1.85,
      canSubmerge: false,
      sectionSpecs: [
        { id: 'BOW_DECK',   role: 'FLIGHT',  labelKey: 'sec_bow_deck',   fracHp: 0.90 },
        { id: 'FWD_HANGAR', role: 'FLIGHT',  labelKey: 'sec_fwd_hangar', fracHp: 1.00 },
        { id: 'ISLAND',     role: 'RADAR',   labelKey: 'sec_island',     fracHp: 0.85 },
        { id: 'REACTOR',    role: 'ENGINE',  labelKey: 'sec_reactor',    fracHp: 1.15 },
        { id: 'AFT_HANGAR', role: 'WEAPONS', labelKey: 'sec_aft_hangar', fracHp: 1.00 },
        { id: 'STERN_PROP', role: 'ENGINE',  labelKey: 'sec_stern_prop', fracHp: 0.88 }
      ],
      variants: {
        FLEET_CV: {
          id: 'FLEET_CV', classId: 'CV',
          nameKey: 'var_fleet_cv', roleKey: 'role_fleet_cv',
          specialKeys: ['spec_air_strike', 'spec_cap_patrol'],
          baseSecHp: 90,
          speed: 11, radarRange: 40, radarArcDeg: 85, sonarRange: 12, visualRange: 18,
          signature: 1.30, aegisRadius: 0,
          weapons: ['CARRIER_AIR', 'CARRIER_CAP', 'LIGHT_CANNON'],
          airRangeBonus: 6, airReconBonus: 4
        },
        ESCORT_CV: {
          id: 'ESCORT_CV', classId: 'CV',
          nameKey: 'var_escort_cv', roleKey: 'role_escort_cv',
          specialKeys: ['spec_wide_radar', 'spec_cap_patrol'],
          baseSecHp: 76,
          speed: 14, radarRange: 46, radarArcDeg: 100, sonarRange: 16, visualRange: 20,
          signature: 1.12, aegisRadius: 0,
          weapons: ['CARRIER_AIR', 'CARRIER_CAP', 'NAVAL_CANNON'],
          airRangeBonus: -6, airReconBonus: 0
        }
      }
    },

    BB: {
      id: 'BB',
      code: 'BB',
      nameKey: 'class_bb',
      length: 13.80,
      beam: 2.65,
      closeUpDist: 24.0,
      turretSlewRad: 1.35,
      canSubmerge: false,
      sectionSpecs: [
        { id: 'FWD_TURRETS',  role: 'WEAPONS', labelKey: 'sec_fwd_turrets',  fracHp: 1.00 },
        { id: 'BRIDGE',       role: 'RADAR',   labelKey: 'sec_bridge',       fracHp: 0.92 },
        { id: 'MID_ENGINE',   role: 'ENGINE',  labelKey: 'sec_mid_engine',   fracHp: 1.18 },
        { id: 'AFT_TURRETS',  role: 'WEAPONS', labelKey: 'sec_aft_turrets',  fracHp: 1.00 },
        { id: 'STERN_RUDDER', role: 'ENGINE',  labelKey: 'sec_stern_rudder', fracHp: 0.86 }
      ],
      variants: {
        DREADNOUGHT_BB: {
          id: 'DREADNOUGHT_BB', classId: 'BB',
          nameKey: 'var_dreadnought_bb', roleKey: 'role_dreadnought_bb',
          specialKeys: ['spec_heavy_armor', 'spec_broadside'],
          baseSecHp: 118,
          speed: 9, radarRange: 36, radarArcDeg: 75, sonarRange: 10, visualRange: 18,
          signature: 1.25, aegisRadius: 0,
          weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON']
        },
        FAST_BB: {
          id: 'FAST_BB', classId: 'BB',
          nameKey: 'var_fast_bb', roleKey: 'role_fast_bb',
          specialKeys: ['spec_long_guns', 'spec_high_speed'],
          baseSecHp: 98,
          speed: 12, radarRange: 42, radarArcDeg: 85, sonarRange: 12, visualRange: 19,
          signature: 1.18, aegisRadius: 0,
          weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON'],
          artilleryRangeBonus: 6
        }
      }
    },

    CA: {
      id: 'CA',
      code: 'CA',
      nameKey: 'class_ca',
      length: 10.00,
      beam: 1.85,
      closeUpDist: 18.2,
      turretSlewRad: 2.15,
      canSubmerge: false,
      sectionSpecs: [
        { id: 'BOW_RADAR',  role: 'RADAR',   labelKey: 'sec_bow_radar',  fracHp: 0.94 },
        { id: 'CIC_AEGIS',  role: 'AEGIS',   labelKey: 'sec_cic_aegis',  fracHp: 1.02 },
        { id: 'MID_ENGINE', role: 'ENGINE',  labelKey: 'sec_mid_engine', fracHp: 1.08 },
        { id: 'STERN_GUNS', role: 'WEAPONS', labelKey: 'sec_stern_guns', fracHp: 0.94 }
      ],
      variants: {
        RADAR_CA: {
          id: 'RADAR_CA', classId: 'CA',
          nameKey: 'var_radar_ca', roleKey: 'role_radar_ca',
          specialKeys: ['spec_wide_radar', 'spec_torpedoes'],
          baseSecHp: 82,
          speed: 14, radarRange: 56, radarArcDeg: 112, sonarRange: 18, visualRange: 21,
          signature: 1.05, aegisRadius: 0,
          weapons: ['NAVAL_CANNON', 'TORPEDO']
        },
        AEGIS_CA: {
          id: 'AEGIS_CA', classId: 'CA',
          nameKey: 'var_aegis_ca', roleKey: 'role_aegis_ca',
          specialKeys: ['spec_aegis_shield', 'spec_asw'],
          baseSecHp: 88,
          speed: 14, radarRange: 48, radarArcDeg: 95, sonarRange: 20, visualRange: 19,
          signature: 1.02, aegisRadius: 22,
          weapons: ['NAVAL_CANNON', 'DEPTH_MISSILE']
        }
      }
    },

    DD: {
      id: 'DD',
      code: 'DD',
      nameKey: 'class_dd',
      length: 6.80,
      beam: 1.36,
      closeUpDist: 13.8,
      turretSlewRad: 2.75,
      canSubmerge: false,
      sectionSpecs: [
        { id: 'BOW_SONAR',  role: 'RADAR',   labelKey: 'sec_bow_sonar',  fracHp: 0.94 },
        { id: 'MID_ENGINE', role: 'ENGINE',  labelKey: 'sec_mid_engine', fracHp: 1.08 },
        { id: 'STERN_VLS',  role: 'WEAPONS', labelKey: 'sec_stern_vls',  fracHp: 0.96 }
      ],
      variants: {
        ASW_DD: {
          id: 'ASW_DD', classId: 'DD',
          nameKey: 'var_asw_dd', roleKey: 'role_asw_dd',
          specialKeys: ['spec_deep_sonar', 'spec_asw', 'spec_torpedoes'],
          baseSecHp: 64,
          speed: 17, radarRange: 38, radarArcDeg: 80, sonarRange: 36, visualRange: 17,
          signature: 0.85, aegisRadius: 0,
          weapons: ['DEPTH_MISSILE', 'TORPEDO', 'NAVAL_CANNON']
        },
        DDG_MISSILE: {
          id: 'DDG_MISSILE', classId: 'DD',
          nameKey: 'var_ddg_missile', roleKey: 'role_ddg_missile',
          specialKeys: ['spec_map_missile', 'spec_torpedoes', 'spec_balanced'],
          baseSecHp: 66,
          speed: 16, radarRange: 40, radarArcDeg: 85, sonarRange: 24, visualRange: 17,
          signature: 0.90, aegisRadius: 0,
          weapons: ['CRUISE_MISSILE', 'TORPEDO', 'NAVAL_CANNON']
        }
      }
    },

    FSG: {
      id: 'FSG',
      code: 'FSG',
      nameKey: 'class_fsg',
      length: 4.40,
      beam: 0.95,
      closeUpDist: 9.5,
      turretSlewRad: 3.25,
      canSubmerge: false,
      sectionSpecs: [
        { id: 'BOW_SENSORS',  role: 'RADAR',  labelKey: 'sec_bow_sensors',  fracHp: 1.00 },
        { id: 'STERN_ENGINE', role: 'ENGINE', labelKey: 'sec_stern_engine', fracHp: 1.00 }
      ],
      variants: {
        RECON_FSG: {
          id: 'RECON_FSG', classId: 'FSG',
          nameKey: 'var_recon_fsg', roleKey: 'role_recon_fsg',
          specialKeys: ['spec_low_sig', 'spec_high_speed'],
          baseSecHp: 42,
          speed: 22, radarRange: 42, radarArcDeg: 95, sonarRange: 20, visualRange: 22,
          signature: 0.55, aegisRadius: 0,
          weapons: ['LIGHT_CANNON', 'TORPEDO']
        },
        TORP_FSG: {
          id: 'TORP_FSG', classId: 'FSG',
          nameKey: 'var_torp_fsg', roleKey: 'role_torp_fsg',
          specialKeys: ['spec_low_sig', 'spec_torpedoes'],
          baseSecHp: 45,
          speed: 20, radarRange: 32, radarArcDeg: 75, sonarRange: 16, visualRange: 19,
          signature: 0.65, aegisRadius: 0,
          weapons: ['TORPEDO', 'LIGHT_CANNON']
        }
      }
    },

    SS: {
      id: 'SS',
      code: 'SS',
      nameKey: 'class_ss',
      length: 5.50,
      beam: 1.00,
      closeUpDist: 11.5,
      turretSlewRad: 2.0,
      canSubmerge: true,
      sectionSpecs: [
        { id: 'BOW_TUBES',    role: 'WEAPONS', labelKey: 'sec_bow_tubes',    fracHp: 0.96 },
        { id: 'CONNING_SAIL', role: 'RADAR',   labelKey: 'sec_conning_sail', fracHp: 1.00 },
        { id: 'STERN_DRIVE',  role: 'ENGINE',  labelKey: 'sec_stern_drive',  fracHp: 0.96 }
      ],
      variants: {
        ATTACK_SS: {
          id: 'ATTACK_SS', classId: 'SS',
          nameKey: 'var_attack_ss', roleKey: 'role_attack_ss',
          specialKeys: ['spec_subsurface', 'spec_sea_mines'],
          baseSecHp: 48,
          speed: 12, radarRange: 22, radarArcDeg: 65, sonarRange: 34, visualRange: 12,
          signature: 0.35, aegisRadius: 0,
          weapons: ['SILENT_TORPEDO', 'SEA_MINE']
        },
        SSGN_MISSILE: {
          id: 'SSGN_MISSILE', classId: 'SS',
          nameKey: 'var_ssgn_missile', roleKey: 'role_ssgn_missile',
          specialKeys: ['spec_subsurface', 'spec_map_missile', 'spec_sea_mines'],
          baseSecHp: 50,
          speed: 11, radarRange: 22, radarArcDeg: 65, sonarRange: 28, visualRange: 12,
          signature: 0.40, aegisRadius: 0,
          weapons: ['CRUISE_MISSILE', 'SILENT_TORPEDO', 'SEA_MINE']
        }
      }
    }
  };

  // Canonical visual scale hierarchy preserved automatically across all current & future .glb swaps:
  // FSG (4.4) < SS (5.5) < DD (6.8) < CA (10.0) < BB (13.8) < CV (18.0)
  BB.AIRCRAFT_TO_CV_RATIO = 0.078; // ~1.404u fighter on 18.0u CV (~7.8% of supercarrier length)
  BB.UNIT_VISUAL_LENGTHS = {
    FSG: 4.40,
    SS:  5.50,
    DD:  6.80,
    CA:  10.00,
    BB:  13.80,
    CV:  18.00,
    FIGHTER: 18.00 * BB.AIRCRAFT_TO_CV_RATIO
  };
  BB.getUnitTargetLength = function (unitKeyOrClassId) {
    var raw = String(unitKeyOrClassId || '').toUpperCase();
    if (/_FIGHTER$|^FIGHTER$/i.test(raw)) {
      var cvLen = (BB.CLASSES && BB.CLASSES.CV && BB.CLASSES.CV.length) || BB.UNIT_VISUAL_LENGTHS.CV;
      return cvLen * (BB.AIRCRAFT_TO_CV_RATIO || 0.078);
    }
    var cid = raw.replace(/^(UFN|CRN)_/, '');
    if (BB.CLASSES && BB.CLASSES[cid] && BB.CLASSES[cid].length) return BB.CLASSES[cid].length;
    return BB.UNIT_VISUAL_LENGTHS[cid] || 6.80;
  };

  BB.getVariant = function (variantId) {
    if (BB.FACTION_VARIANTS && BB.FACTION_VARIANTS[variantId]) {
      return BB.FACTION_VARIANTS[variantId];
    }
    var mappedId = BB.LEGACY_VARIANT_ALIAS && BB.LEGACY_VARIANT_ALIAS[variantId];
    if (mappedId && BB.FACTION_VARIANTS && BB.FACTION_VARIANTS[mappedId]) {
      return BB.FACTION_VARIANTS[mappedId];
    }
    for (var i = 0; i < BB.CLASS_ORDER.length; i++) {
      var cls = BB.CLASSES[BB.CLASS_ORDER[i]];
      if (cls.variants[variantId]) return cls.variants[variantId];
    }
    return (BB.FACTION_VARIANTS && BB.FACTION_VARIANTS.UFN_DREADNOUGHT_BB) || BB.CLASSES.BB.variants.DREADNOUGHT_BB;
  };

  BB.getFactionVariants = function (factionId) {
    var fid = (factionId === 'CRN') ? 'CRN' : 'UFN';
    var out = [];
    if (!BB.FACTION_VARIANTS) {
      for (var c = 0; c < BB.CLASS_ORDER.length; c++) {
        var cls = BB.CLASSES[BB.CLASS_ORDER[c]];
        var vk = Object.keys(cls.variants);
        for (var j = 0; j < vk.length; j++) out.push(cls.variants[vk[j]]);
      }
      return out;
    }
    var allKeys = Object.keys(BB.FACTION_VARIANTS);
    for (var ci = 0; ci < BB.CLASS_ORDER.length; ci++) {
      var cid = BB.CLASS_ORDER[ci];
      for (var k = 0; k < allKeys.length; k++) {
        var v = BB.FACTION_VARIANTS[allKeys[k]];
        if (v.faction === fid && v.classId === cid) out.push(v);
      }
    }
    return out;
  };

  BB.getVariantStats = function (variantId) {
    var v = BB.getVariant(variantId);
    var cls = BB.CLASSES[v.classId];
    var totalHp = Math.round(v.baseSecHp * cls.sectionSpecs.length);
    var maxWpnRange = 0;
    var alphaDamage = 0;
    var isMapWide = false;
    for (var i = 0; i < v.weapons.length; i++) {
      var wDef = BB.WEAPONS[v.weapons[i]];
      if (!wDef) continue;
      if (wDef.tier === BB.WEAPON_TIERS.MAP_WIDE) isMapWide = true;
      var effR = wDef.range;
      if (wDef.id === 'HEAVY_BROADSIDE' || wDef.id === 'NAVAL_CANNON') effR += (v.artilleryRangeBonus || 0);
      if (wDef.id === 'CARRIER_AIR' || wDef.id === 'CARRIER_CAP') effR += (v.airRangeBonus || 0);
      if (effR > maxWpnRange && !wDef.isCap) maxWpnRange = effR;
      if (wDef.sectionDamage > alphaDamage) alphaDamage = wDef.sectionDamage;
    }
    var armor = v.armor !== undefined ? v.armor : Math.min(96, Math.round((v.baseSecHp / 122) * 95));
    var stealthPct = Math.round(BB.clamp((1.4 - (v.signature || 1.0)) * 90, 8, 98));
    return {
      totalHp: totalHp,
      compartments: cls.sectionSpecs.length,
      armor: armor,
      speed: v.speed,
      radarRange: v.radarRange,
      radarArcDeg: v.radarArcDeg,
      sonarRange: v.sonarRange,
      visualRange: v.visualRange,
      maxWeaponRange: maxWpnRange,
      isMapWide: isMapWide,
      alphaDamage: alphaDamage,
      stealthPct: stealthPct,
      aegisRadius: v.aegisRadius || 0
    };
  };

  BB.buildSectionsForVariant = function (variantId) {
    var v = BB.getVariant(variantId);
    var cls = BB.CLASSES[v.classId];
    var out = [];
    for (var i = 0; i < cls.sectionSpecs.length; i++) {
      var sp = cls.sectionSpecs[i];
      var mhp = Math.round(v.baseSecHp * sp.fracHp);
      out.push({
        id: sp.id,
        role: sp.role,
        labelKey: sp.labelKey,
        hp: mhp,
        maxHp: mhp
      });
    }
    return out;
  };

  BB.getRoleFactor = function (ship, role) {
    if (!ship || !ship.sections || ship.sections.length === 0) return 1.0;
    var sumHp = 0, sumMax = 0, count = 0;
    for (var i = 0; i < ship.sections.length; i++) {
      var sec = ship.sections[i];
      if (sec.role === role) {
        sumHp += Math.max(0, sec.hp);
        sumMax += sec.maxHp;
        count++;
      }
    }
    if (count === 0) {
      for (var j = 0; j < ship.sections.length; j++) {
        sumHp += Math.max(0, ship.sections[j].hp);
        sumMax += ship.sections[j].maxHp;
      }
    }
    return sumMax > 0 ? (sumHp / sumMax) : 1.0;
  };

  BB.getShipTotalHp = function (ship) {
    var hp = 0, maxHp = 0, intact = 0;
    if (!ship || !ship.sections) return { hp: 0, maxHp: 0, intactCount: 0, totalCount: 0 };
    for (var i = 0; i < ship.sections.length; i++) {
      hp += Math.max(0, ship.sections[i].hp);
      maxHp += ship.sections[i].maxHp;
      if (ship.sections[i].hp > 0) intact++;
    }
    return { hp: hp, maxHp: maxHp, intactCount: intact, totalCount: ship.sections.length };
  };

  BB.getEffectiveSpeed = function (ship) {
    if (!ship) return 0;
    var v = BB.getVariant(ship.variantId);
    var f = BB.getRoleFactor(ship, 'ENGINE');
    var mul = f <= 0 ? 0.35 : (f < 0.65 ? (0.55 + f * 0.45) : 1.0);
    return Math.max(3, Math.round(v.speed * mul));
  };

  BB.getRemainingMoveRange = function (ship) {
    if (!ship || ship.sunk) return 0;
    var maxSpd = BB.getEffectiveSpeed(ship);
    var used = ship.moveUsed || 0;
    return Math.max(0, maxSpd - used);
  };

  BB.getEffectiveRadarRange = function (ship) {
    if (!ship) return 0;
    var v = BB.getVariant(ship.variantId);
    var f = BB.getRoleFactor(ship, 'RADAR');
    var mul = f <= 0 ? 0.30 : (f < 0.65 ? (0.45 + f * 0.55) : 1.0);
    return Math.max(6, Math.round(v.radarRange * mul));
  };

  BB.getEffectiveSonarRange = function (ship) {
    if (!ship) return 0;
    var v = BB.getVariant(ship.variantId);
    var f = BB.getRoleFactor(ship, 'RADAR');
    var mul = f <= 0 ? 0.40 : (f < 0.65 ? (0.60 + f * 0.40) : 1.0);
    return Math.max(5, Math.round(v.sonarRange * mul));
  };

  BB.getEffectiveWeaponRange = function (ship, weaponId) {
    var def = BB.WEAPONS[weaponId];
    if (!def) return 0;
    var v = BB.getVariant(ship.variantId);
    var r = def.range;
    if (weaponId === 'HEAVY_BROADSIDE' || weaponId === 'NAVAL_CANNON') r += (v.artilleryRangeBonus || 0);
    if (weaponId === 'CARRIER_AIR' || weaponId === 'CARRIER_CAP') r += (v.airRangeBonus || 0);
    var role = (weaponId === 'CARRIER_AIR' || weaponId === 'CARRIER_CAP') ? 'FLIGHT' : 'WEAPONS';
    var f = BB.getRoleFactor(ship, role);
    if (f <= 0) r = Math.max(def.minRange + 2, Math.round(r * 0.55));
    else if (f < 0.65) r = Math.max(def.minRange + 2, Math.round(r * 0.80));
    return r;
  };

  BB.isAegisOperational = function (ship) {
    if (!ship || ship.sunk) return false;
    var v = BB.getVariant(ship.variantId);
    if (!v.aegisRadius || v.aegisRadius <= 0) return false;
    return BB.getRoleFactor(ship, 'AEGIS') > 0.25;
  };

  BB.getSubMaxEndurance = function (ship, state) {
    var cfg = BB.SUB_ENDURANCE || { MAX: 5, DAMAGED_MAX: 3, DEADLOCK_MAX: 2 };
    var maxE = cfg.MAX;
    if (ship && ship.sections && ship.sections.length) {
      if (BB.getRoleFactor(ship, 'ENGINE') < 0.5 || BB.getRoleFactor(ship, 'RADAR') < 0.5) {
        maxE = Math.min(maxE, cfg.DAMAGED_MAX);
      }
    }
    if (state && state.deadlock && state.deadlock.active) {
      maxE = Math.min(maxE, cfg.DEADLOCK_MAX);
    }
    return maxE;
  };
})(window.BB = window.BB || {});
