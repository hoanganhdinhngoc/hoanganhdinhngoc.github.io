(function (BB) {
  'use strict';

  var enabled = false;
  var glitchTimer = null;
  var clearGlitchTimer = null;
  var overlayEl = null;
  var bandEl = null;
  var initialized = false;

  function smoothstep(e0, e1, x) {
    var t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  // Generate high-resolution 512x512 r^4 radial displacement map for CRT Option 1B:
  // Center ~36% radius is strictly flat (0 displacement -> 100% crisp text),
  // outer ~38% & all 4 corners bow visibly like a real curved radar CRT tube!
  function buildWarpMapDataUrl() {
    var S = 256;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    var img = ctx.createImageData(S, S);
    var d = img.data;
    var maxMag = 0.0;
    var fx = new Float32Array(S * S);
    var fy = new Float32Array(S * S);

    for (var y = 0; y < S; y++) {
      var ny = (y / (S - 1)) * 2.0 - 1.0;
      for (var x = 0; x < S; x++) {
        var nx = (x / (S - 1)) * 2.0 - 1.0;
        var r = Math.hypot(nx, ny);
        var w = smoothstep(0.36, 1.24, r);
        var curve = w * w * (r * r);
        var dx = nx * curve;
        var dy = ny * curve;
        var idx = y * S + x;
        fx[idx] = dx;
        fy[idx] = dy;
        var m = Math.max(Math.abs(dx), Math.abs(dy));
        if (m > maxMag) maxMag = m;
      }
    }
    var invMax = maxMag > 1e-6 ? (122.0 / maxMag) : 0.0;
    for (var i = 0; i < S * S; i++) {
      var o = i * 4;
      d[o]     = Math.max(0, Math.min(255, Math.round(128 + fx[i] * invMax)));
      d[o + 1] = Math.max(0, Math.min(255, Math.round(128 + fy[i] * invMax)));
      d[o + 2] = 128;
      d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function ensureSvgFilter() {
    if (document.getElementById('crt-svg-defs')) return;
    var dataUrl = buildWarpMapDataUrl();
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.id = 'crt-svg-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'fixed';
    svg.style.left = '-9999px';
    svg.style.top = '-9999px';
    svg.style.pointerEvents = 'none';

    var defs = document.createElementNS(ns, 'defs');
    var filter = document.createElementNS(ns, 'filter');
    filter.id = 'crt-edge-warp';
    filter.setAttribute('filterUnits', 'objectBoundingBox');
    filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
    filter.setAttribute('x', '-4%');
    filter.setAttribute('y', '-4%');
    filter.setAttribute('width', '108%');
    filter.setAttribute('height', '108%');
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    var feImg = document.createElementNS(ns, 'feImage');
    feImg.setAttribute('href', dataUrl);
    feImg.setAttribute('xlink:href', dataUrl);
    feImg.setAttribute('x', '-4%');
    feImg.setAttribute('y', '-4%');
    feImg.setAttribute('width', '108%');
    feImg.setAttribute('height', '108%');
    feImg.setAttribute('preserveAspectRatio', 'none');
    feImg.setAttribute('result', 'dispMap');

    var feDisp = document.createElementNS(ns, 'feDisplacementMap');
    feDisp.setAttribute('in', 'SourceGraphic');
    feDisp.setAttribute('in2', 'dispMap');
    feDisp.setAttribute('scale', '18');
    feDisp.setAttribute('xChannelSelector', 'R');
    feDisp.setAttribute('yChannelSelector', 'G');

    filter.appendChild(feImg);
    filter.appendChild(feDisp);
    defs.appendChild(filter);
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  function buildCurvedBezelSvg() {
    // 4-edge inward-bowed CRT radar tube frame (viewBox 0 0 1000 1000, non-uniform stretch to viewport)
    return '<svg class="crt-bezel" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">' +
      '<path fill="#020507" fill-opacity="0.88" fill-rule="evenodd" d="' +
        'M0,0 H1000 V1000 H0 Z ' +
        'M42,18 Q500,-8 958,18 Q994,20 986,62 Q1002,500 986,938 Q994,980 958,982 Q500,1008 42,982 Q6,980 14,938 Q-2,500 14,62 Q6,20 42,18 Z' +
      '"/>' +
      '<path fill="none" stroke="rgba(136,255,238,0.22)" stroke-width="2.5" d="' +
        'M42,18 Q500,-8 958,18 Q994,20 986,62 Q1002,500 986,938 Q994,980 958,982 Q500,1008 42,982 Q6,980 14,938 Q-2,500 14,62 Q6,20 42,18 Z' +
      '"/>' +
    '</svg>';
  }

  function ensureOverlay() {
    if (initialized) return;
    initialized = true;
    ensureSvgFilter();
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
        '<div class="crt-grille"></div>' +
        '<div class="crt-sweep"></div>' +
        '<div class="crt-glass-sheen"></div>' +
        '<div class="crt-vignette"></div>' +
        buildCurvedBezelSvg() +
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
    var durMs = 95 + Math.floor(Math.random() * 105);

    if (roll < 0.45 && bandEl) {
      var topPct = 14 + Math.floor(Math.random() * 70);
      var hPx = 5 + Math.floor(Math.random() * 16);
      var shift = (Math.random() < 0.5 ? -1 : 1) * (2.0 + Math.random() * 3.0);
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
    var waitMs = 9000 + Math.floor(Math.random() * 11000);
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
