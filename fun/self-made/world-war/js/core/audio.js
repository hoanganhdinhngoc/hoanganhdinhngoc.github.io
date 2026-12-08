(function (WW) {
  'use strict';

  var ctx = null;
  var enabled = true;
  var masterVol = 0.8;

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

  function tone(freq, duration, type, vol, freqEnd, delaySec) {
    var c = ensureCtx();
    if (!c) return;
    try {
      var now = c.currentTime + (delaySec || 0);
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      var v = Math.max(0.001, (vol || 0.06) * masterVol);
      gain.gain.setValueAtTime(v, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch (e) {}
  }

  function noiseBurst(duration, vol, filterHz, filterType, delaySec) {
    var c = ensureCtx();
    if (!c) return;
    try {
      var now = c.currentTime + (delaySec || 0);
      var bufferSize = Math.max(256, Math.floor(c.sampleRate * duration));
      var buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.38));
      }
      var src = c.createBufferSource();
      src.buffer = buffer;

      var filter = c.createBiquadFilter();
      filter.type = filterType || 'lowpass';
      filter.frequency.setValueAtTime(filterHz || 600, now);

      var gain = c.createGain();
      var v = Math.max(0.001, (vol || 0.12) * masterVol);
      gain.gain.setValueAtTime(v, now);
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
    getVolume: function () { return masterVol; },
    setVolume: function (v) {
      masterVol = Math.max(0, Math.min(1, Number(v) || 0));
      try { localStorage.setItem('ww_audio_vol', String(masterVol)); } catch (e) {}
    },
    initFromStorage: function () {
      try {
        var s = localStorage.getItem('ww_audio');
        if (s === '0') enabled = false;
        var mv = localStorage.getItem('ww_audio_vol');
        if (mv !== null && !isNaN(Number(mv))) masterVol = Math.max(0, Math.min(1, Number(mv)));
      } catch (e) {}
    },

    playClick: function () { tone(880, 0.032, 'square', 0.028, 440); },
    playSelect: function () { tone(620, 0.045, 'triangle', 0.04, 780); },
    playBuild: function () {
      tone(440, 0.07, 'square', 0.04, 550);
      tone(660, 0.09, 'square', 0.04, 880, 0.07);
    },
    playTurn: function () {
      tone(440, 0.08, 'sine', 0.045, 587);
      tone(659, 0.10, 'sine', 0.04, 784, 0.08);
    },
    playSonar: function () {
      tone(1280, 0.35, 'sine', 0.055, 1220);
      tone(1280, 0.25, 'sine', 0.025, 1200, 0.30);
    },
    playCapture: function () {
      tone(523, 0.12, 'triangle', 0.06);
      tone(659, 0.12, 'triangle', 0.06, null, 0.10);
      tone(784, 0.24, 'triangle', 0.075, null, 0.20);
    },

    // === UNIT-SPECIFIC MOVEMENT SOUNDS ===
    playMove: function () { WW.Audio.playUnitMove('INFANTRY'); },
    playUnitMove: function (unitType) {
      if (!enabled) return;
      switch (unitType) {
        case 'TANK':
          // Diesel engine thrum + metallic track clatter
          tone(68, 0.42, 'sawtooth', 0.065, 52);
          for (var t = 0; t < 5; t++) {
            noiseBurst(0.05, 0.06, 1100, 'bandpass', t * 0.075);
          }
          break;
        case 'INFANTRY':
          // 4 crisp marching cadence steps
          for (var i = 0; i < 4; i++) {
            noiseBurst(0.045, 0.07, 420, 'lowpass', i * 0.095);
            tone(110, 0.04, 'triangle', 0.035, 65, i * 0.095);
          }
          break;
        case 'ARTILLERY':
          // Heavy wheeled gun carriage + hitch click
          tone(92, 0.28, 'triangle', 0.055, 62);
          noiseBurst(0.24, 0.065, 360, 'lowpass');
          tone(520, 0.04, 'square', 0.03, 380, 0.24);
          break;
        case 'MOBILE_MISSILE':
          // Heavy 8x8 diesel TEL truck rumble + hydraulic stabilizer hiss
          tone(54, 0.44, 'sawtooth', 0.075, 42);
          noiseBurst(0.28, 0.08, 480, 'lowpass');
          noiseBurst(0.14, 0.07, 1750, 'bandpass', 0.26);
          tone(340, 0.12, 'triangle', 0.035, 220, 0.28);
          break;
        case 'FIGHTER':
        case 'BOMBER':
        case 'TRANSPORT_PLANE':
          // Swept turbine / prop flyover whoosh
          noiseBurst(0.45, 0.11, unitType === 'FIGHTER' ? 1800 : 850, 'bandpass');
          tone(unitType === 'FIGHTER' ? 380 : 190, 0.42, 'sawtooth', 0.04, unitType === 'FIGHTER' ? 160 : 95);
          break;
        case 'SUBMARINE':
          // Underwater sonar ping + submerged propeller cavitation
          WW.Audio.playSonar();
          noiseBurst(0.36, 0.05, 280, 'lowpass', 0.05);
          break;
        case 'DESTROYER':
        case 'CRUISER':
        case 'BATTLESHIP':
        case 'CARRIER':
          // Marine hull bow wake + deep turbine hum
          tone(78, 0.38, 'sine', 0.055, 64);
          noiseBurst(0.40, 0.065, 520, 'bandpass');
          break;
        default:
          tone(300, 0.08, 'triangle', 0.04, 220);
      }
    },

    // === UNIT-SPECIFIC FIRING SOUNDS ===
    playAttack: function () { WW.Audio.playUnitFire('TANK'); },
    playUnitFire: function (unitType) {
      if (!enabled) return;
      switch (unitType) {
        case 'INFANTRY':
          // 4-shot staccato rifle burst
          for (var r = 0; r < 4; r++) {
            noiseBurst(0.05, 0.11, 2400, 'highpass', r * 0.065);
            tone(420, 0.035, 'square', 0.04, 140, r * 0.065);
          }
          break;
        case 'TANK':
          // Punchy AP cannon crack + metallic breech ping
          noiseBurst(0.26, 0.18, 950, 'lowpass');
          tone(180, 0.20, 'sawtooth', 0.09, 38);
          tone(980, 0.08, 'triangle', 0.04, 620, 0.14);
          break;
        case 'ARTILLERY':
          // Shell whistle + distant heavy howitzer impact boom
          tone(680, 0.24, 'sine', 0.04, 290);
          noiseBurst(0.40, 0.20, 620, 'lowpass', 0.18);
          tone(120, 0.34, 'sawtooth', 0.09, 30, 0.18);
          break;
        case 'BATTLESHIP':
        case 'CRUISER':
          // Staggered 3-gun heavy naval broadside salvo
          for (var g = 0; g < 3; g++) {
            noiseBurst(0.28, 0.17, 740, 'lowpass', g * 0.09);
            tone(135, 0.24, 'sawtooth', 0.085, 32, g * 0.09);
          }
          break;
        case 'DESTROYER':
          // Twin rapid naval guns + depth charge thump
          noiseBurst(0.14, 0.14, 1350, 'lowpass', 0.0);
          noiseBurst(0.18, 0.14, 540, 'lowpass', 0.11);
          break;
        case 'SUBMARINE':
          // Torpedo tube pneumatic hiss + underwater impact
          noiseBurst(0.20, 0.09, 1600, 'bandpass', 0.0);
          tone(95, 0.30, 'sine', 0.09, 34, 0.18);
          noiseBurst(0.26, 0.14, 340, 'lowpass', 0.18);
          break;
        case 'FIGHTER':
          // Twin autocannon rattle + jet pass
          for (var f = 0; f < 5; f++) {
            noiseBurst(0.035, 0.09, 2100, 'bandpass', f * 0.045);
          }
          tone(440, 0.22, 'sawtooth', 0.035, 190);
          break;
        case 'BOMBER':
          // Falling bomb whistle + twin heavy explosions
          tone(920, 0.30, 'sine', 0.045, 220);
          noiseBurst(0.32, 0.19, 640, 'lowpass', 0.26);
          noiseBurst(0.35, 0.17, 520, 'lowpass', 0.38);
          break;
        case 'MOBILE_MISSILE':
          // Ballistic missile booster ignition roar + distant warhead boom
          noiseBurst(0.48, 0.16, 1650, 'bandpass', 0.0);
          tone(190, 0.45, 'sawtooth', 0.065, 520, 0.02);
          noiseBurst(0.42, 0.22, 620, 'lowpass', 0.42);
          tone(95, 0.36, 'sawtooth', 0.10, 26, 0.42);
          break;
        case 'CRUISE_MISSILE':
          // Rocket ignition roar + precision impact
          noiseBurst(0.36, 0.13, 1900, 'bandpass');
          tone(280, 0.35, 'sawtooth', 0.05, 580);
          noiseBurst(0.35, 0.21, 700, 'lowpass', 0.35);
          break;
        default:
          noiseBurst(0.22, 0.14, 900, 'lowpass');
          tone(140, 0.18, 'sawtooth', 0.06, 42);
      }
    },

    // === DESTRUCTION & CASUALTY SOUNDS ===
    playUnitKill: function (domain) {
      if (!enabled) return;
      // Heavy multi-stage explosion + tactical confirmation chime
      noiseBurst(0.45, 0.22, domain === 'sea' ? 480 : 750, 'lowpass');
      tone(110, 0.38, 'sawtooth', 0.10, 26);
      noiseBurst(0.25, 0.13, 1400, 'bandpass', 0.14);
      tone(740, 0.09, 'triangle', 0.045, 980, 0.34);
    },

    playUnitLost: function (domain) {
      if (!enabled) return;
      // Dramatic downward casualty alarm + armor/hull collapse
      noiseBurst(0.48, 0.22, 420, 'lowpass');
      tone(340, 0.18, 'sawtooth', 0.08, 180);
      tone(210, 0.28, 'sawtooth', 0.08, 85, 0.17);
      if (domain === 'sea') {
        tone(160, 0.35, 'sine', 0.07, 45, 0.28);
      }
    },

    playNuke: function () {
      if (!enabled) return;
      // Klaxon pulse + massive seismic shockwave
      tone(740, 0.16, 'square', 0.055, 620);
      tone(740, 0.16, 'square', 0.055, 620, 0.22);
      noiseBurst(1.35, 0.28, 380, 'lowpass', 0.25);
      tone(88, 1.15, 'sawtooth', 0.14, 22, 0.25);
    }
  };

  WW.Audio.initFromStorage();
})(window.WW = window.WW || {});
