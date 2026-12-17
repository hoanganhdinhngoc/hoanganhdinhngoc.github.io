(function (BB) {
  'use strict';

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
    var bW = halfWTop * (taperBot !== undefined ? taperBot : 0.60);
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

  function buildTurretMesh(barrels, barrelLen, width, height, matBank) {
    var mb = new MeshBuilder();
    mb.addCylinder(0, 0.03, 0, width * 0.58, width * 0.54, 0.06, 10, 'Y', matBank, 0.86);
    mb.addBox(-width * 0.08, 0.06, 0, width * 1.24, height, width, matBank, 0.96);
    mb.addBox(-width * 0.48, 0.06 + height * 0.25, 0, width * 0.36, height * 0.72, width * 0.76, matBank, 0.90);
    // Rangefinder ears
    mb.addCylinder(-width * 0.20, 0.06 + height * 0.72, 0, 0.035, 0.035, width * 1.28, 6, 'Z', 0.82, 0.98);
    var spacing = barrels === 3 ? width * 0.28 : (barrels === 2 ? width * 0.34 : 0);
    for (var b = 0; b < barrels; b++) {
      var zOff = barrels === 1 ? 0 : (barrels === 2 ? (b === 0 ? -spacing * 0.5 : spacing * 0.5) : (b - 1) * spacing);
      mb.addCylinder(width * 0.45 + barrelLen * 0.5, 0.06 + height * 0.58, zOff, 0.034, 0.024, barrelLen, 7, 'X', 0.82, 1.0, 0.08);
    }
    return mb.toFloat32();
  }

  function buildRadarMastMesh(scale, matBank) {
    var mb = new MeshBuilder();
    mb.addBox(0, 0, 0, 0.055 * scale, 0.24 * scale, 0.055 * scale, matBank, 0.92);
    mb.addBox(0.02 * scale, 0.24 * scale, 0, 0.05 * scale, 0.16 * scale, 0.44 * scale, 0.82, 1.0);
    return mb.toFloat32();
  }

  function LineBuilder() {
    this.data = [];
  }
  LineBuilder.prototype.addLine = function (p1, p2, col) {
    var d = this.data;
    d.push(p1[0], p1[1], p1[2], col[0], col[1], col[2], col[3]);
    d.push(p2[0], p2[1], p2[2], col[0], col[1], col[2], col[3]);
  };
  LineBuilder.prototype.addClippedCircle = function (cx, cy, cz, r, segs, col, dashed) {
    var n = segs || Math.min(180, Math.max(40, Math.round(r * 3.8)));
    var step = dashed ? 0.56 : 1.0;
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
    var hl = len * 0.58, hb = beam * 0.85, tick = Math.min(0.65, beam * 0.72);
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
    this.addLine(p(hl + 0.1, 0), p(hl + 0.85, 0), col);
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
    // Larger scaled 3D Warships matching exact variable compartment count per class (CV:6, BB:5, CA:4, DD:3, SS:3, FSG:2)
    buildShipParts: function (classId) {
      var HULL = 0.08;
      var DETAIL = 0.82;
      var DECK = 0.14;
      var SUB = 0.26;
      var cls = BB.CLASSES[classId];
      var secCount = cls.sectionSpecs.length;
      var len = cls.length;
      var secBuilders = [];
      var secCenters = [];
      for (var i = 0; i < secCount; i++) {
        secBuilders.push(new MeshBuilder());
        secCenters.push(len * (0.5 - (i + 0.5) / secCount)); // +X Bow -> -X Stern
      }
      var turrets = [];
      var radarDish = { mesh: buildRadarMastMesh(1.3, DETAIL), ox: 0, oy: 0.7, oz: 0, secIdx: 0 };

      switch (classId) {
        case 'CV': { // 6 Compartments, length 5.40
          // [0] BOW_DECK (+1.8..+2.7)
          secBuilders[0].addLoftX([
            { x: 1.80, pts: hullCross(0.02, 0.36, 0.44, 0.65) },
            { x: 2.35, pts: hullCross(0.06, 0.36, 0.34, 0.55) },
            { x: 2.70, pts: hullCross(0.18, 0.38, 0.16, 0.45) }
          ], HULL, 0.86);
          secBuilders[0].addBox(2.22, 0.36, -0.02, 0.88, 0.08, 0.80, DECK, 0.96);
          secBuilders[0].addBox(2.22, 0.44, -0.14, 0.74, 0.02, 0.04, DETAIL, 1.00); // Catapult track 1
          secBuilders[0].addBox(2.22, 0.44,  0.14, 0.74, 0.02, 0.04, DETAIL, 1.00); // Catapult track 2

          // [1] FWD_HANGAR (+0.9..+1.8)
          secBuilders[1].addLoftX([
            { x: 0.90, pts: hullCross(0.02, 0.36, 0.48, 0.70) },
            { x: 1.80, pts: hullCross(0.02, 0.36, 0.44, 0.65) }
          ], HULL, 0.85);
          secBuilders[1].addBox(1.35, 0.36, 0.04, 0.90, 0.08, 1.18, DECK, 0.96);
          // 2 parked carrier planes
          secBuilders[1].addBox(1.35, 0.45, -0.26, 0.34, 0.08, 0.10, DETAIL, 0.98, 0.3);
          secBuilders[1].addBox(1.32, 0.47, -0.26, 0.14, 0.04, 0.38, DETAIL, 1.00, 0.3);

          // [2] ISLAND (0.0..+0.9) — Main Island Superstructure + Bridge + Stacked Aircraft
          secBuilders[2].addLoftX([
            { x: 0.00, pts: hullCross(0.02, 0.36, 0.49, 0.72) },
            { x: 0.90, pts: hullCross(0.02, 0.36, 0.48, 0.70) }
          ], HULL, 0.85);
          secBuilders[2].addBox(0.45, 0.36, 0.05, 0.90, 0.08, 1.32, DECK, 0.96);
          secBuilders[2].addBox(0.32, 0.44, 0.44, 0.76, 0.42, 0.24, DETAIL, 1.00);
          secBuilders[2].addBox(0.38, 0.86, 0.44, 0.34, 0.22, 0.18, DETAIL, 1.00);
          secBuilders[2].addBox(0.35, 0.45, -0.32, 0.34, 0.08, 0.10, DETAIL, 0.98, 0.2);
          secBuilders[2].addBox(0.32, 0.47, -0.32, 0.14, 0.04, 0.38, DETAIL, 1.00, 0.2);

          // [3] REACTOR (-0.9..0.0)
          secBuilders[3].addLoftX([
            { x: -0.90, pts: hullCross(0.02, 0.36, 0.48, 0.72) },
            { x:  0.00, pts: hullCross(0.02, 0.36, 0.49, 0.72) }
          ], HULL, 0.85);
          secBuilders[3].addBox(-0.45, 0.36, 0.05, 0.90, 0.08, 1.34, DECK, 0.96);
          secBuilders[3].addCylinder(-0.18, 0.66, 0.44, 0.11, 0.09, 0.44, 8, 'Y', DETAIL, 0.92); // Funnel

          // [4] AFT_HANGAR (-1.8..-0.9)
          secBuilders[4].addLoftX([
            { x: -1.80, pts: hullCross(0.02, 0.36, 0.44, 0.70) },
            { x: -0.90, pts: hullCross(0.02, 0.36, 0.48, 0.72) }
          ], HULL, 0.85);
          secBuilders[4].addBox(-1.35, 0.36, 0.02, 0.90, 0.08, 1.18, DECK, 0.95);
          secBuilders[4].addBox(-1.35, 0.45, -0.22, 0.34, 0.08, 0.10, DETAIL, 0.98, -0.2);
          secBuilders[4].addBox(-1.37, 0.47, -0.22, 0.14, 0.04, 0.38, DETAIL, 1.00, -0.2);

          // [5] STERN_PROP (-2.7..-1.8)
          secBuilders[5].addLoftX([
            { x: -2.68, pts: hullCross(0.08, 0.34, 0.32, 0.65) },
            { x: -1.80, pts: hullCross(0.02, 0.36, 0.44, 0.70) }
          ], HULL, 0.84);
          secBuilders[5].addBox(-2.22, 0.35, 0.0, 0.86, 0.08, 0.96, DECK, 0.94);

          turrets.push({ mesh: buildTurretMesh(1, 0.32, 0.18, 0.11, DETAIL), ox: -2.35, oy: 0.28, oz: 0.34, secIdx: 5 });
          radarDish = { mesh: buildRadarMastMesh(1.85, DETAIL), ox: 0.38, oy: 1.08, oz: 0.44, secIdx: 2 };
          break;
        }

        case 'BB': { // 5 Compartments, length 4.90
          // [0] FWD_TURRETS (+1.47..+2.45)
          secBuilders[0].addLoftX([
            { x: 1.47, pts: hullCross(0.02, 0.34, 0.44, 0.72) },
            { x: 2.15, pts: hullCross(0.05, 0.38, 0.22, 0.55) },
            { x: 2.46, pts: hullCross(0.24, 0.42, 0.02, 0.40) }
          ], HULL, 0.90);
          // [1] BRIDGE (+0.49..+1.47)
          secBuilders[1].addLoftX([
            { x: 0.49, pts: hullCross(0.02, 0.34, 0.52, 0.78) },
            { x: 1.47, pts: hullCross(0.02, 0.34, 0.44, 0.72) }
          ], HULL, 0.88);
          secBuilders[1].addBox(0.95, 0.34, 0, 0.52, 0.18, 0.42, HULL, 0.94); // Barbette B
          secBuilders[1].addBox(0.55, 0.34, 0, 0.38, 0.34, 0.46, HULL, 0.96);

          // [2] MID_ENGINE (-0.49..+0.49) — Towering Pagoda Bridge + Twin Armored Funnels
          secBuilders[2].addLoftX([
            { x: -0.49, pts: hullCross(0.02, 0.34, 0.53, 0.80) },
            { x:  0.49, pts: hullCross(0.02, 0.34, 0.52, 0.78) }
          ], HULL, 0.86);
          secBuilders[2].addBox(0.16, 0.34, 0, 0.74, 0.32, 0.52, HULL, 0.95);
          secBuilders[2].addBox(0.22, 0.66, 0, 0.44, 0.34, 0.36, DETAIL, 1.00);
          secBuilders[2].addBox(0.26, 1.00, 0, 0.24, 0.22, 0.26, DETAIL, 1.00);
          secBuilders[2].addCylinder(-0.26, 0.76, 0, 0.12, 0.10, 0.42, 8, 'Y', DETAIL, 0.90);
          secBuilders[2].addBox(-0.18, 0.34, -0.38, 0.48, 0.14, 0.14, DETAIL, 0.94);
          secBuilders[2].addBox(-0.18, 0.34,  0.38, 0.48, 0.14, 0.14, DETAIL, 0.94);

          // [3] AFT_TURRETS (-1.47..-0.49)
          secBuilders[3].addLoftX([
            { x: -1.47, pts: hullCross(0.02, 0.32, 0.45, 0.76) },
            { x: -0.49, pts: hullCross(0.02, 0.34, 0.53, 0.80) }
          ], HULL, 0.86);
          secBuilders[3].addBox(-1.02, 0.33, 0, 0.44, 0.12, 0.36, HULL, 0.94);

          // [4] STERN_RUDDER (-2.45..-1.47)
          secBuilders[4].addLoftX([
            { x: -2.44, pts: hullCross(0.08, 0.30, 0.24, 0.64) },
            { x: -1.47, pts: hullCross(0.02, 0.32, 0.45, 0.76) }
          ], HULL, 0.85);

          turrets.push({ mesh: buildTurretMesh(3, 0.68, 0.36, 0.17, DETAIL), ox: 1.72, oy: 0.34, oz: 0, secIdx: 0 });
          turrets.push({ mesh: buildTurretMesh(3, 0.68, 0.36, 0.17, DETAIL), ox: 1.00, oy: 0.52, oz: 0, secIdx: 1 });
          turrets.push({ mesh: buildTurretMesh(3, 0.68, 0.36, 0.17, DETAIL), ox: -1.16, oy: 0.45, oz: 0, secIdx: 3 });
          radarDish = { mesh: buildRadarMastMesh(1.80, DETAIL), ox: 0.26, oy: 1.22, oz: 0, secIdx: 2 };
          break;
        }

        case 'CA': { // 4 Compartments, length 3.90
          // [0] BOW_RADAR (+0.98..+1.95)
          secBuilders[0].addLoftX([
            { x: 0.98, pts: hullCross(0.02, 0.30, 0.36, 0.68) },
            { x: 1.62, pts: hullCross(0.04, 0.32, 0.20, 0.55) },
            { x: 1.95, pts: hullCross(0.18, 0.35, 0.02, 0.40) }
          ], HULL, 0.90);
          // [1] CIC_AEGIS (0.0..+0.98) — SPY-1 Octagonal Bridge
          secBuilders[1].addLoftX([
            { x: 0.00, pts: hullCross(0.02, 0.30, 0.39, 0.72) },
            { x: 0.98, pts: hullCross(0.02, 0.30, 0.36, 0.68) }
          ], HULL, 0.88);
          secBuilders[1].addBox(0.58, 0.30, 0, 0.38, 0.08, 0.34, DECK, 0.95); // VLS
          secBuilders[1].addBox(0.22, 0.30, 0, 0.52, 0.32, 0.40, HULL, 0.96);
          secBuilders[1].addBox(0.24, 0.62, 0, 0.34, 0.26, 0.32, DETAIL, 1.00);
          // [2] MID_ENGINE (-0.98..0.0)
          secBuilders[2].addLoftX([
            { x: -0.98, pts: hullCross(0.02, 0.30, 0.38, 0.72) },
            { x:  0.00, pts: hullCross(0.02, 0.30, 0.39, 0.72) }
          ], HULL, 0.86);
          secBuilders[2].addCylinder(-0.34, 0.56, 0, 0.11, 0.09, 0.36, 8, 'Y', DETAIL, 0.90);
          secBuilders[2].addBox(-0.62, 0.30, 0, 0.44, 0.16, 0.32, HULL, 0.92);
          // [3] STERN_GUNS (-1.95..-0.98)
          secBuilders[3].addLoftX([
            { x: -1.94, pts: hullCross(0.06, 0.27, 0.22, 0.65) },
            { x: -0.98, pts: hullCross(0.02, 0.30, 0.38, 0.72) }
          ], HULL, 0.85);
          secBuilders[3].addBox(-1.42, 0.28, 0, 0.54, 0.06, 0.38, DECK, 0.94);

          turrets.push({ mesh: buildTurretMesh(2, 0.48, 0.26, 0.13, DETAIL), ox: 1.32, oy: 0.30, oz: 0, secIdx: 0 });
          turrets.push({ mesh: buildTurretMesh(2, 0.46, 0.25, 0.13, DETAIL), ox: -1.12, oy: 0.34, oz: 0, secIdx: 3 });
          radarDish = { mesh: buildRadarMastMesh(1.65, DETAIL), ox: 0.24, oy: 0.88, oz: 0, secIdx: 1 };
          break;
        }

        case 'DD': { // 3 Compartments, length 3.20
          // [0] BOW_SONAR (+0.53..+1.60)
          secBuilders[0].addLoftX([
            { x: 0.53, pts: hullCross(0.02, 0.26, 0.30, 0.68) },
            { x: 1.24, pts: hullCross(0.03, 0.28, 0.18, 0.55) },
            { x: 1.60, pts: hullCross(0.16, 0.31, 0.02, 0.40) }
          ], HULL, 0.90);
          secBuilders[0].addBox(0.76, 0.26, 0, 0.34, 0.06, 0.30, DECK, 0.95);
          // [1] MID_ENGINE (-0.53..+0.53)
          secBuilders[1].addLoftX([
            { x: -0.53, pts: hullCross(0.02, 0.26, 0.31, 0.70) },
            { x:  0.53, pts: hullCross(0.02, 0.26, 0.30, 0.68) }
          ], HULL, 0.86);
          secBuilders[1].addBox(0.10, 0.26, 0, 0.64, 0.24, 0.34, HULL, 0.95);
          secBuilders[1].addBox(0.18, 0.50, 0, 0.32, 0.22, 0.26, DETAIL, 1.00);
          secBuilders[1].addCylinder(-0.28, 0.46, 0, 0.08, 0.07, 0.24, 8, 'Y', DETAIL, 0.90);
          // [2] STERN_VLS (-1.60..-0.53)
          secBuilders[2].addLoftX([
            { x: -1.58, pts: hullCross(0.05, 0.23, 0.18, 0.65) },
            { x: -0.53, pts: hullCross(0.02, 0.26, 0.31, 0.70) }
          ], HULL, 0.86);
          secBuilders[2].addBox(-0.82, 0.25, 0, 0.42, 0.18, 0.28, HULL, 0.92);
          secBuilders[2].addBox(-1.32, 0.24, 0, 0.46, 0.04, 0.32, DECK, 0.95);

          turrets.push({ mesh: buildTurretMesh(1, 0.44, 0.22, 0.12, DETAIL), ox: 1.12, oy: 0.27, oz: 0, secIdx: 0 });
          radarDish = { mesh: buildRadarMastMesh(1.45, DETAIL), ox: 0.18, oy: 0.72, oz: 0, secIdx: 1 };
          break;
        }

        case 'FSG': { // 2 Compartments ONLY, length 2.20 (Visby stealth tumblehome hull)
          // [0] BOW_SENSORS (0.0..+1.10)
          secBuilders[0].addLoftX([
            { x: 0.00, pts: hullCross(0.02, 0.21, 0.23, 0.74) },
            { x: 0.72, pts: hullCross(0.03, 0.22, 0.14, 0.62) },
            { x: 1.12, pts: hullCross(0.13, 0.24, 0.015, 0.45) }
          ], HULL, 0.92);
          secBuilders[0].addPyramid(0.16, 0.21, 0, 0.48, 0.30, 0.28, DETAIL, 0.98);
          // [1] STERN_ENGINE (-1.10..0.0)
          secBuilders[1].addLoftX([
            { x: -1.08, pts: hullCross(0.05, 0.19, 0.16, 0.68) },
            { x:  0.00, pts: hullCross(0.02, 0.21, 0.23, 0.74) }
          ], HULL, 0.88);
          secBuilders[1].addBox(-0.62, 0.20, -0.10, 0.32, 0.08, 0.08, DETAIL, 0.95);
          secBuilders[1].addBox(-0.62, 0.20,  0.10, 0.32, 0.08, 0.08, DETAIL, 0.95);

          turrets.push({ mesh: buildTurretMesh(1, 0.32, 0.17, 0.09, DETAIL), ox: 0.66, oy: 0.22, oz: 0, secIdx: 0 });
          radarDish = { mesh: buildRadarMastMesh(1.10, DETAIL), ox: 0.16, oy: 0.49, oz: 0, secIdx: 0 };
          break;
        }

        case 'SS': { // 3 Compartments, length 2.90
          // [0] BOW_TUBES (+0.48..+1.45)
          secBuilders[0].addLoftX([
            { x: 0.48, pts: circleCross(0.16, 0.24, 12) },
            { x: 1.15, pts: circleCross(0.16, 0.17, 12) },
            { x: 1.46, pts: circleCross(0.16, 0.025, 12) }
          ], SUB, 0.94);
          secBuilders[0].addBox(0.92, 0.16, 0, 0.16, 0.04, 0.56, DETAIL, 0.92); // Bow hydroplanes
          // [1] CONNING_SAIL (-0.48..+0.48)
          secBuilders[1].addLoftX([
            { x: -0.48, pts: circleCross(0.16, 0.24, 12) },
            { x:  0.48, pts: circleCross(0.16, 0.24, 12) }
          ], SUB, 0.92);
          secBuilders[1].addBox(0.12, 0.36, 0, 0.46, 0.36, 0.15, DETAIL, 1.00);
          secBuilders[1].addBox(0.14, 0.54, 0, 0.14, 0.04, 0.46, DETAIL, 0.95);
          secBuilders[1].addCylinder(0.22, 0.80, 0, 0.028, 0.02, 0.24, 6, 'Y', DETAIL, 1.00);
          secBuilders[1].addBox(-0.24, 0.38, -0.08, 0.26, 0.05, 0.10, DETAIL, 0.94); // VLS hatch row
          secBuilders[1].addBox(-0.24, 0.38,  0.08, 0.26, 0.05, 0.10, DETAIL, 0.94);
          // [2] STERN_DRIVE (-1.45..-0.48)
          secBuilders[2].addLoftX([
            { x: -1.44, pts: circleCross(0.16, 0.035, 12) },
            { x: -1.04, pts: circleCross(0.16, 0.16, 12) },
            { x: -0.48, pts: circleCross(0.16, 0.24, 12) }
          ], SUB, 0.92);
          secBuilders[2].addBox(-1.26, 0.06, 0, 0.16, 0.42, 0.04, DETAIL, 0.95);
          secBuilders[2].addBox(-1.26, 0.15, 0, 0.16, 0.04, 0.42, DETAIL, 0.95);

          radarDish = { mesh: buildRadarMastMesh(0.95, DETAIL), ox: 0.10, oy: 0.72, oz: 0, secIdx: 1 };
          break;
        }
      }

      return {
        sections: secBuilders.map(function (b) { return b.toFloat32(); }),
        secCenters: secCenters,
        turrets: turrets,
        radarDish: radarDish
      };
    },

    buildDamagePlumeMesh: function () {
      var mb = new MeshBuilder();
      var FX = 0.85;
      mb.addPyramid(0, 0.02, 0, 0.34, 0.52, 0.34, FX, 1.00);
      mb.addBox(0.06, 0.42, -0.05, 0.24, 0.36, 0.24, FX, 0.82, 0.4);
      mb.addBox(-0.08, 0.72, 0.06, 0.28, 0.38, 0.28, FX, 0.65, -0.3);
      return mb.toFloat32();
    },

    buildSeaMineMesh: function () {
      var mb = new MeshBuilder();
      var FX = 0.86;
      mb.addCylinder(0, 0.12, 0, 0.18, 0.18, 0.22, 8, 'Y', 0.26, 0.95);
      mb.addPyramid(0, 0.23, 0, 0.18, 0.22, 0.18, FX, 1.00);
      mb.addBox(0, 0.12, 0, 0.54, 0.05, 0.05, FX, 0.96);
      mb.addBox(0, 0.12, 0, 0.05, 0.05, 0.54, FX, 0.96);
      return mb.toFloat32();
    },

    buildProjectileMesh: function () {
      var mb = new MeshBuilder();
      mb.addCylinder(0, 0.10, 0, 0.10, 0.04, 0.62, 6, 'X', 0.88, 1.00);
      mb.addPyramid(0.32, 0.04, 0, 0.16, 0.18, 0.16, 0.86, 1.00);
      return mb.toFloat32();
    },

    // Realistic Cliffed Islands + Dense Forests + Sparse Detailed Landmarks (0 Vehicles)
    buildIslandMeshes: function (map) {
      var N = BB.MAP_SIZE;
      var LAND_BANK = 0.33;
      var CLIFF_BANK = 0.37;
      var HOUSE_BANK = 0.62;
      var TREE_PINE = 0.44;
      var TREE_BROAD = 0.49;
      var FX_BANK = 0.85;
      var elevScale = 3.1;

      var results = [];
      function getH(x, z) {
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

        for (var z = minZ; z < maxZ; z++) {
          for (var x = minX; x < maxX; x++) {
            var idx = z * N + x;
            var ownerCheck = (map.islandIdMap[idx] === isl.id) ||
              (x + 1 < N && map.islandIdMap[idx + 1] === isl.id) ||
              (z + 1 < N && map.islandIdMap[idx + N] === isl.id) ||
              (x + 1 < N && z + 1 < N && map.islandIdMap[idx + N + 1] === isl.id);
            if (!ownerCheck) continue;

            var h00 = (map.islandIdMap[idx] === isl.id ? getH(x, z) : -0.06) * elevScale;
            var h10 = (map.islandIdMap[z * N + (x + 1)] === isl.id ? getH(x + 1, z) : -0.06) * elevScale;
            var h11 = (map.islandIdMap[(z + 1) * N + (x + 1)] === isl.id ? getH(x + 1, z + 1) : -0.06) * elevScale;
            var h01 = (map.islandIdMap[(z + 1) * N + x] === isl.id ? getH(x, z + 1) : -0.06) * elevScale;
            if (h00 < 0 && h10 < 0 && h11 < 0 && h01 < 0) continue;

            var span = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00), Math.abs(h11 - h01), Math.abs(h11 - h10));
            var isCliff = span >= (BB.CLIFF_SLOPE * elevScale);
            var bank = isCliff ? CLIFF_BANK : LAND_BANK;
            var avg = Math.max(0, (h00 + h10 + h11 + h01) * 0.25);
            var acc = isCliff ? 0.96 : (0.56 + Math.min(0.32, avg * 0.12));

            var p00 = [x + 0.5, Math.max(-0.10, h00), z + 0.5];
            var p10 = [x + 1.5, Math.max(-0.10, h10), z + 0.5];
            var p11 = [x + 1.5, Math.max(-0.10, h11), z + 1.5];
            var p01 = [x + 0.5, Math.max(-0.10, h01), z + 1.5];
            tMb.pushTri(p00, p01, p11, bank, acc);
            tMb.pushTri(p00, p11, p10, bank, acc);
          }
        }

        // Sparse High-Detail Coastal Architecture (houses/lighthouses/bunkers)
        var bMb = new MeshBuilder();
        var houses = isl.props.houses;
        for (var h = 0; h < houses.length; h++) {
          var hs = houses[h];
          var sc = hs.scale || 1.0;
          if (hs.kind === 'LIGHTHOUSE_COMPLEX') {
            bMb.addBox(hs.x - 0.18 * sc, hs.y, hs.z, 0.56 * sc, 0.14 * sc, 0.44 * sc, LAND_BANK, 0.85, hs.yaw);
            bMb.addBox(hs.x - 0.24 * sc, hs.y + 0.14 * sc, hs.z, 0.36 * sc, 0.22 * sc, 0.32 * sc, HOUSE_BANK, 0.92, hs.yaw);
            bMb.addPyramid(hs.x - 0.24 * sc, hs.y + 0.36 * sc, hs.z, 0.42 * sc, 0.16 * sc, 0.36 * sc, FX_BANK, 0.94, hs.yaw);
            bMb.addCylinder(hs.x + 0.14 * sc, hs.y + 0.62 * sc, hs.z, 0.16 * sc, 0.11 * sc, 0.95 * sc, 10, 'Y', HOUSE_BANK, 1.00);
            bMb.addBox(hs.x + 0.14 * sc, hs.y + 1.08 * sc, hs.z, 0.28 * sc, 0.06 * sc, 0.28 * sc, 0.82, 1.00);
            bMb.addPyramid(hs.x + 0.14 * sc, hs.y + 1.14 * sc, hs.z, 0.24 * sc, 0.24 * sc, 0.24 * sc, FX_BANK, 1.00);
          } else if (hs.kind === 'RADAR_BUNKER') {
            bMb.addBox(hs.x, hs.y, hs.z, 0.64 * sc, 0.20 * sc, 0.54 * sc, LAND_BANK, 0.88, hs.yaw);
            bMb.addBox(hs.x, hs.y + 0.20 * sc, hs.z, 0.44 * sc, 0.24 * sc, 0.40 * sc, HOUSE_BANK, 0.96, hs.yaw);
            bMb.addCylinder(hs.x, hs.y + 0.56 * sc, hs.z, 0.20 * sc, 0.10 * sc, 0.26 * sc, 10, 'Y', 0.82, 1.00);
          } else { // COASTAL_VILLA
            bMb.addBox(hs.x, hs.y, hs.z, 0.60 * sc, 0.12 * sc, 0.50 * sc, LAND_BANK, 0.82, hs.yaw);
            bMb.addBox(hs.x, hs.y + 0.12 * sc, hs.z, 0.46 * sc, 0.28 * sc, 0.36 * sc, HOUSE_BANK, 0.94, hs.yaw);
            bMb.addBox(hs.x + 0.28 * sc, hs.y + 0.12 * sc, hs.z, 0.18 * sc, 0.16 * sc, 0.28 * sc, HOUSE_BANK, 0.86, hs.yaw);
            bMb.addPyramid(hs.x, hs.y + 0.40 * sc, hs.z, 0.52 * sc, 0.24 * sc, 0.42 * sc, FX_BANK, 0.96, hs.yaw);
          }
        }

        // Dense Multi-Tier Forests
        var treeMb = new MeshBuilder();
        var trees = isl.props.trees;
        for (var tr = 0; tr < trees.length; tr++) {
          var tObj = trees[tr];
          var ts = tObj.scale || 1.0;
          if (tObj.kind === 'PINE') {
            treeMb.addCylinder(tObj.x, tObj.y + 0.10 * ts, tObj.z, 0.04 * ts, 0.03 * ts, 0.20 * ts, 5, 'Y', LAND_BANK, 0.65);
            treeMb.addPyramid(tObj.x, tObj.y + 0.16 * ts, tObj.z, 0.32 * ts, 0.36 * ts, 0.32 * ts, TREE_PINE, 0.90, tObj.yaw);
            treeMb.addPyramid(tObj.x, tObj.y + 0.36 * ts, tObj.z, 0.24 * ts, 0.32 * ts, 0.24 * ts, TREE_PINE, 0.96, tObj.yaw + 0.6);
            treeMb.addPyramid(tObj.x, tObj.y + 0.54 * ts, tObj.z, 0.16 * ts, 0.24 * ts, 0.16 * ts, TREE_PINE, 1.00, tObj.yaw + 1.2);
          } else if (tObj.kind === 'BROADLEAF') {
            treeMb.addCylinder(tObj.x, tObj.y + 0.12 * ts, tObj.z, 0.05 * ts, 0.035 * ts, 0.24 * ts, 5, 'Y', LAND_BANK, 0.68);
            treeMb.addCylinder(tObj.x, tObj.y + 0.34 * ts, tObj.z, 0.20 * ts, 0.12 * ts, 0.28 * ts, 6, 'Y', TREE_BROAD, 0.95);
          } else {
            treeMb.addPyramid(tObj.x, tObj.y + 0.02 * ts, tObj.z, 0.28 * ts, 0.20 * ts, 0.28 * ts, TREE_BROAD, 0.85, tObj.yaw);
          }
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

    // High-Res 320x320 3-Pass Chaikin Coastline Borders + Rocky Cliff Contour Escarpments (ZERO roads)
    buildCoastlineLines: function (map) {
      var N = BB.MAP_SIZE;
      var subN = N * 2;
      var mask = map.coastField;
      var rawEdges = [];
      var adj = {};
      function vk(x, y) { return y * (subN + 1) + x; }

      for (var sy = 0; sy < subN; sy++) {
        for (var sx = 0; sx < subN; sx++) {
          var l = mask[sy * subN + sx];
          if (sx + 1 < subN && mask[sy * subN + sx + 1] !== l) {
            rawEdges.push([vk(sx + 1, sy), vk(sx + 1, sy + 1), sx + 1, sy, sx + 1, sy + 1]);
          }
          if (sy + 1 < subN && mask[(sy + 1) * subN + sx] !== l) {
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
      var coastCol = [0.76, 0.90, 0.96, 0.92];
      var cliffCol = [0.88, 0.78, 0.62, 0.62];

      for (var ei = 0; ei < rawEdges.length; ei++) {
        if (used[ei]) continue;
        used[ei] = 1;
        var se = rawEdges[ei];
        var pts = [[se[2] * 0.5, se[3] * 0.5], [se[4] * 0.5, se[5] * 0.5]];
        var curVk = se[1];
        var closed = false, guard = 0;
        while (guard++ < 6000) {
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
        // 3-pass Chaikin smoothing for silky-smooth organic archipelago coastlines
        pts = chaikinPass(pts, closed, !closed, !closed);
        pts = chaikinPass(pts, closed, !closed, !closed);
        pts = chaikinPass(pts, closed, !closed, !closed);
        var count = closed ? pts.length : pts.length - 1;
        for (var p = 0; p < count; p += 1) {
          var a = pts[p], b = pts[(p + 1) % pts.length];
          lb.addLine([a[0], 0.04, a[1]], [b[0], 0.04, b[1]], coastCol);
        }
      }

      // Dramatic Cliff Escarpment Crest Contour Lines
      for (var gz = 0; gz < N - 1; gz++) {
        for (var gx = 0; gx < N - 1; gx++) {
          var idx = gz * N + gx;
          if (!map.cliffMask[idx]) continue;
          var hy = map.heightMap[idx] * 3.1;
          if (map.cliffMask[idx + 1]) lb.addLine([gx + 0.5, hy, gz + 0.5], [gx + 1.5, map.heightMap[idx + 1] * 3.1, gz + 0.5], cliffCol);
          if (map.cliffMask[idx + N]) lb.addLine([gx + 0.5, hy, gz + 0.5], [gx + 0.5, map.heightMap[idx + N] * 3.1, gz + 1.5], cliffCol);
        }
      }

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
          mb.addBox(pf.x + 0.35, pf.y + pf.scaleY * 0.55, pf.z - 0.25, pf.scaleX * 0.65, pf.scaleY * 0.55, pf.scaleZ * 0.65, bank, acc * 1.05, wz.rot);
        }

        var ringCol = isStorm ? [0.95, 0.74, 0.38, 0.38] : [0.54, 0.72, 0.85, 0.32];
        var segs = 36;
        var cosR = Math.cos(wz.rot), sinR = Math.sin(wz.rot);
        for (var s = 0; s < segs; s += 2) {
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
          var rainCol = [0.68, 0.78, 0.96, 0.32];
          for (var rs = 0; rs < 16; rs++) {
            var ra = (rs / 16) * Math.PI * 2;
            var rr = ((rs * 37) % 10) * 0.1 * wz.rx * 0.75;
            var rx = wz.cx + Math.cos(ra) * rr;
            var rz = wz.cz + Math.sin(ra) * rr;
            wLb.addLine([rx, 0.04, rz], [rx + 0.45, 1.2, rz - 0.25], rainCol);
          }
        }
      }
      return { fogMesh: fogMb.toFloat32(), stormMesh: stormMb.toFloat32(), weatherLines: wLb.toFloat32() };
    },

    buildGridLines: function () {
      var lb = new LineBuilder();
      var colMajor = [0.22, 0.32, 0.42, 0.40];
      var colMinor = [0.12, 0.18, 0.24, 0.22];
      var N = BB.MAP_SIZE;
      for (var x = 0; x <= N; x += 4) {
        lb.addLine([x, 0.008, 0], [x, 0.008, N], (x % 20 === 0) ? colMajor : colMinor);
      }
      for (var z = 0; z <= N; z += 4) {
        lb.addLine([0, 0.008, z], [N, 0.008, z], (z % 20 === 0) ? colMajor : colMinor);
      }
      return lb.toFloat32();
    },

    buildTacticalLines: function (sanitizedState, uiContext, timeSec, cam, shipVisuals) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};
      var map = sanitizedState.map;

      // 1. Subtle animated ocean wave crests within active camera span
      var viewSpan = Math.min(62, Math.max(16, (cam ? cam.distance : 40) * 0.78));
      var minWX = Math.max(1, Math.floor((cam ? cam.targetX : 80) - viewSpan));
      var maxWX = Math.min(BB.MAP_SIZE - 1, Math.ceil((cam ? cam.targetX : 80) + viewSpan));
      var minWZ = Math.max(1, Math.floor((cam ? cam.targetZ : 120) - viewSpan));
      var maxWZ = Math.min(BB.MAP_SIZE - 1, Math.ceil((cam ? cam.targetZ : 120) + viewSpan));
      var waveStep = viewSpan > 38 ? 6 : 3;
      var waveCol = [0.24, 0.44, 0.58, 0.28];
      var drift = (timeSec * 0.55) % 2.0;
      for (var wz = minWZ; wz <= maxWZ; wz += waveStep) {
        for (var wx = minWX; wx <= maxWX; wx += waveStep) {
          if (BB.MapGenerator.isLand(map, wx, wz)) continue;
          if (Math.sin(wx * 0.5 + wz * 0.4 + timeSec * 1.4) > 0.0) {
            var ox = wx + drift * 0.3;
            lb.addLine([ox - 0.36, 0.014, wz], [ox + 0.36, 0.014, wz], waveCol);
          }
        }
      }

      // 2. Secret Deployment Boundary during DEPLOY phase
      if (sanitizedState.phase === 'DEPLOY') {
        var zone = BB.ZONES[sanitizedState.activeSide];
        if (zone) {
          var zCol = [0.38, 1.0, 0.88, 0.72];
          lb.addLine([2, 0.06, zone.minZ], [BB.MAP_SIZE - 2, 0.06, zone.minZ], zCol);
          lb.addLine([2, 0.06, zone.maxZ], [BB.MAP_SIZE - 2, 0.06, zone.maxZ], zCol);
        }
      }

      // 3. Active Orbital Satellite & Carrier Aerial Recon Zones
      var rZones = (sanitizedState.reconZones || []).concat(sanitizedState.satelliteZones || []);
      for (var rz = 0; rz < rZones.length; rz++) {
        var zn = rZones[rz];
        var zc = zn.isSatellite ? [0.46, 0.96, 1.0, 0.72] : [0.48, 0.82, 1.0, 0.65];
        lb.addClippedCircle(zn.x, 0.08, zn.z, zn.radius, 72, zc, zn.isSatellite);
        lb.addLine([zn.x - 1.2, 0.1, zn.z], [zn.x + 1.2, 0.1, zn.z], zc);
        lb.addLine([zn.x, 0.1, zn.z - 1.2], [zn.x, 0.1, zn.z + 1.2], zc);
      }

      // 4. ESM & Incoming Cruise Missile Bearing Clue Vectors (Blind Bearing Core!)
      var clues = sanitizedState.bearingClues || [];
      for (var ci = 0; ci < clues.length; ci++) {
        var cl = clues[ci];
        var isMsl = cl.kind === 'MISSILE_BEARING';
        var bCol = isMsl ? [1.0, 0.42, 0.36, 0.78] : [1.0, 0.78, 0.32, 0.68];
        var steps = 28;
        for (var s = 0; s < steps; s += 2) {
          var t0 = (s / steps) * cl.length;
          var t1 = ((s + 1.15) / steps) * cl.length;
          var x0 = BB.clamp(cl.ox + Math.cos(cl.angle) * t0, 0.2, BB.MAP_SIZE - 0.2);
          var z0 = BB.clamp(cl.oz + Math.sin(cl.angle) * t0, 0.2, BB.MAP_SIZE - 0.2);
          var x1 = BB.clamp(cl.ox + Math.cos(cl.angle) * t1, 0.2, BB.MAP_SIZE - 0.2);
          var z1 = BB.clamp(cl.oz + Math.sin(cl.angle) * t1, 0.2, BB.MAP_SIZE - 0.2);
          lb.addLine([x0, 0.09, z0], [x1, 0.09, z1], bCol);
        }
      }

      // 5. Friendly & Sonar-Detected Sea Mine Trigger Rings
      var mines = sanitizedState.mines || [];
      for (var mi = 0; mi < mines.length; mi++) {
        var mn = mines[mi];
        var mCol = mn.side === sanitizedState.viewerSide ? [0.95, 0.52, 0.86, 0.65] : [1.0, 0.32, 0.32, 0.90];
        lb.addClippedCircle(mn.x, 0.05, mn.z, mn.triggerRadius, 24, mCol, true);
      }

      // 6. Selected Ship: Highlight, Live Slewing Turret Ray, Weapon Range Ring, or Directional Radar Cone
      var selId = ctx.selectedShipId;
      var selShip = selId ? sanitizedState.ships[selId] : null;
      if (selShip && !selShip.sunk) {
        var pulse = 0.78 + 0.22 * Math.sin(timeSec * 5.0);
        lb.addCornerBrackets(selShip.x, 0.06, selShip.z, selShip.length, selShip.beam, selShip.heading, [0.35, 1.0, 0.90, pulse]);

        // Live Cursor-Tracking Slewing Turret Ray
        var vis = shipVisuals && shipVisuals[selShip.id];
        var curTurret = vis ? vis.turretYaw : selShip.turretYaw;
        if (ctx.commandMode === 'ATTACK' || selShip.classId === 'BB' || selShip.classId === 'CA' || selShip.classId === 'DD') {
          var aimCol = [1.0, 0.86, 0.38, 0.65];
          var rLen = Math.min(18, BB.getEffectiveWeaponRange(selShip, selShip.selectedWeaponId) || 12);
          var ax = BB.clamp(selShip.x + Math.cos(curTurret) * rLen, 0.2, BB.MAP_SIZE - 0.2);
          var az = BB.clamp(selShip.z + Math.sin(curTurret) * rLen, 0.2, BB.MAP_SIZE - 0.2);
          lb.addLine([selShip.x, 0.42, selShip.z], [ax, 0.14, az], aimCol);
        }

        // Island-Occluded Directional Radar Cone (active or aiming in RADAR mode)
        var cone = ctx.activeRadarCone;
        if (cone && cone.length >= 2) {
          var clearCol = [0.34, 0.96, 0.88, 0.80];
          var shadowCol = [0.95, 0.42, 0.32, 0.26];
          var maxR = BB.getEffectiveRadarRange(selShip);
          lb.addLine([selShip.x, 0.07, selShip.z], [cone[0].x, 0.07, cone[0].z], clearCol);
          lb.addLine([selShip.x, 0.07, selShip.z], [cone[cone.length - 1].x, 0.07, cone[cone.length - 1].z], clearCol);
          for (var c = 0; c < cone.length - 1; c++) {
            var pA = cone[c], pB = cone[c + 1];
            lb.addLine([pA.x, 0.07, pA.z], [pB.x, 0.07, pB.z], (pA.blocked || pB.blocked) ? [1.0, 0.76, 0.32, 0.92] : clearCol);
            if (pA.blocked && c % 4 === 0) {
              var sxE = BB.clamp(selShip.x + Math.cos(pA.ang) * maxR, 0.2, BB.MAP_SIZE - 0.2);
              var szE = BB.clamp(selShip.z + Math.sin(pA.ang) * maxR, 0.2, BB.MAP_SIZE - 0.2);
              lb.addLine([pA.x, 0.06, pA.z], [sxE, 0.06, szE], shadowCol);
            }
          }
          var sIdx = Math.min(cone.length - 1, Math.floor(((timeSec * 0.45) % 1.0) * (cone.length - 1)));
          lb.addLine([selShip.x, 0.08, selShip.z], [cone[sIdx].x, 0.08, cone[sIdx].z], [0.7, 1.0, 0.96, 0.9]);
        }

        // Strict Weapon Effective Range Ring OR Move Speed Radius
        if (ctx.commandMode === 'MOVE') {
          var spd = BB.getEffectiveSpeed(selShip);
          lb.addClippedCircle(selShip.x, 0.06, selShip.z, spd, 88, [0.42, 1.0, 0.88, 0.72], true);
        } else if (ctx.commandMode === 'ATTACK') {
          var wpn = BB.WEAPONS[selShip.selectedWeaponId];
          if (wpn) {
            var effR = BB.getEffectiveWeaponRange(selShip, wpn.id);
            if (wpn.tier === BB.WEAPON_TIERS.MAP_WIDE) {
              var mwCol = [1.0, 0.62, 0.25, 0.70];
              lb.addClippedCircle(selShip.x, 0.06, selShip.z, 40, 96, mwCol, true);
              lb.addClippedCircle(selShip.x, 0.06, selShip.z, 85, 128, mwCol, true);
            } else {
              lb.addClippedCircle(selShip.x, 0.06, selShip.z, effR, 128, wpn.color, wpn.silent);
              if (wpn.losBlocked) {
                var fireLos = BB.MapGenerator.computeOccludedRadarCone(map, selShip.x, selShip.z, 0, Math.PI, effR, 96);
                for (var fl = 0; fl < fireLos.length - 1; fl++) {
                  lb.addLine([fireLos[fl].x, 0.07, fireLos[fl].z], [fireLos[fl + 1].x, 0.07, fireLos[fl + 1].z], [1.0, 0.84, 0.36, 0.44]);
                }
              }
            }
          }
        }
      }

      // 7. Hover Previews: Satellite Ring, Carrier Air Recon Ring, A* Path, Attack Line
      if (ctx.hoverPos && ctx.hoverPos.inBounds) {
        var hp = ctx.hoverPos;
        if (ctx.commandMode === 'SATELLITE') {
          lb.addClippedCircle(hp.rawX, 0.12, hp.rawZ, BB.SATELLITE.RADIUS, 64, [0.46, 0.96, 1.0, 0.88], true);
        } else if (ctx.commandMode === 'ATTACK' && selShip) {
          var wpnH = BB.WEAPONS[selShip.selectedWeaponId];
          if (wpnH) {
            var arcCol = wpnH.color;
            lb.addLine([selShip.x, 0.35, selShip.z], [hp.rawX, 0.15, hp.rawZ], [arcCol[0], arcCol[1], arcCol[2], 0.65]);
            lb.addClippedCircle(hp.rawX, 0.12, hp.rawZ, wpnH.reconRadius > 0 ? wpnH.reconRadius : 2.5, 36, arcCol, wpnH.reconRadius > 0);
          }
        } else if (ctx.previewPath && ctx.previewPath.length >= 2) {
          var pCol = [0.42, 1.0, 0.88, 0.92];
          for (var pi = 0; pi < ctx.previewPath.length - 1; pi++) {
            lb.addLine([ctx.previewPath[pi].x, 0.09, ctx.previewPath[pi].z], [ctx.previewPath[pi + 1].x, 0.09, ctx.previewPath[pi + 1].z], pCol);
          }
          var lastP = ctx.previewPath[ctx.previewPath.length - 1];
          lb.addClippedCircle(lastP.x, 0.09, lastP.z, 1.1, 24, pCol, false);
        }
      }

      // 8. Live Combat FX Trails (Shells, Missiles, Airstrikes, Aegis Intercepts, Blasts)
      var nowMs = Date.now();
      var fxs = sanitizedState.fxEvents || [];
      for (var fi = fxs.length - 1; fi >= 0; fi--) {
        var fx = fxs[fi];
        var age = (nowMs - fx.bornAt) * 0.001;
        if (age > 2.2) {
          fxs.splice(fi, 1);
          continue;
        }
        var alpha = Math.max(0, 1.0 - age / 2.2);
        if (fx.kind === 'HIT_BLAST' || fx.kind === 'SINK_BLAST' || fx.kind === 'MINE_BLAST' || fx.kind === 'SPLASH' || fx.kind === 'SAT_SCAN') {
          var rad = (fx.kind === 'SAT_SCAN' ? BB.SATELLITE.RADIUS : (fx.kind === 'SINK_BLAST' ? 4.2 : 2.4)) * Math.min(1.0, age * 2.2);
          var fxCol = fx.kind === 'SPLASH' ? [0.65, 0.88, 1.0, alpha] : (fx.kind === 'SAT_SCAN' ? [0.46, 0.96, 1.0, alpha] : [1.0, 0.48, 0.24, alpha]);
          lb.addClippedCircle(fx.x1, 0.14, fx.z1, rad, 32, fxCol, false);
        } else {
          var fCol = fx.kind === 'AEGIS_INTERCEPT' ? [0.45, 0.92, 1.0, alpha] : [1.0, 0.65, 0.28, alpha];
          var arcH = fx.kind === 'MISSILE' || fx.kind === 'AIR_STRIKE' ? 4.5 : (fx.kind === 'SHELL' ? 2.2 : 0.1);
          var mx = (fx.x1 + fx.x2) * 0.5, mz = (fx.z1 + fx.z2) * 0.5;
          lb.addLine([fx.x1, 0.35, fx.z1], [mx, arcH, mz], fCol);
          lb.addLine([mx, arcH, mz], [fx.x2, 0.20, fx.z2], fCol);
        }
      }

      return lb.toFloat32();
    }
  };
})(window.BB = window.BB || {});
