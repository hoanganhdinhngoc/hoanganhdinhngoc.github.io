(function (BB) {
  'use strict';

  function makeValueNoise2D(rng, gridSize) {
    var g = new Float32Array(gridSize * gridSize);
    for (var i = 0; i < g.length; i++) g[i] = rng();
    return function (x, y) {
      var sx = ((x % gridSize) + gridSize) % gridSize;
      var sy = ((y % gridSize) + gridSize) % gridSize;
      var x0 = Math.floor(sx), y0 = Math.floor(sy);
      var x1 = (x0 + 1) % gridSize, y1 = (y0 + 1) % gridSize;
      var tx = sx - x0, ty = sy - y0;
      var u = tx * tx * (3 - 2 * tx);
      var v = ty * ty * (3 - 2 * ty);
      var n00 = g[y0 * gridSize + x0], n10 = g[y0 * gridSize + x1];
      var n01 = g[y1 * gridSize + x0], n11 = g[y1 * gridSize + x1];
      return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
    };
  }

  function hasNorthSouthCorridor(landMask, N) {
    var visited = new Uint8Array(N * N);
    var qx = new Int16Array(N * N);
    var qz = new Int16Array(N * N);
    var head = 0, tail = 0;
    for (var x = 4; x < N - 4; x++) {
      var idx = 10 * N + x;
      if (!landMask[idx]) {
        visited[idx] = 1;
        qx[tail] = x;
        qz[tail] = 10;
        tail++;
      }
    }
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      var cx = qx[head], cz = qz[head];
      head++;
      if (cz >= N - 10) return true;
      for (var d = 0; d < 4; d++) {
        var nx = cx + dirs[d][0], nz = cz + dirs[d][1];
        if (nx < 2 || nx >= N - 2 || nz < 2 || nz >= N - 2) continue;
        var nIdx = nz * N + nx;
        if (!visited[nIdx] && !landMask[nIdx]) {
          visited[nIdx] = 1;
          qx[tail] = nx;
          qz[tail] = nz;
          tail++;
        }
      }
    }
    return false;
  }

  function carveStraitChannel(subHeight, N, straitX) {
    var subN = N * 2;
    var margin = Math.round(subN * 0.16);
    for (var sz = margin; sz <= subN - margin; sz++) {
      var cx = Math.round(straitX * 2 + Math.sin(sz * 0.04) * 10.0);
      for (var dx = -10; dx <= 10; dx++) {
        var sx = BB.clamp(cx + dx, 2, subN - 3);
        subHeight[sz * subN + sx] = 0.0;
      }
    }
  }

  function sampleIslandHeight(isl, wx, wz, noise) {
    var dx = wx - isl.cx;
    var dz = wz - isl.cz;
    if (Math.abs(dx) > isl.radius * 1.65 || Math.abs(dz) > isl.radius * 1.65) return 0.0;

    var cr = Math.cos(isl.rot), sr = Math.sin(isl.rot);
    var lx = dx * cr - dz * sr;
    var lz = (dx * sr + dz * cr) * isl.aspect;
    var rDist = Math.hypot(lx, lz);
    var ang = Math.atan2(lz, lx);

    var h = isl.harmonics;
    // Gentle smooth organic shoreline harmonics (avoid jagged sawtooth spikes)
    var warp = 1.0 + h[2] * Math.cos(2 * ang + h[0]) + h[3] * Math.sin(3 * ang + h[1]) + 0.04 * Math.cos(4 * ang + h[0] * 1.4);
    var macroN = noise(wx * 0.10 + isl.id * 2.1, wz * 0.10 + isl.id * 1.3);
    var effR = isl.radius * warp * (0.85 + macroN * 0.28);
    if (rDist >= effR) return 0.0;

    var norm = 1.0 - rDist / effR;
    var cliffBias = Math.max(0, Math.cos(ang - isl.cliffAngle));
    var exp = (isl.archetype === 'CLIFF' && cliffBias > 0.22) ? 0.44 : (isl.archetype === 'MOUNTAIN' ? 0.72 : 0.90);
    var profile = Math.pow(norm, exp);
    var ridge = Math.abs(noise(wx * 0.18 + isl.id * 4.0, wz * 0.18) - 0.5) * 0.34;
    if (isl.archetype === 'MOUNTAIN' && norm > 0.55) {
      profile += Math.pow((norm - 0.55) / 0.45, 1.3) * 0.35;
    }
    return Math.min(1.55, profile * isl.peakHeight + ridge * norm);
  }

  function makeIslandObj(idx, cx, cz, radius, aspect, rot, rng, opts) {
    var o = opts || {};
    var rollArch = rng();
    var arch = o.archetype || (rollArch > 0.65 ? 'MOUNTAIN' : (rollArch > 0.32 ? 'CLIFF' : 'FOREST'));
    var peak = o.peakHeight !== undefined ? o.peakHeight : (arch === 'MOUNTAIN' ? (0.98 + rng() * 0.48) : (0.56 + rng() * 0.36));
    return {
      id: idx,
      cx: cx,
      cz: cz,
      radius: radius,
      aspect: aspect,
      rot: rot,
      archetype: arch,
      allowEdgeBleed: !!o.allowEdgeBleed,
      cliffAngle: rng() * Math.PI * 2,
      peakHeight: peak,
      harmonics: [rng() * Math.PI * 2, rng() * Math.PI * 2, 0.12 + rng() * 0.12, 0.07 + rng() * 0.08],
      name: 'ISLAND ' + String(idx + 1).padStart(2, '0'),
      cells: [],
      coastCells: [],
      cliffCells: [],
      props: { houses: [], trees: [], roads: [], vehicles: [] },
      bounds: { minX: BB.MAP_SIZE, minZ: BB.MAP_SIZE, maxX: 0, maxZ: 0 }
    };
  }

  function buildPresetIslands(presetId, rng) {
    var islands = [];
    function tryPlaceScattered(count, xLo, xHi, zLo, zHi, minR, maxR, pad, forceArch) {
      var att = 0;
      while (islands.length < count && att < 420) {
        att++;
        var rx = xLo + rng() * (xHi - xLo);
        var rz = zLo + rng() * (zHi - zLo);
        var r = minR + rng() * (maxR - minR);
        var ok = true;
        for (var k = 0; k < islands.length; k++) {
          if (BB.dist(rx, rz, islands[k].cx, islands[k].cz) < r + islands[k].radius + pad) {
            ok = false; break;
          }
        }
        if (ok) islands.push(makeIslandObj(islands.length, rx, rz, r, 0.70 + rng() * 0.58, rng() * Math.PI, rng, { archetype: forceArch }));
      }
    }

    var N = BB.MAP_SIZE || 300;
    var s = N / 160;        // Position scale factor (1.875x at 300x300)
    var rScale = 1.20;      // Keep islands smaller relative to total 300x300 km ocean area!
    var edgeRScale = 1.45;  // Slightly larger for edge-bleeding continental corners

    switch (presetId) {
      case 'OPEN_OCEAN':
        return [];

      case 'TWIN_CORNERS':
        islands.push(makeIslandObj(0, -10 * s, 18 * s, 48 * edgeRScale, 0.92, 0.4, rng, { archetype: 'MOUNTAIN', peakHeight: 1.25, allowEdgeBleed: true }));
        islands.push(makeIslandObj(1, 170 * s, 142 * s, 48 * edgeRScale, 0.92, 0.4, rng, { archetype: 'CLIFF', peakHeight: 1.15, allowEdgeBleed: true }));
        return islands;

      case 'COASTAL_SHELF':
        islands.push(makeIslandObj(0, -16 * s, 62 * s, 54 * edgeRScale, 0.52, 0.08, rng, { archetype: 'MOUNTAIN', peakHeight: 1.30, allowEdgeBleed: true }));
        islands.push(makeIslandObj(1, -12 * s, 114 * s, 46 * edgeRScale, 0.58, -0.1, rng, { archetype: 'CLIFF', peakHeight: 1.10, allowEdgeBleed: true }));
        tryPlaceScattered(4, 54 * s, 142 * s, 44 * s, 114 * s, 4.5 * rScale, 7.5 * rScale, 16.0);
        return islands;

      case 'SPARSE_OUTPOSTS':
        tryPlaceScattered(5, 22 * s, 138 * s, 44 * s, 116 * s, 5.0 * rScale, 8.2 * rScale, 28.0);
        return islands;

      case 'DENSE_ATOLLS':
        tryPlaceScattered(24, 12 * s, 148 * s, 36 * s, 124 * s, 4.2 * rScale, 8.4 * rScale, 10.5, 'FOREST');
        return islands;

      case 'STRAIT_CHOKEPOINT':
        islands.push(makeIslandObj(0, 34 * s, 80 * s, 26 * rScale, 1.35, 0.05, rng, { archetype: 'MOUNTAIN', peakHeight: 1.25 }));
        islands.push(makeIslandObj(1, 126 * s, 80 * s, 26 * rScale, 1.35, -0.05, rng, { archetype: 'MOUNTAIN', peakHeight: 1.25 }));
        tryPlaceScattered(5, 58 * s, 102 * s, 46 * s, 114 * s, 3.8 * rScale, 5.8 * rScale, 11.5);
        return islands;

      case 'CENTRAL_VOLCANO':
        islands.push(makeIslandObj(0, 80 * s, 80 * s, 20 * rScale, 0.96, rng() * Math.PI, rng, { archetype: 'MOUNTAIN', peakHeight: 1.48 }));
        tryPlaceScattered(6, 20 * s, 140 * s, 42 * s, 118 * s, 4.2 * rScale, 6.8 * rScale, 16.0);
        return islands;

      case 'TWIN_BARRIERS': {
        var bx = [34, 64, 96, 126];
        for (var i = 0; i < bx.length; i++) {
          islands.push(makeIslandObj(islands.length, (bx[i] + (rng() - 0.5) * 6) * s, (58 + (rng() - 0.5) * 4) * s, 8.5 * rScale, 0.72, rng() * 0.4, rng, { archetype: 'CLIFF' }));
          islands.push(makeIslandObj(islands.length, (bx[i] + (rng() - 0.5) * 6) * s, (102 + (rng() - 0.5) * 4) * s, 8.5 * rScale, 0.72, -rng() * 0.4, rng, { archetype: 'FOREST' }));
        }
        return islands;
      }

      case 'CORRIDOR_FJORD': {
        var fx = [26, 54, 80, 106, 134];
        for (var j = 0; j < fx.length; j++) {
          islands.push(makeIslandObj(islands.length, fx[j] * s, (66 + (j % 2) * 26) * s, 10.0 * rScale, 1.85, (rng() - 0.5) * 0.35, rng, { archetype: 'CLIFF' }));
        }
        return islands;
      }

      case 'RING_ATOLL': {
        for (var r = 0; r < 8; r++) {
          var ang = (r / 8) * Math.PI * 2 + 0.2;
          islands.push(makeIslandObj(islands.length, (80 + Math.cos(ang) * 36) * s, (80 + Math.sin(ang) * 30) * s, (6.8 + rng() * 2.4) * rScale, 0.85, ang, rng, { archetype: r % 2 === 0 ? 'MOUNTAIN' : 'FOREST' }));
        }
        return islands;
      }

      case 'FOUR_QUADRANTS':
        islands.push(makeIslandObj(0, 44 * s, 56 * s, 13.0 * rScale, 0.90, rng() * 3, rng, { archetype: 'MOUNTAIN', peakHeight: 1.20 }));
        islands.push(makeIslandObj(1, 116 * s, 56 * s, 13.0 * rScale, 0.90, rng() * 3, rng, { archetype: 'CLIFF' }));
        islands.push(makeIslandObj(2, 44 * s, 104 * s, 13.0 * rScale, 0.90, rng() * 3, rng, { archetype: 'FOREST' }));
        islands.push(makeIslandObj(3, 116 * s, 104 * s, 13.0 * rScale, 0.90, rng() * 3, rng, { archetype: 'MOUNTAIN', peakHeight: 1.20 }));
        return islands;

      case 'SHATTERED_ISLES':
        tryPlaceScattered(28, 12 * s, 148 * s, 36 * s, 124 * s, 3.6 * rScale, 5.6 * rScale, 9.0, 'CLIFF');
        return islands;

      case 'FOG_BANK_BASIN':
        tryPlaceScattered(11, 16 * s, 144 * s, 40 * s, 120 * s, 5.6 * rScale, 10.2 * rScale, 14.0, 'FOREST');
        return islands;

      case 'TYPHOON_ALLEY':
        tryPlaceScattered(12, 16 * s, 144 * s, 40 * s, 120 * s, 5.2 * rScale, 9.6 * rScale, 14.0, 'MOUNTAIN');
        return islands;

      case 'DIAGONAL_CHAIN': {
        for (var d = 0; d < 8; d++) {
          var t = d / 7;
          var cx = (24 + t * 112 + (rng() - 0.5) * 8) * s;
          var cz = (114 - t * 68 + (rng() - 0.5) * 8) * s;
          islands.push(makeIslandObj(islands.length, cx, cz, (7.0 + rng() * 3.0) * rScale, 0.95, -0.55, rng, { archetype: d % 2 === 0 ? 'MOUNTAIN' : 'CLIFF' }));
        }
        return islands;
      }

      case 'ARCHIPELAGO_CLASSIC':
      default: {
        var count = 16 + Math.floor(rng() * 5);
        tryPlaceScattered(4, 14 * s, 146 * s, 40 * s, 120 * s, 9.0 * rScale, 13.0 * rScale, 14.0);
        tryPlaceScattered(count, 11 * s, 149 * s, 38 * s, 122 * s, 4.4 * rScale, 8.8 * rScale, 12.0);
        return islands;
      }
    }
  }

  BB.MapGenerator = {
    generateMap: function (seedStr, presetId) {
      var seed = String(seedStr || BB.randomSeedCode()).toUpperCase();
      var pid = (BB.MAP_PRESETS && BB.MAP_PRESETS[presetId]) ? presetId : 'ARCHIPELAGO_CLASSIC';
      var presetCfg = BB.MAP_PRESETS ? BB.MAP_PRESETS[pid] : { fogCount: 7, stormCount: 3 };
      var rng = BB.createRNG(seed + ':' + pid);
      var N = BB.MAP_SIZE; // 300
      var subN = N * 2;    // 600 continuous super-sampled heightfield
      var heightMap = new Float32Array(N * N);
      var landMask = new Uint8Array(N * N);
      var cliffMask = new Uint8Array(N * N);
      var islandIdMap = new Int16Array(N * N);
      islandIdMap.fill(-1);
      var coastField = new Uint8Array(subN * subN);
      var subHeight = new Float32Array(subN * subN);
      var subOwner = new Int16Array(subN * subN);
      subOwner.fill(-1);

      var noise = makeValueNoise2D(rng, 32);
      var islands = buildPresetIslands(pid, rng);

      // 1. Rasterize all island elevations directly into smooth 600x600 subHeight (track dirty bounds for fast smoothing)
      var dirtyMinX = subN, dirtyMaxX = -1, dirtyMinY = subN, dirtyMaxY = -1;
      for (var ii = 0; ii < islands.length; ii++) {
        var isl = islands[ii];
        var padR = Math.ceil(isl.radius * 1.65) + 1;
        var wxMin = isl.allowEdgeBleed ? 0 : 6;
        var wxMax = isl.allowEdgeBleed ? (N - 1) : (N - 7);
        var wzMin = isl.allowEdgeBleed ? 0 : 58;
        var wzMax = isl.allowEdgeBleed ? (N - 1) : (N - 59);

        var sx0 = Math.max(wxMin * 2, Math.floor((isl.cx - padR) * 2));
        var sx1 = Math.min(wxMax * 2 + 1, Math.ceil((isl.cx + padR) * 2));
        var sz0 = Math.max(wzMin * 2, Math.floor((isl.cz - padR) * 2));
        var sz1 = Math.min(wzMax * 2 + 1, Math.ceil((isl.cz + padR) * 2));

        var touchedIsl = false;
        for (var sz = sz0; sz <= sz1; sz++) {
          for (var sx = sx0; sx <= sx1; sx++) {
            // Keep southern Blue & northern Red middle spawn waters safely open on edge-bleed maps
            var wx = sx * 0.5 + 0.25;
            var wz = sz * 0.5 + 0.25;
            if ((wz > N - 56 || wz < 56) && wx > 54 && wx < N - 54) continue;

            var sElev = sampleIslandHeight(isl, wx, wz, noise);
            var sIdx = sz * subN + sx;
            if (sElev > 0.045 && sElev > subHeight[sIdx]) {
              subHeight[sIdx] = sElev;
              subOwner[sIdx] = ii;
              touchedIsl = true;
            }
          }
        }
        if (touchedIsl) {
          if (sx0 < dirtyMinX) dirtyMinX = sx0;
          if (sx1 > dirtyMaxX) dirtyMaxX = sx1;
          if (sz0 < dirtyMinY) dirtyMinY = sz0;
          if (sz1 > dirtyMaxY) dirtyMaxY = sz1;
        }
      }

      // 2. Smooth 3x3 Gaussian passes strictly within dirty island bounds (with zero-skipping) to stay snappy at 300x300
      if (dirtyMaxX >= dirtyMinX && dirtyMaxY >= dirtyMinY) {
        var bX0 = Math.max(1, dirtyMinX - 4);
        var bX1 = Math.min(subN - 2, dirtyMaxX + 4);
        var bY0 = Math.max(1, dirtyMinY - 4);
        var bY1 = Math.min(subN - 2, dirtyMaxY + 4);
        var tmpH = new Float32Array(subN * subN);

        for (var pass = 0; pass < 2; pass++) {
          for (var py = bY0; py <= bY1; py++) {
            var rowOff = py * subN;
            for (var px = bX0; px <= bX1; px++) {
              var idx = rowOff + px;
              var center = subHeight[idx];
              var nL = subHeight[idx - 1], nR = subHeight[idx + 1];
              var nU = subHeight[idx - subN], nD = subHeight[idx + subN];
              var nUL = subHeight[idx - subN - 1], nUR = subHeight[idx - subN + 1];
              var nDL = subHeight[idx + subN - 1], nDR = subHeight[idx + subN + 1];
              if (center === 0 && nL === 0 && nR === 0 && nU === 0 && nD === 0 && nUL === 0 && nUR === 0 && nDL === 0 && nDR === 0) {
                tmpH[idx] = 0.0;
                continue;
              }
              var sum = center * 4 + (nL + nR + nU + nD) * 2 + (nUL + nUR + nDL + nDR);
              tmpH[idx] = sum * 0.0625;
            }
          }
          // Copy smoothed values back & maintain edge-bleed continuity along outer borders
          for (var py2 = bY0; py2 <= bY1; py2++) {
            var row2 = py2 * subN;
            for (var px2 = bX0; px2 <= bX1; px2++) {
              var idx2 = row2 + px2;
              var v2 = tmpH[idx2];
              subHeight[idx2] = v2 > 0.04 ? v2 : 0.0;
            }
          }
          if (bX0 === 1) {
            for (var ey = bY0; ey <= bY1; ey++) subHeight[ey * subN] = subHeight[ey * subN + 1];
          }
          if (bX1 === subN - 2) {
            for (var ey2 = bY0; ey2 <= bY1; ey2++) subHeight[ey2 * subN + subN - 1] = subHeight[ey2 * subN + subN - 2];
          }
          if (bY0 === 1) {
            for (var ex = bX0; ex <= bX1; ex++) subHeight[ex] = subHeight[subN + ex];
          }
          if (bY1 === subN - 2) {
            var lastRow = (subN - 1) * subN, prevRow = (subN - 2) * subN;
            for (var ex2 = bX0; ex2 <= bX1; ex2++) subHeight[lastRow + ex2] = subHeight[prevRow + ex2];
          }
        }

        // Populate coastField & coarse 300x300 grid strictly over dirty region
        var gX0 = Math.max(0, (bX0 - 1) >> 1);
        var gX1 = Math.min(N - 1, (bX1 + 2) >> 1);
        var gZ0 = Math.max(0, (bY0 - 1) >> 1);
        var gZ1 = Math.min(N - 1, (bY1 + 2) >> 1);
        for (var gz = gZ0; gz <= gZ1; gz++) {
          for (var gx = gX0; gx <= gX1; gx++) {
            var s00 = (gz * 2) * subN + (gx * 2);
            var h0 = subHeight[s00], h1 = subHeight[s00 + 1], h2 = subHeight[s00 + subN], h3 = subHeight[s00 + subN + 1];
            if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0) continue;
            var avg = (h0 + h1 + h2 + h3) * 0.25;
            var cIdx = gz * N + gx;
            if (avg >= 0.06) {
              heightMap[cIdx] = avg;
              landMask[cIdx] = 1;
              var owner = subOwner[s00];
              if (owner < 0) owner = subOwner[s00 + 1];
              if (owner < 0) owner = subOwner[s00 + subN];
              if (owner < 0) owner = subOwner[s00 + subN + 1];
              islandIdMap[cIdx] = owner >= 0 ? owner : 0;
            }
          }
        }
      }

      if (islands.length > 0 && !hasNorthSouthCorridor(landMask, N)) {
        carveStraitChannel(subHeight, N, Math.round(N * 0.26));
        carveStraitChannel(subHeight, N, Math.round(N * 0.50));
        carveStraitChannel(subHeight, N, Math.round(N * 0.74));
        for (var rz = 0; rz < N; rz++) {
          for (var rx = 0; rx < N; rx++) {
            var rs = (rz * 2) * subN + (rx * 2);
            var rAvg = (subHeight[rs] + subHeight[rs + 1] + subHeight[rs + subN] + subHeight[rs + subN + 1]) * 0.25;
            var rIdx = rz * N + rx;
            if (rAvg < 0.06) {
              heightMap[rIdx] = 0;
              landMask[rIdx] = 0;
              islandIdMap[rIdx] = -1;
            }
          }
        }
      }

      for (var si = 0; si < subN * subN; si++) {
        coastField[si] = subHeight[si] >= 0.06 ? 1 : 0;
      }

      // 3. Collect island cells, cliffs & coast masks
      for (var cz = 0; cz < N; cz++) {
        for (var cx = 0; cx < N; cx++) {
          var ci = cz * N + cx;
          var iid = islandIdMap[ci];
          if (iid >= 0 && islands[iid] && landMask[ci]) {
            var curIsl = islands[iid];
            var hC = heightMap[ci];
            var hL = cx > 0 ? heightMap[ci - 1] : 0;
            var hR = cx < N - 1 ? heightMap[ci + 1] : 0;
            var hU = cz > 0 ? heightMap[ci - N] : 0;
            var hD = cz < N - 1 ? heightMap[ci + N] : 0;
            var slope = Math.max(Math.abs(hC - hL), Math.abs(hC - hR), Math.abs(hC - hU), Math.abs(hC - hD));

            var cellObj = { x: cx, z: cz, h: hC, slope: slope };
            curIsl.cells.push(cellObj);
            if (cx < curIsl.bounds.minX) curIsl.bounds.minX = cx;
            if (cz < curIsl.bounds.minZ) curIsl.bounds.minZ = cz;
            if (cx > curIsl.bounds.maxX) curIsl.bounds.maxX = cx;
            if (cz > curIsl.bounds.maxZ) curIsl.bounds.maxZ = cz;

            if (slope >= BB.CLIFF_SLOPE) {
              cliffMask[ci] = 1;
              curIsl.cliffCells.push(cellObj);
            }
            var isCoast = (cx > 0 && !landMask[ci - 1]) || (cx < N - 1 && !landMask[ci + 1]) ||
                          (cz > 0 && !landMask[ci - N]) || (cz < N - 1 && !landMask[ci + N]);
            if (isCoast) curIsl.coastCells.push(cellObj);
          }
        }
      }

      var cleanIslands = [];
      for (var ri = 0; ri < islands.length; ri++) {
        var checkIsl = islands[ri];
        if (checkIsl.cells.length < 7) {
          for (var c = 0; c < checkIsl.cells.length; c++) {
            var clr = checkIsl.cells[c];
            var idxClr = clr.z * N + clr.x;
            heightMap[idxClr] = 0.0; landMask[idxClr] = 0; cliffMask[idxClr] = 0; islandIdMap[idxClr] = -1;
          }
        } else {
          checkIsl.id = cleanIslands.length;
          for (var u = 0; u < checkIsl.cells.length; u++) {
            islandIdMap[checkIsl.cells[u].z * N + checkIsl.cells[u].x] = checkIsl.id;
          }
          checkIsl.name = 'ISLAND ' + String(cleanIslands.length + 1).padStart(2, '0');
          cleanIslands.push(checkIsl);
        }
      }
      islands = cleanIslands;

      // 4. Populate Forests & Sparse Coastal Architecture (ZERO vehicles / ZERO roads)
      var totalHouses = 0, totalTrees = 0;
      for (var s = 0; s < islands.length; s++) {
        var is = islands[s];
        var usedCell = {};
        var flatCoast = is.coastCells.filter(function (c) { return c.h < 0.45 && c.slope < 0.24; });
        var gentleLand = is.cells.filter(function (c) { return c.h >= 0.12 && c.h <= 0.65 && c.slope < 0.22; });

        var houseQuota = is.cells.length < 24 ? 0 : (is.cells.length < 75 ? 1 : (is.cells.length < 180 ? 2 : 3));
        for (var hc = 0; hc < houseQuota && (flatCoast.length > 0 || gentleLand.length > 0); hc++) {
          var pool = (hc === 0 && flatCoast.length > 0) ? flatCoast : (gentleLand.length > 0 ? gentleLand : is.cells);
          var pickCell = pool[Math.floor(rng() * pool.length)];
          var hk = pickCell.z * N + pickCell.x;
          if (usedCell[hk]) continue;

          var tooClose = false;
          for (var eh = 0; eh < is.props.houses.length; eh++) {
            if (BB.dist(pickCell.x + 0.5, pickCell.z + 0.5, is.props.houses[eh].x, is.props.houses[eh].z) < 4.5) {
              tooClose = true; break;
            }
          }
          if (tooClose) continue;

          usedCell[hk] = 'HOUSE';
          var kind = (hc === 0) ? 'LIGHTHOUSE_COMPLEX' : (pickCell.h > 0.38 ? 'RADAR_BUNKER' : 'COASTAL_VILLA');
          is.props.houses.push({
            kind: kind,
            x: pickCell.x + 0.5,
            y: pickCell.h * BB.ELEV_SCALE,
            z: pickCell.z + 0.5,
            yaw: rng() * Math.PI * 2,
            scale: 1.05 + rng() * 0.25
          });
          totalHouses++;
        }

        var treeMul = is.archetype === 'FOREST' ? 1.55 : (is.archetype === 'MOUNTAIN' ? 0.90 : 1.15);
        var treeBudget = Math.min(240, Math.max(20, Math.floor(is.cells.length * treeMul)));
        for (var tc = 0; tc < treeBudget * 2 && is.props.trees.length < treeBudget; tc++) {
          var tCell = is.cells[Math.floor(rng() * is.cells.length)];
          if (tCell.slope > 0.28 || tCell.h > 0.92) continue;
          if (usedCell[tCell.z * N + tCell.x] === 'HOUSE') continue;
          var tKind = tCell.h > 0.42 ? 'PINE' : (rng() > 0.40 ? 'BROADLEAF' : 'COAST_SCRUB');
          is.props.trees.push({
            kind: tKind,
            x: tCell.x + 0.14 + rng() * 0.72,
            y: tCell.h * BB.ELEV_SCALE,
            z: tCell.z + 0.14 + rng() * 0.72,
            scale: 0.75 + rng() * 0.75,
            yaw: rng() * Math.PI * 2
          });
          totalTrees++;
        }
      }

      // 5. Organic Multi-Lobe Cloud Banks & Storms (smooth ellipsoid puffs, scaled by preset)
      var weatherGrid = new Uint8Array(N * N);
      var weatherZones = [];
      var fogCount = presetCfg.fogCount || 7;
      var stormCount = presetCfg.stormCount || 3;

      for (var wf = 0; wf < fogCount + stormCount; wf++) {
        var isStorm = wf >= fogCount;
        var wx = 28 + rng() * (N - 56);
        var wz = 32 + rng() * (N - 64);
        var wr = isStorm ? (16.0 + rng() * 10.0) : (20.0 + rng() * 14.0);
        var wObj = {
          id: 'WX-' + (wf + 1),
          type: isStorm ? BB.WEATHER.STORM : BB.WEATHER.FOG,
          cx: wx, cz: wz,
          rx: wr * (0.85 + rng() * 0.35),
          rz: wr * (0.85 + rng() * 0.35),
          rot: rng() * Math.PI,
          puffs: []
        };
        var puffCnt = isStorm ? 18 : 22;
        for (var pf = 0; pf < puffCnt; pf++) {
          var pa = (pf / puffCnt) * Math.PI * 2 + (rng() - 0.5) * 0.5;
          var pr = Math.sqrt(rng()) * wr * 0.65;
          wObj.puffs.push({
            x: wx + Math.cos(pa) * pr,
            y: isStorm ? (1.95 + rng() * 1.1) : (1.15 + rng() * 0.55),
            z: wz + Math.sin(pa) * pr,
            scaleX: (isStorm ? 5.6 : 6.4) + rng() * 3.8,
            scaleY: (isStorm ? 1.45 : 0.80) + rng() * 0.50,
            scaleZ: (isStorm ? 5.0 : 5.8) + rng() * 3.4
          });
        }
        weatherZones.push(wObj);

        var code = isStorm ? 2 : 1;
        var ccos = Math.cos(wObj.rot), ssin = Math.sin(wObj.rot);
        var maxSpan = Math.ceil(Math.max(wObj.rx, wObj.rz)) + 1;
        for (var dz2 = -maxSpan; dz2 <= maxSpan; dz2++) {
          for (var dx2 = -maxSpan; dx2 <= maxSpan; dx2++) {
            var gz2 = Math.round(wz + dz2), gx2 = Math.round(wx + dx2);
            if (gx2 < 0 || gx2 >= N || gz2 < 0 || gz2 >= N) continue;
            var lx2 = dx2 * ccos - dz2 * ssin, lz2 = dx2 * ssin + dz2 * ccos;
            if ((lx2 * lx2) / (wObj.rx * wObj.rx) + (lz2 * lz2) / (wObj.rz * wObj.rz) <= 1.0) {
              var wIdx = gz2 * N + gx2;
              if (code === 2 || weatherGrid[wIdx] === 0) weatherGrid[wIdx] = code;
            }
          }
        }
      }

      var deadlockKind = (presetCfg && presetCfg.deadlockKind) || 'SEA_BASIN';
      var deadlockZone = null;
      function makeSeaBasin() {
        var jx = (rng() - 0.5) * 32;
        var jz = (rng() - 0.5) * 24;
        var bRad = Math.round(44 + rng() * 5);
        var bx = BB.clamp(150 + jx, bRad + 12, N - bRad - 12);
        var bz = BB.clamp(150 + jz, 92, N - 92);
        return {
          kind: 'SEA_BASIN',
          shape: 'CIRCLE',
          x: bx,
          z: bz,
          radius: bRad,
          titleKey: 'dl_zone_sea',
          descKey: 'dl_goal_sea'
        };
      }
      if (deadlockKind === 'ISLAND_COAST' && islands && islands.length > 0) {
        var bestIsl = null, bestIslScore = -Infinity;
        for (var dli = 0; dli < islands.length; dli++) {
          var cand = islands[dli];
          if (!cand || !cand.cells || cand.cells.length < 16) continue;
          if (cand.cz < 78 || cand.cz > N - 78) continue;
          var islDist = Math.hypot(cand.cx - 150, cand.cz - 150);
          if (islDist > 105) continue;
          var islScore = cand.cells.length * 0.4 - islDist;
          if (islScore > bestIslScore) { bestIslScore = islScore; bestIsl = cand; }
        }
        if (bestIsl) {
          var cRad = BB.clamp(Math.round((bestIsl.radius || 14) + 28), 38, 56);
          var cxClamped = BB.clamp(bestIsl.cx, cRad + 8, N - cRad - 8);
          var czClamped = BB.clamp(bestIsl.cz, cRad + 8, N - cRad - 8);
          // Verify water exists inside the coastal ring so ships can hold it
          var hasRingWater = false;
          for (var angI = 0; angI < 12; angI++) {
            var rAng = (angI / 12) * Math.PI * 2;
            var rxTest = Math.floor(BB.clamp(cxClamped + Math.cos(rAng) * (cRad - 6), 1, N - 2));
            var rzTest = Math.floor(BB.clamp(czClamped + Math.sin(rAng) * (cRad - 6), 1, N - 2));
            if (landMask[rzTest * N + rxTest] === 0) { hasRingWater = true; break; }
          }
          if (hasRingWater) {
            deadlockZone = {
              kind: 'ISLAND_COAST',
              shape: 'CIRCLE',
              x: cxClamped,
              z: czClamped,
              radius: cRad,
              islandId: bestIsl.id !== undefined ? bestIsl.id : 0,
              islandName: bestIsl.name || 'CENTRAL ATOLL',
              titleKey: 'dl_zone_coastal',
              descKey: 'dl_goal_coastal'
            };
          }
        }
        if (!deadlockZone) deadlockZone = makeSeaBasin();
      } else if (deadlockKind === 'STRAIT_CORRIDOR') {
        var sxBase = BB.clamp(150 + (rng() - 0.5) * 18, 68, N - 68);
        var szBase = BB.clamp(150 + (rng() - 0.5) * 16, 86, N - 86);
        deadlockZone = {
          kind: 'STRAIT_CORRIDOR',
          shape: 'RECT',
          x: sxBase,
          z: szBase,
          halfW: 54,
          halfH: 34,
          radius: 54,
          titleKey: 'dl_zone_strait',
          descKey: 'dl_goal_strait'
        };
      } else {
        deadlockZone = makeSeaBasin();
      }

      return {
        seed: seed,
        presetId: pid,
        size: N,
        heightMap: heightMap,
        subHeight: subHeight,
        landMask: landMask,
        cliffMask: cliffMask,
        islandIdMap: islandIdMap,
        coastField: coastField,
        islands: islands,
        weatherGrid: weatherGrid,
        weatherZones: weatherZones,
        deadlockZone: deadlockZone,
        stats: {
          islands: islands.length,
          houses: totalHouses,
          trees: totalTrees,
          vehicles: 0,
          fogZones: fogCount,
          stormZones: stormCount
        }
      };
    },

    isLand: function (map, x, z) {
      var gx = Math.floor(x), gz = Math.floor(z);
      if (gx < 0 || gx >= BB.MAP_SIZE || gz < 0 || gz >= BB.MAP_SIZE) return false;
      return map.landMask[gz * BB.MAP_SIZE + gx] === 1;
    },

    getHeight: function (map, x, z) {
      if (map.subHeight) {
        var subN = BB.MAP_SIZE * 2;
        var sx = BB.clamp(Math.floor(x * 2), 0, subN - 1);
        var sz = BB.clamp(Math.floor(z * 2), 0, subN - 1);
        return map.subHeight[sz * subN + sx];
      }
      var gx = Math.floor(x), gz = Math.floor(z);
      if (gx < 0 || gx >= BB.MAP_SIZE || gz < 0 || gz >= BB.MAP_SIZE) return 0;
      return map.heightMap[gz * BB.MAP_SIZE + gx];
    },

    isCliff: function (map, x, z) {
      var gx = Math.floor(x), gz = Math.floor(z);
      if (gx < 0 || gx >= BB.MAP_SIZE || gz < 0 || gz >= BB.MAP_SIZE) return false;
      return map.cliffMask[gz * BB.MAP_SIZE + gx] === 1;
    },

    getWeatherAt: function (map, x, z) {
      var gx = BB.clamp(Math.floor(x), 0, BB.MAP_SIZE - 1);
      var gz = BB.clamp(Math.floor(z), 0, BB.MAP_SIZE - 1);
      var code = map.weatherGrid[gz * BB.MAP_SIZE + gx];
      if (code === 2) return BB.WEATHER.STORM;
      if (code === 1) return BB.WEATHER.FOG;
      return BB.WEATHER.CLEAR;
    },

    findNearestWaterTile: function (map, tx, tz) {
      var N = BB.MAP_SIZE;
      var sx = BB.clamp(Math.round(tx), 2, N - 3);
      var sz = BB.clamp(Math.round(tz), 2, N - 3);
      if (!map.landMask[sz * N + sx]) return { x: sx + 0.5, z: sz + 0.5 };
      for (var r = 1; r < 90; r++) {
        for (var dz = -r; dz <= r; dz++) {
          for (var dx = -r; dx <= r; dx++) {
            var nx = sx + dx, nz = sz + dz;
            if (nx < 2 || nx >= N - 2 || nz < 2 || nz >= N - 2) continue;
            if (!map.landMask[nz * N + nx]) return { x: nx + 0.5, z: nz + 0.5 };
          }
        }
      }
      return { x: N * 0.5 + 0.5, z: N - 30.5 };
    },

    checkLoS: function (map, x1, z1, x2, z2, blockHeight) {
      var bh = blockHeight !== undefined ? blockHeight : BB.LOS_BLOCK_HEIGHT;
      var dx = x2 - x1, dz = z2 - z1;
      var d = Math.hypot(dx, dz);
      if (d < 0.25) return { clear: true, hitX: x2, hitZ: z2, dist: d };
      var step = 0.55;
      var steps = Math.ceil(d / step);
      for (var i = 1; i <= steps; i++) {
        var t = Math.min(1, (i * step) / d);
        var px = x1 + dx * t;
        var pz = z1 + dz * t;
        if (px < 0 || px >= BB.MAP_SIZE || pz < 0 || pz >= BB.MAP_SIZE) {
          return { clear: false, hitX: BB.clamp(px, 0, BB.MAP_SIZE), hitZ: BB.clamp(pz, 0, BB.MAP_SIZE), dist: d * t, outOfBounds: true };
        }
        var h = BB.MapGenerator.getHeight(map, px, pz);
        if (h >= bh) {
          return { clear: false, hitX: px, hitZ: pz, dist: d * t, blockedHeight: h };
        }
      }
      return { clear: true, hitX: x2, hitZ: z2, dist: d };
    },

    computeOccludedRadarCone: function (map, ox, oz, headingRad, halfArcRad, maxRange, rayCount) {
      var rays = rayCount || 72;
      var pts = [];
      for (var i = 0; i <= rays; i++) {
        var frac = i / rays;
        var ang = headingRad - halfArcRad + frac * (halfArcRad * 2);
        var tx = ox + Math.cos(ang) * maxRange;
        var tz = oz + Math.sin(ang) * maxRange;
        var los = BB.MapGenerator.checkLoS(map, ox, oz, tx, tz, BB.LOS_BLOCK_HEIGHT);
        pts.push({
          ang: ang,
          x: BB.clamp(los.hitX, 0.2, BB.MAP_SIZE - 0.2),
          z: BB.clamp(los.hitZ, 0.2, BB.MAP_SIZE - 0.2),
          blocked: !los.clear && !los.outOfBounds,
          dist: los.dist
        });
      }
      return pts;
    },

    // Helper: 2D point-to-segment distance for mine hazard avoidance
    _distPointToSeg: function (px, pz, ax, az, bx, bz) {
      var abx = bx - ax, abz = bz - az;
      var len2 = abx * abx + abz * abz;
      if (len2 < 1e-8) return Math.hypot(px - ax, pz - az);
      var t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
      return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
    },

    // Build safe-radius records for charted enemy mines, shrinking effR gracefully if ship starts inside baseSafe
    _prepareAvoidMines: function (sx, sz, avoidMines) {
      if (!avoidMines || avoidMines.length === 0) return null;
      var out = [];
      for (var i = 0; i < avoidMines.length; i++) {
        var mn = avoidMines[i];
        if (!mn) continue;
        var baseSafe = (mn.triggerRadius || 4.5) + 1.2;
        var startDist = Math.hypot(sx - mn.x, sz - mn.z);
        var effR = startDist <= baseSafe ? Math.max(0, startDist - 0.15) : baseSafe;
        if (effR <= 0.25) continue;
        out.push({ x: mn.x, z: mn.z, effR: effR, effR2: effR * effR });
      }
      return out.length > 0 ? out : null;
    },

    _pointBlockedByMines: function (x, z, preparedMines) {
      if (!preparedMines) return false;
      for (var i = 0; i < preparedMines.length; i++) {
        var m = preparedMines[i];
        var dx = x - m.x, dz = z - m.z;
        if (dx * dx + dz * dz <= m.effR2) return true;
      }
      return false;
    },

    _lineMineClear: function (ax, az, bx, bz, preparedMines) {
      if (!preparedMines) return true;
      for (var i = 0; i < preparedMines.length; i++) {
        var m = preparedMines[i];
        if (BB.MapGenerator._distPointToSeg(m.x, m.z, ax, az, bx, bz) <= m.effR) return false;
      }
      return true;
    },

    // Helper: fast line water-clearance check (also checks charted enemy mines when supplied)
    _lineWaterClear: function (map, ax, az, bx, bz, preparedMines) {
      var steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) * 2.2));
      for (var i = 1; i < steps; i++) {
        var t = i / steps;
        if (BB.MapGenerator.isLand(map, ax + (bx - ax) * t, az + (bz - az) * t)) return false;
      }
      if (preparedMines && !BB.MapGenerator._lineMineClear(ax, az, bx, bz, preparedMines)) return false;
      return true;
    },

    // Clamp a smoothed polyline strictly so total arc length <= maxLen
    _clampPolylineLength: function (pts, maxLen) {
      if (!pts || pts.length < 2) return { path: pts || [], dist: 0 };
      var out = [{ x: pts[0].x, z: pts[0].z }];
      var acc = 0;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        var seg = Math.hypot(b.x - a.x, b.z - a.z);
        if (seg < 1e-5) continue;
        if (acc + seg <= maxLen) {
          out.push({ x: b.x, z: b.z });
          acc += seg;
        } else {
          var rem = maxLen - acc;
          if (rem > 0.05) {
            var frac = rem / seg;
            out.push({ x: a.x + (b.x - a.x) * frac, z: a.z + (b.z - a.z) * frac });
            acc += rem;
          }
          break;
        }
      }
      return { path: out, dist: acc };
    },

    // Always finds the closest reachable water point within maxDist toward (tx, tz) — fast straight-line bypass + bounded A*!
    findClampedWaterPath: function (map, sx, sz, tx, tz, maxDist, avoidMines) {
      var N = BB.MAP_SIZE;
      var limit = Math.max(1.0, maxDist || 50);
      var rawTx = BB.clamp(tx, 1.5, N - 1.5);
      var rawTz = BB.clamp(tz, 1.5, N - 1.5);
      var preparedMines = BB.MapGenerator._prepareAvoidMines(sx, sz, avoidMines);
      var dx = rawTx - sx, dz = rawTz - sz;
      var d = Math.hypot(dx, dz);
      if (d < 0.25) {
        return { path: [{ x: sx, z: sz }], dist: 0, clamped: false, targetX: rawTx, targetZ: rawTz };
      }

      // Fast path 1: direct open water inside range (< 0.05 ms!)
      if (d <= limit && !BB.MapGenerator.isLand(map, rawTx, rawTz) &&
          !BB.MapGenerator._pointBlockedByMines(rawTx, rawTz, preparedMines) &&
          BB.MapGenerator._lineWaterClear(map, sx, sz, rawTx, rawTz, preparedMines)) {
        return {
          path: [{ x: sx, z: sz }, { x: rawTx, z: rawTz }],
          dist: d,
          clamped: false,
          targetX: rawTx,
          targetZ: rawTz
        };
      }

      // Fast path 2: straight ray clamped to maxDist across open water (< 0.05 ms!)
      if (d > limit) {
        var rx = BB.clamp(sx + (dx / d) * limit, 1.5, N - 1.5);
        var rz = BB.clamp(sz + (dz / d) * limit, 1.5, N - 1.5);
        if (!BB.MapGenerator.isLand(map, rx, rz) &&
            !BB.MapGenerator._pointBlockedByMines(rx, rz, preparedMines) &&
            BB.MapGenerator._lineWaterClear(map, sx, sz, rx, rz, preparedMines)) {
          return {
            path: [{ x: sx, z: sz }, { x: rx, z: rz }],
            dist: Math.hypot(rx - sx, rz - sz),
            clamped: true,
            targetX: rawTx,
            targetZ: rawTz
          };
        }
      }

      // Bounded A* around islands & charted enemy mines: track best visited node strictly inside gScore <= limit minimizing dist to (rawTx, rawTz)
      var startX = BB.clamp(Math.floor(sx), 1, N - 2);
      var startZ = BB.clamp(Math.floor(sz), 1, N - 2);
      var goalRayX = d > limit ? BB.clamp(sx + (dx / d) * limit, 1.5, N - 1.5) : rawTx;
      var goalRayZ = d > limit ? BB.clamp(sz + (dz / d) * limit, 1.5, N - 1.5) : rawTz;
      var goalWater = BB.MapGenerator.isLand(map, goalRayX, goalRayZ)
        ? BB.MapGenerator.findNearestWaterTile(map, goalRayX, goalRayZ)
        : { x: goalRayX, z: goalRayZ };
      if (preparedMines) {
        for (var gm = 0; gm < preparedMines.length; gm++) {
          var gMine = preparedMines[gm];
          var gdx = goalWater.x - gMine.x;
          var gdz = goalWater.z - gMine.z;
          var gd = Math.hypot(gdx, gdz);
          if (gd <= gMine.effR + 0.5) {
            var dirX, dirZ;
            if (gd < 0.05) {
              var sdx = sx - gMine.x, sdz = sz - gMine.z;
              var sd = Math.hypot(sdx, sdz) || 1.0;
              dirX = sdx / sd; dirZ = sdz / sd;
            } else {
              dirX = gdx / gd; dirZ = gdz / gd;
            }
            var pushX = BB.clamp(gMine.x + dirX * (gMine.effR + 1.1), 1.5, N - 1.5);
            var pushZ = BB.clamp(gMine.z + dirZ * (gMine.effR + 1.1), 1.5, N - 1.5);
            if (!BB.MapGenerator.isLand(map, pushX, pushZ)) {
              goalWater = { x: pushX, z: pushZ };
            }
          }
        }
      }
      var goalX = BB.clamp(Math.floor(goalWater.x), 1, N - 2);
      var goalZ = BB.clamp(Math.floor(goalWater.z), 1, N - 2);

      var total = N * N;
      var gScore = new Float32Array(total);
      gScore.fill(1e9);
      var parent = new Int32Array(total);
      parent.fill(-1);
      var closed = new Uint8Array(total);

      var sIdx = startZ * N + startX;
      var gIdx = goalZ * N + goalX;
      gScore[sIdx] = 0;

      var heapIdx = [];
      var heapF = [];
      function pushHeap(idx, f) {
        heapIdx.push(idx);
        heapF.push(f);
        var i = heapIdx.length - 1;
        while (i > 0) {
          var p = (i - 1) >> 1;
          if (heapF[p] <= heapF[i]) break;
          var ti = heapIdx[p]; heapIdx[p] = heapIdx[i]; heapIdx[i] = ti;
          var tf = heapF[p]; heapF[p] = heapF[i]; heapF[i] = tf;
          i = p;
        }
      }
      function popHeap() {
        var top = heapIdx[0];
        var lastI = heapIdx.pop(), lastF = heapF.pop();
        if (heapIdx.length > 0) {
          heapIdx[0] = lastI; heapF[0] = lastF;
          var n = heapIdx.length, i = 0;
          while (true) {
            var l = 2 * i + 1, r = 2 * i + 2, best = i;
            if (l < n && heapF[l] < heapF[best]) best = l;
            if (r < n && heapF[r] < heapF[best]) best = r;
            if (best === i) break;
            var ti = heapIdx[i]; heapIdx[i] = heapIdx[best]; heapIdx[best] = ti;
            var tf = heapF[i]; heapF[i] = heapF[best]; heapF[best] = tf;
            i = best;
          }
        }
        return top;
      }

      pushHeap(sIdx, Math.hypot(goalX - startX, goalZ - startZ));
      var dirs = [
        [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
        [1, 1, 1.4142], [-1, 1, 1.4142], [1, -1, 1.4142], [-1, -1, 1.4142]
      ];
      var found = false, iter = 0;
      var bestNearIdx = sIdx;
      var bestNearDist = Math.hypot(rawTx - (startX + 0.5), rawTz - (startZ + 0.5));
      var searchCap = limit * 1.10;

      while (heapIdx.length > 0 && iter < 45000) {
        iter++;
        var cur = popHeap();
        if (cur === gIdx) { found = true; break; }
        if (closed[cur]) continue;
        closed[cur] = 1;
        var cx = cur % N, cz = (cur - cx) / N, curG = gScore[cur];

        if (curG <= limit + 0.5) {
          var distToRaw = Math.hypot(rawTx - (cx + 0.5), rawTz - (cz + 0.5));
          if (distToRaw < bestNearDist) {
            bestNearDist = distToRaw;
            bestNearIdx = cur;
          }
        }

        for (var dIdx = 0; dIdx < 8; dIdx++) {
          var nx = cx + dirs[dIdx][0], nz = cz + dirs[dIdx][1];
          if (nx < 1 || nx >= N - 1 || nz < 1 || nz >= N - 1) continue;
          var nIdx = nz * N + nx;
          if (closed[nIdx] || map.landMask[nIdx]) continue;
          if (dIdx >= 4 && (map.landMask[cz * N + nx] || map.landMask[nz * N + cx])) continue;
          if (preparedMines) {
            if (BB.MapGenerator._pointBlockedByMines(nx + 0.5, nz + 0.5, preparedMines)) continue;
            if (dIdx >= 4 && (BB.MapGenerator._pointBlockedByMines(nx + 0.5, cz + 0.5, preparedMines) ||
                              BB.MapGenerator._pointBlockedByMines(cx + 0.5, nz + 0.5, preparedMines))) continue;
          }
          var adjCoast = (map.landMask[nIdx - 1] || map.landMask[nIdx + 1] || map.landMask[nIdx - N] || map.landMask[nIdx + N]) ? 0.18 : 0.0;
          var tentG = curG + dirs[dIdx][2] + adjCoast;
          if (tentG > searchCap) continue;
          if (tentG < gScore[nIdx]) {
            gScore[nIdx] = tentG;
            parent[nIdx] = cur;
            pushHeap(nIdx, tentG + Math.hypot(goalX - nx, goalZ - nz));
          }
        }
      }

      var endIdx = (found && gScore[gIdx] <= limit + 0.5) ? gIdx : bestNearIdx;
      if (endIdx === sIdx) {
        return { path: [{ x: sx, z: sz }], dist: 0, clamped: true, targetX: rawTx, targetZ: rawTz };
      }

      var raw = [], p = endIdx;
      while (p !== -1) {
        var px = p % N, pz = (p - px) / N;
        raw.push({ x: px + 0.5, z: pz + 0.5 });
        if (p === sIdx) break;
        p = parent[p];
      }
      raw.reverse();
      raw[0] = { x: sx, z: sz };
      if (endIdx === gIdx && d <= limit && !BB.MapGenerator.isLand(map, rawTx, rawTz) &&
          !BB.MapGenerator._pointBlockedByMines(rawTx, rawTz, preparedMines)) {
        raw[raw.length - 1] = { x: rawTx, z: rawTz };
      }

      var smooth = [raw[0]];
      var anchor = 0;
      while (anchor < raw.length - 1) {
        var farthest = anchor + 1;
        for (var j = raw.length - 1; j > anchor + 1; j--) {
          if (BB.MapGenerator._lineWaterClear(map, raw[anchor].x, raw[anchor].z, raw[j].x, raw[j].z, preparedMines)) {
            farthest = j;
            break;
          }
        }
        smooth.push(raw[farthest]);
        anchor = farthest;
      }

      var clampedRes = BB.MapGenerator._clampPolylineLength(smooth, limit);
      var endPt = clampedRes.path[clampedRes.path.length - 1];
      // Ensure endpoint is safely in water
      if (BB.MapGenerator.isLand(map, endPt.x, endPt.z)) {
        var safe = BB.MapGenerator.findNearestWaterTile(map, endPt.x, endPt.z);
        clampedRes.path[clampedRes.path.length - 1] = safe;
      }
      var finalEnd = clampedRes.path[clampedRes.path.length - 1];
      return {
        path: clampedRes.path,
        dist: clampedRes.dist,
        clamped: BB.dist(finalEnd.x, finalEnd.z, rawTx, rawTz) > 1.35,
        targetX: rawTx,
        targetZ: rawTz
      };
    },

    findWaterPath: function (map, sx, sz, tx, tz, maxDist, avoidMines) {
      var res = BB.MapGenerator.findClampedWaterPath(map, sx, sz, tx, tz, maxDist, avoidMines);
      if (!res || !res.path || res.path.length < 2) return null;
      return res.path;
    },

    isPointInDeadlockZone: function (zone, x, z) {
      if (!zone) return false;
      if (zone.shape === 'RECT') {
        return Math.abs(x - zone.x) <= zone.halfW && Math.abs(z - zone.z) <= zone.halfH;
      }
      return Math.hypot(x - zone.x, z - zone.z) <= (zone.radius || 44);
    }
  };
})(window.BB = window.BB || {});
