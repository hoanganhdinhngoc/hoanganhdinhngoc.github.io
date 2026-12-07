(function (WW) {
  'use strict';

  var ctx = null;
  var enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
        } catch (e) {
          ctx = null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, duration, type, vol, freqEnd) {
    var c = ensureCtx();
    if (!c) return;
    try {
      var now = c.currentTime;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(vol || 0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch (e) {}
  }

  function noiseBurst(duration, vol, lowpassHz) {
    var c = ensureCtx();
    if (!c) return;
    try {
      var now = c.currentTime;
      var bufferSize = Math.floor(c.sampleRate * duration);
      var buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      var src = c.createBufferSource();
      src.buffer = buffer;

      var filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz || 600, now);

      var gain = c.createGain();
      gain.gain.setValueAtTime(vol || 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
    } catch (e) {}
  }

  WW.Audio = {
    isEnabled: function () { return enabled; },
    setEnabled: function (val) {
      enabled = !!val;
      try { localStorage.setItem('ww_audio', enabled ? '1' : '0'); } catch (e) {}
    },
    initFromStorage: function () {
      try {
        var s = localStorage.getItem('ww_audio');
        if (s === '0') enabled = false;
      } catch (e) {}
    },
    playClick: function () { tone(880, 0.035, 'square', 0.03, 440); },
    playSelect: function () { tone(620, 0.045, 'triangle', 0.04, 780); },
    playMove: function () { tone(320, 0.07, 'triangle', 0.04, 240); },
    playSonar: function () { tone(1320, 0.25, 'sine', 0.05, 1280); },
    playAttack: function () {
      noiseBurst(0.22, 0.14, 900);
      tone(140, 0.18, 'sawtooth', 0.06, 42);
    },
    playBuild: function () {
      tone(440, 0.07, 'square', 0.04, 550);
      setTimeout(function () { tone(660, 0.09, 'square', 0.04, 880); }, 70);
    },
    playCapture: function () {
      tone(523, 0.12, 'triangle', 0.06);
      setTimeout(function () { tone(659, 0.12, 'triangle', 0.06); }, 100);
      setTimeout(function () { tone(784, 0.22, 'triangle', 0.07); }, 200);
    },
    playNuke: function () {
      noiseBurst(1.1, 0.26, 420);
      tone(90, 0.9, 'sawtooth', 0.12, 24);
    },
    playTurn: function () {
      tone(480, 0.08, 'sine', 0.045, 640);
    }
  };
  WW.Audio.initFromStorage();
})(window.WW = window.WW || {});
