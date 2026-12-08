(function (WW) {
  'use strict';

  function resetTurnUnits(state) {
    var uKeys = Object.keys(state.units);
    for (var i = 0; i < uKeys.length; i++) {
      var u = state.units[uKeys[i]];
      u.moveLeft = u.maxMove;
      u.hasAttacked = false;
      if (u.cruiseCooldown > 0) u.cruiseCooldown -= 1;
      if (u.revealedTurns > 0) u.revealedTurns -= 1;

      // Gentle field repair when stationed on friendly building
      var b = WW.State.getBuildingAt(state, u.x, u.y);
      if (b && b.owner === u.owner && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.12));
      }
    }
  }

  WW.ActionDispatcher = {
    dispatch: function (state, action) {
      if (!state || !action || !action.type) return { ok: false };
      var actor = action.actorId || state.playerNationId;

      if (state.status !== 'PLAYING' && action.type !== 'NEW_GAME') {
        return { ok: false, reason: 'GAME_OVER' };
      }

      switch (action.type) {
        case 'MOVE':
          return WW.Combat.moveUnit(state, action.unitId, action.tx, action.ty);

        case 'ATTACK':
          return WW.Combat.attackTarget(state, action.unitId, action.tx, action.ty);

        case 'BUILD':
          return WW.Economy.buildStructure(state, actor, action.tx, action.ty, action.buildingType);

        case 'UPGRADE_CITY':
          return WW.Economy.upgradeCity(state, actor, action.buildingId);

        case 'RECRUIT':
          return WW.Economy.recruitUnit(state, actor, action.buildingId, action.unitType);

        case 'RESEARCH':
          return WW.Economy.researchTech(state, actor, action.techId);

        case 'CARRIER_EQUIP':
          return WW.Combat.equipCarrierAircraft(state, actor, action.carrierId, action.unitType);

        case 'CARRIER_LAUNCH':
          return WW.Combat.launchCarrierAircraft(state, actor, action.carrierId, action.aircraftId, action.tx, action.ty);

        case 'TRANSPORT_LOAD':
          return WW.Combat.loadTransportUnit(state, actor, action.transportId);

        case 'AIRDROP':
          return WW.Combat.airdropUnit(state, actor, action.transportId, action.tx, action.ty);

        case 'CRUISE_MISSILE':
          return WW.Combat.fireCruiseMissile(state, actor, action.unitId, action.tx, action.ty);

        case 'ARM_NUKE':
          return WW.Combat.armNuclearWarhead(state, actor, action.sourceKind, action.sourceId);

        case 'LAUNCH_NUKE':
          return WW.Combat.launchNuclearStrike(state, actor, action.sourceKind, action.sourceId, action.tx, action.ty);

        case 'DECLARE_WAR':
          return { ok: WW.Diplomacy.declareWar(state, actor, action.targetId) };

        case 'PROPOSE_PEACE':
          return { ok: WW.Diplomacy.proposePeace(state, actor, action.targetId) };

        case 'PROPOSE_ALLIANCE':
          return { ok: WW.Diplomacy.proposeAlliance(state, actor, action.targetId) };

        case 'END_TURN':
          // Reset movement/attack cooldowns before AI moves
          resetTurnUnits(state);

          // Run AI for all 8 other Great Powers
          WW.AI.runTurnForAllAI(state);

          // Collect player monthly taxes & upkeep for upcoming month
          WW.Economy.collectMonthlyTaxes(state, state.playerNationId);

          // Advance calendar: 1 turn = 1 month from Jan 1920
          state.turn += 1;
          state.month += 1;
          if (state.month > 12) {
            state.month = 1;
            state.year += 1;
          }

          // Evaluate monthly geopolitical drift & checks
          WW.Diplomacy.evaluateMonthlyDiplomacy(state);
          WW.Diplomacy.checkVictoryOrDefeat(state);
          WW.State.recordTurnStats(state);
          WW.State.saveToStorage(state);
          return { ok: true };

        default:
          return { ok: false, reason: 'UNKNOWN_ACTION' };
      }
    }
  };

  // Cloudflare Workers + Durable Objects WebSocket Room Code Adapter (v0.1.0 Preview Stub)
  var activeRoomCode = null;
  var connected = false;

  WW.NetworkAdapter = {
    isConnected: function () { return connected; },
    getRoomCode: function () { return activeRoomCode; },
    createRoom: function () {
      var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      var code = 'WW-';
      for (var i = 0; i < 4; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      activeRoomCode = code;
      connected = false;
      return { ok: true, roomCode: code, mode: 'PREVIEW_STUB' };
    },
    joinRoom: function (code) {
      if (!code || code.trim().length < 4) return { ok: false };
      activeRoomCode = code.trim().toUpperCase();
      connected = false;
      return { ok: true, roomCode: activeRoomCode, mode: 'PREVIEW_STUB' };
    },
    sendAction: function (action) {
      // In live Cloudflare mode, sends JSON frame over WebSocket wss://.../room/{code}
      return { sent: false, queuedLocally: true, action: action };
    },
    disconnect: function () {
      activeRoomCode = null;
      connected = false;
    }
  };
})(window.WW = window.WW || {});
