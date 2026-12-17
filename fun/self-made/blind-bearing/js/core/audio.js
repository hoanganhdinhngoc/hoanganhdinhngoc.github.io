(function (BB) {
  'use strict';

  var STORAGE_KEY = 'bb_sfx_muted';
  var ctx = null;
  var muted = false;

  try {
    muted = (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1');
  } catch (e) {
    muted = false;
  }

  function ensureCtx() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { ctx = new AC(); } catch (e) { ctx = null; }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) { /* ignore */ }
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type, vol, delay) {
    var ac = ensureCtx();
    if (!ac) return;
    var now = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol || 0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  BB.Audio = {
    isMuted: function () { return muted; },

    toggleMute: function () {
      muted = !muted;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
        }
      } catch (e) { /* ignore */ }
      if (!muted) BB.Audio.playClick();
      return muted;
    },

    playClick: function () {
      tone(680, 520, 0.045, 'square', 0.035);
    },

    playSelect: function () {
      tone(520, 780, 0.06, 'triangle', 0.055);
      tone(980, 1180, 0.05, 'sine', 0.04, 0.04);
    },

    playRadarSweep: function (enabled) {
      if (enabled) {
        tone(880, 1420, 0.14, 'sine', 0.06);
        tone(1160, 1740, 0.16, 'triangle', 0.04, 0.08);
      } else {
        tone(640, 320, 0.11, 'sine', 0.045);
      }
    },

    playSonarPing: function () {
      tone(1320, 1295, 0.48, 'sine', 0.085);
      tone(1320, 1270, 0.35, 'sine', 0.03, 0.18);
    },

    playMoveEngine: function (shipClass) {
      if (shipClass === 'SS') {
        tone(95, 72, 0.24, 'sine', 0.05);
      } else if (shipClass === 'FSG' || shipClass === 'DD') {
        tone(175, 235, 0.20, 'sawtooth', 0.04);
      } else {
        tone(78, 62, 0.28, 'triangle', 0.06);
      }
    },

    playTurretSlew: function () {
      tone(220, 260, 0.09, 'sawtooth', 0.03);
    },

    playDamageAlert: function (destroyed) {
      if (destroyed) {
        tone(280, 90, 0.32, 'sawtooth', 0.075);
        tone(180, 65, 0.38, 'square', 0.055, 0.08);
      } else {
        tone(420, 310, 0.16, 'triangle', 0.055);
      }
    },

    playMapGen: function () {
      tone(340, 510, 0.08, 'triangle', 0.05);
      tone(510, 760, 0.10, 'sine', 0.05, 0.07);
    }
  };
})(window.BB = window.BB || {});
