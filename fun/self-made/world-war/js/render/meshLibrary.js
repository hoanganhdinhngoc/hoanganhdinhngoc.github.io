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
      // Pitch around Z relative to box center, then yaw around Y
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

  MeshBuilder.prototype.addCylinder = function (cx, cy, cz, rStart, rEnd, len, segs, axis, matBank, accent) {
    var half = len * 0.5;
    var n = segs || 10;
    function ringPt(along, r, ang) {
      var u = Math.cos(ang) * r;
      var v = Math.sin(ang) * r;
      if (axis === 'X') return [cx + along, cy + u, cz + v];
      if (axis === 'Z') return [cx + u, cy + v, cz + along];
      return [cx + u, cy + along, cz + v]; // 'Y'
    }
    var a0Center = axis === 'X' ? [cx - half, cy, cz] : (axis === 'Z' ? [cx, cy, cz - half] : [cx, cy - half, cz]);
    var a1Center = axis === 'X' ? [cx + half, cy, cz] : (axis === 'Z' ? [cx, cy, cz + half] : [cx, cy + half, cz]);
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

  // Lofted cross-sections along X (inspired by mytripo_public silhouette lofting)
  // sections: [ { x, pts: [[y, z], ...] }, ... ] in CCW order looking down +X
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
    // Endcaps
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
  LineBuilder.prototype.addDashedLine = function (p1, p2, col, segments) {
    var n = segments || 3;
    for (var i = 0; i < n; i++) {
      var t0 = i / n;
      var t1 = (i + 0.52) / n;
      this.addLine(
        [p1[0] + (p2[0] - p1[0]) * t0, p1[1] + (p2[1] - p1[1]) * t0, p1[2] + (p2[2] - p1[2]) * t0],
        [p1[0] + (p2[0] - p1[0]) * t1, p1[1] + (p2[1] - p1[1]) * t1, p1[2] + (p2[2] - p1[2]) * t1],
        col
      );
    }
  };
  LineBuilder.prototype.addCircle = function (cx, cy, cz, r, segs, col) {
    var n = segs || 24;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * Math.PI * 2;
      var a1 = ((i + 1) / n) * Math.PI * 2;
      this.addLine(
        [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r],
        [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r],
        col
      );
    }
  };
  LineBuilder.prototype.addCornerReticle = function (cx, cy, cz, half, col) {
    var s = half * 0.42;
    // 4 crisp corner L-brackets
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
      [yBot, -halfW * 0.62],
      [yBot,  halfW * 0.62],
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

  // Sculptural Local-Space 3D Models (centered XZ, resting at y=0, nose facing +X)
  WW.MeshLibrary = {
    buildUnitModel: function (type) {
      var mb = new MeshBuilder();
      var M = 0.05; // Metal / Military Sculptural Bank
      var FX = 0.90; // High-contrast FX / Waterline / Cockpit Bank

      switch (type) {
        case 'TANK': {
          // Twin track pods + 10 road wheels
          mb.addBox(0.0, 0.04, -0.22, 0.80, 0.14, 0.12, M, 0.65);
          mb.addBox(0.0, 0.04,  0.22, 0.80, 0.14, 0.12, M, 0.65);
          for (var w = -2; w <= 2; w++) {
            mb.addCylinder(w * 0.15, 0.08, -0.23, 0.07, 0.07, 0.13, 8, 'Z', M, 0.80);
            mb.addCylinder(w * 0.15, 0.08,  0.23, 0.07, 0.07, 0.13, 8, 'Z', M, 0.80);
          }
          // Sloped glacis armored hull via LoftX
          mb.addLoftX([
            { x: -0.38, pts: [[0.10, -0.18], [0.10, 0.18], [0.28, 0.20], [0.28, -0.20]] },
            { x:  0.18, pts: [[0.10, -0.18], [0.10, 0.18], [0.29, 0.20], [0.29, -0.20]] },
            { x:  0.42, pts: [[0.10, -0.17], [0.10, 0.17], [0.19, 0.18], [0.19, -0.18]] }
          ], M, 0.85);
          // Side armor skirts
          mb.addBox(0.0, 0.15, -0.24, 0.78, 0.07, 0.04, M, 0.78);
          mb.addBox(0.0, 0.15,  0.24, 0.78, 0.07, 0.04, M, 0.78);
          // Beveled Turret + Commander Cupola + Rear Bustle
          mb.addCylinder(-0.02, 0.36, 0.0, 0.22, 0.17, 0.16, 8, 'Y', M, 0.94);
          mb.addBox(-0.18, 0.29, 0.0, 0.20, 0.13, 0.24, M, 0.88);
          mb.addCylinder(-0.08, 0.46, -0.06, 0.07, 0.06, 0.06, 8, 'Y', M, 0.96);
          // Long Tapered Cannon Barrel + Bore Evacuator + Muzzle Brake
          mb.addCylinder(0.36, 0.36, 0.0, 0.045, 0.032, 0.48, 8, 'X', M, 0.98);
          mb.addCylinder(0.30, 0.36, 0.0, 0.056, 0.056, 0.10, 8, 'X', M, 1.00);
          mb.addBox(0.60, 0.33, 0.0, 0.07, 0.07, 0.08, M, 1.00);
          break;
        }

        case 'INFANTRY': {
          // 3-Soldier Sculptural Tactical Squad (boots, legs, torso, pack, helmet, aimed rifle)
          var offsets = [[0.14, 0.0, 1.0], [-0.14, -0.18, 0.95], [-0.12, 0.18, 0.95]];
          for (var s = 0; s < offsets.length; s++) {
            var sx = offsets[s][0], sz = offsets[s][1], sc = offsets[s][2];
            // Base foot plinth ring
            mb.addCylinder(sx, 0.02, sz, 0.11 * sc, 0.10 * sc, 0.04, 8, 'Y', M, 0.45);
            // Stride legs
            mb.addCylinder(sx + 0.03, 0.15 * sc, sz - 0.045 * sc, 0.042 * sc, 0.036 * sc, 0.24 * sc, 6, 'Y', M, 0.78);
            mb.addCylinder(sx - 0.03, 0.15 * sc, sz + 0.045 * sc, 0.042 * sc, 0.036 * sc, 0.24 * sc, 6, 'Y', M, 0.78);
            // Torso + Tactical Backpack
            mb.addBox(sx, 0.25 * sc, sz, 0.13 * sc, 0.22 * sc, 0.17 * sc, M, 0.88);
            mb.addBox(sx - 0.09 * sc, 0.28 * sc, sz, 0.07 * sc, 0.17 * sc, 0.13 * sc, M, 0.72);
            // Arms & Aimed Rifle pointing +X
            mb.addBox(sx + 0.11 * sc, 0.37 * sc, sz + 0.04 * sc, 0.16 * sc, 0.045 * sc, 0.045 * sc, M, 0.84);
            mb.addBox(sx + 0.21 * sc, 0.36 * sc, sz + 0.01 * sc, 0.30 * sc, 0.04 * sc, 0.03 * sc, M, 0.98);
            // Head + Iconic Sculpted Military Steel Helmet (like reference video figure!)
            mb.addCylinder(sx, 0.51 * sc, sz, 0.055 * sc, 0.055 * sc, 0.09 * sc, 8, 'Y', M, 0.82);
            mb.addCylinder(sx, 0.56 * sc, sz, 0.105 * sc, 0.07 * sc, 0.07 * sc, 10, 'Y', M, 1.00);
          }
          break;
        }

        case 'ARTILLERY': {
          // Heavy spoked carriage wheels
          mb.addCylinder(0.0, 0.16, -0.26, 0.16, 0.16, 0.06, 12, 'Z', M, 0.85);
          mb.addCylinder(0.0, 0.16,  0.26, 0.16, 0.16, 0.06, 12, 'Z', M, 0.85);
          // Axle + Split Stabilizer Trail Legs
          mb.addCylinder(0.0, 0.16, 0.0, 0.05, 0.05, 0.56, 8, 'Z', M, 0.80);
          mb.addBox(-0.24, 0.06, -0.14, 0.44, 0.07, 0.07, M, 0.72, -0.28);
          mb.addBox(-0.24, 0.06,  0.14, 0.44, 0.07, 0.07, M, 0.72,  0.28);
          // Sloped Armored Gun Shield
          mb.addBox(0.08, 0.16, 0.0, 0.05, 0.30, 0.42, M, 0.92, 0.0, -0.25);
          // Elevated Breech & Long Howitzer Barrel
          mb.addBox(0.02, 0.22, 0.0, 0.24, 0.14, 0.16, M, 0.88, 0.0, 0.38);
          mb.addCylinder(0.30, 0.36, 0.0, 0.055, 0.036, 0.56, 10, 'X', M, 1.00);
          break;
        }

        case 'FIGHTER': {
          var fy = 0.78;
          // Sleek Supersonic Swept-Wing Jet via LoftX
          mb.addLoftX([
            { x: -0.46, pts: circleRing(fy, 0.04, 8) },
            { x: -0.18, pts: circleRing(fy, 0.09, 8) },
            { x:  0.14, pts: circleRing(fy, 0.085, 8) },
            { x:  0.48, pts: circleRing(fy, 0.012, 8) }
          ], M, 0.95);
          // Glass Bubble Canopy
          mb.addBox(0.16, fy + 0.06, 0.0, 0.22, 0.07, 0.09, FX, 0.95);
          // Swept Main Delta Wings + Wingtip Missiles
          mb.addBox(-0.08, fy - 0.01, -0.24, 0.26, 0.03, 0.38, M, 0.90, -0.48);
          mb.addBox(-0.08, fy - 0.01,  0.24, 0.26, 0.03, 0.38, M, 0.90,  0.48);
          mb.addCylinder(-0.14, fy, -0.42, 0.018, 0.012, 0.24, 6, 'X', FX, 0.95);
          mb.addCylinder(-0.14, fy,  0.42, 0.018, 0.012, 0.24, 6, 'X', FX, 0.95);
          // Twin Vertical Tail Fins & Afterburner Ring
          mb.addBox(-0.34, fy + 0.04, -0.07, 0.16, 0.16, 0.03, M, 0.92, 0.0, -0.35);
          mb.addBox(-0.34, fy + 0.04,  0.07, 0.16, 0.16, 0.03, M, 0.92, 0.0, -0.35);
          mb.addCylinder(-0.48, fy, 0.0, 0.04, 0.02, 0.08, 8, 'X', FX, 1.00);
          break;
        }

        case 'BOMBER': {
          var by = 0.88;
          mb.addLoftX([
            { x: -0.52, pts: circleRing(by, 0.045, 8) },
            { x: -0.10, pts: circleRing(by, 0.11, 8) },
            { x:  0.28, pts: circleRing(by, 0.10, 8) },
            { x:  0.54, pts: circleRing(by, 0.02, 8) }
          ], M, 0.92);
          mb.addBox(0.36, by + 0.06, 0.0, 0.18, 0.07, 0.12, FX, 0.90);
          // Huge Swept Wings + 4 Engine Nacelles
          mb.addBox(-0.04, by + 0.02, -0.32, 0.28, 0.035, 0.56, M, 0.88, -0.35);
          mb.addBox(-0.04, by + 0.02,  0.32, 0.28, 0.035, 0.56, M, 0.88,  0.35);
          var engZ = [-0.42, -0.22, 0.22, 0.42];
          for (var e = 0; e < engZ.length; e++) {
            mb.addCylinder(0.05, by - 0.03, engZ[e], 0.042, 0.038, 0.22, 8, 'X', M, 0.98);
          }
          // Tall Vertical Tail + Horizontal Stabilizer
          mb.addBox(-0.40, by + 0.04, 0.0, 0.20, 0.24, 0.035, M, 0.94, 0.0, -0.3);
          mb.addBox(-0.44, by + 0.02, 0.0, 0.14, 0.03, 0.36, M, 0.86);
          break;
        }

        case 'TRANSPORT_PLANE': {
          var ty = 0.82;
          mb.addLoftX([
            { x: -0.48, pts: circleRing(ty + 0.03, 0.06, 8) },
            { x: -0.22, pts: circleRing(ty, 0.13, 8) },
            { x:  0.26, pts: circleRing(ty, 0.13, 8) },
            { x:  0.48, pts: circleRing(ty - 0.01, 0.03, 8) }
          ], M, 0.88);
          mb.addBox(0.32, ty + 0.08, 0.0, 0.15, 0.06, 0.14, FX, 0.92);
          // High Straight Cargo Wings + 4 Prop Nacelles + T-Tail
          mb.addBox(0.04, ty + 0.11, 0.0, 0.24, 0.04, 1.05, M, 0.90);
          var tz = [-0.36, -0.18, 0.18, 0.36];
          for (var tp = 0; tp < tz.length; tp++) {
            mb.addCylinder(0.10, ty + 0.08, tz[tp], 0.04, 0.035, 0.18, 8, 'X', M, 0.96);
          }
          mb.addBox(-0.40, ty + 0.08, 0.0, 0.18, 0.26, 0.04, M, 0.90);
          mb.addBox(-0.44, ty + 0.33, 0.0, 0.14, 0.03, 0.42, M, 0.92);
          break;
        }

        case 'DESTROYER': {
          mb.addLoftX([
            { x: -0.48, pts: hullRing(0.06, 0.09, 0.15) },
            { x: -0.15, pts: hullRing(0.07, 0.14, 0.17) },
            { x:  0.22, pts: hullRing(0.07, 0.12, 0.18) },
            { x:  0.52, pts: hullRing(0.07, 0.01, 0.20) }
          ], M, 0.82);
          // Fore Gun Turret + Barrel
          mb.addCylinder(0.24, 0.21, 0.0, 0.06, 0.05, 0.07, 8, 'Y', M, 0.95);
          mb.addCylinder(0.33, 0.21, 0.0, 0.016, 0.014, 0.16, 6, 'X', M, 1.00);
          // Bridge Superstructure + Lattice Mast + Funnel
          mb.addBox(0.04, 0.17, 0.0, 0.20, 0.18, 0.16, M, 0.92);
          mb.addBox(0.08, 0.35, 0.0, 0.08, 0.16, 0.08, M, 0.98);
          mb.addCylinder(-0.14, 0.24, 0.0, 0.045, 0.04, 0.14, 8, 'Y', M, 0.85);
          mb.addBox(-0.30, 0.16, 0.0, 0.18, 0.07, 0.12, M, 0.80);
          break;
        }

        case 'CRUISER': {
          mb.addLoftX([
            { x: -0.52, pts: hullRing(0.07, 0.11, 0.18) },
            { x: -0.18, pts: hullRing(0.08, 0.17, 0.20) },
            { x:  0.24, pts: hullRing(0.08, 0.15, 0.21) },
            { x:  0.56, pts: hullRing(0.08, 0.01, 0.24) }
          ], M, 0.85);
          // Fore & Aft Twin Turrets
          mb.addCylinder(0.26, 0.24, 0.0, 0.075, 0.065, 0.08, 8, 'Y', M, 0.95);
          mb.addCylinder(0.36, 0.25, -0.02, 0.016, 0.014, 0.18, 6, 'X', M, 1.00);
          mb.addCylinder(0.36, 0.25,  0.02, 0.016, 0.014, 0.18, 6, 'X', M, 1.00);
          mb.addCylinder(-0.30, 0.22, 0.0, 0.07, 0.06, 0.07, 8, 'Y', M, 0.95);
          mb.addCylinder(-0.40, 0.23, 0.0, 0.016, 0.014, 0.16, 6, 'X', M, 1.00);
          // Armored Tower + Twin Funnels + Missile Deck
          mb.addBox(0.02, 0.20, 0.0, 0.26, 0.24, 0.18, M, 0.94);
          mb.addBox(0.06, 0.44, 0.0, 0.08, 0.14, 0.10, M, 1.00);
          mb.addCylinder(-0.14, 0.28, 0.0, 0.05, 0.045, 0.16, 8, 'Y', M, 0.86);
          break;
        }

        case 'BATTLESHIP': {
          // Massive Flared Dreadnought Hull
          mb.addLoftX([
            { x: -0.56, pts: hullRing(0.09, 0.15, 0.22) },
            { x: -0.20, pts: hullRing(0.10, 0.23, 0.24) },
            { x:  0.22, pts: hullRing(0.10, 0.20, 0.26) },
            { x:  0.60, pts: hullRing(0.10, 0.012, 0.30) }
          ], M, 0.88);
          // 2 Superfiring Fore Triple-Barrel Turrets + 1 Aft Turret
          var turrets = [
            { x: 0.34, y: 0.27, dir: 1 },
            { x: 0.20, y: 0.34, dir: 1 },
            { x: -0.34, y: 0.26, dir: -1 }
          ];
          for (var tr = 0; tr < turrets.length; tr++) {
            var tu = turrets[tr];
            mb.addCylinder(tu.x, tu.y, 0.0, 0.095, 0.08, 0.09, 8, 'Y', M, 0.98);
            for (var bz = -0.032; bz <= 0.032; bz += 0.032) {
              mb.addCylinder(tu.x + tu.dir * 0.13, tu.y + 0.01, bz, 0.016, 0.013, 0.22, 6, 'X', M, 1.00);
            }
          }
          // Towering Multi-Tier Pagoda Bridge + Mast + Twin Funnels
          mb.addBox(-0.02, 0.24, 0.0, 0.28, 0.22, 0.24, M, 0.94);
          mb.addBox( 0.02, 0.46, 0.0, 0.16, 0.20, 0.16, M, 0.98);
          mb.addBox( 0.02, 0.66, 0.0, 0.08, 0.16, 0.08, M, 1.00);
          mb.addCylinder(-0.18, 0.36, 0.0, 0.06, 0.05, 0.20, 8, 'Y', M, 0.88);
          break;
        }

        case 'CARRIER': {
          // Deep Warship Lower Hull
          mb.addLoftX([
            { x: -0.56, pts: hullRing(0.09, 0.18, 0.22) },
            { x: -0.15, pts: hullRing(0.09, 0.22, 0.22) },
            { x:  0.30, pts: hullRing(0.09, 0.20, 0.23) },
            { x:  0.58, pts: hullRing(0.09, 0.02, 0.25) }
          ], M, 0.80);
          // Iconic Wide Angled Flat Flight Deck
          mb.addBox(0.0, 0.22, 0.02, 1.12, 0.07, 0.56, M, 0.92);
          mb.addBox(-0.08, 0.23, 0.14, 0.65, 0.06, 0.22, M, 0.95, 0.18);
          // Starboard Island Superstructure + Radar Mast
          mb.addBox(-0.05, 0.29, -0.20, 0.30, 0.26, 0.12, M, 0.98);
          mb.addBox(-0.02, 0.55, -0.20, 0.10, 0.16, 0.08, M, 1.00);
          // 3 Tiny Parked Fighter Silhouettes on Flight Deck
          var deckJets = [-0.30, -0.02, 0.26];
          for (var j = 0; j < deckJets.length; j++) {
            mb.addBox(deckJets[j], 0.30, 0.08, 0.14, 0.03, 0.04, FX, 0.98, 0.3);
            mb.addBox(deckJets[j] - 0.01, 0.30, 0.08, 0.06, 0.02, 0.16, FX, 0.98, 0.3);
          }
          break;
        }

        case 'SUBMARINE': {
          // Teardrop Submarine Hull partially submerged along waterline (y=0.10)
          mb.addLoftX([
            { x: -0.54, pts: circleRing(0.11, 0.02, 10) },
            { x: -0.32, pts: circleRing(0.11, 0.10, 10) },
            { x:  0.18, pts: circleRing(0.11, 0.135, 10) },
            { x:  0.42, pts: circleRing(0.11, 0.115, 10) },
            { x:  0.54, pts: circleRing(0.11, 0.02, 10) }
          ], M, 0.90);
          // Streamlined Conning Sail + Diving Planes + Periscope Masts
          mb.addBox(0.06, 0.20, 0.0, 0.24, 0.22, 0.09, M, 0.98);
          mb.addBox(0.08, 0.32, 0.0, 0.08, 0.025, 0.24, M, 0.95);
          mb.addCylinder(0.10, 0.48, 0.0, 0.016, 0.012, 0.16, 6, 'Y', M, 1.00);
          mb.addCylinder(0.02, 0.46, 0.0, 0.014, 0.010, 0.13, 6, 'Y', M, 1.00);
          // Bow Diving Planes & Cruciform Stern Rudder
          mb.addBox(0.32, 0.12, 0.0, 0.10, 0.025, 0.32, M, 0.92);
          mb.addBox(-0.46, 0.11, 0.0, 0.10, 0.24, 0.025, M, 0.90);
          mb.addBox(-0.46, 0.11, 0.0, 0.10, 0.025, 0.24, M, 0.90);
          // Subtle underwater waterline ripple ring (Bank 3 FX glow!)
          mb.addLoftX([
            { x: -0.58, pts: [[0.01, -0.05], [0.01, 0.05], [0.03, 0.06], [0.03, -0.06]] },
            { x:  0.00, pts: [[0.01, -0.18], [0.01, 0.18], [0.03, 0.19], [0.03, -0.19]] },
            { x:  0.58, pts: [[0.01, -0.04], [0.01, 0.04], [0.03, 0.05], [0.03, -0.05]] }
          ], FX, 0.65);
          break;
        }
      }
      return mb.toFloat32();
    },

    buildBuildingModel: function (type, isCapital, level) {
      var mb = new MeshBuilder();
      var B = 0.55; // Architectural Bank
      var FX = 0.90;

      if (type === 'CITY') {
        if (isCapital) {
          // Grand Tiered War Citadel & Spire (mirrors video cathedral monument!)
          mb.addBox(0.0, 0.0, 0.0, 0.86, 0.14, 0.86, B, 0.72);
          mb.addBox(-0.24, 0.14, -0.22, 0.24, 0.52, 0.24, B, 0.85);
          mb.addBox( 0.24, 0.14,  0.22, 0.24, 0.44, 0.24, B, 0.85);
          mb.addBox(-0.24, 0.14,  0.22, 0.20, 0.36, 0.20, B, 0.80);
          mb.addBox( 0.24, 0.14, -0.22, 0.20, 0.38, 0.20, B, 0.80);
          mb.addBox(0.0, 0.14, 0.0, 0.36, 0.98, 0.36, B, 0.95);
          mb.addPyramid(0.0, 1.12, 0.0, 0.36, 0.48, 0.36, B, 1.00);
        } else {
          var lvl = level || 1;
          mb.addBox(0.0, 0.0, 0.0, 0.74, 0.08, 0.74, B, 0.65);
          mb.addBox(-0.18, 0.08, -0.15, 0.24, 0.26 + lvl * 0.11, 0.24, B, 0.85);
          mb.addBox( 0.16, 0.08,  0.14, 0.26, 0.20 + lvl * 0.10, 0.26, B, 0.85);
          if (lvl >= 2) mb.addBox(0.14, 0.08, -0.16, 0.20, 0.34 + lvl * 0.12, 0.20, B, 0.92);
          if (lvl >= 3) mb.addPyramid(-0.18, 0.34 + lvl * 0.11, -0.15, 0.22, 0.18, 0.22, B, 0.96);
        }
      } else if (type === 'BARRACKS') {
        mb.addBox(0.0, 0.0, 0.0, 0.72, 0.14, 0.66, B, 0.78);
        mb.addBox(-0.26, 0.14, -0.22, 0.16, 0.26, 0.16, B, 0.92);
        mb.addBox( 0.26, 0.14, -0.22, 0.16, 0.26, 0.16, B, 0.92);
        mb.addBox(-0.26, 0.14,  0.22, 0.16, 0.26, 0.16, B, 0.92);
        mb.addBox( 0.26, 0.14,  0.22, 0.16, 0.26, 0.16, B, 0.92);
      } else if (type === 'HARBOR') {
        mb.addBox(-0.10, 0.0, 0.0, 0.64, 0.14, 0.76, B, 0.76);
        mb.addBox(-0.24, 0.14, 0.16, 0.28, 0.22, 0.30, B, 0.86);
        mb.addBox( 0.22, 0.14, -0.18, 0.10, 0.56, 0.10, B, 0.96);
        mb.addBox( 0.04, 0.66, -0.18, 0.44, 0.07, 0.08, B, 1.00, 0.0, -0.18);
      } else if (type === 'AIRBASE') {
        mb.addBox(0.0, 0.0, 0.12, 0.90, 0.06, 0.30, B, 0.75);
        mb.addBox(-0.24, 0.06, -0.22, 0.16, 0.48, 0.16, B, 0.96);
        mb.addBox(-0.24, 0.54, -0.22, 0.22, 0.10, 0.22, FX, 0.95);
        mb.addCylinder(0.18, 0.16, -0.20, 0.16, 0.16, 0.34, 8, 'X', B, 0.88);
      } else if (type === 'TECH_CENTER') {
        mb.addBox(0.0, 0.0, 0.0, 0.76, 0.12, 0.76, B, 0.76);
        mb.addCylinder(0.0, 0.26, 0.0, 0.28, 0.18, 0.28, 10, 'Y', B, 0.92);
        mb.addPyramid(0.0, 0.40, 0.0, 0.30, 0.32, 0.30, FX, 0.98);
      } else if (type === 'NUCLEAR_SILO') {
        mb.addCylinder(0.0, 0.12, 0.0, 0.40, 0.34, 0.24, 8, 'Y', B, 0.82);
        mb.addCylinder(0.0, 0.48, 0.0, 0.13, 0.10, 0.52, 8, 'Y', FX, 0.98);
        mb.addPyramid(0.0, 0.74, 0.0, 0.20, 0.26, 0.20, FX, 1.00);
      }
      return mb.toFloat32();
    },

    // === CLEAN HIERARCHICAL MAP VECTORS (EMPTY BLACK MAP + NATIONAL & REGION BORDERS) ===
    buildNationalBorderLines: function (state) {
      var lb = new LineBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var tiles = state.tiles;
      var pId = state.playerNationId;

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var t = tiles[y * W + x];
          if (!t.isLand) continue;

          // Right edge
          var rightTile = tiles[y * W + WW.wrapX(x + 1)];
          if (rightTile.owner !== t.owner) {
            var isPlayer = t.owner === pId || rightTile.owner === pId;
            var isMajor = (t.owner && state.countries[t.owner] && state.countries[t.owner].playable) ||
                          (rightTile.owner && state.countries[rightTile.owner] && state.countries[rightTile.owner].playable);
            var colR = isPlayer ? [1.0, 1.0, 1.0, 1.0] : (isMajor ? [0.85, 0.85, 0.85, 0.85] : [0.58, 0.58, 0.58, 0.65]);
            lb.addLine([x + 1, 0.02, y], [x + 1, 0.02, y + 1], colR);
            if (isPlayer) lb.addLine([x + 0.97, 0.02, y], [x + 0.97, 0.02, y + 1], [1.0, 1.0, 1.0, 0.55]);
          }

          // Bottom edge
          if (y + 1 < H) {
            var botTile = tiles[(y + 1) * W + x];
            if (botTile.owner !== t.owner) {
              var isPlayerB = t.owner === pId || botTile.owner === pId;
              var isMajorB = (t.owner && state.countries[t.owner] && state.countries[t.owner].playable) ||
                             (botTile.owner && state.countries[botTile.owner] && state.countries[botTile.owner].playable);
              var colB = isPlayerB ? [1.0, 1.0, 1.0, 1.0] : (isMajorB ? [0.85, 0.85, 0.85, 0.85] : [0.58, 0.58, 0.58, 0.65]);
              lb.addLine([x, 0.02, y + 1], [x + 1, 0.02, y + 1], colB);
              if (isPlayerB) lb.addLine([x, 0.02, y + 0.97], [x + 1, 0.02, y + 0.97], [1.0, 1.0, 1.0, 0.55]);
            }
          } else {
            lb.addLine([x, 0.02, y + 1], [x + 1, 0.02, y + 1], [0.65, 0.65, 0.65, 0.7]);
          }

          // Coastline top/left edges bordering ocean
          if (y === 0 || !tiles[(y - 1) * W + x].isLand) {
            var isPTop = t.owner === pId;
            lb.addLine([x, 0.02, y], [x + 1, 0.02, y], isPTop ? [1.0, 1.0, 1.0, 0.95] : [0.72, 0.72, 0.72, 0.75]);
          }
          if (!tiles[y * W + WW.wrapX(x - 1)].isLand) {
            var isPLeft = t.owner === pId;
            lb.addLine([x, 0.02, y], [x, 0.02, y + 1], isPLeft ? [1.0, 1.0, 1.0, 0.95] : [0.72, 0.72, 0.72, 0.75]);
          }
        }
      }
      return lb.toFloat32();
    },

    buildRegionBorderLines: function (state) {
      var lb = new LineBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var tiles = state.tiles;
      var colReg = [0.46, 0.46, 0.46, 0.68];

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var t = tiles[y * W + x];
          if (!t.isLand || !t.regionId) continue;

          // Distinct DASHED internal region boundaries inside SAME country!
          var rightTile = tiles[y * W + WW.wrapX(x + 1)];
          if (rightTile.isLand && rightTile.owner === t.owner && rightTile.regionId && rightTile.regionId !== t.regionId) {
            lb.addDashedLine([x + 1, 0.015, y], [x + 1, 0.015, y + 1], colReg, 3);
          }
          if (y + 1 < H) {
            var botTile = tiles[(y + 1) * W + x];
            if (botTile.isLand && botTile.owner === t.owner && botTile.regionId && botTile.regionId !== t.regionId) {
              lb.addDashedLine([x, 0.015, y + 1], [x + 1, 0.015, y + 1], colReg, 3);
            }
          }
        }
      }
      return lb.toFloat32();
    },

    buildMountainChevrons: function (state) {
      var lb = new LineBuilder();
      var col = [0.30, 0.30, 0.30, 0.55];
      for (var i = 0; i < state.tiles.length; i++) {
        var t = state.tiles[i];
        if (t.terrain !== WW.TERRAIN.MOUNTAIN) continue;
        var cx = t.x + 0.5, cz = t.y + 0.5;
        lb.addLine([cx - 0.25, 0.01, cz + 0.12], [cx, 0.24, cz - 0.04], col);
        lb.addLine([cx, 0.24, cz - 0.04], [cx + 0.25, 0.01, cz + 0.12], col);
      }
      return lb.toFloat32();
    },

    buildGridLines: function () {
      var lb = new LineBuilder();
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var colMajor = [0.22, 0.22, 0.22, 0.38];
      var colMinor = [0.10, 0.10, 0.10, 0.25];
      for (var x = 0; x <= W; x++) {
        var c = (x % 5 === 0) ? colMajor : colMinor;
        lb.addLine([x, 0.005, 0], [x, 0.005, H], c);
      }
      for (var y = 0; y <= H; y++) {
        var c2 = (y % 5 === 0) ? colMajor : colMinor;
        lb.addLine([0, 0.005, y], [W, 0.005, y], c2);
      }
      return lb.toFloat32();
    },

    buildGroundMotionLines: function (state, uiContext, animTime) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};
      var W = WW.GRID_W;
      var H = WW.GRID_H;

      // 1. Clean outer perimeter outline of reachable territory (no noisy tile grid fill!)
      if (ctx.reachableMap) {
        var keys = Object.keys(ctx.reachableMap);
        var perimCol = [0.78, 0.78, 0.78, 0.72];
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

      // 2. Animated 3D Directional Motion Path Arrow (hover preview OR active marching unit!)
      var path = ctx.activeMotionPath && ctx.activeMotionPath.length >= 2
        ? ctx.activeMotionPath
        : ctx.previewPath;
      if (path && path.length >= 2) {
        var arrowCol = [1.0, 1.0, 1.0, 1.0];
        var pulseCol = [0.95, 0.95, 0.95, 0.85];
        var yShaft = 0.08;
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

          // Double parallel rail shaft for sharp legibility
          lb.addLine([ax + perpX * 0.05, yShaft, az + perpZ * 0.05], [bx + perpX * 0.05, yShaft, bz + perpZ * 0.05], arrowCol);
          lb.addLine([ax - perpX * 0.05, yShaft, az - perpZ * 0.05], [bx - perpX * 0.05, yShaft, bz - perpZ * 0.05], arrowCol);

          // Forward-moving animated chevron tick along each segment
          var t = phase;
          var mx = ax + (bx - ax) * t;
          var mz = az + (bz - az) * t;
          lb.addLine([mx - dirX * 0.14 + perpX * 0.13, yShaft + 0.02, mz - dirZ * 0.14 + perpZ * 0.13], [mx, yShaft + 0.02, mz], pulseCol);
          lb.addLine([mx - dirX * 0.14 - perpX * 0.13, yShaft + 0.02, mz - dirZ * 0.14 - perpZ * 0.13], [mx, yShaft + 0.02, mz], pulseCol);
        }

        // Sharp 3D Triangular Arrowhead at final waypoint
        var prev = path[path.length - 2];
        var dest = path[path.length - 1];
        var hdx = WW.wrappedSignedDx(prev.x, dest.x);
        var hdz = dest.y - prev.y;
        var hlen = Math.hypot(hdx, hdz) || 1;
        var fx = hdx / hlen, fz = hdz / hlen;
        var px = -fz, pz = fx;
        var tipX = dest.x + 0.5 + fx * 0.25, tipZ = dest.y + 0.5 + fz * 0.25;
        var baseX = dest.x + 0.5 - fx * 0.22, baseZ = dest.y + 0.5 - fz * 0.22;
        var wL = [baseX + px * 0.28, yShaft + 0.02, baseZ + pz * 0.28];
        var wR = [baseX - px * 0.28, yShaft + 0.02, baseZ - pz * 0.28];
        var tip = [tipX, yShaft + 0.04, tipZ];
        lb.addLine(wL, tip, arrowCol);
        lb.addLine(wR, tip, arrowCol);
        lb.addLine(wL, wR, arrowCol);
      }

      // 3. Selected tile corner reticle + 360 turntable compass ring
      if (ctx.selectedTile) {
        var st = ctx.selectedTile;
        lb.addCornerReticle(st.x + 0.5, 0.04, st.y + 0.5, 0.48, [1.0, 1.0, 1.0, 1.0]);
        if (ctx.spin360) {
          lb.addCircle(st.x + 0.5, 0.05, st.y + 0.5, 0.58, 24, [0.9, 0.9, 0.9, 0.8]);
        }
      }

      return lb.toFloat32();
    },

    buildSkyOverlayLines: function (state, uiContext) {
      var lb = new LineBuilder();
      var ctx = uiContext || {};

      // Target crosshairs
      if (ctx.targetCoords) {
        for (var j = 0; j < ctx.targetCoords.length; j++) {
          var tc = ctx.targetCoords[j];
          var cx = tc.x + 0.5, cz = tc.y + 0.5;
          lb.addCornerReticle(cx, 0.12, cz, 0.45, [1.0, 1.0, 1.0, 1.0]);
          lb.addLine([cx - 0.35, 0.14, cz - 0.35], [cx + 0.35, 0.14, cz + 0.35], [1, 1, 1, 1]);
          lb.addLine([cx + 0.35, 0.14, cz - 0.35], [cx - 0.35, 0.14, cz + 0.35], [1, 1, 1, 1]);
        }
      }

      // Elevated ballistic / cruise missile trajectories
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
            var peak = eff.isNuke ? 7.5 : 2.6;
            for (var s = 0; s < segs; s++) {
              var t0 = (s / segs) * Math.min(1, prog * 1.4);
              var t1 = ((s + 1) / segs) * Math.min(1, prog * 1.4);
              var p0x = eff.x1 + 0.5 + sdx * t0;
              var p0z = eff.y1 + 0.5 + (eff.y2 - eff.y1) * t0;
              var p0y = 0.35 + Math.sin(t0 * Math.PI) * peak;
              var p1x = eff.x1 + 0.5 + sdx * t1;
              var p1z = eff.y1 + 0.5 + (eff.y2 - eff.y1) * t1;
              var p1y = 0.35 + Math.sin(t1 * Math.PI) * peak;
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
          var r = (0.28 + prog * eff.radius);
          mb.addCylinder(eff.x + 0.5, 0.25, eff.y + 0.5, r, r * 0.4, r * 0.9, 8, 'Y', 0.90, 1.0 - prog * 0.7);
        } else if (eff.type === 'NUKE_MUSHROOM') {
          var stemH = 0.4 + Math.min(1.0, prog * 2.2) * 3.5;
          var capR = 0.4 + Math.sin(Math.min(1, prog * 1.5) * Math.PI * 0.5) * 2.1;
          mb.addCylinder(eff.x + 0.5, stemH * 0.5, eff.y + 0.5, 0.42, 0.28, stemH, 10, 'Y', 0.90, 1.0 - prog * 0.35);
          mb.addCylinder(eff.x + 0.5, stemH * 0.95, eff.y + 0.5, capR, capR * 0.65, 1.1, 10, 'Y', 0.90, 1.0 - prog * 0.25);
        }
      }
      state.activeEffects = kept;
      return mb.toFloat32();
    }
  };
})(window.WW = window.WW || {});
