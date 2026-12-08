(function (WW) {
  'use strict';

  WW.PLAYABLE_IDS = ['USA', 'CAN', 'GBR', 'DEU', 'FRA', 'RUS', 'CHN', 'JPN', 'AUS'];

  WW.NATIONS = {
    // 9 Playable Major Powers
    USA: {
      id: 'USA', playable: true, tag: 'USA',
      capital: { name: 'Washington D.C.', lon: -77.0, lat: 38.9 },
      startMoney: 2600,
      cities: [
        { name: 'New York', lon: -74.0, lat: 40.7, level: 2 },
        { name: 'Chicago', lon: -87.6, lat: 41.8, level: 2 },
        { name: 'Los Angeles', lon: -118.2, lat: 34.0, level: 2 },
        { name: 'Seattle', lon: -122.3, lat: 47.6, level: 1 }
      ],
      accentHex: '#A6D4FF',
      patternDash: 0
    },
    CAN: {
      id: 'CAN', playable: true, tag: 'CAN',
      capital: { name: 'Ottawa', lon: -75.7, lat: 45.4 },
      startMoney: 2000,
      cities: [
        { name: 'Toronto', lon: -79.4, lat: 43.7, level: 2 },
        { name: 'Vancouver', lon: -123.1, lat: 49.2, level: 1 },
        { name: 'Edmonton', lon: -113.5, lat: 53.5, level: 1 }
      ],
      accentHex: '#D9EBFF',
      patternDash: 1
    },
    GBR: {
      id: 'GBR', playable: true, tag: 'GBR',
      capital: { name: 'London', lon: -0.1, lat: 51.5 },
      startMoney: 2200,
      cities: [
        { name: 'Manchester', lon: -2.2, lat: 53.5, level: 2 },
        { name: 'Glasgow', lon: -4.2, lat: 55.8, level: 1 }
      ],
      accentHex: '#9AC8FF',
      patternDash: 2
    },
    DEU: {
      id: 'DEU', playable: true, tag: 'DEU',
      capital: { name: 'Berlin', lon: 13.4, lat: 52.5 },
      startMoney: 2200,
      cities: [
        { name: 'Hamburg', lon: 10.0, lat: 53.5, level: 2 },
        { name: 'Munich', lon: 11.6, lat: 48.1, level: 2 }
      ],
      accentHex: '#D0D0D0',
      patternDash: 3
    },
    FRA: {
      id: 'FRA', playable: true, tag: 'FRA',
      capital: { name: 'Paris', lon: 2.3, lat: 48.8 },
      startMoney: 2100,
      cities: [
        { name: 'Lyon', lon: 4.8, lat: 45.7, level: 1 },
        { name: 'Marseille', lon: 5.4, lat: 43.3, level: 2 }
      ],
      accentHex: '#B6D2FF',
      patternDash: 4
    },
    RUS: {
      id: 'RUS', playable: true, tag: 'RUS',
      capital: { name: 'Moscow', lon: 37.6, lat: 55.7 },
      startMoney: 2400,
      cities: [
        { name: 'St. Petersburg', lon: 30.3, lat: 59.9, level: 2 },
        { name: 'Novosibirsk', lon: 82.9, lat: 55.0, level: 2 },
        { name: 'Vladivostok', lon: 131.9, lat: 43.1, level: 1 }
      ],
      accentHex: '#FFBA7A',
      patternDash: 5
    },
    CHN: {
      id: 'CHN', playable: true, tag: 'CHN',
      capital: { name: 'Beijing', lon: 116.4, lat: 39.9 },
      startMoney: 2400,
      cities: [
        { name: 'Shanghai', lon: 121.4, lat: 31.2, level: 2 },
        { name: 'Guangzhou', lon: 113.2, lat: 23.1, level: 2 },
        { name: 'Chongqing', lon: 106.5, lat: 29.5, level: 2 }
      ],
      accentHex: '#FF9E66',
      patternDash: 6
    },
    JPN: {
      id: 'JPN', playable: true, tag: 'JPN',
      capital: { name: 'Tokyo', lon: 139.7, lat: 35.7 },
      startMoney: 2100,
      cities: [
        { name: 'Osaka', lon: 135.5, lat: 34.7, level: 2 },
        { name: 'Sapporo', lon: 141.3, lat: 43.0, level: 1 }
      ],
      accentHex: '#B8E0FF',
      patternDash: 7
    },
    AUS: {
      id: 'AUS', playable: true, tag: 'AUS',
      capital: { name: 'Canberra', lon: 149.1, lat: -35.3 },
      startMoney: 2000,
      cities: [
        { name: 'Sydney', lon: 151.2, lat: -33.8, level: 2 },
        { name: 'Perth', lon: 115.8, lat: -31.9, level: 1 }
      ],
      accentHex: '#C8F0FF',
      patternDash: 8
    },

    // Neutral Nations (Borders, Capitals, Garrisoned)
    MEX: { id: 'MEX', playable: false, tag: 'MEX', capital: { name: 'Mexico City', lon: -99.1, lat: 19.4 } },
    BRA: { id: 'BRA', playable: false, tag: 'BRA', capital: { name: 'Brasilia', lon: -47.9, lat: -15.8 } },
    ARG: { id: 'ARG', playable: false, tag: 'ARG', capital: { name: 'Buenos Aires', lon: -58.4, lat: -34.6 } },
    COL: { id: 'COL', playable: false, tag: 'COL', capital: { name: 'Bogota', lon: -74.1, lat: 4.7 } },
    PER: { id: 'PER', playable: false, tag: 'PER', capital: { name: 'Lima', lon: -77.0, lat: -12.0 } },
    CUB: { id: 'CUB', playable: false, tag: 'CUB', capital: { name: 'Havana', lon: -82.4, lat: 23.1 } },
    GRL: { id: 'GRL', playable: false, tag: 'GRL', capital: { name: 'Nuuk', lon: -51.7, lat: 64.2 } },
    ESP: { id: 'ESP', playable: false, tag: 'ESP', capital: { name: 'Madrid', lon: -3.7, lat: 40.4 } },
    ITA: { id: 'ITA', playable: false, tag: 'ITA', capital: { name: 'Rome', lon: 12.5, lat: 41.9 } },
    POL: { id: 'POL', playable: false, tag: 'POL', capital: { name: 'Warsaw', lon: 21.0, lat: 52.2 } },
    UKR: { id: 'UKR', playable: false, tag: 'UKR', capital: { name: 'Kyiv', lon: 30.5, lat: 50.4 } },
    NOR: { id: 'NOR', playable: false, tag: 'NOR', capital: { name: 'Oslo', lon: 10.7, lat: 59.9 } },
    SWE: { id: 'SWE', playable: false, tag: 'SWE', capital: { name: 'Stockholm', lon: 18.0, lat: 59.3 } },
    FIN: { id: 'FIN', playable: false, tag: 'FIN', capital: { name: 'Helsinki', lon: 24.9, lat: 60.2 } },
    TUR: { id: 'TUR', playable: false, tag: 'TUR', capital: { name: 'Ankara', lon: 32.8, lat: 39.9 } },
    EGY: { id: 'EGY', playable: false, tag: 'EGY', capital: { name: 'Cairo', lon: 31.2, lat: 30.0 } },
    SAU: { id: 'SAU', playable: false, tag: 'SAU', capital: { name: 'Riyadh', lon: 46.7, lat: 24.7 } },
    IRN: { id: 'IRN', playable: false, tag: 'IRN', capital: { name: 'Tehran', lon: 51.4, lat: 35.7 } },
    DZA: { id: 'DZA', playable: false, tag: 'DZA', capital: { name: 'Algiers', lon: 3.0, lat: 36.7 } },
    NGA: { id: 'NGA', playable: false, tag: 'NGA', capital: { name: 'Abuja', lon: 7.5, lat: 9.1 } },
    ETH: { id: 'ETH', playable: false, tag: 'ETH', capital: { name: 'Addis Ababa', lon: 38.7, lat: 9.0 } },
    ZAF: { id: 'ZAF', playable: false, tag: 'ZAF', capital: { name: 'Pretoria', lon: 28.2, lat: -25.7 } },
    IND: { id: 'IND', playable: false, tag: 'IND', capital: { name: 'New Delhi', lon: 77.2, lat: 28.6 } },
    KAZ: { id: 'KAZ', playable: false, tag: 'KAZ', capital: { name: 'Astana', lon: 71.4, lat: 51.2 } },
    MNG: { id: 'MNG', playable: false, tag: 'MNG', capital: { name: 'Ulaanbaatar', lon: 106.9, lat: 47.9 } },
    KOR: { id: 'KOR', playable: false, tag: 'KOR', capital: { name: 'Seoul', lon: 127.0, lat: 37.5 } },
    VNM: { id: 'VNM', playable: false, tag: 'VNM', capital: { name: 'Hanoi', lon: 105.8, lat: 21.0 } },
    THA: { id: 'THA', playable: false, tag: 'THA', capital: { name: 'Bangkok', lon: 100.5, lat: 13.7 } },
    IDN: { id: 'IDN', playable: false, tag: 'IDN', capital: { name: 'Jakarta', lon: 106.8, lat: -6.2 } },
    PHL: { id: 'PHL', playable: false, tag: 'PHL', capital: { name: 'Manila', lon: 121.0, lat: 14.6 } },
    NZL: { id: 'NZL', playable: false, tag: 'NZL', capital: { name: 'Wellington', lon: 174.8, lat: -41.3 } }
  };

  // Symmetric Real-World Geopolitical Affinity Matrix (-100 .. +100)
  var RELATIONS_BASE = {
    'AUS|CAN': 88, 'AUS|CHN': -54, 'AUS|DEU': 70, 'AUS|FRA': 72, 'AUS|GBR': 92, 'AUS|JPN': 76, 'AUS|RUS': -54, 'AUS|USA': 90,
    'CAN|CHN': -48, 'CAN|DEU': 74, 'CAN|FRA': 80, 'CAN|GBR': 92, 'CAN|JPN': 72, 'CAN|RUS': -62, 'CAN|USA': 95,
    'CHN|DEU': -32, 'CHN|FRA': -35, 'CHN|GBR': -48, 'CHN|JPN': -66, 'CHN|RUS': 72, 'CHN|USA': -68,
    'DEU|FRA': 86, 'DEU|GBR': 78, 'DEU|JPN': 65, 'DEU|RUS': -58, 'DEU|USA': 78,
    'FRA|GBR': 82, 'FRA|JPN': 64, 'FRA|RUS': -56, 'FRA|USA': 80,
    'GBR|JPN': 74, 'GBR|RUS': -72, 'GBR|USA': 95,
    'JPN|RUS': -62, 'JPN|USA': 84,
    'RUS|USA': -78
  };

  WW.getInitialRelation = function (a, b) {
    if (a === b) return 100;
    var key = WW.diploPairKey(a, b);
    if (Object.prototype.hasOwnProperty.call(RELATIONS_BASE, key)) {
      return RELATIONS_BASE[key];
    }
    return 0;
  };

  WW.relationScoreToStatus = function (score, atWar) {
    if (atWar) return WW.DIPLO_STATE.WAR;
    if (score >= 70) return WW.DIPLO_STATE.ALLIED;
    if (score >= 25) return WW.DIPLO_STATE.FRIENDLY;
    if (score <= -35) return WW.DIPLO_STATE.HOSTILE;
    return WW.DIPLO_STATE.NEUTRAL;
  };
})(window.WW = window.WW || {});
