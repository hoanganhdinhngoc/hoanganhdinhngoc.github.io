(function (root) {
  'use strict';

  var AMV = root.AMV = root.AMV || {};
  var M3 = AMV.Math3D;

  // Lightweight procedural 3D mesh builder outputting 8 floats/vert: [px,py,pz, nx,ny,nz, bank, accent]
  function MeshBuilder() {
    this.data = [];
  }

  MeshBuilder.prototype.addTri = function (p0, p1, p2, bank, accent) {
    var ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    var vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    var b = bank !== undefined ? bank : 0.14;
    var a = accent !== undefined ? accent : 0.92;
    this.data.push(
      p0[0], p0[1], p0[2], nx, ny, nz, b, a,
      p1[0], p1[1], p1[2], nx, ny, nz, b, a,
      p2[0], p2[1], p2[2], nx, ny, nz, b, a
    );
  };

  MeshBuilder.prototype.addQuad = function (a, b, c, d, bank, accent) {
    this.addTri(a, b, c, bank, accent);
    this.addTri(a, c, d, bank, accent);
  };

  MeshBuilder.prototype.addBox = function (cx, cy, cz, sx, sy, sz, bank, accent, skewX, skewZ) {
    var hx = sx * 0.5, hz = sz * 0.5, skX = skewX || 0, skZ = skewZ || 0;
    var y0 = cy, y1 = cy + sy;
    var p = [
      [cx - hx, y0, cz - hz], [cx + hx, y0, cz - hz],
      [cx + hx, y0, cz + hz], [cx - hx, y0, cz + hz],
      [cx - hx + skX, y1, cz - hz + skZ], [cx + hx + skX, y1, cz - hz + skZ],
      [cx + hx + skX, y1, cz + hz + skZ], [cx - hx + skX, y1, cz + hz + skZ]
    ];
    this.addQuad(p[4], p[5], p[6], p[7], bank, accent);
    this.addQuad(p[3], p[2], p[1], p[0], bank, accent);
    this.addQuad(p[0], p[1], p[5], p[4], bank, accent);
    this.addQuad(p[1], p[2], p[6], p[5], bank, accent);
    this.addQuad(p[2], p[3], p[7], p[6], bank, accent);
    this.addQuad(p[3], p[0], p[4], p[7], bank, accent);
  };

  MeshBuilder.prototype.addPyramid = function (cx, cy, cz, sx, sy, sz, bank, accent) {
    var hx = sx * 0.5, hz = sz * 0.5;
    var b0 = [cx - hx, cy, cz - hz], b1 = [cx + hx, cy, cz - hz];
    var b2 = [cx + hx, cy, cz + hz], b3 = [cx - hx, cy, cz + hz];
    var top = [cx, cy + sy, cz];
    this.addTri(b0, b1, top, bank, accent);
    this.addTri(b1, b2, top, bank, accent);
    this.addTri(b2, b3, top, bank, accent);
    this.addTri(b3, b0, top, bank, accent);
    this.addQuad(b3, b2, b1, b0, bank, accent);
  };

  MeshBuilder.prototype.addCylinder = function (cx, cy, cz, r0, r1, len, segs, axis, bank, accent) {
    var h = len * 0.5;
    for (var i = 0; i < segs; i++) {
      var t0 = (i / segs) * Math.PI * 2;
      var t1 = ((i + 1) / segs) * Math.PI * 2;
      var c0 = Math.cos(t0), s0 = Math.sin(t0);
      var c1 = Math.cos(t1), s1 = Math.sin(t1);
      var pA, pB, pC, pD, cap0, cap1;
      if (axis === 'X') {
        pA = [cx - h, cy + s0 * r0, cz + c0 * r0];
        pB = [cx - h, cy + s1 * r0, cz + c1 * r0];
        pC = [cx + h, cy + s1 * r1, cz + c1 * r1];
        pD = [cx + h, cy + s0 * r1, cz + c0 * r1];
        cap0 = [cx - h, cy, cz]; cap1 = [cx + h, cy, cz];
      } else {
        pA = [cx + c0 * r0, cy, cz + s0 * r0];
        pB = [cx + c1 * r0, cy, cz + s1 * r0];
        pC = [cx + c1 * r1, cy + len, cz + s1 * r1];
        pD = [cx + c0 * r1, cy + len, cz + s0 * r1];
        cap0 = [cx, cy, cz]; cap1 = [cx, cy + len, cz];
      }
      this.addQuad(pA, pB, pC, pD, bank, accent);
      if (r0 > 1e-4) this.addTri(cap0, pB, pA, bank, accent);
      if (r1 > 1e-4) this.addTri(cap1, pD, pC, bank, accent);
    }
  };

  MeshBuilder.prototype.addEllipsoid = function (cx, cy, cz, rx, ry, rz, rings, segs, bank, accent) {
    var ringPts = [];
    for (var r = 0; r <= rings; r++) {
      var phi = (r / rings) * Math.PI;
      var sp = Math.sin(phi), cp = Math.cos(phi);
      var row = [];
      for (var s = 0; s <= segs; s++) {
        var th = (s / segs) * Math.PI * 2;
        row.push([cx + Math.cos(th) * sp * rx, cy + cp * ry, cz + Math.sin(th) * sp * rz]);
      }
      ringPts.push(row);
    }
    for (var r2 = 0; r2 < rings; r2++) {
      for (var s2 = 0; s2 < segs; s2++) {
        this.addQuad(ringPts[r2][s2], ringPts[r2][s2 + 1], ringPts[r2 + 1][s2 + 1], ringPts[r2 + 1][s2], bank, accent);
      }
    }
  };

  MeshBuilder.prototype.addLoftX = function (slices, bank, accent) {
    for (var i = 0; i < slices.length - 1; i++) {
      var s0 = slices[i], s1 = slices[i + 1];
      var m = s0.pts.length;
      for (var k = 0; k < m; k++) {
        var kn = (k + 1) % m;
        var a = [s0.x, s0.pts[k][0], s0.pts[k][1]];
        var b = [s0.x, s0.pts[kn][0], s0.pts[kn][1]];
        var c = [s1.x, s1.pts[kn][0], s1.pts[kn][1]];
        var d = [s1.x, s1.pts[k][0], s1.pts[k][1]];
        this.addQuad(a, b, c, d, bank, accent);
      }
    }
  };

  MeshBuilder.prototype.toFloat32 = function () {
    return new Float32Array(this.data);
  };

  function hullCross(y0, y1, halfZ, flare) {
    var fl = flare || 0.78;
    return [
      [y0, -halfZ * fl], [y0, halfZ * fl],
      [y1, halfZ], [y1, -halfZ]
    ];
  }

  function buildRadarMastMesh() {
    var mb = new MeshBuilder();
    mb.addCylinder(0, 0.0, 0, 0.10, 0.055, 0.20, 8, 'Y', 0.26, 0.96);
    mb.addBox(0, 0.20, 0, 0.13, 0.08, 0.13, 0.26, 1.00);
    mb.addBox(0.02, 0.28, 0, 0.06, 0.10, 0.56, 0.26, 1.00);
    mb.addBox(0.07, 0.30, 0, 0.04, 0.06, 0.50, 0.85, 0.96);
    return mb.toFloat32();
  }

  function buildTurretHousingMesh() {
    var mb = new MeshBuilder();
    mb.addBox(0, 0.0, 0, 0.34, 0.18, 0.26, 0.14, 0.98, -0.05, 0);
    mb.addBox(-0.04, 0.17, 0, 0.20, 0.06, 0.20, 0.26, 1.00);
    return mb.toFloat32();
  }

  function buildTurretBarrelsMesh(barrels) {
    var mb = new MeshBuilder();
    var offsets = barrels === 1 ? [0] : [-0.065, 0.065];
    for (var i = 0; i < offsets.length; i++) {
      mb.addCylinder(0.28, 0.11, offsets[i], 0.026, 0.018, 0.48, 8, 'X', 0.26, 1.00);
    }
    return mb.toFloat32();
  }

  function buildTorpedoMesh() {
    var mb = new MeshBuilder();
    mb.addCylinder(0, 0, 0, 0.075, 0.075, 0.52, 10, 'X', 0.26, 0.96);
    mb.addCylinder(0.32, 0, 0, 0.075, 0.022, 0.16, 10, 'X', 0.85, 1.00);
    mb.addBox(-0.24, 0, 0, 0.14, 0.22, 0.025, 0.26, 1.00);
    mb.addBox(-0.24, 0, 0, 0.14, 0.025, 0.22, 0.26, 1.00);
    return mb.toFloat32();
  }

  function buildShellMesh() {
    var mb = new MeshBuilder();
    mb.addCylinder(-0.06, 0, 0, 0.055, 0.055, 0.26, 8, 'X', 0.85, 1.00);
    mb.addCylinder(0.14, 0, 0, 0.055, 0.012, 0.16, 8, 'X', 0.88, 1.00);
    return mb.toFloat32();
  }

  function buildJetMesh() {
    var mb = new MeshBuilder();
    var AIR = 0.08;
    mb.addLoftX([
      { x: -0.42, pts: hullCross(-0.03, 0.07, 0.08, 0.8) },
      { x:  0.06, pts: hullCross(-0.04, 0.09, 0.10, 0.8) },
      { x:  0.40, pts: hullCross(-0.015, 0.06, 0.05, 0.7) },
      { x:  0.58, pts: hullCross(0.01, 0.035, 0.012, 0.6) }
    ], AIR, 0.98);
    mb.addEllipsoid(0.26, 0.095, 0, 0.15, 0.042, 0.042, 4, 6, 0.26, 1.00);
    mb.addBox(-0.04, 0.02, -0.32, 0.26, 0.022, 0.50, AIR, 0.98, 0.24);
    mb.addBox(-0.04, 0.02,  0.32, 0.26, 0.022, 0.50, AIR, 0.98, -0.24);
    mb.addBox(-0.34, 0.03, -0.14, 0.13, 0.018, 0.20, AIR, 0.95, 0.18);
    mb.addBox(-0.34, 0.03,  0.14, 0.13, 0.018, 0.20, AIR, 0.95, -0.18);
    mb.addBox(-0.33, 0.12, 0, 0.14, 0.17, 0.022, 0.26, 1.00, 0, -0.18);
    return mb.toFloat32();
  }

  function buildAfterburnerMesh() {
    var mb = new MeshBuilder();
    mb.addCylinder(-0.56, 0.02, 0, 0.01, 0.055, 0.30, 8, 'X', 0.88, 1.00);
    return mb.toFloat32();
  }

  function buildSplashMesh() {
    var mb = new MeshBuilder();
    mb.addPyramid(0, 0, 0, 0.28, 0.48, 0.28, 0.85, 1.00);
    mb.addPyramid(0.06, 0.08, -0.05, 0.20, 0.36, 0.20, 0.26, 0.95);
    return mb.toFloat32();
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function stepAngle(cur, target, maxStep) {
    var diff = wrapAngle(target - cur);
    if (Math.abs(diff) <= maxStep) return target;
    return wrapAngle(cur + Math.sign(diff) * maxStep);
  }

  function ComponentRig() {
    this.sharedMeshes = {
      radarMast: buildRadarMastMesh(),
      turretHousing: buildTurretHousingMesh(),
      turretBarrels1: buildTurretBarrelsMesh(1),
      turretBarrels2: buildTurretBarrelsMesh(2),
      torpedo: buildTorpedoMesh(),
      shell: buildShellMesh(),
      jet: buildJetMesh(),
      afterburner: buildAfterburnerMesh(),
      splash: buildSplashMesh()
    };

    this.radarMode = 'SPIN';        // OFF | SPIN | CURSOR | MANUAL
    this.radarAngle = 0;
    this.radarManualAngle = 0;
    this.radarConeVisible = true;

    this.turretMode = 'OFF';        // OFF | SWEEP | CURSOR | MANUAL
    this.turretAngle = 0;
    this.turretManualAngle = 0;
    this.turretSweepDir = 1;
    this.turretRecoil = [0, 0];

    this.torpedoAutoSalvo = false;
    this.torpedoTimer = 0;
    this.submergeMode = false;
    this.shipDepthY = 0;

    this.deckJetsVisible = false;
    this.airMode = 'PARKED';        // PARKED | TAKEOFF | LANDING | CYCLE
    this.airPaused = false;
    this.airTime = 0;
    this.airPhaseKey = 'phase_parked';

    this.deckOffsetY = 0;
    this.extraYaw = 0;

    this.activeProjectiles = [];
    this.activePlumes = [];
    this.simTime = 0;
  }

  ComponentRig.prototype.onModelLoaded = function (model) {
    this.deckOffsetY = 0;
    this.extraYaw = 0;
    this.activeProjectiles = [];
    this.activePlumes = [];
    this.turretRecoil = [0, 0];
    this.airTime = 0;
    this.airPaused = false;
    this.submergeMode = model.archetype === 'SUBMARINE' ? false : false;
    this.shipDepthY = 0;
    this.radarMode = 'SPIN';
    this.radarConeVisible = model.archetype !== 'SAIL';
    this.deckJetsVisible = model.archetype === 'CARRIER';
    this.airMode = 'PARKED';
    this.airPhaseKey = model.archetype === 'CARRIER' ? 'phase_parked' : 'phase_standby';
    this.turretMode = model.archetype === 'DESTROYER' ? 'SWEEP' : 'OFF';
    this.torpedoAutoSalvo = false;
  };

  ComponentRig.prototype.rotateShipLocal = function (x, y, z) {
    var c = Math.cos(this.extraYaw), s = Math.sin(this.extraYaw);
    return [x * c - z * s, y + this.shipDepthY, x * s + z * c];
  };

  ComponentRig.prototype.fireBroadside = function (model) {
    if (!model || !model.anchors) return;
    if (this.turretMode === 'OFF') this.turretMode = 'MANUAL';
    var tAnchors = model.anchors.turretAnchors || [];
    var aimWorld = this.radarMode === 'CURSOR' ? this.turretAngle : (this.turretAngle + this.extraYaw);
    for (var i = 0; i < tAnchors.length; i++) {
      var ta = tAnchors[i];
      var pos = this.rotateShipLocal(ta.x, ta.y + this.deckOffsetY + 0.14 * (ta.scale || 1), ta.z);
      var dist = 6.2 + i * 0.9;
      var spread = (i - (tAnchors.length - 1) * 0.5) * 0.08;
      var ang = this.turretAngle + this.extraYaw + spread;
      var tx = pos[0] + Math.cos(ang) * dist;
      var tz = pos[2] + Math.sin(ang) * dist;
      this.turretRecoil[i] = 1.0;
      this.activeProjectiles.push({
        kind: 'SHELL',
        sx: pos[0] + Math.cos(ang) * 0.35, sy: pos[1], sz: pos[2] + Math.sin(ang) * 0.35,
        tx: tx, ty: 0.02, tz: tz,
        apexY: pos[1] + 2.1 + i * 0.25,
        age: -(i * 0.14),
        duration: 1.75
      });
      this.activePlumes.push({
        x: pos[0] + Math.cos(ang) * 0.42,
        y: pos[1],
        z: pos[2] + Math.sin(ang) * 0.42,
        age: -(i * 0.14),
        duration: 0.36,
        scale: 0.55
      });
    }
  };

  ComponentRig.prototype.launchTorpedo = function (model) {
    if (!model || !model.anchors) return;
    var anchors = model.anchors.torpedoAnchors || [{ x: 1.2, y: 0.4, z: 0.35 }];
    var waterline = model.anchors.waterlineY || 0.4;
    var launchY = this.submergeMode ? (this.shipDepthY + waterline * 0.7) : -0.18;
    for (var i = 0; i < anchors.length; i++) {
      var tp = anchors[i];
      var wp = this.rotateShipLocal(tp.x, 0, tp.z);
      var ang = this.extraYaw + (i === 0 ? 0.05 : -0.05);
      this.activeProjectiles.push({
        kind: 'TORPEDO',
        sx: wp[0], sy: launchY, sz: wp[2],
        tx: wp[0] + Math.cos(ang) * 7.8,
        ty: launchY,
        tz: wp[2] + Math.sin(ang) * 7.8,
        apexY: launchY,
        age: -(i * 0.25),
        duration: 3.1
      });
    }
  };

  ComponentRig.prototype.update = function (dt, model, cursorWorld) {
    var d = Math.min(0.25, Math.max(0.001, dt || 0.016));
    this.simTime += d;

    // 1. Submerge depth interpolation (-1.45u underwater when submerged)
    var targetDepth = this.submergeMode ? -1.45 : 0.0;
    this.shipDepthY += (targetDepth - this.shipDepthY) * Math.min(1, d * 5.0);

    // 2. Radar azimuth update
    if (this.radarMode === 'SPIN') {
      this.radarAngle = wrapAngle(this.radarAngle + d * 1.9);
    } else if (this.radarMode === 'CURSOR' && cursorWorld && model) {
      var ra = model.anchors.radarAnchor;
      var rp = this.rotateShipLocal(ra[0], 0, ra[2]);
      var targetWorldYaw = Math.atan2(cursorWorld[2] - rp[2], cursorWorld[0] - rp[0]);
      var desiredLocal = wrapAngle(targetWorldYaw - this.extraYaw);
      this.radarAngle = stepAngle(this.radarAngle, desiredLocal, d * 4.5);
    } else if (this.radarMode === 'MANUAL') {
      this.radarAngle = stepAngle(this.radarAngle, this.radarManualAngle, d * 5.5);
    }

    // 3. Turret azimuth update + barrel recoil decay
    if (this.turretMode === 'SWEEP') {
      var sweepTarget = Math.sin(this.simTime * 0.9) * 1.15;
      this.turretAngle = stepAngle(this.turretAngle, sweepTarget, d * 2.4);
    } else if (this.turretMode === 'CURSOR' && cursorWorld) {
      var tWorldYaw = Math.atan2(cursorWorld[2], cursorWorld[0]);
      var tDesiredLocal = wrapAngle(tWorldYaw - this.extraYaw);
      this.turretAngle = stepAngle(this.turretAngle, tDesiredLocal, d * 2.6);
    } else if (this.turretMode === 'MANUAL') {
      this.turretAngle = stepAngle(this.turretAngle, this.turretManualAngle, d * 3.8);
    }
    for (var ri = 0; ri < this.turretRecoil.length; ri++) {
      if (this.turretRecoil[ri] > 0) this.turretRecoil[ri] = Math.max(0, this.turretRecoil[ri] - d * 3.4);
    }

    // 4. Auto torpedo salvo
    if (this.torpedoAutoSalvo && model) {
      this.torpedoTimer += d;
      if (this.torpedoTimer >= 3.4) {
        this.torpedoTimer = 0;
        this.launchTorpedo(model);
      }
    }

    // 5. Carrier air wing clock
    if (this.airMode !== 'PARKED' && !this.airPaused) {
      this.airTime += d;
      if (this.airMode === 'TAKEOFF' && this.airTime > 8.5) this.airTime = 0;
      else if (this.airMode === 'LANDING' && this.airTime > 8.0) this.airTime = 0;
      else if (this.airMode === 'CYCLE' && this.airTime > 16.0) this.airTime = 0;
    }

    // 6. Active projectiles & splash plumes
    for (var pi = this.activeProjectiles.length - 1; pi >= 0; pi--) {
      var pr = this.activeProjectiles[pi];
      pr.age += d;
      if (pr.age >= pr.duration) {
        this.activePlumes.push({ x: pr.tx, y: pr.ty, z: pr.tz, age: 0, duration: 0.75, scale: pr.kind === 'TORPEDO' ? 1.15 : 0.9 });
        this.activeProjectiles.splice(pi, 1);
      }
    }
    for (var pli = this.activePlumes.length - 1; pli >= 0; pli--) {
      this.activePlumes[pli].age += d;
      if (this.activePlumes[pli].age >= this.activePlumes[pli].duration) {
        this.activePlumes.splice(pli, 1);
      }
    }
  };

  function sampleJetTakeoff(u, fd, centerZ) {
    // u in [0..1] over ~7.2s: spool -> catapult deck run -> climb -> combat orbit
    var minX = fd.minX * 0.78, maxX = fd.maxX + 0.15;
    var y0 = fd.y;
    if (u < 0.14) {
      return {
        x: minX, y: y0, z: centerZ,
        yaw: 0, pitch: 0.03, roll: 0,
        afterburner: true, trail: false, phase: 'phase_spool'
      };
    } else if (u < 0.36) {
      var t = (u - 0.14) / 0.22;
      var x = minX + (maxX - minX) * (t * t);
      return {
        x: x, y: y0 + 0.02, z: centerZ,
        yaw: 0, pitch: 0.08 * t, roll: 0,
        afterburner: true, trail: true, phase: 'phase_catapult'
      };
    } else if (u < 0.56) {
      var t2 = (u - 0.36) / 0.20;
      var ease = 1 - Math.pow(1 - t2, 2);
      return {
        x: maxX + ease * 3.6,
        y: y0 + 0.02 + Math.pow(t2, 1.3) * 2.5,
        z: centerZ + t2 * t2 * 1.1,
        yaw: t2 * 0.85,
        pitch: 0.42 * (1 - 0.55 * t2),
        roll: 0.48 * Math.sin(t2 * Math.PI * 0.5),
        afterburner: true, trail: true, phase: 'phase_climb'
      };
    } else {
      var t3 = (u - 0.56) / 0.44;
      var startAng = -0.35;
      var ang = startAng + t3 * Math.PI * 1.7;
      var rad = 4.6;
      return {
        x: Math.cos(ang) * rad,
        y: y0 + 2.52 + Math.sin(t3 * Math.PI) * 0.45,
        z: Math.sin(ang) * rad,
        yaw: wrapAngle(ang + Math.PI * 0.5),
        pitch: 0.04,
        roll: 0.44,
        afterburner: false, trail: true, phase: 'phase_orbit'
      };
    }
  }

  function sampleJetLanding(u, fd, centerZ) {
    // u in [0..1]: final approach astern -> glide slope flare -> arresting wire stop -> taxi forward
    var tdX = fd.minX * 0.55;
    var stopX = fd.maxX * 0.38;
    var parkX = fd.maxX * 0.65;
    var y0 = fd.y;
    if (u < 0.28) {
      var t = u / 0.28;
      var ang = Math.PI * 0.65 + t * Math.PI * 0.35;
      var arcX = fd.minX - 6.2 + (1 - Math.cos(t * Math.PI * 0.5)) * 2.6;
      var arcZ = centerZ + Math.cos(t * Math.PI * 0.5) * 3.4;
      var nextYaw = Math.atan2(-Math.sin(t * Math.PI * 0.5) * 3.4, 2.6);
      return {
        x: arcX, y: y0 + 2.4 - t * 0.55, z: arcZ,
        yaw: (1 - t) * -0.78, pitch: -0.08, roll: -0.36 * (1 - t),
        afterburner: false, trail: true, phase: 'phase_downwind'
      };
    } else if (u < 0.64) {
      var t2 = (u - 0.28) / 0.36;
      var sx = fd.minX - 3.6;
      return {
        x: sx + (tdX - sx) * t2,
        y: y0 + 1.85 * Math.pow(1 - t2, 1.35),
        z: centerZ,
        yaw: 0,
        pitch: -0.13 + t2 * 0.24,
        roll: 0,
        afterburner: false, trail: true, phase: 'phase_approach'
      };
    } else if (u < 0.84) {
      var t3 = (u - 0.64) / 0.20;
      var decel = 1 - Math.pow(1 - t3, 2.2);
      return {
        x: tdX + (stopX - tdX) * decel,
        y: y0,
        z: centerZ,
        yaw: 0, pitch: 0.08 * (1 - t3), roll: 0,
        afterburner: false, trail: false, wireSpark: t3 < 0.4, phase: 'phase_arrest'
      };
    } else {
      var t4 = (u - 0.84) / 0.16;
      return {
        x: stopX + (parkX - stopX) * t4,
        y: y0,
        z: centerZ + t4 * 0.16,
        yaw: 0, pitch: 0, roll: 0,
        afterburner: false, trail: false, phase: 'phase_taxi'
      };
    }
  }

  ComponentRig.prototype.buildFrameData = function (model, modelHasNative) {
    var drawItems = [];
    var lineSegs = [];
    var anchors = model.anchors;
    var deckOff = this.deckOffsetY;

    // Gentle hull bob when on surface or submerged
    var pitchBob = Math.sin(this.simTime * 1.1) * 0.012;
    var rollBob = Math.cos(this.simTime * 0.85) * 0.016;
    var shipMatrix = M3.fromPosYawPitchRoll(0, this.shipDepthY, 0, this.extraYaw, pitchBob, rollBob);

    function shipPartMat(lx, ly, lz, localYaw, scale) {
      var m = M3.multiply(shipMatrix, M3.fromPosYawPitchRoll(lx, ly, lz, localYaw || 0, 0, 0));
      if (scale && scale !== 1) m = M3.multiply(m, M3.fromScale(scale, scale, scale));
      return m;
    }

    // 1. Subsurface tether + datum ring when Submerged
    if (this.shipDepthY < -0.22) {
      var subCol = [0.32, 0.94, 0.84, 0.78];
      lineSegs.push({ a: [0, this.shipDepthY + 0.5, 0], b: [0, 0.02, 0], col: subCol });
      var ringSegs = 28;
      for (var rs = 0; rs < ringSegs; rs++) {
        var a0 = (rs / ringSegs) * Math.PI * 2;
        var a1 = ((rs + 1) / ringSegs) * Math.PI * 2;
        lineSegs.push({
          a: [Math.cos(a0) * 1.2, 0.02, Math.sin(a0) * 1.2],
          b: [Math.cos(a1) * 1.2, 0.02, Math.sin(a1) * 1.2],
          col: subCol
        });
        if (rs % 2 === 0) {
          lineSegs.push({
            a: [Math.cos(a0) * 2.9, this.shipDepthY + 0.08, Math.sin(a0) * 1.1],
            b: [Math.cos(a1) * 2.9, this.shipDepthY + 0.08, Math.sin(a1) * 1.1],
            col: [0.32, 0.84, 0.95, 0.45]
          });
        }
      }
    }

    // 2. Radar mast + rotating dish & directional cone
    if (!modelHasNative.radar && this.radarMode !== 'OFF') {
      var ra = anchors.radarAnchor;
      var rx = ra[0], ry = ra[1] + deckOff, rz = ra[2];
      drawItems.push({
        verts: this.sharedMeshes.radarMast,
        matrix: shipPartMat(rx, ry, rz, this.radarAngle, 0.72),
        objId: 0.72,
        colorClass: 0.26
      });
      if (this.radarConeVisible) {
        var rOrigin = M3.transformPoint(shipMatrix, [rx, ry + 0.22, rz]);
        var coneR = 7.4;
        var coneHalf = 0.34;
        var wAz = this.radarAngle + this.extraYaw;
        var cCol = [0.36, 0.98, 0.90, 0.72];
        var arcSteps = 22;
        var prevPt = null;
        for (var as = 0; as <= arcSteps; as++) {
          var ang = wAz - coneHalf + (as / arcSteps) * (coneHalf * 2);
          var pt = [rOrigin[0] + Math.cos(ang) * coneR, 0.04, rOrigin[2] + Math.sin(ang) * coneR];
          if (as === 0 || as === arcSteps) lineSegs.push({ a: rOrigin, b: pt, col: cCol });
          if (prevPt) lineSegs.push({ a: prevPt, b: pt, col: cCol });
          prevPt = pt;
        }
        var sweepAng = wAz + Math.sin(this.simTime * 5.0) * coneHalf * 0.85;
        lineSegs.push({
          a: rOrigin,
          b: [rOrigin[0] + Math.cos(sweepAng) * coneR, 0.04, rOrigin[2] + Math.sin(sweepAng) * coneR],
          col: [0.76, 1.0, 0.96, 0.92]
        });
      }
    }

    // 3. Naval Turrets (independent housing + recoiling barrels)
    if (!modelHasNative.turret && this.turretMode !== 'OFF') {
      var tas = anchors.turretAnchors || [];
      for (var ti = 0; ti < tas.length; ti++) {
        var ta = tas[ti];
        var sc = ta.scale || 0.9;
        var recoilOff = -(this.turretRecoil[ti] || 0) * 0.16;
        drawItems.push({
          verts: this.sharedMeshes.turretHousing,
          matrix: shipPartMat(ta.x, ta.y + deckOff, ta.z, this.turretAngle, sc),
          objId: 0.76 + ti * 0.03,
          colorClass: 0.14
        });
        var bMesh = ta.barrels === 1 ? this.sharedMeshes.turretBarrels1 : this.sharedMeshes.turretBarrels2;
        var bMat = M3.multiply(
          shipPartMat(ta.x, ta.y + deckOff, ta.z, this.turretAngle, sc),
          M3.fromTranslation(recoilOff, 0, 0)
        );
        drawItems.push({
          verts: bMesh,
          matrix: bMat,
          objId: 0.77 + ti * 0.03,
          colorClass: 0.26
        });

        // Subtle turret aim line on sea plane
        var tOrigin = M3.transformPoint(shipMatrix, [ta.x, ta.y + deckOff + 0.12 * sc, ta.z]);
        var twYaw = this.turretAngle + this.extraYaw;
        lineSegs.push({
          a: tOrigin,
          b: [tOrigin[0] + Math.cos(twYaw) * 5.2, 0.03, tOrigin[2] + Math.sin(twYaw) * 5.2],
          col: [1.0, 0.84, 0.36, 0.56]
        });
      }
    }

    // 4. Active Projectiles (Shells & Torpedoes) + Plumes
    for (var pi = 0; pi < this.activeProjectiles.length; pi++) {
      var pr = this.activeProjectiles[pi];
      if (pr.age < 0) continue;
      var u = Math.max(0, Math.min(1, pr.age / pr.duration));
      var px = pr.sx + (pr.tx - pr.sx) * u;
      var pz = pr.sz + (pr.tz - pr.sz) * u;
      var py = pr.kind === 'TORPEDO'
        ? pr.sy
        : (pr.sy * (1 - u) + pr.ty * u + 4 * (pr.apexY - (pr.sy + pr.ty) * 0.5) * u * (1 - u));

      var uNext = Math.min(1, u + 0.02);
      var nx = pr.sx + (pr.tx - pr.sx) * uNext;
      var nz = pr.sz + (pr.tz - pr.sz) * uNext;
      var ny = pr.kind === 'TORPEDO'
        ? pr.sy
        : (pr.sy * (1 - uNext) + pr.ty * uNext + 4 * (pr.apexY - (pr.sy + pr.ty) * 0.5) * uNext * (1 - uNext));

      var pYaw = Math.atan2(nz - pz, nx - px);
      var pPitch = Math.atan2(ny - py, Math.max(1e-5, Math.hypot(nx - px, nz - pz)));

      drawItems.push({
        verts: pr.kind === 'TORPEDO' ? this.sharedMeshes.torpedo : this.sharedMeshes.shell,
        matrix: M3.fromPosYawPitchRoll(px, py, pz, pYaw, pPitch, 0),
        objId: 0.84 + pi * 0.015,
        colorClass: pr.kind === 'TORPEDO' ? 0.26 : 0.85
      });

      // Wake or ballistic arc trail
      var tailU = Math.max(0, u - 0.35);
      var steps = 8;
      var trailCol = pr.kind === 'TORPEDO' ? [0.34, 0.96, 0.86, 0.82] : [1.0, 0.62, 0.26, 0.82];
      var prevT = null;
      for (var ts = 0; ts <= steps; ts++) {
        var tu = tailU + (u - tailU) * (ts / steps);
        var tx = pr.sx + (pr.tx - pr.sx) * tu;
        var tz = pr.sz + (pr.tz - pr.sz) * tu;
        var ty = pr.kind === 'TORPEDO'
          ? pr.sy
          : (pr.sy * (1 - tu) + pr.ty * tu + 4 * (pr.apexY - (pr.sy + pr.ty) * 0.5) * tu * (1 - tu));
        var curT = [tx, ty, tz];
        if (prevT) lineSegs.push({ a: prevT, b: curT, col: trailCol });
        prevT = curT;
      }
    }

    for (var pli = 0; pli < this.activePlumes.length; pli++) {
      var pl = this.activePlumes[pli];
      if (pl.age < 0) continue;
      var pu = pl.age / pl.duration;
      var scPl = (pl.scale || 0.9) * (0.6 + pu * 1.1) * (1 - pu * 0.45);
      var pMat = M3.multiply(M3.fromTranslation(pl.x, pl.y, pl.z), M3.fromScale(scPl, scPl, scPl));
      drawItems.push({ verts: this.sharedMeshes.splash, matrix: pMat, objId: 0.91, colorClass: 0.85 });
    }

    // 5. Carrier Aircraft Deck Ops (PARKED | TAKEOFF | LANDING | CYCLE)
    if (this.deckJetsVisible || this.airMode !== 'PARKED') {
      var fd = {
        minX: anchors.flightDeck.minX,
        maxX: anchors.flightDeck.maxX,
        y: anchors.flightDeck.y + deckOff + 0.14,
        centerZ: anchors.flightDeck.centerZ
      };

      // Draw crisp catapult / glide-slope guidance overlay on flight deck
      var catA = M3.transformPoint(shipMatrix, [fd.minX * 0.82, fd.y - 0.06, fd.centerZ]);
      var catB = M3.transformPoint(shipMatrix, [fd.maxX, fd.y - 0.06, fd.centerZ]);
      lineSegs.push({ a: catA, b: catB, col: [1.0, 0.86, 0.36, 0.72] });

      var jetScale = 0.88;
      var addJetFromPose = function (pose, jId) {
        var worldPos = M3.transformPoint(shipMatrix, [pose.x, pose.y, pose.z]);
        var jMat = M3.multiply(
          M3.fromPosYawPitchRoll(worldPos[0], worldPos[1], worldPos[2], pose.yaw + this.extraYaw, pose.pitch, pose.roll),
          M3.fromScale(jetScale, jetScale, jetScale)
        );
        drawItems.push({ verts: this.sharedMeshes.jet, matrix: jMat, objId: 0.88 + jId * 0.02, colorClass: 0.26 });
        if (pose.afterburner) {
          drawItems.push({ verts: this.sharedMeshes.afterburner, matrix: jMat, objId: 0.94, colorClass: 0.85 });
        }
        if (pose.trail) {
          var back = M3.transformPoint(jMat, [-0.55, 0, -0.5]);
          var back2 = M3.transformPoint(jMat, [-0.55, 0, 0.5]);
          var tail = M3.transformPoint(jMat, [-1.45, 0, -0.5]);
          var tail2 = M3.transformPoint(jMat, [-1.45, 0, 0.5]);
          lineSegs.push({ a: back, b: tail, col: [0.65, 0.96, 1.0, 0.55] });
          lineSegs.push({ a: back2, b: tail2, col: [0.65, 0.96, 1.0, 0.55] });
        }
        if (pose.wireSpark) {
          var spPos = M3.transformPoint(shipMatrix, [pose.x, fd.y + 0.05, fd.centerZ]);
          lineSegs.push({ a: [spPos[0] - 0.35, spPos[1], spPos[2] - 0.35], b: [spPos[0] + 0.35, spPos[1], spPos[2] + 0.35], col: [1, 0.72, 0.25, 0.95] });
          lineSegs.push({ a: [spPos[0] - 0.35, spPos[1], spPos[2] + 0.35], b: [spPos[0] + 0.35, spPos[1], spPos[2] - 0.35], col: [1, 0.72, 0.25, 0.95] });
        }
      }.bind(this);

      if (this.airMode === 'PARKED') {
        this.airPhaseKey = 'phase_parked';
        var parkSpots = [
          { x: fd.maxX * 0.56, z: fd.centerZ - 0.20, yaw: 0.14 },
          { x: fd.maxX * 0.08, z: fd.centerZ + 0.18, yaw: -0.10 },
          { x: fd.minX * 0.52, z: fd.centerZ, yaw: 0.0 }
        ];
        for (var pk = 0; pk < parkSpots.length; pk++) {
          addJetFromPose({ x: parkSpots[pk].x, y: fd.y, z: parkSpots[pk].z, yaw: parkSpots[pk].yaw, pitch: 0.02, roll: 0 }, pk);
        }
      } else if (this.airMode === 'TAKEOFF') {
        var u1 = (this.airTime % 8.5) / 8.5;
        var p1 = sampleJetTakeoff(u1, fd, fd.centerZ);
        this.airPhaseKey = p1.phase;
        addJetFromPose(p1, 0);
        // Echelon wingman follows 1.6s behind
        var u2 = ((Math.max(0, this.airTime - 1.5)) % 8.5) / 8.5;
        if (this.airTime > 1.5) addJetFromPose(sampleJetTakeoff(u2, fd, fd.centerZ + 0.12), 1);
        else addJetFromPose({ x: fd.minX * 0.85, y: fd.y, z: fd.centerZ - 0.24, yaw: 0.1, pitch: 0.02, roll: 0 }, 1);
      } else if (this.airMode === 'LANDING') {
        // Draw visual optical glide-slope corridor astern
        var gs0 = M3.transformPoint(shipMatrix, [fd.minX * 0.55, fd.y + 0.02, fd.centerZ]);
        var gs1 = M3.transformPoint(shipMatrix, [fd.minX - 4.0, fd.y + 1.95, fd.centerZ]);
        lineSegs.push({ a: gs0, b: gs1, col: [0.42, 1.0, 0.72, 0.58] });

        var ul1 = (this.airTime % 8.0) / 8.0;
        var pl1 = sampleJetLanding(ul1, fd, fd.centerZ);
        this.airPhaseKey = pl1.phase;
        addJetFromPose(pl1, 0);
        addJetFromPose({ x: fd.maxX * 0.62, y: fd.y, z: fd.centerZ - 0.24, yaw: 0.2, pitch: 0.02, roll: 0 }, 1);
      } else { // CYCLE
        var uc = (this.airTime % 16.0) / 16.0;
        if (uc < 0.5) {
          var pT = sampleJetTakeoff(uc * 2.0, fd, fd.centerZ);
          this.airPhaseKey = pT.phase;
          addJetFromPose(pT, 0);
        } else {
          var gsA = M3.transformPoint(shipMatrix, [fd.minX * 0.55, fd.y + 0.02, fd.centerZ]);
          var gsB = M3.transformPoint(shipMatrix, [fd.minX - 4.0, fd.y + 1.95, fd.centerZ]);
          lineSegs.push({ a: gsA, b: gsB, col: [0.42, 1.0, 0.72, 0.58] });
          var pL = sampleJetLanding((uc - 0.5) * 2.0, fd, fd.centerZ);
          this.airPhaseKey = pL.phase;
          addJetFromPose(pL, 0);
        }
        addJetFromPose({ x: fd.maxX * 0.58, y: fd.y, z: fd.centerZ - 0.24, yaw: 0.16, pitch: 0.02, roll: 0 }, 1);
      }
    } else {
      this.airPhaseKey = 'phase_standby';
    }

    return {
      shipMatrix: shipMatrix,
      drawItems: drawItems,
      lineSegs: lineSegs,
      phaseKey: this.airPhaseKey
    };
  };

  AMV.ComponentRig = ComponentRig;
})(typeof window !== 'undefined' ? window : globalThis);
