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

  MeshBuilder.prototype.pushTriSmooth = function (p1, n1, p2, n2, p3, n3, matBank, accent) {
    var d = this.data;
    d.push(p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], matBank, accent);
    d.push(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], matBank, accent);
    d.push(p3[0], p3[1], p3[2], n3[0], n3[1], n3[2], matBank, accent);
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

  MeshBuilder.prototype.addEllipsoid = function (cx, cy, cz, rx, ry, rz, latSegs, lonSegs, matBank, accent) {
    var lats = latSegs || 6;
    var lons = lonSegs || 10;
    var d = this.data;
    function pt(latFrac, lonFrac) {
      var phi = (latFrac - 0.5) * Math.PI;
      var theta = lonFrac * Math.PI * 2;
      var cp = Math.cos(phi), sp = Math.sin(phi);
      var ct = Math.cos(theta), st = Math.sin(theta);
      var nx = cp * ct / Math.max(0.05, rx);
      var ny = sp / Math.max(0.05, ry);
      var nz = cp * st / Math.max(0.05, rz);
      var nLen = Math.hypot(nx, ny, nz) || 1;
      return [
        cx + cp * ct * rx,
        cy + sp * ry,
        cz + cp * st * rz,
        nx / nLen, ny / nLen, nz / nLen
      ];
    }
    for (var i = 0; i < lats; i++) {
      var la0 = i / lats, la1 = (i + 1) / lats;
      for (var j = 0; j < lons; j++) {
        var lo0 = j / lons, lo1 = (j + 1) / lons;
        var a = pt(la0, lo0), b = pt(la0, lo1), c = pt(la1, lo1), q = pt(la1, lo0);
        if (i > 0) {
          d.push(a[0], a[1], a[2], a[3], a[4], a[5], matBank, accent);
          d.push(b[0], b[1], b[2], b[3], b[4], b[5], matBank, accent);
          d.push(c[0], c[1], c[2], c[3], c[4], c[5], matBank, accent);
        }
        if (i < lats - 1) {
          d.push(a[0], a[1], a[2], a[3], a[4], a[5], matBank, accent);
          d.push(c[0], c[1], c[2], c[3], c[4], c[5], matBank, accent);
          d.push(q[0], q[1], q[2], q[3], q[4], q[5], matBank, accent);
        }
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
      var baseProcLengths = { CV: 5.4, BB: 4.9, CA: 3.9, DD: 3.2, SS: 2.9, FSG: 2.2 };
      var len = baseProcLengths[classId] || 3.2;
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

          // [2] ISLAND (0.0..+0.9) — Main Island Superstructure + Bridge + Stacked Aircraft
          secBuilders[2].addLoftX([
            { x: 0.00, pts: hullCross(0.02, 0.36, 0.49, 0.72) },
            { x: 0.90, pts: hullCross(0.02, 0.36, 0.48, 0.70) }
          ], HULL, 0.85);
          secBuilders[2].addBox(0.45, 0.36, 0.05, 0.90, 0.08, 1.32, DECK, 0.96);
          secBuilders[2].addBox(0.32, 0.44, 0.44, 0.76, 0.42, 0.24, DETAIL, 1.00);
          secBuilders[2].addBox(0.38, 0.86, 0.44, 0.34, 0.22, 0.18, DETAIL, 1.00);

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

        case 'SS': { // 3 Compartments, length 2.90 — centered around y=0 so Surfaced sits HALF above water!
          // [0] BOW_TUBES (+0.48..+1.45)
          secBuilders[0].addLoftX([
            { x: 0.48, pts: circleCross(0.00, 0.24, 14) },
            { x: 1.15, pts: circleCross(0.00, 0.17, 14) },
            { x: 1.46, pts: circleCross(0.00, 0.025, 14) }
          ], SUB, 0.94);
          secBuilders[0].addBox(0.92, 0.00, 0, 0.16, 0.04, 0.56, DETAIL, 0.92); // Bow hydroplanes
          // [1] CONNING_SAIL (-0.48..+0.48)
          secBuilders[1].addLoftX([
            { x: -0.48, pts: circleCross(0.00, 0.24, 14) },
            { x:  0.48, pts: circleCross(0.00, 0.24, 14) }
          ], SUB, 0.92);
          secBuilders[1].addBox(0.12, 0.20, 0, 0.48, 0.38, 0.16, DETAIL, 1.00);
          secBuilders[1].addBox(0.14, 0.38, 0, 0.14, 0.04, 0.46, DETAIL, 0.95);
          secBuilders[1].addCylinder(0.22, 0.65, 0, 0.028, 0.02, 0.24, 6, 'Y', DETAIL, 1.00);
          secBuilders[1].addBox(-0.24, 0.22, -0.08, 0.26, 0.05, 0.10, DETAIL, 0.94);
          secBuilders[1].addBox(-0.24, 0.22,  0.08, 0.26, 0.05, 0.10, DETAIL, 0.94);
          // [2] STERN_DRIVE (-1.45..-0.48)
          secBuilders[2].addLoftX([
            { x: -1.44, pts: circleCross(0.00, 0.035, 14) },
            { x: -1.04, pts: circleCross(0.00, 0.16, 14) },
            { x: -0.48, pts: circleCross(0.00, 0.24, 14) }
          ], SUB, 0.92);
          secBuilders[2].addBox(-1.26, -0.10, 0, 0.16, 0.42, 0.04, DETAIL, 0.95);
          secBuilders[2].addBox(-1.26, -0.01, 0, 0.16, 0.04, 0.42, DETAIL, 0.95);

          radarDish = { mesh: buildRadarMastMesh(0.95, DETAIL), ox: 0.10, oy: 0.56, oz: 0, secIdx: 1 };
          break;
        }
      }

      var ret = {
        sections: secBuilders.map(function (b) { return b.toFloat32(); }),
        secCenters: secCenters,
        turrets: turrets,
        radarDish: radarDish,
        baseProcLength: len
      };
      if (classId === 'CV') {
        ret.shipMeta = {
          flightDeck: { minX: -2.52, maxX: 2.52, y: 0.44, centerZ: 0.02, width: 1.16, islandZ: 0.44 },
          deckSurfaceY: 0.44,
          hasSkiJump: false,
          islandBox: { minX: -0.25, maxX: 0.72, minZ: 0.30, maxZ: 0.58 },
          deckProfileY: [{ x: -2.52, y: 0.44 }, { x: 2.52, y: 0.44 }],
          carrierFighterRatio: BB.AIRCRAFT_TO_CV_RATIO || 0.078
        };
        ret.bounds = { min: [-2.70, 0, -0.68], max: [2.70, 1.32, 0.68] };
      }
      return ret;
    },

    buildDamagePlumeMesh: function () {
      var mb = new MeshBuilder();
      var FX = 0.85;
      mb.addPyramid(0, 0.02, 0, 0.34, 0.52, 0.34, FX, 1.00);
      mb.addBox(0.06, 0.42, -0.05, 0.24, 0.36, 0.24, FX, 0.82, 0.4);
      mb.addBox(-0.08, 0.72, 0.06, 0.28, 0.38, 0.28, FX, 0.65, -0.3);
      return mb.toFloat32();
    },

    // 2D camera-facing ASCII flame billboard card (XY plane, normal +Z, bank=0.88)
    buildFireSpriteMesh: function () {
      var mb = new MeshBuilder();
      var F = 0.88;
      var n = [0, 0, 1];
      // Outer flame tongue silhouette (lower bright base -> tapered upper flicker tip)
      mb.pushTriSmooth([-0.36, 0.00, 0], n, [0.36, 0.00, 0], n, [0.42, 0.38, 0], n, F, 0.86);
      mb.pushTriSmooth([-0.36, 0.00, 0], n, [0.42, 0.38, 0], n, [-0.42, 0.38, 0], n, F, 0.84);
      mb.pushTriSmooth([-0.42, 0.38, 0], n, [0.42, 0.38, 0], n, [0.22, 0.78, 0], n, F, 0.68);
      mb.pushTriSmooth([-0.42, 0.38, 0], n, [0.22, 0.78, 0], n, [-0.22, 0.78, 0], n, F, 0.66);
      mb.pushTriSmooth([-0.22, 0.78, 0], n, [0.22, 0.78, 0], n, [0.02, 1.15, 0], n, F, 0.48);
      // Secondary side licks
      mb.pushTriSmooth([-0.42, 0.22, 0], n, [-0.14, 0.28, 0], n, [-0.34, 0.74, 0], n, F, 0.58);
      mb.pushTriSmooth([0.14, 0.28, 0], n, [0.42, 0.22, 0], n, [0.34, 0.74, 0], n, F, 0.58);
      // White-hot inner core
      mb.pushTriSmooth([-0.18, 0.04, 0.01], n, [0.18, 0.04, 0.01], n, [0.0, 0.52, 0.01], n, F, 1.00);
      return mb.toFloat32();
    },

    // 2D camera-facing ASCII smoke puff billboard card (XY plane, normal +Z, bank=0.79)
    buildSmokeSpriteMesh: function () {
      var mb = new MeshBuilder();
      var S = 0.79;
      var n = [0, 0, 1];
      var lobes = [
        { cx: 0.00, cy: 0.00, rx: 0.46, ry: 0.40, acc: 0.76 },
        { cx: -0.26, cy: -0.06, rx: 0.32, ry: 0.28, acc: 0.58 },
        { cx: 0.28, cy: 0.04, rx: 0.34, ry: 0.30, acc: 0.54 },
        { cx: 0.05, cy: 0.26, rx: 0.34, ry: 0.28, acc: 0.46 }
      ];
      for (var li = 0; li < lobes.length; li++) {
        var lb = lobes[li];
        var segs = 10;
        var z = li * 0.002;
        for (var k = 0; k < segs; k++) {
          var a0 = (k / segs) * Math.PI * 2;
          var a1 = ((k + 1) / segs) * Math.PI * 2;
          mb.pushTriSmooth(
            [lb.cx, lb.cy, z], n,
            [lb.cx + Math.cos(a0) * lb.rx, lb.cy + Math.sin(a0) * lb.ry, z], n,
            [lb.cx + Math.cos(a1) * lb.rx, lb.cy + Math.sin(a1) * lb.ry, z], n,
            S, lb.acc
          );
        }
      }
      return mb.toFloat32();
    },

    buildSeaMineMesh: function () {
      var mb = new MeshBuilder();
      var FX = 0.86;
      mb.addEllipsoid(0, 0, 0, 0.22, 0.22, 0.22, 6, 8, 0.26, 0.95);
      mb.addPyramid(0, 0.18, 0, 0.14, 0.18, 0.14, FX, 1.00);
      mb.addBox(0, 0.0, 0, 0.58, 0.05, 0.05, FX, 0.96);
      mb.addBox(0, 0.0, 0, 0.05, 0.05, 0.58, FX, 0.96);
      return mb.toFloat32();
    },

    buildShellMesh: function () {
      var mb = new MeshBuilder();
      mb.addCylinder(-0.10, 0, 0, 0.085, 0.085, 0.36, 8, 'X', 0.82, 0.98);
      mb.addCylinder(0.18, 0, 0, 0.085, 0.015, 0.22, 8, 'X', 0.88, 1.00);
      mb.addPyramid(-0.34, 0, 0, 0.10, 0.08, 0.10, 0.88, 1.00);
      return mb.toFloat32();
    },

    buildMissileMesh: function () {
      var mb = new MeshBuilder();
      mb.addCylinder(0, 0, 0, 0.09, 0.09, 0.68, 8, 'X', 0.82, 1.00);
      mb.addCylinder(0.45, 0, 0, 0.09, 0.012, 0.24, 8, 'X', 0.86, 1.00);
      mb.addBox(-0.16, 0, 0, 0.26, 0.02, 0.44, 0.82, 0.96);
      mb.addBox(-0.16, 0, 0, 0.26, 0.44, 0.02, 0.82, 0.96);
      mb.addCylinder(-0.46, 0, 0, 0.05, 0.10, 0.24, 6, 'X', 0.88, 1.00);
      return mb.toFloat32();
    },

    buildTorpedoMesh: function () {
      var mb = new MeshBuilder();
      mb.addCylinder(0, 0, 0, 0.095, 0.095, 0.72, 10, 'X', 0.26, 0.95);
      mb.addCylinder(0.44, 0, 0, 0.095, 0.03, 0.18, 10, 'X', 0.82, 1.00);
      mb.addBox(-0.32, 0, 0, 0.18, 0.30, 0.03, 0.26, 0.98);
      mb.addBox(-0.32, 0, 0, 0.18, 0.03, 0.30, 0.26, 0.98);
      return mb.toFloat32();
    },

    buildRocketMesh: function () {
      var mb = new MeshBuilder();
      mb.addCylinder(0, 0, 0, 0.08, 0.08, 0.50, 7, 'X', 0.26, 0.98);
      mb.addCylinder(0.32, 0, 0, 0.10, 0.05, 0.16, 7, 'X', 0.86, 1.00);
      return mb.toFloat32();
    },

    buildAircraftMesh: function () {
      var mb = new MeshBuilder();
      var AIR = 0.82;
      var WING = 0.08;
      // Sleek twin-engine swept-wing naval jet oriented along +X nose, scaled (~0.68u) to match fighter.glb
      mb.addLoftX([
        { x: -0.34, pts: hullCross(0.01, 0.08, 0.06, 0.8) },
        { x:  0.04, pts: hullCross(0.00, 0.10, 0.075, 0.8) },
        { x:  0.24, pts: hullCross(0.01, 0.07, 0.04, 0.7) },
        { x:  0.34, pts: hullCross(0.02, 0.045, 0.01, 0.6) }
      ], AIR, 0.98);
      // Canopy
      mb.addEllipsoid(0.14, 0.10, 0, 0.11, 0.032, 0.032, 4, 6, 0.26, 1.00);
      // Swept Main Wings (~0.55u wingspan)
      mb.addBox(-0.04, 0.045, -0.17, 0.18, 0.015, 0.24, WING, 0.98, 0.34);
      mb.addBox(-0.04, 0.045,  0.17, 0.18, 0.015, 0.24, WING, 0.98, -0.34);
      // Twin canted tails & horizontal stabilizers
      mb.addBox(-0.26, 0.048, -0.09, 0.10, 0.014, 0.13, WING, 0.95, 0.28);
      mb.addBox(-0.26, 0.048,  0.09, 0.10, 0.014, 0.13, WING, 0.95, -0.28);
      mb.addBox(-0.25, 0.11, -0.06, 0.10, 0.11, 0.016, AIR, 1.00, 0, -0.22);
      mb.addBox(-0.25, 0.11,  0.06, 0.10, 0.11, 0.016, AIR, 1.00, 0, -0.22);
      return mb.toFloat32();
    },

    buildJetAfterburnerMesh: function () {
      var mb = new MeshBuilder();
      // Tapered hot core + outer plume oriented backward along -X from nozzle origin (0,0,0)
      mb.addLoftX([
        { x: -0.46, pts: hullCross(-0.002, 0.002, 0.002, 0.9) },
        { x: -0.22, pts: hullCross(-0.018, 0.018, 0.018, 0.9) },
        { x: -0.08, pts: hullCross(-0.026, 0.026, 0.026, 0.9) },
        { x:  0.00, pts: hullCross(-0.016, 0.016, 0.016, 0.9) }
      ], 0.88, 1.00);
      mb.addLoftX([
        { x: -0.26, pts: hullCross(-0.002, 0.002, 0.002, 0.9) },
        { x: -0.09, pts: hullCross(-0.013, 0.013, 0.013, 0.9) },
        { x:  0.00, pts: hullCross(-0.011, 0.011, 0.011, 0.9) }
      ], 0.88, 1.00);
      return mb.toFloat32();
    },

    buildBombMesh: function () {
      var mb = new MeshBuilder();
      mb.addEllipsoid(0, 0, 0, 0.20, 0.09, 0.09, 5, 8, 0.88, 1.00);
      mb.addBox(-0.18, 0, 0, 0.10, 0.18, 0.02, 0.82, 0.98);
      mb.addBox(-0.18, 0, 0, 0.10, 0.02, 0.18, 0.82, 0.98);
      return mb.toFloat32();
    },

    buildProjectileMesh: function () {
      return BB.MeshLibrary.buildMissileMesh();
    },

    // Silky-Smooth 2D Catmull-Rom Bicubic Micro-Grid Island Meshes with Analytical Normals & Chaikin Contours
    buildIslandMeshes: function (map) {
      var N = BB.MAP_SIZE;
      var subN = N * 2;
      var LAND_BANK = 0.33;
      var CLIFF_BANK = 0.37;
      var HOUSE_BANK = 0.62;
      var TREE_PINE = 0.44;
      var TREE_BROAD = 0.49;
      var FX_BANK = 0.85;
      var elevScale = BB.ELEV_SCALE || 3.6;
      var ISO = 0.06;
      var subH = map.subHeight;

      function sampleSub(sx, sz) {
        var cx = sx < 0 ? 0 : (sx >= subN ? subN - 1 : sx);
        var cz = sz < 0 ? 0 : (sz >= subN ? subN - 1 : sz);
        return subH ? subH[cz * subN + cx] : map.heightMap[(cz >> 1) * N + (cx >> 1)];
      }

      function catmullRom(p0, p1, p2, p3, t) {
        var t2 = t * t, t3 = t2 * t;
        return 0.5 * (
          2 * p1 +
          (-p0 + p2) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
          (-p0 + 3 * p1 - 3 * p2 + p3) * t3
        );
      }

      function sampleBicubic(wx, wz) {
        var fx = wx * 2.0, fz = wz * 2.0;
        var ix = Math.floor(fx), iz = Math.floor(fz);
        var tx = fx - ix, tz = fz - iz;
        var r0 = catmullRom(sampleSub(ix - 1, iz - 1), sampleSub(ix, iz - 1), sampleSub(ix + 1, iz - 1), sampleSub(ix + 2, iz - 1), tx);
        var r1 = catmullRom(sampleSub(ix - 1, iz),     sampleSub(ix, iz),     sampleSub(ix + 1, iz),     sampleSub(ix + 2, iz),     tx);
        var r2 = catmullRom(sampleSub(ix - 1, iz + 1), sampleSub(ix, iz + 1), sampleSub(ix + 1, iz + 1), sampleSub(ix + 2, iz + 1), tx);
        var r3 = catmullRom(sampleSub(ix - 1, iz + 2), sampleSub(ix, iz + 2), sampleSub(ix + 1, iz + 2), sampleSub(ix + 2, iz + 2), tx);
        var v = catmullRom(r0, r1, r2, r3, tz);
        return v > 0 ? v : 0;
      }

      function sampleSmoothNormal(wx, wz) {
        var eps = 0.14;
        var hx0 = sampleBicubic(wx - eps, wz);
        var hx1 = sampleBicubic(wx + eps, wz);
        var hz0 = sampleBicubic(wx, wz - eps);
        var hz1 = sampleBicubic(wx, wz + eps);
        var nx = -((hx1 - hx0) / (2.0 * eps)) * elevScale;
        var ny = 1.0;
        var nz = -((hz1 - hz0) / (2.0 * eps)) * elevScale;
        var len = Math.hypot(nx, ny, nz) || 1.0;
        return [nx / len, ny / len, nz / len];
      }

      function lerpNorm(n0, n1, t) {
        var nx = n0[0] + (n1[0] - n0[0]) * t;
        var ny = n0[1] + (n1[1] - n0[1]) * t;
        var nz = n0[2] + (n1[2] - n0[2]) * t;
        var len = Math.hypot(nx, ny, nz) || 1.0;
        return [nx / len, ny / len, nz / len];
      }

      var results = [];
      for (var i = 0; i < map.islands.length; i++) {
        var isl = map.islands[i];
        var tMb = new MeshBuilder();
        var minX = Math.max(0, isl.bounds.minX - 2);
        var maxX = Math.min(N, isl.bounds.maxX + 2);
        var minZ = Math.max(0, isl.bounds.minZ - 2);
        var maxZ = Math.min(N, isl.bounds.maxZ + 2);

        // Adaptive micro-grid: 0.25u standard, 0.333u for mega-continents to keep frame times tiny while removing all blocky steps
        var cellStep = (isl.cells && isl.cells.length > 1300) ? (1.0 / 3.0) : 0.25;
        var cols = Math.max(1, Math.ceil((maxX - minX) / cellStep));
        var rows = Math.max(1, Math.ceil((maxZ - minZ) / cellStep));
        var stride = cols + 1;
        var hGrid = new Float32Array(stride * (rows + 1));
        var nGrid = new Array(stride * (rows + 1));

        for (var rz = 0; rz <= rows; rz++) {
          var wz = Math.min(maxZ, minZ + rz * cellStep);
          for (var cx = 0; cx <= cols; cx++) {
            var wx = Math.min(maxX, minX + cx * cellStep);
            var idx = rz * stride + cx;
            var hv = sampleBicubic(wx, wz);
            hGrid[idx] = hv;
            if (hv > ISO * 0.25) {
              nGrid[idx] = sampleSmoothNormal(wx, wz);
            }
          }
        }

        for (var gz = 0; gz < rows; gz++) {
          var z0 = minZ + gz * cellStep;
          var z1 = Math.min(maxZ, z0 + cellStep);
          var gridZ = BB.clamp(Math.floor((z0 + z1) * 0.5), 0, N - 1);
          for (var gx = 0; gx < cols; gx++) {
            var x0 = minX + gx * cellStep;
            var x1 = Math.min(maxX, x0 + cellStep);
            var gridX = BB.clamp(Math.floor((x0 + x1) * 0.5), 0, N - 1);
            var owner = map.islandIdMap[gridZ * N + gridX];
            if (owner >= 0 && owner !== isl.id) continue;

            var i00 = gz * stride + gx;
            var i10 = i00 + 1;
            var i01 = i00 + stride;
            var i11 = i01 + 1;
            var h00 = hGrid[i00], h10 = hGrid[i10], h11 = hGrid[i11], h01 = hGrid[i01];
            if (h00 < ISO && h10 < ISO && h11 < ISO && h01 < ISO) continue;

            var n00 = nGrid[i00] || sampleSmoothNormal(x0, z0);
            var n10 = nGrid[i10] || sampleSmoothNormal(x1, z0);
            var n11 = nGrid[i11] || sampleSmoothNormal(x1, z1);
            var n01 = nGrid[i01] || sampleSmoothNormal(x0, z1);

            var maxRaw = Math.max(h00, h10, h11, h01);
            var minRaw = Math.min(h00, h10, h11, h01);
            var span = (maxRaw - minRaw) * elevScale;
            var slopeFactor = Math.max(0, 1.0 - n00[1]);
            var isCliff = span >= (BB.CLIFF_SLOPE * elevScale * 0.48) || slopeFactor > 0.34;
            var bank = (isCliff || maxRaw > 0.96) ? CLIFF_BANK : LAND_BANK;
            var acc = isCliff ? 0.95 : (maxRaw > 1.05 ? 0.98 : (0.56 + Math.min(0.32, maxRaw * 0.25)));

            var corners = [
              { x: x0, z: z0, h: h00, n: n00 },
              { x: x1, z: z0, h: h10, n: n10 },
              { x: x1, z: z1, h: h11, n: n11 },
              { x: x0, z: z1, h: h01, n: n01 }
            ];
            var poly = [];
            for (var c = 0; c < 4; c++) {
              var a = corners[c];
              var b = corners[(c + 1) % 4];
              var aIn = a.h >= ISO;
              var bIn = b.h >= ISO;
              if (aIn) poly.push({ p: [a.x, (a.h - ISO) * elevScale, a.z], n: a.n });
              if (aIn !== bIn) {
                var t = (ISO - a.h) / (b.h - a.h);
                poly.push({
                  p: [a.x + (b.x - a.x) * t, 0.0, a.z + (b.z - a.z) * t],
                  n: lerpNorm(a.n, b.n, t)
                });
              }
            }
            if (poly.length >= 3) {
              for (var k = 1; k < poly.length - 1; k++) {
                tMb.pushTriSmooth(poly[0].p, poly[0].n, poly[k + 1].p, poly[k + 1].n, poly[k].p, poly[k].n, bank, acc);
              }
            }
          }
        }

        // Sparse High-Detail Coastal Architecture (Lighthouse, Radar Bunker, Villa — ZERO vehicles)
        var bMb = new MeshBuilder();
        var houses = isl.props.houses;
        for (var h = 0; h < houses.length; h++) {
          var hs = houses[h];
          var sc = hs.scale || 1.0;
          var baseY = Math.max(0.02, hs.y - ISO * elevScale);
          if (hs.kind === 'LIGHTHOUSE_COMPLEX') {
            bMb.addBox(hs.x - 0.18 * sc, baseY, hs.z, 0.56 * sc, 0.14 * sc, 0.44 * sc, LAND_BANK, 0.85, hs.yaw);
            bMb.addBox(hs.x - 0.24 * sc, baseY + 0.14 * sc, hs.z, 0.36 * sc, 0.22 * sc, 0.32 * sc, HOUSE_BANK, 0.92, hs.yaw);
            bMb.addPyramid(hs.x - 0.24 * sc, baseY + 0.36 * sc, hs.z, 0.42 * sc, 0.16 * sc, 0.36 * sc, FX_BANK, 0.94, hs.yaw);
            bMb.addCylinder(hs.x + 0.14 * sc, baseY + 0.62 * sc, hs.z, 0.16 * sc, 0.11 * sc, 0.95 * sc, 10, 'Y', HOUSE_BANK, 1.00);
            bMb.addBox(hs.x + 0.14 * sc, baseY + 1.08 * sc, hs.z, 0.28 * sc, 0.06 * sc, 0.28 * sc, 0.82, 1.00);
            bMb.addPyramid(hs.x + 0.14 * sc, baseY + 1.14 * sc, hs.z, 0.24 * sc, 0.24 * sc, 0.24 * sc, FX_BANK, 1.00);
          } else if (hs.kind === 'RADAR_BUNKER') {
            bMb.addBox(hs.x, baseY, hs.z, 0.64 * sc, 0.20 * sc, 0.54 * sc, LAND_BANK, 0.88, hs.yaw);
            bMb.addBox(hs.x, baseY + 0.20 * sc, hs.z, 0.44 * sc, 0.24 * sc, 0.40 * sc, HOUSE_BANK, 0.96, hs.yaw);
            bMb.addCylinder(hs.x, baseY + 0.56 * sc, hs.z, 0.20 * sc, 0.10 * sc, 0.26 * sc, 10, 'Y', 0.82, 1.00);
          } else {
            bMb.addBox(hs.x, baseY, hs.z, 0.60 * sc, 0.12 * sc, 0.50 * sc, LAND_BANK, 0.82, hs.yaw);
            bMb.addBox(hs.x, baseY + 0.12 * sc, hs.z, 0.46 * sc, 0.28 * sc, 0.36 * sc, HOUSE_BANK, 0.94, hs.yaw);
            bMb.addBox(hs.x + 0.28 * sc, baseY + 0.12 * sc, hs.z, 0.18 * sc, 0.16 * sc, 0.28 * sc, HOUSE_BANK, 0.86, hs.yaw);
            bMb.addPyramid(hs.x, baseY + 0.40 * sc, hs.z, 0.52 * sc, 0.24 * sc, 0.42 * sc, FX_BANK, 0.96, hs.yaw);
          }
        }

        // Dense Multi-Tier Forests
        var treeMb = new MeshBuilder();
        var trees = isl.props.trees;
        for (var tr = 0; tr < trees.length; tr++) {
          var tObj = trees[tr];
          var ts = tObj.scale || 1.0;
          var ty = Math.max(0.02, tObj.y - ISO * elevScale);
          if (tObj.kind === 'PINE') {
            treeMb.addCylinder(tObj.x, ty + 0.10 * ts, tObj.z, 0.04 * ts, 0.03 * ts, 0.20 * ts, 5, 'Y', LAND_BANK, 0.65);
            treeMb.addPyramid(tObj.x, ty + 0.16 * ts, tObj.z, 0.32 * ts, 0.36 * ts, 0.32 * ts, TREE_PINE, 0.90, tObj.yaw);
            treeMb.addPyramid(tObj.x, ty + 0.36 * ts, tObj.z, 0.24 * ts, 0.32 * ts, 0.24 * ts, TREE_PINE, 0.96, tObj.yaw + 0.6);
            treeMb.addPyramid(tObj.x, ty + 0.54 * ts, tObj.z, 0.16 * ts, 0.24 * ts, 0.16 * ts, TREE_PINE, 1.00, tObj.yaw + 1.2);
          } else if (tObj.kind === 'BROADLEAF') {
            treeMb.addCylinder(tObj.x, ty + 0.12 * ts, tObj.z, 0.05 * ts, 0.035 * ts, 0.24 * ts, 5, 'Y', LAND_BANK, 0.68);
            treeMb.addEllipsoid(tObj.x, ty + 0.36 * ts, tObj.z, 0.22 * ts, 0.18 * ts, 0.22 * ts, 4, 6, TREE_BROAD, 0.95);
          } else {
            treeMb.addPyramid(tObj.x, ty + 0.02 * ts, tObj.z, 0.28 * ts, 0.20 * ts, 0.28 * ts, TREE_BROAD, 0.85, tObj.yaw);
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

    // Stitched & Chaikin-Smoothed Bicubic Iso-Shorelines + Elevation Contours
    buildCoastlineLines: function (map) {
      var N = BB.MAP_SIZE;
      var subN = N * 2;
      var subH = map.subHeight;
      var elevScale = BB.ELEV_SCALE || 3.6;
      var ISO = 0.06;
      var lb = new LineBuilder();
      var coastCol = [0.76, 0.90, 0.96, 0.92];
      var cliffCol = [0.88, 0.78, 0.62, 0.55];

      function sampleSub(sx, sz) {
        var cx = sx < 0 ? 0 : (sx >= subN ? subN - 1 : sx);
        var cz = sz < 0 ? 0 : (sz >= subN ? subN - 1 : sz);
        return subH ? subH[cz * subN + cx] : map.heightMap[(cz >> 1) * N + (cx >> 1)];
      }

      function catmullRom(p0, p1, p2, p3, t) {
        var t2 = t * t, t3 = t2 * t;
        return 0.5 * (
          2 * p1 +
          (-p0 + p2) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
          (-p0 + 3 * p1 - 3 * p2 + p3) * t3
        );
      }

      function sampleBicubic(wx, wz) {
        var fx = wx * 2.0, fz = wz * 2.0;
        var ix = Math.floor(fx), iz = Math.floor(fz);
        var tx = fx - ix, tz = fz - iz;
        var r0 = catmullRom(sampleSub(ix - 1, iz - 1), sampleSub(ix, iz - 1), sampleSub(ix + 1, iz - 1), sampleSub(ix + 2, iz - 1), tx);
        var r1 = catmullRom(sampleSub(ix - 1, iz),     sampleSub(ix, iz),     sampleSub(ix + 1, iz),     sampleSub(ix + 2, iz),     tx);
        var r2 = catmullRom(sampleSub(ix - 1, iz + 1), sampleSub(ix, iz + 1), sampleSub(ix + 1, iz + 1), sampleSub(ix + 2, iz + 1), tx);
        var r3 = catmullRom(sampleSub(ix - 1, iz + 2), sampleSub(ix, iz + 2), sampleSub(ix + 1, iz + 2), sampleSub(ix + 2, iz + 2), tx);
        var v = catmullRom(r0, r1, r2, r3, tz);
        return v > 0 ? v : 0;
      }

      function chaikinSmooth(pts, closed) {
        if (pts.length < 3) return pts;
        var out = [];
        if (!closed) out.push(pts[0]);
        var limit = closed ? pts.length : pts.length - 1;
        for (var i = 0; i < limit; i++) {
          var a = pts[i];
          var b = pts[(i + 1) % pts.length];
          out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2] * 0.75 + b[2] * 0.25]);
          out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, a[2] * 0.25 + b[2] * 0.75]);
        }
        if (!closed) out.push(pts[pts.length - 1]);
        return out;
      }

      var shoreLoops = [];
      var activeLoopList = null;

      function emitSmoothContours(minX, maxX, minZ, maxZ, step, level, yElev, col, passes, islIdx) {
        var cols = Math.max(1, Math.ceil((maxX - minX) / step));
        var rows = Math.max(1, Math.ceil((maxZ - minZ) / step));
        var stride = cols + 1;
        var hArr = new Float32Array(stride * (rows + 1));
        for (var rz = 0; rz <= rows; rz++) {
          var wz = Math.min(maxZ, minZ + rz * step);
          for (var cx = 0; cx <= cols; cx++) {
            var wx = Math.min(maxX, minX + cx * step);
            hArr[rz * stride + cx] = sampleBicubic(wx, wz);
          }
        }

        var segs = [];
        for (var gz = 0; gz < rows; gz++) {
          var z0 = minZ + gz * step, z1 = Math.min(maxZ, z0 + step);
          for (var gx = 0; gx < cols; gx++) {
            var x0 = minX + gx * step, x1 = Math.min(maxX, x0 + step);
            var h00 = hArr[gz * stride + gx];
            var h10 = hArr[gz * stride + gx + 1];
            var h11 = hArr[(gz + 1) * stride + gx + 1];
            var h01 = hArr[(gz + 1) * stride + gx];
            var b0 = h00 >= level, b1 = h10 >= level, b2 = h11 >= level, b3 = h01 >= level;
            if (b0 === b1 && b1 === b2 && b2 === b3) continue;

            var hits = [];
            if (b0 !== b1) hits.push([x0 + (x1 - x0) * ((level - h00) / (h10 - h00)), yElev, z0]);
            if (b1 !== b2) hits.push([x1, yElev, z0 + (z1 - z0) * ((level - h10) / (h11 - h10))]);
            if (b2 !== b3) hits.push([x1 - (x1 - x0) * ((level - h11) / (h01 - h11)), yElev, z1]);
            if (b3 !== b0) hits.push([x0, yElev, z1 - (z1 - z0) * ((level - h01) / (h00 - h01))]);
            if (hits.length >= 2) segs.push([hits[0], hits[1]]);
            if (hits.length === 4) segs.push([hits[2], hits[3]]);
          }
        }

        // Stitch segments into connected polylines via quantized endpoint map
        var adj = {};
        function keyOf(p) { return Math.round(p[0] * 1000) + ',' + Math.round(p[2] * 1000); }
        for (var si = 0; si < segs.length; si++) {
          var ka = keyOf(segs[si][0]), kb = keyOf(segs[si][1]);
          if (ka === kb) continue;
          if (!adj[ka]) adj[ka] = [];
          if (!adj[kb]) adj[kb] = [];
          adj[ka].push({ seg: si, otherIdx: 1, pt: segs[si][1], key: kb });
          adj[kb].push({ seg: si, otherIdx: 0, pt: segs[si][0], key: ka });
        }
        var used = new Uint8Array(segs.length);
        for (var s = 0; s < segs.length; s++) {
          if (used[s]) continue;
          used[s] = 1;
          var chain = [segs[s][0], segs[s][1]];
          var headKey = keyOf(chain[0]);
          var tailKey = keyOf(chain[1]);

          // Extend forward
          var guard = 0;
          while (guard++ < 4000) {
            var list = adj[tailKey], next = null;
            if (list) {
              for (var j = 0; j < list.length; j++) {
                if (!used[list[j].seg]) { next = list[j]; break; }
              }
            }
            if (!next) break;
            used[next.seg] = 1;
            chain.push(next.pt);
            tailKey = next.key;
            if (tailKey === headKey) break;
          }

          // Extend backward if open
          if (tailKey !== headKey) {
            var prefix = [];
            guard = 0;
            while (guard++ < 4000) {
              var pList = adj[headKey], prev = null;
              if (pList) {
                for (var jj = 0; jj < pList.length; jj++) {
                  if (!used[pList[jj].seg]) { prev = pList[jj]; break; }
                }
              }
              if (!prev) break;
              used[prev.seg] = 1;
              prefix.push(prev.pt);
              headKey = prev.key;
              if (headKey === tailKey) break;
            }
            if (prefix.length > 0) {
              prefix.reverse();
              chain = prefix.concat(chain);
            }
          }

          var isClosed = chain.length >= 3 && Math.hypot(chain[0][0] - chain[chain.length - 1][0], chain[0][2] - chain[chain.length - 1][2]) < step * 0.4;
          if (isClosed && chain.length > 3) chain.pop();

          var smoothed = chain;
          for (var p = 0; p < passes; p++) smoothed = chaikinSmooth(smoothed, isClosed);

          var lim = isClosed ? smoothed.length : smoothed.length - 1;
          for (var e = 0; e < lim; e++) {
            lb.addLine(smoothed[e], smoothed[(e + 1) % smoothed.length], col);
          }

          if (activeLoopList && smoothed.length >= 3) {
            var normals = new Array(smoothed.length);
            var eps = 0.28;
            for (var ni = 0; ni < smoothed.length; ni++) {
              var pt = smoothed[ni];
              var gxH = sampleBicubic(pt[0] + eps, pt[2]) - sampleBicubic(pt[0] - eps, pt[2]);
              var gzH = sampleBicubic(pt[0], pt[2] + eps) - sampleBicubic(pt[0], pt[2] - eps);
              var nx = -gxH, nz = -gzH;
              var nLen = Math.hypot(nx, nz);
              if (nLen < 1e-5) {
                var prevP = smoothed[(ni - 1 + smoothed.length) % smoothed.length];
                var nextP = smoothed[(ni + 1) % smoothed.length];
                nx = -(nextP[2] - prevP[2]);
                nz = nextP[0] - prevP[0];
                nLen = Math.hypot(nx, nz) || 1;
              }
              normals[ni] = [nx / nLen, nz / nLen];
            }
            activeLoopList.push({ pts: smoothed, normals: normals, closed: isClosed, islandIdx: islIdx || 0 });
          }
        }
      }

      if (subH) {
        for (var i = 0; i < map.islands.length; i++) {
          var isl = map.islands[i];
          var minX = Math.max(0, isl.bounds.minX - 2);
          var maxX = Math.min(N, isl.bounds.maxX + 2);
          var minZ = Math.max(0, isl.bounds.minZ - 2);
          var maxZ = Math.min(N, isl.bounds.maxZ + 2);
          var step = (isl.cells && isl.cells.length > 1600) ? 0.50 : ((isl.cells && isl.cells.length > 700) ? 0.35 : 0.28);
          // Waterline shoreline contour (2 Chaikin smoothing passes) + save loops for surf waves
          activeLoopList = shoreLoops;
          emitSmoothContours(minX, maxX, minZ, maxZ, step, ISO, 0.03, coastCol, 2, i);
          activeLoopList = null;
          // Smooth elevation ridge contours at 0.45 and 0.90 heights
          emitSmoothContours(minX, maxX, minZ, maxZ, 0.65, 0.45, (0.45 - ISO) * elevScale + 0.04, cliffCol, 1, i);
          emitSmoothContours(minX, maxX, minZ, maxZ, 0.65, 0.90, (0.90 - ISO) * elevScale + 0.04, cliffCol, 1, i);
        }
      }
      map._shoreLoops = shoreLoops;

      var frameCol = [0.65, 0.78, 0.88, 0.65];
      lb.addLine([0, 0.02, 0], [N, 0.02, 0], frameCol);
      lb.addLine([N, 0.02, 0], [N, 0.02, N], frameCol);
      lb.addLine([N, 0.02, N], [0, 0.02, N], frameCol);
      lb.addLine([0, 0.02, N], [0, 0.02, 0], frameCol);
      return lb.toFloat32();
    },

    // GPU-Animated Continuous Shoreline Breaking Surf Ribbon Mesh
    // Stride = 9 floats per vertex: x, y, z, nx, nz, phase, edge01, width, intensity
    buildShoreSurfMesh: function (map) {
      if (!map) return new Float32Array(0);
      if (!map._shoreLoops) {
        BB.MeshLibrary.buildCoastlineLines(map);
      }
      var loops = map._shoreLoops || [];
      var verts = [];
      var ySurf = 0.022;

      for (var li = 0; li < loops.length; li++) {
        var lp = loops[li];
        var pts = lp.pts;
        var norms = lp.normals;
        if (!pts || pts.length < 3) continue;
        var minSurfStep = 0.95;
        var sampledPts = [pts[0]];
        var sampledNorms = [norms[0]];
        var prevPt = pts[0];
        for (var k = 1; k < pts.length; k++) {
          var cand = pts[k];
          if (Math.hypot(cand[0] - prevPt[0], cand[2] - prevPt[2]) >= minSurfStep) {
            sampledPts.push(cand);
            sampledNorms.push(norms[k]);
            prevPt = cand;
          }
        }
        if (sampledPts.length < 2) continue;
        if (lp.closed && sampledPts.length >= 3) {
          var lastPt = sampledPts[sampledPts.length - 1];
          if (Math.hypot(sampledPts[0][0] - lastPt[0], sampledPts[0][2] - lastPt[2]) < 0.25) {
            sampledPts.pop();
            sampledNorms.pop();
          }
        }
        var segCount = lp.closed ? sampledPts.length : sampledPts.length - 1;
        var arcDist = 0;

        for (var i = 0; i < segCount; i++) {
          var iNext = lp.closed ? ((i + 1) % sampledPts.length) : (i + 1);
          var a = sampledPts[i], b = sampledPts[iNext];
          var na = sampledNorms[i], nb = sampledNorms[iNext];
          var segLen = Math.hypot(b[0] - a[0], b[2] - a[2]);
          if (segLen < 0.05) continue;
          var phA = arcDist * 0.075 + lp.islandIdx * 0.37;
          arcDist += segLen;
          var phB = arcDist * 0.075 + lp.islandIdx * 0.37;

          for (var layer = 0; layer < 3; layer++) {
            var basePh = layer / 3.0;
            var width = layer === 0 ? 0.44 : (layer === 1 ? 0.34 : 0.28);
            var inten = layer === 0 ? 1.0 : (layer === 1 ? 0.85 : 0.72);
            var pA = phA + basePh;
            var pB = phB + basePh;

            // Quad (A inner, B inner, B outer | A inner, B outer, A outer)
            verts.push(
              a[0], ySurf, a[2], na[0], na[1], pA, 0.0, width, inten,
              b[0], ySurf, b[2], nb[0], nb[1], pB, 0.0, width, inten,
              b[0], ySurf, b[2], nb[0], nb[1], pB, 1.0, width, inten,

              a[0], ySurf, a[2], na[0], na[1], pA, 0.0, width, inten,
              b[0], ySurf, b[2], nb[0], nb[1], pB, 1.0, width, inten,
              a[0], ySurf, a[2], na[0], na[1], pA, 1.0, width, inten
            );
          }
        }
      }
      return new Float32Array(verts);
    },

    // High-Resolution Soft Volumetric Multi-Lobe Cloud Banks (Ellipsoids ONLY — ZERO rectangular boxes!)
    buildWeatherGeometry: function (map) {
      var fogMb = new MeshBuilder();
      var stormMb = new MeshBuilder();
      var wLb = new LineBuilder();

      for (var i = 0; i < map.weatherZones.length; i++) {
        var wz = map.weatherZones[i];
        var isStorm = wz.type === BB.WEATHER.STORM;
        var mb = isStorm ? stormMb : fogMb;
        var bank = isStorm ? 0.74 : 0.66;
        var acc = isStorm ? 0.78 : 0.54;

        for (var p = 0; p < wz.puffs.length; p++) {
          var pf = wz.puffs[p];
          mb.addEllipsoid(pf.x, pf.y, pf.z, pf.scaleX * 0.52, pf.scaleY * 0.48, pf.scaleZ * 0.52, 6, 10, bank, acc);
          mb.addEllipsoid(pf.x + pf.scaleX * 0.25, pf.y + pf.scaleY * 0.26, pf.z - pf.scaleZ * 0.16, pf.scaleX * 0.34, pf.scaleY * 0.40, pf.scaleZ * 0.34, 5, 8, bank, acc * 1.08);
          mb.addEllipsoid(pf.x - pf.scaleX * 0.28, pf.y - pf.scaleY * 0.14, pf.z + pf.scaleZ * 0.20, pf.scaleX * 0.38, pf.scaleY * 0.32, pf.scaleZ * 0.36, 5, 8, bank, acc * 0.90);
        }

        var ringCol = isStorm ? [0.95, 0.74, 0.38, 0.30] : [0.54, 0.72, 0.85, 0.24];
        var segs = 40;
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
          var rainCol = [0.68, 0.78, 0.96, 0.28];
          for (var rs = 0; rs < 16; rs++) {
            var ra = (rs / 16) * Math.PI * 2;
            var rr = ((rs * 37) % 10) * 0.1 * wz.rx * 0.75;
            var rx = wz.cx + Math.cos(ra) * rr;
            var rz = wz.cz + Math.sin(ra) * rr;
            wLb.addLine([rx, 0.04, rz], [rx + 0.45, 1.3, rz - 0.25], rainCol);
          }
        }
      }
      return { fogMesh: fogMb.toFloat32(), stormMesh: stormMb.toFloat32(), weatherLines: wLb.toFloat32() };
    },

    buildGridLines: function () {
      var lb = new LineBuilder();
      var colMajor = [0.22, 0.34, 0.45, 0.40];
      var colMinor = [0.11, 0.18, 0.25, 0.20];
      var N = BB.MAP_SIZE;
      for (var x = 0; x <= N; x += 10) {
        lb.addLine([x, 0.008, 0], [x, 0.008, N], (x % 30 === 0) ? colMajor : colMinor);
      }
      for (var z = 0; z <= N; z += 10) {
        lb.addLine([0, 0.008, z], [N, 0.008, z], (z % 30 === 0) ? colMajor : colMinor);
      }
      return lb.toFloat32();
    },

    buildOceanWaveLines: function (sanitizedState, timeSec, cam) {
      var lb = new LineBuilder();
      var map = sanitizedState && sanitizedState.map;
      if (!map) return lb.toFloat32();

      var camDistW = cam ? cam.distance : 72;
      var viewSpan = Math.min(130, Math.max(24, camDistW * 0.96));
      var minWX = Math.max(2, Math.floor((cam ? cam.targetX : 150) - viewSpan));
      var maxWX = Math.min(BB.MAP_SIZE - 2, Math.ceil((cam ? cam.targetX : 150) + viewSpan));
      var minWZ = Math.max(2, Math.floor((cam ? cam.targetZ : 240) - viewSpan));
      var maxWZ = Math.min(BB.MAP_SIZE - 2, Math.ceil((cam ? cam.targetZ : 240) + viewSpan));
      var waveStep = viewSpan > 82 ? 10 : (viewSpan > 48 ? 7 : 4);
      var crestHalfLen = waveStep * 0.36;
      var driftX = Math.cos(0.52) * timeSec * 1.45;
      var driftZ = Math.sin(0.52) * timeSec * 1.45;
      var baseWX = Math.floor(minWX / waveStep) * waveStep;
      var baseWZ = Math.floor(minWZ / waveStep) * waveStep;
      for (var wz = baseWZ; wz <= maxWZ; wz += waveStep) {
        for (var wx = baseWX; wx <= maxWX; wx += waveStep) {
          var stagger = ((Math.round(wz / waveStep) & 1) === 1) ? waveStep * 0.5 : 0;
          var pxW = wx + stagger + ((driftX + wz * 0.13) % waveStep) - waveStep * 0.5;
          var pzW = wz + ((driftZ + wx * 0.11) % waveStep) - waveStep * 0.5;
          if (pxW < 2 || pxW > BB.MAP_SIZE - 2 || pzW < 2 || pzW > BB.MAP_SIZE - 2) continue;
          if (BB.MapGenerator.isLand(map, pxW, pzW)) continue;

          var dCamW = cam ? Math.hypot(pxW - cam.targetX, pzW - cam.targetZ) : 0;
          var edgeFade = BB.clamp(1.0 - (dCamW / (viewSpan * 1.25)), 0.0, 1.0);
          var swell = Math.sin((pxW * 0.09 + pzW * 0.055) - timeSec * 1.25) +
            0.55 * Math.sin((pxW * 0.05 - pzW * 0.11) - timeSec * 0.85);
          if (swell < 0.06) continue;

          var isFoam = swell > 0.92;
          var alphaW = (isFoam ? 0.56 : (0.20 + swell * 0.20)) * edgeFade;
          var waveCol = isFoam ? [0.70, 0.95, 1.0, alphaW] : [0.32, 0.68, 0.86, alphaW];
          var ampZ = 0.24 + swell * 0.16;
          var yW = 0.015 + swell * 0.03;

          var p0x = pxW - crestHalfLen, p0z = pzW + ampZ * 0.55;
          var p1x = pxW - crestHalfLen * 0.35, p1z = pzW - ampZ * 0.50;
          var p2x = pxW + crestHalfLen * 0.35, p2z = pzW - ampZ * 0.50;
          var p3x = pxW + crestHalfLen, p3z = pzW + ampZ * 0.55;
          lb.addLine([p0x, yW * 0.6, p0z], [p1x, yW, p1z], waveCol);
          lb.addLine([p1x, yW, p1z], [p2x, yW, p2z], waveCol);
          lb.addLine([p2x, yW, p2z], [p3x, yW * 0.6, p3z], waveCol);
        }
      }
      return lb.toFloat32();
    },

    buildTacticalLines: function (sanitizedState, uiContext, timeSec, cam, shipVisuals, animContext) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};
      var map = sanitizedState.map;
      var subY = BB.SUBSURFACE_Y || -0.82;
      var dSc = (animContext && animContext.dynScale) ? animContext.dynScale : 1.0;

      // 1a. Hull-Hugging Water Contact Shadow & Gentle Surface Waterline Ripple around EVERY surfaced ship (even stationary!)
      var shipKeys = Object.keys(sanitizedState.ships || {});
      for (var hri = 0; hri < shipKeys.length; hri++) {
        var hsp = sanitizedState.ships[shipKeys[hri]];
        if (hsp.sunk || hsp.submerged) continue;
        var hvis = shipVisuals && shipVisuals[hsp.id];
        var hx = hvis ? hvis.x : hsp.x;
        var hz = hvis ? hvis.z : hsp.z;
        var hyaw = hvis ? hvis.yaw : hsp.heading;
        var hcos = Math.cos(hyaw), hsin = Math.sin(hyaw);
        var halfL = (hsp.length || 6.8) * 0.52 * dSc;
        var halfB = (hsp.beam || 1.36) * 0.56 * dSc;
        var rpPhase = (timeSec * 0.42 + hri * 0.31) % 1.0;
        var rpMul = 1.04 + rpPhase * 0.24;
        var rpAlpha = (1.0 - rpPhase) * 0.36;
        var shCol = [0.02, 0.08, 0.13, 0.50];
        var ripCol = [0.68, 0.94, 1.0, rpAlpha];
        var segsEl = 20;
        for (var ei = 0; ei < segsEl; ei++) {
          var a0 = (ei / segsEl) * Math.PI * 2;
          var a1 = ((ei + 1) / segsEl) * Math.PI * 2;
          var lx0 = Math.cos(a0) * halfL, lz0 = Math.sin(a0) * halfB;
          var lx1 = Math.cos(a1) * halfL, lz1 = Math.sin(a1) * halfB;
          lb.addLine(
            [hx + hcos * lx0 - hsin * lz0, 0.014, hz + hsin * lx0 + hcos * lz0],
            [hx + hcos * lx1 - hsin * lz1, 0.014, hz + hsin * lx1 + hcos * lz1],
            shCol
          );
          if (ei % 2 === 0 || rpPhase < 0.55) {
            var rx0 = lx0 * rpMul, rz0 = lz0 * (rpMul + 0.08);
            var rx1 = lx1 * rpMul, rz1 = lz1 * (rpMul + 0.08);
            lb.addLine(
              [hx + hcos * rx0 - hsin * rz0, 0.020, hz + hsin * rx0 + hcos * rz0],
              [hx + hcos * rx1 - hsin * rz1, 0.020, hz + hsin * rx1 + hcos * rz1],
              ripCol
            );
          }
        }
      }

      // 1b. Expanding Kelvin Bow/Stern Wakes behind moving Surface Warships
      for (var wki = 0; wki < shipKeys.length; wki++) {
        var wsp = sanitizedState.ships[shipKeys[wki]];
        if (wsp.sunk || wsp.submerged) continue;
        var wvis = shipVisuals && shipVisuals[wsp.id];
        if (!wvis || !wvis.wakeTrail || wvis.wakeTrail.length < 2) continue;
        var wt = wvis.wakeTrail;
        var baseHalfB = Math.max(0.45, (wsp.beam || 1.36) * 0.45 * dSc);
        for (var tiW = 0; tiW < wt.length - 1; tiW++) {
          var wa = wt[tiW], wb = wt[tiW + 1];
          var ageA = timeSec - wa.t;
          if (ageA > 5.5 || ageA < 0) continue;
          var fadeW = BB.clamp(1.0 - ageA / 5.5, 0.0, 1.0);
          var dirX = wb.x - wa.x, dirZ = wb.z - wa.z;
          var segLenW = Math.hypot(dirX, dirZ) || 1;
          var nxW = -dirZ / segLenW, nzW = dirX / segLenW;
          var spA = baseHalfB + (ageA / 5.5) * 2.15;
          var spB = baseHalfB + (Math.max(0, timeSec - wb.t) / 5.5) * 2.15;
          var colArm = [0.68, 0.94, 1.0, fadeW * 0.62];
          var colMid = [0.84, 0.98, 1.0, fadeW * 0.34];
          lb.addLine([wa.x + nxW * spA, 0.024, wa.z + nzW * spA], [wb.x + nxW * spB, 0.024, wb.z + nzW * spB], colArm);
          lb.addLine([wa.x - nxW * spA, 0.024, wa.z - nzW * spA], [wb.x - nxW * spB, 0.024, wb.z - nzW * spB], colArm);
          lb.addLine([wa.x, 0.02, wa.z], [wb.x, 0.02, wb.z], colMid);
        }
      }

      // 2. Underwater Subsurface Layer (-0.82) Tethers & Animated Surface Water Layer Ripples for Submerged Submarines
      var subRingCol = [0.36, 0.80, 0.92, 0.56];
      for (var si = 0; si < shipKeys.length; si++) {
        var sp = sanitizedState.ships[shipKeys[si]];
        if (sp.sunk || !sp.submerged) continue;
        var svis = shipVisuals && shipVisuals[sp.id];
        var sx = svis ? svis.x : sp.x;
        var sz = svis ? svis.z : sp.z;
        var sy = svis && svis.depthY !== undefined ? svis.depthY : subY;
        if (sy < -0.18) {
          var subRBase = Math.max(1.4, sp.length * 0.44 * dSc);
          var rPulse = subRBase * (0.85 + ((timeSec * 0.55 + si * 0.37) % 1.0) * 0.55);
          var rAlpha = 0.44 * (1.0 - ((timeSec * 0.55 + si * 0.37) % 1.0));
          lb.addLine([sx, sy + 0.16, sz], [sx, 0.02, sz], [0.28, 0.72, 0.84, 0.42]);
          lb.addClippedCircle(sx, 0.022, sz, subRBase, 22, subRingCol, true);
          lb.addClippedCircle(sx, 0.032, sz, rPulse, 22, [0.58, 0.94, 1.0, rAlpha], true);
          lb.addClippedCircle(sx, sy, sz, sp.length * 0.54 * dSc, 22, [0.26, 0.72, 0.66, 0.36], false);
        }
      }

      // 3. Deployment Zone
      if (sanitizedState.phase === 'DEPLOY') {
        var zone = BB.ZONES[sanitizedState.activeSide];
        if (zone) {
          var zCol = [0.38, 1.0, 0.88, 0.72];
          lb.addLine([2, 0.06, zone.minZ], [BB.MAP_SIZE - 2, 0.06, zone.minZ], zCol);
          lb.addLine([2, 0.06, zone.maxZ], [BB.MAP_SIZE - 2, 0.06, zone.maxZ], zCol);
        }
      }

      // 4. Active Orbital Satellite, Carrier Air Recon & CAP Airspace Patrol Zones
      var rZones = (sanitizedState.reconZones || []).concat(sanitizedState.satelliteZones || []);
      for (var rz = 0; rz < rZones.length; rz++) {
        var zn = rZones[rz];
        var zc = zn.isSatellite ? [0.46, 0.96, 1.0, 0.72] : [0.48, 0.82, 1.0, 0.65];
        lb.addClippedCircle(zn.x, 0.08, zn.z, zn.radius, 72, zc, zn.isSatellite);
        lb.addLine([zn.x - 1.8, 0.1, zn.z], [zn.x + 1.8, 0.1, zn.z], zc);
        lb.addLine([zn.x, 0.1, zn.z - 1.8], [zn.x, 0.1, zn.z + 1.8], zc);
      }

      var cZones = sanitizedState.capZones || [];
      for (var czI = 0; czI < cZones.length; czI++) {
        var cz = cZones[czI];
        if (cz.arrived === false) {
          // Small pulsing target marker while fighters are en route (no active patrol ring yet!)
          var pulse = 0.55 + 0.35 * Math.sin(timeSec * 6.0 + czI);
          var waitCol = [1.0, 0.86, 0.45, pulse];
          lb.addClippedCircle(cz.x, 0.12, cz.z, 2.2, 16, waitCol, true);
          lb.addLine([cz.x - 3.2, 0.12, cz.z], [cz.x + 3.2, 0.12, cz.z], waitCol);
          lb.addLine([cz.x, 0.12, cz.z - 3.2], [cz.x, 0.12, cz.z + 3.2], waitCol);
        } else {
          var capCol = cz.side === sanitizedState.viewerSide ? [0.45, 1.0, 0.78, 0.76] : [1.0, 0.42, 0.42, 0.78];
          lb.addClippedCircle(cz.x, 3.8, cz.z, cz.radius, 48, capCol, true);
          lb.addClippedCircle(cz.x, 0.06, cz.z, cz.radius, 48, [capCol[0], capCol[1], capCol[2], 0.25], true);
        }
      }

      // 4b. DEADLOCK PROTOCOL Vertical Perimeter Cage (base ring, rising scan ring, top rim & vertical pillars)
      var dl = sanitizedState.deadlock;
      if (dl && dl.active && dl.zone) {
        var dlz = dl.zone;
        var dlTopY = 14.0;
        var dlBaseY = 0.14;
        var dlPulse = 0.78 + 0.22 * Math.sin(timeSec * 3.6);
        var dlCol = [1.0, 0.32, 0.26, 0.90 * dlPulse];
        if (dl.status === 'HOLDING_BLUE') dlCol = [0.24, 0.95, 0.85, 0.92 * dlPulse];
        else if (dl.status === 'HOLDING_RED') dlCol = [1.0, 0.42, 0.36, 0.94 * dlPulse];
        else if (dl.status === 'CONTESTED') dlCol = [1.0, 0.82, 0.22, 0.96 * dlPulse];
        var dlDim = [dlCol[0], dlCol[1], dlCol[2], 0.34];
        var dlScanY = dlBaseY + ((timeSec * 3.2) % (dlTopY - dlBaseY));
        var dlScanCol = [Math.min(1, dlCol[0] + 0.2), Math.min(1, dlCol[1] + 0.2), Math.min(1, dlCol[2] + 0.2), 0.72];

        if (dlz.shape === 'RECT') {
          var rx0 = dlz.x - (dlz.halfW || 54), rx1 = dlz.x + (dlz.halfW || 54);
          var rz0 = dlz.z - (dlz.halfH || 34), rz1 = dlz.z + (dlz.halfH || 34);
          var corners = [[rx0, rz0], [rx1, rz0], [rx1, rz1], [rx0, rz1]];
          for (var dci = 0; dci < 4; dci++) {
            var ca = corners[dci], cb = corners[(dci + 1) % 4];
            lb.addLine([ca[0], dlBaseY, ca[1]], [cb[0], dlBaseY, cb[1]], dlCol);
            lb.addLine([ca[0], dlTopY, ca[1]], [cb[0], dlTopY, cb[1]], dlCol);
            lb.addLine([ca[0], dlScanY, ca[1]], [cb[0], dlScanY, cb[1]], dlScanCol);
            for (var pSeg = 0; pSeg < 5; pSeg++) {
              var pt = pSeg / 5.0;
              var pxW = ca[0] + (cb[0] - ca[0]) * pt;
              var pzW = ca[1] + (cb[1] - ca[1]) * pt;
              lb.addLine([pxW, dlBaseY, pzW], [pxW, dlTopY, pzW], pSeg === 0 ? dlCol : dlDim);
            }
          }
        } else {
          var dlR = dlz.radius || 44;
          var dlSegs = 64;
          for (var dsi = 0; dsi < dlSegs; dsi++) {
            var da0 = (dsi / dlSegs) * Math.PI * 2;
            var da1 = ((dsi + 1) / dlSegs) * Math.PI * 2;
            var dx0 = dlz.x + Math.cos(da0) * dlR, dz0 = dlz.z + Math.sin(da0) * dlR;
            var dx1 = dlz.x + Math.cos(da1) * dlR, dz1 = dlz.z + Math.sin(da1) * dlR;
            lb.addLine([dx0, dlBaseY, dz0], [dx1, dlBaseY, dz1], dlCol);
            lb.addLine([dx0, dlTopY, dz0], [dx1, dlTopY, dz1], dlCol);
            lb.addLine([dx0, dlScanY, dz0], [dx1, dlScanY, dz1], dlScanCol);
            if (dsi % 4 === 0) {
              lb.addLine([dx0, dlBaseY, dz0], [dx0, dlTopY, dz0], (dsi % 16 === 0) ? dlCol : dlDim);
            }
          }
        }
        // Subtle sea-level crosshairs at objective center
        lb.addLine([dlz.x - 4.5, 0.16, dlz.z], [dlz.x + 4.5, 0.16, dlz.z], dlCol);
        lb.addLine([dlz.x, 0.16, dlz.z - 4.5], [dlz.x, 0.16, dlz.z + 4.5], dlCol);
        lb.addClippedCircle(dlz.x, 0.16, dlz.z, 2.8, 24, dlCol, true);
      }

      // 5. ESM, Incoming Missile & Observed Trajectory Clues
      var clues = sanitizedState.bearingClues || [];
      for (var ci = 0; ci < clues.length; ci++) {
        var cl = clues[ci];
        var isMsl = cl.kind === 'MISSILE_BEARING';
        var bCol = isMsl ? [1.0, 0.42, 0.36, 0.78] : [1.0, 0.78, 0.32, 0.68];
        var steps = 32;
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

      var obsTraj = sanitizedState.observedTrajectories || [];
      for (var ot = 0; ot < obsTraj.length; ot++) {
        var tr = obsTraj[ot];
        var tCol = tr.kind === 'TORPEDO' ? [0.34, 0.95, 0.78, 0.80] : [1.0, 0.46, 0.32, 0.82];
        var segs = tr.segments || [];
        for (var sg = 0; sg < segs.length; sg++) {
          var pts = segs[sg];
          for (var pi2 = 0; pi2 < pts.length - 1; pi2 += 2) {
            lb.addLine([pts[pi2].x, pts[pi2].y, pts[pi2].z], [pts[pi2 + 1].x, pts[pi2 + 1].y, pts[pi2 + 1].z], tCol);
          }
        }
      }

      // 6. Sea Mines (subsurface depth & mooring line to sea floor datum + surface hazard marker for charted enemy mines)
      var mines = sanitizedState.mines || [];
      for (var mi = 0; mi < mines.length; mi++) {
        var mn = mines[mi];
        var isEnemyMine = mn.side !== sanitizedState.viewerSide;
        var mCol = isEnemyMine ? [1.0, 0.32, 0.32, 0.92] : [0.95, 0.52, 0.86, 0.70];
        lb.addClippedCircle(mn.x, subY + 0.65, mn.z, mn.triggerRadius, 24, mCol, true);
        lb.addClippedCircle(mn.x, 0.05, mn.z, 1.1, 12, [mCol[0], mCol[1], mCol[2], 0.35], true);
        lb.addLine([mn.x, subY - 0.3, mn.z], [mn.x, subY + 0.65, mn.z], mCol);
        if (isEnemyMine) {
          lb.addClippedCircle(mn.x, 0.07, mn.z, mn.triggerRadius, 28, [1.0, 0.30, 0.30, 0.78], true);
          var xCol = [1.0, 0.42, 0.42, 0.90];
          lb.addLine([mn.x - 1.4, 0.08, mn.z - 1.4], [mn.x + 1.4, 0.08, mn.z + 1.4], xCol);
          lb.addLine([mn.x - 1.4, 0.08, mn.z + 1.4], [mn.x + 1.4, 0.08, mn.z - 1.4], xCol);
        }
      }

      // 7. Selected Ship Highlight, DECOUPLED Aim Vector, Weapon Range & Occluded Radar Cone
      var selId = ctx.selectedShipId;
      var selShip = selId ? sanitizedState.ships[selId] : null;
      if (selShip && !selShip.sunk) {
        var pulse = 0.78 + 0.22 * Math.sin(timeSec * 5.0);
        var selVis = shipVisuals && shipVisuals[selShip.id];
        var selX = selVis ? selVis.x : selShip.x;
        var selZ = selVis ? selVis.z : selShip.z;
        var selYaw = selVis ? selVis.yaw : selShip.heading;
        var selDepthY = selVis && selVis.depthY !== undefined ? selVis.depthY : (selShip.submerged ? subY : 0);
        lb.addCornerBrackets(selX, Math.max(0.06, selDepthY + 0.06), selZ, selShip.length * dSc, selShip.beam * dSc, selYaw, [0.35, 1.0, 0.90, pulse]);

        // Decoupled Turret Aim Ray: ONLY visible in ATTACK mode with a turreted weapon (NEVER in RADAR mode!)
        var selWpn = BB.WEAPONS[selShip.selectedWeaponId];
        if (ctx.commandMode === 'ATTACK' && selWpn && selWpn.turreted) {
          var curTurret = selVis ? selVis.turretYaw : selShip.turretYaw;
          var aimCol = [1.0, 0.86, 0.38, 0.72];
          var rLen = Math.min(34, BB.getEffectiveWeaponRange(selShip, selShip.selectedWeaponId) || 20);
          var ax = BB.clamp(selX + Math.cos(curTurret) * rLen, 0.2, BB.MAP_SIZE - 0.2);
          var az = BB.clamp(selZ + Math.sin(curTurret) * rLen, 0.2, BB.MAP_SIZE - 0.2);
          lb.addLine([selX, selDepthY + 0.45, selZ], [ax, selWpn.projectileKind === 'TORPEDO' ? subY + 0.2 : 0.14, az], aimCol);
        }

        // Occluded Directional Radar Cone
        var cone = ctx.activeRadarCone;
        if (cone && cone.length >= 2) {
          var clearCol = [0.34, 0.96, 0.88, 0.80];
          var shadowCol = [0.95, 0.42, 0.32, 0.26];
          var maxR = BB.getEffectiveRadarRange(selShip);
          lb.addLine([selShip.x, 0.07, selShip.z], [cone[0].x, 0.07, cone[0].z], clearCol);
          lb.addLine([selShip.x, 0.07, selShip.z], [cone[cone.length - 1].x, 0.07, cone[cone.length - 1].z], clearCol);
          for (var c = 0; c < cone.length - 1; c++) {
            var pA = cone[c], pB = cone[c + 1];
            if (BB.dist(pA.x, pA.z, pB.x, pB.z) <= 8.5) {
              lb.addLine([pA.x, 0.07, pA.z], [pB.x, 0.07, pB.z], (pA.blocked || pB.blocked) ? [1.0, 0.76, 0.32, 0.92] : clearCol);
            }
            if (pA.blocked && c % 4 === 0) {
              var sxE = BB.clamp(selShip.x + Math.cos(pA.ang) * maxR, 0.2, BB.MAP_SIZE - 0.2);
              var szE = BB.clamp(selShip.z + Math.sin(pA.ang) * maxR, 0.2, BB.MAP_SIZE - 0.2);
              lb.addLine([pA.x, 0.06, pA.z], [sxE, 0.06, szE], shadowCol);
            }
          }
          var sIdx = Math.min(cone.length - 1, Math.floor(((timeSec * 0.45) % 1.0) * (cone.length - 1)));
          lb.addLine([selShip.x, 0.08, selShip.z], [cone[sIdx].x, 0.08, cone[sIdx].z], [0.7, 1.0, 0.96, 0.9]);
        }

        // Move Radius OR Weapon Range Ring
        if (ctx.commandMode === 'MOVE') {
          var remSpd = BB.getRemainingMoveRange ? BB.getRemainingMoveRange(selShip) : BB.getEffectiveSpeed(selShip);
          if (remSpd >= 0.5) {
            lb.addClippedCircle(selShip.x, Math.max(0.06, selDepthY), selShip.z, remSpd, 112, [0.42, 1.0, 0.88, 0.72], true);
          }
        } else if (ctx.commandMode === 'ATTACK' && selWpn) {
          var effR = BB.getEffectiveWeaponRange(selShip, selWpn.id);
          if (selWpn.tier === BB.WEAPON_TIERS.MAP_WIDE) {
            var mwCol = [1.0, 0.62, 0.25, 0.70];
            lb.addClippedCircle(selShip.x, 0.06, selShip.z, 100, 112, mwCol, true);
            lb.addClippedCircle(selShip.x, 0.06, selShip.z, 200, 144, mwCol, true);
          } else {
            lb.addClippedCircle(selShip.x, Math.max(0.06, selDepthY), selShip.z, effR, 144, selWpn.color, selWpn.silent);
            if (selWpn.losBlocked) {
              var fireLos = BB.MapGenerator.computeOccludedRadarCone(map, selShip.x, selShip.z, 0, Math.PI, effR, 96);
              for (var fl = 0; fl < fireLos.length - 1; fl++) {
                if (BB.dist(fireLos[fl].x, fireLos[fl].z, fireLos[fl + 1].x, fireLos[fl + 1].z) <= 7.5) {
                  lb.addLine([fireLos[fl].x, 0.07, fireLos[fl].z], [fireLos[fl + 1].x, 0.07, fireLos[fl + 1].z], [1.0, 0.84, 0.36, 0.44]);
                }
              }
            }
          }
        }
      }

      // 8. Hover Previews (Smooth Parabolic / C2 Missile Arcs & Beyond-Range Clamped Move Line)
      if (ctx.hoverPos && ctx.hoverPos.inBounds) {
        var hp = ctx.hoverPos;
        if (ctx.commandMode === 'SATELLITE') {
          lb.addClippedCircle(hp.rawX, 0.12, hp.rawZ, BB.SATELLITE.RADIUS, 72, [0.46, 0.96, 1.0, 0.88], true);
        } else if (ctx.commandMode === 'ATTACK' && selShip) {
          var wpnH = BB.WEAPONS[selShip.selectedWeaponId];
          if (wpnH) {
            var aimHX = (hp.ship && hp.ship.side !== sanitizedState.viewerSide) ? hp.x : hp.rawX;
            var aimHZ = (hp.ship && hp.ship.side !== sanitizedState.viewerSide) ? hp.z : hp.rawZ;
            var chkH = BB.Combat.validateShot(sanitizedState, selShip, wpnH.id, aimHX, aimHZ);
            var arcCol = chkH.ok ? wpnH.color : [1.0, 0.38, 0.38, 0.50];
            var arcKind = wpnH.projectileKind || 'SHELL';
            var arcSteps = 32;
            var prevPt = BB.Math3D.sampleTrajectoryPoint(arcKind, selShip.x, selShip.z, aimHX, aimHZ, 0);
            for (var as = 1; as <= arcSteps; as++) {
              var curPt = BB.Math3D.sampleTrajectoryPoint(arcKind, selShip.x, selShip.z, aimHX, aimHZ, as / arcSteps);
              if (chkH.ok || (as % 2 === 1)) {
                lb.addLine(prevPt, curPt, [arcCol[0], arcCol[1], arcCol[2], chkH.ok ? 0.84 : 0.45]);
              }
              prevPt = curPt;
            }
            var ringR = wpnH.patrolRadius || (wpnH.reconRadius > 0 ? wpnH.reconRadius : 3.6);
            lb.addClippedCircle(aimHX, 0.12, aimHZ, ringR, 44, arcCol, wpnH.reconRadius > 0 || wpnH.isCap);
          }
        } else if (ctx.previewPath && ctx.previewPath.length >= 2) {
          var pCol = [0.42, 1.0, 0.88, 0.92];
          var py = selShip && selShip.submerged ? subY : 0.09;
          for (var pi = 0; pi < ctx.previewPath.length - 1; pi++) {
            lb.addLine([ctx.previewPath[pi].x, py, ctx.previewPath[pi].z], [ctx.previewPath[pi + 1].x, py, ctx.previewPath[pi + 1].z], pCol);
          }
          var lastP = ctx.previewPath[ctx.previewPath.length - 1];
          lb.addClippedCircle(lastP.x, py, lastP.z, 1.6, 24, pCol, false);

          // Beyond-range extension dashed line showing where the ship is aiming vs its 1-hour clamped reach
          if (ctx.previewClamped && ctx.previewRawTarget) {
            var extCol = [1.0, 0.78, 0.36, 0.56];
            var extSteps = 16;
            for (var ex = 0; ex < extSteps; ex += 2) {
              var et0 = ex / extSteps, et1 = Math.min(1, (ex + 1) / extSteps);
              lb.addLine(
                [lastP.x + (ctx.previewRawTarget.x - lastP.x) * et0, py, lastP.z + (ctx.previewRawTarget.z - lastP.z) * et0],
                [lastP.x + (ctx.previewRawTarget.x - lastP.x) * et1, py, lastP.z + (ctx.previewRawTarget.z - lastP.z) * et1],
                extCol
              );
            }
            lb.addClippedCircle(ctx.previewRawTarget.x, py, ctx.previewRawTarget.z, 1.1, 16, extCol, true);
          }
        }
      }

      // 9. Live Contrails / Multi-Strand Long Cruise Missile Plumes / Lingering Fading Trails / Dogfight Tracers
      function emitTrail(pts, kind, fadeMul) {
        if (!pts || pts.length < 2) return;
        var nSeg = pts.length - 1;
        if (kind === 'MISSILE') {
          for (var ti = 0; ti < nSeg; ti++) {
            var p0 = pts[ti], p1 = pts[ti + 1];
            var frac = (ti + 1) / nSeg;
            var alpha = (0.14 + 0.84 * Math.pow(frac, 0.65)) * fadeMul;
            var hot = frac > 0.72;
            var dx = p1[0] - p0[0], dz = p1[2] - p0[2];
            var dLen = Math.hypot(dx, dz) || 1;
            var nx = -dz / dLen, nz = dx / dLen;
            var spread = 0.28 + (1.0 - frac) * 0.26;
            // Incandescent core streak
            lb.addLine(p0, p1, hot ? [1.0, 0.94, 0.70, Math.min(1, alpha)] : [1.0, 0.56, 0.20, alpha]);
            // Twin flanking smoke contrails for bold visual impact across the 300km theater
            var flankCol = [1.0, 0.82, 0.54, alpha * 0.58];
            lb.addLine([p0[0] + nx * spread, p0[1] - 0.04, p0[2] + nz * spread], [p1[0] + nx * spread, p1[1] - 0.04, p1[2] + nz * spread], flankCol);
            lb.addLine([p0[0] - nx * spread, p0[1] - 0.04, p0[2] - nz * spread], [p1[0] - nx * spread, p1[1] - 0.04, p1[2] - nz * spread], flankCol);
            // Periodic vertical altitude drop-ticks for clear 3D arc readability
            if (ti > 0 && ti % 16 === 0 && p0[1] > 0.5) {
              lb.addLine([p0[0], 0.08, p0[2]], [p0[0], p0[1], p0[2]], [1.0, 0.62, 0.28, alpha * 0.28]);
            }
          }
        } else if (kind === 'ROCKET') {
          for (var rti = 0; rti < nSeg; rti++) {
            var rf = (rti + 1) / nSeg;
            lb.addLine(pts[rti], pts[rti + 1], [1.0, 0.76, 0.36, (0.18 + 0.72 * rf) * fadeMul]);
          }
        } else if (kind === 'TORPEDO') {
          for (var tti = 0; tti < nSeg; tti++) {
            var tf = (tti + 1) / nSeg;
            lb.addLine(pts[tti], pts[tti + 1], [0.40, 0.98, 0.86, (0.14 + 0.66 * tf) * fadeMul]);
          }
        } else {
          for (var sti = 0; sti < nSeg; sti++) {
            var sf = (sti + 1) / nSeg;
            lb.addLine(pts[sti], pts[sti + 1], [1.0, 0.78, 0.42, (0.20 + 0.64 * sf) * fadeMul]);
          }
        }
      }

      if (animContext) {
        var projs = animContext.activeProjectiles || [];
        for (var pr = 0; pr < projs.length; pr++) {
          var pj = projs[pr];
          emitTrail(pj.trail, pj.kind, 1.0);
        }
        var fTrails = animContext.fadingTrails || [];
        var nowAnim = animContext.nowMs || performance.now();
        for (var ft = 0; ft < fTrails.length; ft++) {
          var ftr = fTrails[ft];
          var remFade = BB.clamp(1.0 - (nowAnim - ftr.bornAt) / Math.max(1, ftr.durationMs), 0.0, 1.0);
          if (remFade > 0.02) emitTrail(ftr.points, ftr.kind, remFade * 0.92);
        }
        var airs = animContext.activeAirMissions || [];
        for (var am = 0; am < airs.length; am++) {
          var msn = airs[am];
          for (var trI = 0; trI < msn.tracers.length; trI++) {
            var tc = msn.tracers[trI];
            lb.addLine(tc.p0, tc.p1, tc.col);
          }
        }
      }

      // 10. Impact / Blast / Splash Rings
      var nowMs = Date.now();
      var fxs = sanitizedState.fxEvents || [];
      for (var fi = fxs.length - 1; fi >= 0; fi--) {
        var fx = fxs[fi];
        var age = (nowMs - fx.bornAt) * 0.001;
        if (age > 2.6) {
          fxs.splice(fi, 1);
          continue;
        }
        var alpha = Math.max(0, 1.0 - age / 2.6);
        if (fx.kind === 'HIT_BLAST' || fx.kind === 'SINK_BLAST' || fx.kind === 'MINE_BLAST' || fx.kind === 'SPLASH' || fx.kind === 'SAT_SCAN' || fx.kind === 'AIR_BLAST') {
          var rad = (fx.kind === 'SAT_SCAN' ? BB.SATELLITE.RADIUS : (fx.kind === 'SINK_BLAST' ? 7.5 : (fx.kind === 'SPLASH' ? 3.8 : 5.2))) * Math.min(1.0, age * 2.0);
          var fxCol = fx.kind === 'SPLASH' ? [0.65, 0.88, 1.0, alpha] : (fx.kind === 'SAT_SCAN' ? [0.46, 0.96, 1.0, alpha] : [1.0, 0.48, 0.24, alpha]);
          lb.addClippedCircle(fx.x1, 0.14, fx.z1, rad, 36, fxCol, false);
        } else if (fx.kind === 'AEGIS_INTERCEPT') {
          lb.addLine([fx.x1, 0.35, fx.z1], [fx.x2, 4.2, fx.z2], [0.45, 0.92, 1.0, alpha]);
        }
      }

      return lb.toFloat32();
    },

    buildCarrierDeckMarkings: function (parts) {
      var meta = parts && parts.shipMeta;
      var fd = meta && meta.flightDeck;
      if (!fd) return { tarmac: new Float32Array(0), lines: new Float32Array(0) };
      var bounds = parts.bounds || {
        min: [fd.minX, 0, fd.centerZ - fd.width * 0.5],
        max: [fd.maxX, fd.y + 1.0, fd.centerZ + fd.width * 0.5]
      };
      var profile = (meta.deckProfileY && meta.deckProfileY.length >= 2) ? meta.deckProfileY : null;
      var baseDeckY = (meta.deckSurfaceY !== undefined) ? meta.deckSurfaceY : fd.y;
      var hasSkiJump = !!meta.hasSkiJump;
      var faction = (parts && parts.faction) ? String(parts.faction).toUpperCase() : (hasSkiJump ? 'CRN' : 'UFN');
      var useCRN = (faction === 'CRN') || hasSkiJump;

      var minX = bounds.min[0], maxX = bounds.max[0];
      var L = Math.max(1.0, maxX - minX);
      var s = L / 18.0;
      var halfB = Math.max(0.5 * s, Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2])));
      var stbdSign = (fd.islandZ >= fd.centerZ) ? 1 : -1;

      function pt(u, zFrac) {
        return [minX + u * L, stbdSign * zFrac * halfB];
      }

      function sampleDeckY(x) {
        if (!hasSkiJump || !profile) return baseDeckY;
        if (x <= profile[0].x) return profile[0].y;
        var last = profile[profile.length - 1];
        if (x >= last.x) return last.y;
        for (var i = 0; i < profile.length - 1; i++) {
          var a = profile[i], b = profile[i + 1];
          if (x >= a.x && x <= b.x) {
            var span = Math.max(1e-5, b.x - a.x);
            var t = (x - a.x) / span;
            return a.y + (b.y - a.y) * t;
          }
        }
        return baseDeckY;
      }

      var tarmacData = [];
      function pushTri(p0, p1, p2, col) {
        tarmacData.push(p0[0], p0[1], p0[2], col[0], col[1], col[2], col[3]);
        tarmacData.push(p1[0], p1[1], p1[2], col[0], col[1], col[2], col[3]);
        tarmacData.push(p2[0], p2[1], p2[2], col[0], col[1], col[2], col[3]);
      }

      function addRibbon(x0, z0, x1, z1, width, col, yLayer, maxSegLen) {
        var dx = x1 - x0, dz = z1 - z0;
        var segLen = Math.hypot(dx, dz);
        if (segLen < 1e-4) return;
        var nx = -dz / segLen, nz = dx / segLen;
        var hw = width * 0.5;
        var yOff = (yLayer !== undefined ? yLayer : 0.032) * s;
        var skiX = minX + L * 0.68;
        var stepMax = maxSegLen || ((hasSkiJump && Math.max(x0, x1) > skiX) ? (0.32 * s) : (2.2 * s));
        var segs = Math.max(1, Math.ceil(segLen / stepMax));
        for (var k = 0; k < segs; k++) {
          var t0 = k / segs, t1 = (k + 1) / segs;
          var cx0 = x0 + dx * t0, cz0 = z0 + dz * t0;
          var cx1 = x0 + dx * t1, cz1 = z0 + dz * t1;
          var xl0 = cx0 - nx * hw, zl0 = cz0 - nz * hw;
          var xr0 = cx0 + nx * hw, zr0 = cz0 + nz * hw;
          var xl1 = cx1 - nx * hw, zl1 = cz1 - nz * hw;
          var xr1 = cx1 + nx * hw, zr1 = cz1 + nz * hw;
          var yl0 = sampleDeckY(xl0) + yOff, yr0 = sampleDeckY(xr0) + yOff;
          var yl1 = sampleDeckY(xl1) + yOff, yr1 = sampleDeckY(xr1) + yOff;
          pushTri([xl0, yl0, zl0], [xr0, yr0, zr0], [xr1, yr1, zr1], col);
          pushTri([xl0, yl0, zl0], [xr1, yr1, zr1], [xl1, yl1, zl1], col);
        }
      }

      function addDashedRibbon(x0, z0, x1, z1, width, dashLen, gapLen, col, yLayer) {
        var dx = x1 - x0, dz = z1 - z0;
        var total = Math.hypot(dx, dz);
        if (total < 1e-4) return;
        var ux = dx / total, uz = dz / total;
        var period = Math.max(1e-4, dashLen + gapLen);
        for (var d = 0; d < total; d += period) {
          var dEnd = Math.min(total, d + dashLen);
          if (dEnd - d < 0.01 * s) break;
          addRibbon(x0 + ux * d, z0 + uz * d, x0 + ux * dEnd, z0 + uz * dEnd, width, col, yLayer);
        }
      }

      function addAlternatingRibbon(x0, z0, x1, z1, width, segLen, colA, colB, yLayer) {
        var dx = x1 - x0, dz = z1 - z0;
        var total = Math.hypot(dx, dz);
        if (total < 1e-4) return;
        var ux = dx / total, uz = dz / total;
        var count = Math.max(1, Math.ceil(total / Math.max(1e-4, segLen)));
        var actualSeg = total / count;
        for (var i = 0; i < count; i++) {
          var d0 = i * actualSeg, d1 = (i + 1) * actualSeg;
          addRibbon(x0 + ux * d0, z0 + uz * d0, x0 + ux * d1, z0 + uz * d1, width, (i % 2 === 0) ? colA : colB, yLayer);
        }
      }

      function addLadderRail(x0, z0, x1, z1, railGap, railW, rungSpacing, rungW, col, yLayer, capStart, capEnd) {
        var dx = x1 - x0, dz = z1 - z0;
        var total = Math.hypot(dx, dz);
        if (total < 1e-4) return;
        var ux = dx / total, uz = dz / total;
        var nx = -uz, nz = ux;
        var ho = railGap * 0.5;
        addRibbon(x0 + nx * ho, z0 + nz * ho, x1 + nx * ho, z1 + nz * ho, railW, col, yLayer);
        addRibbon(x0 - nx * ho, z0 - nz * ho, x1 - nx * ho, z1 - nz * ho, railW, col, yLayer);
        var span = ho + railW * 0.5;
        if (capStart !== false) {
          addRibbon(x0 - nx * span, z0 - nz * span, x0 + nx * span, z0 + nz * span, rungW, col, yLayer);
        }
        if (capEnd !== false) {
          addRibbon(x1 - nx * span, z1 - nz * span, x1 + nx * span, z1 + nz * span, rungW, col, yLayer);
        }
        var nRungs = Math.floor(total / Math.max(0.1 * s, rungSpacing));
        for (var r = 1; r < nRungs; r++) {
          var dist = (r / nRungs) * total;
          var rx = x0 + ux * dist, rz = z0 + uz * dist;
          addRibbon(rx - nx * span, rz - nz * span, rx + nx * span, rz + nz * span, rungW, col, yLayer);
        }
      }

      function addFilledRect(cx, cz, lenX, lenZ, yaw, col, yLayer) {
        var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0);
        var hx = lenX * 0.5;
        addRibbon(cx - ca * hx, cz - sa * hx, cx + ca * hx, cz + sa * hx, lenZ, col, yLayer);
      }

      function addRectOutline(cx, cz, lenX, lenZ, yaw, borderW, col, yLayer) {
        var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0);
        var hx = lenX * 0.5, hz = lenZ * 0.5;
        var c0 = [cx - ca * hx + sa * hz, cz - sa * hx - ca * hz];
        var c1 = [cx + ca * hx + sa * hz, cz + sa * hx - ca * hz];
        var c2 = [cx + ca * hx - sa * hz, cz + sa * hx + ca * hz];
        var c3 = [cx - ca * hx - sa * hz, cz - sa * hx + ca * hz];
        var bh = borderW * 0.5;
        addRibbon(c0[0], c0[1], c1[0], c1[1], borderW, col, yLayer);
        addRibbon(c1[0] - sa * bh, c1[1] + ca * bh, c2[0] + sa * bh, c2[1] - ca * bh, borderW, col, yLayer);
        addRibbon(c2[0], c2[1], c3[0], c3[1], borderW, col, yLayer);
        addRibbon(c3[0] + sa * bh, c3[1] - ca * bh, c0[0] - sa * bh, c0[1] + ca * bh, borderW, col, yLayer);
      }

      function addPolylineAlternating(pts, width, segLen, colA, colB, yLayer) {
        var parity = 0;
        for (var i = 0; i < pts.length - 1; i++) {
          var a = pts[i], b = pts[i + 1];
          var dx = b[0] - a[0], dz = b[1] - a[1];
          var total = Math.hypot(dx, dz);
          if (total < 1e-4) continue;
          var ux = dx / total, uz = dz / total;
          for (var d = 0; d < total; d += segLen) {
            var dEnd = Math.min(total, d + segLen);
            if (dEnd - d < 0.01 * s) break;
            addRibbon(a[0] + ux * d, a[1] + uz * d, a[0] + ux * dEnd, a[1] + uz * dEnd, width, (parity % 2 === 0) ? colA : colB, yLayer);
            parity++;
          }
        }
      }

      function addPolylineDashed(pts, width, dashLen, gapLen, col, yLayer) {
        var period = Math.max(1e-3 * s, dashLen + gapLen);
        var eps = 1e-4 * s;
        var carry = 0;
        for (var i = 0; i < pts.length - 1; i++) {
          var a = pts[i], b = pts[i + 1];
          var dx = b[0] - a[0], dz = b[1] - a[1];
          var total = Math.hypot(dx, dz);
          if (total < 1e-4) continue;
          var ux = dx / total, uz = dz / total;
          var pos = 0;
          var guard = 0;
          while (pos < total - eps && guard++ < 512) {
            var phase = carry - Math.floor(carry / period) * period;
            if (phase >= period - eps) phase = 0;
            if (phase < dashLen - eps) {
              var step = Math.min(total - pos, dashLen - phase);
              if (step > 0.01 * s) {
                addRibbon(a[0] + ux * pos, a[1] + uz * pos, a[0] + ux * (pos + step), a[1] + uz * (pos + step), width, col, yLayer);
              }
              pos += Math.max(eps, step);
              carry += Math.max(eps, step);
            } else {
              var gStep = Math.min(total - pos, period - phase);
              pos += Math.max(eps, gStep);
              carry += Math.max(eps, gStep);
            }
          }
        }
      }

      function addCircleRing(cx, cz, radius, strokeW, segs, col, yLayer) {
        var n = Math.max(12, segs || 24);
        for (var i = 0; i < n; i++) {
          var a0 = (i / n) * Math.PI * 2;
          var a1 = ((i + 1) / n) * Math.PI * 2;
          addRibbon(
            cx + Math.cos(a0) * radius, cz + Math.sin(a0) * radius,
            cx + Math.cos(a1) * radius, cz + Math.sin(a1) * radius,
            strokeW, col, yLayer
          );
        }
      }

      function addBowNumeral16(uBase, uTop, zCenter1, zCenter6, charW, strokeW, col, yLayer) {
        // Upright when standing at the stern looking forward toward the bow:
        // '1' sits on port (negative zFrac), '6' sits on starboard (positive zFrac)
        var xBot = minX + uBase * L;
        var xTop = minX + uTop * L;
        var xMid = (xBot + xTop) * 0.50;
        var hw = charW * 0.5;
        var maxSeg = 0.22 * s;
        var z1 = stbdSign * zCenter1 * halfB;
        var z6 = stbdSign * zCenter6 * halfB;
        var sg = stbdSign;

        // Digit '1' — bold hollow rectangular bar with small serif at upper-port
        var o1 = hw * 0.36;
        addRibbon(xBot, z1 - sg * o1, xTop, z1 - sg * o1, strokeW, col, yLayer, maxSeg);
        addRibbon(xBot, z1 + sg * o1, xTop, z1 + sg * o1, strokeW, col, yLayer, maxSeg);
        addRibbon(xTop, z1 - sg * o1, xTop, z1 + sg * o1, strokeW, col, yLayer, maxSeg);
        addRibbon(xBot, z1 - sg * o1, xBot, z1 + sg * o1, strokeW, col, yLayer, maxSeg);
        addRibbon(xBot, z1 - sg * (o1 + 0.14 * charW), xBot, z1 + sg * (o1 + 0.14 * charW), strokeW * 0.85, col, yLayer, maxSeg);
        addRibbon(xTop - 0.16 * (xTop - xBot), z1 - sg * (o1 + 0.16 * charW), xTop, z1 - sg * o1, strokeW * 0.85, col, yLayer, maxSeg);

        // Digit '6' — crisp block 6 (closed loop toward stern xBot..xMid, curved top toward bow xTop)
        var l6 = z6 - sg * hw;
        var r6 = z6 + sg * hw;
        addRibbon(xBot, l6, xTop, l6, strokeW, col, yLayer, maxSeg);           // left spine
        addRibbon(xTop, l6, xTop, r6, strokeW, col, yLayer, maxSeg);           // top bar
        addRibbon(xMid, l6, xMid, r6, strokeW, col, yLayer, maxSeg);           // mid bar
        addRibbon(xBot, l6, xBot, r6, strokeW, col, yLayer, maxSeg);           // bottom bar
        addRibbon(xBot, r6, xMid, r6, strokeW, col, yLayer, maxSeg);           // lower right loop wall
        addRibbon(xTop - 0.22 * (xTop - xBot), r6, xTop, r6, strokeW, col, yLayer, maxSeg); // top hook tip
      }

      // Weathered ~50%-desaturated naval aviation paint palette
      var TARMAC      = [0.02, 0.03, 0.05, 0.26];
      var WHITE       = [0.76, 0.79, 0.82, 0.76];
      var YELLOW      = [0.78, 0.72, 0.42, 0.78]; // ~50% desaturated weathered aviation ochre
      var RED         = [0.68, 0.34, 0.33, 0.78]; // ~50% desaturated muted naval brick red
      var CAT_DARK    = [0.13, 0.16, 0.19, 0.76];
      var CAT_RIM     = [0.54, 0.58, 0.62, 0.66];
      var JBD_PAD     = [0.12, 0.15, 0.18, 0.78];
      var SOFT_YELLOW = [0.72, 0.67, 0.44, 0.48];

      if (!useCRN) {
        // ============================================================
        // UFN CARRIER (Ford / Nimitz CATOBAR) — Reference Image 1
        // ============================================================
        var p0 = pt(0.02, 0.07);
        var p1 = pt(0.71, -0.57);
        var adx = p1[0] - p0[0], adz = p1[1] - p0[1];
        var alen = Math.hypot(adx, adz) || 1;
        var aux = adx / alen, auz = adz / alen;
        // Normal pointing starboard (+Z when stbdSign = +1)
        var nSide = (stbdSign > 0) ? 1 : -1;
        var anx = -auz * nSide, anz = aux * nSide;
        var rw = 0.245 * halfB;
        var rwyYaw = Math.atan2(adz, adx);

        // 1. Subtle tarmac underlay (landing corridor + forward bow cats)
        addRibbon(p0[0], p0[1], p1[0], p1[1], rw * 2.55, TARMAC, 0.018);
        var bowT0 = pt(0.60, 0.02), bowT1 = pt(0.98, 0.02);
        addRibbon(bowT0[0], bowT0[1], bowT1[0], bowT1[1], halfB * 0.78, TARMAC, 0.018);

        // 2. Bold alternating YELLOW / WHITE centerline (4), starting YELLOW at stern threshold
        var clSegLen = alen / 7.0;
        addAlternatingRibbon(p0[0], p0[1], p1[0], p1[1], 0.115 * s, clSegLen, YELLOW, WHITE, 0.033);

        // 3. Twin White Ladder Edge Strips (Starboard slightly longer, Port trimmed to oblique bow overhang)
        var sbExt0 = p0[0] + anx * rw, sbExt1 = p0[1] + anz * rw;
        var sbEnd0 = p0[0] + adx * 1.01 + anx * rw, sbEnd1 = p0[1] + adz * 1.01 + anz * rw;
        addLadderRail(sbExt0, sbExt1, sbEnd0, sbEnd1, 0.14 * s, 0.048 * s, 0.95 * s, 0.044 * s, WHITE, 0.032, true, true);

        var ptExt0 = p0[0] - anx * rw, ptExt1 = p0[1] - anz * rw;
        var ptEnd0 = p0[0] + adx * 0.93 - anx * rw, ptEnd1 = p0[1] + adz * 0.93 - anz * rw;
        addLadderRail(ptExt0, ptExt1, ptEnd0, ptEnd1, 0.14 * s, 0.048 * s, 0.95 * s, 0.044 * s, WHITE, 0.032, true, true);

        // Port angled overhang white edge trim
        var peA = pt(0.735, -0.43), peB = pt(0.655, -0.82);
        addRibbon(peA[0], peA[1], peB[0], peB[1], 0.056 * s, WHITE, 0.032);

        // 4. Starboard Red/White Alternating Dashed Foul Line with smooth island curve/jog (2)
        var sbFoulOff = rw + 0.27 * s;
        var sbFoulPts = [
          [p0[0] + anx * sbFoulOff, p0[1] + anz * sbFoulOff],
          [p0[0] + adx * 0.21 + anx * sbFoulOff, p0[1] + adz * 0.21 + anz * sbFoulOff],
          pt(0.22, 0.305),
          pt(0.275, 0.295),
          [p0[0] + adx * 0.39 + anx * sbFoulOff, p0[1] + adz * 0.39 + anz * sbFoulOff],
          [p0[0] + adx * 0.99 + anx * sbFoulOff, p0[1] + adz * 0.99 + anz * sbFoulOff]
        ];
        // Ensure starboard foul stays strictly inboard of islandBox
        var ib = meta.islandBox;
        if (ib) {
          for (var fpI = 0; fpI < sbFoulPts.length; fpI++) {
            var fp = sbFoulPts[fpI];
            if (fp[0] >= ib.minX - 0.55 * s && fp[0] <= ib.maxX + 0.55 * s) {
              var safeLim = ib.minZ - stbdSign * (0.14 * s);
              if (stbdSign > 0 && fp[1] > safeLim) fp[1] = safeLim;
              if (stbdSign < 0 && fp[1] < safeLim) fp[1] = safeLim;
            }
          }
        }
        addPolylineAlternating(sbFoulPts, 0.056 * s, 0.38 * s, RED, WHITE, 0.032);

        // Port Red/White Alternating Dashed Foul Line
        var ptFoulOff = -(rw + 0.27 * s);
        var pf0 = [p0[0] + adx * 0.03 + anx * ptFoulOff, p0[1] + adz * 0.03 + anz * ptFoulOff];
        var pf1 = [p0[0] + adx * 0.90 + anx * ptFoulOff, p0[1] + adz * 0.90 + anz * ptFoulOff];
        addAlternatingRibbon(pf0[0], pf0[1], pf1[0], pf1[1], 0.056 * s, 0.38 * s, RED, WHITE, 0.032);

        // 5. Four Catapults + Yellow JBD Outline Boxes + Bow Red/White Foul Lines (1)
        function addCatapult(a, b, jbdCenter, yaw) {
          addRibbon(a[0], a[1], b[0], b[1], 0.175 * s, CAT_RIM, 0.036);
          addRibbon(a[0], a[1], b[0], b[1], 0.115 * s, CAT_DARK, 0.039);
          addRectOutline(jbdCenter[0], jbdCenter[1], 0.34 * s, 0.44 * s, yaw, 0.044 * s, YELLOW, 0.044);
          addFilledRect(jbdCenter[0], jbdCenter[1], 0.26 * s, 0.36 * s, yaw, JBD_PAD, 0.038);
        }
        var c1a = pt(0.645, 0.27), c1b = pt(0.975, 0.19);
        addCatapult(c1a, c1b, pt(0.605, 0.275), Math.atan2(c1b[1] - c1a[1], c1b[0] - c1a[0]));
        var c2a = pt(0.645, -0.23), c2b = pt(0.975, -0.17);
        addCatapult(c2a, c2b, pt(0.605, -0.23), Math.atan2(c2b[1] - c2a[1], c2b[0] - c2a[0]));

        // Twin red/white alternating dashed foul lines between Bow Cat 1 & Cat 2 (1)
        var br1a = pt(0.62, 0.115), br1b = pt(0.97, 0.08);
        var br2a = pt(0.62, -0.09), br2b = pt(0.97, -0.065);
        addAlternatingRibbon(br1a[0], br1a[1], br1b[0], br1b[1], 0.052 * s, 0.34 * s, RED, WHITE, 0.033);
        addAlternatingRibbon(br2a[0], br2a[1], br2b[0], br2b[1], 0.052 * s, 0.34 * s, RED, WHITE, 0.033);

        // Starboard bow flare red/white dashed line (forward of Elevator #1)
        var sfA = pt(0.61, 0.69), sfB = pt(0.755, 0.50);
        addAlternatingRibbon(sfA[0], sfA[1], sfB[0], sfB[1], 0.052 * s, 0.34 * s, RED, WHITE, 0.033);

        // Waist Cat 3 & Cat 4 on the angled port deck
        var c3a = pt(0.37, -0.36), c3b = pt(0.69, -0.58);
        addCatapult(c3a, c3b, pt(0.315, -0.33), rwyYaw);
        var c4a = pt(0.32, -0.59), c4b = pt(0.64, -0.73);
        addCatapult(c4a, c4b, pt(0.265, -0.56), rwyYaw);

        // 6. Three Aircraft Elevator Safety Cutouts (3): double parallel Yellow (outer) + Red (inner) dashed lines
        function addElevatorHazard(uA, uB, zEdgeFrac, zInFrac) {
          var signOut = zEdgeFrac >= 0 ? 1 : -1;
          var du = (uB - uA) * 0.14;
          var outerPts = [
            pt(uA, zEdgeFrac),
            pt(uA + du, zInFrac),
            pt(uB - du, zInFrac),
            pt(uB, zEdgeFrac)
          ];
          var innerPts = [
            pt(uA + 0.009, zEdgeFrac),
            pt(uA + du + 0.009, zInFrac + signOut * 0.042),
            pt(uB - du - 0.009, zInFrac + signOut * 0.042),
            pt(uB - 0.009, zEdgeFrac)
          ];
          addPolylineDashed(outerPts, 0.044 * s, 0.24 * s, 0.18 * s, YELLOW, 0.033);
          addPolylineDashed(innerPts, 0.044 * s, 0.22 * s, 0.20 * s, RED, 0.034);
        }
        addElevatorHazard(0.48, 0.56, 0.78, 0.52);   // Starboard Forward Elevator #1
        addElevatorHazard(0.28, 0.36, 0.78, 0.52);   // Starboard Mid-Aft Elevator #2
        addElevatorHazard(0.14, 0.22, -0.77, -0.51); // Port Aft Elevator #3
      } else {
        // ============================================================
        // CRN CARRIER (Liaoning CV-16 / Shandong STOBAR) — Reference Image 2
        // ============================================================
        var cp0 = pt(0.025, 0.01);
        var cp1 = pt(0.635, -0.585);
        var cdx = cp1[0] - cp0[0], cdz = cp1[1] - cp0[1];
        var clen = Math.hypot(cdx, cdz) || 1;
        var cux = cdx / clen, cuz = cdz / clen;
        var cnSide = (stbdSign > 0) ? 1 : -1;
        var cnx = -cuz * cnSide, cnz = cux * cnSide;
        var crw = 0.245 * halfB;
        var cYaw = Math.atan2(cdz, cdx);

        // 1. Subtle tarmac underlay (angled landing corridor + ski-jump ramp)
        addRibbon(cp0[0], cp0[1], cp1[0], cp1[1], crw * 2.75, TARMAC, 0.018);
        var sjT0 = pt(0.66, 0.04), sjT1 = pt(0.985, 0.04);
        addRibbon(sjT0[0], sjT0[1], sjT1[0], sjT1[1], halfB * 0.66, TARMAC, 0.018, 0.30 * s);

        // 2. Bow Ski-Jump Hull Numeral '16' + crisp white bow ramp edge trim
        addBowNumeral16(0.922, 0.980, -0.15, 0.16, 0.24 * halfB, 0.065 * s, WHITE, 0.036);
        var bEdgePA = pt(0.72, -0.36), bEdgePB = pt(0.985, -0.30);
        var bEdgeSA = pt(0.72, 0.44),  bEdgeSB = pt(0.985, 0.37);
        addRibbon(bEdgePA[0], bEdgePA[1], bEdgePB[0], bEdgePB[1], 0.042 * s, WHITE, 0.033, 0.28 * s);
        addRibbon(bEdgeSA[0], bEdgeSA[1], bEdgeSB[0], bEdgeSB[1], 0.042 * s, WHITE, 0.033, 0.28 * s);

        // 3. Converging YELLOW DASHED Ski-Jump Takeoff Tramlines (3 Launch Positions)
        var t1a = pt(0.60, 0.33), t1b = pt(0.915, 0.07);
        var jbd1Ang = Math.atan2(t1b[1] - t1a[1], t1b[0] - t1a[0]);
        addDashedRibbon(t1a[0], t1a[1], t1b[0], t1b[1], 0.075 * s, 0.30 * s, 0.22 * s, YELLOW, 0.035);
        var jbd1 = pt(0.585, 0.34);
        addRectOutline(jbd1[0], jbd1[1], 0.45 * s, 0.37 * s, jbd1Ang, 0.032 * s, CAT_RIM, 0.039);
        addFilledRect(jbd1[0], jbd1[1], 0.42 * s, 0.34 * s, jbd1Ang, JBD_PAD, 0.040);

        // Long continuous diagonal track: Port-Aft JBD #3 -> Port-Forward JBD #2 -> Bow Apex
        var t3a = pt(0.295, -0.43), t2m = pt(0.59, -0.20), t2b = pt(0.915, -0.02);
        addPolylineDashed([t3a, t2m, t2b], 0.075 * s, 0.30 * s, 0.22 * s, YELLOW, 0.035);
        var jbd2Ang = Math.atan2(t2b[1] - t2m[1], t2b[0] - t2m[0]);
        addRectOutline(t2m[0], t2m[1], 0.45 * s, 0.37 * s, jbd2Ang, 0.032 * s, CAT_RIM, 0.039);
        addFilledRect(t2m[0], t2m[1], 0.42 * s, 0.34 * s, jbd2Ang, JBD_PAD, 0.040);
        addRectOutline(t3a[0], t3a[1], 0.45 * s, 0.37 * s, cYaw, 0.032 * s, CAT_RIM, 0.039);
        addFilledRect(t3a[0], t3a[1], 0.42 * s, 0.34 * s, cYaw, JBD_PAD, 0.040);

        // 4. CRN Angled Landing Runway
        // Bold WHITE DASHED centerline
        addDashedRibbon(cp0[0], cp0[1], cp1[0], cp1[1], 0.088 * s, 0.34 * s, 0.24 * s, WHITE, 0.034);

        // Twin White Ladder Edge Strips (Starboard & Port)
        addLadderRail(
          cp0[0] + cnx * crw, cp0[1] + cnz * crw,
          cp1[0] + cnx * crw, cp1[1] + cnz * crw,
          0.13 * s, 0.044 * s, 0.90 * s, 0.042 * s, WHITE, 0.033, true, true
        );
        addLadderRail(
          cp0[0] - cnx * crw, cp0[1] - cnz * crw,
          cp1[0] - cnx * crw, cp1[1] - cnz * crw,
          0.13 * s, 0.044 * s, 0.90 * s, 0.042 * s, WHITE, 0.033, true, true
        );

        // CONTINUOUS SOLID RED Outer Borders (CRN signature!)
        var rOff = crw + 0.145 * s;
        addRibbon(
          cp0[0] + cnx * rOff, cp0[1] + cnz * rOff,
          cp1[0] + cnx * rOff, cp1[1] + cnz * rOff,
          0.064 * s, RED, 0.033
        );
        addRibbon(
          cp0[0] - cnx * rOff, cp0[1] - cnz * rOff,
          cp1[0] - cnx * rOff, cp1[1] - cnz * rOff,
          0.064 * s, RED, 0.033
        );

        // Yellow Landing Spot Circle (3) mid-runway with cross-ticks
        var spot3 = pt(0.435, -0.41);
        addCircleRing(spot3[0], spot3[1], 0.24 * s, 0.036 * s, 24, YELLOW, 0.036);
        addRibbon(spot3[0] - 0.10 * s, spot3[1], spot3[0] + 0.10 * s, spot3[1], 0.030 * s, YELLOW, 0.036);
        addRibbon(spot3[0], spot3[1] - 0.10 * s, spot3[0], spot3[1] + 0.10 * s, 0.030 * s, YELLOW, 0.036);

        // 5. Starboard Parking Apron RED DASHED Foul Line curving cleanly past the island
        var apronPts = [
          pt(0.575, 0.78),
          pt(0.575, 0.24),
          pt(0.48, 0.03),
          pt(0.285, 0.13),
          pt(0.03, 0.48)
        ];
        addPolylineDashed(apronPts, 0.052 * s, 0.26 * s, 0.22 * s, RED, 0.033);

        // Subtle yellow tie-down T-crosses on forward & aft starboard parking bays
        var tdSpots = [pt(0.54, 0.62), pt(0.17, 0.58), pt(0.10, 0.54)];
        for (var tdi = 0; tdi < tdSpots.length; tdi++) {
          var td = tdSpots[tdi];
          addRibbon(td[0] - 0.20 * s, td[1], td[0] + 0.20 * s, td[1], 0.028 * s, SOFT_YELLOW, 0.031);
          addRibbon(td[0], td[1] - 0.20 * s, td[0], td[1] + 0.20 * s, 0.028 * s, SOFT_YELLOW, 0.031);
        }
      }

      return {
        tarmac: new Float32Array(tarmacData),
        lines: new Float32Array(0)
      };
    },

    computeCarrierParkedSpots: function (parts) {
      var meta = parts && parts.shipMeta;
      var fd = meta && meta.flightDeck;
      if (!fd) {
        return [
          { x: -1.6, y: 0.46, z: 0.38, yaw: -0.22 },
          { x: 0.2, y: 0.46, z: 0.38, yaw: -0.18 },
          { x: 1.6, y: 0.46, z: 0.38, yaw: -0.14 }
        ];
      }
      var bounds = parts.bounds || { min: [fd.minX, 0, fd.centerZ - fd.width * 0.5], max: [fd.maxX, fd.y + 1.0, fd.centerZ + fd.width * 0.5] };
      var minX = bounds.min[0], maxX = bounds.max[0];
      var L = Math.max(1.0, maxX - minX);
      var s = L / 18.0;
      var halfB = Math.max(0.5 * s, Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2])));
      var stbdSign = (fd.islandZ >= fd.centerZ) ? 1 : -1;
      var hasSkiJump = !!meta.hasSkiJump;
      var isCRN = ((parts && parts.faction) ? String(parts.faction).toUpperCase() === 'CRN' : false) || hasSkiJump;
      var deckY = (meta.deckSurfaceY !== undefined ? meta.deckSurfaceY : fd.y) + 0.015 * s;
      var ib = meta.islandBox;
      var widths = meta.deckWidthByX;
      var wingPad = Math.max(0.24 * s, halfB * 0.14);
      var minSep = Math.max(1.25 * s, L * 0.12);

      // Keep clear of the angled runway centerline + starboard apron track/catapult #1
      var rwy0 = isCRN ? [minX + 0.025 * L, stbdSign * 0.01 * halfB] : [minX + 0.02 * L, stbdSign * 0.07 * halfB];
      var rwy1 = isCRN ? [minX + 0.635 * L, -stbdSign * 0.585 * halfB] : [minX + 0.71 * L, -stbdSign * 0.57 * halfB];
      var rdx = rwy1[0] - rwy0[0], rdz = rwy1[1] - rwy0[1], rlen2 = rdx * rdx + rdz * rdz || 1;
      var rwClear = 0.245 * halfB + 0.34 * s;

      var cat0 = isCRN ? [minX + 0.58 * L, stbdSign * 0.34 * halfB] : [minX + 0.60 * L, stbdSign * 0.275 * halfB];
      var cat1 = isCRN ? [minX + 0.915 * L, stbdSign * 0.07 * halfB] : [minX + 0.975 * L, stbdSign * 0.19 * halfB];
      var cdx = cat1[0] - cat0[0], cdz = cat1[1] - cat0[1], clen2 = cdx * cdx + cdz * cdz || 1;

      function distToSeg(x, z, ax, az, dx, dz, len2) {
        var t = BB.clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
        return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
      }
      function getDeckExtentAt(x) {
        if (!widths || !widths.length) return { minZ: fd.centerZ - halfB * 0.75, maxZ: fd.centerZ + halfB * 0.75 };
        var best = widths[0], bestD = Infinity;
        for (var i = 0; i < widths.length; i++) {
          if (widths[i].count <= 0) continue;
          var d = Math.abs(widths[i].x - x);
          if (d < bestD) { bestD = d; best = widths[i]; }
        }
        return best;
      }
      function clearOfIsland(x, z) {
        if (!ib) return true;
        var padX = Math.max(0.38 * s, L * 0.032);
        var padZ = Math.max(0.32 * s, halfB * 0.15);
        return (x < ib.minX - padX || x > ib.maxX + padX || z < ib.minZ - padZ || z > ib.maxZ + padZ);
      }

      var preferred = isCRN
        ? [
          { u: 0.58, zF: 0.62, yaw: -0.26 },
          { u: 0.21, zF: 0.58, yaw: -0.24 },
          { u: 0.07, zF: 0.54, yaw: -0.20 },
          { u: 0.66, zF: 0.54, yaw: -0.26 },
          { u: 0.13, zF: 0.56, yaw: -0.22 }
        ]
        : [
          { u: 0.42, zF: 0.56, yaw: -0.26 },
          { u: 0.59, zF: 0.58, yaw: -0.26 },
          { u: 0.08, zF: 0.52, yaw: -0.20 },
          { u: 0.34, zF: 0.44, yaw: -0.24 },
          { u: 0.52, zF: 0.46, yaw: -0.24 }
        ];

      var spots = [];
      for (var pi = 0; pi < preferred.length && spots.length < 3; pi++) {
        var pr = preferred[pi];
        var cx = minX + pr.u * L;
        var cz = stbdSign * pr.zF * halfB;
        var ext = getDeckExtentAt(cx);
        if (cz < ext.minZ + wingPad * 0.5 || cz > ext.maxZ - wingPad * 0.5) continue;
        if (!clearOfIsland(cx, cz)) continue;
        if (distToSeg(cx, cz, rwy0[0], rwy0[1], rdx, rdz, rlen2) < rwClear) continue;
        if (distToSeg(cx, cz, cat0[0], cat0[1], cdx, cdz, clen2) < 0.34 * s) continue;
        var tooClose = false;
        for (var si = 0; si < spots.length; si++) {
          if (Math.hypot(cx - spots[si].x, cz - spots[si].z) < minSep) { tooClose = true; break; }
        }
        if (tooClose) continue;
        spots.push({ x: cx, y: deckY, z: cz, yaw: stbdSign > 0 ? pr.yaw : -pr.yaw });
      }
      // Fallback scan across open starboard deck
      var scanUs = [0.60, 0.44, 0.22, 0.08, 0.52, 0.32];
      var scanZFs = [0.60, 0.50, 0.40, 0.66];
      for (var zm = 0; zm < scanZFs.length && spots.length < 3; zm++) {
        for (var fi = 0; fi < scanUs.length && spots.length < 3; fi++) {
          var sx = minX + scanUs[fi] * L;
          var sz = stbdSign * scanZFs[zm] * halfB;
          if (!clearOfIsland(sx, sz)) continue;
          if (distToSeg(sx, sz, rwy0[0], rwy0[1], rdx, rdz, rlen2) < rwClear * 0.85) continue;
          var dup = false;
          for (var sj = 0; sj < spots.length; sj++) {
            if (Math.hypot(sx - spots[sj].x, sz - spots[sj].z) < minSep * 0.78) { dup = true; break; }
          }
          if (!dup) spots.push({ x: sx, y: deckY, z: sz, yaw: stbdSign > 0 ? -0.24 : 0.24 });
        }
      }
      return spots;
    }
  };
})(window.BB = window.BB || {});

