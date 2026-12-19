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
      ships: {
        CV: null,     // e.g. './assets/models/ships/cv.glb'
        BB: null,
        CA: null,
        DD: null,
        FSG: null,
        SS: null
      },
      aircraft: {
        CARRIER_PLANE: './assets/models/aircraft/fighter.glb',
        CARRIER_FIGHTER: './assets/models/aircraft/fighter.glb'
      },
      missiles: {
        CRUISE_MISSILE: null,
        SHELL: null,
        TORPEDO: null,
        SEA_MINE: null
      },
      props: {}
    },
    images: {
      factions: {
        UFN: './assets/images/factions/ufn-logo.png',
        CRN: './assets/images/factions/crn-logo.png'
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
})(window.BB = window.BB || {});
