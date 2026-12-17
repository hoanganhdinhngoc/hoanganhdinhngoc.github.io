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
      var n00 = g[y0 * gridSize + x0];
      var n10 = g[y0 * gridSize + x1];
      var n01 = g[y1 * gridSize + x0];
      var n11 = g[y1 * gridSize + x1];
      return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
    };
  }

  function hasNorthSouthCorridor(landMask, N) {
    var visited = new Uint8Array(N * N);
    var qx = new Int16Array(N * N);
    var qz = new Int16Array(N * N);
    var head = 0, tail = 0;
    for (var x = 4; x < N - 4; x++) {
      var idx = 6 * N + x;
      if (!landMask[idx]) {
        visited[idx] = 1;
        qx[tail] = x;
        qz[tail] = 6;
        tail++;
      }
    }
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      var cx = qx[head], cz = qz[head];
      head++;
      if (cz >= 93) return true;
      for (var d = 0; d < 4; d++) {
        var nx = cx + dirs[d][0];
        var nz = cz + dirs[d][1];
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

  function carveStraitChannel(heightMap, landMask, islandIdMap, N, straitX) {
    for (var z = 14; z <= 86; z++) {
      var cx = Math.round(straitX + Math.sin(z * 0.14) * 2.5);
      for (var dx = -2; dx <= 2; dx++) {
        var wx = BB.clamp(cx + dx, 2, N - 3);
        var idx = z * N + wx;
        heightMap[idx] = 0.0;
        landMask[idx] = 0;
        islandIdMap[idx] = -1;
      }
    }
  }

  BB.MapGenerator = {
    generateMap: function (seedStr) {
      var seed = String(seedStr || BB.randomSeedCode()).toUpperCase();
      var rng = BB.createRNG(seed);
      var N = BB.MAP_SIZE; // 100
      var heightMap = new Float32Array(N * N);
      var landMask = new Uint8Array(N * N);
      var islandIdMap = new Int16Array(N * N);
      islandIdMap.fill(-1);

      var noise = makeValueNoise2D(rng, 24);
      var islands = [];
      var targetCount = 11 + Math.floor(rng() * 4); // 11..14 islands

      // 1. Place archipelago seeds in central theater (z: 22..77, x: 9..91)
      var attempts = 0;
      while (islands.length < targetCount && attempts < 280) {
        attempts++;
        var rx = 10 + rng() * 80;
        var rz = 24 + rng() * 52;
        var baseR = (islands.length < 3) ? (7.5 + rng() * 3.5) : (3.6 + rng() * 4.8);
        var ok = true;
        for (var k = 0; k < islands.length; k++) {
          var other = islands[k];
          if (BB.dist(rx, rz, other.cx, other.cz) < (baseR + other.radius + 4.4)) {
            ok = false;
            break;
          }
        }
        if (ok) {
          var ph1 = rng() * Math.PI * 2;
          var ph2 = rng() * Math.PI * 2;
          var peak = 0.54 + rng() * 0.44;
          islands.push({
            id: islands.length,
            cx: rx,
            cz: rz,
            radius: baseR,
            aspect: 0.72 + rng() * 0.56,
            rot: rng() * Math.PI,
            peakHeight: peak,
            harmonics: [ph1, ph2, 0.16 + rng() * 0.14, 0.10 + rng() * 0.10],
            name: 'ISL-' + String(islands.length + 1).padStart(2, '0'),
            cells: [],
            coastCells: [],
            props: { houses: [], trees: [], roads: [], vehicles: [] },
            bounds: { minX: N, minZ: N, maxX: 0, maxZ: 0 }
          });
        }
      }

      // 2. Rasterize organic elevation fields onto 100x100 grid (clear South z>=82 & North z<=18)
      for (var z = 19; z <= 81; z++) {
        for (var x = 3; x <= 96; x++) {
          var bestH = 0.0;
          var bestIsl = -1;
          for (var ii = 0; ii < islands.length; ii++) {
            var isl = islands[ii];
            var dx = (x + 0.5) - isl.cx;
            var dz = (z + 0.5) - isl.cz;
            if (Math.abs(dx) > isl.radius * 1.45 || Math.abs(dz) > isl.radius * 1.45) continue;

            var cr = Math.cos(isl.rot), sr = Math.sin(isl.rot);
            var lx = dx * cr - dz * sr;
            var lz = (dx * sr + dz * cr) * isl.aspect;
            var rDist = Math.hypot(lx, lz);
            var ang = Math.atan2(lz, lx);

            var h0 = isl.harmonics;
            var warp = 1.0 + h0[2] * Math.cos(2 * ang + h0[0]) + h0[3] * Math.sin(3 * ang + h0[1]);
            var nVal = noise(x * 0.24, z * 0.24) * 0.26 + noise(x * 0.52, z * 0.52) * 0.12;
            var effR = isl.radius * warp * (0.86 + nVal * 0.42);
            if (rDist < effR) {
              var norm = 1.0 - rDist / effR;
              var ridge = noise(x * 0.36 + ii * 3, z * 0.36 + ii * 5) * 0.20;
              var elev = Math.min(1.0, Math.pow(norm, 0.78) * isl.peakHeight + ridge * norm);
              if (elev > 0.08 && elev > bestH) {
                bestH = elev;
                bestIsl = ii;
              }
            }
          }
          if (bestIsl >= 0) {
            var idx = z * N + x;
            heightMap[idx] = bestH;
            landMask[idx] = 1;
            islandIdMap[idx] = bestIsl;
          }
        }
      }

      // Guarantee north-south navigable straits so the map is never brick-walled
      if (!hasNorthSouthCorridor(landMask, N)) {
        carveStraitChannel(heightMap, landMask, islandIdMap, N, 28);
        carveStraitChannel(heightMap, landMask, islandIdMap, N, 52);
        carveStraitChannel(heightMap, landMask, islandIdMap, N, 74);
      }

      // 3. Collect island cell lists & identify coastal cells
      for (var cz = 0; cz < N; cz++) {
        for (var cx = 0; cx < N; cx++) {
          var cIdx = cz * N + cx;
          var iid = islandIdMap[cIdx];
          if (iid >= 0 && landMask[cIdx]) {
            var curIsl = islands[iid];
            curIsl.cells.push({ x: cx, z: cz, h: heightMap[cIdx] });
            if (cx < curIsl.bounds.minX) curIsl.bounds.minX = cx;
            if (cz < curIsl.bounds.minZ) curIsl.bounds.minZ = cz;
            if (cx > curIsl.bounds.maxX) curIsl.bounds.maxX = cx;
            if (cz > curIsl.bounds.maxZ) curIsl.bounds.maxZ = cz;

            var isCoast = (cx > 0 && !landMask[cIdx - 1]) || (cx < N - 1 && !landMask[cIdx + 1]) ||
                          (cz > 0 && !landMask[cIdx - N]) || (cz < N - 1 && !landMask[cIdx + N]);
            if (isCoast) {
              curIsl.coastCells.push({ x: cx, z: cz, h: heightMap[cIdx] });
            }
          }
        }
      }

      // Remove micro-slivers < 5 cells so every island feels cohesive
      var cleanIslands = [];
      for (var ri = 0; ri < islands.length; ri++) {
        var checkIsl = islands[ri];
        if (checkIsl.cells.length < 5) {
          for (var c = 0; c < checkIsl.cells.length; c++) {
            var clr = checkIsl.cells[c];
            var ci = clr.z * N + clr.x;
            heightMap[ci] = 0.0;
            landMask[ci] = 0;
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

      // 4. Populate Procedural Island Scenery: Coastal Houses, Lighthouses, Trees, Roads & Vehicles
      var totalHouses = 0, totalTrees = 0, totalVehicles = 0;
      for (var s = 0; s < islands.length; s++) {
        var is = islands[s];
        var usedCell = {};
        var flatCoast = is.coastCells.filter(function (c) { return c.h < 0.44; });
        var gentleLand = is.cells.filter(function (c) { return c.h >= 0.12 && c.h <= 0.56; });

        // Choose lighthouse on first accessible coastal headland
        if (flatCoast.length > 0) {
          var lhCell = flatCoast[Math.floor(rng() * flatCoast.length)];
          usedCell[lhCell.z * N + lhCell.x] = 'HOUSE';
          is.props.houses.push({
            kind: 'LIGHTHOUSE',
            x: lhCell.x + 0.5,
            y: lhCell.h * 2.2,
            z: lhCell.z + 0.5,
            yaw: rng() * Math.PI * 2,
            scale: 1.0
          });
          totalHouses++;
        }

        // Harbor pier & coastal village cottages (2..6 per island)
        var targetHouses = Math.min(7, 2 + Math.floor(is.cells.length / 26));
        for (var hc = 0; hc < targetHouses && gentleLand.length > 0; hc++) {
          var pickPool = (hc === 0 && flatCoast.length > 1) ? flatCoast : gentleLand;
          var hCell = pickPool[Math.floor(rng() * pickPool.length)];
          var hk = hCell.z * N + hCell.x;
          if (usedCell[hk]) continue;
          usedCell[hk] = 'HOUSE';
          var kind = (hc === 0) ? 'HARBOR' : (hCell.h > 0.42 ? 'RADAR_POST' : 'COTTAGE');
          is.props.houses.push({
            kind: kind,
            x: hCell.x + 0.35 + rng() * 0.3,
            y: hCell.h * 2.2,
            z: hCell.z + 0.35 + rng() * 0.3,
            yaw: rng() * Math.PI * 2,
            scale: 0.85 + rng() * 0.35
          });
          totalHouses++;
        }

        // Roads connecting buildings across island
        if (is.props.houses.length >= 2) {
          var hubs = is.props.houses;
          for (var rIdx = 0; rIdx < hubs.length - 1; rIdx++) {
            var a = hubs[rIdx];
            var b = hubs[rIdx + 1];
            if (BB.dist(a.x, a.z, b.x, b.z) > 16) continue;
            var segs = Math.max(4, Math.ceil(BB.dist(a.x, a.z, b.x, b.z) * 1.5));
            var roadPts = [];
            for (var p = 0; p <= segs; p++) {
              var t = p / segs;
              var px = a.x + (b.x - a.x) * t;
              var pz = a.z + (b.z - a.z) * t;
              var gx = BB.clamp(Math.floor(px), 0, N - 1);
              var gz = BB.clamp(Math.floor(pz), 0, N - 1);
              var py = heightMap[gz * N + gx] * 2.2 + 0.03;
              roadPts.push({ x: px, y: py, z: pz });
              usedCell[gz * N + gx] = usedCell[gz * N + gx] || 'ROAD';
            }
            is.props.roads.push(roadPts);
          }

          // Spawn 1..2 small supply jeeps/vehicles moving along island roads
          if (is.props.roads.length > 0) {
            var vCount = Math.min(2, is.props.roads.length);
            for (var vi = 0; vi < vCount; vi++) {
              is.props.vehicles.push({
                islandId: is.id,
                roadIdx: vi,
                t: rng(),
                dir: rng() > 0.5 ? 1 : -1,
                speed: 0.08 + rng() * 0.07
              });
              totalVehicles++;
            }
          }
        }

        // Dense 3D Trees clustered away from houses & roads
        var treeBudget = Math.min(48, Math.max(8, Math.floor(is.cells.length * 0.65)));
        for (var tc = 0; tc < treeBudget * 2 && is.props.trees.length < treeBudget; tc++) {
          var tCell = is.cells[Math.floor(rng() * is.cells.length)];
          if (tCell.h < 0.14 || tCell.h > 0.78) continue;
          if (usedCell[tCell.z * N + tCell.x] === 'HOUSE' || usedCell[tCell.z * N + tCell.x] === 'ROAD') continue;
          var tx = tCell.x + 0.18 + rng() * 0.64;
          var tz = tCell.z + 0.18 + rng() * 0.64;
          is.props.trees.push({
            x: tx,
            y: tCell.h * 2.2,
            z: tz,
            scale: 0.70 + rng() * 0.65,
            yaw: rng() * Math.PI * 2
          });
          totalTrees++;
        }
      }

      // 5. Procedural Zonal Weather: Dense Fog Banks & Storms
      var weatherGrid = new Uint8Array(N * N); // 0 = CLEAR, 1 = FOG, 2 = STORM
      var weatherZones = [];
      var fogCount = 4 + Math.floor(rng() * 3); // 4..6 fog banks
      var stormCount = 2 + Math.floor(rng() * 2); // 2..3 storm cells

      for (var wf = 0; wf < fogCount + stormCount; wf++) {
        var isStorm = wf >= fogCount;
        var wx = 12 + rng() * 76;
        var wz = 14 + rng() * 72;
        var wr = isStorm ? (5.5 + rng() * 3.5) : (7.0 + rng() * 4.5);
        var wObj = {
          id: 'WX-' + (wf + 1),
          type: isStorm ? BB.WEATHER.STORM : BB.WEATHER.FOG,
          cx: wx,
          cz: wz,
          rx: wr * (0.85 + rng() * 0.35),
          rz: wr * (0.85 + rng() * 0.35),
          rot: rng() * Math.PI,
          puffs: []
        };
        var puffCnt = isStorm ? 6 : 8;
        for (var pf = 0; pf < puffCnt; pf++) {
          var pa = rng() * Math.PI * 2;
          var pr = rng() * wr * 0.55;
          wObj.puffs.push({
            x: wx + Math.cos(pa) * pr,
            y: isStorm ? (0.95 + rng() * 0.55) : (0.48 + rng() * 0.28),
            z: wz + Math.sin(pa) * pr,
            scaleX: (isStorm ? 1.8 : 2.1) + rng() * 1.4,
            scaleY: (isStorm ? 0.95 : 0.42) + rng() * 0.35,
            scaleZ: (isStorm ? 1.6 : 1.9) + rng() * 1.2
          });
        }
        weatherZones.push(wObj);

        var code = isStorm ? 2 : 1;
        var ccos = Math.cos(wObj.rot), ssin = Math.sin(wObj.rot);
        var maxSpan = Math.ceil(Math.max(wObj.rx, wObj.rz)) + 1;
        for (var dz2 = -maxSpan; dz2 <= maxSpan; dz2++) {
          for (var dx2 = -maxSpan; dx2 <= maxSpan; dx2++) {
            var gz2 = Math.round(wz + dz2);
            var gx2 = Math.round(wx + dx2);
            if (gx2 < 0 || gx2 >= N || gz2 < 0 || gz2 >= N) continue;
            var lx2 = dx2 * ccos - dz2 * ssin;
            var lz2 = dx2 * ssin + dz2 * ccos;
            if ((lx2 * lx2) / (wObj.rx * wObj.rx) + (lz2 * lz2) / (wObj.rz * wObj.rz) <= 1.0) {
              var wIdx = gz2 * N + gx2;
              if (code === 2 || weatherGrid[wIdx] === 0) {
                weatherGrid[wIdx] = code;
              }
            }
          }
        }
      }

      return {
        seed: seed,
        size: N,
        heightMap: heightMap,
        landMask: landMask,
        islandIdMap: islandIdMap,
        islands: islands,
        weatherGrid: weatherGrid,
        weatherZones: weatherZones,
        stats: {
          islands: islands.length,
          houses: totalHouses,
          trees: totalTrees,
          vehicles: totalVehicles,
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
      var sx = BB.clamp(Math.round(tx), 1, N - 2);
      var sz = BB.clamp(Math.round(tz), 1, N - 2);
      if (!map.landMask[sz * N + sx]) return { x: sx + 0.5, z: sz + 0.5 };
      for (var r = 1; r < 18; r++) {
        for (var dz = -r; dz <= r; dz++) {
          for (var dx = -r; dx <= r; dx++) {
            var nx = sx + dx, nz = sz + dz;
            if (nx < 1 || nx >= N - 1 || nz < 1 || nz >= N - 1) continue;
            if (!map.landMask[nz * N + nx]) return { x: nx + 0.5, z: nz + 0.5 };
          }
        }
      }
      return { x: 50.5, z: 88.5 };
    },

    // Stepped Line-of-Sight raymarch against island elevation
    checkLoS: function (map, x1, z1, x2, z2, blockHeight) {
      var bh = blockHeight !== undefined ? blockHeight : BB.LOS_BLOCK_HEIGHT;
      var dx = x2 - x1, dz = z2 - z1;
      var d = Math.hypot(dx, dz);
      if (d < 0.2) return { clear: true, hitX: x2, hitZ: z2, dist: d };
      var step = 0.35;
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

    // Directional Radar Wedge Raycaster showing real-time island shadows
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

    // 8-way Water A* pathfinder avoiding islands + line-of-sight string-pulling
    findWaterPath: function (map, sx, sz, tx, tz, maxDist) {
      var N = BB.MAP_SIZE;
      var startX = BB.clamp(Math.floor(sx), 1, N - 2);
      var startZ = BB.clamp(Math.floor(sz), 1, N - 2);
      var goalX = BB.clamp(Math.floor(tx), 1, N - 2);
      var goalZ = BB.clamp(Math.floor(tz), 1, N - 2);

      if (map.landMask[goalZ * N + goalX]) return null;
      if (startX === goalX && startZ === goalZ) {
        return [{ x: sx, z: sz }, { x: tx, z: tz }];
      }

      var cap = (maxDist || 120) * 1.65;
      var total = N * N;
      var gScore = new Float32Array(total);
      gScore.fill(1e9);
      var parent = new Int32Array(total);
      parent.fill(-1);
      var closed = new Uint8Array(total);

      var sIdx = startZ * N + startX;
      var gIdx = goalZ * N + goalX;
      gScore[sIdx] = 0;

      // Binary min-heap open set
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
        var lastI = heapIdx.pop();
        var lastF = heapF.pop();
        if (heapIdx.length > 0) {
          heapIdx[0] = lastI;
          heapF[0] = lastF;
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
      var found = false;
      var iter = 0;

      while (heapIdx.length > 0 && iter < 14000) {
        iter++;
        var cur = popHeap();
        if (cur === gIdx) { found = true; break; }
        if (closed[cur]) continue;
        closed[cur] = 1;

        var cx = cur % N;
        var cz = (cur - cx) / N;
        var curG = gScore[cur];

        for (var d = 0; d < 8; d++) {
          var nx = cx + dirs[d][0];
          var nz = cz + dirs[d][1];
          if (nx < 1 || nx >= N - 1 || nz < 1 || nz >= N - 1) continue;
          var nIdx = nz * N + nx;
          if (closed[nIdx] || map.landMask[nIdx]) continue;
          // Prevent diagonal corner clipping across land corners
          if (d >= 4 && (map.landMask[cz * N + nx] || map.landMask[nz * N + cx])) continue;

          // Mild coastal buffer cost so capital ships steer cleanly around capes
          var adjCoast = (map.landMask[nIdx - 1] || map.landMask[nIdx + 1] || map.landMask[nIdx - N] || map.landMask[nIdx + N]) ? 0.25 : 0.0;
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

      var raw = [];
      var p = gIdx;
      while (p !== -1) {
        var px = p % N, pz = (p - px) / N;
        raw.push({ x: px + 0.5, z: pz + 0.5 });
        if (p === sIdx) break;
        p = parent[p];
      }
      raw.reverse();
      raw[0] = { x: sx, z: sz };
      raw[raw.length - 1] = { x: BB.clamp(tx, 1.5, N - 1.5), z: BB.clamp(tz, 1.5, N - 1.5) };

      // String-pulling shortcut smoothing checking zero land intersections
      function lineWaterClear(a, b) {
        var steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 3.0);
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
          if (lineWaterClear(raw[anchor], raw[j])) {
            farthest = j;
            break;
          }
        }
        smooth.push(raw[farthest]);
        anchor = farthest;
      }
      return smooth;
    }
  };
})(window.BB = window.BB || {});
