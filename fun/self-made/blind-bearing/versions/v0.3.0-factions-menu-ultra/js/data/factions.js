(function (BB) {
  'use strict';

  BB.FACTION_ORDER = ['UFN', 'CRN'];

  BB.FACTIONS = {
    UFN: {
      id: 'UFN',
      shortCode: 'UFN',
      nameKey: 'fac_UFN_name',
      shortKey: 'fac_UFN_short',
      taglineKey: 'fac_UFN_tagline',
      doctrineKey: 'fac_UFN_doctrine',
      accentHex: '#7adcff',
      borderHex: '#88ffee',
      glowRgba: 'rgba(122, 220, 255, 0.28)',
      defaultDraft: [
        'UFN_DREADNOUGHT_BB',
        'UFN_SUPERCARRIER_CV',
        'UFN_AEGIS_CA',
        'UFN_DDG_MISSILE',
        'UFN_RECON_FSG',
        'UFN_SSGN_MISSILE'
      ]
    },
    CRN: {
      id: 'CRN',
      shortCode: 'CRN',
      nameKey: 'fac_CRN_name',
      shortKey: 'fac_CRN_short',
      taglineKey: 'fac_CRN_tagline',
      doctrineKey: 'fac_CRN_doctrine',
      accentHex: '#ff7b7e',
      borderHex: '#ffb86c',
      glowRgba: 'rgba(255, 123, 126, 0.28)',
      defaultDraft: [
        'CRN_BASTION_BB',
        'CRN_EMALS_CV',
        'CRN_RENHAI_CA',
        'CRN_DDG_MISSILE',
        'CRN_MISSILE_FSG',
        'CRN_SSGN_MISSILE'
      ]
    }
  };

  // Authentic naval variants for UFN (US Navy doctrine) & CRN (Chinese PLAN doctrine)
  BB.FACTION_VARIANTS = {
    // ======================== UNION FEDERATION NAVY (UFN) ========================
    UFN_DREADNOUGHT_BB: {
      id: 'UFN_DREADNOUGHT_BB', faction: 'UFN', classId: 'BB',
      nameKey: 'var_ufn_dreadnought_bb', roleKey: 'role_ufn_dreadnought_bb',
      loreKey: 'lore_ufn_dreadnought_bb', strengthsKey: 'str_ufn_dreadnought_bb', weaknessesKey: 'wk_ufn_dreadnought_bb',
      specialKeys: ['spec_heavy_armor', 'spec_broadside', 'spec_balanced'],
      armor: 95, baseSecHp: 120, speed: 9, radarRange: 38, radarArcDeg: 80, sonarRange: 11, visualRange: 18,
      signature: 1.24, aegisRadius: 0, weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON']
    },
    UFN_FAST_BB: {
      id: 'UFN_FAST_BB', faction: 'UFN', classId: 'BB',
      nameKey: 'var_ufn_fast_bb', roleKey: 'role_ufn_fast_bb',
      loreKey: 'lore_ufn_fast_bb', strengthsKey: 'str_ufn_fast_bb', weaknessesKey: 'wk_ufn_fast_bb',
      specialKeys: ['spec_long_guns', 'spec_high_speed'],
      armor: 82, baseSecHp: 98, speed: 12, radarRange: 44, radarArcDeg: 88, sonarRange: 12, visualRange: 19,
      signature: 1.18, aegisRadius: 0, weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON'], artilleryRangeBonus: 6
    },
    UFN_SUPERCARRIER_CV: {
      id: 'UFN_SUPERCARRIER_CV', faction: 'UFN', classId: 'CV',
      nameKey: 'var_ufn_supercarrier_cv', roleKey: 'role_ufn_supercarrier_cv',
      loreKey: 'lore_ufn_supercarrier_cv', strengthsKey: 'str_ufn_supercarrier_cv', weaknessesKey: 'wk_ufn_supercarrier_cv',
      specialKeys: ['spec_air_strike', 'spec_cap_patrol'],
      armor: 72, baseSecHp: 92, speed: 11, radarRange: 40, radarArcDeg: 85, sonarRange: 12, visualRange: 18,
      signature: 1.30, aegisRadius: 0, weapons: ['CARRIER_AIR', 'CARRIER_CAP', 'LIGHT_CANNON'],
      airRangeBonus: 8, airReconBonus: 5
    },
    UFN_ESCORT_CV: {
      id: 'UFN_ESCORT_CV', faction: 'UFN', classId: 'CV',
      nameKey: 'var_ufn_escort_cv', roleKey: 'role_ufn_escort_cv',
      loreKey: 'lore_ufn_escort_cv', strengthsKey: 'str_ufn_escort_cv', weaknessesKey: 'wk_ufn_escort_cv',
      specialKeys: ['spec_wide_radar', 'spec_cap_patrol', 'spec_high_speed'],
      armor: 60, baseSecHp: 76, speed: 14, radarRange: 48, radarArcDeg: 102, sonarRange: 16, visualRange: 20,
      signature: 1.12, aegisRadius: 0, weapons: ['CARRIER_AIR', 'CARRIER_CAP', 'NAVAL_CANNON'],
      airRangeBonus: -4, airReconBonus: 2
    },
    UFN_AEGIS_CA: {
      id: 'UFN_AEGIS_CA', faction: 'UFN', classId: 'CA',
      nameKey: 'var_ufn_aegis_ca', roleKey: 'role_ufn_aegis_ca',
      loreKey: 'lore_ufn_aegis_ca', strengthsKey: 'str_ufn_aegis_ca', weaknessesKey: 'wk_ufn_aegis_ca',
      specialKeys: ['spec_aegis_shield', 'spec_asw', 'spec_wide_radar'],
      armor: 74, baseSecHp: 88, speed: 14, radarRange: 50, radarArcDeg: 98, sonarRange: 22, visualRange: 20,
      signature: 1.00, aegisRadius: 24, weapons: ['NAVAL_CANNON', 'DEPTH_MISSILE']
    },
    UFN_STRIKE_CA: {
      id: 'UFN_STRIKE_CA', faction: 'UFN', classId: 'CA',
      nameKey: 'var_ufn_strike_ca', roleKey: 'role_ufn_strike_ca',
      loreKey: 'lore_ufn_strike_ca', strengthsKey: 'str_ufn_strike_ca', weaknessesKey: 'wk_ufn_strike_ca',
      specialKeys: ['spec_wide_radar', 'spec_torpedoes'],
      armor: 68, baseSecHp: 82, speed: 14, radarRange: 56, radarArcDeg: 112, sonarRange: 18, visualRange: 21,
      signature: 1.04, aegisRadius: 0, weapons: ['NAVAL_CANNON', 'TORPEDO']
    },
    UFN_DDG_MISSILE: {
      id: 'UFN_DDG_MISSILE', faction: 'UFN', classId: 'DD',
      nameKey: 'var_ufn_ddg_missile', roleKey: 'role_ufn_ddg_missile',
      loreKey: 'lore_ufn_ddg_missile', strengthsKey: 'str_ufn_ddg_missile', weaknessesKey: 'wk_ufn_ddg_missile',
      specialKeys: ['spec_map_missile', 'spec_balanced'],
      armor: 54, baseSecHp: 66, speed: 16, radarRange: 42, radarArcDeg: 88, sonarRange: 25, visualRange: 18,
      signature: 0.88, aegisRadius: 0, weapons: ['CRUISE_MISSILE', 'NAVAL_CANNON']
    },
    UFN_ASW_DD: {
      id: 'UFN_ASW_DD', faction: 'UFN', classId: 'DD',
      nameKey: 'var_ufn_asw_dd', roleKey: 'role_ufn_asw_dd',
      loreKey: 'lore_ufn_asw_dd', strengthsKey: 'str_ufn_asw_dd', weaknessesKey: 'wk_ufn_asw_dd',
      specialKeys: ['spec_deep_sonar', 'spec_asw'],
      armor: 50, baseSecHp: 64, speed: 17, radarRange: 38, radarArcDeg: 82, sonarRange: 38, visualRange: 17,
      signature: 0.84, aegisRadius: 0, weapons: ['DEPTH_MISSILE', 'NAVAL_CANNON']
    },
    UFN_RECON_FSG: {
      id: 'UFN_RECON_FSG', faction: 'UFN', classId: 'FSG',
      nameKey: 'var_ufn_recon_fsg', roleKey: 'role_ufn_recon_fsg',
      loreKey: 'lore_ufn_recon_fsg', strengthsKey: 'str_ufn_recon_fsg', weaknessesKey: 'wk_ufn_recon_fsg',
      specialKeys: ['spec_low_sig', 'spec_high_speed'],
      armor: 26, baseSecHp: 42, speed: 23, radarRange: 44, radarArcDeg: 96, sonarRange: 20, visualRange: 22,
      signature: 0.52, aegisRadius: 0, weapons: ['LIGHT_CANNON', 'TORPEDO']
    },
    UFN_TORP_FSG: {
      id: 'UFN_TORP_FSG', faction: 'UFN', classId: 'FSG',
      nameKey: 'var_ufn_torp_fsg', roleKey: 'role_ufn_torp_fsg',
      loreKey: 'lore_ufn_torp_fsg', strengthsKey: 'str_ufn_torp_fsg', weaknessesKey: 'wk_ufn_torp_fsg',
      specialKeys: ['spec_low_sig', 'spec_torpedoes'],
      armor: 30, baseSecHp: 44, speed: 20, radarRange: 34, radarArcDeg: 78, sonarRange: 16, visualRange: 19,
      signature: 0.62, aegisRadius: 0, weapons: ['TORPEDO', 'LIGHT_CANNON']
    },
    UFN_ATTACK_SS: {
      id: 'UFN_ATTACK_SS', faction: 'UFN', classId: 'SS',
      nameKey: 'var_ufn_attack_ss', roleKey: 'role_ufn_attack_ss',
      loreKey: 'lore_ufn_attack_ss', strengthsKey: 'str_ufn_attack_ss', weaknessesKey: 'wk_ufn_attack_ss',
      specialKeys: ['spec_subsurface', 'spec_sea_mines'],
      armor: 36, baseSecHp: 48, speed: 13, radarRange: 22, radarArcDeg: 65, sonarRange: 36, visualRange: 12,
      signature: 0.32, aegisRadius: 0, weapons: ['SILENT_TORPEDO', 'SEA_MINE']
    },
    UFN_SSGN_MISSILE: {
      id: 'UFN_SSGN_MISSILE', faction: 'UFN', classId: 'SS',
      nameKey: 'var_ufn_ssgn_missile', roleKey: 'role_ufn_ssgn_missile',
      loreKey: 'lore_ufn_ssgn_missile', strengthsKey: 'str_ufn_ssgn_missile', weaknessesKey: 'wk_ufn_ssgn_missile',
      specialKeys: ['spec_subsurface', 'spec_map_missile', 'spec_sea_mines'],
      armor: 40, baseSecHp: 50, speed: 12, radarRange: 22, radarArcDeg: 65, sonarRange: 30, visualRange: 12,
      signature: 0.36, aegisRadius: 0, weapons: ['CRUISE_MISSILE', 'SILENT_TORPEDO', 'SEA_MINE']
    },

    // ======================== CANGZHOU REPUBLIC NAVY (CRN) ========================
    CRN_BASTION_BB: {
      id: 'CRN_BASTION_BB', faction: 'CRN', classId: 'BB',
      nameKey: 'var_crn_bastion_bb', roleKey: 'role_crn_bastion_bb',
      loreKey: 'lore_crn_bastion_bb', strengthsKey: 'str_crn_bastion_bb', weaknessesKey: 'wk_crn_bastion_bb',
      specialKeys: ['spec_heavy_armor', 'spec_broadside'],
      armor: 98, baseSecHp: 122, speed: 9, radarRange: 36, radarArcDeg: 75, sonarRange: 10, visualRange: 18,
      signature: 1.28, aegisRadius: 0, weapons: ['HEAVY_BROADSIDE', 'NAVAL_CANNON']
    },
    CRN_MISSILE_BB: {
      id: 'CRN_MISSILE_BB', faction: 'CRN', classId: 'BB',
      nameKey: 'var_crn_missile_bb', roleKey: 'role_crn_missile_bb',
      loreKey: 'lore_crn_missile_bb', strengthsKey: 'str_crn_missile_bb', weaknessesKey: 'wk_crn_missile_bb',
      specialKeys: ['spec_long_guns', 'spec_map_missile'],
      armor: 84, baseSecHp: 100, speed: 11, radarRange: 42, radarArcDeg: 85, sonarRange: 12, visualRange: 18,
      signature: 1.20, aegisRadius: 0, weapons: ['HEAVY_BROADSIDE', 'CRUISE_MISSILE'], artilleryRangeBonus: 4
    },
    CRN_EMALS_CV: {
      id: 'CRN_EMALS_CV', faction: 'CRN', classId: 'CV',
      nameKey: 'var_crn_emals_cv', roleKey: 'role_crn_emals_cv',
      loreKey: 'lore_crn_emals_cv', strengthsKey: 'str_crn_emals_cv', weaknessesKey: 'wk_crn_emals_cv',
      specialKeys: ['spec_air_strike', 'spec_cap_patrol', 'spec_high_speed'],
      armor: 74, baseSecHp: 90, speed: 12, radarRange: 42, radarArcDeg: 90, sonarRange: 14, visualRange: 19,
      signature: 1.26, aegisRadius: 0, weapons: ['CARRIER_AIR', 'CARRIER_CAP', 'LIGHT_CANNON'],
      airRangeBonus: 5, airReconBonus: 4
    },
    CRN_SKIJUMP_CV: {
      id: 'CRN_SKIJUMP_CV', faction: 'CRN', classId: 'CV',
      nameKey: 'var_crn_skijump_cv', roleKey: 'role_crn_skijump_cv',
      loreKey: 'lore_crn_skijump_cv', strengthsKey: 'str_crn_skijump_cv', weaknessesKey: 'wk_crn_skijump_cv',
      specialKeys: ['spec_heavy_armor', 'spec_cap_patrol'],
      armor: 78, baseSecHp: 84, speed: 13, radarRange: 46, radarArcDeg: 98, sonarRange: 15, visualRange: 19,
      signature: 1.18, aegisRadius: 0, weapons: ['CARRIER_AIR', 'CARRIER_CAP', 'NAVAL_CANNON'],
      airRangeBonus: -5, airReconBonus: 1
    },
    CRN_RENHAI_CA: {
      id: 'CRN_RENHAI_CA', faction: 'CRN', classId: 'CA',
      nameKey: 'var_crn_renhai_ca', roleKey: 'role_crn_renhai_ca',
      loreKey: 'lore_crn_renhai_ca', strengthsKey: 'str_crn_renhai_ca', weaknessesKey: 'wk_crn_renhai_ca',
      specialKeys: ['spec_aegis_shield', 'spec_map_missile', 'spec_wide_radar'],
      armor: 76, baseSecHp: 90, speed: 14, radarRange: 52, radarArcDeg: 100, sonarRange: 19, visualRange: 20,
      signature: 1.00, aegisRadius: 21, weapons: ['CRUISE_MISSILE', 'NAVAL_CANNON']
    },
    CRN_RADAR_CA: {
      id: 'CRN_RADAR_CA', faction: 'CRN', classId: 'CA',
      nameKey: 'var_crn_radar_ca', roleKey: 'role_crn_radar_ca',
      loreKey: 'lore_crn_radar_ca', strengthsKey: 'str_crn_radar_ca', weaknessesKey: 'wk_crn_radar_ca',
      specialKeys: ['spec_wide_radar', 'spec_asw'],
      armor: 70, baseSecHp: 84, speed: 14, radarRange: 58, radarArcDeg: 114, sonarRange: 20, visualRange: 21,
      signature: 1.05, aegisRadius: 0, weapons: ['NAVAL_CANNON', 'DEPTH_MISSILE']
    },
    CRN_DDG_MISSILE: {
      id: 'CRN_DDG_MISSILE', faction: 'CRN', classId: 'DD',
      nameKey: 'var_crn_ddg_missile', roleKey: 'role_crn_ddg_missile',
      loreKey: 'lore_crn_ddg_missile', strengthsKey: 'str_crn_ddg_missile', weaknessesKey: 'wk_crn_ddg_missile',
      specialKeys: ['spec_map_missile', 'spec_torpedoes'],
      armor: 56, baseSecHp: 68, speed: 16, radarRange: 41, radarArcDeg: 86, sonarRange: 22, visualRange: 17,
      signature: 0.90, aegisRadius: 0, weapons: ['CRUISE_MISSILE', 'NAVAL_CANNON']
    },
    CRN_ASW_DD: {
      id: 'CRN_ASW_DD', faction: 'CRN', classId: 'DD',
      nameKey: 'var_crn_asw_dd', roleKey: 'role_crn_asw_dd',
      loreKey: 'lore_crn_asw_dd', strengthsKey: 'str_crn_asw_dd', weaknessesKey: 'wk_crn_asw_dd',
      specialKeys: ['spec_deep_sonar', 'spec_asw', 'spec_torpedoes'],
      armor: 52, baseSecHp: 65, speed: 17, radarRange: 38, radarArcDeg: 82, sonarRange: 36, visualRange: 17,
      signature: 0.85, aegisRadius: 0, weapons: ['DEPTH_MISSILE', 'TORPEDO', 'NAVAL_CANNON']
    },
    CRN_MISSILE_FSG: {
      id: 'CRN_MISSILE_FSG', faction: 'CRN', classId: 'FSG',
      nameKey: 'var_crn_missile_fsg', roleKey: 'role_crn_missile_fsg',
      loreKey: 'lore_crn_missile_fsg', strengthsKey: 'str_crn_missile_fsg', weaknessesKey: 'wk_crn_missile_fsg',
      specialKeys: ['spec_low_sig', 'spec_high_speed', 'spec_torpedoes'],
      armor: 28, baseSecHp: 46, speed: 22, radarRange: 36, radarArcDeg: 82, sonarRange: 17, visualRange: 20,
      signature: 0.56, aegisRadius: 0, weapons: ['TORPEDO', 'LIGHT_CANNON']
    },
    CRN_RECON_FSG: {
      id: 'CRN_RECON_FSG', faction: 'CRN', classId: 'FSG',
      nameKey: 'var_crn_recon_fsg', roleKey: 'role_crn_recon_fsg',
      loreKey: 'lore_crn_recon_fsg', strengthsKey: 'str_crn_recon_fsg', weaknessesKey: 'wk_crn_recon_fsg',
      specialKeys: ['spec_low_sig', 'spec_high_speed'],
      armor: 25, baseSecHp: 43, speed: 23, radarRange: 42, radarArcDeg: 94, sonarRange: 21, visualRange: 22,
      signature: 0.54, aegisRadius: 0, weapons: ['LIGHT_CANNON', 'TORPEDO']
    },
    CRN_ATTACK_SS: {
      id: 'CRN_ATTACK_SS', faction: 'CRN', classId: 'SS',
      nameKey: 'var_crn_attack_ss', roleKey: 'role_crn_attack_ss',
      loreKey: 'lore_crn_attack_ss', strengthsKey: 'str_crn_attack_ss', weaknessesKey: 'wk_crn_attack_ss',
      specialKeys: ['spec_subsurface', 'spec_sea_mines'],
      armor: 38, baseSecHp: 49, speed: 12, radarRange: 22, radarArcDeg: 65, sonarRange: 35, visualRange: 12,
      signature: 0.34, aegisRadius: 0, weapons: ['SILENT_TORPEDO', 'SEA_MINE']
    },
    CRN_SSGN_MISSILE: {
      id: 'CRN_SSGN_MISSILE', faction: 'CRN', classId: 'SS',
      nameKey: 'var_crn_ssgn_missile', roleKey: 'role_crn_ssgn_missile',
      loreKey: 'lore_crn_ssgn_missile', strengthsKey: 'str_crn_ssgn_missile', weaknessesKey: 'wk_crn_ssgn_missile',
      specialKeys: ['spec_subsurface', 'spec_map_missile', 'spec_sea_mines'],
      armor: 42, baseSecHp: 52, speed: 11, radarRange: 22, radarArcDeg: 65, sonarRange: 29, visualRange: 12,
      signature: 0.38, aegisRadius: 0, weapons: ['CRUISE_MISSILE', 'SILENT_TORPEDO', 'SEA_MINE']
    }
  };

  BB.LEGACY_VARIANT_ALIAS = {
    DREADNOUGHT_BB: 'UFN_DREADNOUGHT_BB',
    FAST_BB:        'UFN_FAST_BB',
    FLEET_CV:       'UFN_SUPERCARRIER_CV',
    ESCORT_CV:      'UFN_ESCORT_CV',
    AEGIS_CA:       'UFN_AEGIS_CA',
    RADAR_CA:       'UFN_STRIKE_CA',
    DDG_MISSILE:    'UFN_DDG_MISSILE',
    ASW_DD:         'UFN_ASW_DD',
    RECON_FSG:      'UFN_RECON_FSG',
    TORP_FSG:       'UFN_TORP_FSG',
    ATTACK_SS:      'UFN_ATTACK_SS',
    SSGN_MISSILE:   'UFN_SSGN_MISSILE'
  };
})(window.BB = window.BB || {});
