(function (WW) {
  'use strict';

  // Geographic projection bounds onto 112x56 Battleship grid
  WW.MAP_BOUNDS = {
    lonMin: -180,
    lonMax: 180,
    latMax: 74,
    latMin: -56
  };

  WW.lonLatToGrid = function (lon, lat) {
    var b = WW.MAP_BOUNDS;
    var x = Math.floor(((lon - b.lonMin) / (b.lonMax - b.lonMin)) * WW.GRID_W);
    var y = Math.floor(((b.latMax - lat) / (b.latMax - b.latMin)) * WW.GRID_H);
    x = WW.wrapX(x);
    if (y < 0) y = 0;
    if (y >= WW.GRID_H) y = WW.GRID_H - 1;
    return { x: x, y: y };
  };

  WW.gridToLonLat = function (x, y) {
    var b = WW.MAP_BOUNDS;
    var lon = b.lonMin + ((x + 0.5) / WW.GRID_W) * (b.lonMax - b.lonMin);
    var lat = b.latMax - ((y + 0.5) / WW.GRID_H) * (b.latMax - b.latMin);
    return { lon: lon, lat: lat };
  };

  // Ordered layers: broad continental territories first, smaller states & islands after
  // Coordinates are [lon, lat] polygons
  WW.WORLD_POLYGONS = [
    // === NORTH AMERICA & ARCTIC ===
    {
      owner: 'CAN',
      biome: 'TUNDRA',
      poly: [
        [-141, 69], [-126, 71], [-100, 72], [-80, 71], [-62, 66], [-55, 52],
        [-60, 46], [-67, 45], [-74, 45], [-79, 43], [-84, 46], [-90, 48],
        [-95, 49], [-115, 49], [-124, 49], [-131, 55], [-136, 59], [-141, 60]
      ]
    },
    {
      owner: 'GRL',
      biome: 'TUNDRA',
      poly: [
        [-58, 74], [-22, 74], [-18, 69], [-35, 65], [-44, 60], [-53, 64], [-56, 70]
      ]
    },
    {
      owner: 'USA',
      biome: 'PLAINS',
      poly: [
        [-125, 49], [-95, 49], [-83, 46], [-74, 45], [-67, 45], [-70, 41],
        [-75, 38], [-76, 34], [-80, 26], [-83, 25], [-85, 30], [-90, 29],
        [-97, 26], [-100, 29], [-107, 32], [-117, 32.5], [-122, 37], [-124, 43]
      ]
    },
    // Alaska (USA)
    {
      owner: 'USA',
      biome: 'TUNDRA',
      poly: [
        [-168, 65], [-156, 71], [-141, 70], [-141, 60], [-152, 59], [-163, 56], [-167, 60]
      ]
    },
    {
      owner: 'MEX',
      biome: 'DESERT',
      poly: [
        [-117, 32.5], [-107, 32], [-100, 29], [-97, 26], [-96, 20], [-87, 21],
        [-88, 17], [-92, 15], [-98, 16], [-105, 19], [-110, 24], [-114, 30]
      ]
    },
    {
      owner: 'CUB',
      biome: 'FOREST',
      poly: [
        [-85, 22], [-79, 23.5], [-74, 21], [-75, 19.5], [-81, 21]
      ]
    },

    // === SOUTH AMERICA ===
    {
      owner: 'COL',
      biome: 'FOREST',
      poly: [
        [-79, 10], [-71, 12], [-66, 9], [-62, 6], [-69, 1], [-76, 1], [-78, 5]
      ]
    },
    {
      owner: 'PER',
      biome: 'MOUNTAIN',
      poly: [
        [-81, -4], [-75, -1], [-70, -5], [-69, -15], [-71, -18], [-78, -14], [-81, -7]
      ]
    },
    {
      owner: 'BRA',
      biome: 'FOREST',
      poly: [
        [-69, 2], [-54, 4], [-48, 0], [-35, -6], [-38, -14], [-42, -22],
        [-50, -28], [-54, -33], [-57, -28], [-58, -19], [-64, -13], [-71, -8]
      ]
    },
    {
      owner: 'ARG',
      biome: 'PLAINS',
      poly: [
        [-71, -22], [-58, -24], [-55, -30], [-57, -37], [-64, -42], [-67, -50],
        [-68, -54], [-73, -52], [-73, -40], [-71, -30]
      ]
    },

    // === EURASIA LARGE BASES ===
    {
      owner: 'RUS',
      biome: 'TUNDRA',
      poly: [
        [28, 60], [33, 69], [58, 70], [82, 73], [110, 74], [142, 72], [174, 67],
        [170, 61], [156, 52], [142, 54], [135, 44], [131, 42], [122, 53], [105, 51],
        [88, 50], [77, 54], [62, 54], [48, 49], [40, 44], [37, 51], [31, 56]
      ]
    },
    {
      owner: 'KAZ',
      biome: 'DESERT',
      poly: [
        [47, 49], [62, 54], [78, 54], [86, 49], [81, 43], [67, 41], [54, 41], [50, 46]
      ]
    },
    {
      owner: 'MNG',
      biome: 'DESERT',
      poly: [
        [88, 50], [105, 51], [119, 49], [116, 43], [104, 42], [90, 45]
      ]
    },
    {
      owner: 'CHN',
      biome: 'PLAINS',
      poly: [
        [75, 40], [90, 45], [104, 42], [120, 49], [133, 47], [127, 41],
        [123, 38], [121, 31], [118, 24], [110, 20], [103, 22], [97, 25],
        [86, 28], [78, 34]
      ]
    },
    {
      owner: 'IND',
      biome: 'PLAINS',
      poly: [
        [68, 34], [78, 35], [88, 28], [94, 27], [89, 21], [82, 16], [78, 8], [73, 15], [68, 24]
      ]
    },

    // === EUROPE (layered cleanly after RUS) ===
    {
      owner: 'NOR',
      biome: 'MOUNTAIN',
      poly: [
        [5, 58], [6, 62], [14, 68], [26, 71], [29, 69], [16, 64], [12, 59]
      ]
    },
    {
      owner: 'SWE',
      biome: 'FOREST',
      poly: [
        [12, 56], [12, 64], [21, 68], [24, 66], [19, 59], [15, 55]
      ]
    },
    {
      owner: 'FIN',
      biome: 'FOREST',
      poly: [
        [21, 60], [21, 69], [29, 70], [31, 64], [28, 60]
      ]
    },
    {
      owner: 'UKR',
      biome: 'PLAINS',
      poly: [
        [23, 51], [32, 52], [39, 50], [38, 45], [31, 45], [27, 47]
      ]
    },
    {
      owner: 'POL',
      biome: 'PLAINS',
      poly: [
        [14, 54], [23, 54], [24, 50], [18, 49], [14, 51]
      ]
    },
    {
      owner: 'DEU',
      biome: 'FOREST',
      poly: [
        [5.2, 55.2], [15.2, 55.0], [15.6, 47.2], [9.0, 46.6], [5.2, 49.0]
      ]
    },
    {
      owner: 'FRA',
      biome: 'PLAINS',
      poly: [
        [-5, 48.5], [3, 51], [8, 49], [7.5, 43.5], [3, 42.5], [-2, 43.5]
      ]
    },
    {
      owner: 'ESP',
      biome: 'DESERT',
      poly: [
        [-9.5, 43], [-2, 43.5], [3, 42], [-1, 37.5], [-6, 36], [-9, 38]
      ]
    },
    {
      owner: 'ITA',
      biome: 'PLAINS',
      poly: [
        [7, 46], [13.5, 46.5], [18, 41], [15.5, 38], [12, 41], [8.5, 44]
      ]
    },
    {
      owner: 'GBR',
      biome: 'PLAINS',
      poly: [
        [-9.5, 59.0], [-1.0, 59.0], [2.0, 52.8], [1.4, 50.0], [-6.2, 49.8], [-9.5, 52.0]
      ]
    },

    // === MIDDLE EAST & AFRICA ===
    {
      owner: 'TUR',
      biome: 'MOUNTAIN',
      poly: [
        [26, 41.5], [42, 41.5], [44, 37], [36, 36], [27, 37]
      ]
    },
    {
      owner: 'IRN',
      biome: 'MOUNTAIN',
      poly: [
        [44, 39], [58, 38], [62, 30], [56, 26], [48, 30], [45, 35]
      ]
    },
    {
      owner: 'SAU',
      biome: 'DESERT',
      poly: [
        [35, 30], [49, 30], [56, 24], [52, 16], [44, 13], [39, 20]
      ]
    },
    {
      owner: 'EGY',
      biome: 'DESERT',
      poly: [
        [25, 32], [34, 31], [35, 22], [25, 22]
      ]
    },
    {
      owner: 'DZA',
      biome: 'DESERT',
      poly: [
        [-8, 35], [10, 37], [11, 24], [2, 19], [-9, 25]
      ]
    },
    {
      owner: 'NGA',
      biome: 'FOREST',
      poly: [
        [-2, 14], [14, 14], [14, 4], [2, 5], [-4, 8]
      ]
    },
    {
      owner: 'ETH',
      biome: 'MOUNTAIN',
      poly: [
        [33, 15], [45, 13], [48, 6], [36, 3], [31, 7]
      ]
    },
    {
      owner: 'ZAF',
      biome: 'PLAINS',
      poly: [
        [15, -18], [33, -18], [34, -27], [26, -34], [18, -34], [14, -24]
      ]
    },

    // === EAST ASIA, SOUTHEAST ASIA & OCEANIA ===
    {
      owner: 'KOR',
      biome: 'MOUNTAIN',
      poly: [
        [124.5, 39.5], [130, 39.5], [129.5, 34.5], [125.5, 34.5]
      ]
    },
    {
      owner: 'JPN',
      biome: 'MOUNTAIN',
      poly: [
        [129.5, 31.5], [135, 33], [141, 35.5], [145.5, 44.5], [140.5, 45.5],
        [136, 38], [130, 34.5]
      ]
    },
    {
      owner: 'THA',
      biome: 'FOREST',
      poly: [
        [96, 21], [104, 21], [105, 13], [101, 7], [97, 12]
      ]
    },
    {
      owner: 'VNM',
      biome: 'FOREST',
      poly: [
        [103, 23], [108.5, 22], [110, 14], [107, 9], [104, 10], [105, 17]
      ]
    },
    {
      owner: 'PHL',
      biome: 'FOREST',
      poly: [
        [119, 18.5], [124, 18], [126.5, 7], [121, 6.5], [119.5, 13]
      ]
    },
    {
      owner: 'IDN',
      biome: 'FOREST',
      poly: [
        [96, 5], [118, 3], [129, -4], [125, -9], [105, -8], [97, -1]
      ]
    },
    {
      owner: 'AUS',
      biome: 'DESERT',
      poly: [
        [113, -22], [129, -12], [143, -11], [154, -27], [150, -38],
        [138, -36], [126, -33], [115, -35], [113, -28]
      ]
    },
    {
      owner: 'NZL',
      biome: 'MOUNTAIN',
      poly: [
        [172, -34], [178.5, -37], [173, -46], [166.5, -46], [170, -40]
      ]
    }
  ];

  // Explicit mountain chains [lonMin, lonMax, latMin, latMax] for iconic 3D relief
  WW.MOUNTAIN_ZONES = [
    [-125, -104, 34, 60],   // Rockies
    [-77, -66, -48, -2],    // Andes
    [5, 17, 45, 48],        // Alps
    [58, 62, 52, 66],       // Urals
    [72, 102, 27, 40],      // Himalayas & Tibetan Plateau
    [35, 42, 6, 14],        // Ethiopian Highlands
    [136, 142, 35, 39]      // Japanese Alps
  ];

  // Desert overrides
  WW.DESERT_ZONES = [
    [-12, 36, 17, 33],      // Sahara
    [36, 56, 15, 31],       // Arabian Desert
    [95, 114, 39, 46],      // Gobi Desert
    [119, 139, -31, -20]    // Australian Outback
  ];

  // Named geopolitical sub-regions within countries (Voronoi centroids in [lon, lat])
  WW.COUNTRY_REGIONS = {
    USA: [
      { id: 'USA_NE', name: 'Northeast', lon: -75.0, lat: 41.0 },
      { id: 'USA_SE', name: 'Southeast', lon: -82.0, lat: 32.5 },
      { id: 'USA_MW', name: 'Midwest', lon: -90.0, lat: 42.5 },
      { id: 'USA_SC', name: 'Texas / South', lon: -98.0, lat: 31.5 },
      { id: 'USA_GP', name: 'Great Plains', lon: -102.0, lat: 43.0 },
      { id: 'USA_MT', name: 'Rockies', lon: -111.0, lat: 39.5 },
      { id: 'USA_WC', name: 'Pacific Coast', lon: -120.5, lat: 38.5 },
      { id: 'USA_AK', name: 'Alaska', lon: -153.0, lat: 64.0 }
    ],
    CAN: [
      { id: 'CAN_BC', name: 'British Columbia', lon: -124.0, lat: 54.0 },
      { id: 'CAN_PR', name: 'Prairies', lon: -106.0, lat: 54.0 },
      { id: 'CAN_ON', name: 'Ontario', lon: -85.0, lat: 49.0 },
      { id: 'CAN_QC', name: 'Quebec', lon: -70.0, lat: 52.0 },
      { id: 'CAN_NT', name: 'Northern Territories', lon: -108.0, lat: 66.0 }
    ],
    GBR: [
      { id: 'GBR_SCT', name: 'Scotland', lon: -4.2, lat: 56.5 },
      { id: 'GBR_IRE', name: 'Celtic Isles', lon: -7.5, lat: 53.2 },
      { id: 'GBR_ENG', name: 'England', lon: -1.0, lat: 51.8 }
    ],
    DEU: [
      { id: 'DEU_NR', name: 'North Rhineland', lon: 8.2, lat: 53.2 },
      { id: 'DEU_BR', name: 'Brandenburg', lon: 13.4, lat: 52.5 },
      { id: 'DEU_BV', name: 'Bavaria', lon: 10.6, lat: 48.2 }
    ],
    FRA: [
      { id: 'FRA_IL', name: 'Ile-de-France', lon: 2.5, lat: 49.2 },
      { id: 'FRA_AQ', name: 'Aquitaine', lon: -1.5, lat: 45.8 },
      { id: 'FRA_PR', name: 'Provence', lon: 5.2, lat: 44.0 }
    ],
    RUS: [
      { id: 'RUS_NW', name: 'Karelia / North', lon: 34.0, lat: 64.0 },
      { id: 'RUS_CT', name: 'Central Russia', lon: 42.0, lat: 55.0 },
      { id: 'RUS_UR', name: 'Urals', lon: 62.0, lat: 58.0 },
      { id: 'RUS_WS', name: 'West Siberia', lon: 85.0, lat: 60.0 },
      { id: 'RUS_ES', name: 'East Siberia', lon: 118.0, lat: 64.0 },
      { id: 'RUS_FE', name: 'Far East', lon: 148.0, lat: 58.0 }
    ],
    CHN: [
      { id: 'CHN_MC', name: 'Manchuria', lon: 124.0, lat: 45.0 },
      { id: 'CHN_NC', name: 'North China', lon: 115.0, lat: 38.0 },
      { id: 'CHN_EC', name: 'East Yangtze', lon: 119.0, lat: 30.0 },
      { id: 'CHN_SC', name: 'South Coast', lon: 111.0, lat: 23.5 },
      { id: 'CHN_SW', name: 'Sichuan / Tibet', lon: 96.0, lat: 30.0 },
      { id: 'CHN_NW', name: 'Xinjiang', lon: 84.0, lat: 40.0 }
    ],
    JPN: [
      { id: 'JPN_HK', name: 'Hokkaido', lon: 142.8, lat: 43.2 },
      { id: 'JPN_KT', name: 'Kanto / Honshu', lon: 139.2, lat: 36.2 },
      { id: 'JPN_KS', name: 'Kansai / Kyushu', lon: 132.2, lat: 33.2 }
    ],
    AUS: [
      { id: 'AUS_WA', name: 'Western Australia', lon: 120.0, lat: -26.0 },
      { id: 'AUS_NT', name: 'Northern Outback', lon: 133.0, lat: -19.0 },
      { id: 'AUS_QL', name: 'Queensland', lon: 145.0, lat: -21.0 },
      { id: 'AUS_SE', name: 'New South Wales', lon: 146.0, lat: -33.5 }
    ],
    BRA: [
      { id: 'BRA_AM', name: 'Amazonas', lon: -61.0, lat: -4.0 },
      { id: 'BRA_NE', name: 'Nordeste', lon: -41.0, lat: -10.0 },
      { id: 'BRA_SP', name: 'Sao Paulo / South', lon: -49.0, lat: -23.0 }
    ],
    IND: [
      { id: 'IND_N', name: 'North India', lon: 77.0, lat: 28.0 },
      { id: 'IND_W', name: 'Deccan West', lon: 73.0, lat: 19.0 },
      { id: 'IND_S', name: 'South Peninsula', lon: 79.0, lat: 12.0 }
    ],
    MEX: [
      { id: 'MEX_N', name: 'North Mexico', lon: -106.0, lat: 27.0 },
      { id: 'MEX_S', name: 'Central Valley', lon: -97.0, lat: 19.0 }
    ],
    ARG: [
      { id: 'ARG_N', name: 'Pampas', lon: -61.0, lat: -32.0 },
      { id: 'ARG_S', name: 'Patagonia', lon: -68.0, lat: -46.0 }
    ],
    KAZ: [
      { id: 'KAZ_W', name: 'West Steppe', lon: 56.0, lat: 47.0 },
      { id: 'KAZ_E', name: 'East Steppe', lon: 74.0, lat: 49.0 }
    ],
    DZA: [
      { id: 'DZA_N', name: 'Tell Atlas', lon: 3.0, lat: 34.0 },
      { id: 'DZA_S', name: 'Sahara South', lon: 4.0, lat: 24.0 }
    ],
    IDN: [
      { id: 'IDN_W', name: 'Sumatra / Java', lon: 105.0, lat: -4.0 },
      { id: 'IDN_E', name: 'Kalimantan / East', lon: 119.0, lat: -2.0 }
    ],
    GRL: [
      { id: 'GRL_N', name: 'North Icecap', lon: -40.0, lat: 71.0 },
      { id: 'GRL_S', name: 'South Fjord', lon: -46.0, lat: 64.0 }
    ]
  };
})(window.WW = window.WW || {});
