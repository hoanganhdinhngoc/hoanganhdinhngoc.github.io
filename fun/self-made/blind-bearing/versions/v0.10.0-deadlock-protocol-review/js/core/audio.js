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
  var activeStartSoundEl = null;
  var bgmFadeTimer = null;
  var bgmFadeToken = 0;
  var bgmRetryTimer = null;
  var consecutiveBgmErrors = 0;
  var playlist = [];
  var trackIndex = 0;
  var menuIntroPlayed = false;
  var lastPlayedUrl = null;
  var unlockBound = false;

  var lastBankPick = {};
  var pendingEchoTimers = [];
  var activeRadarLoop = null;
  var activeMoveLoops = {};
  var activeSinkBubbleLoops = {};
  var activeSinkAudioClips = {};
  var activeDeckPopEntry = null;
  var battleAudioLocked = false;
  var activeOneShotBattleSfx = [];
  var activeStartSoundFadeTimer = null;
  var activeDiveTimer = null;
  var activeDiveLoop = null;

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
    if (raw.length <= 1) return raw;

    if (mode === 'deadlock') {
      var dlList = [];
      if (Array.isArray(entry)) dlList = entry.slice();
      else if (typeof entry === 'string' && entry) dlList = [entry];
      var fb = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.bgm && BB.ASSET_MANIFEST.audio.bgm.deadlockFallback;
      if (fb && dlList.indexOf(fb) < 0) dlList.push(fb);
      return dlList;
    }

    if (mode === 'menu' && isInitialMenu) {
      // Strictly keep index 0 ("Iron Radar.mp3") first when the game opens, shuffle the rest!
      var first = raw[0];
      var rest = shuffleArray(raw.slice(1));
      return [first].concat(rest);
    }

    if (mode === 'menu' || mode === 'battle') {
      var reshuffled = shuffleArray(raw);
      if (lastPlayedUrl && reshuffled.length > 1 && reshuffled[0] === lastPlayedUrl) {
        var swap = reshuffled[0];
        reshuffled[0] = reshuffled[1];
        reshuffled[1] = swap;
      }
      return reshuffled;
    }
    return raw;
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
      if (!bgmMuted && currentBgmMode !== 'none' && playlist.length > 0) {
        if (!activeBgmEl || activeBgmEl.error) {
          consecutiveBgmErrors = 0;
          if (activeBgmEl && activeBgmEl.error && playlist.length > 1) advancePlaylistTrack();
          else startTrackAt(trackIndex);
        } else if (activeBgmEl.ended && playlist.length > 1) {
          consecutiveBgmErrors = 0;
          advancePlaylistTrack();
        } else if (activeBgmEl.paused) {
          activeBgmEl.volume = bgmVol;
          activeBgmEl.play().catch(function () {});
        }
      }
      if (ctx && ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
    };
    window.addEventListener('pointerdown', retry, { passive: true });
    window.addEventListener('keydown', retry, { passive: true });
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) retry();
      });
    }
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

  function getSfxBank(slotKey) {
    return BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.sfx && BB.ASSET_MANIFEST.audio.sfx[slotKey];
  }

  function pickRandomFromBank(bankKey, arr) {
    if (!arr) return null;
    if (typeof arr === 'string') return arr;
    if (!Array.isArray(arr) || arr.length === 0) return null;
    if (arr.length === 1) return arr[0];
    var prev = lastBankPick[bankKey];
    var candidates = [];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] !== prev) candidates.push(arr[i]);
    }
    var pool = candidates.length ? candidates : arr;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    lastBankPick[bankKey] = pick;
    return pick;
  }

  function pickWeightedSalvoFromBank(bankKey, arr, count) {
    if (!arr) return [];
    if (typeof arr === 'string') return [arr];
    if (!Array.isArray(arr) || arr.length === 0) return [];
    var n = Math.max(1, count || 1);
    if (n === 1) {
      var one = pickRandomFromBank(bankKey, arr);
      return one ? [one] : [];
    }
    var weights = new Array(arr.length);
    for (var i = 0; i < arr.length; i++) {
      weights[i] = (arr[i] === lastBankPick[bankKey] && arr.length > 1) ? 0.45 : 1.0;
    }
    var picks = [];
    for (var k = 0; k < n; k++) {
      var total = 0;
      for (var w = 0; w < weights.length; w++) total += weights[w];
      var r = Math.random() * total;
      var chosen = weights.length - 1;
      for (var j = 0; j < weights.length; j++) {
        r -= weights[j];
        if (r <= 0) {
          chosen = j;
          break;
        }
      }
      picks.push(arr[chosen]);
      weights[chosen] *= 0.22;
    }
    lastBankPick[bankKey] = picks[picks.length - 1];
    return picks;
  }

  function playUrlOnce(url, volScale, isUi) {
    if (muted || (!isUi && battleAudioLocked) || !url || typeof Audio === 'undefined') return false;
    try {
      var el = new Audio(encodeURI(url));
      var vs = volScale !== undefined ? volScale : 1.0;
      el.volume = BB.clamp(sfxVol * vs, 0, 1);
      if (!isUi) {
        var entry = {
          el: el,
          volScale: vs,
          stopped: false,
          fadeTimer: null,
          maxTimer: null,
          onCleanup: null
        };
        activeOneShotBattleSfx.push(entry);
        entry.onCleanup = function () {
          var idx = activeOneShotBattleSfx.indexOf(entry);
          if (idx >= 0) activeOneShotBattleSfx.splice(idx, 1);
        };
        if (el.addEventListener) {
          el.addEventListener('ended', function () {
            entry.stopped = true;
            if (entry.fadeTimer) { clearInterval(entry.fadeTimer); entry.fadeTimer = null; }
            if (entry.onCleanup) {
              var fn = entry.onCleanup;
              entry.onCleanup = null;
              fn();
            }
          }, { once: true });
        }
      }
      var p = el.play();
      if (p && p.catch) p.catch(function () {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function playManifestSfx(slotKey, volScale, isUi) {
    var entry = getSfxBank(slotKey);
    if (!entry) return false;
    var url = Array.isArray(entry) ? pickRandomFromBank(slotKey, entry) : entry;
    return playUrlOnce(url, volScale, isUi);
  }

  function playTrackedClip(url, volScale, opts) {
    opts = opts || {};
    if (muted || battleAudioLocked || !url || typeof Audio === 'undefined') return null;
    try {
      var el = new Audio(encodeURI(url));
      var vs = volScale !== undefined ? volScale : 1.0;
      el.volume = BB.clamp(sfxVol * vs, 0, 1);
      var entry = {
        el: el,
        volScale: vs,
        stopped: false,
        fadeTimer: null,
        maxTimer: null,
        onCleanup: null
      };

      if (opts.sinkShipId) {
        var bucketKey = opts.sinkShipId;
        if (!activeSinkAudioClips[bucketKey]) activeSinkAudioClips[bucketKey] = [];
        activeSinkAudioClips[bucketKey].push(entry);
        entry.onCleanup = function () {
          var arr = activeSinkAudioClips[bucketKey];
          if (!arr) return;
          var idx = arr.indexOf(entry);
          if (idx >= 0) arr.splice(idx, 1);
          if (arr.length === 0) delete activeSinkAudioClips[bucketKey];
        };
      } else if (opts.replaceDeckPop) {
        if (activeDeckPopEntry) {
          stopLoopEntry(activeDeckPopEntry, 80);
        }
        activeDeckPopEntry = entry;
        entry.onCleanup = function () {
          if (activeDeckPopEntry === entry) activeDeckPopEntry = null;
        };
      }

      if (el.addEventListener) {
        el.addEventListener('ended', function () {
          entry.stopped = true;
          if (entry.maxTimer) {
            clearTimeout(entry.maxTimer);
            entry.maxTimer = null;
          }
          if (entry.fadeTimer) {
            clearInterval(entry.fadeTimer);
            entry.fadeTimer = null;
          }
          if (entry.onCleanup) {
            var fn = entry.onCleanup;
            entry.onCleanup = null;
            fn();
          }
        }, { once: true });
      }

      if (opts.maxDurationMs > 0) {
        entry.maxTimer = setTimeout(function () {
          entry.maxTimer = null;
          stopLoopEntry(entry, opts.fadeOutMs !== undefined ? opts.fadeOutMs : 300);
        }, opts.maxDurationMs);
      }

      var p = el.play();
      if (p && p.catch) p.catch(function () {});
      return entry;
    } catch (e) {
      return null;
    }
  }

  function cancelPendingEchoes() {
    for (var i = 0; i < pendingEchoTimers.length; i++) {
      clearTimeout(pendingEchoTimers[i]);
    }
    pendingEchoTimers = [];
  }

  function scheduleEcho(delayMs, volScale) {
    if (muted || battleAudioLocked) return;
    var echoBank = getSfxBank('fireEcho');
    if (!echoBank || !echoBank.length) return;
    var tid = setTimeout(function () {
      var idx = pendingEchoTimers.indexOf(tid);
      if (idx >= 0) pendingEchoTimers.splice(idx, 1);
      if (muted || battleAudioLocked) return;
      var echoUrl = pickRandomFromBank('fireEcho', echoBank);
      playUrlOnce(echoUrl, volScale !== undefined ? volScale : 0.72);
    }, delayMs !== undefined ? delayMs : 1000);
    pendingEchoTimers.push(tid);
  }

  function startLoopingClip(url, opts) {
    opts = opts || {};
    if (muted || battleAudioLocked || !url || typeof Audio === 'undefined') return null;
    try {
      var el = new Audio(encodeURI(url));
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      var entry = {
        el: el,
        volScale: opts.volScale !== undefined ? opts.volScale : 0.70,
        stopped: false,
        fadeTimer: null,
        started: false
      };

      function beginPlayback() {
        if (entry.stopped || muted || battleAudioLocked) return;
        if (entry.started) return;
        entry.started = true;
        if (opts.pickRandomTimeframe && isFinite(el.duration) && el.duration > 4) {
          var tailPad = Math.min(6, el.duration * 0.35);
          try {
            el.currentTime = Math.random() * Math.max(0, el.duration - tailPad);
          } catch (e) { /* ignore seek errors */ }
        }
        var targetVol = BB.clamp(sfxVol * entry.volScale, 0, 1);
        el.volume = 0;
        var p = el.play();
        if (p && p.catch) p.catch(function () {});
        var step = 0;
        var steps = 6;
        if (entry.fadeTimer) clearInterval(entry.fadeTimer);
        entry.fadeTimer = setInterval(function () {
          if (entry.stopped || muted || battleAudioLocked) {
            clearInterval(entry.fadeTimer);
            entry.fadeTimer = null;
            return;
          }
          step++;
          var frac = Math.min(1, step / steps);
          try { el.volume = BB.clamp(sfxVol * entry.volScale * frac, 0, 1); } catch (e) {}
          if (frac >= 1) {
            clearInterval(entry.fadeTimer);
            entry.fadeTimer = null;
          }
        }, 20);
      }

      if (opts.pickRandomTimeframe) {
        if (el.readyState >= 1) {
          beginPlayback();
        } else {
          el.addEventListener('loadedmetadata', beginPlayback, { once: true });
          el.addEventListener('canplay', beginPlayback, { once: true });
        }
      } else {
        beginPlayback();
      }
      return entry;
    } catch (e) {
      return null;
    }
  }

  function stopLoopEntry(entry, fadeMs) {
    if (!entry || entry.stopped) return;
    entry.stopped = true;
    if (entry.maxTimer) {
      clearTimeout(entry.maxTimer);
      entry.maxTimer = null;
    }
    if (entry.fadeTimer) {
      clearInterval(entry.fadeTimer);
      entry.fadeTimer = null;
    }
    if (entry.onCleanup) {
      var cleanupFn = entry.onCleanup;
      entry.onCleanup = null;
      cleanupFn();
    }
    var el = entry.el;
    if (!el) return;
    var dur = fadeMs !== undefined ? fadeMs : 140;
    if (dur <= 0) {
      try { el.pause(); el.src = ''; } catch (e) {}
      return;
    }
    var startV = el.volume || 0;
    if (startV <= 0.005 || el.paused) {
      try { el.pause(); el.src = ''; } catch (e) {}
      return;
    }
    var step = 0;
    var steps = Math.max(2, Math.round(dur / 24));
    entry.fadeTimer = setInterval(function () {
      step++;
      var left = Math.max(0, 1 - step / steps);
      try { el.volume = startV * left; } catch (e) {}
      if (left <= 0) {
        clearInterval(entry.fadeTimer);
        entry.fadeTimer = null;
        try { el.pause(); el.src = ''; } catch (e) {}
      }
    }, 24);
  }

  function updateAllActiveVolumes() {
    var startEl = activeStartSoundEl;
    if (startEl) {
      try {
        startEl.volume = (muted && bgmMuted) ? 0 : BB.clamp(Math.max(sfxVol, bgmVol), 0.15, 1.0);
      } catch (e) {}
    }
    if (muted) {
      cancelPendingEchoes();
      if (activeRadarLoop) { stopLoopEntry(activeRadarLoop, 60); activeRadarLoop = null; }
      if (activeDiveTimer) { clearTimeout(activeDiveTimer); activeDiveTimer = null; }
      if (activeDiveLoop) { stopLoopEntry(activeDiveLoop, 60); activeDiveLoop = null; }
      var mKeys = Object.keys(activeMoveLoops);
      for (var i = 0; i < mKeys.length; i++) {
        stopLoopEntry(activeMoveLoops[mKeys[i]], 60);
        delete activeMoveLoops[mKeys[i]];
      }
      var sbMuteKeys = Object.keys(activeSinkBubbleLoops);
      for (var sbi = 0; sbi < sbMuteKeys.length; sbi++) {
        stopLoopEntry(activeSinkBubbleLoops[sbMuteKeys[sbi]], 60);
        delete activeSinkBubbleLoops[sbMuteKeys[sbi]];
      }
      var saMuteKeys = Object.keys(activeSinkAudioClips);
      for (var sai = 0; sai < saMuteKeys.length; sai++) {
        var saMuteList = (activeSinkAudioClips[saMuteKeys[sai]] || []).slice();
        delete activeSinkAudioClips[saMuteKeys[sai]];
        for (var saj = 0; saj < saMuteList.length; saj++) {
          stopLoopEntry(saMuteList[saj], 60);
        }
      }
      if (activeDeckPopEntry) {
        stopLoopEntry(activeDeckPopEntry, 60);
        activeDeckPopEntry = null;
      }
      if (activeOneShotBattleSfx.length) {
        var osMute = activeOneShotBattleSfx.slice();
        activeOneShotBattleSfx = [];
        for (var osi = 0; osi < osMute.length; osi++) {
          stopLoopEntry(osMute[osi], 60);
        }
      }
      return;
    }
    if (activeRadarLoop && !activeRadarLoop.stopped && activeRadarLoop.el && !activeRadarLoop.fadeTimer) {
      try { activeRadarLoop.el.volume = BB.clamp(sfxVol * activeRadarLoop.volScale, 0, 1); } catch (e) {}
    }
    if (activeDiveLoop && !activeDiveLoop.stopped && activeDiveLoop.el && !activeDiveLoop.fadeTimer) {
      try { activeDiveLoop.el.volume = BB.clamp(sfxVol * activeDiveLoop.volScale, 0, 1); } catch (e) {}
    }
    var keys = Object.keys(activeMoveLoops);
    for (var k = 0; k < keys.length; k++) {
      var mv = activeMoveLoops[keys[k]];
      if (mv && !mv.stopped && mv.el && !mv.fadeTimer) {
        try { mv.el.volume = BB.clamp(sfxVol * mv.volScale, 0, 1); } catch (e) {}
      }
    }
    var sbKeys = Object.keys(activeSinkBubbleLoops);
    for (var sk = 0; sk < sbKeys.length; sk++) {
      var sb = activeSinkBubbleLoops[sbKeys[sk]];
      if (sb && !sb.stopped && sb.el && !sb.fadeTimer) {
        try { sb.el.volume = BB.clamp(sfxVol * sb.volScale, 0, 1); } catch (e) {}
      }
    }
    var saKeys = Object.keys(activeSinkAudioClips);
    for (var sa = 0; sa < saKeys.length; sa++) {
      var saList = activeSinkAudioClips[saKeys[sa]] || [];
      for (var sj = 0; sj < saList.length; sj++) {
        var saEntry = saList[sj];
        if (saEntry && !saEntry.stopped && saEntry.el && !saEntry.fadeTimer) {
          try { saEntry.el.volume = BB.clamp(sfxVol * saEntry.volScale, 0, 1); } catch (e) {}
        }
      }
    }
    if (activeDeckPopEntry && !activeDeckPopEntry.stopped && activeDeckPopEntry.el && !activeDeckPopEntry.fadeTimer) {
      try { activeDeckPopEntry.el.volume = BB.clamp(sfxVol * activeDeckPopEntry.volScale, 0, 1); } catch (e) {}
    }
    for (var osv = 0; osv < activeOneShotBattleSfx.length; osv++) {
      var osEntry = activeOneShotBattleSfx[osv];
      if (osEntry && !osEntry.stopped && osEntry.el && !osEntry.fadeTimer) {
        try { osEntry.el.volume = BB.clamp(sfxVol * osEntry.volScale, 0, 1); } catch (e) {}
      }
    }
  }

  function tone(freq, endFreq, dur, type, vol, delay, isUi) {
    if (!isUi && battleAudioLocked) return;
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

  function clearBgmFadeTimer() {
    if (bgmFadeTimer) {
      clearInterval(bgmFadeTimer);
      bgmFadeTimer = null;
    }
  }

  function stopCurrentBgmEl() {
    bgmFadeToken++;
    clearBgmFadeTimer();
    if (bgmRetryTimer) {
      clearTimeout(bgmRetryTimer);
      bgmRetryTimer = null;
    }
    var oldEl = activeBgmEl;
    // Detach reference BEFORE clearing .src so Chromium/Firefox/Opera spurious error events are ignored
    activeBgmEl = null;
    if (oldEl) {
      try { oldEl.pause(); oldEl.src = ''; } catch (e) { /* ignore */ }
    }
  }

  function handleBgmTrackFailure(el, reason) {
    if (activeBgmEl !== el || bgmMuted || currentBgmMode === 'none') return;
    if (el.__bbFailed) return;
    el.__bbFailed = true;
    consecutiveBgmErrors++;
    if (consecutiveBgmErrors < playlist.length && playlist.length > 1) {
      if (bgmRetryTimer) clearTimeout(bgmRetryTimer);
      bgmRetryTimer = setTimeout(function () {
        bgmRetryTimer = null;
        if (activeBgmEl === el && !bgmMuted && currentBgmMode !== 'none') {
          advancePlaylistTrack();
        }
      }, 180);
    } else {
      stopCurrentBgmEl();
    }
  }

  function advancePlaylistTrack() {
    if (!playlist.length || currentBgmMode === 'none') return;
    if (trackIndex + 1 >= playlist.length) {
      if ((currentBgmMode === 'menu' || currentBgmMode === 'battle') && playlist.length > 1) {
        playlist = buildPlaylistForMode(currentBgmMode, false);
      }
      startTrackAt(0);
    } else {
      startTrackAt(trackIndex + 1);
    }
  }

  function startTrackAt(idx, fadeInMs) {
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
      el.preload = 'auto';
      var useFade = fadeInMs && fadeInMs > 30;
      el.volume = useFade ? 0 : bgmVol;
      el.loop = (playlist.length === 1 || currentBgmMode === 'deadlock');
      el.addEventListener('playing', function () {
        if (activeBgmEl === el) consecutiveBgmErrors = 0;
      });
      el.addEventListener('ended', function () {
        if (activeBgmEl !== el) return;
        consecutiveBgmErrors = 0;
        if (!bgmMuted && currentBgmMode !== 'none' && currentBgmMode !== 'deadlock' && playlist.length > 1) {
          advancePlaylistTrack();
        }
      });
      el.addEventListener('error', function () {
        handleBgmTrackFailure(el, 'media-error');
      });
      activeBgmEl = el;
      var p = el.play();
      if (p && p.catch) {
        p.catch(function (err) {
          if (activeBgmEl !== el) return;
          var name = err && err.name;
          // Autoplay/abort rejections should wait for user gesture rather than skipping tracks
          if (name === 'NotAllowedError' || name === 'AbortError') return;
          handleBgmTrackFailure(el, name || 'play-error');
        });
      }
      if (useFade) {
        var token = bgmFadeToken;
        var steps = Math.max(4, Math.round(fadeInMs / 35));
        var step = 0;
        bgmFadeTimer = setInterval(function () {
          if (token !== bgmFadeToken || activeBgmEl !== el || bgmMuted) {
            clearBgmFadeTimer();
            return;
          }
          step++;
          var frac = Math.min(1, step / steps);
          try { el.volume = BB.clamp(bgmVol * frac, 0, 1); } catch (e) {}
          if (frac >= 1) clearBgmFadeTimer();
        }, 35);
      }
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
      updateAllActiveVolumes();
    },

    setBgmVolume: function (v) {
      bgmVol = BB.clamp(v, 0, 1);
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(BGM_VOL_KEY, String(bgmVol)); } catch (e) { /* ignore */ }
      if (activeBgmEl) activeBgmEl.volume = bgmMuted ? 0 : bgmVol;
      updateAllActiveVolumes();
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
      updateAllActiveVolumes();
    },

    toggleMute: function () {
      muted = !muted;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      updateAllActiveVolumes();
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
      updateAllActiveVolumes();
      return bgmMuted;
    },

    fadeOutBgm: function (durationMs) {
      clearBgmFadeTimer();
      var el = activeBgmEl;
      if (!el) return;
      var dur = durationMs !== undefined ? durationMs : 700;
      var startV = el.volume || 0;
      if (dur <= 0 || startV <= 0.005 || el.paused) {
        stopCurrentBgmEl();
        return;
      }
      var token = ++bgmFadeToken;
      var steps = Math.max(4, Math.round(dur / 35));
      var step = 0;
      bgmFadeTimer = setInterval(function () {
        if (token !== bgmFadeToken || activeBgmEl !== el) {
          clearBgmFadeTimer();
          return;
        }
        step++;
        var left = Math.max(0, 1 - step / steps);
        try { el.volume = startV * left; } catch (e) {}
        if (left <= 0) {
          stopCurrentBgmEl();
        }
      }, 35);
    },

    setBgmMode: function (mode, opts) {
      opts = opts || {};
      var nextMode = mode || 'none';
      if (battleAudioLocked && nextMode !== 'victory_UFN' && nextMode !== 'victory_CRN' && nextMode !== 'none') {
        return;
      }
      // Keep menu playlist uninterrupted when navigating MAIN_MENU -> FLEET_BUILDER -> DEPLOY
      if (nextMode === 'menu' && currentBgmMode === 'menu' && playlist.length > 0) {
        if (!bgmMuted && (!activeBgmEl || activeBgmEl.error || activeBgmEl.ended || activeBgmEl.paused)) {
          consecutiveBgmErrors = 0;
          if (activeBgmEl && (activeBgmEl.error || activeBgmEl.ended) && playlist.length > 1) advancePlaylistTrack();
          else startTrackAt(trackIndex);
        }
        return;
      }
      if (nextMode === currentBgmMode && activeBgmEl && !activeBgmEl.error && !activeBgmEl.ended && !activeBgmEl.paused && !bgmMuted) return;

      consecutiveBgmErrors = 0;
      currentBgmMode = nextMode;
      stopCurrentBgmEl();
      playlist = [];
      trackIndex = 0;
      if (currentBgmMode === 'none') return;

      var isInitialMenu = (currentBgmMode === 'menu' && !menuIntroPlayed);
      playlist = buildPlaylistForMode(currentBgmMode, isInitialMenu);
      if (isInitialMenu && playlist.length > 0) menuIntroPlayed = true;
      if (playlist.length) startTrackAt(0, opts.fadeInMs || 0);
    },

    nextBgmTrack: function () {
      if (!playlist.length || currentBgmMode === 'none') return;
      advancePlaylistTrack();
    },

    playStartBattleSound: function () {
      if ((muted && bgmMuted) || battleAudioLocked) return false;
      var url = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.audio && BB.ASSET_MANIFEST.audio.space && BB.ASSET_MANIFEST.audio.space.startBattle;
      if (!url || typeof Audio === 'undefined') return false;
      if (activeStartSoundFadeTimer) {
        clearInterval(activeStartSoundFadeTimer);
        activeStartSoundFadeTimer = null;
      }
      if (activeStartSoundEl) {
        try { activeStartSoundEl.pause(); activeStartSoundEl.src = ''; } catch (e) {}
        activeStartSoundEl = null;
      }
      try {
        var el = new Audio(encodeURI(url));
        el.volume = BB.clamp(Math.max(sfxVol, bgmVol), 0.15, 1.0);
        el.addEventListener('ended', function () {
          if (activeStartSoundEl === el) activeStartSoundEl = null;
        });
        activeStartSoundEl = el;
        el.play().catch(function () {});
        return true;
      } catch (e) {
        return false;
      }
    },

    startRadarAimLoop: function () {
      if (muted) return false;
      if (activeRadarLoop && !activeRadarLoop.stopped) return true;
      var url = getSfxBank('radarSweepLoop');
      if (!url) return false;
      activeRadarLoop = startLoopingClip(url, { pickRandomTimeframe: true, volScale: 0.68 });
      return !!activeRadarLoop;
    },

    stopRadarAimLoop: function () {
      if (activeRadarLoop) {
        stopLoopEntry(activeRadarLoop, 120);
        activeRadarLoop = null;
      }
    },

    startShipMoveLoop: function (shipId, shipClass) {
      if (muted || !shipId) return false;
      if (activeMoveLoops[shipId]) {
        stopLoopEntry(activeMoveLoops[shipId], 80);
        delete activeMoveLoops[shipId];
      }
      var entry = null;
      if (shipClass === 'SS') {
        var subUrl = getSfxBank('submarineMoving');
        if (subUrl) {
          entry = startLoopingClip(subUrl, { pickRandomTimeframe: false, volScale: 0.72 });
        }
      } else {
        var mvBank = getSfxBank('shipMovingLoop');
        var mvUrl = pickRandomFromBank('shipMovingLoop', mvBank);
        if (mvUrl) {
          entry = startLoopingClip(mvUrl, { pickRandomTimeframe: true, volScale: 0.68 });
        }
      }
      if (entry) {
        activeMoveLoops[shipId] = entry;
        return true;
      }
      return false;
    },

    stopShipMoveLoop: function (shipId) {
      if (!shipId || !activeMoveLoops[shipId]) return;
      stopLoopEntry(activeMoveLoops[shipId], 140);
      delete activeMoveLoops[shipId];
    },

    stopAllMoveLoops: function () {
      var keys = Object.keys(activeMoveLoops);
      for (var i = 0; i < keys.length; i++) {
        stopLoopEntry(activeMoveLoops[keys[i]], 140);
        delete activeMoveLoops[keys[i]];
      }
    },

    startShipSinkBubble: function (shipId) {
      if (muted || !shipId) return false;
      if (activeSinkBubbleLoops[shipId]) return true;
      var url = getSfxBank('sinkBubble');
      if (!url) return false;
      var entry = startLoopingClip(url, { pickRandomTimeframe: false, volScale: 0.78 });
      if (entry) {
        activeSinkBubbleLoops[shipId] = entry;
        return true;
      }
      return false;
    },

    stopShipSinkBubble: function (shipId, fadeMs) {
      if (!shipId || !activeSinkBubbleLoops[shipId]) return;
      stopLoopEntry(activeSinkBubbleLoops[shipId], fadeMs !== undefined ? fadeMs : 260);
      delete activeSinkBubbleLoops[shipId];
    },

    stopAllSinkBubbleLoops: function (fadeMs) {
      var dur = fadeMs !== undefined ? fadeMs : 200;
      var keys = Object.keys(activeSinkBubbleLoops);
      for (var i = 0; i < keys.length; i++) {
        stopLoopEntry(activeSinkBubbleLoops[keys[i]], dur);
        delete activeSinkBubbleLoops[keys[i]];
      }
    },

    stopShipSinkAudio: function (shipId, fadeMs) {
      var dur = fadeMs !== undefined ? fadeMs : 420;
      if (shipId && activeSinkAudioClips[shipId]) {
        var list = activeSinkAudioClips[shipId].slice();
        delete activeSinkAudioClips[shipId];
        for (var i = 0; i < list.length; i++) {
          stopLoopEntry(list[i], dur);
        }
      }
      BB.Audio.stopShipSinkBubble(shipId, dur);
    },

    stopAllSinkAudio: function (fadeMs) {
      var dur = fadeMs !== undefined ? fadeMs : 200;
      var keys = Object.keys(activeSinkAudioClips);
      for (var i = 0; i < keys.length; i++) {
        var list = (activeSinkAudioClips[keys[i]] || []).slice();
        delete activeSinkAudioClips[keys[i]];
        for (var j = 0; j < list.length; j++) {
          stopLoopEntry(list[j], dur);
        }
      }
      BB.Audio.stopAllSinkBubbleLoops(dur);
    },

    playSubmarineDive: function () {
      if (muted) return false;
      if (activeDiveTimer) { clearTimeout(activeDiveTimer); activeDiveTimer = null; }
      if (activeDiveLoop) { stopLoopEntry(activeDiveLoop, 60); activeDiveLoop = null; }
      var subUrl = getSfxBank('submarineMoving');
      if (!subUrl) {
        tone(95, 72, 0.24, 'sine', 0.05);
        return false;
      }
      activeDiveLoop = startLoopingClip(subUrl, { pickRandomTimeframe: false, volScale: 0.70 });
      activeDiveTimer = setTimeout(function () {
        activeDiveTimer = null;
        if (activeDiveLoop) {
          stopLoopEntry(activeDiveLoop, 220);
          activeDiveLoop = null;
        }
      }, 1400);
      return !!activeDiveLoop;
    },

    setBattleAudioLocked: function (locked) {
      battleAudioLocked = !!locked;
    },

    isBattleAudioLocked: function () {
      return battleAudioLocked;
    },

    fadeOutAllBattleAudio: function (fadeMs) {
      var dur = fadeMs !== undefined ? fadeMs : 550;
      battleAudioLocked = true;
      cancelPendingEchoes();
      BB.Audio.fadeOutBgm(dur);
      // Clear BGM mode/playlist so pointerdown autoplay-unlock never restarts battle music during silence
      currentBgmMode = 'none';
      playlist = [];
      trackIndex = 0;

      if (activeStartSoundFadeTimer) {
        clearInterval(activeStartSoundFadeTimer);
        activeStartSoundFadeTimer = null;
      }
      var startEl = activeStartSoundEl;
      if (startEl) {
        if (dur <= 0 || (startEl.volume || 0) <= 0.005 || startEl.paused) {
          activeStartSoundEl = null;
          try { startEl.pause(); startEl.src = ''; } catch (e) {}
        } else {
          var sStartV = startEl.volume || 0;
          var sSteps = Math.max(2, Math.round(dur / 24));
          var sStep = 0;
          activeStartSoundFadeTimer = setInterval(function () {
            sStep++;
            var left = Math.max(0, 1 - sStep / sSteps);
            try { startEl.volume = sStartV * left; } catch (e) {}
            if (left <= 0) {
              clearInterval(activeStartSoundFadeTimer);
              activeStartSoundFadeTimer = null;
              if (activeStartSoundEl === startEl) activeStartSoundEl = null;
              try { startEl.pause(); startEl.src = ''; } catch (e) {}
            }
          }, 24);
        }
      }

      if (activeRadarLoop) { stopLoopEntry(activeRadarLoop, dur); activeRadarLoop = null; }
      if (activeDiveTimer) { clearTimeout(activeDiveTimer); activeDiveTimer = null; }
      if (activeDiveLoop) { stopLoopEntry(activeDiveLoop, dur); activeDiveLoop = null; }
      var mKeys = Object.keys(activeMoveLoops);
      for (var i = 0; i < mKeys.length; i++) {
        stopLoopEntry(activeMoveLoops[mKeys[i]], dur);
        delete activeMoveLoops[mKeys[i]];
      }
      BB.Audio.stopAllSinkAudio(dur);
      if (activeDeckPopEntry) { stopLoopEntry(activeDeckPopEntry, dur); activeDeckPopEntry = null; }
      if (activeOneShotBattleSfx.length) {
        var osList = activeOneShotBattleSfx.slice();
        activeOneShotBattleSfx = [];
        for (var j = 0; j < osList.length; j++) {
          stopLoopEntry(osList[j], dur);
        }
      }
    },

    stopAllLoops: function () {
      BB.Audio.stopRadarAimLoop();
      BB.Audio.stopAllMoveLoops();
      BB.Audio.stopAllSinkAudio(160);
      cancelPendingEchoes();
      if (activeDeckPopEntry) { stopLoopEntry(activeDeckPopEntry, 80); activeDeckPopEntry = null; }
      if (activeDiveTimer) { clearTimeout(activeDiveTimer); activeDiveTimer = null; }
      if (activeDiveLoop) { stopLoopEntry(activeDiveLoop, 80); activeDiveLoop = null; }
      if (activeOneShotBattleSfx.length) {
        var osList = activeOneShotBattleSfx.slice();
        activeOneShotBattleSfx = [];
        for (var j = 0; j < osList.length; j++) {
          stopLoopEntry(osList[j], 80);
        }
      }
    },

    playClick: function () {
      if (playManifestSfx('click', 0.55, true)) return;
      tone(680, 520, 0.04, 'square', 0.03, 0, true);
    },

    playSelect: function () {
      if (playManifestSfx('select', 0.58, true)) return;
      tone(520, 780, 0.06, 'triangle', 0.05, 0, true);
      tone(980, 1180, 0.05, 'sine', 0.04, 0.04, true);
    },

    playDecisiveClick: function () {
      if (playManifestSfx('decisiveClick', 0.78, true)) return;
      tone(480, 740, 0.08, 'triangle', 0.065, 0, true);
      tone(740, 1080, 0.10, 'sine', 0.055, 0.05, true);
    },

    // Short confirm chime when sweep finishes (do NOT play the long radar loop file here)
    playRadarSweep: function (enabled) {
      if (enabled !== false) {
        if (playManifestSfx('radar', 0.72)) return;
        tone(880, 1420, 0.14, 'sine', 0.06);
        tone(1160, 1740, 0.16, 'triangle', 0.04, 0.08);
      } else {
        tone(640, 320, 0.11, 'sine', 0.04);
      }
    },

    playSonarPing: function () {
      if (playManifestSfx('sonar', 0.88)) return;
      tone(1320, 1295, 0.48, 'sine', 0.085);
      tone(1320, 1270, 0.35, 'sine', 0.03, 0.18);
    },

    playSatelliteScan: function () {
      if (playManifestSfx('satellite', 0.80)) return;
      tone(440, 880, 0.18, 'sine', 0.05);
      tone(880, 1760, 0.22, 'triangle', 0.045, 0.10);
    },

    playMoveEngine: function (shipClass) {
      if (shipClass === 'SS') {
        BB.Audio.playSubmarineDive();
        return;
      }
      if (playManifestSfx('engine')) return;
      if (shipClass === 'FSG' || shipClass === 'DD') tone(175, 235, 0.20, 'sawtooth', 0.04);
      else tone(78, 62, 0.28, 'triangle', 0.06);
    },

    playTurretSlew: function () {
      tone(220, 260, 0.07, 'sawtooth', 0.025);
    },

    playCannon: function (weaponId, shipClass, salvoCount) {
      var isHeavy = (weaponId === 'HEAVY_BROADSIDE') ||
        (weaponId === 'NAVAL_CANNON' && (shipClass === 'BB' || shipClass === 'CA'));
      var bankKey = isHeavy ? 'gunHeavy' : 'gunLight';
      var bank = getSfxBank(bankKey);
      var count = Math.max(1, salvoCount || (weaponId === 'HEAVY_BROADSIDE' ? 3 : (weaponId === 'NAVAL_CANNON' ? 2 : 1)));
      var picks = pickWeightedSalvoFromBank(bankKey, bank, count);
      if (picks.length > 0) {
        var volScale = 0.90 / Math.pow(picks.length, 0.25);
        var anyPlayed = false;
        for (var i = 0; i < picks.length; i++) {
          if (playUrlOnce(picks[i], volScale)) anyPlayed = true;
        }
        if (anyPlayed) {
          scheduleEcho(1000, 0.72);
          return;
        }
      }
      tone(145, 38, 0.28, 'sawtooth', 0.095);
      tone(92, 28, 0.36, 'square', 0.075, 0.03);
    },

    playMissileLaunch: function () {
      if (playManifestSfx('missile', 0.88)) return;
      tone(220, 680, 0.32, 'sawtooth', 0.075);
      tone(140, 520, 0.28, 'triangle', 0.06, 0.05);
    },

    playTorpedo: function () {
      if (playManifestSfx('torpedo', 0.88)) return;
      tone(190, 95, 0.22, 'sine', 0.06);
      tone(110, 68, 0.26, 'triangle', 0.05, 0.06);
    },

    playMineDeploy: function () {
      if (playManifestSfx('mine', 0.78)) return;
      tone(310, 130, 0.18, 'sine', 0.055);
    },

    playMineBlast: function () {
      if (playManifestSfx('mineBlast', 0.94)) return;
      if (playManifestSfx('hitSurvive', 0.92)) return;
      tone(160, 32, 0.45, 'sawtooth', 0.11);
      tone(90, 24, 0.52, 'square', 0.09, 0.04);
    },

    playAirStrike: function () {
      if (playManifestSfx('airstrike', 0.86)) return;
      tone(380, 740, 0.25, 'sawtooth', 0.055);
      tone(520, 290, 0.30, 'triangle', 0.05, 0.12);
    },

    playAegisIntercept: function () {
      if (playManifestSfx('aegis', 0.84)) return;
      tone(980, 1650, 0.10, 'square', 0.055);
      tone(620, 220, 0.18, 'sawtooth', 0.065, 0.09);
    },

    // hitShip=true -> Ship hit explosion (survive) 1..4; hitShip=false -> water splash MP3s 1..3
    playExplosion: function (hitShip) {
      if (hitShip) {
        if (playManifestSfx('hitSurvive', 0.90)) return;
      } else {
        if (playManifestSfx('waterSplash', 0.86)) return;
      }
      tone(hitShip ? 120 : 180, 30, hitShip ? 0.45 : 0.26, 'sawtooth', hitShip ? 0.10 : 0.07);
      tone(82, 24, hitShip ? 0.50 : 0.28, 'square', 0.075, 0.04);
    },

    // Destroyed explosion 1..4 + ship sinking siren simultaneously (tracked per shipId, capped at 8s total)
    playSink: function (shipId) {
      var bucketId = shipId || '__default__';
      var blastBank = getSfxBank('hitDestroyed');
      var blastUrl = Array.isArray(blastBank) ? pickRandomFromBank('hitDestroyed', blastBank) : blastBank;
      var sirenBank = getSfxBank('sinkSiren');
      var sirenUrl = Array.isArray(sirenBank) ? pickRandomFromBank('sinkSiren', sirenBank) : sirenBank;
      var blastEntry = blastUrl ? playTrackedClip(blastUrl, 0.95, { sinkShipId: bucketId, maxDurationMs: 7600, fadeOutMs: 400 }) : null;
      var sirenEntry = sirenUrl ? playTrackedClip(sirenUrl, 0.82, { sinkShipId: bucketId, maxDurationMs: 7600, fadeOutMs: 400 }) : null;
      if (blastEntry || sirenEntry) return;
      tone(160, 28, 0.65, 'sawtooth', 0.11);
      tone(95, 22, 0.72, 'triangle', 0.09, 0.10);
    },

    // Staggered muffled secondary hull explosions while a destroyed ship sinks (tracked per shipId when given)
    playSecondaryExplosion: function (volScale, shipId) {
      var bank = getSfxBank('hitSurvive');
      var url = Array.isArray(bank) ? pickRandomFromBank('hitSurvive', bank) : bank;
      var vs = volScale || 0.62;
      if (url) {
        if (shipId) {
          if (playTrackedClip(url, vs, { sinkShipId: shipId, maxDurationMs: 5000, fadeOutMs: 380 })) return;
        } else if (playUrlOnce(url, vs)) {
          return;
        }
      }
      tone(110, 26, 0.38, 'sawtooth', 0.075);
      tone(70, 20, 0.42, 'triangle', 0.06, 0.04);
    },

    // Ultra-quiet, brief muffled pop for close-zoom Tier 4 burning ships (never overlaps or drones)
    playDeckPop: function (volScale) {
      var v = BB.clamp(volScale !== undefined ? volScale : 0.08, 0.02, 0.14);
      var bank = getSfxBank('hitSurvive');
      var url = Array.isArray(bank) ? pickRandomFromBank('hitSurvive', bank) : bank;
      if (url) {
        if (playTrackedClip(url, v, { replaceDeckPop: true, maxDurationMs: 750, fadeOutMs: 300 })) return;
      }
      tone(92, 26, 0.18, 'triangle', 0.028 * (v / 0.10));
    },

    playMapGen: function () {
      tone(340, 510, 0.08, 'triangle', 0.05);
      tone(510, 760, 0.10, 'sine', 0.05, 0.07);
    }
  };
})(window.BB = window.BB || {});
