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

  function carveStraitChannel(heightMap, landMask, islandIdMap, coastField, N, straitX) {
    var subN = N * 2;
    for (var z = 28; z <= N - 28; z++) {
      var cx = Math.round(straitX + Math.sin(z * 0.11) * 3.5);
      for (var dx = -3; dx <= 3; dx++) {
        var wx = BB.clamp(cx + dx, 2, N - 3);
        var idx = z * N + wx;
        heightMap[idx] = 0.0;
        landMask[idx] = 0;
        islandIdMap[idx] = -1;
        for (var sy = 0; sy < 2; sy++) {
          for (var sx = 0; sx < 2; sx++) {
            coastField[(z * 2 + sy) * subN + (wx * 2 + sx)] = 0;
          }
        }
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
    var warp = 1.0 + h[2] * Math.cos(2 * ang + h[0]) + h[3] * Math.sin(3 * ang + h[1]) + 0.08 * Math.cos(5 * ang + h[0] * 1.7);
    var macroN = noise(wx * 0.16 + isl.id * 2.1, wz * 0.16 + isl.id * 1.3);
    var microN = noise(wx * 0.42 + 7.1, wz * 0.42 + 3.9);
    var effR = isl.radius * warp * (0.82 + macroN * 0.36 + microN * 0.14);
    if (rDist >= effR) return 0.0;

    var norm = 1.0 - rDist / effR;
    // Dramatic cliff sides facing biased azimuth: steep rise right near edge on seaward cliffs
    var cliffBias = Math.max(0, Math.cos(ang - isl.cliffAngle));
    var profile = cliffBias > 0.25
      ? Math.pow(norm, 0.42) // Steep rocky sea cliff
      : Math.pow(norm, 0.88); // Gentle cove/beach taper

    var ridge = Math.abs(noise(wx * 0.28 + isl.id * 4.0, wz * 0.28) - 0.5) * 0.36;
    return Math.min(1.0, profile * isl.peakHeight + ridge * norm);
  }

  BB.MapGenerator = {
    generateMap: function (seedStr) {
      var seed = String(seedStr || BB.randomSeedCode()).toUpperCase();
      var rng = BB.createRNG(seed);
      var N = BB.MAP_SIZE; // 160
      var subN = N * 2;    // 320 high-res coastline super-sampling
      var heightMap = new Float32Array(N * N);
      var landMask = new Uint8Array(N * N);
      var cliffMask = new Uint8Array(N * N);
      var islandIdMap = new Int16Array(N * N);
      islandIdMap.fill(-1);
      var coastField = new Uint8Array(subN * subN);

      var noise = makeValueNoise2D(rng, 32);
      var islands = [];
      var targetCount = 14 + Math.floor(rng() * 5); // 14..18 varied archipelago islands

      // 1. Place archipelago seeds in central theater (z: 36..124, x: 10..150), keeping South & North zones wide open
      var attempts = 0;
      while (islands.length < targetCount && attempts < 360) {
        attempts++;
        var rx = 11 + rng() * 138;
        var rz = 38 + rng() * 84;
        var baseR = (islands.length < 4) ? (10.0 + rng() * 5.2) : (4.2 + rng() * 6.5);
        var ok = true;
        for (var k = 0; k < islands.length; k++) {
          var other = islands[k];
          if (BB.dist(rx, rz, other.cx, other.cz) < (baseR + other.radius + 5.6)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          islands.push({
            id: islands.length,
            cx: rx,
            cz: rz,
            radius: baseR,
            aspect: 0.68 + rng() * 0.64,
            rot: rng() * Math.PI,
            cliffAngle: rng() * Math.PI * 2,
            peakHeight: 0.56 + rng() * 0.44,
            harmonics: [rng() * Math.PI * 2, rng() * Math.PI * 2, 0.16 + rng() * 0.15, 0.11 + rng() * 0.11],
            name: 'ISL-' + String(islands.length + 1).padStart(2, '0'),
            cells: [],
            coastCells: [],
            cliffCells: [],
            props: { houses: [], trees: [], roads: [], vehicles: [] }, // Strictly ZERO vehicles/roads
            bounds: { minX: N, minZ: N, maxX: 0, maxZ: 0 }
          });
        }
      }

      // 2. Rasterize continuous elevation onto 160x160 grid AND 320x320 sub-sampled coastline mask
      for (var ii = 0; ii < islands.length; ii++) {
        var isl = islands[ii];
        var padR = Math.ceil(isl.radius * 1.65) + 1;
        var x0 = Math.max(4, Math.floor(isl.cx - padR));
        var x1 = Math.min(N - 5, Math.ceil(isl.cx + padR));
        var z0 = Math.max(34, Math.floor(isl.cz - padR));
        var z1 = Math.min(N - 35, Math.ceil(isl.cz + padR));

        for (var z = z0; z <= z1; z++) {
          for (var x = x0; x <= x1; x++) {
            var elev = sampleIslandHeight(isl, x + 0.5, z + 0.5, noise);
            var idx = z * N + x;
            if (elev > 0.07 && elev > heightMap[idx]) {
              heightMap[idx] = elev;
              landMask[idx] = 1;
              islandIdMap[idx] = ii;
            }
          }
        }

        // Sub-sampled 320x320 coastline mask strictly within this island's bounding box
        var sx0 = x0 * 2, sx1 = Math.min(subN - 2, (x1 + 1) * 2);
        var sz0 = z0 * 2, sz1 = Math.min(subN - 2, (z1 + 1) * 2);
        for (var sz = sz0; sz <= sz1; sz++) {
          for (var sx = sx0; sx <= sx1; sx++) {
            var sElev = sampleIslandHeight(isl, sx * 0.5 + 0.25, sz * 0.5 + 0.25, noise);
            if (sElev > 0.07) {
              coastField[sz * subN + sx] = 1;
            }
          }
        }
      }

      if (!hasNorthSouthCorridor(landMask, N)) {
        carveStraitChannel(heightMap, landMask, islandIdMap, coastField, N, 42);
        carveStraitChannel(heightMap, landMask, islandIdMap, coastField, N, 80);
        carveStraitChannel(heightMap, landMask, islandIdMap, coastField, N, 118);
      }

      // 3. Collect island cell lists, coastal cells & steep Cliff Escarpments
      for (var cz = 0; cz < N; cz++) {
        for (var cx = 0; cx < N; cx++) {
          var cIdx = cz * N + cx;
          var iid = islandIdMap[cIdx];
          if (iid >= 0 && landMask[cIdx]) {
            var curIsl = islands[iid];
            var hC = heightMap[cIdx];
            var hL = cx > 0 ? heightMap[cIdx - 1] : 0;
            var hR = cx < N - 1 ? heightMap[cIdx + 1] : 0;
            var hU = cz > 0 ? heightMap[cIdx - N] : 0;
            var hD = cz < N - 1 ? heightMap[cIdx + N] : 0;
            var slope = Math.max(Math.abs(hC - hL), Math.abs(hC - hR), Math.abs(hC - hU), Math.abs(hC - hD));

            var cellObj = { x: cx, z: cz, h: hC, slope: slope };
            curIsl.cells.push(cellObj);
            if (cx < curIsl.bounds.minX) curIsl.bounds.minX = cx;
            if (cz < curIsl.bounds.minZ) curIsl.bounds.minZ = cz;
            if (cx > curIsl.bounds.maxX) curIsl.bounds.maxX = cx;
            if (cz > curIsl.bounds.maxZ) curIsl.bounds.maxZ = cz;

            if (slope >= BB.CLIFF_SLOPE) {
              cliffMask[cIdx] = 1;
              curIsl.cliffCells.push(cellObj);
            }

            var isCoast = (cx > 0 && !landMask[cIdx - 1]) || (cx < N - 1 && !landMask[cIdx + 1]) ||
                          (cz > 0 && !landMask[cIdx - N]) || (cz < N - 1 && !landMask[cIdx + N]);
            if (isCoast) {
              curIsl.coastCells.push(cellObj);
            }
          }
        }
      }

      // Remove micro-slivers < 7 cells
      var cleanIslands = [];
      for (var ri = 0; ri < islands.length; ri++) {
        var checkIsl = islands[ri];
        if (checkIsl.cells.length < 7) {
          for (var c = 0; c < checkIsl.cells.length; c++) {
            var clr = checkIsl.cells[c];
            var ci = clr.z * N + clr.x;
            heightMap[ci] = 0.0;
            landMask[ci] = 0;
            cliffMask[ci] = 0;
            islandIdMap[ci] = -1;
          }
        } else {
          checkIsl.id = cleanIslands.length;
          for (var u = 0; u < checkIsl.cells.length; u++) {
            var uc = checkIsl.cells[u];
            islandIdMap[uc.z * N + uc.x] = checkIsl.id;
          }
          checkIsl.name = 'ISL-' + String(cleanIslands.length + 1).padStart(2, '0');
          cleanIslands.push(checkIsl);
        }
      }
      islands = cleanIslands;

      // 4. Populate Natural Island Details: Dense Forests + Sparse High-Detail Landmarks (ZERO Vehicles)
      var totalHouses = 0, totalTrees = 0;
      for (var s = 0; s < islands.length; s++) {
        var is = islands[s];
        var usedCell = {};
        var flatCoast = is.coastCells.filter(function (c) { return c.h < 0.45 && c.slope < 0.24; });
        var gentleLand = is.cells.filter(function (c) { return c.h >= 0.12 && c.h <= 0.60 && c.slope < 0.20; });

        // Sparse detailed structures: 0 on tiny islets, 1..3 on medium/large islands
        var houseQuota = is.cells.length < 24 ? 0 : (is.cells.length < 75 ? 1 : (is.cells.length < 150 ? 2 : 3));
        for (var hc = 0; hc < houseQuota && (flatCoast.length > 0 || gentleLand.length > 0); hc++) {
          var pool = (hc === 0 && flatCoast.length > 0) ? flatCoast : (gentleLand.length > 0 ? gentleLand : is.cells);
          var pickCell = pool[Math.floor(rng() * pool.length)];
          var hk = pickCell.z * N + pickCell.x;
          if (usedCell[hk]) continue;

          // Ensure sparse spacing (>= 4 units between houses on same island)
          var tooClose = false;
          for (var eh = 0; eh < is.props.houses.length; eh++) {
            if (BB.dist(pickCell.x + 0.5, pickCell.z + 0.5, is.props.houses[eh].x, is.props.houses[eh].z) < 4.0) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;

          usedCell[hk] = 'HOUSE';
          var kind = (hc === 0) ? 'LIGHTHOUSE_COMPLEX' : (pickCell.h > 0.36 ? 'RADAR_BUNKER' : 'COASTAL_VILLA');
          is.props.houses.push({
            kind: kind,
            x: pickCell.x + 0.5,
            y: pickCell.h * 3.1,
            z: pickCell.z + 0.5,
            yaw: rng() * Math.PI * 2,
            scale: 1.05 + rng() * 0.25
          });
          totalHouses++;
        }

        // Lush DENSE Multi-Type Forests across non-cliff terrain
        var treeBudget = Math.min(135, Math.max(18, Math.floor(is.cells.length * 1.15)));
        for (var tc = 0; tc < treeBudget * 2 && is.props.trees.length < treeBudget; tc++) {
          var tCell = is.cells[Math.floor(rng() * is.cells.length)];
          if (tCell.slope > 0.26 || tCell.h > 0.86) continue;
          if (usedCell[tCell.z * N + tCell.x] === 'HOUSE') continue;
          var tKind = tCell.h > 0.38 ? 'PINE' : (rng() > 0.42 ? 'BROADLEAF' : 'COAST_SCRUB');
          is.props.trees.push({
            kind: tKind,
            x: tCell.x + 0.14 + rng() * 0.72,
            y: tCell.h * 3.1,
            z: tCell.z + 0.14 + rng() * 0.72,
            scale: 0.75 + rng() * 0.72,
            yaw: rng() * Math.PI * 2
          });
          totalTrees++;
        }
      }

      // 5. Zonal Weather across 160x160 Ocean (FOG banks & STORM squalls)
      var weatherGrid = new Uint8Array(N * N); // 0=CLEAR, 1=FOG, 2=STORM
      var weatherZones = [];
      var fogCount = 6 + Math.floor(rng() * 4);   // 6..9 dense fog banks
      var stormCount = 3 + Math.floor(rng() * 2); // 3..4 storm squalls

      for (var wf = 0; wf < fogCount + stormCount; wf++) {
        var isStorm = wf >= fogCount;
        var wx = 16 + rng() * 128;
        var wz = 18 + rng() * 124;
        var wr = isStorm ? (8.0 + rng() * 5.0) : (10.0 + rng() * 7.0);
        var wObj = {
          id: 'WX-' + (wf + 1),
          type: isStorm ? BB.WEATHER.STORM : BB.WEATHER.FOG,
          cx: wx, cz: wz,
          rx: wr * (0.85 + rng() * 0.35),
          rz: wr * (0.85 + rng() * 0.35),
          rot: rng() * Math.PI,
          puffs: []
        };
        var puffCnt = isStorm ? 7 : 10;
        for (var pf = 0; pf < puffCnt; pf++) {
          var pa = rng() * Math.PI * 2;
          var pr = rng() * wr * 0.56;
          wObj.puffs.push({
            x: wx + Math.cos(pa) * pr,
            y: isStorm ? (1.20 + rng() * 0.70) : (0.55 + rng() * 0.35),
            z: wz + Math.sin(pa) * pr,
            scaleX: (isStorm ? 2.4 : 2.8) + rng() * 1.8,
            scaleY: (isStorm ? 1.15 : 0.48) + rng() * 0.40,
            scaleZ: (isStorm ? 2.1 : 2.5) + rng() * 1.5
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

      return {
        seed: seed,
        size: N,
        heightMap: heightMap,
        landMask: landMask,
        cliffMask: cliffMask,
        islandIdMap: islandIdMap,
        coastField: coastField,
        islands: islands,
        weatherGrid: weatherGrid,
        weatherZones: weatherZones,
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
      for (var r = 1; r < 24; r++) {
        for (var dz = -r; dz <= r; dz++) {
          for (var dx = -r; dx <= r; dx++) {
            var nx = sx + dx, nz = sz + dz;
            if (nx < 2 || nx >= N - 2 || nz < 2 || nz >= N - 2) continue;
            if (!map.landMask[nz * N + nx]) return { x: nx + 0.5, z: nz + 0.5 };
          }
        }
      }
      return { x: 80.5, z: 142.5 };
    },

    checkLoS: function (map, x1, z1, x2, z2, blockHeight) {
      var bh = blockHeight !== undefined ? blockHeight : BB.LOS_BLOCK_HEIGHT;
      var dx = x2 - x1, dz = z2 - z1;
      var d = Math.hypot(dx, dz);
      if (d < 0.25) return { clear: true, hitX: x2, hitZ: z2, dist: d };
      var step = 0.45;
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

    findWaterPath: function (map, sx, sz, tx, tz, maxDist) {
      var N = BB.MAP_SIZE;
      var startX = BB.clamp(Math.floor(sx), 1, N - 2);
      var startZ = BB.clamp(Math.floor(sz), 1, N - 2);
      var goalX = BB.clamp(Math.floor(tx), 1, N - 2);
      var goalZ = BB.clamp(Math.floor(tz), 1, N - 2);
      if (map.landMask[goalZ * N + goalX]) return null;
      if (startX === goalX && startZ === goalZ) return [{ x: sx, z: sz }, { x: tx, z: tz }];

      var cap = (maxDist || 180) * 1.45;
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

      while (heapIdx.length > 0 && iter < 28000) {
        iter++;
        var cur = popHeap();
        if (cur === gIdx) { found = true; break; }
        if (closed[cur]) continue;
        closed[cur] = 1;
        var cx = cur % N, cz = (cur - cx) / N, curG = gScore[cur];

        for (var d = 0; d < 8; d++) {
          var nx = cx + dirs[d][0], nz = cz + dirs[d][1];
          if (nx < 1 || nx >= N - 1 || nz < 1 || nz >= N - 1) continue;
          var nIdx = nz * N + nx;
          if (closed[nIdx] || map.landMask[nIdx]) continue;
          if (d >= 4 && (map.landMask[cz * N + nx] || map.landMask[nz * N + cx])) continue;
          var adjCoast = (map.landMask[nIdx - 1] || map.landMask[nIdx + 1] || map.landMask[nIdx - N] || map.landMask[nIdx + N]) ? 0.30 : 0.0;
          var tentG = curG + dirs[d][2] + adjCoast;
          if (tentG > cap) continue;
          if (tentG < gScore[nIdx]) {
            gScore[nIdx] = tentG;
            parent[nIdx] = cur;
            pushHeap(nIdx, tentG + Math.hypot(goalX - nx, goalZ - nz));
          }
        }
      }
      if (!found) return null;

      var raw = [], p = gIdx;
      while (p !== -1) {
        var px = p % N, pz = (p - px) / N;
        raw.push({ x: px + 0.5, z: pz + 0.5 });
        if (p === sIdx) break;
        p = parent[p];
      }
      raw.reverse();
      raw[0] = { x: sx, z: sz };
      raw[raw.length - 1] = { x: BB.clamp(tx, 1.5, N - 1.5), z: BB.clamp(tz, 1.5, N - 1.5) };

      function lineWaterClear(a, b) {
        var steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2.5);
        for (var i = 1; i < steps; i++) {
          var t = i / steps;
          if (BB.MapGenerator.isLand(map, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
        }
        return true;
      }

      var smooth = [raw[0]];
      var anchor = 0;
      while (anchor < raw.length - 1) {
        var farthest = anchor + 1;
        for (var j = raw.length - 1; j > anchor + 1; j--) {
          if (lineWaterClear(raw[anchor], raw[j])) { farthest = j; break; }
        }
        smooth.push(raw[farthest]);
        anchor = farthest;
      }
      return smooth;
    }
  };
})(window.BB = window.BB || {});
