(function (BB) {
  'use strict';

  var enabled = false;
  var glitchTimer = null;
  var clearGlitchTimer = null;
  var overlayEl = null;
  var bandEl = null;
  var initialized = false;

  function buildBarrelDisplacementMap() {
    var size = 256;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var img = ctx.createImageData(size, size);
    var d = img.data;

    for (var y = 0; y < size; y++) {
      var ny = (y / (size - 1)) * 2 - 1;
      for (var x = 0; x < size; x++) {
        var nx = (x / (size - 1)) * 2 - 1;
        var r = Math.hypot(nx, ny);
        var edge = 0;
        // Center 64% radius stays strictly neutral (128,128) -> zero text blur & exact click hit-tests
        if (r > 0.64) {
          var t = Math.min(1, (r - 0.64) / 0.77);
          edge = t * t * (3 - 2 * t);
        }
        var dx = nx * edge * 127;
        var dy = ny * edge * 127;
        var idx = (y * size + x) * 4;
        d[idx] = Math.max(0, Math.min(255, Math.round(128 + dx)));
        d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy)));
        d[idx + 2] = 128;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function injectSvgFilter() {
    if (document.getElementById('crt-svg-defs')) return;
    try {
      var dataUrl = buildBarrelDisplacementMap();
      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('id', 'crt-svg-defs');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;';

      var defs = document.createElementNS(NS, 'defs');
      var filter = document.createElementNS(NS, 'filter');
      filter.setAttribute('id', 'crt-edge-warp');
      filter.setAttribute('x', '-2%');
      filter.setAttribute('y', '-2%');
      filter.setAttribute('width', '104%');
      filter.setAttribute('height', '104%');
      filter.setAttribute('color-interpolation-filters', 'sRGB');

      var feImg = document.createElementNS(NS, 'feImage');
      feImg.setAttribute('href', dataUrl);
      feImg.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', dataUrl);
      feImg.setAttribute('result', 'warpMap');
      feImg.setAttribute('preserveAspectRatio', 'none');

      var feDisp = document.createElementNS(NS, 'feDisplacementMap');
      feDisp.setAttribute('in', 'SourceGraphic');
      feDisp.setAttribute('in2', 'warpMap');
      feDisp.setAttribute('scale', '7');
      feDisp.setAttribute('xChannelSelector', 'R');
      feDisp.setAttribute('yChannelSelector', 'G');

      filter.appendChild(feImg);
      filter.appendChild(feDisp);
      defs.appendChild(filter);
      svg.appendChild(defs);
      document.body.appendChild(svg);
    } catch (e) {
      /* fallback cleanly to CSS vignette & scanlines */
    }
  }

  function ensureOverlay() {
    if (initialized) return;
    initialized = true;
    injectSvgFilter();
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
