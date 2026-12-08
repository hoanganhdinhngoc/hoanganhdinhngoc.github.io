(function (WW) {
  'use strict';

  WW.BUILDINGS = {
    CITY: {
      id: 'CITY',
      code: 'CTY',
      cost: 650,
      upkeep: 0,
      maxHp: 220,
      capitalMaxHp: 340,
      requiresCoastal: false,
      requiresTech: null,
      baseIncome: 140,
      basePop: 85,
      capitalPop: 190,
      upgradeCosts: [0, 380, 620, 950, 1400], // index = current level (1->2, 2->3, 3->4, 4->5)
      maxLevel: 5,
      recruits: ['INFANTRY']
    },
    BARRACKS: {
      id: 'BARRACKS',
      code: 'BRK',
      cost: 400,
      upkeep: 10,
      maxHp: 160,
      requiresCoastal: false,
      requiresTech: null,
      baseIncome: 0,
      recruits: ['INFANTRY', 'ARTILLERY', 'TANK', 'MOBILE_MISSILE']
    },
    HARBOR: {
      id: 'HARBOR',
      code: 'HRB',
      cost: 500,
      upkeep: 15,
      maxHp: 180,
      requiresCoastal: true,
      requiresTech: null,
      baseIncome: 40,
      recruits: ['DESTROYER', 'CRUISER', 'BATTLESHIP', 'CARRIER', 'SUBMARINE']
    },
    AIRBASE: {
      id: 'AIRBASE',
      code: 'AIR',
      cost: 550,
      upkeep: 15,
      maxHp: 170,
      requiresCoastal: false,
      requiresTech: null,
      baseIncome: 0,
      recruits: ['FIGHTER', 'BOMBER', 'TRANSPORT_PLANE']
    },
    TECH_CENTER: {
      id: 'TECH_CENTER',
      code: 'TCH',
      cost: 700,
      upkeep: 25,
      maxHp: 160,
      requiresCoastal: false,
      requiresTech: null,
      baseIncome: 0,
      recruits: []
    },
    NUCLEAR_SILO: {
      id: 'NUCLEAR_SILO',
      code: 'SLO',
      cost: 1500,
      upkeep: 50,
      maxHp: 220,
      requiresCoastal: false,
      requiresTech: 'NUCLEAR_WEAPONS',
      baseIncome: 0,
      nukeCapacity: 2,
      nukeRange: 48,
      recruits: []
    }
  };

  WW.BUILDABLE_ORDER = ['CITY', 'BARRACKS', 'HARBOR', 'AIRBASE', 'TECH_CENTER', 'NUCLEAR_SILO'];
})(window.WW = window.WW || {});
