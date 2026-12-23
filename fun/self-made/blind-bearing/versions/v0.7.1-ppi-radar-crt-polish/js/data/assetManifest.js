(function (BB) {
  'use strict';

  // External Asset Manifest for custom user-supplied Audio, 3D (.glb) models, and Ship Portraits (.jpg/.jpeg/.png).
  // Keep slots null until real files are dropped into assets/,
  // preventing 404 console errors while allowing 1-line overrides later.
  BB.ASSET_MANIFEST = {
    audio: {
      bgm: {
        menu: [
          './sounds/bgm/menu bgm/Iron Radar.wav',
          './sounds/bgm/menu bgm/Abyssal Depth.wav',
          './sounds/bgm/menu bgm/Depth Pressure.wav',
          './sounds/bgm/menu bgm/Iron Depths.wav',
          './sounds/bgm/menu bgm/Iron Victory.wav',
          "./sounds/bgm/menu bgm/Leviathan's Ruin.wav"
        ],
        battle: [
          './sounds/bgm/Squadron combat 2.ogg',
          './sounds/bgm/War & War.ogg',
          './sounds/bgm/Possessed by Disease.ogg'
        ]
      },
      sfx: {
        cannon: null,
        missile: null,
        torpedo: null,
        mine: null,
        mineBlast: null,
        airstrike: null,
        aegis: null,
        radar: null,
        sonar: null,
        satellite: null,
        explosion: null,
        sink: null,
        engine: null,
        click: null
      }
    },
    models: {
      units: {
        UFN_BB: './3D%20models/UFN-battleship.glb',
        CRN_BB: './3D%20models/CRN-battleship.glb',
        UFN_CV: './3D%20models/UFN-aircraft-carrier.glb',
        CRN_CV: './3D%20models/CRN-aircraft-carrier.glb',
        UFN_CA: './3D%20models/UFN-cruiser.glb',
        CRN_CA: './3D%20models/CRN-cruiser.glb',
        UFN_DD: './3D%20models/UFN-destroyer.glb',
        CRN_DD: './3D%20models/CRN-destroyer.glb',
        UFN_FSG: './3D%20models/UFN-corvette.glb',
        CRN_FSG: './3D%20models/CRN-corvette.glb',
        UFN_SS: './3D%20models/UFN-submarine.glb',
        CRN_SS: './3D%20models/CRN-submarine.glb',
        UFN_FIGHTER: './3D%20models/UFN-fighter.glb',
        CRN_FIGHTER: './3D%20models/CRN-fighter.glb'
      },
      ships: {
        CV: null,
        BB: null,
        CA: null,
        DD: null,
        FSG: null,
        SS: null
      },
      aircraft: {
        CARRIER_PLANE: './3D%20models/UFN-fighter.glb',
        CARRIER_FIGHTER: './3D%20models/UFN-fighter.glb'
      },
      missiles: {
        CRUISE_MISSILE: null,
        SHELL: null,
        TORPEDO: null,
        SEA_MINE: null
      },
      props: {}
    },
    aircraftTypes: [
      { id: 'FIGHTER', nameKey: 'aircraft_fighter' }
    ],
    images: {
      factions: {
        UFN: './assets/images/factions/ufn-logo.webp',
        CRN: './assets/images/factions/crn-logo.webp'
      },
      ships: {
        DREADNOUGHT_BB: null,
        FAST_BB: null,
        FLEET_CV: null,
        ESCORT_CV: null,
        RADAR_CA: null,
        AEGIS_CA: null,
        ASW_DD: null,
        DDG_MISSILE: null,
        RECON_FSG: null,
        TORP_FSG: null,
        ATTACK_SS: null,
        SSGN_MISSILE: null
      }
    }
  };

  // Data-driven override slot enumeration: stays synced whenever factions, ship classes, or aircraft types change
  BB.getModelOverrideSlots = function () {
    var slots = [];
    var factions = BB.FACTION_ORDER || ['UFN', 'CRN'];
    var classes = BB.CLASS_ORDER || ['BB', 'CV', 'CA', 'DD', 'FSG', 'SS'];
    for (var c = 0; c < classes.length; c++) {
      var cid = classes[c];
      var cDef = BB.CLASSES && BB.CLASSES[cid];
      for (var f = 0; f < factions.length; f++) {
        var fid = factions[f];
        slots.push({
          key: fid + '_' + cid,
          faction: fid,
          classId: cid,
          kind: 'SHIP',
          nameKey: cDef ? cDef.nameKey : ('class_' + cid.toLowerCase())
        });
      }
    }
    var airTypes = (BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.aircraftTypes) || [];
    for (var a = 0; a < airTypes.length; a++) {
      var at = airTypes[a];
      for (var f2 = 0; f2 < factions.length; f2++) {
        var fid2 = factions[f2];
        slots.push({
          key: fid2 + '_' + at.id,
          faction: fid2,
          aircraftId: at.id,
          kind: 'AIRCRAFT',
          nameKey: at.nameKey
        });
      }
    }
    return slots;
  };
})(window.BB = window.BB || {});
