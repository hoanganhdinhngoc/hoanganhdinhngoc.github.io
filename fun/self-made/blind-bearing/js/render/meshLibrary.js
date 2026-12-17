(function (BB) {
  'use strict';

  // Vertex layout: [px, py, pz, nx, ny, nz, matBank, accent] -> 8 floats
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

  MeshBuilder.prototype.addBox = function (cx, by, cz, sx, sy, sz, matBank, accent, yawY, pitchZ) {
    var hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    var cy = yawY ? Math.cos(yawY) : 1, syw = yawY ? Math.sin(yawY) : 0;
    var cp = pitchZ ? Math.cos(pitchZ) : 1, sp = pitchZ ? Math.sin(pitchZ) : 0;
    function pt(lx, ly, lz) {
      var ry = ly - hy;
      var px = lx * cp - ry * sp;
      var py = lx * sp + ry * cp + hy;
      var pz = lz;
      return [cx + px * cy - pz * syw, by + py, cz + px * syw + pz * cy];
    }
    var b0 = pt(-hx, 0, -hz), b1 = pt(hx, 0, -hz), b2 = pt(hx, 0, hz), b3 = pt(-hx, 0, hz);
    var t0 = pt(-hx, sy, -hz), t1 = pt(hx, sy, -hz), t2 = pt(hx, sy, hz), t3 = pt(-hx, sy, hz);
    this.pushQuad(t0, t3, t2, t1, matBank, accent);
    this.pushQuad(b0, b1, b2, b3, matBank, accent);
    this.pushQuad(b3, b2, t2, t3, matBank, accent);
    this.pushQuad(b1, b0, t0, t1, matBank, accent);
    this.pushQuad(b2, b1, t1, t2, matBank, accent);
    this.pushQuad(b0, b3, t3, t0, matBank, accent);
  };

  MeshBuilder.prototype.addPyramid = function (cx, by, cz, sx, sy, sz, matBank, accent, yawY) {
    var hx = sx * 0.5, hz = sz * 0.5;
    var cy = yawY ? Math.cos(yawY) : 1, syw = yawY ? Math.sin(yawY) : 0;
    function pt(lx, ly, lz) {
      return [cx + lx * cy - lz * syw, by + ly, cz + lx * syw + lz * cy];
    }
    var b0 = pt(-hx, 0, -hz), b1 = pt(hx, 0, -hz), b2 = pt(hx, 0, hz), b3 = pt(-hx, 0, hz);
    var tip = [cx, by + sy, cz];
    this.pushTri(b3, b2, tip, matBank, accent);
    this.pushTri(b2, b1, tip, matBank, accent);
    this.pushTri(b1, b0, tip, matBank, accent);
    this.pushTri(b0, b3, tip, matBank, accent);
    this.pushQuad(b0, b1, b2, b3, matBank, accent);
  };

  MeshBuilder.prototype.addCylinder = function (cx, cy, cz, rStart, rEnd, len, segs, axis, matBank, accent, pitchZ) {
    var half = len * 0.5;
    var n = segs || 10;
    var cp = pitchZ ? Math.cos(pitchZ) : 1, sp = pitchZ ? Math.sin(pitchZ) : 0;
    function ringPt(along, r, ang) {
      var u = Math.cos(ang) * r, v = Math.sin(ang) * r;
      var lx, ly, lz;
      if (axis === 'X') { lx = along; ly = u; lz = v; }
      else if (axis === 'Z') { lx = u; ly = v; lz = along; }
      else { lx = u; ly = along; lz = v; }
      if (pitchZ) {
        var rx = lx * cp - ly * sp;
        var ry = lx * sp + ly * cp;
        lx = rx; ly = ry;
      }
      return [cx + lx, cy + ly, cz + lz];
    }
    var a0C = pitchZ
      ? [cx + (axis === 'X' ? -half * cp : 0), cy + (axis === 'X' ? -half * sp : -half * cp), cz + (axis === 'Z' ? -half : 0)]
      : (axis === 'X' ? [cx - half, cy, cz] : (axis === 'Z' ? [cx, cy, cz - half] : [cx, cy - half, cz]));
    var a1C = pitchZ
      ? [cx + (axis === 'X' ? half * cp : 0), cy + (axis === 'X' ? half * sp : half * cp), cz + (axis === 'Z' ? half : 0)]
      : (axis === 'X' ? [cx + half, cy, cz] : (axis === 'Z' ? [cx, cy, cz + half] : [cx, cy + half, cz]));

    for (var i = 0; i < n; i++) {
      var th0 = (i / n) * Math.PI * 2;
      var th1 = ((i + 1) / n) * Math.PI * 2;
      var p0s = ringPt(-half, rStart, th0), p1s = ringPt(-half, rStart, th1);
      var p0e = ringPt(half, rEnd, th0), p1e = ringPt(half, rEnd, th1);
      this.pushQuad(p0s, p1s, p1e, p0e, matBank, accent);
      if (rStart > 0.001) this.pushTri(a0C, p1s, p0s, matBank, accent);
      if (rEnd > 0.001) this.pushTri(a1C, p0e, p1e, matBank, accent);
    }
  };

  MeshBuilder.prototype.addLoftX = function (sections, matBank, accent, capStart, capEnd) {
    if (!sections || sections.length < 2) return;
    var m = sections[0].pts.length;
    for (var s = 0; s < sections.length - 1; s++) {
      var a = sections[s], b = sections[s + 1];
      for (var i = 0; i < m; i++) {
        var ni = (i + 1) % m;
        var a0 = [a.x, a.pts[i][0], a.pts[i][1]];
        var a1 = [a.x, a.pts[ni][0], a.pts[ni][1]];
        var b0 = [b.x, b.pts[i][0], b.pts[i][1]];
        var b1 = [b.x, b.pts[ni][0], b.pts[ni][1]];
        this.pushQuad(a0, a1, b1, b0, matBank, accent);
      }
    }
    if (capStart !== false) {
      var first = sections[0], fC = [first.x, 0, 0];
      for (var k = 0; k < m; k++) { fC[1] += first.pts[k][0] / m; fC[2] += first.pts[k][1] / m; }
      for (var e = 0; e < m; e++) {
        var ne = (e + 1) % m;
        this.pushTri(fC, [first.x, first.pts[ne][0], first.pts[ne][1]], [first.x, first.pts[e][0], first.pts[e][1]], matBank, accent);
      }
    }
    if (capEnd !== false) {
      var last = sections[sections.length - 1], lC = [last.x, 0, 0];
      for (var k2 = 0; k2 < m; k2++) { lC[1] += last.pts[k2][0] / m; lC[2] += last.pts[k2][1] / m; }
      for (var e2 = 0; e2 < m; e2++) {
        var ne2 = (e2 + 1) % m;
        this.pushTri(lC, [last.x, last.pts[e2][0], last.pts[e2][1]], [last.x, last.pts[ne2][0], last.pts[ne2][1]], matBank, accent);
      }
    }
  };

  MeshBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  function hullCross(yBot, yTop, halfWTop, taperBot) {
    var bW = halfWTop * (taperBot !== undefined ? taperBot : 0.62);
    return [[yBot, -bW], [yBot, bW], [yTop, halfWTop], [yTop, -halfWTop]];
  }

  function circleCross(cy, r, segs) {
    var pts = [];
    for (var i = 0; i < segs; i++) {
      var a = (i / segs) * Math.PI * 2;
      pts.push([cy + Math.sin(a) * r, Math.cos(a) * r]);
    }
    return pts;
  }

  // Reusable articulated turret mesh centered at turret pivot (0, 0, 0) pointing along +X
  function buildTurretMesh(barrels, barrelLen, width, height, matBank) {
    var mb = new MeshBuilder();
    mb.addCylinder(0, 0.02, 0, width * 0.56, width * 0.54, 0.04, 8, 'Y', matBank, 0.85);
    mb.addBox(-width * 0.06, 0.04, 0, width * 1.15, height, width, matBank, 0.96);
    mb.addBox(-width * 0.45, 0.04 + height * 0.25, 0, width * 0.35, height * 0.7, width * 0.75, matBank, 0.88);
    var spacing = barrels === 3 ? width * 0.28 : (barrels === 2 ? width * 0.32 : 0);
    for (var b = 0; b < barrels; b++) {
      var zOff = barrels === 1 ? 0 : (barrels === 2 ? (b === 0 ? -spacing * 0.5 : spacing * 0.5) : (b - 1) * spacing);
      mb.addCylinder(width * 0.45 + barrelLen * 0.5, 0.04 + height * 0.56, zOff, 0.024, 0.017, barrelLen, 6, 'X', 0.82, 1.0, 0.09);
    }
    return mb.toFloat32();
  }

  function buildRadarMastMesh(scale, matBank) {
    var mb = new MeshBuilder();
    mb.addBox(0, 0, 0, 0.045 * scale, 0.20 * scale, 0.045 * scale, matBank, 0.92);
    mb.addBox(0.02 * scale, 0.20 * scale, 0, 0.04 * scale, 0.14 * scale, 0.36 * scale, 0.82, 1.0);
    return mb.toFloat32();
  }

  // Line Builder & Chaikin border smoothing
  function LineBuilder() {
    this.data = [];
  }
  LineBuilder.prototype.addLine = function (p1, p2, col) {
    var d = this.data;
    d.push(p1[0], p1[1], p1[2], col[0], col[1], col[2], col[3]);
    d.push(p2[0], p2[1], p2[2], col[0], col[1], col[2], col[3]);
  };
  LineBuilder.prototype.addClippedCircle = function (cx, cy, cz, r, segs, col, dashed) {
    var n = segs || Math.min(180, Math.max(40, Math.round(r * 4.5)));
    var step = dashed ? 0.58 : 1.0;
    var M = BB.MAP_SIZE;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * Math.PI * 2;
      var a1 = ((i + step) / n) * Math.PI * 2;
      var x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      var x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      if ((x0 < 0 && x1 < 0) || (x0 > M && x1 > M) || (z0 < 0 && z1 < 0) || (z0 > M && z1 > M)) continue;
      this.addLine([BB.clamp(x0, 0, M), cy, BB.clamp(z0, 0, M)], [BB.clamp(x1, 0, M), cy, BB.clamp(z1, 0, M)], col);
    }
  };
  LineBuilder.prototype.addCornerBrackets = function (cx, cy, cz, len, beam, yaw, col) {
    var cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    var hl = len * 0.62, hb = beam * 0.85, tick = Math.min(0.45, beam * 0.72);
    function p(lx, lz) {
      return [cx + lx * cyaw - lz * syaw, cy, cz + lx * syaw + lz * cyaw];
    }
    this.addLine(p(hl, -hb), p(hl - tick, -hb), col);
    this.addLine(p(hl, -hb), p(hl, -hb + tick), col);
    this.addLine(p(hl, hb), p(hl - tick, hb), col);
    this.addLine(p(hl, hb), p(hl, hb - tick), col);
    this.addLine(p(-hl, -hb), p(-hl + tick, -hb), col);
    this.addLine(p(-hl, -hb), p(-hl, -hb + tick), col);
    this.addLine(p(-hl, hb), p(-hl + tick, hb), col);
    this.addLine(p(-hl, hb), p(-hl, hb - tick), col);
    // Forward heading spear
    this.addLine(p(hl + 0.08, 0), p(hl + 0.65, 0), col);
  };
  LineBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  function chaikinPass(pts, closed, pinStart, pinEnd) {
    var n = pts.length;
    if (n < 2) return pts;
    var out = [];
    if (closed) {
      for (var i = 0; i < n; i++) {
        var a = pts[i], b = pts[(i + 1) % n];
        out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      return out;
    }
    out.push(pts[0]);
    for (var j = 0; j < n - 1; j++) {
      var p0 = pts[j], p1 = pts[j + 1];
      if (j > 0 || !pinStart) out.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25]);
      if (j < n - 2 || !pinEnd) out.push([p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75]);
    }
    out.push(pts[n - 1]);
    return out;
  }

  BB.MeshLibrary = {
    // Articulated 3D warship model broken into BOW / MIDSHIP / STERN + rotating Turrets + spinning Radar Dish
    buildShipParts: function (classId) {
      var HULL = 0.08;
      var DETAIL = 0.82;
      var DECK = 0.14;

      var bow = new MeshBuilder();
      var mid = new MeshBuilder();
      var stern = new MeshBuilder();
      var turrets = [];
      var radarDish = { mesh: buildRadarMastMesh(1.0, DETAIL), ox: 0.0, oy: 0.55, oz: 0.0 };

      switch (classId) {
        case 'BB': { // Dreadnought / Fast Battleship (length 3.25)
          bow.addLoftX([
            { x: 0.55, pts: hullCross(0.01, 0.24, 0.34, 0.76) },
            { x: 1.15, pts: hullCross(0.01, 0.25, 0.24, 0.65) },
            { x: 1.56, pts: hullCross(0.04, 0.28, 0.07, 0.40) },
            { x: 1.66, pts: hullCross(0.18, 0.29, 0.012, 0.40) }
          ], HULL, 0.90);
          bow.addBox(0.95, 0.24, 0, 0.34, 0.12, 0.26, HULL, 0.94); // Barbette B

          mid.addLoftX([
            { x: -0.55, pts: hullCross(0.01, 0.24, 0.35, 0.80) },
            { x:  0.00, pts: hullCross(0.01, 0.24, 0.36, 0.82) },
            { x:  0.55, pts: hullCross(0.01, 0.24, 0.34, 0.76) }
          ], HULL, 0.86);
          // Stepped Pagoda Superstructure & twin funnels
          mid.addBox(0.12, 0.24, 0, 0.64, 0.20, 0.34, HULL, 0.94);
          mid.addBox(0.18, 0.44, 0, 0.36, 0.24, 0.24, DETAIL, 0.98);
          mid.addBox(0.22, 0.68, 0, 0.18, 0.16, 0.18, DETAIL, 1.00);
          mid.addCylinder(-0.18, 0.56, 0, 0.08, 0.07, 0.26, 8, 'Y', DETAIL, 0.90);
          mid.addBox(-0.14, 0.24, -0.25, 0.36, 0.09, 0.10, DETAIL, 0.92);
          mid.addBox(-0.14, 0.24,  0.25, 0.36, 0.09, 0.10, DETAIL, 0.92);

          stern.addLoftX([
            { x: -1.62, pts: hullCross(0.05, 0.22, 0.16, 0.65) },
            { x: -1.15, pts: hullCross(0.01, 0.23, 0.28, 0.76) },
            { x: -0.55, pts: hullCross(0.01, 0.24, 0.35, 0.80) }
          ], HULL, 0.86);
          stern.addBox(-0.76, 0.24, 0, 0.26, 0.08, 0.22, HULL, 0.92);

          turrets.push({ mesh: buildTurretMesh(3, 0.42, 0.24, 0.11, DETAIL), ox: 1.25, oy: 0.24, oz: 0, sec: 'BOW' });
          turrets.push({ mesh: buildTurretMesh(3, 0.42, 0.24, 0.11, DETAIL), ox: 0.92, oy: 0.36, oz: 0, sec: 'BOW' });
          turrets.push({ mesh: buildTurretMesh(3, 0.42, 0.24, 0.11, DETAIL), ox: -1.06, oy: 0.23, oz: 0, sec: 'STERN' });
          radarDish = { mesh: buildRadarMastMesh(1.35, DETAIL), ox: 0.22, oy: 0.84, oz: 0 };
          break;
        }

        case 'CV': { // Fleet / Escort Aircraft Carrier (length 3.60)
          bow.addLoftX([
            { x: 0.60, pts: hullCross(0.01, 0.28, 0.34, 0.68) },
            { x: 1.35, pts: hullCross(0.02, 0.28, 0.26, 0.60) },
            { x: 1.76, pts: hullCross(0.10, 0.29, 0.12, 0.45) }
          ], HULL, 0.84);
          bow.addBox(1.18, 0.28, -0.02, 1.20, 0.06, 0.56, DECK, 0.95); // Forward flight deck

          mid.addLoftX([
            { x: -0.60, pts: hullCross(0.01, 0.28, 0.35, 0.70) },
            { x:  0.60, pts: hullCross(0.01, 0.28, 0.34, 0.68) }
          ], HULL, 0.84);
          mid.addBox(-0.02, 0.28, 0.03, 1.22, 0.06, 0.84, DECK, 0.96); // Angled waist flight deck
          // Starboard Island Superstructure
          mid.addBox(-0.08, 0.34, 0.30, 0.66, 0.32, 0.18, DETAIL, 1.00);
          mid.addBox(-0.04, 0.66, 0.30, 0.28, 0.16, 0.14, DETAIL, 1.00);
          // 4 Miniature Parked Carrier Planes on Flight Deck
          for (var p = 0; p < 4; p++) {
            var px = -0.36 + p * 0.48;
            var pz = (p % 2 === 0) ? -0.18 : 0.08;
            mid.addBox(px, 0.35, pz, 0.24, 0.06, 0.07, 0.84, 0.96, 0.35);
            mid.addBox(px - 0.02, 0.36, pz, 0.10, 0.03, 0.28, 0.84, 1.00, 0.35);
          }

          stern.addLoftX([
            { x: -1.78, pts: hullCross(0.04, 0.27, 0.24, 0.65) },
            { x: -1.20, pts: hullCross(0.01, 0.28, 0.32, 0.70) },
            { x: -0.60, pts: hullCross(0.01, 0.28, 0.35, 0.70) }
          ], HULL, 0.84);
          stern.addBox(-1.20, 0.28, 0.02, 1.18, 0.06, 0.74, DECK, 0.94);

          turrets.push({ mesh: buildTurretMesh(1, 0.22, 0.14, 0.08, DETAIL), ox: -1.52, oy: 0.24, oz: 0.22, sec: 'STERN' });
          radarDish = { mesh: buildRadarMastMesh(1.45, DETAIL), ox: -0.04, oy: 0.82, oz: 0.30 };
          break;
        }

        case 'CA': { // Radar / Aegis Cruiser (length 2.55)
          bow.addLoftX([
            { x: 0.42, pts: hullCross(0.01, 0.21, 0.25, 0.70) },
            { x: 0.95, pts: hullCross(0.01, 0.22, 0.17, 0.60) },
            { x: 1.28, pts: hullCross(0.12, 0.24, 0.015, 0.40) }
          ], HULL, 0.90);
          bow.addBox(0.62, 0.21, 0, 0.30, 0.05, 0.28, DECK, 0.94); // VLS cells

          mid.addLoftX([
            { x: -0.42, pts: hullCross(0.01, 0.21, 0.26, 0.74) },
            { x:  0.42, pts: hullCross(0.01, 0.21, 0.25, 0.70) }
          ], HULL, 0.86);
          // Aegis Octagonal Bridge Superstructure
          mid.addBox(0.06, 0.21, 0, 0.56, 0.20, 0.28, HULL, 0.95);
          mid.addBox(0.10, 0.41, 0, 0.30, 0.18, 0.22, DETAIL, 1.00);
          mid.addCylinder(-0.22, 0.39, 0, 0.07, 0.06, 0.20, 8, 'Y', DETAIL, 0.90);

          stern.addLoftX([
            { x: -1.26, pts: hullCross(0.04, 0.19, 0.14, 0.65) },
            { x: -0.42, pts: hullCross(0.01, 0.21, 0.26, 0.74) }
          ], HULL, 0.86);
          stern.addBox(-0.98, 0.19, 0, 0.44, 0.06, 0.26, DECK, 0.92);

          turrets.push({ mesh: buildTurretMesh(2, 0.32, 0.18, 0.09, DETAIL), ox: 0.92, oy: 0.21, oz: 0, sec: 'BOW' });
          turrets.push({ mesh: buildTurretMesh(2, 0.30, 0.17, 0.09, DETAIL), ox: -0.70, oy: 0.20, oz: 0, sec: 'STERN' });
          radarDish = { mesh: buildRadarMastMesh(1.30, DETAIL), ox: 0.10, oy: 0.59, oz: 0 };
          break;
        }

        case 'DD': { // ASW / Guided-Missile Destroyer (length 2.15)
          bow.addLoftX([
            { x: 0.36, pts: hullCross(0.01, 0.18, 0.21, 0.68) },
            { x: 0.84, pts: hullCross(0.01, 0.19, 0.13, 0.55) },
            { x: 1.08, pts: hullCross(0.11, 0.21, 0.012, 0.40) }
          ], HULL, 0.90);
          bow.addBox(0.52, 0.18, 0, 0.24, 0.04, 0.22, DECK, 0.94);

          mid.addLoftX([
            { x: -0.36, pts: hullCross(0.01, 0.18, 0.21, 0.70) },
            { x:  0.36, pts: hullCross(0.01, 0.18, 0.21, 0.68) }
          ], HULL, 0.86);
          mid.addBox(0.04, 0.18, 0, 0.50, 0.17, 0.24, HULL, 0.95);
          mid.addBox(0.10, 0.35, 0, 0.24, 0.15, 0.18, DETAIL, 1.00);
          mid.addCylinder(-0.20, 0.34, 0, 0.055, 0.045, 0.16, 8, 'Y', DETAIL, 0.90);

          stern.addLoftX([
            { x: -1.06, pts: hullCross(0.04, 0.16, 0.13, 0.65) },
            { x: -0.36, pts: hullCross(0.01, 0.18, 0.21, 0.70) }
          ], HULL, 0.86);
          stern.addBox(-0.56, 0.17, 0, 0.28, 0.12, 0.20, HULL, 0.92); // Heli hangar
          stern.addBox(-0.88, 0.16, 0, 0.32, 0.03, 0.22, DECK, 0.95);

          turrets.push({ mesh: buildTurretMesh(1, 0.30, 0.15, 0.08, DETAIL), ox: 0.74, oy: 0.18, oz: 0, sec: 'BOW' });
          radarDish = { mesh: buildRadarMastMesh(1.15, DETAIL), ox: 0.10, oy: 0.50, oz: 0 };
          break;
        }

        case 'FSG': { // Stealth Recon / Torpedo Corvette (length 1.45)
          bow.addLoftX([
            { x: 0.24, pts: hullCross(0.01, 0.14, 0.16, 0.72) },
            { x: 0.58, pts: hullCross(0.01, 0.15, 0.10, 0.62) },
            { x: 0.74, pts: hullCross(0.09, 0.16, 0.01, 0.45) }
          ], HULL, 0.92);
          mid.addLoftX([
            { x: -0.24, pts: hullCross(0.01, 0.14, 0.16, 0.75) },
            { x:  0.24, pts: hullCross(0.01, 0.14, 0.16, 0.72) }
          ], HULL, 0.88);
          mid.addPyramid(0.02, 0.14, 0, 0.38, 0.22, 0.20, DETAIL, 0.98);
          stern.addLoftX([
            { x: -0.72, pts: hullCross(0.03, 0.13, 0.10, 0.68) },
            { x: -0.24, pts: hullCross(0.01, 0.14, 0.16, 0.75) }
          ], HULL, 0.88);
          stern.addBox(-0.44, 0.13, -0.07, 0.22, 0.06, 0.05, DETAIL, 0.95);
          stern.addBox(-0.44, 0.13,  0.07, 0.22, 0.06, 0.05, DETAIL, 0.95);

          turrets.push({ mesh: buildTurretMesh(1, 0.22, 0.12, 0.06, DETAIL), ox: 0.46, oy: 0.14, oz: 0, sec: 'BOW' });
          radarDish = { mesh: buildRadarMastMesh(0.85, DETAIL), ox: 0.02, oy: 0.34, oz: 0 };
          break;
        }

        case 'SS': { // Attack / SSGN Submarine (length 1.95)
          var SUB = 0.26;
          bow.addLoftX([
            { x: 0.36, pts: circleCross(0.11, 0.16, 10) },
            { x: 0.78, pts: circleCross(0.11, 0.12, 10) },
            { x: 0.98, pts: circleCross(0.11, 0.02, 10) }
          ], SUB, 0.94);

          mid.addLoftX([
            { x: -0.36, pts: circleCross(0.11, 0.16, 10) },
            { x:  0.36, pts: circleCross(0.11, 0.16, 10) }
          ], SUB, 0.92);
          // Conning Sail + fairwater dive planes + dual periscopes
          mid.addBox(0.12, 0.23, 0, 0.34, 0.26, 0.11, DETAIL, 1.00);
          mid.addBox(0.14, 0.37, 0, 0.10, 0.03, 0.32, DETAIL, 0.95);
          mid.addCylinder(0.18, 0.56, 0, 0.02, 0.014, 0.18, 6, 'Y', DETAIL, 1.00);

          stern.addLoftX([
            { x: -0.96, pts: circleCross(0.11, 0.03, 10) },
            { x: -0.72, pts: circleCross(0.11, 0.11, 10) },
            { x: -0.36, pts: circleCross(0.11, 0.16, 10) }
          ], SUB, 0.92);
          stern.addBox(-0.82, 0.09, 0, 0.12, 0.28, 0.028, DETAIL, 0.95);
          stern.addBox(-0.82, 0.09, 0, 0.12, 0.028, 0.28, DETAIL, 0.95);

          radarDish = { mesh: buildRadarMastMesh(0.70, DETAIL), ox: 0.10, oy: 0.50, oz: 0 };
          break;
        }
      }

      return {
        bow: bow.toFloat32(),
        mid: mid.toFloat32(),
        stern: stern.toFloat32(),
        turrets: turrets,
        radarDish: radarDish
      };
    },

    buildDamagePlumeMesh: function () {
      var mb = new MeshBuilder();
      var FX = 0.85;
      mb.addPyramid(0, 0.02, 0, 0.26, 0.38, 0.26, FX, 1.00);
      mb.addBox(0.05, 0.30, -0.04, 0.18, 0.28, 0.18, FX, 0.82, 0.4);
      mb.addBox(-0.06, 0.52, 0.05, 0.22, 0.30, 0.22, FX, 0.65, -0.3);
      return mb.toFloat32();
    },

    buildVehicleMesh: function () {
      var mb = new MeshBuilder();
      var VEH = 0.62;
      mb.addBox(0, 0.04, 0, 0.32, 0.10, 0.17, VEH, 0.95);
      mb.addBox(0.05, 0.14, 0, 0.14, 0.09, 0.15, 0.82, 1.00);
      mb.addBox(-0.08, 0.14, 0, 0.14, 0.07, 0.16, VEH, 0.86);
      return mb.toFloat32();
    },

    buildIslandMeshes: function (map) {
      var N = BB.MAP_SIZE;
      var LAND_BANK = 0.34;
      var HOUSE_BANK = 0.62;
      var TREE_BANK = 0.46;
      var FX_BANK = 0.85;

      var results = [];

      function getSmoothH(x, z) {
        var gx = BB.clamp(x, 0, N - 1), gz = BB.clamp(z, 0, N - 1);
        return map.heightMap[gz * N + gx];
      }

      for (var i = 0; i < map.islands.length; i++) {
        var isl = map.islands[i];
        var tMb = new MeshBuilder();
        var minX = Math.max(0, isl.bounds.minX - 1);
        var maxX = Math.min(N - 1, isl.bounds.maxX + 1);
        var minZ = Math.max(0, isl.bounds.minZ - 1);
        var maxZ = Math.min(N - 1, isl.bounds.maxZ + 1);

        // Build clean elevated island heightfield mesh per island
        for (var z = minZ; z < maxZ; z++) {
          for (var x = minX; x < maxX; x++) {
            var idx = z * N + x;
            var ownerCheck = (map.islandIdMap[idx] === isl.id) ||
              (x + 1 < N && map.islandIdMap[idx + 1] === isl.id) ||
              (z + 1 < N && map.islandIdMap[idx + N] === isl.id) ||
              (x + 1 < N && z + 1 < N && map.islandIdMap[idx + N + 1] === isl.id);
            if (!ownerCheck) continue;

            var h00 = (map.islandIdMap[idx] === isl.id ? getSmoothH(x, z) : -0.05) * 2.2;
            var h10 = (map.islandIdMap[z * N + (x + 1)] === isl.id ? getSmoothH(x + 1, z) : -0.05) * 2.2;
            var h11 = (map.islandIdMap[(z + 1) * N + (x + 1)] === isl.id ? getSmoothH(x + 1, z + 1) : -0.05) * 2.2;
            var h01 = (map.islandIdMap[(z + 1) * N + x] === isl.id ? getSmoothH(x, z + 1) : -0.05) * 2.2;
            if (h00 < 0 && h10 < 0 && h11 < 0 && h01 < 0) continue;

            var avg = Math.max(0, (h00 + h10 + h11 + h01) * 0.25);
            var acc = 0.72 + Math.min(0.28, avg * 0.14);
            var p00 = [x + 0.5, Math.max(-0.08, h00), z + 0.5];
            var p10 = [x + 1.5, Math.max(-0.08, h10), z + 0.5];
            var p11 = [x + 1.5, Math.max(-0.08, h11), z + 1.5];
            var p01 = [x + 0.5, Math.max(-0.08, h01), z + 1.5];
            tMb.pushTri(p00, p01, p11, LAND_BANK, acc);
            tMb.pushTri(p00, p11, p10, LAND_BANK, acc);
          }
        }

        // Island Coastal Buildings (Houses, Lighthouses, Harbors, Radar Stations)
        var bMb = new MeshBuilder();
        var houses = isl.props.houses;
        for (var h = 0; h < houses.length; h++) {
          var hs = houses[h];
          var sc = hs.scale || 1.0;
          if (hs.kind === 'LIGHTHOUSE') {
            bMb.addBox(hs.x, hs.y, hs.z, 0.34 * sc, 0.12 * sc, 0.34 * sc, HOUSE_BANK, 0.88, hs.yaw);
            bMb.addCylinder(hs.x, hs.y + 0.42 * sc, hs.z, 0.12 * sc, 0.08 * sc, 0.62 * sc, 8, 'Y', HOUSE_BANK, 0.98);
            bMb.addPyramid(hs.x, hs.y + 0.73 * sc, hs.z, 0.18 * sc, 0.16 * sc, 0.18 * sc, FX_BANK, 1.00);
          } else if (hs.kind === 'HARBOR') {
            bMb.addBox(hs.x, hs.y, hs.z, 0.54 * sc, 0.12 * sc, 0.36 * sc, HOUSE_BANK, 0.86, hs.yaw);
            bMb.addBox(hs.x + 0.08 * sc, hs.y + 0.12 * sc, hs.z, 0.28 * sc, 0.20 * sc, 0.24 * sc, HOUSE_BANK, 0.96, hs.yaw);
            bMb.addBox(hs.x - 0.18 * sc, hs.y + 0.12 * sc, hs.z + 0.10 * sc, 0.06 * sc, 0.36 * sc, 0.06 * sc, FX_BANK, 0.95);
          } else if (hs.kind === 'RADAR_POST') {
            bMb.addBox(hs.x, hs.y, hs.z, 0.36 * sc, 0.20 * sc, 0.30 * sc, HOUSE_BANK, 0.90, hs.yaw);
            bMb.addPyramid(hs.x, hs.y + 0.20 * sc, hs.z, 0.24 * sc, 0.22 * sc, 0.24 * sc, 0.82, 1.00);
          } else {
            bMb.addBox(hs.x, hs.y, hs.z, 0.36 * sc, 0.20 * sc, 0.28 * sc, HOUSE_BANK, 0.90, hs.yaw);
            bMb.addPyramid(hs.x, hs.y + 0.20 * sc, hs.z, 0.40 * sc, 0.16 * sc, 0.32 * sc, FX_BANK, 0.92, hs.yaw);
          }
        }

        // Island Trees (3D conifer tiers + trunks)
        var treeMb = new MeshBuilder();
        var trees = isl.props.trees;
        for (var tr = 0; tr < trees.length; tr++) {
          var tObj = trees[tr];
          var ts = tObj.scale || 1.0;
          treeMb.addCylinder(tObj.x, tObj.y + 0.08 * ts, tObj.z, 0.035 * ts, 0.025 * ts, 0.16 * ts, 5, 'Y', LAND_BANK, 0.70);
          treeMb.addPyramid(tObj.x, tObj.y + 0.14 * ts, tObj.z, 0.26 * ts, 0.30 * ts, 0.26 * ts, TREE_BANK, 0.92, tObj.yaw);
          treeMb.addPyramid(tObj.x, tObj.y + 0.32 * ts, tObj.z, 0.19 * ts, 0.26 * ts, 0.19 * ts, TREE_BANK, 1.00, tObj.yaw + 0.7);
        }

        results.push({
          islandId: isl.id,
          cx: isl.cx,
          cz: isl.cz,
          radius: isl.radius,
          terrain: tMb.toFloat32(),
          houses: bMb.toFloat32(),
          trees: treeMb.toFloat32()
        });
      }
      return results;
    },

    buildCoastlineAndRoadLines: function (map) {
      var N = BB.MAP_SIZE;
      var subW = N * 2, subH = N * 2;
      var mask = new Uint8Array(subW * subH);
      for (var y = 0; y < subH; y++) {
        var gy = Math.min(N - 1, y >> 1);
        for (var x = 0; x < subW; x++) {
          var gx = Math.min(N - 1, x >> 1);
          mask[y * subW + x] = map.landMask[gy * N + gx];
        }
      }

      var rawEdges = [];
      var adj = {};
      function vk(x, y) { return y * (subW + 1) + x; }
      for (var sy = 0; sy < subH; sy++) {
        for (var sx = 0; sx < subW; sx++) {
          var l = mask[sy * subW + sx];
          if (sx + 1 < subW && mask[sy * subW + sx + 1] !== l) {
            rawEdges.push([vk(sx + 1, sy), vk(sx + 1, sy + 1), sx + 1, sy, sx + 1, sy + 1]);
          }
          if (sy + 1 < subH && mask[(sy + 1) * subW + sx] !== l) {
            rawEdges.push([vk(sx, sy + 1), vk(sx + 1, sy + 1), sx, sy + 1, sx + 1, sy + 1]);
          }
        }
      }
      for (var i = 0; i < rawEdges.length; i++) {
        var e = rawEdges[i];
        if (!adj[e[0]]) adj[e[0]] = [];
        if (!adj[e[1]]) adj[e[1]] = [];
        adj[e[0]].push({ to: e[1], ei: i, x: e[4], y: e[5] });
        adj[e[1]].push({ to: e[0], ei: i, x: e[2], y: e[3] });
      }

      var lb = new LineBuilder();
      var used = new Uint8Array(rawEdges.length);
      var coastCol = [0.76, 0.88, 0.94, 0.90];
      var ridgeCol = [0.56, 0.56, 0.52, 0.55];
      var roadCol = [0.85, 0.72, 0.44, 0.85];

      for (var ei = 0; ei < rawEdges.length; ei++) {
        if (used[ei]) continue;
        used[ei] = 1;
        var se = rawEdges[ei];
        var pts = [[se[2] * 0.5, se[3] * 0.5], [se[4] * 0.5, se[5] * 0.5]];
        var curVk = se[1];
        var closed = false;
        var guard = 0;
        while (guard++ < 4000) {
          if (curVk === se[0]) { closed = true; break; }
          var nbrs = adj[curVk] || [];
          var nxt = null;
          for (var n = 0; n < nbrs.length; n++) {
            if (!used[nbrs[n].ei]) { nxt = nbrs[n]; break; }
          }
          if (!nxt) break;
          used[nxt.ei] = 1;
          pts.push([nxt.x * 0.5, nxt.y * 0.5]);
          curVk = nxt.to;
        }
        pts = chaikinPass(pts, closed, !closed, !closed);
        pts = chaikinPass(pts, closed, !closed, !closed);
        var count = closed ? pts.length : pts.length - 1;
        for (var p = 0; p < count; p++) {
          var a = pts[p], b = pts[(p + 1) % pts.length];
          lb.addLine([a[0], 0.03, a[1]], [b[0], 0.03, b[1]], coastCol);
        }
      }

      // Add high-terrain LoS blocker contour ticks + Island Roads
      for (var gz = 0; gz < N - 1; gz++) {
        for (var gx = 0; gx < N - 1; gx++) {
          var hC = map.heightMap[gz * N + gx];
          var blk = hC >= BB.LOS_BLOCK_HEIGHT;
          if ((map.heightMap[gz * N + gx + 1] >= BB.LOS_BLOCK_HEIGHT) !== blk) {
            lb.addLine([gx + 1, 0.92, gz], [gx + 1, 0.92, gz + 1], ridgeCol);
          }
          if ((map.heightMap[(gz + 1) * N + gx] >= BB.LOS_BLOCK_HEIGHT) !== blk) {
            lb.addLine([gx, 0.92, gz + 1], [gx + 1, 0.92, gz + 1], ridgeCol);
          }
        }
      }

      for (var ii = 0; ii < map.islands.length; ii++) {
        var roads = map.islands[ii].props.roads;
        for (var r = 0; r < roads.length; r++) {
          var rp = roads[r];
          for (var k = 0; k < rp.length - 1; k++) {
            lb.addLine([rp[k].x, rp[k].y, rp[k].z], [rp[k + 1].x, rp[k + 1].y, rp[k + 1].z], roadCol);
          }
        }
      }

      // Crisp 100x100 theater border frame
      var frameCol = [0.65, 0.78, 0.88, 0.65];
      lb.addLine([0, 0.02, 0], [N, 0.02, 0], frameCol);
      lb.addLine([N, 0.02, 0], [N, 0.02, N], frameCol);
      lb.addLine([N, 0.02, N], [0, 0.02, N], frameCol);
      lb.addLine([0, 0.02, N], [0, 0.02, 0], frameCol);

      return lb.toFloat32();
    },

    buildWeatherGeometry: function (map) {
      var fogMb = new MeshBuilder();
      var stormMb = new MeshBuilder();
      var wLb = new LineBuilder();

      for (var i = 0; i < map.weatherZones.length; i++) {
        var wz = map.weatherZones[i];
        var isStorm = wz.type === BB.WEATHER.STORM;
        var mb = isStorm ? stormMb : fogMb;
        var bank = isStorm ? 0.74 : 0.66;
        var acc = isStorm ? 0.78 : 0.56;

        for (var p = 0; p < wz.puffs.length; p++) {
          var pf = wz.puffs[p];
          mb.addBox(pf.x, pf.y, pf.z, pf.scaleX, pf.scaleY, pf.scaleZ, bank, acc, wz.rot + p * 0.4);
          mb.addBox(pf.x + 0.3, pf.y + pf.scaleY * 0.55, pf.z - 0.2, pf.scaleX * 0.65, pf.scaleY * 0.55, pf.scaleZ * 0.65, bank, acc * 1.05, wz.rot);
        }

        // Ellipse perimeter contour on ocean surface + storm rain streaks
        var ringCol = isStorm ? [0.95, 0.74, 0.38, 0.42] : [0.54, 0.72, 0.85, 0.36];
        var segs = 36;
        var cosR = Math.cos(wz.rot), sinR = Math.sin(wz.rot);
        for (var s = 0; s < segs; s++) {
          if (s % 2 === 1) continue;
          var a0 = (s / segs) * Math.PI * 2;
          var a1 = ((s + 0.75) / segs) * Math.PI * 2;
          var lx0 = Math.cos(a0) * wz.rx, lz0 = Math.sin(a0) * wz.rz;
          var lx1 = Math.cos(a1) * wz.rx, lz1 = Math.sin(a1) * wz.rz;
          var x0 = BB.clamp(wz.cx + lx0 * cosR - lz0 * sinR, 0.2, BB.MAP_SIZE - 0.2);
          var z0 = BB.clamp(wz.cz + lx0 * sinR + lz0 * cosR, 0.2, BB.MAP_SIZE - 0.2);
          var x1 = BB.clamp(wz.cx + lx1 * cosR - lz1 * sinR, 0.2, BB.MAP_SIZE - 0.2);
          var z1 = BB.clamp(wz.cz + lx1 * sinR + lz1 * cosR, 0.2, BB.MAP_SIZE - 0.2);
          wLb.addLine([x0, 0.04, z0], [x1, 0.04, z1], ringCol);
        }

        if (isStorm) {
          var rainCol = [0.68, 0.78, 0.96, 0.35];
          for (var rs = 0; rs < 16; rs++) {
            var ra = (rs / 16) * Math.PI * 2;
            var rr = ((rs * 37) % 10) * 0.1 * wz.rx * 0.75;
            var rx = wz.cx + Math.cos(ra) * rr;
            var rz = wz.cz + Math.sin(ra) * rr;
            wLb.addLine([rx, 0.04, rz], [rx + 0.35, 0.95, rz - 0.20], rainCol);
          }
        }
      }

      return {
        fogMesh: fogMb.toFloat32(),
        stormMesh: stormMb.toFloat32(),
        weatherLines: wLb.toFloat32()
      };
    },

    buildGridLines: function () {
      var lb = new LineBuilder();
      var colMajor = [0.22, 0.32, 0.42, 0.42];
      var colMinor = [0.12, 0.18, 0.24, 0.24];
      var N = BB.MAP_SIZE;
      for (var x = 0; x <= N; x += 2) {
        lb.addLine([x, 0.008, 0], [x, 0.008, N], (x % 10 === 0) ? colMajor : colMinor);
      }
      for (var z = 0; z <= N; z += 2) {
        lb.addLine([0, 0.008, z], [N, 0.008, z], (z % 10 === 0) ? colMajor : colMinor);
      }
      return lb.toFloat32();
    },

    buildTacticalLines: function (state, uiContext, timeSec, cam) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};

      // 1. Animated Subtle Ocean Wave Crests within active camera radius
      var viewSpan = Math.min(44, Math.max(14, (cam ? cam.distance : 30) * 0.85));
      var minWX = Math.max(1, Math.floor((cam ? cam.targetX : 50) - viewSpan));
      var maxWX = Math.min(BB.MAP_SIZE - 1, Math.ceil((cam ? cam.targetX : 50) + viewSpan));
      var minWZ = Math.max(1, Math.floor((cam ? cam.targetZ : 70) - viewSpan));
      var maxWZ = Math.min(BB.MAP_SIZE - 1, Math.ceil((cam ? cam.targetZ : 70) + viewSpan));
      var waveStep = viewSpan > 26 ? 4 : 2;
      var waveCol = [0.24, 0.44, 0.58, 0.32];
      var drift = (timeSec * 0.55) % 2.0;
      for (var wz = minWZ; wz <= maxWZ; wz += waveStep) {
        for (var wx = minWX; wx <= maxWX; wx += waveStep) {
          if (BB.MapGenerator.isLand(state.map, wx, wz)) continue;
          var phase = Math.sin(wx * 0.7 + wz * 0.5 + timeSec * 1.6);
          if (phase > -0.1) {
            var ox = wx + drift * 0.25;
            lb.addLine([ox - 0.28, 0.012, wz], [ox + 0.28, 0.012, wz], waveCol);
          }
        }
      }

      // 2. Selected Ship Highlights, Directional Radar Cone & Strict Effective Weapon Range Ring
      var selId = ctx.selectedShipId;
      var selShip = selId ? state.ships[selId] : null;
      if (selShip) {
        var pulse = 0.78 + 0.22 * Math.sin(timeSec * 5.0);
        lb.addCornerBrackets(selShip.x, 0.04, selShip.z, selShip.length, selShip.beam, selShip.heading, [0.35, 1.0, 0.90, pulse]);

        // Directional Radar Cone clipped by Island Line-of-Sight
        var cone = ctx.activeRadarCone;
        if (cone && cone.length >= 2) {
          var clearCol = [0.34, 0.96, 0.88, 0.82];
          var shadowCol = [0.95, 0.42, 0.32, 0.28];
          var variant = BB.getVariant(selShip.variantId);
          var maxR = BB.getEffectiveRadarRange(selShip);
          var firstPt = cone[0], lastPt = cone[cone.length - 1];
          lb.addLine([selShip.x, 0.06, selShip.z], [firstPt.x, 0.06, firstPt.z], clearCol);
          lb.addLine([selShip.x, 0.06, selShip.z], [lastPt.x, 0.06, lastPt.z], clearCol);

          for (var c = 0; c < cone.length - 1; c++) {
            var pA = cone[c], pB = cone[c + 1];
            var segCol = (pA.blocked || pB.blocked) ? [1.0, 0.76, 0.32, 0.92] : clearCol;
            lb.addLine([pA.x, 0.06, pA.z], [pB.x, 0.06, pB.z], segCol);
            // Visualize blind shadow rays behind blocked island cliffs every 3rd sample
            if (pA.blocked && c % 3 === 0) {
              var sxEnd = BB.clamp(selShip.x + Math.cos(pA.ang) * maxR, 0.2, BB.MAP_SIZE - 0.2);
              var szEnd = BB.clamp(selShip.z + Math.sin(pA.ang) * maxR, 0.2, BB.MAP_SIZE - 0.2);
              lb.addLine([pA.x, 0.05, pA.z], [sxEnd, 0.05, szEnd], shadowCol);
            }
          }

          // Animated sweeping beam inside directional cone
          var sweepFrac = (timeSec * 0.45) % 1.0;
          var sIdx = Math.min(cone.length - 1, Math.floor(sweepFrac * (cone.length - 1)));
          var spPt = cone[sIdx];
          lb.addLine([selShip.x, 0.07, selShip.z], [spPt.x, 0.07, spPt.z], [0.65, 1.0, 0.96, 0.92]);
          void variant;
        }

        // Selected Weapon Effective Range Ring
        var wpnId = selShip.selectedWeaponId;
        var wpn = wpnId && BB.WEAPONS[wpnId];
        if (wpn) {
          var effR = BB.getEffectiveWeaponRange(selShip, wpnId);
          if (wpn.tier === BB.WEAPON_TIERS.MAP_WIDE) {
            // Theater-wide boundary indicator + inner reference rings
            var mwCol = [1.0, 0.62, 0.25, 0.75];
            lb.addLine([0.4, 0.05, 0.4], [BB.MAP_SIZE - 0.4, 0.05, 0.4], mwCol);
            lb.addLine([BB.MAP_SIZE - 0.4, 0.05, 0.4], [BB.MAP_SIZE - 0.4, 0.05, BB.MAP_SIZE - 0.4], mwCol);
            lb.addLine([BB.MAP_SIZE - 0.4, 0.05, BB.MAP_SIZE - 0.4], [0.4, 0.05, BB.MAP_SIZE - 0.4], mwCol);
            lb.addLine([0.4, 0.05, BB.MAP_SIZE - 0.4], [0.4, 0.05, 0.4], mwCol);
            lb.addClippedCircle(selShip.x, 0.05, selShip.z, 25, 96, [1.0, 0.62, 0.25, 0.36], true);
            lb.addClippedCircle(selShip.x, 0.05, selShip.z, 50, 128, [1.0, 0.62, 0.25, 0.30], true);
          } else {
            lb.addClippedCircle(selShip.x, 0.05, selShip.z, effR, 120, wpn.color, wpn.silent);
            if (wpn.losBlocked) {
              // Real-time LoS-occluded contour inside direct-fire ring so islands visibly block cannon fire
              var fireLos = BB.MapGenerator.computeOccludedRadarCone(state.map, selShip.x, selShip.z, 0, Math.PI, effR, 96);
              var fCol = [1.0, 0.85, 0.42, 0.48];
              for (var fl = 0; fl < fireLos.length - 1; fl++) {
                lb.addLine([fireLos[fl].x, 0.06, fireLos[fl].z], [fireLos[fl + 1].x, 0.06, fireLos[fl + 1].z], fCol);
              }
            }
          }
        }

        // Aegis AA Umbrella Circle if CA AEGIS_CA selected
        var vDef = BB.getVariant(selShip.variantId);
        if (vDef.aegisRadius > 0) {
          lb.addClippedCircle(selShip.x, 0.04, selShip.z, vDef.aegisRadius, 88, [0.45, 0.78, 1.0, 0.44], true);
        }
      }

      // 3. Hover Water A* Motion Path Preview + Cursor Reticle
      if (ctx.previewPath && ctx.previewPath.length >= 2) {
        var pathCol = [0.42, 1.0, 0.88, 0.92];
        for (var pi = 0; pi < ctx.previewPath.length - 1; pi++) {
          var aP = ctx.previewPath[pi], bP = ctx.previewPath[pi + 1];
          lb.addLine([aP.x, 0.08, aP.z], [bP.x, 0.08, bP.z], pathCol);
        }
        var endP = ctx.previewPath[ctx.previewPath.length - 1];
        lb.addClippedCircle(endP.x, 0.08, endP.z, 0.75, 24, pathCol, false);
      } else if (ctx.hoverPos && ctx.hoverPos.inBounds) {
        var hCol = ctx.hoverPos.isLand ? [1.0, 0.72, 0.36, 0.65] : [0.75, 0.92, 1.0, 0.50];
        var hx = ctx.hoverPos.x, hz = ctx.hoverPos.z;
        lb.addLine([hx - 0.5, 0.04, hz], [hx + 0.5, 0.04, hz], hCol);
        lb.addLine([hx, 0.04, hz - 0.5], [hx, 0.04, hz + 0.5], hCol);
      }

      return lb.toFloat32();
    }
  };
})(window.BB = window.BB || {});
