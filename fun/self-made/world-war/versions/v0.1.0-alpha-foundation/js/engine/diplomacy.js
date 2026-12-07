(function (WW) {
  'use strict';

  WW.Diplomacy = {
    initRelations: function (state) {
      state.diplomacy = {};
      var ids = WW.PLAYABLE_IDS;
      for (var i = 0; i < ids.length; i++) {
        for (var j = i + 1; j < ids.length; j++) {
          var a = ids[i];
          var b = ids[j];
          var key = WW.diploPairKey(a, b);
          var score = WW.getInitialRelation(a, b);
          state.diplomacy[key] = {
            score: score,
            atWar: false,
            status: WW.relationScoreToStatus(score, false)
          };
        }
      }

      // If FLASHPOINT mode, trigger realistic geopolitical conflict at 1920 start
      if (state.startMode === WW.START_MODE.FLASHPOINT) {
        var player = state.playerNationId;
        var westernBloc = ['USA', 'CAN', 'GBR', 'FRA', 'DEU', 'JPN', 'AUS'];
        var easternBloc = ['RUS', 'CHN'];

        if (westernBloc.indexOf(player) !== -1) {
          // Western nations face RUS & CHN coalition tensions -> open war against primary rivals
          WW.Diplomacy.setWar(state, 'USA', 'RUS', true, false);
          WW.Diplomacy.setWar(state, 'USA', 'CHN', true, false);
          WW.Diplomacy.setWar(state, 'GBR', 'RUS', true, false);
          WW.Diplomacy.setWar(state, 'JPN', 'CHN', true, false);
          WW.Diplomacy.setWar(state, 'JPN', 'RUS', true, false);
          if (player !== 'USA' && player !== 'GBR' && player !== 'JPN') {
            WW.Diplomacy.setWar(state, player, 'RUS', true, false);
            WW.Diplomacy.setWar(state, player, 'CHN', true, false);
          }
        } else {
          // Player picked RUS or CHN -> Western coalition opens war
          WW.Diplomacy.setWar(state, player, 'USA', true, false);
          WW.Diplomacy.setWar(state, player, 'GBR', true, false);
          WW.Diplomacy.setWar(state, player, 'JPN', true, false);
          if (player === 'RUS') {
            WW.Diplomacy.setWar(state, 'RUS', 'DEU', true, false);
          } else {
            WW.Diplomacy.setWar(state, 'CHN', 'AUS', true, false);
          }
        }
      }
    },

    getPair: function (state, a, b) {
      if (!a || !b || a === b) return null;
      var key = WW.diploPairKey(a, b);
      return state.diplomacy[key] || null;
    },

    getRelationScore: function (state, a, b) {
      if (a === b) return 100;
      var p = WW.Diplomacy.getPair(state, a, b);
      return p ? p.score : 0;
    },

    getStatus: function (state, a, b) {
      if (a === b) return WW.DIPLO_STATE.ALLIED;
      var p = WW.Diplomacy.getPair(state, a, b);
      if (!p) return WW.DIPLO_STATE.NEUTRAL; // Neutral minor states
      return p.status;
    },

    isAtWar: function (state, a, b) {
      if (!a || !b || a === b) return false;
      var p = WW.Diplomacy.getPair(state, a, b);
      if (p) return !!p.atWar;
      return false;
    },

    isAllied: function (state, a, b) {
      if (a === b) return true;
      var p = WW.Diplomacy.getPair(state, a, b);
      return !!(p && !p.atWar && p.status === WW.DIPLO_STATE.ALLIED);
    },

    canAttackTargetOwner: function (state, attackerId, defenderOwnerId) {
      if (!defenderOwnerId) return false;
      if (attackerId === defenderOwnerId) return false;
      var defCountry = state.countries[defenderOwnerId];
      // Neutral minor nations can always be attacked/invaded directly
      if (!defCountry || !defCountry.playable) return true;
      // Major powers require WAR state (or attacking a rival triggers war check)
      return WW.Diplomacy.isAtWar(state, attackerId, defenderOwnerId);
    },

    setWar: function (state, a, b, atWar, logIt) {
      var p = WW.Diplomacy.getPair(state, a, b);
      if (!p) return false;
      p.atWar = !!atWar;
      if (atWar) {
        p.score = Math.min(p.score, -75);
      } else {
        p.score = Math.max(p.score, -15);
      }
      p.status = WW.relationScoreToStatus(p.score, p.atWar);
      if (logIt) {
        if (atWar) {
          WW.State.addLog(state, 'log_war_declared', {
            actor: WW.i18n.t('nation_' + a),
            target: WW.i18n.t('nation_' + b)
          }, 'alert');
        } else {
          WW.State.addLog(state, 'log_peace_signed', {
            actor: WW.i18n.t('nation_' + a),
            target: WW.i18n.t('nation_' + b)
          }, 'diplo');
        }
      }
      return true;
    },

    declareWar: function (state, actorId, targetId) {
      if (!state.countries[actorId] || !state.countries[targetId]) return false;
      if (!state.countries[targetId].alive || !state.countries[targetId].playable) return false;
      var pair = WW.Diplomacy.getPair(state, actorId, targetId);
      if (!pair || pair.atWar) return false;

      var wasFriendlyOrAllied = pair.score >= 55;
      WW.Diplomacy.setWar(state, actorId, targetId, true, true);

      // Betrayal penalty if attacking close ally
      if (wasFriendlyOrAllied) {
        for (var i = 0; i < WW.PLAYABLE_IDS.length; i++) {
          var other = WW.PLAYABLE_IDS[i];
          if (other === actorId || other === targetId) continue;
          var op = WW.Diplomacy.getPair(state, actorId, other);
          if (op) {
            op.score = Math.max(-100, op.score - 35);
            op.status = WW.relationScoreToStatus(op.score, op.atWar);
          }
        }
      }

      // Strong allies of target (>= 85 affinity) react negatively to actor
      for (var k = 0; k < WW.PLAYABLE_IDS.length; k++) {
        var ally = WW.PLAYABLE_IDS[k];
        if (ally === actorId || ally === targetId || !state.countries[ally].alive) continue;
        var aToT = WW.Diplomacy.getRelationScore(state, ally, targetId);
        if (aToT >= 82 && !WW.Diplomacy.isAtWar(state, actorId, ally)) {
          var pa = WW.Diplomacy.getPair(state, actorId, ally);
          if (pa) {
            pa.score = Math.max(-100, pa.score - 30);
            pa.status = WW.relationScoreToStatus(pa.score, pa.atWar);
          }
        }
      }
      return true;
    },

    proposePeace: function (state, actorId, targetId) {
      var pair = WW.Diplomacy.getPair(state, actorId, targetId);
      if (!pair || !pair.atWar) return false;
      var actor = state.countries[actorId];
      if (!actor || actor.money < 400) return false;
      // If affinity isn't totally deep -95, accept ceasefire for $400 diplomatic indemnity
      actor.money -= 400;
      pair.score = Math.min(0, pair.score + 55);
      WW.Diplomacy.setWar(state, actorId, targetId, false, true);
      return true;
    },

    proposeAlliance: function (state, actorId, targetId) {
      var pair = WW.Diplomacy.getPair(state, actorId, targetId);
      if (!pair || pair.atWar) return false;
      if (pair.status === WW.DIPLO_STATE.ALLIED) return true;
      var actor = state.countries[actorId];
      if (!actor || actor.money < 300) return false;
      if (pair.score < 35) return false; // Hostile rivals refuse alliance
      actor.money -= 300;
      pair.score = Math.min(100, Math.max(75, pair.score + 20));
      pair.status = WW.relationScoreToStatus(pair.score, false);
      WW.State.addLog(state, 'log_alliance_formed', {
        actor: WW.i18n.t('nation_' + actorId),
        target: WW.i18n.t('nation_' + targetId)
      }, 'diplo');
      return true;
    },

    evaluateMonthlyDiplomacy: function (state) {
      // Gentle natural drift back toward real-world geopolitical baseline
      var ids = WW.PLAYABLE_IDS;
      for (var i = 0; i < ids.length; i++) {
        for (var j = i + 1; j < ids.length; j++) {
          var a = ids[i];
          var b = ids[j];
          if (!state.countries[a].alive || !state.countries[b].alive) continue;
          var key = WW.diploPairKey(a, b);
          var pair = state.diplomacy[key];
          var base = WW.getInitialRelation(a, b);
          if (!pair.atWar) {
            if (pair.score < base) pair.score = Math.min(base, pair.score + 1);
            else if (pair.score > base) pair.score = Math.max(base, pair.score - 1);
            pair.status = WW.relationScoreToStatus(pair.score, false);

            // In cold tension or mid-game, deeply hostile pairs (-70 or below) may escalate to war
            if (pair.score <= -70 && state.turn >= 2 && a !== state.playerNationId && b !== state.playerNationId) {
              if (state.rng.next() < 0.08) {
                WW.Diplomacy.setWar(state, a, b, true, true);
              }
            }
          }
        }
      }
    },

    // Capturing a country's Capital annexes 100% of its tiles & buildings!
    annexCountry: function (state, conquerorId, victimId) {
      if (!victimId || conquerorId === victimId) return;
      var victim = state.countries[victimId];
      var conqueror = state.countries[conquerorId];
      if (!victim || !conqueror) return;

      var capName = WW.NATIONS[victimId] ? WW.NATIONS[victimId].capital.name : victimId;

      // Transfer all tiles belonging to victim
      for (var i = 0; i < state.tiles.length; i++) {
        var t = state.tiles[i];
        if (t.owner === victimId) {
          t.owner = conquerorId;
          t.isCapital = false;
        }
      }

      // Transfer all buildings belonging to victim (downgrade victim's capital to normal City)
      var bKeys = Object.keys(state.buildings);
      for (var b = 0; b < bKeys.length; b++) {
        var bldg = state.buildings[bKeys[b]];
        if (bldg.owner === victimId) {
          bldg.owner = conquerorId;
          if (bldg.isCapital) {
            bldg.isCapital = false;
            bldg.hp = Math.max(80, Math.round(bldg.maxHp * 0.6));
          }
        }
      }

      // Disband victim's remaining units
      var uKeys = Object.keys(state.units);
      for (var u = 0; u < uKeys.length; u++) {
        var unit = state.units[uKeys[u]];
        if (unit.owner === victimId) {
          delete state.units[uKeys[u]];
        }
      }

      victim.alive = false;
      victim.money = 0;
      conqueror.stats.citiesCaptured += 1;
      state.dirty.terrain = true;
      state.dirty.borders = true;
      state.dirty.buildings = true;
      state.dirty.units = true;

      WW.State.addLog(state, 'log_capital_captured', {
        conqueror: WW.i18n.t('nation_' + conquerorId),
        city: capName,
        victim: WW.i18n.t('nation_' + victimId)
      }, 'alert');

      WW.Diplomacy.checkVictoryOrDefeat(state);
    },

    checkVictoryOrDefeat: function (state) {
      if (state.status !== 'PLAYING') return;
      var player = state.countries[state.playerNationId];
      if (!player || !player.alive) {
        state.status = 'DEFEAT';
        return;
      }

      // Victory if no hostile or rival great power remains alive (only player and allies remain, or player is last standing)
      var aliveNonAlliedMajors = 0;
      var aliveOtherMajors = 0;
      for (var i = 0; i < WW.PLAYABLE_IDS.length; i++) {
        var id = WW.PLAYABLE_IDS[i];
        if (id === state.playerNationId) continue;
        if (state.countries[id].alive) {
          aliveOtherMajors++;
          if (!WW.Diplomacy.isAllied(state, state.playerNationId, id)) {
            aliveNonAlliedMajors++;
          }
        }
      }

      if (aliveOtherMajors === 0 || aliveNonAlliedMajors === 0) {
        state.status = 'VICTORY';
        state.winnerId = state.playerNationId;
      }
    }
  };
})(window.WW = window.WW || {});
