(function (BB) {
  'use strict';

  var enabled = false;
  var glitchTimer = null;
  var clearGlitchTimer = null;
  var overlayEl = null;
  var bandEl = null;
  var initialized = false;

  function ensureOverlay() {
    if (initialized) return;
    initialized = true;
    var oldSvg = document.getElementById('crt-svg-defs');
    if (oldSvg && oldSvg.parentNode) oldSvg.parentNode.removeChild(oldSvg);
    overlayEl = document.getElementById('crt-overlay');
    if (!overlayEl) {
      overlayEl = document.createElement('div');
      overlayEl.id = 'crt-overlay';
      overlayEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(overlayEl);
    }
    if (!overlayEl.querySelector('.crt-scanlines')) {
      overlayEl.innerHTML =
        '<div class="crt-scanlines"></div>' +
        '<div class="crt-sweep"></div>' +
        '<div class="crt-glass-sheen"></div>' +
        '<div class="crt-vignette"></div>' +
        '<div class="crt-glitch-band"></div>';
    }
    bandEl = overlayEl.querySelector('.crt-glitch-band');
  }

  function clearTimers() {
    if (glitchTimer) { clearTimeout(glitchTimer); glitchTimer = null; }
    if (clearGlitchTimer) { clearTimeout(clearGlitchTimer); clearGlitchTimer = null; }
    document.body.classList.remove('crt-glitch-flicker', 'crt-glitch-jitter');
    if (bandEl) bandEl.classList.remove('active');
  }

  function triggerSubtleGlitch() {
    if (!enabled || !overlayEl) return;
    var roll = Math.random();
    var durMs = 95 + Math.floor(Math.random() * 95); // 95–190 ms

    if (roll < 0.45 && bandEl) {
      var topPct = 15 + Math.floor(Math.random() * 68);
      var hPx = 4 + Math.floor(Math.random() * 14);
      var shift = (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5);
      bandEl.style.top = topPct + '%';
      bandEl.style.height = hPx + 'px';
      bandEl.style.transform = 'translateX(' + shift.toFixed(1) + 'px)';
      bandEl.classList.add('active');
    } else if (roll < 0.78) {
      document.body.classList.add('crt-glitch-flicker');
    } else {
      document.body.classList.add('crt-glitch-jitter');
    }

    clearGlitchTimer = setTimeout(function () {
      document.body.classList.remove('crt-glitch-flicker', 'crt-glitch-jitter');
      if (bandEl) bandEl.classList.remove('active');
      scheduleNextGlitch();
    }, durMs);
  }

  function scheduleNextGlitch() {
    if (glitchTimer) { clearTimeout(glitchTimer); glitchTimer = null; }
    if (!enabled) return;
    var waitMs = 11000 + Math.floor(Math.random() * 11000); // Rare organic 11–22s cadence
    glitchTimer = setTimeout(triggerSubtleGlitch, waitMs);
  }

  BB.CrtEffect = {
    setEnabled: function (on) {
      if (typeof document === 'undefined' || !document.body) return;
      ensureOverlay();
      var next = !!on;
      if (enabled === next && document.body.classList.contains('crt-active') === next) return;
      enabled = next;
      document.body.classList.toggle('crt-active', enabled);
      if (overlayEl) overlayEl.classList.toggle('hidden', !enabled);
      if (enabled) {
        scheduleNextGlitch();
      } else {
        clearTimers();
      }
    },

    isEnabled: function () {
      return enabled;
    },

    triggerDemoGlitch: function () {
      if (!enabled) return;
      clearTimers();
      triggerSubtleGlitch();
    }
  };
})(window.BB = window.BB || {});
