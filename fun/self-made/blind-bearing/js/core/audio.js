(function (BB) {
  'use strict';

  var MUTE_KEY = 'bb_sfx_muted';
  var BGM_KEY = 'bb_bgm_muted';
  var VOL_KEY = 'bb_audio_vol';
  var BGM_VOL_KEY = 'bb_bgm_vol';
  var SFX_VOL_KEY = 'bb_sfx_vol';

  var ctx = null;
  var muted = false;
  var bgmMuted = false;
  var masterVol = 0.72;
  var bgmVol = 0.34;
  var sfxVol = 0.72;
  var currentBgmMode = 'none';
  var activeBgmEl = null;
  var playlist = [];
  var trackIndex = 0;
  var menuIntroPlayed = false;
  var lastPlayedUrl = null;
  var unlockBound = false;

  function shuffleArray(arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function buildPlaylistForMode(mode, isInitialMenu) {
    var entry = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.bgm && BB.ASSET_MANIFEST.audio.bgm[mode];
    var raw = [];
    if (Array.isArray(entry)) raw = entry.slice();
    else if (typeof entry === 'string' && entry) raw = [entry];
    if (raw.length <= 1 || mode !== 'menu') return raw;

    if (isInitialMenu) {
      // Strictly keep index 0 ("Iron Radar.wav") first when the game opens, shuffle the rest!
      var first = raw[0];
      var rest = shuffleArray(raw.slice(1));
      return [first].concat(rest);
    }

    var reshuffled = shuffleArray(raw);
    if (lastPlayedUrl && reshuffled.length > 1 && reshuffled[0] === lastPlayedUrl) {
      var swap = reshuffled[0];
      reshuffled[0] = reshuffled[1];
      reshuffled[1] = swap;
    }
    return reshuffled;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      muted = localStorage.getItem(MUTE_KEY) === '1';
      bgmMuted = localStorage.getItem(BGM_KEY) === '1';
      var v = parseFloat(localStorage.getItem(VOL_KEY));
      if (Number.isFinite(v)) masterVol = BB.clamp(v, 0, 1);
      var bv = parseFloat(localStorage.getItem(BGM_VOL_KEY));
      if (Number.isFinite(bv)) bgmVol = BB.clamp(bv, 0, 1);
      var sv = parseFloat(localStorage.getItem(SFX_VOL_KEY));
      if (Number.isFinite(sv)) sfxVol = BB.clamp(sv, 0, 1);
    }
  } catch (e) { /* ignore */ }

  function bindAutoplayUnlock() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    var retry = function () {
      if (activeBgmEl && !bgmMuted && currentBgmMode !== 'none' && activeBgmEl.paused) {
        activeBgmEl.volume = bgmVol;
        activeBgmEl.play().catch(function () {});
      }
      if (ctx && ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
    };
    window.addEventListener('pointerdown', retry, { passive: true });
    window.addEventListener('keydown', retry, { passive: true });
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

  function playManifestSfx(slotKey) {
    if (muted || typeof Audio === 'undefined') return false;
    var url = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.sfx && BB.ASSET_MANIFEST.audio.sfx[slotKey];
    if (!url) return false;
    try {
      var el = new Audio(encodeURI(url));
      el.volume = sfxVol;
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
    var g = (vol || 0.08) * sfxVol;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, g), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function stopCurrentBgmEl() {
    if (activeBgmEl) {
      try { activeBgmEl.pause(); activeBgmEl.src = ''; } catch (e) { /* ignore */ }
      activeBgmEl = null;
    }
  }

  function advancePlaylistTrack() {
    if (!playlist.length || currentBgmMode === 'none') return;
    if (trackIndex + 1 >= playlist.length) {
      if (currentBgmMode === 'menu' && playlist.length > 1) {
        playlist = buildPlaylistForMode('menu', false);
      }
      startTrackAt(0);
    } else {
      startTrackAt(trackIndex + 1);
    }
  }

  function startTrackAt(idx) {
    stopCurrentBgmEl();
    if (!playlist.length || currentBgmMode === 'none') return;
    trackIndex = ((idx % playlist.length) + playlist.length) % playlist.length;
    var url = playlist[trackIndex];
    if (!url) return;
    lastPlayedUrl = url;
    if (bgmMuted || typeof Audio === 'undefined') return;
    bindAutoplayUnlock();
    try {
      var el = new Audio(encodeURI(url));
      el.volume = bgmVol;
      el.loop = playlist.length === 1;
      el.addEventListener('ended', function () {
        if (!bgmMuted && currentBgmMode !== 'none' && playlist.length > 1) {
          advancePlaylistTrack();
        }
      });
      activeBgmEl = el;
      el.play().catch(function () {});
    } catch (e) {
      activeBgmEl = null;
    }
  }

  BB.Audio = {
    isMuted: function () { return muted; },
    isBgmMuted: function () { return bgmMuted; },
    getBgmMode: function () { return currentBgmMode; },
    getBgmQueue: function () { return playlist.slice(); },
    getVolume: function () { return sfxVol; },
    getBgmVolume: function () { return bgmVol; },
    getSfxVolume: function () { return sfxVol; },

    getCurrentTrackName: function () {
      if (!playlist.length) return '--';
      var u = playlist[trackIndex % playlist.length] || '';
      var parts = u.split('/');
      return parts[parts.length - 1].replace(/\.(ogg|mp3|wav)$/i, '');
    },

    setVolume: function (v) {
      masterVol = BB.clamp(v, 0, 1);
      bgmVol = BB.clamp(v * 0.55, 0, 1);
      sfxVol = masterVol;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(VOL_KEY, String(masterVol));
          localStorage.setItem(BGM_VOL_KEY, String(bgmVol));
          localStorage.setItem(SFX_VOL_KEY, String(sfxVol));
        }
      } catch (e) { /* ignore */ }
      if (activeBgmEl) activeBgmEl.volume = bgmMuted ? 0 : bgmVol;
    },

    setBgmVolume: function (v) {
      bgmVol = BB.clamp(v, 0, 1);
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BGM_VOL_KEY, String(bgmVol)); } catch (e) { /* ignore */ }
      if (activeBgmEl) activeBgmEl.volume = bgmMuted ? 0 : bgmVol;
    },

    setSfxVolume: function (v) {
      sfxVol = BB.clamp(v, 0, 1);
      masterVol = sfxVol;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(SFX_VOL_KEY, String(sfxVol));
          localStorage.setItem(VOL_KEY, String(masterVol));
        }
      } catch (e) { /* ignore */ }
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
      if (bgmMuted) {
        stopCurrentBgmEl();
      } else {
        startTrackAt(trackIndex);
      }
      return bgmMuted;
    },

    setBgmMode: function (mode) {
      var nextMode = mode || 'none';
      // Keep menu playlist uninterrupted when navigating MAIN_MENU -> FLEET_BUILDER -> DEPLOY
      if (nextMode === 'menu' && currentBgmMode === 'menu' && playlist.length > 0) {
        if (!bgmMuted && (!activeBgmEl || activeBgmEl.paused)) {
          startTrackAt(trackIndex);
        }
        return;
      }
      if (nextMode === currentBgmMode && activeBgmEl && !activeBgmEl.paused && !bgmMuted) return;

      currentBgmMode = nextMode;
      stopCurrentBgmEl();
      playlist = [];
      trackIndex = 0;
      if (currentBgmMode === 'none') return;

      var isInitialMenu = (currentBgmMode === 'menu' && !menuIntroPlayed);
      playlist = buildPlaylistForMode(currentBgmMode, isInitialMenu);
      if (isInitialMenu && playlist.length > 0) menuIntroPlayed = true;
      if (playlist.length) startTrackAt(0);
    },

    nextBgmTrack: function () {
      if (!playlist.length || currentBgmMode === 'none') return;
      advancePlaylistTrack();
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
