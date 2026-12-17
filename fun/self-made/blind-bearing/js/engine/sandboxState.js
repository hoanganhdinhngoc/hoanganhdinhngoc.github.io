(function (BB) {
  'use strict';

  var SHOWCASE_SPECS = [
    { id: 'SHIP-BB1', callsign: 'BB-01', variantId: 'DREADNOUGHT_BB', offsetX: -12, offsetZ: 8,  heading: -Math.PI * 0.5 },
    { id: 'SHIP-CV1', callsign: 'CV-01', variantId: 'FLEET_CV',       offsetX: 0,   offsetZ: 12, heading: -Math.PI * 0.5 },
    { id: 'SHIP-CA1', callsign: 'CA-01', variantId: 'AEGIS_CA',       offsetX: 11,  offsetZ: 6,  heading: -Math.PI * 0.5 },
    { id: 'SHIP-DD1', callsign: 'DD-01', variantId: 'DDG_MISSILE',    offsetX: -6,  offsetZ: 3,  heading: -Math.PI * 0.5 },
    { id: 'SHIP-FS1', callsign: 'FSG-01', variantId: 'RECON_FSG',     offsetX: 5,   offsetZ: 1,  heading: -Math.PI * 0.44 },
    { id: 'SHIP-SS1', callsign: 'SS-01', variantId: 'SSGN_MISSILE',   offsetX: 16,  offsetZ: 10, heading: -Math.PI * 0.56 }
  ];

  function createShipRecord(spec, x, z, side) {
    var variant = BB.getVariant(spec.variantId);
    var cls = BB.CLASSES[variant.classId];
    return {
      id: spec.id,
      callsign: spec.callsign,
      classId: variant.classId,
      variantId: spec.variantId,
      side: side || 'PLAYER',
      x: x,
      z: z,
      heading: spec.heading,
      turretYaw: spec.heading,
      radarYaw: spec.callsign === 'BB-01' ? (spec.heading + 0.34) : spec.heading,
      submerged: false,
      emconSilent: variant.classId === 'SS',
      radarActive: variant.classId === 'CA' || variant.classId === 'BB' || variant.classId === 'FSG',
      selectedWeaponId: variant.weapons[0],
      sections: {
        BOW:     { hp: variant.sectionMaxHp.BOW,     maxHp: variant.sectionMaxHp.BOW },
        MIDSHIP: { hp: variant.sectionMaxHp.MIDSHIP, maxHp: variant.sectionMaxHp.MIDSHIP },
        STERN:   { hp: variant.sectionMaxHp.STERN,   maxHp: variant.sectionMaxHp.STERN }
      },
      hasMoved: false,
      hasScanned: false,
      hasFired: false,
      isDummyTarget: side === 'CONTACT',
      length: cls.length,
      beam: cls.beam
    };
  }

  BB.SandboxState = {
    createState: function (seedStr) {
      var map = BB.MapGenerator.generateMap(seedStr);
      var ships = {};
      var shipOrder = [];

      // Place fleet center in open South theater approaching central island chain
      var anchorX = 50;
      var anchorZ = 78;

      for (var i = 0; i < SHOWCASE_SPECS.length; i++) {
        var sp = SHOWCASE_SPECS[i];
        var water = BB.MapGenerator.findNearestWaterTile(map, anchorX + sp.offsetX, anchorZ + sp.offsetZ);
        var ship = createShipRecord(sp, water.x, water.z, 'PLAYER');
        ships[ship.id] = ship;
        shipOrder.push(ship.id);
      }

      // Add 2 distant Contact Hulks for live LoS / Radar Cone Shadow showcase
      var t1Water = BB.MapGenerator.findNearestWaterTile(map, 48, 56);
      var trg1 = createShipRecord({
        id: 'CONTACT-1',
        callsign: 'CNT-01',
        variantId: 'RADAR_CA',
        heading: Math.PI * 0.25
      }, t1Water.x, t1Water.z, 'CONTACT');
      ships[trg1.id] = trg1;

      var t2Water = BB.MapGenerator.findNearestWaterTile(map, 64, 34);
      var trg2 = createShipRecord({
        id: 'CONTACT-2',
        callsign: 'CNT-02',
        variantId: 'FAST_BB',
        heading: Math.PI * 0.72
      }, t2Water.x, t2Water.z, 'CONTACT');
      ships[trg2.id] = trg2;

      return {
        version: BB.VERSION,
        turn: 1,
        map: map,
        ships: ships,
        shipOrder: shipOrder,
        contactOrder: ['CONTACT-1', 'CONTACT-2'],
        dirty: { map: true, weather: true }
      };
    },

    getPlayerShips: function (state) {
      return state.shipOrder.map(function (id) { return state.ships[id]; });
    },

    commandMove: function (state, shipId, tx, tz) {
      var ship = state.ships[shipId];
      if (!ship) return { ok: false, reason: 'NO_SHIP' };
      if (BB.MapGenerator.isLand(state.map, tx, tz)) {
        return { ok: false, reason: 'LAND_BLOCKED' };
      }
      var maxDist = BB.getEffectiveSpeed(ship) * 2.5;
      var path = BB.MapGenerator.findWaterPath(state.map, ship.x, ship.z, tx, tz, maxDist);
      if (!path || path.length < 2) {
        return { ok: false, reason: 'NO_WATER_PATH' };
      }
      // Compute path length and cap at 2x speed per sandbox test command for pleasant map traversal
      var totalLen = 0;
      for (var i = 0; i < path.length - 1; i++) {
        totalLen += BB.dist(path[i].x, path[i].z, path[i + 1].x, path[i + 1].z);
      }
      var dest = path[path.length - 1];
      var last = path[path.length - 2];
      ship.x = dest.x;
      ship.z = dest.z;
      ship.heading = Math.atan2(dest.z - last.z, dest.x - last.x);
      ship.turretYaw = ship.heading;
      if (ship.radarActive) ship.radarYaw = ship.heading;
      ship.hasMoved = true;
      return { ok: true, path: path, dist: totalLen };
    },

    aimAt: function (state, shipId, tx, tz) {
      var ship = state.ships[shipId];
      if (!ship) return { ok: false };
      var ang = Math.atan2(tz - ship.z, tx - ship.x);
      ship.turretYaw = ang;
      ship.radarYaw = ang;
      ship.radarActive = true;
      ship.emconSilent = false;
      return { ok: true, bearingDeg: BB.headingToBearingDeg(ang) };
    },

    selectWeapon: function (state, shipId, weaponId) {
      var ship = state.ships[shipId];
      if (!ship || !BB.WEAPONS[weaponId]) return false;
      ship.selectedWeaponId = weaponId;
      return true;
    },

    toggleRadar: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship) return false;
      ship.radarActive = !ship.radarActive;
      if (ship.radarActive) {
        ship.emconSilent = false;
        ship.hasScanned = true;
      }
      return ship.radarActive;
    },

    toggleEmcon: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship) return false;
      ship.emconSilent = !ship.emconSilent;
      if (ship.emconSilent) ship.radarActive = false;
      return ship.emconSilent;
    },

    toggleSubmerge: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship || !BB.CLASSES[ship.classId].canSubmerge) return false;
      ship.submerged = !ship.submerged;
      if (ship.submerged) {
        ship.radarActive = false;
        ship.emconSilent = true;
      }
      return ship.submerged;
    },

    cycleSectionDamage: function (state, shipId, sectionKey) {
      var ship = state.ships[shipId];
      if (!ship || !ship.sections[sectionKey]) return null;
      var sec = ship.sections[sectionKey];
      var nextState = 'OK';
      if (sec.hp >= sec.maxHp) {
        sec.hp = Math.round(sec.maxHp * 0.40);
        nextState = 'DMG';
      } else if (sec.hp > 0) {
        sec.hp = 0;
        nextState = 'DEST';
      } else {
        sec.hp = sec.maxHp;
        nextState = 'OK';
      }
      return nextState;
    },

    resetTurn: function (state) {
      state.turn += 1;
      for (var i = 0; i < state.shipOrder.length; i++) {
        var s = state.ships[state.shipOrder[i]];
        s.hasMoved = false;
        s.hasScanned = false;
        s.hasFired = false;
      }
      return state.turn;
    },

    computeShipRadarCone: function (state, shipId) {
      var ship = state.ships[shipId];
      if (!ship || !ship.radarActive || ship.submerged) return null;
      var variant = BB.getVariant(ship.variantId);
      var r = BB.getEffectiveRadarRange(ship);
      if (BB.MapGenerator.getWeatherAt(state.map, ship.x, ship.z) === BB.WEATHER.STORM) {
        r *= 0.80; // Storm clutter reduces radar effectiveness
      }
      var halfArc = BB.degToRad((variant.radarArcDeg || 80) * 0.5);
      return BB.MapGenerator.computeOccludedRadarCone(state.map, ship.x, ship.z, ship.radarYaw, halfArc, r, 68);
    }
  };
})(window.BB = window.BB || {});
