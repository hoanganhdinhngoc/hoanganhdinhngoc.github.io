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

  // 3-blade tapered aircraft propeller + streamlined spinner oriented along +X axis
  function buildPropellerMesh() {
    var mb = new MeshBuilder();
    mb.addCylinder(0.05, 0, 0, 0.16, 0.02, 0.24, 10, 'X', 0.26, 1.00);
    var thick = 0.045;
    var rMax = 1.00;
    var cRoot = 0.14;
    var cTip = 0.08;
    for (var i = 0; i < 3; i++) {
      var ang = (i / 3) * Math.PI * 2;
      var ca = Math.cos(ang), sa = Math.sin(ang);
      var rotP = function (px, py, pz) {
        return [px, py * ca - pz * sa, py * sa + pz * ca];
      };
      // Pitched airfoil blade radiating along local +Y
      var b0 = rotP(-thick, 0.10, -cRoot);
      var b1 = rotP( thick, 0.10,  cRoot);
      var b2 = rotP( thick * 0.5, rMax,  cTip);
      var b3 = rotP(-thick * 0.5, rMax, -cTip);
      mb.addQuad(b0, b1, b2, b3, 0.26, 1.00);
      mb.addQuad(b3, b2, b1, b0, 0.08, 0.92);
    }
    return mb.toFloat32();
  }

  // Sculpted afterburner exhaust plume oriented along -X from nozzle origin (0,0,0)
  function buildFlameMesh() {
    var mb = new MeshBuilder();
    // Base ring at x=0 pointing out to x=-1.0 along -X
    mb.addCylinder(-0.50, 0, 0, 0.015, 0.16, 1.00, 10, 'X', 0.88, 1.00);
    mb.addCylinder(-0.22, 0, 0, 0.19, 0.08, 0.44, 10, 'X', 0.85, 1.00);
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
      propeller: buildPropellerMesh(),
      flame: buildFlameMesh(),
      splash: buildSplashMesh()
    };

    // Real fighter.glb override mesh (scaled cleanly for carrier flight deck)
    this.carrierFighterSmooth = null;
    this.carrierFighterFlat = null;
    this.carrierFighterExhausts = [];
    this.carrierFighterScale = 0.118; // ~0.64u length relative to 5.4u carrier hull

    // Ship controls (strictly OFF by default — never attach hardware on aircraft!)
    this.radarMode = 'OFF';         // OFF | SPIN | CURSOR | MANUAL
    this.radarAngle = 0;
    this.radarManualAngle = 0;
    this.radarConeVisible = false;

    this.turretMode = 'OFF';        // OFF | SWEEP | CURSOR | MANUAL
    this.turretAngle = 0;
    this.turretManualAngle = 0;
    this.turretRecoil = [0, 0];

    this.torpedoAutoSalvo = false;
    this.torpedoTimer = 0;
    this.submergeMode = false;
    this.shipDepthY = 0;

    // Carrier flight ops
    this.deckJetsVisible = false;
    this.airMode = 'PARKED';        // PARKED | TAKEOFF | LANDING | CYCLE
    this.airPaused = false;
    this.airTime = 0;
    this.airPhaseKey = 'phase_standby';

    // Standalone Aircraft systems (Propeller + Jet Afterburner)
    this.propMode = 'OFF';          // OFF | IDLE | CRUISE | FULL
    this.propAngle = 0;
    this.propRpm = 1.0;

    this.afterburnerMode = 'OFF';   // OFF | CRUISE | AFTERBURNER
    this.flameIntensity = 1.0;
    this.wingTrails = true;
    this.flightBob = true;

    // Alignment & Arrow-key pitch/yaw rotation
    this.deckOffsetY = 0;
    this.extraYaw = 0;
    this.modelPitch = 0;

    this.activeProjectiles = [];
    this.activePlumes = [];
    this.simTime = 0;
    this.cachedDeckModelRef = null;
    this.cachedDeckMarkTris = null;
  }

  ComponentRig.prototype.setCarrierFighterModel = function (model) {
    if (!model || !model.nodes || !model.nodes.length) return;
    var sChunks = [], fChunks = [], sTotal = 0, fTotal = 0;
    for (var i = 0; i < model.nodes.length; i++) {
      var nd = model.nodes[i];
      if (!nd || !nd.smoothVerts) continue;
      sChunks.push(nd.smoothVerts); sTotal += nd.smoothVerts.length;
      if (nd.flatVerts) { fChunks.push(nd.flatVerts); fTotal += nd.flatVerts.length; }
    }
    var sMerged = new Float32Array(sTotal), sOff = 0;
    for (var j = 0; j < sChunks.length; j++) { sMerged.set(sChunks[j], sOff); sOff += sChunks[j].length; }
    var fMerged = fTotal > 0 ? new Float32Array(fTotal) : sMerged, fOff = 0;
    for (var k = 0; k < fChunks.length; k++) { fMerged.set(fChunks[k], fOff); fOff += fChunks[k].length; }
    this.carrierFighterSmooth = sMerged;
    this.carrierFighterFlat = fMerged;
    this.carrierFighterExhausts = (model.anchors && model.anchors.exhaustAnchors) || [];
    var len = (model.anchors && model.anchors.hullLength) || 5.4;
    this.carrierFighterLen = len;
    this.carrierFighterScale = 0.57 / len; // ~10.5% of 5.4u carrier length
  };

  ComponentRig.prototype.onModelLoaded = function (model) {
    this.deckOffsetY = 0;
    this.extraYaw = 0;
    this.modelPitch = 0;
    this.activeProjectiles = [];
    this.activePlumes = [];
    this.turretRecoil = [0, 0];
    this.airTime = 0;
    this.airPaused = false;
    this.submergeMode = false;
    this.shipDepthY = 0;
    this.torpedoAutoSalvo = false;
    this.cachedDeckModelRef = null;
    this.cachedDeckMarkTris = null;

    // ZERO default radar & turrets on any model!
    this.radarMode = 'OFF';
    this.radarConeVisible = false;
    this.turretMode = 'OFF';

    if (model.archetype === 'PROP_AIRCRAFT') {
      this.propMode = 'CRUISE';
      this.propRpm = 1.0;
      this.afterburnerMode = 'OFF';
      this.wingTrails = true;
      this.flightBob = true;
      this.deckJetsVisible = false;
      this.airMode = 'PARKED';
      this.airPhaseKey = 'phase_prop_cruise';
    } else if (model.archetype === 'FIGHTER_JET') {
      this.propMode = 'OFF';
      this.afterburnerMode = 'AFTERBURNER';
      this.flameIntensity = 1.0;
      this.wingTrails = true;
      this.flightBob = true;
      this.deckJetsVisible = false;
      this.airMode = 'PARKED';
      this.airPhaseKey = 'phase_jet_afterburner';
    } else if (model.archetype === 'CARRIER') {
      this.propMode = 'OFF';
      this.afterburnerMode = 'OFF';
      this.flightBob = false;
      this.deckJetsVisible = true;
      this.airMode = 'PARKED';
      this.airPhaseKey = 'phase_parked';
    } else {
      this.propMode = 'OFF';
      this.afterburnerMode = 'OFF';
      this.flightBob = false;
      this.deckJetsVisible = false;
      this.airMode = 'PARKED';
      this.airPhaseKey = 'phase_standby';
    }
  };

  ComponentRig.prototype.rotateShipLocal = function (x, y, z) {
    var m = M3.fromPosYawPitchRoll(0, this.shipDepthY, 0, this.extraYaw, this.modelPitch, 0);
    return M3.transformPoint(m, [x, y, z]);
  };

  ComponentRig.prototype.fireBroadside = function (model) {
    if (!model || !model.anchors || !model.anchors.turretAnchors || !model.anchors.turretAnchors.length) return;
    if (this.turretMode === 'OFF') this.turretMode = 'MANUAL';
    var tAnchors = model.anchors.turretAnchors;
    for (var i = 0; i < tAnchors.length; i++) {
      var ta = tAnchors[i];
      var pos = this.rotateShipLocal(ta.x, ta.y + this.deckOffsetY + 0.14 * (ta.scale || 1), ta.z);
      var dist = 6.2 + i * 0.9;
      var spread = (i - (tAnchors.length - 1) * 0.5) * 0.08;
      var ang = this.turretAngle + (ta.restYaw || 0) + this.extraYaw + spread;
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
    var anchors = (model.anchors.torpedoAnchors && model.anchors.torpedoAnchors.length)
      ? model.anchors.torpedoAnchors
      : [{ x: 1.2, y: 0.4, z: 0.35 }];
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

    // 1. Submerge depth vs aircraft airborne altitude hover
    var targetDepth = 0.0;
    if (model && (model.archetype === 'PROP_AIRCRAFT' || model.archetype === 'FIGHTER_JET')) {
      var activeFlight = this.flightBob && (this.propMode !== 'OFF' || this.afterburnerMode !== 'OFF');
      targetDepth = activeFlight ? (0.48 + Math.sin(this.simTime * 1.4) * 0.05) : 0.0;
    } else {
      targetDepth = this.submergeMode ? -1.45 : 0.0;
    }
    this.shipDepthY += (targetDepth - this.shipDepthY) * Math.min(1, d * 5.0);

    // 2. Propeller rotation
    var propSpeed = this.propMode === 'IDLE' ? 9.0 : (this.propMode === 'CRUISE' ? 22.0 : (this.propMode === 'FULL' ? 38.0 : 0.0));
    if (propSpeed > 0) {
      this.propAngle = wrapAngle(this.propAngle + d * propSpeed * this.propRpm);
    }

    // 3. Radar azimuth update
    if (this.radarMode === 'SPIN') {
      this.radarAngle = wrapAngle(this.radarAngle + d * 1.9);
    } else if (this.radarMode === 'CURSOR' && cursorWorld && model && model.anchors.radarAnchor) {
      var ra = model.anchors.radarAnchor;
      var rp = this.rotateShipLocal(ra[0], 0, ra[2]);
      var targetWorldYaw = Math.atan2(cursorWorld[2] - rp[2], cursorWorld[0] - rp[0]);
      this.radarAngle = stepAngle(this.radarAngle, wrapAngle(targetWorldYaw - this.extraYaw), d * 4.5);
    } else if (this.radarMode === 'MANUAL') {
      this.radarAngle = stepAngle(this.radarAngle, this.radarManualAngle, d * 5.5);
    }

    // 4. Turret azimuth update + barrel recoil
    if (this.turretMode === 'SWEEP') {
      this.turretAngle = stepAngle(this.turretAngle, Math.sin(this.simTime * 0.9) * 1.15, d * 2.4);
    } else if (this.turretMode === 'CURSOR' && cursorWorld) {
      var tWorldYaw = Math.atan2(cursorWorld[2], cursorWorld[0]);
      this.turretAngle = stepAngle(this.turretAngle, wrapAngle(tWorldYaw - this.extraYaw), d * 2.6);
    } else if (this.turretMode === 'MANUAL') {
      this.turretAngle = stepAngle(this.turretAngle, this.turretManualAngle, d * 3.8);
    }
    for (var ri = 0; ri < this.turretRecoil.length; ri++) {
      if (this.turretRecoil[ri] > 0) this.turretRecoil[ri] = Math.max(0, this.turretRecoil[ri] - d * 3.4);
    }

    // 5. Auto torpedo salvo
    if (this.torpedoAutoSalvo && model) {
      this.torpedoTimer += d;
      if (this.torpedoTimer >= 3.4) {
        this.torpedoTimer = 0;
        this.launchTorpedo(model);
      }
    }

    // 6. Carrier air wing clock
    if (this.airMode !== 'PARKED' && !this.airPaused) {
      this.airTime += d;
      if (this.airMode === 'TAKEOFF' && this.airTime > 8.5) this.airTime = 0;
      else if (this.airMode === 'LANDING' && this.airTime > 8.0) this.airTime = 0;
      else if (this.airMode === 'CYCLE' && this.airTime > 16.0) this.airTime = 0;
    }

    // 7. Projectiles & splash plumes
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
    var minX = fd.minX * 0.80, maxX = fd.maxX + 0.16;
    var y0 = fd.y;
    if (u < 0.12) {
      return {
        x: minX, y: y0, z: centerZ,
        yaw: 0, pitch: 0.03, roll: 0,
        afterburner: true, trail: false, phase: 'phase_spool'
      };
    } else if (u < 0.34) {
      var t = (u - 0.12) / 0.22;
      return {
        x: minX + (maxX - minX) * (t * t), y: y0 + 0.01, z: centerZ,
        yaw: 0, pitch: 0.08 * t, roll: 0,
        afterburner: true, trail: true, phase: 'phase_catapult'
      };
    } else if (u < 0.56) {
      var t2 = (u - 0.34) / 0.22;
      var ease = 1 - Math.pow(1 - t2, 2);
      return {
        x: maxX + ease * 3.8,
        y: y0 + 0.01 + Math.pow(t2, 1.3) * 2.5,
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
    var tdX = fd.minX * 0.55;
    var stopX = fd.maxX * 0.38;
    var parkX = fd.maxX * 0.65;
    var y0 = fd.y;
    if (u < 0.28) {
      var t = u / 0.28;
      var arcX = fd.minX - 6.2 + (1 - Math.cos(t * Math.PI * 0.5)) * 2.6;
      var arcZ = centerZ + Math.cos(t * Math.PI * 0.5) * 3.4;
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

  function buildViewerCarrierDeckMarkings(model) {
    var anchors = model && model.anchors;
    var fd = anchors && anchors.flightDeck;
    if (!fd) return new Float32Array(0);
    var bounds = model.normBounds || {
      min: [fd.minX, 0, fd.centerZ - (fd.width || 0.3) * 0.5],
      max: [fd.maxX, fd.y + 0.5, fd.centerZ + (fd.width || 0.3) * 0.5]
    };
    var profile = (anchors.deckProfileY && anchors.deckProfileY.length >= 2) ? anchors.deckProfileY : null;
    var baseDeckY = (anchors.deckSurfaceY !== undefined) ? anchors.deckSurfaceY : fd.y;
    var hasSkiJump = !!anchors.hasSkiJump;
    var isCRN = /^CRN/i.test(model.name || '') || hasSkiJump;

    var minX = bounds.min[0], maxX = bounds.max[0];
    var L = Math.max(0.5, maxX - minX);
    var s = L / 18.0;
    var halfB = Math.max(0.5 * s, Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2])));
    var stbdSign = (fd.islandZ >= fd.centerZ) ? 1 : -1;

    function pt(u, zFrac) { return [minX + u * L, stbdSign * zFrac * halfB]; }
    function sampleDeckY(x) {
      if (!hasSkiJump || !profile) return baseDeckY;
      if (x <= profile[0].x) return profile[0].y;
      var last = profile[profile.length - 1];
      if (x >= last.x) return last.y;
      for (var i = 0; i < profile.length - 1; i++) {
        var a = profile[i], b = profile[i + 1];
        if (x >= a.x && x <= b.x) return a.y + (b.y - a.y) * ((x - a.x) / Math.max(1e-5, b.x - a.x));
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
        pushTri([xl0, sampleDeckY(xl0) + yOff, zl0], [xr0, sampleDeckY(xr0) + yOff, zr0], [xr1, sampleDeckY(xr1) + yOff, zr1], col);
        pushTri([xl0, sampleDeckY(xl0) + yOff, zl0], [xr1, sampleDeckY(xr1) + yOff, zr1], [xl1, sampleDeckY(xl1) + yOff, zl1], col);
      }
    }
    function addDashedRibbon(x0, z0, x1, z1, width, dashLen, gapLen, col, yLayer) {
      var dx = x1 - x0, dz = z1 - z0, total = Math.hypot(dx, dz);
      if (total < 1e-4) return;
      var ux = dx / total, uz = dz / total, period = Math.max(1e-4, dashLen + gapLen);
      for (var d = 0; d < total; d += period) {
        var dEnd = Math.min(total, d + dashLen);
        if (dEnd - d < 0.01 * s) break;
        addRibbon(x0 + ux * d, z0 + uz * d, x0 + ux * dEnd, z0 + uz * dEnd, width, col, yLayer);
      }
    }
    function addAlternatingRibbon(x0, z0, x1, z1, width, segLen, colA, colB, yLayer) {
      var dx = x1 - x0, dz = z1 - z0, total = Math.hypot(dx, dz);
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
      var dx = x1 - x0, dz = z1 - z0, total = Math.hypot(dx, dz);
      if (total < 1e-4) return;
      var ux = dx / total, uz = dz / total, nx = -uz, nz = ux, ho = railGap * 0.5;
      addRibbon(x0 + nx * ho, z0 + nz * ho, x1 + nx * ho, z1 + nz * ho, railW, col, yLayer);
      addRibbon(x0 - nx * ho, z0 - nz * ho, x1 - nx * ho, z1 - nz * ho, railW, col, yLayer);
      var span = ho + railW * 0.5;
      if (capStart !== false) addRibbon(x0 - nx * span, z0 - nz * span, x0 + nx * span, z0 + nz * span, rungW, col, yLayer);
      if (capEnd !== false) addRibbon(x1 - nx * span, z1 - nz * span, x1 + nx * span, z1 + nz * span, rungW, col, yLayer);
      var nRungs = Math.floor(total / Math.max(0.1 * s, rungSpacing));
      for (var r = 1; r < nRungs; r++) {
        var dist = (r / nRungs) * total, rx = x0 + ux * dist, rz = z0 + uz * dist;
        addRibbon(rx - nx * span, rz - nz * span, rx + nx * span, rz + nz * span, rungW, col, yLayer);
      }
    }
    function addFilledRect(cx, cz, lenX, lenZ, yaw, col, yLayer) {
      var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0), hx = lenX * 0.5;
      addRibbon(cx - ca * hx, cz - sa * hx, cx + ca * hx, cz + sa * hx, lenZ, col, yLayer);
    }
    function addRectOutline(cx, cz, lenX, lenZ, yaw, borderW, col, yLayer) {
      var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0), hx = lenX * 0.5, hz = lenZ * 0.5, bh = borderW * 0.5;
      var c0 = [cx - ca * hx + sa * hz, cz - sa * hx - ca * hz];
      var c1 = [cx + ca * hx + sa * hz, cz + sa * hx - ca * hz];
      var c2 = [cx + ca * hx - sa * hz, cz + sa * hx + ca * hz];
      var c3 = [cx - ca * hx - sa * hz, cz - sa * hx + ca * hz];
      addRibbon(c0[0], c0[1], c1[0], c1[1], borderW, col, yLayer);
      addRibbon(c1[0] - sa * bh, c1[1] + ca * bh, c2[0] + sa * bh, c2[1] - ca * bh, borderW, col, yLayer);
      addRibbon(c2[0], c2[1], c3[0], c3[1], borderW, col, yLayer);
      addRibbon(c3[0] + sa * bh, c3[1] - ca * bh, c0[0] - sa * bh, c0[1] + ca * bh, borderW, col, yLayer);
    }
    function addPolylineAlternating(pts, width, segLen, colA, colB, yLayer) {
      var parity = 0;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], total = Math.hypot(dx, dz);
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
      var period = Math.max(1e-3 * s, dashLen + gapLen), eps = 1e-4 * s, carry = 0;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], total = Math.hypot(dx, dz);
        if (total < 1e-4) continue;
        var ux = dx / total, uz = dz / total, pos = 0, guard = 0;
        while (pos < total - eps && guard++ < 512) {
          var phase = carry - Math.floor(carry / period) * period;
          if (phase >= period - eps) phase = 0;
          if (phase < dashLen - eps) {
            var step = Math.min(total - pos, dashLen - phase);
            if (step > 0.01 * s) addRibbon(a[0] + ux * pos, a[1] + uz * pos, a[0] + ux * (pos + step), a[1] + uz * (pos + step), width, col, yLayer);
            pos += Math.max(eps, step); carry += Math.max(eps, step);
          } else {
            var gStep = Math.min(total - pos, period - phase);
            pos += Math.max(eps, gStep); carry += Math.max(eps, gStep);
          }
        }
      }
    }
    function addCircleRing(cx, cz, radius, strokeW, segs, col, yLayer) {
      var n = Math.max(12, segs || 24);
      for (var i = 0; i < n; i++) {
        var a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        addRibbon(cx + Math.cos(a0) * radius, cz + Math.sin(a0) * radius, cx + Math.cos(a1) * radius, cz + Math.sin(a1) * radius, strokeW, col, yLayer);
      }
    }
    function addBowNumeral16(uBase, uTop, zCenter1, zCenter6, charW, strokeW, col, yLayer) {
      var xBot = minX + uBase * L, xTop = minX + uTop * L, xMid = (xBot + xTop) * 0.50;
      var hw = charW * 0.5, maxSeg = 0.22 * s, z1 = stbdSign * zCenter1 * halfB, z6 = stbdSign * zCenter6 * halfB, sg = stbdSign;
      var o1 = hw * 0.36;
      addRibbon(xBot, z1 - sg * o1, xTop, z1 - sg * o1, strokeW, col, yLayer, maxSeg);
      addRibbon(xBot, z1 + sg * o1, xTop, z1 + sg * o1, strokeW, col, yLayer, maxSeg);
      addRibbon(xTop, z1 - sg * o1, xTop, z1 + sg * o1, strokeW, col, yLayer, maxSeg);
      addRibbon(xBot, z1 - sg * o1, xBot, z1 + sg * o1, strokeW, col, yLayer, maxSeg);
      addRibbon(xBot, z1 - sg * (o1 + 0.14 * charW), xBot, z1 + sg * (o1 + 0.14 * charW), strokeW * 0.85, col, yLayer, maxSeg);
      addRibbon(xTop - 0.16 * (xTop - xBot), z1 - sg * (o1 + 0.16 * charW), xTop, z1 - sg * o1, strokeW * 0.85, col, yLayer, maxSeg);
      var l6 = z6 - sg * hw, r6 = z6 + sg * hw;
      addRibbon(xBot, l6, xTop, l6, strokeW, col, yLayer, maxSeg);
      addRibbon(xTop, l6, xTop, r6, strokeW, col, yLayer, maxSeg);
      addRibbon(xMid, l6, xMid, r6, strokeW, col, yLayer, maxSeg);
      addRibbon(xBot, l6, xBot, r6, strokeW, col, yLayer, maxSeg);
      addRibbon(xBot, r6, xMid, r6, strokeW, col, yLayer, maxSeg);
      addRibbon(xTop - 0.22 * (xTop - xBot), r6, xTop, r6, strokeW, col, yLayer, maxSeg);
    }

    var TARMAC = [0.02, 0.03, 0.05, 0.34], WHITE = [0.98, 0.99, 1.00, 0.95], YELLOW = [1.00, 0.85, 0.14, 0.95];
    var RED = [0.95, 0.21, 0.19, 0.95], CAT_DARK = [0.13, 0.16, 0.20, 0.88], CAT_RIM = [0.66, 0.72, 0.78, 0.80];
    var JBD_PAD = [0.11, 0.14, 0.17, 0.90], SOFT_YELLOW = [0.96, 0.82, 0.22, 0.65];

    if (!isCRN) {
      var p0 = pt(0.02, 0.07), p1 = pt(0.71, -0.57);
      var adx = p1[0] - p0[0], adz = p1[1] - p0[1], alen = Math.hypot(adx, adz) || 1;
      var aux = adx / alen, auz = adz / alen, nSide = (stbdSign > 0) ? 1 : -1;
      var anx = -auz * nSide, anz = aux * nSide, rw = 0.245 * halfB, rwyYaw = Math.atan2(adz, adx);

      addRibbon(p0[0], p0[1], p1[0], p1[1], rw * 2.55, TARMAC, 0.018);
      var bowT0 = pt(0.60, 0.02), bowT1 = pt(0.98, 0.02);
      addRibbon(bowT0[0], bowT0[1], bowT1[0], bowT1[1], halfB * 0.78, TARMAC, 0.018);
      addAlternatingRibbon(p0[0], p0[1], p1[0], p1[1], 0.115 * s, alen / 7.0, YELLOW, WHITE, 0.033);
      addLadderRail(p0[0] + anx * rw, p0[1] + anz * rw, p0[0] + adx * 1.01 + anx * rw, p0[1] + adz * 1.01 + anz * rw, 0.14 * s, 0.048 * s, 0.95 * s, 0.044 * s, WHITE, 0.032, true, true);
      addLadderRail(p0[0] - anx * rw, p0[1] - anz * rw, p0[0] + adx * 0.93 - anx * rw, p0[1] + adz * 0.93 - anz * rw, 0.14 * s, 0.048 * s, 0.95 * s, 0.044 * s, WHITE, 0.032, true, true);
      var peA = pt(0.735, -0.43), peB = pt(0.655, -0.82);
      addRibbon(peA[0], peA[1], peB[0], peB[1], 0.056 * s, WHITE, 0.032);

      var sbFoulOff = rw + 0.27 * s;
      var sbFoulPts = [
        [p0[0] + anx * sbFoulOff, p0[1] + anz * sbFoulOff],
        [p0[0] + adx * 0.21 + anx * sbFoulOff, p0[1] + adz * 0.21 + anz * sbFoulOff],
        pt(0.22, 0.305), pt(0.275, 0.295),
        [p0[0] + adx * 0.39 + anx * sbFoulOff, p0[1] + adz * 0.39 + anz * sbFoulOff],
        [p0[0] + adx * 0.99 + anx * sbFoulOff, p0[1] + adz * 0.99 + anz * sbFoulOff]
      ];
      var ib = anchors.islandBox;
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
      var ptFoulOff = -(rw + 0.27 * s);
      addAlternatingRibbon(p0[0] + adx * 0.03 + anx * ptFoulOff, p0[1] + adz * 0.03 + anz * ptFoulOff, p0[0] + adx * 0.90 + anx * ptFoulOff, p0[1] + adz * 0.90 + anz * ptFoulOff, 0.056 * s, 0.38 * s, RED, WHITE, 0.032);

      function addCat(a, b, jc, yaw) {
        addRibbon(a[0], a[1], b[0], b[1], 0.175 * s, CAT_RIM, 0.036);
        addRibbon(a[0], a[1], b[0], b[1], 0.115 * s, CAT_DARK, 0.039);
        addRectOutline(jc[0], jc[1], 0.34 * s, 0.44 * s, yaw, 0.044 * s, YELLOW, 0.044);
        addFilledRect(jc[0], jc[1], 0.26 * s, 0.36 * s, yaw, JBD_PAD, 0.038);
      }
      var c1a = pt(0.645, 0.27), c1b = pt(0.975, 0.19);
      addCat(c1a, c1b, pt(0.605, 0.275), Math.atan2(c1b[1] - c1a[1], c1b[0] - c1a[0]));
      var c2a = pt(0.645, -0.23), c2b = pt(0.975, -0.17);
      addCat(c2a, c2b, pt(0.605, -0.23), Math.atan2(c2b[1] - c2a[1], c2b[0] - c2a[0]));
      var br1a = pt(0.62, 0.115), br1b = pt(0.97, 0.08), br2a = pt(0.62, -0.09), br2b = pt(0.97, -0.065);
      addAlternatingRibbon(br1a[0], br1a[1], br1b[0], br1b[1], 0.052 * s, 0.34 * s, RED, WHITE, 0.033);
      addAlternatingRibbon(br2a[0], br2a[1], br2b[0], br2b[1], 0.052 * s, 0.34 * s, RED, WHITE, 0.033);
      var sfA = pt(0.61, 0.69), sfB = pt(0.755, 0.50);
      addAlternatingRibbon(sfA[0], sfA[1], sfB[0], sfB[1], 0.052 * s, 0.34 * s, RED, WHITE, 0.033);
      addCat(pt(0.37, -0.36), pt(0.69, -0.58), pt(0.315, -0.33), rwyYaw);
      addCat(pt(0.32, -0.59), pt(0.64, -0.73), pt(0.265, -0.56), rwyYaw);

      function addElev(uA, uB, zEdgeF, zInF) {
        var so = zEdgeF >= 0 ? 1 : -1, du = (uB - uA) * 0.14;
        addPolylineDashed([pt(uA, zEdgeF), pt(uA + du, zInF), pt(uB - du, zInF), pt(uB, zEdgeF)], 0.044 * s, 0.24 * s, 0.18 * s, YELLOW, 0.033);
        addPolylineDashed([pt(uA + 0.009, zEdgeF), pt(uA + du + 0.009, zInF + so * 0.042), pt(uB - du - 0.009, zInF + so * 0.042), pt(uB - 0.009, zEdgeF)], 0.044 * s, 0.22 * s, 0.20 * s, RED, 0.034);
      }
      addElev(0.48, 0.56, 0.78, 0.52);
      addElev(0.28, 0.36, 0.78, 0.52);
      addElev(0.14, 0.22, -0.77, -0.51);
    } else {
      var cp0 = pt(0.025, 0.01), cp1 = pt(0.635, -0.585);
      var cdx = cp1[0] - cp0[0], cdz = cp1[1] - cp0[1], clen = Math.hypot(cdx, cdz) || 1;
      var cux = cdx / clen, cuz = cdz / clen, cnSide = (stbdSign > 0) ? 1 : -1;
      var cnx = -cuz * cnSide, cnz = cux * cnSide, crw = 0.245 * halfB, cYaw = Math.atan2(cdz, cdx);

      addRibbon(cp0[0], cp0[1], cp1[0], cp1[1], crw * 2.75, TARMAC, 0.018);
      var sjT0 = pt(0.66, 0.04), sjT1 = pt(0.985, 0.04);
      addRibbon(sjT0[0], sjT0[1], sjT1[0], sjT1[1], halfB * 0.66, TARMAC, 0.018, 0.30 * s);
      addBowNumeral16(0.922, 0.980, -0.15, 0.16, 0.24 * halfB, 0.065 * s, WHITE, 0.036);
      var bEdgePA = pt(0.72, -0.36), bEdgePB = pt(0.985, -0.30), bEdgeSA = pt(0.72, 0.44), bEdgeSB = pt(0.985, 0.37);
      addRibbon(bEdgePA[0], bEdgePA[1], bEdgePB[0], bEdgePB[1], 0.042 * s, WHITE, 0.033, 0.28 * s);
      addRibbon(bEdgeSA[0], bEdgeSA[1], bEdgeSB[0], bEdgeSB[1], 0.042 * s, WHITE, 0.033, 0.28 * s);

      var t1a = pt(0.60, 0.33), t1b = pt(0.915, 0.07), jbd1 = pt(0.585, 0.34);
      var jbd1Ang = Math.atan2(t1b[1] - t1a[1], t1b[0] - t1a[0]);
      addDashedRibbon(t1a[0], t1a[1], t1b[0], t1b[1], 0.075 * s, 0.30 * s, 0.22 * s, YELLOW, 0.035);
      addRectOutline(jbd1[0], jbd1[1], 0.45 * s, 0.37 * s, jbd1Ang, 0.032 * s, CAT_RIM, 0.039);
      addFilledRect(jbd1[0], jbd1[1], 0.42 * s, 0.34 * s, jbd1Ang, JBD_PAD, 0.040);

      var t3a = pt(0.295, -0.43), t2m = pt(0.59, -0.20), t2b = pt(0.915, -0.02);
      var jbd2Ang = Math.atan2(t2b[1] - t2m[1], t2b[0] - t2m[0]);
      addPolylineDashed([t3a, t2m, t2b], 0.075 * s, 0.30 * s, 0.22 * s, YELLOW, 0.035);
      addRectOutline(t2m[0], t2m[1], 0.45 * s, 0.37 * s, jbd2Ang, 0.032 * s, CAT_RIM, 0.039);
      addFilledRect(t2m[0], t2m[1], 0.42 * s, 0.34 * s, jbd2Ang, JBD_PAD, 0.040);
      addRectOutline(t3a[0], t3a[1], 0.45 * s, 0.37 * s, cYaw, 0.032 * s, CAT_RIM, 0.039);
      addFilledRect(t3a[0], t3a[1], 0.42 * s, 0.34 * s, cYaw, JBD_PAD, 0.040);

      addDashedRibbon(cp0[0], cp0[1], cp1[0], cp1[1], 0.088 * s, 0.34 * s, 0.24 * s, WHITE, 0.034);
      addLadderRail(cp0[0] + cnx * crw, cp0[1] + cnz * crw, cp1[0] + cnx * crw, cp1[1] + cnz * crw, 0.13 * s, 0.044 * s, 0.90 * s, 0.042 * s, WHITE, 0.033, true, true);
      addLadderRail(cp0[0] - cnx * crw, cp0[1] - cnz * crw, cp1[0] - cnx * crw, cp1[1] - cnz * crw, 0.13 * s, 0.044 * s, 0.90 * s, 0.042 * s, WHITE, 0.033, true, true);

      var rOff = crw + 0.145 * s;
      addRibbon(cp0[0] + cnx * rOff, cp0[1] + cnz * rOff, cp1[0] + cnx * rOff, cp1[1] + cnz * rOff, 0.064 * s, RED, 0.033);
      addRibbon(cp0[0] - cnx * rOff, cp0[1] - cnz * rOff, cp1[0] - cnx * rOff, cp1[1] - cnz * rOff, 0.064 * s, RED, 0.033);

      var spot3 = pt(0.435, -0.41);
      addCircleRing(spot3[0], spot3[1], 0.24 * s, 0.036 * s, 24, YELLOW, 0.036);
      addRibbon(spot3[0] - 0.10 * s, spot3[1], spot3[0] + 0.10 * s, spot3[1], 0.030 * s, YELLOW, 0.036);
      addRibbon(spot3[0], spot3[1] - 0.10 * s, spot3[0], spot3[1] + 0.10 * s, 0.030 * s, YELLOW, 0.036);

      addPolylineDashed([pt(0.575, 0.78), pt(0.575, 0.24), pt(0.48, 0.03), pt(0.285, 0.13), pt(0.03, 0.48)], 0.052 * s, 0.26 * s, 0.22 * s, RED, 0.033);
      var tdSpots = [pt(0.54, 0.62), pt(0.17, 0.58), pt(0.10, 0.54)];
      for (var tdi = 0; tdi < tdSpots.length; tdi++) {
        var td = tdSpots[tdi];
        addRibbon(td[0] - 0.20 * s, td[1], td[0] + 0.20 * s, td[1], 0.028 * s, SOFT_YELLOW, 0.031);
        addRibbon(td[0], td[1] - 0.20 * s, td[0], td[1] + 0.20 * s, 0.028 * s, SOFT_YELLOW, 0.031);
      }
    }
    return new Float32Array(tarmacData);
  }

  function computeViewerParkedSpots(model, fd) {
    var bounds = model.normBounds || { min: [fd.minX, 0, -0.5], max: [fd.maxX, fd.y + 0.5, 0.5] };
    var minX = bounds.min[0], maxX = bounds.max[0];
    var L = Math.max(0.5, maxX - minX);
    var halfB = Math.max(0.15, Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2])));
    var stbdSign = (fd.islandZ >= fd.centerZ) ? 1 : -1;
    var isCRN = /^CRN/i.test(model.name || '') || !!(model.anchors && model.anchors.hasSkiJump);
    var pref = isCRN
      ? [{ u: 0.58, zF: 0.62, yaw: -0.26 }, { u: 0.21, zF: 0.58, yaw: -0.24 }, { u: 0.07, zF: 0.54, yaw: -0.20 }]
      : [{ u: 0.42, zF: 0.56, yaw: -0.26 }, { u: 0.59, zF: 0.58, yaw: -0.26 }, { u: 0.08, zF: 0.52, yaw: -0.20 }];
    return pref.map(function (pr) {
      return { x: minX + pr.u * L, z: stbdSign * pr.zF * halfB, yaw: stbdSign > 0 ? pr.yaw : -pr.yaw };
    });
  }

  ComponentRig.prototype.buildFrameData = function (model, modelHasNative, normalMode) {
    var drawItems = [];
    var lineSegs = [];
    var anchors = model.anchors;
    var deckOff = this.deckOffsetY;
    var isAir = (model.archetype === 'PROP_AIRCRAFT' || model.archetype === 'FIGHTER_JET');

    var pitchBob = isAir
      ? (this.flightBob && (this.propMode !== 'OFF' || this.afterburnerMode !== 'OFF') ? Math.sin(this.simTime * 1.9) * 0.03 : 0)
      : Math.sin(this.simTime * 1.1) * 0.012;
    var rollBob = isAir
      ? (this.flightBob && (this.propMode !== 'OFF' || this.afterburnerMode !== 'OFF') ? Math.sin(this.simTime * 1.3) * 0.12 : 0)
      : Math.cos(this.simTime * 0.85) * 0.016;

    var shipMatrix = M3.fromPosYawPitchRoll(0, this.shipDepthY, 0, this.extraYaw, this.modelPitch + pitchBob, rollBob);

    function shipPartMat(lx, ly, lz, localYaw, scale) {
      var m = M3.multiply(shipMatrix, M3.fromPosYawPitchRoll(lx, ly, lz, localYaw || 0, 0, 0));
      if (scale && scale !== 1) m = M3.multiply(m, M3.fromScale(scale, scale, scale));
      return m;
    }

    // 1. Subsurface tether + datum ring when Submerged
    if (!isAir && this.shipDepthY < -0.22) {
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

    // 2. Standalone Aircraft Features: Spinning Propellers & Afterburner Exhaust Flames
    if (isAir) {
      var props = anchors.propAnchors || [];
      if (props.length && (model.archetype === 'PROP_AIRCRAFT' || this.propMode !== 'OFF')) {
        for (var prI = 0; prI < props.length; prI++) {
          var pa = props[prI];
          var scP = pa.radius || 0.36;
          var pM = M3.multiply(shipMatrix, M3.fromTranslation(pa.x, pa.y, pa.z));
          pM = M3.multiply(pM, M3.fromRotationX(this.propAngle + prI * 0.6));
          pM = M3.multiply(pM, M3.fromScale(scP, scP, scP));
          drawItems.push({ verts: this.sharedMeshes.propeller, matrix: pM, objId: 0.78 + prI * 0.02, colorClass: 0.26 });

          if (this.propMode === 'CRUISE' || this.propMode === 'FULL') {
            var blurR = scP * 0.92;
            var segBlur = 14;
            for (var bs = 0; bs < segBlur; bs += 2) {
              var ba0 = (bs / segBlur) * Math.PI * 2 + this.propAngle;
              var ba1 = ((bs + 0.9) / segBlur) * Math.PI * 2 + this.propAngle;
              var wpA = M3.transformPoint(shipMatrix, [pa.x + 0.02, pa.y + Math.cos(ba0) * blurR, pa.z + Math.sin(ba0) * blurR]);
              var wpB = M3.transformPoint(shipMatrix, [pa.x + 0.02, pa.y + Math.cos(ba1) * blurR, pa.z + Math.sin(ba1) * blurR]);
              lineSegs.push({ a: wpA, b: wpB, col: [0.65, 0.94, 1.0, this.propMode === 'FULL' ? 0.75 : 0.45] });
            }
          }
        }
      }

      var exhausts = anchors.exhaustAnchors || [];
      if (exhausts.length && this.afterburnerMode !== 'OFF') {
        var fBase = this.afterburnerMode === 'AFTERBURNER' ? 1.35 : 0.62;
        var fLen = fBase * this.flameIntensity * (0.90 + 0.16 * Math.sin(this.simTime * 36.0));
        var fRad = this.afterburnerMode === 'AFTERBURNER' ? 0.95 : 0.60;
        for (var exI = 0; exI < exhausts.length; exI++) {
          var ea = exhausts[exI];
          var fMat = M3.multiply(shipMatrix, M3.fromTranslation(ea.x, ea.y, ea.z));
          fMat = M3.multiply(fMat, M3.fromScale(fLen, fRad, fRad));
          drawItems.push({ verts: this.sharedMeshes.flame, matrix: fMat, objId: 0.92 + exI * 0.02, colorClass: 0.85 });
        }
      }

      if (this.wingTrails && (this.propMode !== 'OFF' || this.afterburnerMode !== 'OFF')) {
        var halfSpan = anchors.hullBeam * 0.46;
        var tailX = -anchors.hullLength * 0.18;
        var tipY = anchors.hullHeight * 0.42;
        var wL0 = M3.transformPoint(shipMatrix, [tailX, tipY, -halfSpan]);
        var wL1 = M3.transformPoint(shipMatrix, [tailX - 2.6, tipY, -halfSpan]);
        var wR0 = M3.transformPoint(shipMatrix, [tailX, tipY,  halfSpan]);
        var wR1 = M3.transformPoint(shipMatrix, [tailX - 2.6, tipY,  halfSpan]);
        lineSegs.push({ a: wL0, b: wL1, col: [0.64, 0.96, 1.0, 0.50] });
        lineSegs.push({ a: wR0, b: wR1, col: [0.64, 0.96, 1.0, 0.50] });
      }

      if (model.archetype === 'PROP_AIRCRAFT') {
        this.airPhaseKey = this.propMode === 'OFF' ? 'phase_standby' : ('phase_prop_' + this.propMode.toLowerCase());
      } else {
        this.airPhaseKey = this.afterburnerMode === 'OFF' ? 'phase_standby' : ('phase_jet_' + this.afterburnerMode.toLowerCase());
      }
    }

    // 3. Ship Radar Mast + Sweep Cone (ONLY when explicitly enabled on ships!)
    if (!isAir && this.radarMode !== 'OFF' && anchors.radarAnchor) {
      var ra = anchors.radarAnchor;
      var rx = ra[0], ry = ra[1] + deckOff, rz = ra[2];
      if (!modelHasNative.radar) {
        drawItems.push({
          verts: this.sharedMeshes.radarMast,
          matrix: shipPartMat(rx, ry, rz, this.radarAngle, 0.72),
          objId: 0.72,
          colorClass: 0.26
        });
      }
      if (this.radarConeVisible) {
        var rOrigin = M3.transformPoint(shipMatrix, [rx, ry + (modelHasNative.radar ? 0.04 : 0.22), rz]);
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

    // 4. Naval Turrets (ONLY when explicitly enabled on ships!)
    if (!isAir && this.turretMode !== 'OFF') {
      var tas = anchors.turretAnchors || [];
      for (var ti = 0; ti < tas.length; ti++) {
        var ta = tas[ti];
        var sc = ta.scale || 0.9;
        var restYaw = ta.restYaw || 0;
        if (!modelHasNative.turret) {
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
          drawItems.push({ verts: bMesh, matrix: bMat, objId: 0.77 + ti * 0.03, colorClass: 0.26 });
        }

        var tOrigin = M3.transformPoint(shipMatrix, [ta.x, ta.y + deckOff + (modelHasNative.turret ? 0.08 : 0.12 * sc), ta.z]);
        var twYaw = this.turretAngle + restYaw + this.extraYaw;
        lineSegs.push({
          a: tOrigin,
          b: [tOrigin[0] + Math.cos(twYaw) * 4.8, 0.03, tOrigin[2] + Math.sin(twYaw) * 4.8],
          col: [1.0, 0.84, 0.36, modelHasNative.turret ? 0.42 : 0.56]
        });
      }
    }

    // 5. Active Projectiles & Plumes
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

    // 6. Carrier Runway Markings (depth-tested solid ribbons matching main game) & Air Wing Ops
    var deckMarkTris = null;
    if (!isAir && (model.archetype === 'CARRIER' || this.deckJetsVisible || this.airMode !== 'PARKED')) {
      var fd = {
        minX: anchors.flightDeck.minX,
        maxX: anchors.flightDeck.maxX,
        y: anchors.flightDeck.y + deckOff + 0.04,
        centerZ: anchors.flightDeck.centerZ,
        width: anchors.flightDeck.width || 0.30,
        islandZ: anchors.flightDeck.islandZ || 0.35
      };

      var dL = Math.max(0.5, fd.maxX - fd.minX);
      var dW = Math.max(0.25, fd.width);
      var portSign = fd.islandZ >= fd.centerZ ? -1 : 1;
      var stbdSign = -portSign;

      if (model.archetype === 'CARRIER') {
        if (this.cachedDeckModelRef !== model) {
          this.cachedDeckModelRef = model;
          this.cachedDeckMarkTris = buildViewerCarrierDeckMarkings(model);
        }
        deckMarkTris = this.cachedDeckMarkTris;
      }

      if (this.deckJetsVisible || this.airMode !== 'PARKED') {
        var hasRealFighter = !!this.carrierFighterSmooth;
        var fVerts = hasRealFighter
          ? (normalMode === 'FLAT' && this.carrierFighterFlat ? this.carrierFighterFlat : this.carrierFighterSmooth)
          : this.sharedMeshes.jet;
        var jetRatio = 0.078;
        var jetScale = hasRealFighter
          ? (this.carrierFighterLen ? ((anchors.hullLength * jetRatio) / this.carrierFighterLen) : this.carrierFighterScale)
          : 0.62;
        var self = this;

        var addJetFromPose = function (pose, jId) {
          var worldPos = M3.transformPoint(shipMatrix, [pose.x, pose.y, pose.z]);
          var baseJetMat = M3.fromPosYawPitchRoll(worldPos[0], worldPos[1], worldPos[2], pose.yaw + self.extraYaw, pose.pitch, pose.roll);
          var jMat = M3.multiply(baseJetMat, M3.fromScale(jetScale, jetScale, jetScale));
          drawItems.push({ verts: fVerts, matrix: jMat, objId: 0.88 + jId * 0.02, colorClass: 0.26 });

          if (pose.afterburner) {
            var flPulse = 0.22 + 0.06 * Math.sin(self.simTime * 34.0 + jId);
            if (hasRealFighter && self.carrierFighterExhausts.length) {
              for (var ex = 0; ex < self.carrierFighterExhausts.length; ex++) {
                var ep = self.carrierFighterExhausts[ex];
                var fM = M3.multiply(jMat, M3.fromTranslation(ep.x, ep.y, ep.z));
                fM = M3.multiply(fM, M3.fromScale(flPulse / jetScale, 0.14 / jetScale * 0.5, 0.14 / jetScale * 0.5));
                drawItems.push({ verts: self.sharedMeshes.flame, matrix: fM, objId: 0.94, colorClass: 0.85 });
              }
            } else {
              var fbM = M3.multiply(baseJetMat, M3.fromTranslation(-0.34, 0.02, 0));
              fbM = M3.multiply(fbM, M3.fromScale(0.28, 0.22, 0.22));
              drawItems.push({ verts: self.sharedMeshes.flame, matrix: fbM, objId: 0.94, colorClass: 0.85 });
            }
          }
          if (pose.trail) {
            var bOff = hasRealFighter ? -1.4 : -0.55;
            var zOff = hasRealFighter ? 2.1 : 0.48;
            var back1 = M3.transformPoint(jMat, [bOff, 0.2, -zOff]);
            var back2 = M3.transformPoint(jMat, [bOff, 0.2,  zOff]);
            var tail1 = M3.transformPoint(jMat, [bOff - (hasRealFighter ? 8.0 : 1.0), 0.2, -zOff]);
            var tail2 = M3.transformPoint(jMat, [bOff - (hasRealFighter ? 8.0 : 1.0), 0.2,  zOff]);
            lineSegs.push({ a: back1, b: tail1, col: [0.65, 0.96, 1.0, 0.55] });
            lineSegs.push({ a: back2, b: tail2, col: [0.65, 0.96, 1.0, 0.55] });
          }
          if (pose.wireSpark) {
            var spPos = M3.transformPoint(shipMatrix, [pose.x, fd.y + 0.06, fd.centerZ]);
            lineSegs.push({ a: [spPos[0] - 0.35, spPos[1], spPos[2] - 0.35], b: [spPos[0] + 0.35, spPos[1], spPos[2] + 0.35], col: [1, 0.72, 0.25, 0.95] });
            lineSegs.push({ a: [spPos[0] - 0.35, spPos[1], spPos[2] + 0.35], b: [spPos[0] + 0.35, spPos[1], spPos[2] - 0.35], col: [1, 0.72, 0.25, 0.95] });
          }
        };

        if (this.airMode === 'PARKED') {
          this.airPhaseKey = 'phase_parked';
          // 3 proportional jets parked cleanly on the open starboard apron bays (clear of island, runway & launch tracks)
          var parkSpots = computeViewerParkedSpots(model, fd);
          var parkY = (anchors.deckSurfaceY !== undefined ? anchors.deckSurfaceY : anchors.flightDeck.y) + deckOff + 0.04;
          for (var pk = 0; pk < parkSpots.length; pk++) {
            addJetFromPose({ x: parkSpots[pk].x, y: parkY, z: parkSpots[pk].z, yaw: parkSpots[pk].yaw, pitch: 0.02, roll: 0 }, pk);
          }
        } else if (this.airMode === 'TAKEOFF') {
          var u1 = (this.airTime % 8.5) / 8.5;
          var p1 = sampleJetTakeoff(u1, fd, fd.centerZ);
          this.airPhaseKey = p1.phase;
          addJetFromPose(p1, 0);
          if (u1 > 0.42) {
            addJetFromPose(sampleJetTakeoff((u1 - 0.42), fd, fd.centerZ), 1);
          }
        } else if (this.airMode === 'LANDING') {
          var gs0 = M3.transformPoint(shipMatrix, [fd.minX * 0.55, fd.y + 0.02, fd.centerZ]);
          var gs1 = M3.transformPoint(shipMatrix, [fd.minX - 4.0, fd.y + 1.95, fd.centerZ]);
          lineSegs.push({ a: gs0, b: gs1, col: [0.42, 1.0, 0.72, 0.62] });

          var ul1 = (this.airTime % 8.0) / 8.0;
          var pl1 = sampleJetLanding(ul1, fd, fd.centerZ);
          this.airPhaseKey = pl1.phase;
          addJetFromPose(pl1, 0);
        } else { // CYCLE
          var uc = (this.airTime % 16.0) / 16.0;
          if (uc < 0.5) {
            var pT = sampleJetTakeoff(uc * 2.0, fd, fd.centerZ);
            this.airPhaseKey = pT.phase;
            addJetFromPose(pT, 0);
          } else {
            var gsA = M3.transformPoint(shipMatrix, [fd.minX * 0.55, fd.y + 0.02, fd.centerZ]);
            var gsB = M3.transformPoint(shipMatrix, [fd.minX - 4.0, fd.y + 1.95, fd.centerZ]);
            lineSegs.push({ a: gsA, b: gsB, col: [0.42, 1.0, 0.72, 0.62] });
            var pL = sampleJetLanding((uc - 0.5) * 2.0, fd, fd.centerZ);
            this.airPhaseKey = pL.phase;
            addJetFromPose(pL, 0);
          }
        }
      } else {
        this.airPhaseKey = 'phase_standby';
      }
    } else if (!isAir) {
      this.airPhaseKey = 'phase_standby';
    }

    return {
      shipMatrix: shipMatrix,
      drawItems: drawItems,
      lineSegs: lineSegs,
      deckMarkTris: deckMarkTris,
      deckOffsetY: deckOff,
      phaseKey: this.airPhaseKey
    };
  };

  AMV.ComponentRig = ComponentRig;
})(typeof window !== 'undefined' ? window : globalThis);
