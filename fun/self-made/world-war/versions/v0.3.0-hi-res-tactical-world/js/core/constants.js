(function (WW) {
  'use strict';

  WW.VERSION = '0.3.0-hi-res-tactical-world';
  WW.GRID_W = 224;
  WW.GRID_H = 112;
  WW.KM_PER_TILE = 180;
  WW.TILE_SIZE = 1.0;

  WW.START_YEAR = 1920;
  WW.START_MONTH = 1;

  WW.TERRAIN = {
    OCEAN: 'OCEAN',
    PLAINS: 'PLAINS',
    FOREST: 'FOREST',
    DESERT: 'DESERT',
    TUNDRA: 'TUNDRA',
    MOUNTAIN: 'MOUNTAIN'
  };

  WW.TERRAIN_STATS = {
    OCEAN:    { moveCost: 99, defMod: 1.00, elevation: 0.00 },
    PLAINS:   { moveCost: 1,  defMod: 1.00, elevation: 0.45 },
    FOREST:   { moveCost: 1,  defMod: 1.15, elevation: 0.56 },
    DESERT:   { moveCost: 1,  defMod: 0.95, elevation: 0.50 },
    TUNDRA:   { moveCost: 1,  defMod: 1.05, elevation: 0.53 },
    MOUNTAIN: { moveCost: 2,  defMod: 1.32, elevation: 1.08 }
  };

  WW.DOMAIN = {
    LAND: 'land',
    SEA: 'sea',
    AIR: 'air'
  };

  WW.DIPLO_STATE = {
    ALLIED: 'ALLIED',
    FRIENDLY: 'FRIENDLY',
    NEUTRAL: 'NEUTRAL',
    HOSTILE: 'HOSTILE',
    WAR: 'WAR'
  };

  WW.DIFFICULTY = {
    EASY: 'EASY',
    NORMAL: 'NORMAL',
    HARD: 'HARD',
    VERY_HARD: 'VERY_HARD',
    BRUTAL: 'BRUTAL'
  };

  WW.DIFFICULTY_PARAMS = {
    EASY:      { incomeMult: 0.85, aggro: 0.45, techPriority: 0.35, nukeAllowed: false, tacticalDepth: 1 },
    NORMAL:    { incomeMult: 1.00, aggro: 0.65, techPriority: 0.55, nukeAllowed: false, tacticalDepth: 2 },
    HARD:      { incomeMult: 1.20, aggro: 0.82, techPriority: 0.78, nukeAllowed: true,  tacticalDepth: 3 },
    VERY_HARD: { incomeMult: 1.45, aggro: 0.94, techPriority: 0.90, nukeAllowed: true,  tacticalDepth: 4 },
    BRUTAL:    { incomeMult: 1.75, aggro: 1.00, techPriority: 1.00, nukeAllowed: true,  tacticalDepth: 5 }
  };

  WW.START_MODE = {
    FLASHPOINT: 'FLASHPOINT',
    COLD_TENSION: 'COLD_TENSION'
  };

  WW.MONTH_ABBR = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
  ];

  // Battleship column label: 0 -> A .. 25 -> Z, 26 -> AA .. 111 -> DH
  WW.colToLetters = function (x) {
    var col = WW.wrapX(x);
    if (col < 26) {
      return String.fromCharCode(65 + col);
    }
    var first = Math.floor(col / 26) - 1;
    var second = col % 26;
    return String.fromCharCode(65 + first) + String.fromCharCode(65 + second);
  };

  WW.rowToNumber = function (y) {
    var n = y + 1;
    return n < 10 ? '0' + n : '' + n;
  };

  WW.tileCoordLabel = function (x, y) {
    return WW.colToLetters(x) + WW.rowToNumber(y);
  };

  WW.wrapX = function (x) {
    var w = WW.GRID_W;
    return ((x % w) + w) % w;
  };

  WW.wrappedDx = function (x1, x2) {
    var w = WW.GRID_W;
    var dx = Math.abs(WW.wrapX(x1) - WW.wrapX(x2));
    return Math.min(dx, w - dx);
  };

  // Signed shortest delta from x1 to x2
  WW.wrappedSignedDx = function (x1, x2) {
    var w = WW.GRID_W;
    var d = WW.wrapX(x2) - WW.wrapX(x1);
    if (d > w / 2) d -= w;
    if (d < -w / 2) d += w;
    return d;
  };

  WW.gridDist = function (x1, y1, x2, y2) {
    return WW.wrappedDx(x1, x2) + Math.abs(y1 - y2);
  };

  WW.chebyshevDist = function (x1, y1, x2, y2) {
    return Math.max(WW.wrappedDx(x1, x2), Math.abs(y1 - y2));
  };

  WW.euclidDist = function (x1, y1, x2, y2) {
    return Math.hypot(WW.wrappedDx(x1, x2), y2 - y1);
  };

  WW.tileIndex = function (x, y) {
    return y * WW.GRID_W + WW.wrapX(x);
  };

  WW.inBoundsY = function (y) {
    return y >= 0 && y < WW.GRID_H;
  };

  WW.formatMoney = function (n) {
    var v = Math.round(n);
    var sign = v < 0 ? '-' : '';
    var s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + '$' + s;
  };

  WW.formatDate = function (year, month) {
    return WW.MONTH_ABBR[(month - 1) % 12] + ' ' + year;
  };

  WW.diploPairKey = function (a, b) {
    return a < b ? a + '|' + b : b + '|' + a;
  };

  // Deterministic seeded PRNG (Mulberry32)
  WW.RNG = {
    create: function (seed) {
      var s = (seed >>> 0) || 19200101;
      return {
        next: function () {
          s = (s + 0x6D2B79F5) | 0;
          var t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        },
        int: function (min, max) {
          return Math.floor(this.next() * (max - min + 1)) + min;
        },
        getSeed: function () { return s >>> 0; },
        setSeed: function (ns) { s = ns >>> 0; }
      };
    }
  };
})(window.WW = window.WW || {});
