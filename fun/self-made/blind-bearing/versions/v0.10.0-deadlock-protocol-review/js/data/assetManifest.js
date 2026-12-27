(function (BB) {
  'use strict';

  // External Asset Manifest for custom user-supplied Audio, 3D (.glb) models, and Ship Portraits (.jpg/.jpeg/.png).
  // Keep slots null until real files are dropped into assets/,
  // preventing 404 console errors while allowing 1-line overrides later.
  BB.ASSET_MANIFEST = {
    audio: {
      bgm: {
        menu: [
          './sounds/bgm/menu bgm/Iron Radar.mp3',
          './sounds/bgm/menu bgm/333098171.ogg',
          './sounds/bgm/menu bgm/Abyssal Depth.mp3',
          './sounds/bgm/menu bgm/Depth Pressure.mp3',
          './sounds/bgm/menu bgm/Iron Depths.mp3',
          "./sounds/bgm/menu bgm/Leviathan's Ruin.mp3"
        ],
        battle: [
          './sounds/bgm/Squadron combat 2.ogg',
          './sounds/bgm/War & War.ogg',
          './sounds/bgm/Possessed by Disease.ogg',
          './sounds/bgm/2388096.ogg',
          './sounds/bgm/434040576.ogg',
          './sounds/bgm/582333983.ogg',
          './sounds/bgm/939899708.ogg',
          './sounds/bgm/999844789.ogg'
        ],
        victory_UFN: [
          './sounds/space/Iron Victory (UFN Victory).mp3'
        ],
        victory_CRN: [
          './sounds/space/Jade Victory (CRN Victory).mp3'
        ],
        deadlock: [
          './sounds/space/Deadlock Protocol.mp3'
        ],
        deadlockFallback: './sounds/bgm/War & War.ogg'
      },
      space: {
        startBattle: './sounds/space/start battle sound.ogg'
      },
      sfx: {
        gunHeavy: [
          './sounds/effect sounds/Gun bigger than 130mm 1.mp3',
          './sounds/effect sounds/Gun bigger than 130mm 2.mp3',
          './sounds/effect sounds/Gun bigger than 130mm 3.mp3',
          './sounds/effect sounds/Gun bigger than 130mm 4.mp3',
          './sounds/effect sounds/Gun bigger than 130mm 5.mp3'
        ],
        gunLight: [
          './sounds/effect sounds/Gun smaller than 130mm 1.mp3',
          './sounds/effect sounds/Gun smaller than 130mm 2.mp3',
          './sounds/effect sounds/Gun smaller than 130mm 3.mp3',
          './sounds/effect sounds/Gun smaller than 130mm 4.mp3'
        ],
        fireEcho: [
          './sounds/effect sounds/fire echo.wav',
          './sounds/effect sounds/fire echo 2.wav'
        ],
        torpedo: './sounds/effect sounds/torpedo launch.mp3',
        hitSurvive: [
          './sounds/effect sounds/Ship hit explosion (survive) 1.mp3',
          './sounds/effect sounds/Ship hit explosion (survive) 2.mp3',
          './sounds/effect sounds/Ship hit explosion (survive) 3.mp3',
          './sounds/effect sounds/Ship hit explosion (survive) 4.mp3'
        ],
        hitDestroyed: [
          './sounds/effect sounds/Ship hit explosion (destroyed) 1.mp3',
          './sounds/effect sounds/Ship hit explosion (destroyed) 2.mp3',
          './sounds/effect sounds/Ship hit explosion (destroyed) 3.mp3',
          './sounds/effect sounds/Ship hit explosion (destroyed) 4.mp3'
        ],
        sinkSiren: './sounds/effect sounds/ship siren when sink.mp3',
        sinkBubble: './sounds/effect sounds/ship sink bubble.ogg',
        airstrike: './sounds/effect sounds/aircarft take off.mp3',
        sonar: './sounds/effect sounds/sonar ping.wav',
        radarSweepLoop: './sounds/effect sounds/radar sweep (pick random timeframe).mp3',
        shipMovingLoop: [
          './sounds/effect sounds/ship moving (pick random timeframe) 1.mp3',
          './sounds/effect sounds/ship moving (pick random timeframe) 2.mp3'
        ],
        submarineMoving: './sounds/effect sounds/submarine moving.mp3',
        missile: [
          './sounds/effect sounds/missile launch 1.mp3',
          './sounds/effect sounds/missile launch 2.mp3'
        ],
        waterSplash: [
          './sounds/effect sounds/water splash 1.mp3',
          './sounds/effect sounds/water splash 2.mp3',
          './sounds/effect sounds/water splash 3.mp3'
        ],
        mine: './sounds/effect sounds/mine deploy.mp3',
        mineBlast: './sounds/effect sounds/sea mine explosion.mp3',
        aegis: [
          './sounds/effect sounds/aegis intercept 1.mp3',
          './sounds/effect sounds/aegis intercept 2.mp3'
        ],
        radar: './sounds/effect sounds/radar confirm.mp3',
        satellite: './sounds/effect sounds/satellite scan.mp3',
        click: './sounds/effect sounds/ui click.ogg',
        select: './sounds/effect sounds/ui select.mp3',
        decisiveClick: './sounds/effect sounds/ui decisive click.ogg',
        cannon: null,
        explosion: null,
        sink: null,
        engine: null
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
