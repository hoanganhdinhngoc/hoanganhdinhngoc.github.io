(function (BB) {
  'use strict';

  var MUTE_KEY = 'bb_sfx_muted';
  var BGM_KEY = 'bb_bgm_muted';
  var VOL_KEY = 'bb_audio_vol';

  var ctx = null;
  var muted = false;
  var bgmMuted = false;
  var masterVol = 0.7;
  var currentBgmMode = 'none';
  var activeBgmEl = null;

  try {
    if (typeof localStorage !== 'undefined') {
      muted = localStorage.getItem(MUTE_KEY) === '1';
      bgmMuted = localStorage.getItem(BGM_KEY) === '1';
      var v = parseFloat(localStorage.getItem(VOL_KEY));
      if (Number.isFinite(v)) masterVol = BB.clamp(v, 0, 1);
    }
  } catch (e) { /* ignore */ }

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

  function playManifestSfx(slotKey) {
    if (muted || typeof Audio === 'undefined') return false;
    var url = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.sfx && BB.ASSET_MANIFEST.audio.sfx[slotKey];
    if (!url) return false;
    try {
      var el = new Audio(url);
      el.volume = masterVol;
      el.play().catch(function () {});
      return true;
    } catch (e) {
      return false;
    }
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
    var g = (vol || 0.08) * masterVol;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, g), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  BB.Audio = {
    isMuted: function () { return muted; },
    isBgmMuted: function () { return bgmMuted; },
    getVolume: function () { return masterVol; },

    setVolume: function (v) {
      masterVol = BB.clamp(v, 0, 1);
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(VOL_KEY, String(masterVol)); } catch (e) { /* ignore */ }
      if (activeBgmEl) activeBgmEl.volume = bgmMuted ? 0 : masterVol * 0.45;
    },

    toggleMute: function () {
      muted = !muted;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (!muted) BB.Audio.playClick();
      return muted;
    },

    toggleBgm: function () {
      bgmMuted = !bgmMuted;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BGM_KEY, bgmMuted ? '1' : '0'); } catch (e) { /* ignore */ }
      BB.Audio.setBgmMode(currentBgmMode);
      return bgmMuted;
    },

    setBgmMode: function (mode) {
      currentBgmMode = mode || 'none';
      if (activeBgmEl) {
        try { activeBgmEl.pause(); } catch (e) { /* ignore */ }
        activeBgmEl = null;
      }
      if (bgmMuted || currentBgmMode === 'none' || typeof Audio === 'undefined') return;
      var url = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.bgm && BB.ASSET_MANIFEST.audio.bgm[currentBgmMode];
      if (!url) return;
      try {
        activeBgmEl = new Audio(url);
        activeBgmEl.loop = true;
        activeBgmEl.volume = masterVol * 0.45;
        activeBgmEl.play().catch(function () {});
      } catch (e) {
        activeBgmEl = null;
      }
    },

    playClick: function () {
      if (playManifestSfx('click')) return;
      tone(680, 520, 0.04, 'square', 0.03);
    },

    playSelect: function () {
      tone(520, 780, 0.06, 'triangle', 0.05);
      tone(980, 1180, 0.05, 'sine', 0.04, 0.04);
    },

    playRadarSweep: function (enabled) {
      if (playManifestSfx('radar')) return;
      if (enabled !== false) {
        tone(880, 1420, 0.14, 'sine', 0.06);
        tone(1160, 1740, 0.16, 'triangle', 0.04, 0.08);
      } else {
        tone(640, 320, 0.11, 'sine', 0.04);
      }
    },

    playSonarPing: function () {
      if (playManifestSfx('sonar')) return;
      tone(1320, 1295, 0.48, 'sine', 0.085);
      tone(1320, 1270, 0.35, 'sine', 0.03, 0.18);
    },

    playSatelliteScan: function () {
      if (playManifestSfx('satellite')) return;
      tone(440, 880, 0.18, 'sine', 0.05);
      tone(880, 1760, 0.22, 'triangle', 0.045, 0.10);
    },

    playMoveEngine: function (shipClass) {
      if (playManifestSfx('engine')) return;
      if (shipClass === 'SS') tone(95, 72, 0.24, 'sine', 0.05);
      else if (shipClass === 'FSG' || shipClass === 'DD') tone(175, 235, 0.20, 'sawtooth', 0.04);
      else tone(78, 62, 0.28, 'triangle', 0.06);
    },

    playTurretSlew: function () {
      tone(220, 260, 0.07, 'sawtooth', 0.025);
    },

    playCannon: function () {
      if (playManifestSfx('cannon')) return;
      tone(145, 38, 0.28, 'sawtooth', 0.095);
      tone(92, 28, 0.36, 'square', 0.075, 0.03);
    },

    playMissileLaunch: function () {
      if (playManifestSfx('missile')) return;
      tone(220, 680, 0.32, 'sawtooth', 0.075);
      tone(140, 520, 0.28, 'triangle', 0.06, 0.05);
    },

    playTorpedo: function () {
      if (playManifestSfx('torpedo')) return;
      tone(190, 95, 0.22, 'sine', 0.06);
      tone(110, 68, 0.26, 'triangle', 0.05, 0.06);
    },

    playMineDeploy: function () {
      if (playManifestSfx('mine')) return;
      tone(310, 130, 0.18, 'sine', 0.055);
    },

    playMineBlast: function () {
      if (playManifestSfx('mineBlast')) return;
      tone(160, 32, 0.45, 'sawtooth', 0.11);
      tone(90, 24, 0.52, 'square', 0.09, 0.04);
    },

    playAirStrike: function () {
      if (playManifestSfx('airstrike')) return;
      tone(380, 740, 0.25, 'sawtooth', 0.055);
      tone(520, 290, 0.30, 'triangle', 0.05, 0.12);
    },

    playAegisIntercept: function () {
      if (playManifestSfx('aegis')) return;
      tone(980, 1650, 0.10, 'square', 0.055);
      tone(620, 220, 0.18, 'sawtooth', 0.065, 0.09);
    },

    playExplosion: function (heavy) {
      if (playManifestSfx('explosion')) return;
      tone(heavy ? 120 : 180, 30, heavy ? 0.45 : 0.26, 'sawtooth', heavy ? 0.10 : 0.07);
      tone(82, 24, heavy ? 0.50 : 0.28, 'square', 0.075, 0.04);
    },

    playSink: function () {
      if (playManifestSfx('sink')) return;
      tone(160, 28, 0.65, 'sawtooth', 0.11);
      tone(95, 22, 0.72, 'triangle', 0.09, 0.10);
    },

    playMapGen: function () {
      tone(340, 510, 0.08, 'triangle', 0.05);
      tone(510, 760, 0.10, 'sine', 0.05, 0.07);
    }
  };
})(window.BB = window.BB || {});
