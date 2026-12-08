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

  MeshBuilder.prototype.addBox = function (cx, by, cz, sx, sy, sz, matBank, accent, yawY, pitchZ) {
    var hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    var cy = yawY ? Math.cos(yawY) : 1, syw = yawY ? Math.sin(yawY) : 0;
    var cp = pitchZ ? Math.cos(pitchZ) : 1, sp = pitchZ ? Math.sin(pitchZ) : 0;

    function pt(lx, ly, lz) {
      var ry = ly - hy;
      var px = lx * cp - ry * sp;
      var py = lx * sp + ry * cp + hy;
      var pz = lz;
      return [
        cx + px * cy - pz * syw,
        by + py,
        cz + px * syw + pz * cy
      ];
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
    this.pushQuad(b0, b1, b2, b3, matBank, accent);
  };

  MeshBuilder.prototype.addCylinder = function (cx, cy, cz, rStart, rEnd, len, segs, axis, matBank, accent, pitchZ) {
    var half = len * 0.5;
    var n = segs || 10;
    var cp = pitchZ ? Math.cos(pitchZ) : 1;
    var sp = pitchZ ? Math.sin(pitchZ) : 0;

    function ringPt(along, r, ang) {
      var u = Math.cos(ang) * r;
      var v = Math.sin(ang) * r;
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

    var a0Center = pitchZ
      ? [cx + (axis === 'X' ? -half * cp : 0), cy + (axis === 'X' ? -half * sp : -half * cp), cz + (axis === 'Z' ? -half : 0)]
      : (axis === 'X' ? [cx - half, cy, cz] : (axis === 'Z' ? [cx, cy, cz - half] : [cx, cy - half, cz]));
    var a1Center = pitchZ
      ? [cx + (axis === 'X' ? half * cp : 0), cy + (axis === 'X' ? half * sp : half * cp), cz + (axis === 'Z' ? half : 0)]
      : (axis === 'X' ? [cx + half, cy, cz] : (axis === 'Z' ? [cx, cy, cz + half] : [cx, cy + half, cz]));

    for (var i = 0; i < n; i++) {
      var th0 = (i / n) * Math.PI * 2;
      var th1 = ((i + 1) / n) * Math.PI * 2;
      var p0s = ringPt(-half, rStart, th0);
      var p1s = ringPt(-half, rStart, th1);
      var p0e = ringPt(half, rEnd, th0);
      var p1e = ringPt(half, rEnd, th1);
      this.pushQuad(p0s, p1s, p1e, p0e, matBank, accent);
      if (rStart > 0.001) this.pushTri(a0Center, p1s, p0s, matBank, accent);
      if (rEnd > 0.001) this.pushTri(a1Center, p0e, p1e, matBank, accent);
    }
  };

  // Lofted cross-sections along X
  MeshBuilder.prototype.addLoftX = function (sections, matBank, accent) {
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
    var first = sections[0];
    var last = sections[sections.length - 1];
    var fCenter = [first.x, 0, 0];
    var lCenter = [last.x, 0, 0];
    for (var k = 0; k < m; k++) {
      fCenter[1] += first.pts[k][0] / m;
      fCenter[2] += first.pts[k][1] / m;
      lCenter[1] += last.pts[k][0] / m;
      lCenter[2] += last.pts[k][1] / m;
    }
    for (var e = 0; e < m; e++) {
      var ne = (e + 1) % m;
      this.pushTri(fCenter, [first.x, first.pts[ne][0], first.pts[ne][1]], [first.x, first.pts[e][0], first.pts[e][1]], matBank, accent);
      this.pushTri(lCenter, [last.x, last.pts[e][0], last.pts[e][1]], [last.x, last.pts[ne][0], last.pts[ne][1]], matBank, accent);
    }
  };

  MeshBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  function LineBuilder() {
    this.data = [];
  }
  LineBuilder.prototype.addLine = function (p1, p2, col) {
    var d = this.data;
    d.push(p1[0], p1[1], p1[2], col[0], col[1], col[2], col[3]);
    d.push(p2[0], p2[1], p2[2], col[0], col[1], col[2], col[3]);
  };
  LineBuilder.prototype.addCircle = function (cx, cy, cz, r, segs, col) {
    var n = segs || Math.min(180, Math.max(32, Math.round(r * 4.5)));
    var minZ = 0.25;
    var maxZ = WW.GRID_H - 0.25;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * Math.PI * 2;
      var a1 = ((i + 1) / n) * Math.PI * 2;
      var x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      var x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      if ((z0 < minZ && z1 < minZ) || (z0 > maxZ && z1 > maxZ)) continue;
      z0 = Math.max(minZ, Math.min(maxZ, z0));
      z1 = Math.max(minZ, Math.min(maxZ, z1));
      this.addLine([x0, cy, z0], [x1, cy, z1], col);
    }
  };
  LineBuilder.prototype.addDashedCircle = function (cx, cy, cz, r, segs, col, dashRatio) {
    var n = segs || Math.min(180, Math.max(36, Math.round(r * 4.5)));
    var ratio = dashRatio || 0.56;
    var minZ = 0.25;
    var maxZ = WW.GRID_H - 0.25;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * Math.PI * 2;
      var a1 = ((i + ratio) / n) * Math.PI * 2;
      var x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      var x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      if ((z0 < minZ && z1 < minZ) || (z0 > maxZ && z1 > maxZ)) continue;
      z0 = Math.max(minZ, Math.min(maxZ, z0));
      z1 = Math.max(minZ, Math.min(maxZ, z1));
      this.addLine([x0, cy, z0], [x1, cy, z1], col);
    }
  };
  LineBuilder.prototype.addCornerReticle = function (cx, cy, cz, half, col) {
    var s = half * 0.44;
    this.addLine([cx - half, cy, cz - half], [cx - half + s, cy, cz - half], col);
    this.addLine([cx - half, cy, cz - half], [cx - half, cy, cz - half + s], col);
    this.addLine([cx + half, cy, cz - half], [cx + half - s, cy, cz - half], col);
    this.addLine([cx + half, cy, cz - half], [cx + half, cy, cz - half + s], col);
    this.addLine([cx + half, cy, cz + half], [cx + half - s, cy, cz + half], col);
    this.addLine([cx + half, cy, cz + half], [cx + half, cy, cz + half - s], col);
    this.addLine([cx - half, cy, cz + half], [cx - half + s, cy, cz + half], col);
    this.addLine([cx - half, cy, cz + half], [cx - half, cy, cz + half - s], col);
  };
  LineBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  function hullRing(halfH, halfW, deckY) {
    var yBot = 0.02;
    var yTop = deckY || (yBot + halfH * 2);
    return [
      [yBot, -halfW * 0.60],
      [yBot,  halfW * 0.60],
      [yTop,  halfW],
      [yTop, -halfW]
    ];
  }

  function circleRing(cy, r, segs) {
    var pts = [];
    for (var i = 0; i < segs; i++) {
      var a = (i / segs) * Math.PI * 2;
      pts.push([cy + Math.sin(a) * r, Math.cos(a) * r]);
    }
    return pts;
  }

  // === TOPOLOGICAL CHAIKIN CURVE SMOOTHING FOR SUPER-SAMPLED BORDER FIELD ===
  function chaikinPass(pts, closed, pinStart, pinEnd) {
    var n = pts.length;
    if (n < 2) return pts;
    var out = [];
    if (closed) {
      for (var i = 0; i < n; i++) {
        var a = pts[i];
        var b = pts[(i + 1) % n];
        out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      return out;
    }

    out.push(pts[0]);
    for (var j = 0; j < n - 1; j++) {
      var p0 = pts[j];
      var p1 = pts[j + 1];
      if (j > 0 || !pinStart) {
        out.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25]);
      }
      if (j < n - 2 || !pinEnd) {
        out.push([p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75]);
      }
    }
    out.push(pts[n - 1]);
    return out;
  }

  function simplifyPolyline(pts, closed, eps) {
    if (pts.length <= (closed ? 4 : 2)) return pts;
    var out = [];
    var n = pts.length;
    if (closed) {
      for (var i = 0; i < n; i++) {
        var prev = out.length > 0 ? out[out.length - 1] : pts[n - 1];
        var cur = pts[i];
        var next = pts[(i + 1) % n];
        var dx = next[0] - prev[0], dz = next[1] - prev[1];
        var base = Math.hypot(dx, dz) || 1;
        var area2 = Math.abs((cur[0] - prev[0]) * dz - (cur[1] - prev[1]) * dx);
        if (area2 / base >= eps || out.length < 3) {
          out.push(cur);
        }
      }
      return out.length >= 3 ? out : pts;
    }

    out.push(pts[0]);
    for (var j = 1; j < n - 1; j++) {
      var prevP = out[out.length - 1];
      var curP = pts[j];
      var nextP = pts[j + 1];
      var dx2 = nextP[0] - prevP[0], dz2 = nextP[1] - prevP[1];
      var base2 = Math.hypot(dx2, dz2) || 1;
      var area = Math.abs((curP[0] - prevP[0]) * dz2 - (curP[1] - prevP[1]) * dx2);
      if (area / base2 >= eps) {
        out.push(curP);
      }
    }
    out.push(pts[n - 1]);
    return out;
  }

  function emitDashedPolyline(lb, pts, closed, y, col, dashLen, gapLen) {
    var count = closed ? pts.length : pts.length - 1;
    var period = dashLen + gapLen;
    var acc = 0;
    for (var i = 0; i < count; i++) {
      var a = pts[i];
      var b = pts[(i + 1) % pts.length];
      var segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (segLen < 1e-5) continue;

      var pos = 0;
      var guard = 0;
      while (pos < segLen - 1e-5 && guard < 2000) {
        guard++;
        var mod = (acc + pos) % period;
        var inDash = mod < dashLen - 1e-6;
        var rawStep = inDash ? (dashLen - mod) : (period - mod);
        if (rawStep < 1e-4) rawStep = dashLen;
        var step = Math.min(rawStep, segLen - pos);
        if (inDash && step > 0.01) {
          var t0 = pos / segLen;
          var t1 = (pos + step) / segLen;
          lb.addLine(
            [a[0] + (b[0] - a[0]) * t0, y, a[1] + (b[1] - a[1]) * t0],
            [a[0] + (b[0] - a[0]) * t1, y, a[1] + (b[1] - a[1]) * t1],
            col
          );
        }
        pos += Math.max(step, 1e-4);
      }
      acc += segLen;
    }
  }

  WW.MeshLibrary = {
    buildUnitModel: function (type) {
      var mb = new MeshBuilder();
      var M = 0.05;
      var FX = 0.90;

      switch (type) {
        case 'TANK': {
          // Detailed MBT: twin track pods, 10 road wheels, sloped glacis, skirts, faceted turret, 120mm cannon & muzzle brake
          mb.addBox(0.0, 0.03, -0.22, 0.84, 0.14, 0.12, M, 0.62);
          mb.addBox(0.0, 0.03,  0.22, 0.84, 0.14, 0.12, M, 0.62);
          for (var w = -2; w <= 2; w++) {
            mb.addCylinder(w * 0.155, 0.08, -0.23, 0.072, 0.072, 0.13, 8, 'Z', M, 0.82);
            mb.addCylinder(w * 0.155, 0.08,  0.23, 0.072, 0.072, 0.13, 8, 'Z', M, 0.82);
          }
          mb.addLoftX([
            { x: -0.40, pts: [[0.10, -0.18], [0.10, 0.18], [0.29, 0.21], [0.29, -0.21]] },
            { x:  0.18, pts: [[0.10, -0.18], [0.10, 0.18], [0.30, 0.21], [0.30, -0.21]] },
            { x:  0.44, pts: [[0.10, -0.17], [0.10, 0.17], [0.19, 0.18], [0.19, -0.18]] }
          ], M, 0.86);
          mb.addBox(0.0, 0.14, -0.245, 0.80, 0.08, 0.04, M, 0.78);
          mb.addBox(0.0, 0.14,  0.245, 0.80, 0.08, 0.04, M, 0.78);
          mb.addCylinder(-0.02, 0.37, 0.0, 0.23, 0.17, 0.16, 8, 'Y', M, 0.94);
          mb.addBox(-0.20, 0.30, 0.0, 0.22, 0.13, 0.24, M, 0.88);
          mb.addCylinder(-0.08, 0.47, -0.07, 0.075, 0.06, 0.07, 8, 'Y', M, 0.96);
          mb.addCylinder(-0.25, 0.56, 0.10, 0.012, 0.008, 0.28, 6, 'Y', M, 0.95);
          // Cannon + evacuator + muzzle brake
          mb.addCylinder(0.38, 0.37, 0.0, 0.046, 0.032, 0.50, 8, 'X', M, 0.98);
          mb.addCylinder(0.30, 0.37, 0.0, 0.058, 0.058, 0.10, 8, 'X', M, 1.00);
          mb.addBox(0.62, 0.34, 0.0, 0.075, 0.07, 0.085, M, 1.00);
          break;
        }

        case 'MOBILE_MISSILE': {
          // 8x8 Ballistic Missile TEL Transporter-Erector-Launcher
          for (var a = 0; a < 4; a++) {
            var ax = -0.34 + a * 0.22;
            mb.addCylinder(ax, 0.09, -0.22, 0.09, 0.09, 0.09, 10, 'Z', M, 0.82);
            mb.addCylinder(ax, 0.09,  0.22, 0.09, 0.09, 0.09, 10, 'Z', M, 0.82);
          }
          // Heavy armored 8x8 flatbed chassis
          mb.addBox(-0.04, 0.12, 0.0, 0.92, 0.13, 0.38, M, 0.82);
          // Dual-cab forward driver housing + armored windshield band
          mb.addBox(0.28, 0.25, 0.0, 0.26, 0.20, 0.36, M, 0.92);
          mb.addBox(0.39, 0.33, 0.0, 0.06, 0.08, 0.30, FX, 0.90);
          // Hydraulic outrigger pads
          mb.addBox(-0.24, 0.03, -0.25, 0.10, 0.14, 0.09, M, 0.78);
          mb.addBox(-0.24, 0.03,  0.25, 0.10, 0.14, 0.09, M, 0.78);
          // Pivot Cradle
          mb.addBox(-0.22, 0.25, 0.0, 0.22, 0.14, 0.24, M, 0.88);
          // Elevated twin ballistic missile canisters angled at ~32 deg (pointing +X/+Y!)
          var mPitch = 0.56;
          mb.addCylinder(-0.02, 0.45, -0.095, 0.072, 0.068, 0.70, 10, 'X', M, 0.96, mPitch);
          mb.addCylinder(-0.02, 0.45,  0.095, 0.072, 0.068, 0.70, 10, 'X', M, 0.96, mPitch);
          // Tapered warhead cones protruding from canisters in bright FX accent
          mb.addCylinder(0.32, 0.67, -0.095, 0.066, 0.012, 0.20, 10, 'X', FX, 1.00, mPitch);
          mb.addCylinder(0.32, 0.67,  0.095, 0.066, 0.012, 0.20, 10, 'X', FX, 1.00, mPitch);
          break;
        }

        case 'INFANTRY': {
          // 3 distinct separated Infantry figures with clear gaps so silhouettes never blur
          var offsets = [[0.20, 0.0, 1.02], [-0.18, -0.24, 0.96], [-0.16, 0.24, 0.96]];
          for (var s = 0; s < offsets.length; s++) {
            var sx = offsets[s][0], sz = offsets[s][1], sc = offsets[s][2];
            mb.addCylinder(sx, 0.02, sz, 0.12 * sc, 0.11 * sc, 0.04, 8, 'Y', M, 0.45);
            mb.addCylinder(sx + 0.03, 0.16 * sc, sz - 0.048 * sc, 0.045 * sc, 0.038 * sc, 0.26 * sc, 6, 'Y', M, 0.80);
            mb.addCylinder(sx - 0.03, 0.16 * sc, sz + 0.048 * sc, 0.045 * sc, 0.038 * sc, 0.26 * sc, 6, 'Y', M, 0.80);
            mb.addBox(sx, 0.26 * sc, sz, 0.14 * sc, 0.23 * sc, 0.18 * sc, M, 0.90);
            mb.addBox(sx - 0.10 * sc, 0.29 * sc, sz, 0.075 * sc, 0.18 * sc, 0.14 * sc, M, 0.72);
            mb.addBox(sx + 0.12 * sc, 0.39 * sc, sz + 0.045 * sc, 0.17 * sc, 0.045 * sc, 0.045 * sc, M, 0.85);
            mb.addBox(sx + 0.23 * sc, 0.38 * sc, sz + 0.01 * sc, 0.32 * sc, 0.045 * sc, 0.032 * sc, M, 1.00);
            mb.addCylinder(sx, 0.53 * sc, sz, 0.058 * sc, 0.056 * sc, 0.095 * sc, 8, 'Y', M, 0.84);
            mb.addCylinder(sx, 0.59 * sc, sz, 0.115 * sc, 0.072 * sc, 0.075 * sc, 10, 'Y', M, 1.00);
          }
          break;
        }

        case 'ARTILLERY': {
          mb.addCylinder(0.0, 0.17, -0.27, 0.17, 0.17, 0.065, 12, 'Z', M, 0.86);
          mb.addCylinder(0.0, 0.17,  0.27, 0.17, 0.17, 0.065, 12, 'Z', M, 0.86);
          mb.addCylinder(0.0, 0.17, 0.0, 0.05, 0.05, 0.58, 8, 'Z', M, 0.82);
          mb.addBox(-0.26, 0.06, -0.15, 0.48, 0.07, 0.075, M, 0.74, -0.28);
          mb.addBox(-0.26, 0.06,  0.15, 0.48, 0.07, 0.075, M, 0.74,  0.28);
          mb.addBox(0.09, 0.17, 0.0, 0.055, 0.32, 0.44, M, 0.94, 0.0, -0.25);
          mb.addBox(0.02, 0.24, 0.0, 0.26, 0.15, 0.17, M, 0.90, 0.0, 0.42);
          mb.addCylinder(0.32, 0.41, 0.0, 0.056, 0.036, 0.62, 10, 'X', M, 1.00, 0.24);
          break;
        }

        case 'FIGHTER': {
          var fy = 0.80;
          mb.addLoftX([
            { x: -0.48, pts: circleRing(fy, 0.042, 8) },
            { x: -0.18, pts: circleRing(fy, 0.095, 8) },
            { x:  0.15, pts: circleRing(fy, 0.088, 8) },
            { x:  0.50, pts: circleRing(fy, 0.012, 8) }
          ], M, 0.95);
          mb.addBox(0.17, fy + 0.065, 0.0, 0.24, 0.075, 0.095, FX, 0.96);
          mb.addBox(-0.08, fy - 0.01, -0.26, 0.28, 0.032, 0.42, M, 0.90, -0.48);
          mb.addBox(-0.08, fy - 0.01,  0.26, 0.28, 0.032, 0.42, M, 0.90,  0.48);
          mb.addCylinder(-0.14, fy, -0.45, 0.020, 0.012, 0.26, 6, 'X', FX, 0.96);
          mb.addCylinder(-0.14, fy,  0.45, 0.020, 0.012, 0.26, 6, 'X', FX, 0.96);
          mb.addBox(-0.36, fy + 0.04, -0.075, 0.17, 0.18, 0.032, M, 0.94, 0.0, -0.35);
          mb.addBox(-0.36, fy + 0.04,  0.075, 0.17, 0.18, 0.032, M, 0.94, 0.0, -0.35);
          mb.addCylinder(-0.50, fy, 0.0, 0.044, 0.02, 0.08, 8, 'X', FX, 1.00);
          break;
        }

        case 'BOMBER': {
          var by = 0.90;
          mb.addLoftX([
            { x: -0.54, pts: circleRing(by, 0.048, 8) },
            { x: -0.10, pts: circleRing(by, 0.115, 8) },
            { x:  0.28, pts: circleRing(by, 0.105, 8) },
            { x:  0.56, pts: circleRing(by, 0.022, 8) }
          ], M, 0.92);
          mb.addBox(0.38, by + 0.065, 0.0, 0.20, 0.075, 0.13, FX, 0.92);
          mb.addBox(-0.04, by + 0.02, -0.34, 0.29, 0.036, 0.60, M, 0.90, -0.35);
          mb.addBox(-0.04, by + 0.02,  0.34, 0.29, 0.036, 0.60, M, 0.90,  0.35);
          var engZ = [-0.44, -0.23, 0.23, 0.44];
          for (var e = 0; e < engZ.length; e++) {
            mb.addCylinder(0.05, by - 0.03, engZ[e], 0.045, 0.040, 0.24, 8, 'X', M, 0.98);
          }
          mb.addBox(-0.42, by + 0.04, 0.0, 0.22, 0.26, 0.036, M, 0.95, 0.0, -0.3);
          mb.addBox(-0.46, by + 0.02, 0.0, 0.15, 0.032, 0.38, M, 0.88);
          break;
        }

        case 'TRANSPORT_PLANE': {
          var ty = 0.84;
          mb.addLoftX([
            { x: -0.50, pts: circleRing(ty + 0.03, 0.065, 8) },
            { x: -0.24, pts: circleRing(ty, 0.135, 8) },
            { x:  0.26, pts: circleRing(ty, 0.135, 8) },
            { x:  0.50, pts: circleRing(ty - 0.01, 0.032, 8) }
          ], M, 0.88);
          mb.addBox(0.34, ty + 0.085, 0.0, 0.16, 0.065, 0.145, FX, 0.92);
          mb.addBox(0.04, ty + 0.115, 0.0, 0.26, 0.042, 1.08, M, 0.90);
          var tz = [-0.38, -0.19, 0.19, 0.38];
          for (var tp = 0; tp < tz.length; tp++) {
            mb.addCylinder(0.11, ty + 0.08, tz[tp], 0.042, 0.036, 0.20, 8, 'X', M, 0.96);
          }
          mb.addBox(-0.42, ty + 0.08, 0.0, 0.19, 0.28, 0.042, M, 0.92);
          mb.addBox(-0.46, ty + 0.35, 0.0, 0.15, 0.032, 0.44, M, 0.94);
          break;
        }

        case 'DESTROYER': {
          mb.addLoftX([
            { x: -0.50, pts: hullRing(0.065, 0.095, 0.16) },
            { x: -0.16, pts: hullRing(0.075, 0.145, 0.18) },
            { x:  0.22, pts: hullRing(0.075, 0.125, 0.19) },
            { x:  0.54, pts: hullRing(0.075, 0.012, 0.21) }
          ], M, 0.84);
          mb.addCylinder(0.25, 0.22, 0.0, 0.062, 0.052, 0.075, 8, 'Y', M, 0.96);
          mb.addCylinder(0.35, 0.22, 0.0, 0.018, 0.015, 0.18, 6, 'X', M, 1.00);
          mb.addBox(0.04, 0.18, 0.0, 0.22, 0.20, 0.17, M, 0.94);
          mb.addBox(0.08, 0.38, 0.0, 0.085, 0.17, 0.085, M, 0.98);
          mb.addCylinder(-0.15, 0.25, 0.0, 0.048, 0.042, 0.15, 8, 'Y', M, 0.86);
          mb.addBox(-0.32, 0.17, 0.0, 0.18, 0.08, 0.13, M, 0.82);
          break;
        }

        case 'CRUISER': {
          mb.addLoftX([
            { x: -0.54, pts: hullRing(0.075, 0.115, 0.19) },
            { x: -0.18, pts: hullRing(0.085, 0.175, 0.21) },
            { x:  0.25, pts: hullRing(0.085, 0.155, 0.22) },
            { x:  0.58, pts: hullRing(0.085, 0.012, 0.25) }
          ], M, 0.86);
          mb.addCylinder(0.27, 0.25, 0.0, 0.078, 0.066, 0.085, 8, 'Y', M, 0.96);
          mb.addCylinder(0.38, 0.26, -0.022, 0.018, 0.015, 0.20, 6, 'X', M, 1.00);
          mb.addCylinder(0.38, 0.26,  0.022, 0.018, 0.015, 0.20, 6, 'X', M, 1.00);
          mb.addCylinder(-0.32, 0.23, 0.0, 0.072, 0.062, 0.075, 8, 'Y', M, 0.96);
          mb.addCylinder(-0.42, 0.24, 0.0, 0.018, 0.015, 0.18, 6, 'X', M, 1.00);
          mb.addBox(0.02, 0.21, 0.0, 0.28, 0.26, 0.19, M, 0.94);
          mb.addBox(0.06, 0.47, 0.0, 0.085, 0.15, 0.105, M, 1.00);
          mb.addCylinder(-0.14, 0.30, 0.0, 0.052, 0.046, 0.17, 8, 'Y', M, 0.88);
          break;
        }

        case 'BATTLESHIP': {
          mb.addLoftX([
            { x: -0.58, pts: hullRing(0.095, 0.155, 0.23) },
            { x: -0.20, pts: hullRing(0.105, 0.235, 0.25) },
            { x:  0.22, pts: hullRing(0.105, 0.205, 0.27) },
            { x:  0.62, pts: hullRing(0.105, 0.014, 0.31) }
          ], M, 0.88);
          var turrets = [
            { x: 0.35, y: 0.28, dir: 1 },
            { x: 0.20, y: 0.35, dir: 1 },
            { x: -0.35, y: 0.27, dir: -1 }
          ];
          for (var tr = 0; tr < turrets.length; tr++) {
            var tu = turrets[tr];
            mb.addCylinder(tu.x, tu.y, 0.0, 0.098, 0.082, 0.095, 8, 'Y', M, 0.98);
            for (var bz = -0.034; bz <= 0.034; bz += 0.034) {
              mb.addCylinder(tu.x + tu.dir * 0.14, tu.y + 0.01, bz, 0.017, 0.014, 0.23, 6, 'X', M, 1.00);
            }
          }
          mb.addBox(-0.02, 0.25, 0.0, 0.30, 0.23, 0.25, M, 0.94);
          mb.addBox( 0.02, 0.48, 0.0, 0.17, 0.21, 0.17, M, 0.98);
          mb.addBox( 0.02, 0.69, 0.0, 0.085, 0.17, 0.085, M, 1.00);
          mb.addCylinder(-0.18, 0.38, 0.0, 0.062, 0.052, 0.21, 8, 'Y', M, 0.88);
          break;
        }

        case 'CARRIER': {
          mb.addLoftX([
            { x: -0.58, pts: hullRing(0.095, 0.185, 0.23) },
            { x: -0.15, pts: hullRing(0.095, 0.225, 0.23) },
            { x:  0.30, pts: hullRing(0.095, 0.205, 0.24) },
            { x:  0.60, pts: hullRing(0.095, 0.022, 0.26) }
          ], M, 0.82);
          mb.addBox(0.0, 0.23, 0.02, 1.16, 0.075, 0.58, M, 0.92);
          mb.addBox(-0.08, 0.24, 0.15, 0.68, 0.065, 0.23, M, 0.96, 0.18);
          mb.addBox(-0.05, 0.30, -0.21, 0.31, 0.28, 0.125, M, 0.98);
          mb.addBox(-0.02, 0.58, -0.21, 0.105, 0.17, 0.085, M, 1.00);
          var deckJets = [-0.32, -0.02, 0.28];
          for (var j = 0; j < deckJets.length; j++) {
            mb.addBox(deckJets[j], 0.31, 0.09, 0.15, 0.032, 0.042, FX, 0.98, 0.3);
            mb.addBox(deckJets[j] - 0.01, 0.31, 0.09, 0.065, 0.022, 0.17, FX, 0.98, 0.3);
          }
          break;
        }

        case 'SUBMARINE': {
          // Ballistic Missile Submarine (SSBN) with teardrop hull + sail + raised dorsal SLBM missile bay hump
          mb.addLoftX([
            { x: -0.56, pts: circleRing(0.11, 0.022, 10) },
            { x: -0.34, pts: circleRing(0.11, 0.105, 10) },
            { x:  0.18, pts: circleRing(0.11, 0.142, 10) },
            { x:  0.44, pts: circleRing(0.11, 0.120, 10) },
            { x:  0.56, pts: circleRing(0.11, 0.022, 10) }
          ], M, 0.90);
          // Raised dorsal SLBM missile silo deck aft of sail
          mb.addBox(-0.14, 0.18, 0.0, 0.30, 0.09, 0.15, M, 0.96);
          // Prominent conning sail + fairwater planes + dual periscope masts
          mb.addBox(0.14, 0.21, 0.0, 0.24, 0.24, 0.095, M, 0.98);
          mb.addBox(0.16, 0.34, 0.0, 0.085, 0.028, 0.26, M, 0.95);
          mb.addCylinder(0.18, 0.51, 0.0, 0.018, 0.012, 0.17, 6, 'Y', M, 1.00);
          mb.addCylinder(0.10, 0.49, 0.0, 0.015, 0.010, 0.14, 6, 'Y', M, 1.00);
          // Bow diving planes + stern cruciform rudder
          mb.addBox(0.36, 0.12, 0.0, 0.10, 0.025, 0.34, M, 0.92);
          mb.addBox(-0.48, 0.11, 0.0, 0.10, 0.25, 0.025, M, 0.92);
          mb.addBox(-0.48, 0.11, 0.0, 0.10, 0.025, 0.25, M, 0.92);
          // Underwater wake ripple ring
          mb.addLoftX([
            { x: -0.60, pts: [[0.01, -0.05], [0.01, 0.05], [0.03, 0.06], [0.03, -0.06]] },
            { x:  0.00, pts: [[0.01, -0.19], [0.01, 0.19], [0.03, 0.20], [0.03, -0.20]] },
            { x:  0.60, pts: [[0.01, -0.04], [0.01, 0.04], [0.03, 0.05], [0.03, -0.05]] }
          ], FX, 0.68);
          break;
        }
      }
      return mb.toFloat32();
    },

    buildBuildingModel: function (type, isCapital, level) {
      var mb = new MeshBuilder();
      var B = 0.55;
      var FX = 0.90;

      if (type === 'CITY') {
        if (isCapital) {
          mb.addBox(0.0, 0.0, 0.0, 0.90, 0.14, 0.90, B, 0.74);
          mb.addBox(-0.26, 0.14, -0.24, 0.25, 0.56, 0.25, B, 0.86);
          mb.addBox( 0.26, 0.14,  0.24, 0.25, 0.48, 0.25, B, 0.86);
          mb.addBox(-0.26, 0.14,  0.24, 0.21, 0.40, 0.21, B, 0.82);
          mb.addBox( 0.26, 0.14, -0.24, 0.21, 0.42, 0.21, B, 0.82);
          mb.addBox(0.0, 0.14, 0.0, 0.38, 1.04, 0.38, B, 0.96);
          mb.addPyramid(0.0, 1.18, 0.0, 0.38, 0.52, 0.38, FX, 1.00);
        } else {
          var lvl = level || 1;
          mb.addBox(0.0, 0.0, 0.0, 0.78, 0.08, 0.78, B, 0.68);
          mb.addBox(-0.19, 0.08, -0.16, 0.25, 0.28 + lvl * 0.12, 0.25, B, 0.86);
          mb.addBox( 0.17, 0.08,  0.15, 0.27, 0.22 + lvl * 0.11, 0.27, B, 0.86);
          if (lvl >= 2) mb.addBox(0.15, 0.08, -0.17, 0.21, 0.36 + lvl * 0.12, 0.21, B, 0.94);
          if (lvl >= 3) mb.addPyramid(-0.19, 0.36 + lvl * 0.12, -0.16, 0.23, 0.20, 0.23, FX, 0.96);
        }
      } else if (type === 'BARRACKS') {
        mb.addBox(0.0, 0.0, 0.0, 0.76, 0.15, 0.70, B, 0.80);
        mb.addBox(-0.28, 0.15, -0.24, 0.17, 0.28, 0.17, B, 0.94);
        mb.addBox( 0.28, 0.15, -0.24, 0.17, 0.28, 0.17, B, 0.94);
        mb.addBox(-0.28, 0.15,  0.24, 0.17, 0.28, 0.17, B, 0.94);
        mb.addBox( 0.28, 0.15,  0.24, 0.17, 0.28, 0.17, B, 0.94);
        mb.addBox(0.0, 0.15, 0.0, 0.26, 0.12, 0.26, FX, 0.90);
      } else if (type === 'HARBOR') {
        mb.addBox(-0.10, 0.0, 0.0, 0.68, 0.15, 0.80, B, 0.78);
        mb.addBox(-0.25, 0.15, 0.17, 0.30, 0.24, 0.32, B, 0.88);
        mb.addBox( 0.24, 0.15, -0.19, 0.11, 0.60, 0.11, B, 0.96);
        mb.addBox( 0.04, 0.71, -0.19, 0.48, 0.075, 0.085, FX, 1.00, 0.0, -0.18);
      } else if (type === 'AIRBASE') {
        mb.addBox(0.0, 0.0, 0.14, 0.94, 0.06, 0.32, B, 0.76);
        mb.addBox(-0.25, 0.06, -0.23, 0.17, 0.50, 0.17, B, 0.96);
        mb.addBox(-0.25, 0.56, -0.23, 0.24, 0.11, 0.24, FX, 0.98);
        mb.addCylinder(0.18, 0.17, -0.21, 0.17, 0.17, 0.36, 8, 'X', B, 0.90);
      } else if (type === 'TECH_CENTER') {
        mb.addBox(0.0, 0.0, 0.0, 0.80, 0.12, 0.80, B, 0.78);
        mb.addCylinder(0.0, 0.27, 0.0, 0.30, 0.20, 0.30, 12, 'Y', B, 0.94);
        mb.addPyramid(0.0, 0.42, 0.0, 0.32, 0.34, 0.32, FX, 0.98);
      } else if (type === 'NUCLEAR_SILO') {
        mb.addCylinder(0.0, 0.12, 0.0, 0.44, 0.36, 0.26, 10, 'Y', B, 0.84);
        mb.addCylinder(0.0, 0.52, 0.0, 0.14, 0.11, 0.56, 10, 'Y', FX, 0.98);
        mb.addPyramid(0.0, 0.80, 0.0, 0.22, 0.28, 0.22, FX, 1.00);
      }
      return mb.toFloat32();
    },

    // === ULTRA-SMOOTH TOPOLOGICAL CHAIKIN BORDERS FROM 448x224 SUPER-SAMPLED FIELD ===
    buildSmoothBorderBuffers: function (state) {
      var field = WW.MapGenerator.buildBorderField(state);
      var W = field.subW;
      var H = field.subH;
      var owners = field.owners;
      var regions = field.regions;
      var isLand = field.isLand;
      var pId = state.playerNationId;

      var groups = {};
      var globalDeg = {};

      function vKey(vx, vy) {
        return vy * (W + 1) + vx;
      }

      function addRawEdge(kind, groupKey, styleInfo, x1, y1, x2, y2) {
        var k1 = vKey(x1, y1);
        var k2 = vKey(x2, y2);
        globalDeg[k1] = (globalDeg[k1] || 0) + 1;
        globalDeg[k2] = (globalDeg[k2] || 0) + 1;

        var g = groups[groupKey];
        if (!g) {
          g = { kind: kind, style: styleInfo, edges: [], deg: {} };
          groups[groupKey] = g;
        }
        g.edges.push([k1, k2, x1, y1, x2, y2]);
        g.deg[k1] = (g.deg[k1] || 0) + 1;
        g.deg[k2] = (g.deg[k2] || 0) + 1;
      }

      // 1. Collect unit sub-edges cleanly
      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var idx = y * W + x;
          var oA = owners[idx];
          var rA = regions[idx];
          var lA = isLand[idx];

          // Right boundary at x + 1
          if (x + 1 < W) {
            var idxR = y * W + (x + 1);
            var oR = owners[idxR];
            var rR = regions[idxR];
            var lR = isLand[idxR];
            if (oA !== oR && (lA || lR)) {
              var sA = oA || '~SEA';
              var sR = oR || '~SEA';
              var gk = 'N|' + (sA < sR ? sA + '|' + sR : sR + '|' + sA);
              addRawEdge('NATIONAL', gk, { a: oA, b: oR, coast: !(lA && lR) }, x + 1, y, x + 1, y + 1);
            } else if (lA && lR && oA === oR && rA && rR && rA !== rR) {
              var rgk = 'R|' + (rA < rR ? rA + '|' + rR : rR + '|' + rA);
              addRawEdge('REGION', rgk, { owner: oA }, x + 1, y, x + 1, y + 1);
            }
          } else if (lA) {
            addRawEdge('NATIONAL', 'N|' + oA + '|~EDGE', { a: oA, b: null, coast: true }, W, y, W, y + 1);
          }

          if (x === 0 && lA) {
            addRawEdge('NATIONAL', 'N|' + oA + '|~EDGE0', { a: oA, b: null, coast: true }, 0, y, 0, y + 1);
          }

          // Bottom boundary at y + 1
          if (y + 1 < H) {
            var idxB = (y + 1) * W + x;
            var oB = owners[idxB];
            var rB = regions[idxB];
            var lB = isLand[idxB];
            if (oA !== oB && (lA || lB)) {
              var sbA = oA || '~SEA';
              var sbB = oB || '~SEA';
              var bGk = 'N|' + (sbA < sbB ? sbA + '|' + sbB : sbB + '|' + sbA);
              addRawEdge('NATIONAL', bGk, { a: oA, b: oB, coast: !(lA && lB) }, x, y + 1, x + 1, y + 1);
            } else if (lA && lB && oA === oB && rA && rB && rA !== rB) {
              var rbGk = 'R|' + (rA < rB ? rA + '|' + rB : rB + '|' + rA);
              addRawEdge('REGION', rbGk, { owner: oA }, x, y + 1, x + 1, y + 1);
            }
          } else if (lA) {
            addRawEdge('NATIONAL', 'N|' + oA + '|~EDGEH', { a: oA, b: null, coast: true }, x, H, x + 1, H);
          }

          if (y === 0 && lA) {
            addRawEdge('NATIONAL', 'N|' + oA + '|~EDGEY0', { a: oA, b: null, coast: true }, x, 0, x + 1, 0);
          }
        }
      }

      var lbNat = new LineBuilder();
      var lbReg = new LineBuilder();

      function isPinnedVertex(vk, vx, vy, gDeg) {
        if (vx === 0 || vx === W || vy === 0 || vy === H) return true;
        if ((globalDeg[vk] || 0) !== 2) return true;
        if ((gDeg[vk] || 0) !== 2) return true;
        return false;
      }

      var groupKeys = Object.keys(groups);
      for (var gi = 0; gi < groupKeys.length; gi++) {
        var grp = groups[groupKeys[gi]];
        var adj = {};
        var edges = grp.edges;
        for (var ei = 0; ei < edges.length; ei++) {
          var e = edges[ei];
          if (!adj[e[0]]) adj[e[0]] = [];
          if (!adj[e[1]]) adj[e[1]] = [];
          adj[e[0]].push({ to: e[1], ei: ei, tx: e[4], ty: e[5] });
          adj[e[1]].push({ to: e[0], ei: ei, tx: e[2], ty: e[3] });
        }

        var usedEdge = new Uint8Array(edges.length);

        // Determine colors
        var col, colHalo = null;
        if (grp.kind === 'NATIONAL') {
          var st = grp.style;
          var isPlayer = st.a === pId || st.b === pId;
          var isMajor = (st.a && state.countries[st.a] && state.countries[st.a].playable) ||
                        (st.b && state.countries[st.b] && state.countries[st.b].playable);
          if (isPlayer) {
            col = [1.0, 1.0, 1.0, 0.98];
            colHalo = st.coast ? [0.55, 0.88, 0.98, 0.34] : [0.60, 0.94, 1.0, 0.42];
          } else if (!st.coast && isMajor) {
            col = [0.88, 0.90, 0.94, 0.90];
          } else if (!st.coast) {
            col = [0.66, 0.68, 0.72, 0.78];
          } else if (isMajor) {
            col = [0.76, 0.80, 0.86, 0.82];
          } else {
            col = [0.54, 0.58, 0.62, 0.70];
          }
        } else {
          var regIsPlayer = grp.style.owner === pId;
          col = regIsPlayer ? [0.58, 0.70, 0.76, 0.78] : [0.42, 0.46, 0.50, 0.65];
        }

        function traceChain(startIdx, reverseFirst) {
          usedEdge[startIdx] = 1;
          var se = edges[startIdx];
          var startVk = reverseFirst ? se[1] : se[0];
          var startX = reverseFirst ? se[4] : se[2];
          var startY = reverseFirst ? se[5] : se[3];
          var curVk = reverseFirst ? se[0] : se[1];
          var curX = reverseFirst ? se[2] : se[4];
          var curY = reverseFirst ? se[3] : se[5];

          var pts = [[startX * 0.5, startY * 0.5], [curX * 0.5, curY * 0.5]];
          var startPinned = isPinnedVertex(startVk, startX, startY, grp.deg);
          var endPinned = isPinnedVertex(curVk, curX, curY, grp.deg);

          var guard = 0;
          while (!endPinned && guard < 4000) {
            guard++;
            var nextList = adj[curVk];
            if (!nextList) break;
            var picked = null;
            for (var ni = 0; ni < nextList.length; ni++) {
              if (!usedEdge[nextList[ni].ei]) {
                picked = nextList[ni];
                break;
              }
            }
            if (!picked) break;
            usedEdge[picked.ei] = 1;
            curVk = picked.to;
            curX = picked.tx;
            curY = picked.ty;
            if (curVk === startVk) {
              // Closed loop
              return { pts: pts, closed: true, startPinned: false, endPinned: false };
            }
            pts.push([curX * 0.5, curY * 0.5]);
            endPinned = isPinnedVertex(curVk, curX, curY, grp.deg);
          }
          return { pts: pts, closed: false, startPinned: startPinned, endPinned: endPinned };
        }

        // First trace chains starting at pinned/open vertices
        for (var eIdx = 0; eIdx < edges.length; eIdx++) {
          if (usedEdge[eIdx]) continue;
          var ed = edges[eIdx];
          var p0 = isPinnedVertex(ed[0], ed[2], ed[3], grp.deg);
          var p1 = isPinnedVertex(ed[1], ed[4], ed[5], grp.deg);
          if (!p0 && !p1) continue;
          var chain = traceChain(eIdx, p1 && !p0);
          var smooth = chaikinPass(chain.pts, chain.closed, chain.startPinned, chain.endPinned);
          smooth = chaikinPass(smooth, chain.closed, chain.startPinned, chain.endPinned);
          smooth = chaikinPass(smooth, chain.closed, chain.startPinned, chain.endPinned);
          smooth = simplifyPolyline(smooth, chain.closed, 0.010);

          if (grp.kind === 'NATIONAL') {
            var count = chain.closed ? smooth.length : smooth.length - 1;
            for (var k = 0; k < count; k++) {
              var a = smooth[k], b = smooth[(k + 1) % smooth.length];
              lbNat.addLine([a[0], 0.02, a[1]], [b[0], 0.02, b[1]], col);
              if (colHalo) {
                var dx = b[0] - a[0], dz = b[1] - a[1];
                var l = Math.hypot(dx, dz) || 1;
                var nx = (-dz / l) * 0.042, nz = (dx / l) * 0.042;
                lbNat.addLine([a[0] + nx, 0.025, a[1] + nz], [b[0] + nx, 0.025, b[1] + nz], colHalo);
              }
            }
          } else {
            emitDashedPolyline(lbReg, smooth, chain.closed, 0.015, col, 0.42, 0.26);
          }
        }

        // Remaining closed island/enclosed loops
        for (var eIdx2 = 0; eIdx2 < edges.length; eIdx2++) {
          if (usedEdge[eIdx2]) continue;
          var loop = traceChain(eIdx2, false);
          var smLoop = chaikinPass(loop.pts, loop.closed, loop.startPinned, loop.endPinned);
          smLoop = chaikinPass(smLoop, loop.closed, loop.startPinned, loop.endPinned);
          smLoop = chaikinPass(smLoop, loop.closed, loop.startPinned, loop.endPinned);
          smLoop = simplifyPolyline(smLoop, loop.closed, 0.010);

          if (grp.kind === 'NATIONAL') {
            var cntL = loop.closed ? smLoop.length : smLoop.length - 1;
            for (var kl = 0; kl < cntL; kl++) {
              var al = smLoop[kl], bl = smLoop[(kl + 1) % smLoop.length];
              lbNat.addLine([al[0], 0.02, al[1]], [bl[0], 0.02, bl[1]], col);
              if (colHalo) {
                var dxl = bl[0] - al[0], dzl = bl[1] - al[1];
                var ll = Math.hypot(dxl, dzl) || 1;
                var nxl = (-dzl / ll) * 0.042, nzl = (dxl / ll) * 0.042;
                lbNat.addLine([al[0] + nxl, 0.025, al[1] + nzl], [bl[0] + nxl, 0.025, bl[1] + nzl], colHalo);
              }
            }
          } else {
            emitDashedPolyline(lbReg, smLoop, loop.closed, 0.015, col, 0.42, 0.26);
          }
        }
      }

      return {
        national: lbNat.toFloat32(),
        region: lbReg.toFloat32()
      };
    },

    buildNationalBorderLines: function (state) {
      return WW.MeshLibrary.buildSmoothBorderBuffers(state).national;
    },

    buildRegionBorderLines: function (state) {
      return WW.MeshLibrary.buildSmoothBorderBuffers(state).region;
    },

    buildMountainChevrons: function (state) {
      var lb = new LineBuilder();
      var col = [0.28, 0.30, 0.33, 0.50];
      for (var i = 0; i < state.tiles.length; i++) {
        var t = state.tiles[i];
        if (t.terrain !== WW.TERRAIN.MOUNTAIN) continue;
        // Thin out density slightly on 224x112 while preserving mountain chain silhouettes
        if (((t.x + t.y) & 1) === 1) continue;
        var cx = t.x + 0.5, cz = t.y + 0.5;
        lb.addLine([cx - 0.28, 0.01, cz + 0.14], [cx, 0.24, cz - 0.05], col);
        lb.addLine([cx, 0.24, cz - 0.05], [cx + 0.28, 0.01, cz + 0.14], col);
      }
      return lb.toFloat32();
    },

    buildGridLines: function () {
      var lb = new LineBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var colMajor = [0.22, 0.24, 0.28, 0.40];
      var colMinor = [0.09, 0.10, 0.12, 0.24];
      for (var x = 0; x <= W; x++) {
        var c = (x % 10 === 0) ? colMajor : colMinor;
        lb.addLine([x, 0.005, 0], [x, 0.005, H], c);
      }
      for (var y = 0; y <= H; y++) {
        var c2 = (y % 10 === 0) ? colMajor : colMinor;
        lb.addLine([0, 0.005, y], [W, 0.005, y], c2);
      }
      return lb.toFloat32();
    },

    buildGroundMotionLines: function (state, uiContext, animTime) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};
      var W = WW.GRID_W;
      var H = WW.GRID_H;

      // 1. Clean outer perimeter outline of reachable territory
      if (ctx.reachableMap) {
        var keys = Object.keys(ctx.reachableMap);
        var perimCol = [0.55, 0.85, 0.78, 0.75];
        for (var i = 0; i < keys.length; i++) {
          var cell = ctx.reachableMap[keys[i]];
          var cx = cell.x, cy = cell.y;
          if (!ctx.reachableMap[cy * W + WW.wrapX(cx + 1)]) {
            lb.addLine([cx + 1, 0.03, cy], [cx + 1, 0.03, cy + 1], perimCol);
          }
          if (!ctx.reachableMap[cy * W + WW.wrapX(cx - 1)]) {
            lb.addLine([cx, 0.03, cy], [cx, 0.03, cy + 1], perimCol);
          }
          if (cy + 1 >= H || !ctx.reachableMap[(cy + 1) * W + cx]) {
            lb.addLine([cx, 0.03, cy + 1], [cx + 1, 0.03, cy + 1], perimCol);
          }
          if (cy - 1 < 0 || !ctx.reachableMap[(cy - 1) * W + cx]) {
            lb.addLine([cx, 0.03, cy], [cx + 1, 0.03, cy], perimCol);
          }
        }
      }

      // 2. Long-Range Attack / Cruise / Nuclear Range Rings around Selected Unit or Silo
      if (ctx.rangeRings && ctx.rangeRings.length > 0 && ctx.selectedTile) {
        var rcx = ctx.selectedTile.x + 0.5;
        var rcz = ctx.selectedTile.y + 0.5;
        for (var ri = 0; ri < ctx.rangeRings.length; ri++) {
          var ring = ctx.rangeRings[ri];
          if (ring.global) {
            // ICBM Global meridian reticle around launch site
            var gCol = [1.0, 0.44, 0.46, 0.82];
            lb.addCircle(rcx, 0.055, rcz, 48, 120, gCol);
            lb.addLine([rcx - 10, 0.06, rcz], [rcx + 10, 0.06, rcz], gCol);
            lb.addLine([rcx, 0.06, Math.max(0.5, rcz - 10)], [rcx, 0.06, Math.min(H - 0.5, rcz + 10)], gCol);
            continue;
          }
          var segs = Math.min(180, Math.max(40, Math.round(ring.radius * 4.5)));
          if (ring.kind === 'ATTACK') {
            var aCol = ring.locked ? [0.65, 0.52, 0.36, 0.50] : [1.0, 0.74, 0.44, 0.88];
            lb.addCircle(rcx, 0.05, rcz, ring.radius, segs, aCol);
            // 8 subtle radial range ticks pointing inward
            for (var tk = 0; tk < 8; tk++) {
              var ang = (tk / 8) * Math.PI * 2;
              var rx0 = rcx + Math.cos(ang) * ring.radius;
              var rz0 = rcz + Math.sin(ang) * ring.radius;
              var rx1 = rcx + Math.cos(ang) * Math.max(0.5, ring.radius - 0.45);
              var rz1 = rcz + Math.sin(ang) * Math.max(0.5, ring.radius - 0.45);
              if (rz0 >= 0.3 && rz0 <= H - 0.3) {
                lb.addLine([rx0, 0.055, rz0], [rx1, 0.055, rz1], aCol);
              }
            }
          } else if (ring.kind === 'CRUISE') {
            var cCol = ring.locked ? [0.62, 0.56, 0.36, 0.40] : [1.0, 0.88, 0.48, 0.80];
            lb.addDashedCircle(rcx, 0.052, rcz, ring.radius, segs, cCol, 0.60);
          } else if (ring.kind === 'NUKE') {
            var nCol = ring.locked ? [0.65, 0.38, 0.38, 0.42] : [1.0, 0.44, 0.46, 0.88];
            lb.addDashedCircle(rcx, 0.055, rcz, ring.radius, segs, nCol, 0.46);
            lb.addDashedCircle(rcx, 0.055, rcz, Math.max(0.8, ring.radius - 0.25), segs, [nCol[0], nCol[1], nCol[2], nCol[3] * 0.55], 0.46);
          }
        }
      }

      // 3. Animated 3D Directional Motion Path Arrow (hover preview OR active marching unit!)
      var path = ctx.activeMotionPath && ctx.activeMotionPath.length >= 2
        ? ctx.activeMotionPath
        : ctx.previewPath;
      if (path && path.length >= 2) {
        var arrowCol = [0.68, 1.0, 0.90, 1.0];
        var pulseCol = [1.0, 1.0, 1.0, 0.95];
        var yShaft = 0.085;
        var phase = (animTime * 2.2) % 1.0;

        for (var p = 0; p < path.length - 1; p++) {
          var a = path[p];
          var b = path[p + 1];
          var sdx = WW.wrappedSignedDx(a.x, b.x);
          var ax = a.x + 0.5, az = a.y + 0.5;
          var bx = ax + sdx, bz = b.y + 0.5;
          var len = Math.hypot(bx - ax, bz - az) || 1;
          var dirX = (bx - ax) / len, dirZ = (bz - az) / len;
          var perpX = -dirZ, perpZ = dirX;

          lb.addLine([ax + perpX * 0.055, yShaft, az + perpZ * 0.055], [bx + perpX * 0.055, yShaft, bz + perpZ * 0.055], arrowCol);
          lb.addLine([ax - perpX * 0.055, yShaft, az - perpZ * 0.055], [bx - perpX * 0.055, yShaft, bz - perpZ * 0.055], arrowCol);

          var t = phase;
          var mx = ax + (bx - ax) * t;
          var mz = az + (bz - az) * t;
          lb.addLine([mx - dirX * 0.16 + perpX * 0.14, yShaft + 0.02, mz - dirZ * 0.16 + perpZ * 0.14], [mx, yShaft + 0.02, mz], pulseCol);
          lb.addLine([mx - dirX * 0.16 - perpX * 0.14, yShaft + 0.02, mz - dirZ * 0.16 - perpZ * 0.14], [mx, yShaft + 0.02, mz], pulseCol);
        }

        var prev = path[path.length - 2];
        var dest = path[path.length - 1];
        var hdx = WW.wrappedSignedDx(prev.x, dest.x);
        var hdz = dest.y - prev.y;
        var hlen = Math.hypot(hdx, hdz) || 1;
        var fx = hdx / hlen, fz = hdz / hlen;
        var px = -fz, pz = fx;
        var tipX = dest.x + 0.5 + fx * 0.28, tipZ = dest.y + 0.5 + fz * 0.28;
        var baseX = dest.x + 0.5 - fx * 0.22, baseZ = dest.y + 0.5 - fz * 0.22;
        var wL = [baseX + px * 0.30, yShaft + 0.02, baseZ + pz * 0.30];
        var wR = [baseX - px * 0.30, yShaft + 0.02, baseZ - pz * 0.30];
        var tip = [tipX, yShaft + 0.04, tipZ];
        lb.addLine(wL, tip, arrowCol);
        lb.addLine(wR, tip, arrowCol);
        lb.addLine(wL, wR, arrowCol);
      }

      // 4. Unmistakable Bright Selection Lock Highlight (pulsing double ring + brackets + vertical corners)
      if (ctx.selectedTile) {
        var st = ctx.selectedTile;
        var scx = st.x + 0.5;
        var scz = st.y + 0.5;
        var pulse = 0.05 * Math.sin(animTime * 4.2);
        var selCol = [0.54, 1.0, 0.92, 1.0];
        var selSoft = [0.54, 1.0, 0.92, 0.55];
        lb.addCornerReticle(scx, 0.06, scz, 0.58 + pulse * 0.4, selCol);
        lb.addCircle(scx, 0.06, scz, 0.68 + pulse, 28, selCol);
        lb.addCircle(scx, 0.05, scz, 0.84 - pulse * 0.5, 28, selSoft);

        // Short vertical bracket posts so selected tile/unit stands out cleanly in 3D space
        var half = 0.58;
        lb.addLine([scx - half, 0.06, scz - half], [scx - half, 0.26, scz - half], selSoft);
        lb.addLine([scx + half, 0.06, scz - half], [scx + half, 0.26, scz - half], selSoft);
        lb.addLine([scx + half, 0.06, scz + half], [scx + half, 0.26, scz + half], selSoft);
        lb.addLine([scx - half, 0.06, scz + half], [scx - half, 0.26, scz + half], selSoft);

        if (ctx.spin360) {
          lb.addDashedCircle(scx, 0.07, scz, 1.05, 24, [0.95, 0.95, 0.95, 0.88], 0.55);
        }
      }

      return lb.toFloat32();
    },

    buildSkyOverlayLines: function (state, uiContext) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};

      // Explicit target crosshairs OR hostile targets automatically inside selected unit range
      var targets = (ctx.targetCoords && ctx.targetCoords.length > 0)
        ? ctx.targetCoords
        : (ctx.autoAttackTargets || []);
      for (var j = 0; j < targets.length; j++) {
        var tc = targets[j];
        var cx = tc.x + 0.5, cz = tc.y + 0.5;
        var tCol = [1.0, 0.48, 0.44, 0.95];
        lb.addCornerReticle(cx, 0.14, cz, 0.52, tCol);
        lb.addCircle(cx, 0.14, cz, 0.42, 16, tCol);
        lb.addLine([cx - 0.34, 0.15, cz - 0.34], [cx + 0.34, 0.15, cz + 0.34], tCol);
        lb.addLine([cx + 0.34, 0.15, cz - 0.34], [cx - 0.34, 0.15, cz + 0.34], tCol);
      }

      // Hover ballistic attack / missile strike preview arc
      if (ctx.hoverAttackArc) {
        var ha = ctx.hoverAttackArc;
        var adx = WW.wrappedSignedDx(ha.x1, ha.x2);
        var aSegs = 20;
        var aPeak = ha.isNuke ? Math.min(14.0, 4.5 + Math.hypot(adx, ha.y2 - ha.y1) * 0.22)
                              : Math.min(8.0, 1.8 + Math.hypot(adx, ha.y2 - ha.y1) * 0.22);
        var arcCol = ha.isNuke ? [1.0, 0.42, 0.44, 0.96] : [1.0, 0.78, 0.44, 0.94];
        for (var s = 0; s < aSegs; s++) {
          var t0 = s / aSegs;
          var t1 = (s + 0.7) / aSegs;
          lb.addLine(
            [ha.x1 + 0.5 + adx * t0, 0.35 + Math.sin(t0 * Math.PI) * aPeak, ha.y1 + 0.5 + (ha.y2 - ha.y1) * t0],
            [ha.x1 + 0.5 + adx * t1, 0.35 + Math.sin(t1 * Math.PI) * aPeak, ha.y1 + 0.5 + (ha.y2 - ha.y1) * t1],
            arcCol
          );
        }
        lb.addCircle(ha.x2 + 0.5, 0.16, ha.y2 + 0.5, 0.65, 20, arcCol);
      }

      // Elevated live firing/missile trajectories
      var now = Date.now();
      if (state.activeEffects) {
        for (var e = 0; e < state.activeEffects.length; e++) {
          var eff = state.activeEffects[e];
          var age = now - eff.createdAt;
          if (age > eff.duration) continue;
          var prog = age / eff.duration;

          if (eff.type === 'MISSILE_ARC' || eff.type === 'PROJECTILE') {
            var sdx = WW.wrappedSignedDx(eff.x1, eff.x2);
            var segs = 20;
            var peak = eff.isNuke ? 10.5 : 3.6;
            for (var s2 = 0; s2 < segs; s2++) {
              var u0 = (s2 / segs) * Math.min(1, prog * 1.4);
              var u1 = ((s2 + 1) / segs) * Math.min(1, prog * 1.4);
              var p0x = eff.x1 + 0.5 + sdx * u0;
              var p0z = eff.y1 + 0.5 + (eff.y2 - eff.y1) * u0;
              var p0y = 0.35 + Math.sin(u0 * Math.PI) * peak;
              var p1x = eff.x1 + 0.5 + sdx * u1;
              var p1z = eff.y1 + 0.5 + (eff.y2 - eff.y1) * u1;
              var p1y = 0.35 + Math.sin(u1 * Math.PI) * peak;
              lb.addLine([p0x, p0y, p0z], [p1x, p1y, p1z], [1.0, 0.78, 0.46, 1.0 - prog * 0.5]);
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
          var r = (0.30 + prog * eff.radius);
          mb.addCylinder(eff.x + 0.5, 0.25, eff.y + 0.5, r, r * 0.4, r * 0.9, 8, 'Y', 0.90, 1.0 - prog * 0.7);
        } else if (eff.type === 'NUKE_MUSHROOM') {
          var stemH = 0.45 + Math.min(1.0, prog * 2.2) * 4.5;
          var capR = 0.5 + Math.sin(Math.min(1, prog * 1.5) * Math.PI * 0.5) * 2.8;
          mb.addCylinder(eff.x + 0.5, stemH * 0.5, eff.y + 0.5, 0.52, 0.34, stemH, 10, 'Y', 0.90, 1.0 - prog * 0.35);
          mb.addCylinder(eff.x + 0.5, stemH * 0.95, eff.y + 0.5, capR, capR * 0.65, 1.3, 10, 'Y', 0.90, 1.0 - prog * 0.25);
        }
      }
      state.activeEffects = kept;
      return mb.toFloat32();
    }
  };
})(window.WW = window.WW || {});
