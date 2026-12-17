(function (BB) {
  'use strict';

  // External Asset Manifest for custom user-supplied Audio & 3D (.glb) models.
  // Keep slots null until real files are dropped into assets/audio/ or assets/models/,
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
        CARRIER_PLANE: null
      },
      missiles: {
        CRUISE_MISSILE: null,
        SEA_MINE: null
      },
      props: {}
    }
  };
})(window.BB = window.BB || {});
