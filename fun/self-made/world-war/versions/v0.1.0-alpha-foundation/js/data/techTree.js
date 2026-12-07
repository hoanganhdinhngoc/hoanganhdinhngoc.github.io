(function (WW) {
  'use strict';

  WW.TECH_BRANCHES = ['ECONOMY', 'LAND', 'NAVAL', 'AIR', 'STRATEGIC'];

  WW.TECHS = {
    // ECONOMY
    TAX_REFORM: {
      id: 'TAX_REFORM',
      branch: 'ECONOMY',
      tier: 1,
      cost: 600,
      prereqs: [],
      requiresTechCenter: false
    },
    INDUSTRIALIZATION: {
      id: 'INDUSTRIALIZATION',
      branch: 'ECONOMY',
      tier: 2,
      cost: 1100,
      prereqs: ['TAX_REFORM'],
      requiresTechCenter: false
    },
    METROPOLITAN_PLANNING: {
      id: 'METROPOLITAN_PLANNING',
      branch: 'ECONOMY',
      tier: 3,
      cost: 1800,
      prereqs: ['INDUSTRIALIZATION'],
      requiresTechCenter: false
    },

    // LAND
    HEAVY_ARTILLERY: {
      id: 'HEAVY_ARTILLERY',
      branch: 'LAND',
      tier: 1,
      cost: 700,
      prereqs: [],
      requiresTechCenter: false
    },
    ARMORED_BLITZ: {
      id: 'ARMORED_BLITZ',
      branch: 'LAND',
      tier: 2,
      cost: 1100,
      prereqs: ['HEAVY_ARTILLERY'],
      requiresTechCenter: false
    },
    AIRBORNE_DOCTRINE: {
      id: 'AIRBORNE_DOCTRINE',
      branch: 'LAND',
      tier: 3,
      cost: 1200,
      prereqs: ['HEAVY_ARTILLERY'],
      requiresTechCenter: false
    },

    // NAVAL
    SONAR_NETWORK: {
      id: 'SONAR_NETWORK',
      branch: 'NAVAL',
      tier: 1,
      cost: 650,
      prereqs: [],
      requiresTechCenter: false
    },
    SUPER_CARRIERS: {
      id: 'SUPER_CARRIERS',
      branch: 'NAVAL',
      tier: 2,
      cost: 1300,
      prereqs: ['SONAR_NETWORK'],
      requiresTechCenter: false
    },
    CRUISE_MISSILES: {
      id: 'CRUISE_MISSILES',
      branch: 'NAVAL',
      tier: 3,
      cost: 1400,
      prereqs: ['SONAR_NETWORK'],
      requiresTechCenter: false
    },

    // AIR
    AERODYNAMICS: {
      id: 'AERODYNAMICS',
      branch: 'AIR',
      tier: 1,
      cost: 800,
      prereqs: [],
      requiresTechCenter: false
    },
    STRATEGIC_BOMBING: {
      id: 'STRATEGIC_BOMBING',
      branch: 'AIR',
      tier: 2,
      cost: 1300,
      prereqs: ['AERODYNAMICS'],
      requiresTechCenter: false
    },

    // STRATEGIC & NUCLEAR
    RADAR_INTELLIGENCE: {
      id: 'RADAR_INTELLIGENCE',
      branch: 'STRATEGIC',
      tier: 1,
      cost: 750,
      prereqs: [],
      requiresTechCenter: false
    },
    ATOMIC_PHYSICS: {
      id: 'ATOMIC_PHYSICS',
      branch: 'STRATEGIC',
      tier: 2,
      cost: 1500,
      prereqs: ['RADAR_INTELLIGENCE'],
      requiresTechCenter: true
    },
    NUCLEAR_WEAPONS: {
      id: 'NUCLEAR_WEAPONS',
      branch: 'STRATEGIC',
      tier: 3,
      cost: 2500,
      prereqs: ['ATOMIC_PHYSICS'],
      requiresTechCenter: true
    },
    ICBM_GUIDANCE: {
      id: 'ICBM_GUIDANCE',
      branch: 'STRATEGIC',
      tier: 4,
      cost: 2200,
      prereqs: ['NUCLEAR_WEAPONS'],
      requiresTechCenter: true
    }
  };

  WW.TECH_ORDER = Object.keys(WW.TECHS);
})(window.WW = window.WW || {});
