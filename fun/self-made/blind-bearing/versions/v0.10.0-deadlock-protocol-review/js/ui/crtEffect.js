(function (BB) {
  'use strict';

  var enabled = false;
  var glitchTimer = null;
  var clearGlitchTimer = null;
  var overlayEl = null;
  var bandEl = null;
  var ppiEl = null;
  var blipsLayerEl = null;
  var blipTimer = null;
  var blipCleanupTimers = [];
  var sweepEpochMs = 0;
  var initialized = false;

  function smoothstep(e0, e1, x) {
    var t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  // Generate radial displacement map data URL:
  // - UI modal warp (#crt-edge-warp): flat center ~36%, r^4 outer curve (crisp text)
  // - Radar warp (#crt-radar-warp): smooth full-screen CRT tube barrel curvature
  function buildWarpMapDataUrl(rStart, rEnd, radarMode) {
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
        var w = smoothstep(rStart, rEnd, r);
        var curve = radarMode ? (w * (0.45 + 0.55 * r * r)) : (w * w * (r * r));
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

  function createWarpFilter(ns, id, dataUrl, scaleVal) {
    var filter = document.createElementNS(ns, 'filter');
    filter.id = id;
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
    feDisp.setAttribute('scale', String(scaleVal));
    feDisp.setAttribute('xChannelSelector', 'R');
    feDisp.setAttribute('yChannelSelector', 'G');

    filter.appendChild(feImg);
    filter.appendChild(feDisp);
    return filter;
  }

  function ensureSvgFilter() {
    if (document.getElementById('crt-svg-defs')) return;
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
    defs.appendChild(createWarpFilter(ns, 'crt-edge-warp', buildWarpMapDataUrl(0.36, 1.24, false), 18));
    defs.appendChild(createWarpFilter(ns, 'crt-edge-warp-soft', buildWarpMapDataUrl(0.62, 1.28, false), 6));
    defs.appendChild(createWarpFilter(ns, 'crt-radar-warp', buildWarpMapDataUrl(0.15, 1.12, true), 36));
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  function buildCurvedBezelSvg() {
    // Pure neutral matte black 4-edge CRT corner bezel (no colored outer outline)
    return '<svg class="crt-bezel" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">' +
      '<path fill="#000000" fill-opacity="0.86" fill-rule="evenodd" d="' +
        'M0,0 H1000 V1000 H0 Z ' +
        'M42,18 Q500,-8 958,18 Q994,20 986,62 Q1002,500 986,938 Q994,980 958,982 Q500,1008 42,982 Q6,980 14,938 Q-2,500 14,62 Q6,20 42,18 Z' +
      '"/>' +
    '</svg>';
  }

  // Transparent SVG-based PPI Radar Scope centered behind Main Menu & Setup UI
  function buildPpiRadarSvg() {
    var R = 440;
    var parts = [];
    parts.push('<div class="ppi-stage"><svg class="ppi-svg" viewBox="0 0 1000 1000" aria-hidden="true">');

    // Layer A: All lines, rings, ticks, sweep & blips (receives ~20% soft phosphor blur)
    parts.push('<g class="ppi-lines-layer">');

    // 1. Faint crosshair axes & diagonals
    parts.push('<g class="ppi-axes" stroke="rgba(136,255,238,0.16)" stroke-width="2.2" stroke-dasharray="10 14">');
    var axisAngles = [0, 45, 90, 135];
    for (var ai = 0; ai < axisAngles.length; ai++) {
      var ar = (axisAngles[ai] - 90) * Math.PI / 180;
      var ax1 = (500 + Math.cos(ar) * R).toFixed(2);
      var ay1 = (500 + Math.sin(ar) * R).toFixed(2);
      var ax2 = (500 - Math.cos(ar) * R).toFixed(2);
      var ay2 = (500 - Math.sin(ar) * R).toFixed(2);
      parts.push('<line x1="' + ax1 + '" y1="' + ay1 + '" x2="' + ax2 + '" y2="' + ay2 + '"/>');
    }
    parts.push('</g>');

    // Center origin reticle
    parts.push('<g class="ppi-origin" fill="none" stroke="rgba(136,255,238,0.34)" stroke-width="2.4">');
    parts.push('<circle cx="500" cy="500" r="8"/>');
    parts.push('<line x1="485" y1="500" x2="515" y2="500"/>');
    parts.push('<line x1="500" y1="485" x2="500" y2="515"/>');
    parts.push('</g>');

    // 2. Concentric range rings (transparent fill so 3D map shows through)
    var rings = [88, 176, 264, 352, 440];
    var ringLabels = ['60', '120', '180', '240'];
    parts.push('<g class="ppi-rings" fill="none">');
    for (var ri = 0; ri < rings.length; ri++) {
      var rr = rings[ri];
      var isOuter = ri === rings.length - 1;
      parts.push('<circle cx="500" cy="500" r="' + rr + '" stroke="' +
        (isOuter ? 'rgba(136,255,238,0.34)' : 'rgba(136,255,238,0.20)') +
        '" stroke-width="' + (isOuter ? '4.2' : '2.6') + '"/>');
    }
    parts.push('</g>');

    // 3. Clear azimuth / bearing ticks around r = 440 (72 ticks, 12 labeled)
    parts.push('<g class="ppi-ticks">');
    var labels = [];
    for (var deg = 0; deg < 360; deg += 5) {
      var rad = (deg - 90) * Math.PI / 180;
      var cosA = Math.cos(rad);
      var sinA = Math.sin(rad);
      var isMajor = (deg % 30) === 0;
      var isMed = (deg % 10) === 0;
      var tLen = isMajor ? 26 : (isMed ? 17 : 10);
      var stroke = isMajor ? 'rgba(136,255,238,0.58)' : (isMed ? 'rgba(136,255,238,0.40)' : 'rgba(136,255,238,0.28)');
      var sw = isMajor ? '4.2' : (isMed ? '2.8' : '2.0');
      var x1 = (500 + cosA * R).toFixed(2);
      var y1 = (500 + sinA * R).toFixed(2);
      var x2 = (500 + cosA * (R - tLen)).toFixed(2);
      var y2 = (500 + sinA * (R - tLen)).toFixed(2);
      parts.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>');
      if (isMajor) {
        var lx = (500 + cosA * 468).toFixed(2);
        var ly = (500 + sinA * 468).toFixed(2);
        var lbl = String(deg).padStart(3, '0');
        labels.push('<text x="' + lx + '" y="' + ly + '" text-anchor="middle" dominant-baseline="central">' + lbl + '</text>');
      }
    }
    parts.push('</g>');

    // 4. Rotating sweep line (5s/rev) + 28-slice transparent phosphor persistence trail (-72° to 0°)
    parts.push('<g transform="translate(500,500)"><g class="ppi-sweep-group">');
    var slices = 28;
    var trailDeg = 72;
    for (var s = 0; s < slices; s++) {
      var u0 = s / slices;
      var u1 = (s + 1) / slices;
      var a0 = (-trailDeg * (1 - u0) - 90) * Math.PI / 180;
      var a1 = (-trailDeg * (1 - u1) - 90) * Math.PI / 180;
      // Tiny overlap avoids hairline gaps between adjacent radial slices
      var pad = 0.004;
      var sx0 = (Math.cos(a0 - pad) * R).toFixed(2);
      var sy0 = (Math.sin(a0 - pad) * R).toFixed(2);
      var sx1 = (Math.cos(a1 + pad) * R).toFixed(2);
      var sy1 = (Math.sin(a1 + pad) * R).toFixed(2);
      var op = (Math.pow(u1, 2.35) * 0.145).toFixed(4);
      parts.push('<path d="M0,0 L' + sx0 + ',' + sy0 + ' A' + R + ',' + R + ' 0 0,1 ' + sx1 + ',' + sy1 + ' Z" fill="rgb(96,255,224)" fill-opacity="' + op + '"/>');
    }
    parts.push('<line x1="0" y1="0" x2="0" y2="-' + R + '" stroke="rgba(110,255,228,0.22)" stroke-width="11" stroke-linecap="round"/>');
    parts.push('<line x1="0" y1="0" x2="0" y2="-' + R + '" stroke="rgba(175,255,244,0.74)" stroke-width="4.2" stroke-linecap="round"/>');
    parts.push('</g></g>');

    // 5. Sparse random contact blips layer (populated while enabled)
    parts.push('<g class="ppi-blips-layer"></g>');
    parts.push('</g>'); // end .ppi-lines-layer

    // Layer B: Numeric angle & range labels (sits above blurred lines, receives subtle ~3% blur)
    parts.push('<g class="ppi-labels-layer">');
    parts.push('<g class="ppi-range-labels" fill="rgba(136,255,238,0.34)" font-family="JetBrains Mono, Fira Code, Consolas, monospace" font-size="12.5" font-weight="700">');
    for (var li = 0; li < ringLabels.length; li++) {
      parts.push('<text x="507" y="' + (500 - rings[li] + 13) + '">' + ringLabels[li] + '</text>');
    }
    parts.push('</g>');
    parts.push('<g class="ppi-azimuth-labels" fill="rgba(136,255,238,0.52)" font-family="JetBrains Mono, Fira Code, Consolas, monospace" font-size="16" font-weight="700">' + labels.join('') + '</g>');
    parts.push('</g>'); // end .ppi-labels-layer

    parts.push('</svg></div>');
    return parts.join('');
  }

  function ensureOverlay() {
    if (initialized) return;
    initialized = true;
    ensureSvgFilter();

    ppiEl = document.getElementById('ppi-radar-bg');
    if (ppiEl && !ppiEl.querySelector('.ppi-svg')) {
      ppiEl.innerHTML = buildPpiRadarSvg();
    }
    if (ppiEl) blipsLayerEl = ppiEl.querySelector('.ppi-blips-layer');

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

  function clearBlipTimers() {
    if (blipTimer) { clearTimeout(blipTimer); blipTimer = null; }
    for (var i = 0; i < blipCleanupTimers.length; i++) {
      clearTimeout(blipCleanupTimers[i]);
    }
    blipCleanupTimers = [];
    if (blipsLayerEl) blipsLayerEl.innerHTML = '';
  }

  function spawnRandomBlip() {
    if (!enabled || !blipsLayerEl) return;
    if (blipsLayerEl.children.length < 3) {
      var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      var sweepDeg = (((now - sweepEpochMs) % 5000) / 5000) * 360;
      var angDeg = sweepDeg - (3 + Math.random() * 11);
      var rad = (angDeg - 90) * Math.PI / 180;
      var r = 125 + Math.random() * 290;
      var cx = (500 + Math.cos(rad) * r).toFixed(1);
      var cy = (500 + Math.sin(rad) * r).toFixed(1);
      var col = Math.random() < 0.78 ? '#8effe4' : '#ffcb7d';
      var durMs = 2700 + Math.floor(Math.random() * 900);

      var ns = 'http://www.w3.org/2000/svg';
      var g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'ppi-blip');
      g.setAttribute('transform', 'translate(' + cx + ',' + cy + ')');
      g.style.setProperty('--blip-dur', (durMs / 1000).toFixed(2) + 's');

      var ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('class', 'ppi-blip-ring');
      ring.setAttribute('cx', '0');
      ring.setAttribute('cy', '0');
      ring.setAttribute('r', '5.5');
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', col);
      ring.setAttribute('stroke-width', '2.2');

      var halo = document.createElementNS(ns, 'circle');
      halo.setAttribute('cx', '0');
      halo.setAttribute('cy', '0');
      halo.setAttribute('r', '11');
      halo.setAttribute('fill', col);
      halo.setAttribute('fill-opacity', '0.18');

      var core = document.createElementNS(ns, 'circle');
      core.setAttribute('cx', '0');
      core.setAttribute('cy', '0');
      core.setAttribute('r', '4.5');
      core.setAttribute('fill', col);
      core.setAttribute('fill-opacity', '0.78');

      g.appendChild(ring);
      g.appendChild(halo);
      g.appendChild(core);
      blipsLayerEl.appendChild(g);

      var cleanId = setTimeout(function () {
        if (g.parentNode) g.parentNode.removeChild(g);
        var idx = blipCleanupTimers.indexOf(cleanId);
        if (idx >= 0) blipCleanupTimers.splice(idx, 1);
      }, durMs + 150);
      blipCleanupTimers.push(cleanId);
    }
    scheduleNextBlip();
  }

  function scheduleNextBlip() {
    if (blipTimer) { clearTimeout(blipTimer); blipTimer = null; }
    if (!enabled) return;
    var waitMs = 1700 + Math.floor(Math.random() * 2100);
    blipTimer = setTimeout(spawnRandomBlip, waitMs);
  }

  function clearTimers() {
    if (glitchTimer) { clearTimeout(glitchTimer); glitchTimer = null; }
    if (clearGlitchTimer) { clearTimeout(clearGlitchTimer); clearGlitchTimer = null; }
    document.body.classList.remove('crt-glitch-flicker', 'crt-glitch-jitter');
    if (bandEl) bandEl.classList.remove('active');
    clearBlipTimers();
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
      if (ppiEl) ppiEl.classList.toggle('hidden', !enabled);
      if (enabled) {
        sweepEpochMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        scheduleNextGlitch();
        scheduleNextBlip();
      } else {
        document.body.classList.remove('crt-soft');
        clearTimers();
      }
    },

    setSoftMode: function (soft) {
      if (typeof document === 'undefined' || !document.body) return;
      document.body.classList.toggle('crt-soft', !!soft && enabled);
    },

    isEnabled: function () {
      return enabled;
    },

    triggerDemoGlitch: function () {
      if (!enabled) return;
      clearTimers();
      triggerSubtleGlitch();
      scheduleNextBlip();
    }
  };
})(window.BB = window.BB || {});
