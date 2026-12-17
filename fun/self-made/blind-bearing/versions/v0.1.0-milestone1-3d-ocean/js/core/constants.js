(function (BB) {
  'use strict';

  BB.VERSION = '0.1.0-milestone1-3d-ocean';
  BB.MAP_SIZE = 100;
  BB.UNIT_METERS = 500; // 100 units = 50 km theater
  BB.LOS_BLOCK_HEIGHT = 0.40; // Terrain elevation >= 0.40 blocks direct fire & radar beams

  BB.ZOOM = {
    MIN: 2.6,
    MAX: 155.0,
    CLOSE_MAX: 14.0,
    STRATEGIC_START: 42.0,
    STRATEGIC_FULL: 58.0,
    PROP_CULL: 46.0
  };

  BB.WEATHER = {
    CLEAR: 'CLEAR',
    FOG: 'FOG',
    STORM: 'STORM'
  };

  BB.SECTIONS = ['BOW', 'MIDSHIP', 'STERN'];

  BB.clamp = function (v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  };

  BB.dist = function (x1, z1, x2, z2) {
    return Math.hypot(x2 - x1, z2 - z1);
  };

  BB.normalizeAngle = function (rad) {
    var twopi = Math.PI * 2;
    var a = rad % twopi;
    return a < 0 ? a + twopi : a;
  };

  BB.angleDiff = function (fromRad, toRad) {
    var d = (toRad - fromRad) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  BB.degToRad = function (deg) {
    return (deg * Math.PI) / 180;
  };

  BB.radToDeg = function (rad) {
    return (rad * 180) / Math.PI;
  };

  // Heading in canvas world (+X = East = 090 deg, -Z = North = 000 deg)
  BB.headingToBearingDeg = function (yawRad) {
    var deg = Math.round(90 + (yawRad * 180) / Math.PI) % 360;
    if (deg < 0) deg += 360;
    return deg;
  };

  BB.formatBearing = function (deg) {
    var d = ((Math.round(deg) % 360) + 360) % 360;
    return String(d).padStart(3, '0') + '°';
  };

  // Battleship Coordinate Labels: A..CV (0..99) + 01..100
  BB.colToLetters = function (col) {
    var c = Math.max(0, Math.min(BB.MAP_SIZE - 1, Math.floor(col)));
    if (c < 26) return String.fromCharCode(65 + c);
    var first = Math.floor((c - 26) / 26);
    var second = (c - 26) % 26;
    return String.fromCharCode(65 + first) + String.fromCharCode(65 + second);
  };

  BB.rowToNumber = function (row) {
    var r = Math.max(0, Math.min(BB.MAP_SIZE - 1, Math.floor(row))) + 1;
    return r < 10 ? ('0' + r) : String(r);
  };

  BB.formatCoord = function (x, z) {
    return BB.colToLetters(Math.round(x)) + BB.rowToNumber(Math.round(z));
  };

  BB.unitsToKm = function (units) {
    return (units * BB.UNIT_METERS) / 1000;
  };

  BB.formatKm = function (units) {
    var km = BB.unitsToKm(units);
    return (km >= 10 ? km.toFixed(0) : km.toFixed(1)) + ' KM';
  };

  // Deterministic Mulberry32 PRNG keyed by arbitrary seed string
  BB.hashSeed = function (str) {
    var s = String(str || 'BB-7K4M9Q');
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 13371337;
  };

  BB.createRNG = function (seedStr) {
    var t = BB.hashSeed(seedStr);
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      var x = t;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  };

  BB.randomSeedCode = function () {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = 'BB-';
    for (var i = 0; i < 6; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  };
})(window.BB = window.BB || {});
