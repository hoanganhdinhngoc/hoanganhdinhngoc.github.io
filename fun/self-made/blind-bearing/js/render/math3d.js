(function (BB) {
  'use strict';

  BB.Math3D = {
    mat4Create: function () {
      var m = new Float32Array(16);
      m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
      return m;
    },

    mat4Perspective: function (fovyRad, aspect, near, far) {
      var f = 1.0 / Math.tan(fovyRad / 2);
      var nf = 1 / (near - far);
      var out = new Float32Array(16);
      out[0] = f / (aspect || 1);
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },

    mat4LookAt: function (eye, center, up) {
      var ex = eye[0], ey = eye[1], ez = eye[2];
      var cx = center[0], cy = center[1], cz = center[2];
      var ux = up[0], uy = up[1], uz = up[2];

      var zx = ex - cx, zy = ey - cy, zz = ez - cz;
      var len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      var xx = uy * zz - uz * zy;
      var xy = uz * zx - ux * zz;
      var xz = ux * zy - uy * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      var yx = zy * xz - zz * xy;
      var yy = zz * xx - zx * xz;
      var yz = zx * xy - zy * xx;

      var out = new Float32Array(16);
      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * ex + xy * ey + xz * ez);
      out[13] = -(yx * ex + yy * ey + yz * ez);
      out[14] = -(zx * ex + zy * ey + zz * ez);
      out[15] = 1;
      return out;
    },

    mat4Multiply: function (a, b) {
      var out = new Float32Array(16);
      for (var c = 0; c < 4; c++) {
        var b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return out;
    },

    // +X nose rotates smoothly to (cos(yaw), 0, sin(yaw)) in XZ plane
    mat4FromTransform: function (tx, ty, tz, yawRad, rollRad, scale) {
      var s = scale !== undefined ? scale : 1.0;
      var cy = Math.cos(yawRad || 0);
      var sy = Math.sin(yawRad || 0);
      var cr = Math.cos(rollRad || 0);
      var sr = Math.sin(rollRad || 0);
      var out = new Float32Array(16);
      out[0] = cy * s;         out[1] = 0;        out[2] = sy * s;          out[3] = 0;
      out[4] = -sy * sr * s;   out[5] = cr * s;   out[6] = cy * sr * s;     out[7] = 0;
      out[8] = -sy * cr * s;   out[9] = -sr * s;  out[10] = cy * cr * s;    out[11] = 0;
      out[12] = tx;            out[13] = ty;      out[14] = tz;             out[15] = 1;
      return out;
    },

    // +X nose rotates by yaw around Y, pitch nose-up around Z, and roll bank around X
    mat4FromPosYawPitchRoll: function (tx, ty, tz, yawRad, pitchRad, rollRad, scale) {
      var s = scale !== undefined ? scale : 1.0;
      var cy = Math.cos(yawRad || 0), sy = Math.sin(yawRad || 0);
      var cp = Math.cos(pitchRad || 0), sp = Math.sin(pitchRad || 0);
      var cr = Math.cos(rollRad || 0), sr = Math.sin(rollRad || 0);
      // Order: R_y(-yaw) * R_z(pitch) * R_x(roll) * scale
      var m00 = cy * cp * s;
      var m10 = sp * s;
      var m20 = sy * cp * s;

      var ux = -cy * sp * cr + -sy * (-sr);
      var uy = cp * cr;
      var uz = -sy * sp * cr + cy * (-sr);

      var vx = -cy * sp * sr + (-sy) * cr;
      var vy = cp * sr;
      var vz = -sy * sp * sr + cy * cr;

      var out = new Float32Array(16);
      out[0] = m00;    out[1] = m10;    out[2] = m20;    out[3] = 0;
      out[4] = ux * s; out[5] = uy * s; out[6] = uz * s; out[7] = 0;
      out[8] = vx * s; out[9] = vy * s; out[10] = vz * s; out[11] = 0;
      out[12] = tx;    out[13] = ty;    out[14] = tz;    out[15] = 1;
      return out;
    },

    // Local Y rotation (e.g., turret slew relative to hull), compatible with parent matrix
    mat4RotateY: function (yawRad) {
      var c = Math.cos(yawRad || 0);
      var s = Math.sin(yawRad || 0);
      var out = new Float32Array(16);
      out[0] = c;  out[2] = s;
      out[5] = 1;
      out[8] = -s; out[10] = c;
      out[15] = 1;
      return out;
    },

    mat4Translate: function (m, x, y, z) {
      var out = new Float32Array(m);
      out[12] = m[0] * x + m[4] * y + m[8]  * z + m[12];
      out[13] = m[1] * x + m[5] * y + m[9]  * z + m[13];
      out[14] = m[2] * x + m[6] * y + m[10] * z + m[14];
      out[15] = m[3] * x + m[7] * y + m[11] * z + m[15];
      return out;
    },

    mat4Invert: function (m) {
      var a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
      var a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      var a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
      var a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

      var b00 = a00 * a11 - a01 * a10;
      var b01 = a00 * a12 - a02 * a10;
      var b02 = a00 * a13 - a03 * a10;
      var b03 = a01 * a12 - a02 * a11;
      var b04 = a01 * a13 - a03 * a11;
      var b05 = a02 * a13 - a03 * a12;
      var b06 = a20 * a31 - a21 * a30;
      var b07 = a20 * a32 - a22 * a30;
      var b08 = a20 * a33 - a23 * a30;
      var b09 = a21 * a32 - a22 * a31;
      var b10 = a21 * a33 - a23 * a31;
      var b11 = a22 * a33 - a23 * a32;

      var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;

      var out = new Float32Array(16);
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },

    transformVec4: function (m, v) {
      var x = v[0], y = v[1], z = v[2], w = v[3];
      return [
        m[0] * x + m[4] * y + m[8]  * z + m[12] * w,
        m[1] * x + m[5] * y + m[9]  * z + m[13] * w,
        m[2] * x + m[6] * y + m[10] * z + m[14] * w,
        m[3] * x + m[7] * y + m[11] * z + m[15] * w
      ];
    },

    projectPoint: function (worldPos, vpMatrix, width, height) {
      var clip = BB.Math3D.transformVec4(vpMatrix, [worldPos[0], worldPos[1], worldPos[2], 1.0]);
      if (clip[3] <= 0.001) return null;
      var ndcX = clip[0] / clip[3];
      var ndcY = clip[1] / clip[3];
      var ndcZ = clip[2] / clip[3];
      if (ndcZ < -1 || ndcZ > 1) return null;
      return {
        x: (ndcX * 0.5 + 0.5) * width,
        y: (1.0 - (ndcY * 0.5 + 0.5)) * height,
        z: ndcZ
      };
    },

    unprojectRay: function (ndcX, ndcY, invVP) {
      var nearPt = BB.Math3D.transformVec4(invVP, [ndcX, ndcY, -1.0, 1.0]);
      var farPt  = BB.Math3D.transformVec4(invVP, [ndcX, ndcY,  1.0, 1.0]);
      if (Math.abs(nearPt[3]) < 1e-6 || Math.abs(farPt[3]) < 1e-6) return null;
      var ox = nearPt[0] / nearPt[3], oy = nearPt[1] / nearPt[3], oz = nearPt[2] / nearPt[3];
      var fx = farPt[0]  / farPt[3],  fy = farPt[1]  / farPt[3],  fz = farPt[2]  / farPt[3];
      var dx = fx - ox, dy = fy - oy, dz = fz - oz;
      var len = Math.hypot(dx, dy, dz) || 1;
      return {
        origin: [ox, oy, oz],
        dir: [dx / len, dy / len, dz / len]
      };
    },

    smoothstep: function (edge0, edge1, x) {
      var t = BB.clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0.0, 1.0);
      return t * t * (3.0 - 2.0 * t);
    },

    // Shared C2-smooth trajectory sampler used identically by live 3D projectiles, hover arcs & enemy trajectory playback
    sampleTrajectoryPoint: function (kind, x1, z1, x2, z2, s) {
      var t = BB.clamp(s, 0.0, 1.0);
      var x = x1 + (x2 - x1) * t;
      var z = z1 + (z2 - z1) * t;
      var dTot = Math.hypot(x2 - x1, z2 - z1);
      var subY = (BB.SUBSURFACE_Y !== undefined ? BB.SUBSURFACE_Y : -2.2);
      var y = 0.25;

      if (kind === 'TORPEDO') {
        y = subY + 0.30;
      } else if (kind === 'MISSILE') {
        // Smooth boost -> gentle mid-course arch -> smooth terminal bunt (zero sharp bends)
        var climb = BB.Math3D.smoothstep(0.0, 0.22, t);
        var dive = BB.Math3D.smoothstep(0.76, 1.0, t);
        var cruiseH = BB.clamp(dTot * 0.055, 4.2, 13.5);
        var arch = Math.sin(t * Math.PI) * 1.6;
        y = 0.36 + (cruiseH * climb + arch) * (1.0 - dive) + 0.14 * dive;
      } else if (kind === 'ROCKET') {
        // High mortar-like ASW parabola smoothly plunging into water at terminal entry
        var rPeak = BB.clamp(dTot * 0.14, 3.0, 9.5);
        var rArc = 0.36 + 4.0 * rPeak * t * (1.0 - t);
        var plunge = BB.Math3D.smoothstep(0.80, 1.0, t);
        y = rArc * (1.0 - plunge) + (subY + 0.50) * plunge;
      } else if (kind === 'AIR_STRIKE' || kind === 'AIR_CAP') {
        var aClimb = BB.Math3D.smoothstep(0.0, 0.18, t);
        var aDive = BB.Math3D.smoothstep(0.82, 1.0, t);
        y = 0.45 + 4.6 * aClimb * (1.0 - aDive * 0.12);
      } else {
        // Exact smooth naval artillery / mortar parabola
        var peakH = BB.clamp(dTot * 0.16, 2.4, 14.5);
        y = 0.36 + 4.0 * peakH * t * (1.0 - t);
      }
      return [x, y, z];
    }
  };
})(window.BB = window.BB || {});
