(function (BB) {
  'use strict';

  BB.VERSION = '0.10.0-deadlock-protocol-review';
  BB.MAP_SIZE = 300;          // 300x300 tactical theater (300 km x 300 km)
  BB.UNIT_METERS = 1000;      // 1,000 m (1 km) per logical unit
  BB.TURN_HOURS = 1;          // Each turn represents 1 real-time hour
  BB.LOS_BLOCK_HEIGHT = 0.38; // Terrain elevation >= 0.38 blocks direct cannon & radar LoS
  BB.CLIFF_SLOPE = 0.14;      // Elevation gradient threshold for rocky cliff escarpments
  BB.SUBSURFACE_Y = -0.82;    // Shallow underwater layer depth (keeps 5.8-unit SS conning sail cleanly under y=0!)
  BB.ELEV_SCALE = 4.0;        // Terrain peak height scale for mountains & sea cliffs
  BB.AIR_VISION_RADIUS = 46;  // High-altitude airborne visual scouting radius (strictly > surface ships)
  BB.SUB_SUBMERGED_VISION = 8;// Close periscope/passive visual horizon when submerged
  BB.SUB_SURFACE_VISION = 14; // Low-sail surfaced submarine visual horizon
  BB.SUB_ENDURANCE = { MAX: 5, DAMAGED_MAX: 3, DEADLOCK_MAX: 2, RESUPPLY_TURNS: 1 };
  BB.RESERVE_RELOAD_TURNS = 3;
  BB.FLEET_RULES = { MAX_PER_CLASS: 2 };
  BB.DEADLOCK = { START_TURN: 18, NO_DAMAGE_TURNS: 5, HOLD_TURNS_TO_WIN: 3, HARD_TURN_CAP: 35, POST_DEADLOCK_QUIET_CAP: 8 };

  BB.ZOOM = {
    MIN: 4.0,
    MAX: 380.0,
    CLOSE_MAX: 28.0,
    STRATEGIC_START: 105.0,
    STRATEGIC_FULL: 155.0,
    PROP_CULL: 95.0
  };

  BB.ZONES = {
    BLUE: { minZ: 244, maxZ: 290 },
    RED:  { minZ: 10,  maxZ: 56 }
  };

  BB.SATELLITE = {
    RADIUS: 36,
    MAX_CHARGES: 3,
    COOLDOWN: 1
  };

  BB.WEATHER = {
    CLEAR: 'CLEAR',
    FOG: 'FOG',
    STORM: 'STORM'
  };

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

  BB.headingToBearingDeg = function (yawRad) {
    var deg = Math.round(90 + (yawRad * 180) / Math.PI) % 360;
    if (deg < 0) deg += 360;
    return deg;
  };

  BB.formatBearing = function (deg) {
    var d = ((Math.round(deg) % 360) + 360) % 360;
    return String(d).padStart(3, '0') + '°';
  };

  // Column labels for 0..159 -> A..Z, AA..FD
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

  BB.hashSeed = function (str) {
    var s = String(str || 'BB-9X2M7K');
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
