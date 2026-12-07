(function (WW) {
  'use strict';

  // Vertex layout: [px, py, pz, nx, ny, nz, matBank, accent] -> 8 floats per vertex
  function MeshBuilder() {
    this.data = [];
  }

  MeshBuilder.prototype.pushTri = function (p1, p2, p3, matBank, accent) {
    var ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2];
    var vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2];
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    var d = this.data;
    d.push(p1[0], p1[1], p1[2], nx, ny, nz, matBank, accent);
    d.push(p2[0], p2[1], p2[2], nx, ny, nz, matBank, accent);
    d.push(p3[0], p3[1], p3[2], nx, ny, nz, matBank, accent);
  };

  MeshBuilder.prototype.pushQuad = function (p1, p2, p3, p4, matBank, accent) {
    this.pushTri(p1, p2, p3, matBank, accent);
    this.pushTri(p1, p3, p4, matBank, accent);
  };

  MeshBuilder.prototype.addBox = function (cx, by, cz, sx, sy, sz, matBank, accent, yawRad) {
    var hx = sx * 0.5, hz = sz * 0.5;
    var cos = yawRad ? Math.cos(yawRad) : 1;
    var sin = yawRad ? Math.sin(yawRad) : 0;

    function pt(lx, ly, lz) {
      return [
        cx + lx * cos - lz * sin,
        by + ly,
        cz + lx * sin + lz * cos
      ];
    }

    var b0 = pt(-hx, 0, -hz), b1 = pt(hx, 0, -hz), b2 = pt(hx, 0, hz), b3 = pt(-hx, 0, hz);
    var t0 = pt(-hx, sy, -hz), t1 = pt(hx, sy, -hz), t2 = pt(hx, sy, hz), t3 = pt(-hx, sy, hz);

    // Top
    this.pushQuad(t0, t3, t2, t1, matBank, accent);
    // Front (+z)
    this.pushQuad(b3, b2, t2, t3, matBank, accent);
    // Back (-z)
    this.pushQuad(b1, b0, t0, t1, matBank, accent);
    // Right (+x)
    this.pushQuad(b2, b1, t1, t2, matBank, accent);
    // Left (-x)
    this.pushQuad(b0, b3, t3, t0, matBank, accent);
  };

  MeshBuilder.prototype.addPyramid = function (cx, by, cz, sx, sy, sz, matBank, accent) {
    var hx = sx * 0.5, hz = sz * 0.5;
    var b0 = [cx - hx, by, cz - hz];
    var b1 = [cx + hx, by, cz - hz];
    var b2 = [cx + hx, by, cz + hz];
    var b3 = [cx - hx, by, cz + hz];
    var tip = [cx, by + sy, cz];
    this.pushTri(b3, b2, tip, matBank, accent);
    this.pushTri(b2, b1, tip, matBank, accent);
    this.pushTri(b1, b0, tip, matBank, accent);
    this.pushTri(b0, b3, tip, matBank, accent);
  };

  MeshBuilder.prototype.addOctaCylinder = function (cx, by, cz, rBottom, rTop, h, matBank, accent) {
    var segs = 8;
    for (var i = 0; i < segs; i++) {
      var a0 = (i / segs) * Math.PI * 2;
      var a1 = ((i + 1) / segs) * Math.PI * 2;
      var p0b = [cx + Math.cos(a0) * rBottom, by, cz + Math.sin(a0) * rBottom];
      var p1b = [cx + Math.cos(a1) * rBottom, by, cz + Math.sin(a1) * rBottom];
      var p0t = [cx + Math.cos(a0) * rTop, by + h, cz + Math.sin(a0) * rTop];
      var p1t = [cx + Math.cos(a1) * rTop, by + h, cz + Math.sin(a1) * rTop];
      this.pushQuad(p0b, p1b, p1t, p0t, matBank, accent);
      this.pushTri([cx, by + h, cz], p0t, p1t, matBank, accent);
    }
  };

  MeshBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  // Line helper: [px, py, pz, r, g, b, a] -> 7 floats per vertex
  function LineBuilder() {
    this.data = [];
  }
  LineBuilder.prototype.addLine = function (p1, p2, col) {
    var d = this.data;
    d.push(p1[0], p1[1], p1[2], col[0], col[1], col[2], col[3]);
    d.push(p2[0], p2[1], p2[2], col[0], col[1], col[2], col[3]);
  };
  LineBuilder.prototype.addBoxOutline = function (cx, by, cz, sx, sy, sz, col) {
    var hx = sx * 0.5, hz = sz * 0.5;
    var y0 = by, y1 = by + sy;
    var a = [cx - hx, y0, cz - hz], b = [cx + hx, y0, cz - hz];
    var c = [cx + hx, y0, cz + hz], d = [cx - hx, y0, cz + hz];
    var e = [cx - hx, y1, cz - hz], f = [cx + hx, y1, cz - hz];
    var g = [cx + hx, y1, cz + hz], h = [cx - hx, y1, cz + hz];
    this.addLine(a, b, col); this.addLine(b, c, col); this.addLine(c, d, col); this.addLine(d, a, col);
    if (sy > 0.001) {
      this.addLine(e, f, col); this.addLine(f, g, col); this.addLine(g, h, col); this.addLine(h, e, col);
      this.addLine(a, e, col); this.addLine(b, f, col); this.addLine(c, g, col); this.addLine(d, h, col);
    }
  };
  LineBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  // Bank values: 0.25=Ocean, 0.50=Land, 0.75=Structure/Unit, 1.00=FX/Energy
  WW.MeshLibrary = {
    buildOceanMesh: function () {
      var mb = new MeshBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      // Subdivided ocean plane for smooth vertex animation & crisp ASCII wave field
      var step = 2;
      for (var y = 0; y < H; y += step) {
        for (var x = 0; x < W; x += step) {
          var p0 = [x, 0.0, y];
          var p1 = [x + step, 0.0, y];
          var p2 = [x + step, 0.0, y + step];
          var p3 = [x, 0.0, y + step];
          mb.pushQuad(p0, p3, p2, p1, 0.25, 0.08);
        }
      }
      return mb.toFloat32();
    },

    buildTerrainMesh: function (state) {
      var mb = new MeshBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var tiles = state.tiles;
      var pId = state.playerNationId;

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var t = tiles[y * W + x];
          if (!t.isLand) continue;
          var h = t.elevation;
          var isPlayer = t.owner === pId;
          var isMajor = t.owner && state.countries[t.owner] && state.countries[t.owner].playable;
          var accent = isPlayer ? 0.55 : (isMajor ? 0.30 : 0.14);

          // Top plate
          var p0 = [x, h, y];
          var p1 = [x + 1, h, y];
          var p2 = [x + 1, h, y + 1];
          var p3 = [x, h, y + 1];
          mb.pushQuad(p0, p3, p2, p1, 0.50, accent);

          // Mountain peak silhouette in 3D ASCII!
          if (t.terrain === WW.TERRAIN.MOUNTAIN) {
            mb.addPyramid(x + 0.5, h, y + 0.5, 0.85, 0.65, 0.85, 0.50, accent + 0.15);
          }

          // Vertical cliff skirts wherever elevation drops to neighbor/ocean
          var dirs = [
            { dx: 0, dy: 1, a: p3, b: p2 },
            { dx: 0, dy: -1, a: p1, b: p0 },
            { dx: 1, dy: 0, a: p2, b: p1 },
            { dx: -1, dy: 0, a: p0, b: p3 }
          ];
          for (var d = 0; d < 4; d++) {
            var ny = y + dirs[d].dy;
            var nh = 0.0;
            if (WW.inBoundsY(ny)) {
              var nx = WW.wrapX(x + dirs[d].dx);
              nh = tiles[ny * W + nx].elevation;
            }
            if (h > nh + 0.02) {
              var a = dirs[d].a;
              var b = dirs[d].b;
              mb.pushQuad([a[0], nh, a[2]], [b[0], nh, b[2]], b, a, 0.50, accent * 0.8);
            }
          }
        }
      }
      return mb.toFloat32();
    },

    buildBordersLines: function (state) {
      var lb = new LineBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var tiles = state.tiles;
      var pId = state.playerNationId;

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var t = tiles[y * W + x];
          if (!t.isLand) continue;

          // Check right (+x) and bottom (+y) neighbor edges so each shared edge is emitted cleanly
          var rightTile = tiles[y * W + WW.wrapX(x + 1)];
          if (rightTile.owner !== t.owner) {
            var hR = Math.max(t.elevation, rightTile.elevation) + 0.03;
            var isPlayerEdge = t.owner === pId || rightTile.owner === pId;
            var isMajorEdge = (t.owner && state.countries[t.owner].playable) || (rightTile.owner && state.countries[rightTile.owner].playable);
            var colR = isPlayerEdge ? [1, 1, 1, 0.95] : (isMajorEdge ? [0.82, 0.82, 0.82, 0.78] : [0.55, 0.55, 0.55, 0.60]);
            lb.addLine([x + 1, hR, y], [x + 1, hR, y + 1], colR);
          }

          if (y + 1 < H) {
            var botTile = tiles[(y + 1) * W + x];
            if (botTile.owner !== t.owner) {
              var hB = Math.max(t.elevation, botTile.elevation) + 0.03;
              var isPlayerEdgeB = t.owner === pId || botTile.owner === pId;
              var isMajorEdgeB = (t.owner && state.countries[t.owner].playable) || (botTile.owner && state.countries[botTile.owner].playable);
              var colB = isPlayerEdgeB ? [1, 1, 1, 0.95] : (isMajorEdgeB ? [0.82, 0.82, 0.82, 0.78] : [0.55, 0.55, 0.55, 0.60]);
              lb.addLine([x, hB, y + 1], [x + 1, hB, y + 1], colB);
            }
          } else {
            // Southern edge coast
            lb.addLine([x, t.elevation + 0.03, y + 1], [x + 1, t.elevation + 0.03, y + 1], [0.6, 0.6, 0.6, 0.6]);
          }

          // Top edge coast if y == 0 or top tile is ocean
          if (y === 0 || !tiles[(y - 1) * W + x].isLand) {
            lb.addLine([x, t.elevation + 0.03, y], [x + 1, t.elevation + 0.03, y], [0.7, 0.7, 0.7, 0.7]);
          }
          // Left edge coast if left tile is ocean
          if (!tiles[y * W + WW.wrapX(x - 1)].isLand) {
            lb.addLine([x, t.elevation + 0.03, y], [x, t.elevation + 0.03, y + 1], [0.7, 0.7, 0.7, 0.7]);
          }
        }
      }
      return lb.toFloat32();
    },

    buildGridLines: function () {
      var lb = new LineBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var colMajor = [0.42, 0.42, 0.42, 0.45];
      var colMinor = [0.22, 0.22, 0.22, 0.28];
      for (var x = 0; x <= W; x++) {
        var c = (x % 5 === 0) ? colMajor : colMinor;
        lb.addLine([x, 0.02, 0], [x, 0.02, H], c);
      }
      for (var y = 0; y <= H; y++) {
        var c2 = (y % 5 === 0) ? colMajor : colMinor;
        lb.addLine([0, 0.02, y], [W, 0.02, y], c2);
      }
      return lb.toFloat32();
    },

    buildBuildingsMesh: function (state) {
      var mb = new MeshBuilder();
      var bKeys = Object.keys(state.buildings);
      var pId = state.playerNationId;

      for (var i = 0; i < bKeys.length; i++) {
        var b = state.buildings[bKeys[i]];
        var tile = state.tiles[b.y * WW.GRID_W + b.x];
        var baseY = tile ? tile.elevation : 0.45;
        var cx = b.x + 0.5;
        var cz = b.y + 0.5;
        var acc = b.owner === pId ? 0.78 : 0.45;

        if (b.type === 'CITY') {
          if (b.isCapital) {
            // Iconic towering Capital Citadel & Spire (reminiscent of reference video 3D structures!)
            mb.addBox(cx, baseY, cz, 0.76, 0.25, 0.76, 0.75, acc);
            mb.addBox(cx - 0.16, baseY + 0.25, cz - 0.12, 0.28, 0.75, 0.28, 0.75, acc);
            mb.addBox(cx + 0.18, baseY + 0.25, cz + 0.14, 0.26, 0.55, 0.26, 0.75, acc);
            mb.addBox(cx, baseY + 0.25, cz, 0.34, 1.15, 0.34, 0.75, 0.92);
            mb.addPyramid(cx, baseY + 1.40, cz, 0.34, 0.42, 0.34, 0.75, 0.98);
          } else {
            var lvl = b.level || 1;
            mb.addBox(cx, baseY, cz, 0.72, 0.14, 0.72, 0.75, acc);
            mb.addBox(cx - 0.18, baseY + 0.14, cz - 0.14, 0.24, 0.28 + lvl * 0.14, 0.24, 0.75, acc);
            mb.addBox(cx + 0.14, baseY + 0.14, cz + 0.14, 0.26, 0.22 + lvl * 0.12, 0.26, 0.75, acc);
            if (lvl >= 2) {
              mb.addBox(cx + 0.12, baseY + 0.14, cz - 0.16, 0.20, 0.36 + lvl * 0.15, 0.20, 0.75, acc + 0.1);
            }
          }
        } else if (b.type === 'BARRACKS') {
          mb.addBox(cx, baseY, cz, 0.70, 0.22, 0.62, 0.75, acc);
          mb.addBox(cx - 0.20, baseY + 0.22, cz, 0.20, 0.30, 0.30, 0.75, acc);
          mb.addBox(cx + 0.20, baseY + 0.22, cz, 0.20, 0.30, 0.30, 0.75, acc);
        } else if (b.type === 'HARBOR') {
          mb.addBox(cx, baseY, cz, 0.76, 0.20, 0.76, 0.75, acc);
          mb.addBox(cx + 0.20, baseY + 0.20, cz - 0.15, 0.12, 0.62, 0.12, 0.75, acc + 0.1);
          mb.addBox(cx + 0.02, baseY + 0.74, cz - 0.15, 0.44, 0.08, 0.10, 0.75, acc + 0.15);
        } else if (b.type === 'AIRBASE') {
          mb.addBox(cx, baseY, cz, 0.88, 0.10, 0.34, 0.75, acc);
          mb.addBox(cx - 0.24, baseY + 0.10, cz - 0.22, 0.18, 0.48, 0.18, 0.75, acc + 0.12);
          mb.addBox(cx + 0.16, baseY + 0.10, cz - 0.20, 0.32, 0.22, 0.22, 0.75, acc);
        } else if (b.type === 'TECH_CENTER') {
          mb.addBox(cx, baseY, cz, 0.72, 0.18, 0.72, 0.75, acc);
          mb.addOctaCylinder(cx, baseY + 0.18, cz, 0.28, 0.18, 0.42, 0.75, acc + 0.15);
          mb.addPyramid(cx, baseY + 0.60, cz, 0.24, 0.35, 0.24, 0.75, 0.95);
        } else if (b.type === 'NUCLEAR_SILO') {
          mb.addOctaCylinder(cx, baseY, cz, 0.38, 0.34, 0.26, 0.75, acc);
          mb.addOctaCylinder(cx, baseY + 0.26, cz, 0.14, 0.12, 0.65, 1.00, 0.98);
          mb.addPyramid(cx, baseY + 0.91, cz, 0.20, 0.28, 0.20, 1.00, 1.00);
        }
      }
      return mb.toFloat32();
    },

    buildUnitsMesh: function (state) {
      var mb = new MeshBuilder();
      var uKeys = Object.keys(state.units);
      var pId = state.playerNationId;

      for (var i = 0; i < uKeys.length; i++) {
        var u = state.units[uKeys[i]];
        if (WW.UNITS[u.type].stealth && !WW.Combat.isSubmarineVisibleTo(state, u, pId)) continue;

        var tile = state.tiles[u.y * WW.GRID_W + u.x];
        var baseY = tile ? tile.elevation : 0.0;
        var hasBldg = !!WW.State.getBuildingAt(state, u.x, u.y);
        var offsetX = hasBldg ? 0.24 : 0.0;
        var offsetZ = hasBldg ? 0.24 : 0.0;
        var cx = u.x + 0.5 + offsetX;
        var cz = u.y + 0.5 + offsetZ;
        var acc = u.owner === pId ? 0.85 : 0.52;

        if (u.embarked) {
          // Transport hull on ocean
          mb.addBox(cx, 0.02, cz, 0.62, 0.20, 0.32, 0.75, acc);
          mb.addBox(cx, 0.22, cz, 0.34, 0.18, 0.22, 0.75, acc);
          continue;
        }

        switch (u.type) {
          case 'INFANTRY':
            mb.addBox(cx, baseY, cz, 0.44, 0.08, 0.44, 0.75, acc);
            mb.addOctaCylinder(cx - 0.10, baseY + 0.08, cz, 0.08, 0.06, 0.34, 0.75, acc);
            mb.addOctaCylinder(cx + 0.10, baseY + 0.08, cz - 0.06, 0.08, 0.06, 0.34, 0.75, acc);
            mb.addOctaCylinder(cx + 0.02, baseY + 0.08, cz + 0.11, 0.08, 0.06, 0.34, 0.75, acc);
            break;

          case 'ARTILLERY':
            mb.addBox(cx, baseY, cz, 0.46, 0.14, 0.38, 0.75, acc);
            mb.addBox(cx, baseY + 0.14, cz, 0.24, 0.18, 0.22, 0.75, acc);
            mb.addBox(cx + 0.18, baseY + 0.26, cz, 0.48, 0.08, 0.08, 0.75, acc + 0.1, -0.35);
            break;

          case 'TANK':
            mb.addBox(cx, baseY, cz, 0.58, 0.16, 0.42, 0.75, acc);
            mb.addBox(cx - 0.04, baseY + 0.16, cz, 0.32, 0.16, 0.28, 0.75, acc + 0.08);
            mb.addBox(cx + 0.22, baseY + 0.22, cz, 0.40, 0.07, 0.07, 0.75, acc + 0.15);
            break;

          case 'FIGHTER': {
            var fy = Math.max(baseY, 0.4) + 1.35;
            mb.addBox(cx, baseY + 0.01, cz, 0.26, 0.03, 0.26, 0.75, 0.25); // Shadow marker
            mb.addBox(cx, fy, cz, 0.58, 0.08, 0.14, 0.75, acc + 0.1);
            mb.addBox(cx - 0.04, fy + 0.02, cz, 0.22, 0.05, 0.64, 0.75, acc);
            mb.addBox(cx - 0.24, fy + 0.08, cz, 0.12, 0.16, 0.06, 0.75, acc);
            break;
          }

          case 'BOMBER': {
            var by = Math.max(baseY, 0.4) + 1.55;
            mb.addBox(cx, baseY + 0.01, cz, 0.34, 0.03, 0.34, 0.75, 0.25);
            mb.addBox(cx, by, cz, 0.72, 0.12, 0.18, 0.75, acc + 0.1);
            mb.addBox(cx + 0.04, by + 0.02, cz, 0.28, 0.06, 0.88, 0.75, acc + 0.1);
            break;
          }

          case 'TRANSPORT_PLANE': {
            var ty = Math.max(baseY, 0.4) + 1.45;
            mb.addBox(cx, baseY + 0.01, cz, 0.30, 0.03, 0.30, 0.75, 0.25);
            mb.addBox(cx, ty, cz, 0.66, 0.18, 0.22, 0.75, acc);
            mb.addBox(cx, ty + 0.12, cz, 0.24, 0.06, 0.76, 0.75, acc);
            break;
          }

          case 'DESTROYER':
            mb.addBox(cx, 0.02, cz, 0.76, 0.16, 0.24, 0.75, acc);
            mb.addBox(cx - 0.08, 0.18, cz, 0.28, 0.22, 0.16, 0.75, acc + 0.08);
            mb.addBox(cx + 0.20, 0.18, cz, 0.12, 0.10, 0.12, 0.75, acc);
            break;

          case 'CRUISER':
            mb.addBox(cx, 0.02, cz, 0.84, 0.20, 0.30, 0.75, acc);
            mb.addBox(cx - 0.06, 0.22, cz, 0.36, 0.26, 0.20, 0.75, acc + 0.1);
            mb.addBox(cx + 0.22, 0.22, cz, 0.16, 0.12, 0.16, 0.75, acc);
            break;

          case 'BATTLESHIP':
            mb.addBox(cx, 0.02, cz, 0.94, 0.24, 0.38, 0.75, acc);
            mb.addBox(cx - 0.04, 0.26, cz, 0.34, 0.44, 0.24, 0.75, acc + 0.15);
            mb.addBox(cx + 0.26, 0.26, cz, 0.20, 0.14, 0.20, 0.75, acc + 0.1);
            mb.addBox(cx - 0.32, 0.26, cz, 0.18, 0.14, 0.18, 0.75, acc + 0.1);
            break;

          case 'CARRIER':
            // Wide iconic flat flight deck + offset tower island + deck jets!
            mb.addBox(cx, 0.02, cz, 0.96, 0.26, 0.52, 0.75, acc + 0.08);
            mb.addBox(cx - 0.06, 0.28, cz - 0.18, 0.24, 0.34, 0.12, 0.75, acc + 0.18);
            for (var p = 0; p < Math.min(3, u.embarkedAircraft.length); p++) {
              mb.addBox(cx - 0.26 + p * 0.24, 0.29, cz + 0.08, 0.14, 0.06, 0.10, 1.00, 0.95);
            }
            break;

          case 'SUBMARINE':
            mb.addOctaCylinder(cx, 0.01, cz, 0.18, 0.16, 0.14, 0.75, acc);
            mb.addBox(cx, 0.06, cz, 0.72, 0.12, 0.20, 0.75, acc);
            mb.addBox(cx - 0.04, 0.18, cz, 0.18, 0.20, 0.10, 0.75, acc + 0.15);
            break;
        }
      }
      return mb.toFloat32();
    },

    buildOverlayLines: function (state, uiContext) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};

      // Selected tile highlight
      if (ctx.selectedTile) {
        var st = ctx.selectedTile;
        var h = st.elevation + 0.05;
        lb.addBoxOutline(st.x + 0.5, h, st.y + 0.5, 0.96, 0.25, 0.96, [1.0, 1.0, 1.0, 1.0]);
      }

      // Reachable movement highlights
      if (ctx.reachableMap) {
        var keys = Object.keys(ctx.reachableMap);
        for (var i = 0; i < keys.length; i++) {
          var cell = ctx.reachableMap[keys[i]];
          var tile = state.tiles[cell.y * WW.GRID_W + cell.x];
          var th = tile.elevation + 0.04;
          lb.addBoxOutline(cell.x + 0.5, th, cell.y + 0.5, 0.80, 0.02, 0.80, [0.95, 0.95, 0.95, 0.85]);
        }
      }

      // Attack / Cruise / Nuke / Airdrop target highlights
      if (ctx.targetCoords) {
        for (var j = 0; j < ctx.targetCoords.length; j++) {
          var tc = ctx.targetCoords[j];
          var tt = state.tiles[tc.y * WW.GRID_W + tc.x];
          var tth = tt.elevation + 0.06;
          var cx = tc.x + 0.5, cz = tc.y + 0.5;
          lb.addBoxOutline(cx, tth, cz, 0.88, 0.35, 0.88, [1.0, 1.0, 1.0, 1.0]);
          lb.addLine([cx - 0.4, tth + 0.2, cz - 0.4], [cx + 0.4, tth + 0.2, cz + 0.4], [1, 1, 1, 1]);
          lb.addLine([cx + 0.4, tth + 0.2, cz - 0.4], [cx - 0.4, tth + 0.2, cz + 0.4], [1, 1, 1, 1]);
        }
      }

      // Active missile arc trajectories
      var now = Date.now();
      if (state.activeEffects) {
        for (var e = 0; e < state.activeEffects.length; e++) {
          var eff = state.activeEffects[e];
          var age = now - eff.createdAt;
          if (age > eff.duration) continue;
          var prog = age / eff.duration;

          if (eff.type === 'MISSILE_ARC' || eff.type === 'PROJECTILE') {
            var sdx = WW.wrappedSignedDx(eff.x1, eff.x2);
            var segs = 16;
            var peak = eff.isNuke ? 7.5 : 2.8;
            for (var s = 0; s < segs; s++) {
              var t0 = (s / segs) * Math.min(1, prog * 1.4);
              var t1 = ((s + 1) / segs) * Math.min(1, prog * 1.4);
              var p0x = eff.x1 + 0.5 + sdx * t0;
              var p0z = eff.y1 + 0.5 + (eff.y2 - eff.y1) * t0;
              var p0y = 0.6 + Math.sin(t0 * Math.PI) * peak;
              var p1x = eff.x1 + 0.5 + sdx * t1;
              var p1z = eff.y1 + 0.5 + (eff.y2 - eff.y1) * t1;
              var p1y = 0.6 + Math.sin(t1 * Math.PI) * peak;
              lb.addLine([p0x, p0y, p0z], [p1x, p1y, p1z], [1.0, 1.0, 1.0, 1.0 - prog * 0.5]);
            }
          }
        }
      }
      return lb.toFloat32();
    },

    buildEffectsMesh: function (state) {
      var mb = new MeshBuilder();
      var now = Date.now();
      if (!state.activeEffects) return mb.toFloat32();

      var kept = [];
      for (var i = 0; i < state.activeEffects.length; i++) {
        var eff = state.activeEffects[i];
        var age = now - eff.createdAt;
        if (age > eff.duration) continue;
        kept.push(eff);
        var prog = age / eff.duration;

        if (eff.type === 'EXPLOSION') {
          var r = (0.3 + prog * eff.radius);
          mb.addOctaCylinder(eff.x + 0.5, 0.4, eff.y + 0.5, r, r * 0.4, r * 0.9, 1.00, 1.0 - prog * 0.7);
        } else if (eff.type === 'NUKE_MUSHROOM') {
          var stemH = 0.5 + Math.min(1.0, prog * 2.2) * 3.6;
          var capR = 0.4 + Math.sin(Math.min(1, prog * 1.5) * Math.PI * 0.5) * 2.2;
          mb.addOctaCylinder(eff.x + 0.5, 0.3, eff.y + 0.5, 0.45, 0.30, stemH, 1.00, 1.0 - prog * 0.4);
          mb.addOctaCylinder(eff.x + 0.5, 0.3 + stemH * 0.85, eff.y + 0.5, capR, capR * 0.7, 1.15, 1.00, 1.0 - prog * 0.3);
        }
      }
      state.activeEffects = kept;
      return mb.toFloat32();
    }
  };
})(window.WW = window.WW || {});
