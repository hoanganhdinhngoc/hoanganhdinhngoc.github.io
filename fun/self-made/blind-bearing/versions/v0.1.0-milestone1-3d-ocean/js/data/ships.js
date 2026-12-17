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
      range: 150,          // Entire 100x100 theater (diagonal ~141.4)
      minRange: 6,
      overIslands: true,
      losBlocked: false,
      ammo: 3,
      cooldown: 3,
      reconRadius: 0,
      silent: false,       // Incoming bearing reveals launch azimuth upon impact
      aegisInterceptable: true,
      sectionDamage: 65,
      color: [1.0, 0.62, 0.25, 0.92],
      hex: '#FF9E40'
    },
    CARRIER_AIR: {
      id: 'CARRIER_AIR',
      nameKey: 'wpn_carrier_air',
      tier: BB.WEAPON_TIERS.LONG_AIR,
      range: 42,           // Long operational reach (21 KM), NOT map-wide
      minRange: 4,
      overIslands: true,
      losBlocked: false,
      ammo: 6,
      cooldown: 1,
      reconRadius: 11,     // Reveals circular zone around strike coordinate
      silent: false,
      aegisInterceptable: true,
      sectionDamage: 48,
      color: [0.48, 0.86, 1.0, 0.92],
      hex: '#7ADCFF'
    },
    HEAVY_BROADSIDE: {
      id: 'HEAVY_BROADSIDE',
      nameKey: 'wpn_heavy_broadside',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 22,           // 11.0 KM direct/arcing heavy guns
      minRange: 2,
      overIslands: false,
      losBlocked: true,
      ammo: -1,
      cooldown: 0,
      reconRadius: 0,
      silent: false,
      aegisInterceptable: false,
      sectionDamage: 74,
      color: [1.0, 0.82, 0.36, 0.92],
      hex: '#FFD15C'
    },
    NAVAL_CANNON: {
      id: 'NAVAL_CANNON',
      nameKey: 'wpn_naval_cannon',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 20,           // 10.0 KM medium naval battery
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: -1,
      cooldown: 0,
      reconRadius: 0,
      silent: false,
      aegisInterceptable: false,
      sectionDamage: 44,
      color: [1.0, 0.82, 0.36, 0.92],
      hex: '#FFD15C'
    },
    LIGHT_CANNON: {
      id: 'LIGHT_CANNON',
      nameKey: 'wpn_light_cannon',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 15,           // 7.5 KM rapid-fire deck gun
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: -1,
      cooldown: 0,
      reconRadius: 0,
      silent: false,
      aegisInterceptable: false,
      sectionDamage: 28,
      color: [0.95, 0.78, 0.42, 0.90],
      hex: '#F2C76B'
    },
    DEPTH_MISSILE: {
      id: 'DEPTH_MISSILE',
      nameKey: 'wpn_depth_missile',
      tier: BB.WEAPON_TIERS.MID_ARTILLERY,
      range: 18,           // 9.0 KM ASW standoff depth charge rocket
      minRange: 1,
      overIslands: true,
      losBlocked: false,
      ammo: 4,
      cooldown: 1,
      reconRadius: 0,
      silent: false,
      antiSub: true,
      aegisInterceptable: false,
      sectionDamage: 56,
      color: [0.42, 0.98, 0.80, 0.92],
      hex: '#6BFACC'
    },
    TORPEDO: {
      id: 'TORPEDO',
      nameKey: 'wpn_torpedo',
      tier: BB.WEAPON_TIERS.SHORT_TORPEDO,
      range: 13,           // 6.5 KM surface torpedo spread
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: 4,
      cooldown: 1,
      reconRadius: 0,
      silent: true,
      aegisInterceptable: false,
      sectionDamage: 66,
      color: [0.36, 0.94, 0.86, 0.92],
      hex: '#5CF0DB'
    },
    SILENT_TORPEDO: {
      id: 'SILENT_TORPEDO',
      nameKey: 'wpn_silent_torpedo',
      tier: BB.WEAPON_TIERS.SHORT_TORPEDO,
      range: 15,           // 7.5 KM heavyweight submarine torpedo
      minRange: 1,
      overIslands: false,
      losBlocked: true,
      ammo: 6,
      cooldown: 1,
      reconRadius: 0,
      silent: true,        // Completely silent, zero coordinate leak
      aegisInterceptable: false,
      sectionDamage: 78,
      color: [0.34, 0.95, 0.78, 0.95],
      hex: '#57F2C7'
    }
  };

  BB.CLASS_ORDER = ['BB', 'CV', 'CA', 'DD', 'FSG', 'SS'];

  BB.CLASSES = {
    CV: {
      id: 'CV',
      code: 'CV',
      nameKey: 'class_cv',
      length: 3.60,
      beam: 0.94,
      visualScale: 1.0,
      closeUpDist: 7.4,
      canSubmerge: false,
      variants: {
        FLEET_CV: {
          id: 'FLEET_CV',
          classId: 'CV',
          nameKey: 'var_fleet_cv',
          roleKey: 'role_fleet_cv',
          speed: 7,
          turnRateDeg: 45,
          radarRange: 26,
          radarArcDeg: 85,
          sonarRange: 8,
          visualRange: 12,
          signature: 1.30,
          aegisRadius: 0,
          weapons: ['CARRIER_AIR', 'LIGHT_CANNON'],
          sectionMaxHp: { BOW: 95, MIDSHIP: 120, STERN: 105 },
          airRangeBonus: 2,
          airReconBonus: 3
        },
        ESCORT_CV: {
          id: 'ESCORT_CV',
          classId: 'CV',
          nameKey: 'var_escort_cv',
          roleKey: 'role_escort_cv',
          speed: 9,
          turnRateDeg: 60,
          radarRange: 30,
          radarArcDeg: 100,
          sonarRange: 12,
          visualRange: 13,
          signature: 1.12,
          aegisRadius: 0,
          weapons: ['CARRIER_AIR', 'NAVAL_CANNON'],
          sectionMaxHp: { BOW: 85, MIDSHIP: 100, STERN: 90 },
          airRangeBonus: -4,
          airReconBonus: 0
        }
      }
    },

    DD: {
      id: 'DD',
      code: 'DD',
      nameKey: 'class_dd',
      length: 2.15,
      beam: 0.42,
      visualScale: 1.0,
      closeUpDist: 5.5,
      canSubmerge: false,
      variants: {
        ASW_DD: {
          id: 'ASW_DD',
          classId: 'DD',
          nameKey: 'var_asw_dd',
          roleKey: 'role_asw_dd',
          speed: 11,
          turnRateDeg: 90,
          radarRange: 24,
          radarArcDeg: 80,
          sonarRange: 24,
          visualRange: 11,
          signature: 0.85,
          aegisRadius: 0,
          weapons: ['DEPTH_MISSILE', 'NAVAL_CANNON'],
          sectionMaxHp: { BOW: 70, MIDSHIP: 80, STERN: 70 }
        },
        DDG_MISSILE: {
          id: 'DDG_MISSILE',
          classId: 'DD',
          nameKey: 'var_ddg_missile',
          roleKey: 'role_ddg_missile',
          speed: 10,
          turnRateDeg: 80,
          radarRange: 26,
          radarArcDeg: 85,
          sonarRange: 16,
          visualRange: 11,
          signature: 0.90,
          aegisRadius: 0,
          weapons: ['CRUISE_MISSILE', 'NAVAL_CANNON'],
          sectionMaxHp: { BOW: 70, MIDSHIP: 80, STERN: 75 }
        }
      }
    },

    CA: {
      id: 'CA',
      code: 'CA',
      nameKey: 'class_ca',
      length: 2.55,
      beam: 0.50,
      visualScale: 1.0,
      closeUpDist: 5.9,
      canSubmerge: false,
      variants: {
        RADAR_CA: {
          id: 'RADAR_CA',
          classId: 'CA',
          nameKey: 'var_radar_ca',
          roleKey: 'role_radar_ca',
          speed: 9,
          turnRateDeg: 70,
          radarRange: 38,
          radarArcDeg: 110,
          sonarRange: 12,
          visualRange: 14,
          signature: 1.05,
          aegisRadius: 0,
          weapons: ['NAVAL_CANNON', 'TORPEDO'],
          sectionMaxHp: { BOW: 90, MIDSHIP: 105, STERN: 90 }
        },
        AEGIS_CA: {
          id: 'AEGIS_CA',
          classId: 'CA',
          nameKey: 'var_aegis_ca',
          roleKey: 'role_aegis_ca',
          speed: 9,
          turnRateDeg: 70,
          radarRange: 32,
          radarArcDeg: 95,
          sonarRange: 14,
          visualRange: 12,
          signature: 1.02,
          aegisRadius: 16,   // Active AA / CIWS umbrella against aircraft & passing cruise missiles
          weapons: ['NAVAL_CANNON', 'DEPTH_MISSILE'],
          sectionMaxHp: { BOW: 95, MIDSHIP: 110, STERN: 95 }
        }
      }
    },

    BB: {
      id: 'BB',
      code: 'BB',
      nameKey: 'class_bb',
      length: 3.25,
      beam: 0.68,
      visualScale: 1.0,
      closeUpDist: 6.8,
      canSubmerge: false,
      variants: {
        DREADNOUGHT_BB: {
          id: 'DREADNOUGHT_BB',
          classId: 'BB',
          nameKey: 'var_dreadnought_bb',
          roleKey: 'role_dreadnought_bb',
          speed: 6,
          turnRateDeg: 45,
          radarRange: 24,
          radarArcDeg: 75,
          sonarRange: 6,
          visualRange: 12,
          signature: 1.25,
          aegisRadius: 0,
          weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON'],
          sectionMaxHp: { BOW: 140, MIDSHIP: 170, STERN: 140 }
        },
        FAST_BB: {
          id: 'FAST_BB',
          classId: 'BB',
          nameKey: 'var_fast_bb',
          roleKey: 'role_fast_bb',
          speed: 8,
          turnRateDeg: 55,
          radarRange: 28,
          radarArcDeg: 85,
          sonarRange: 8,
          visualRange: 13,
          signature: 1.18,
          aegisRadius: 0,
          weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON'],
          artilleryRangeBonus: 4,
          sectionMaxHp: { BOW: 120, MIDSHIP: 145, STERN: 120 }
        }
      }
    },

    FSG: {
      id: 'FSG',
      code: 'FSG',
      nameKey: 'class_fsg',
      length: 1.45,
      beam: 0.30,
      visualScale: 1.0,
      closeUpDist: 4.3,
      canSubmerge: false,
      variants: {
        RECON_FSG: {
          id: 'RECON_FSG',
          classId: 'FSG',
          nameKey: 'var_recon_fsg',
          roleKey: 'role_recon_fsg',
          speed: 14,
          turnRateDeg: 130,
          radarRange: 26,
          radarArcDeg: 95,
          sonarRange: 14,
          visualRange: 15,
          signature: 0.55,  // Stealth reduced radar signature
          aegisRadius: 0,
          weapons: ['LIGHT_CANNON', 'TORPEDO'],
          sectionMaxHp: { BOW: 45, MIDSHIP: 55, STERN: 45 }
        },
        TORP_FSG: {
          id: 'TORP_FSG',
          classId: 'FSG',
          nameKey: 'var_torp_fsg',
          roleKey: 'role_torp_fsg',
          speed: 13,
          turnRateDeg: 120,
          radarRange: 20,
          radarArcDeg: 75,
          sonarRange: 10,
          visualRange: 13,
          signature: 0.65,
          aegisRadius: 0,
          weapons: ['TORPEDO', 'LIGHT_CANNON'],
          sectionMaxHp: { BOW: 50, MIDSHIP: 60, STERN: 50 }
        }
      }
    },

    SS: {
      id: 'SS',
      code: 'SS',
      nameKey: 'class_ss',
      length: 1.95,
      beam: 0.32,
      visualScale: 1.0,
      closeUpDist: 5.0,
      canSubmerge: true,
      variants: {
        ATTACK_SS: {
          id: 'ATTACK_SS',
          classId: 'SS',
          nameKey: 'var_attack_ss',
          roleKey: 'role_attack_ss',
          speed: 8,
          turnRateDeg: 85,
          radarRange: 14,  // Surfaced periscope radar only
          radarArcDeg: 65,
          sonarRange: 22,
          visualRange: 8,
          signature: 0.35,
          aegisRadius: 0,
          weapons: ['SILENT_TORPEDO'],
          sectionMaxHp: { BOW: 55, MIDSHIP: 65, STERN: 55 }
        },
        SSGN_MISSILE: {
          id: 'SSGN_MISSILE',
          classId: 'SS',
          nameKey: 'var_ssgn_missile',
          roleKey: 'role_ssgn_missile',
          speed: 7,
          turnRateDeg: 75,
          radarRange: 14,
          radarArcDeg: 65,
          sonarRange: 18,
          visualRange: 8,
          signature: 0.40,
          aegisRadius: 0,
          weapons: ['CRUISE_MISSILE', 'SILENT_TORPEDO'],
          sectionMaxHp: { BOW: 55, MIDSHIP: 70, STERN: 60 }
        }
      }
    }
  };

  BB.getVariant = function (variantId) {
    for (var i = 0; i < BB.CLASS_ORDER.length; i++) {
      var cls = BB.CLASSES[BB.CLASS_ORDER[i]];
      if (cls.variants[variantId]) return cls.variants[variantId];
    }
    return BB.CLASSES.BB.variants.DREADNOUGHT_BB;
  };

  BB.getEffectiveWeaponRange = function (ship, weaponId) {
    var def = BB.WEAPONS[weaponId];
    if (!def) return 0;
    var variant = BB.getVariant(ship.variantId);
    var r = def.range;
    if (weaponId === 'HEAVY_BROADSIDE' || weaponId === 'NAVAL_CANNON') {
      r += (variant.artilleryRangeBonus || 0);
    }
    if (weaponId === 'CARRIER_AIR') {
      r += (variant.airRangeBonus || 0);
    }
    // Modular hull damage penalty on STERN (Weapons)
    var stern = ship.sections && ship.sections.STERN;
    if (stern) {
      if (stern.hp <= 0) r = Math.max(def.minRange + 1, Math.round(r * 0.55));
      else if (stern.hp < stern.maxHp * 0.6) r = Math.max(def.minRange + 1, Math.round(r * 0.80));
    }
    return r;
  };

  BB.getEffectiveRadarRange = function (ship) {
    if (!ship) return 0;
    var variant = BB.getVariant(ship.variantId);
    var r = variant.radarRange || 0;
    var bow = ship.sections && ship.sections.BOW;
    if (bow) {
      if (bow.hp <= 0) r = Math.round(r * 0.35);
      else if (bow.hp < bow.maxHp * 0.6) r = Math.round(r * 0.68);
    }
    return r;
  };

  BB.getEffectiveSpeed = function (ship) {
    if (!ship) return 0;
    var variant = BB.getVariant(ship.variantId);
    var sp = variant.speed || 6;
    var mid = ship.sections && ship.sections.MIDSHIP;
    if (mid) {
      if (mid.hp <= 0) sp = Math.max(2, Math.round(sp * 0.45));
      else if (mid.hp < mid.maxHp * 0.6) sp = Math.max(3, Math.round(sp * 0.72));
    }
    return sp;
  };
})(window.BB = window.BB || {});
