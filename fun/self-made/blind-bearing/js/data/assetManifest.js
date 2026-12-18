(function (BB) {
  'use strict';

  // External Asset Manifest for custom user-supplied Audio, 3D (.glb) models, and Ship Portraits (.jpg/.jpeg/.png).
  // Keep slots null until real files are dropped into assets/,
  // preventing 404 console errors while allowing 1-line overrides later.
  BB.ASSET_MANIFEST = {
    audio: {
      bgm: {
        menu: null,   // e.g. './assets/audio/bgm/menu/menu_theme.mp3'
        battle: null  // e.g. './assets/audio/bgm/battle/battle_tension.mp3'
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
      ships: {
        DREADNOUGHT_BB: null, // e.g. './assets/images/ships/dreadnought_bb.jpg'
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
