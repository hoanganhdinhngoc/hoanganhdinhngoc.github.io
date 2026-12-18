(function (root) {
  'use strict';

  var AMV = root.AMV = root.AMV || {};

  function identity() {
    var out = new Float32Array(16);
    out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
    return out;
  }

  function multiply(a, b) {
    var out = new Float32Array(16);
    for (var col = 0; col < 4; col++) {
      var b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function perspective(fovyRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovyRad * 0.5);
    var nf = 1.0 / (near - far);
    var out = new Float32Array(16);
    out[0] = f / Math.max(0.05, aspect);
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = (2 * far * near) * nf;
    return out;
  }

  function lookAt(eye, target, up) {
    var zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    var zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    var xx = up[1] * zz - up[2] * zy;
    var xy = up[2] * zx - up[0] * zz;
    var xz = up[0] * zy - up[1] * zx;
    var xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    var yx = zy * xz - zz * xy;
    var yy = zz * xx - zx * xz;
    var yz = zx * xy - zy * xx;

    var out = identity();
    out[0] = xx; out[4] = xy; out[8]  = xz; out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[1] = yx; out[5] = yy; out[9]  = yz; out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    return out;
  }

  function fromTranslation(x, y, z) {
    var out = identity();
    out[12] = x; out[13] = y; out[14] = z;
    return out;
  }

  function fromScale(sx, sy, sz) {
    var out = identity();
    out[0] = sx; out[5] = sy; out[10] = sz;
    return out;
  }

  function fromRotationX(ang) {
    var out = identity(), c = Math.cos(ang), s = Math.sin(ang);
    out[5] = c; out[6] = s;
    out[9] = -s; out[10] = c;
    return out;
  }

  function fromRotationY(ang) {
    var out = identity(), c = Math.cos(ang), s = Math.sin(ang);
    out[0] = c; out[2] = -s;
    out[8] = s; out[10] = c;
    return out;
  }

  function fromRotationZ(ang) {
    var out = identity(), c = Math.cos(ang), s = Math.sin(ang);
    out[0] = c; out[1] = s;
    out[4] = -s; out[5] = c;
    return out;
  }

  function fromTRS(t, q, s) {
    var tx = t ? t[0] : 0, ty = t ? t[1] : 0, tz = t ? t[2] : 0;
    var qx = q ? q[0] : 0, qy = q ? q[1] : 0, qz = q ? q[2] : 0, qw = q ? q[3] : 1;
    var sx = s ? s[0] : 1, sy = s ? s[1] : 1, sz = s ? s[2] : 1;

    var x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    var xx = qx * x2, xy = qx * y2, xz = qx * z2;
    var yy = qy * y2, yz = qy * z2, zz = qz * z2;
    var wx = qw * x2, wy = qw * y2, wz = qw * z2;

    var out = new Float32Array(16);
    out[0] = (1 - (yy + zz)) * sx;
    out[1] = (xy + wz) * sx;
    out[2] = (xz - wy) * sx;
    out[3] = 0;

    out[4] = (xy - wz) * sy;
    out[5] = (1 - (xx + zz)) * sy;
    out[6] = (yz + wx) * sy;
    out[7] = 0;

    out[8] = (xz + wy) * sz;
    out[9] = (yz - wx) * sz;
    out[10] = (1 - (xx + yy)) * sz;
    out[11] = 0;

    out[12] = tx;
    out[13] = ty;
    out[14] = tz;
    out[15] = 1;
    return out;
  }

  function fromPosYawPitchRoll(x, y, z, yaw, pitch, roll) {
    var m = multiply(fromTranslation(x, y, z), fromRotationY(-yaw));
    m = multiply(m, fromRotationZ(pitch || 0));
    if (roll) m = multiply(m, fromRotationX(roll));
    return m;
  }

  function transformPoint(m, p) {
    var x = p[0], y = p[1], z = p[2];
    var w = m[3] * x + m[7] * y + m[11] * z + m[15];
    var iw = (Math.abs(w) > 1e-8 && Math.abs(w - 1) > 1e-6) ? (1.0 / w) : 1.0;
    return [
      (m[0] * x + m[4] * y + m[8]  * z + m[12]) * iw,
      (m[1] * x + m[5] * y + m[9]  * z + m[13]) * iw,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) * iw
    ];
  }

  function upperDeterminant(m) {
    return (
      m[0] * (m[5] * m[10] - m[9] * m[6]) -
      m[4] * (m[1] * m[10] - m[9] * m[2]) +
      m[8] * (m[1] * m[6]  - m[5] * m[2])
    );
  }

  function transformNormal(m, n) {
    // Cofactor matrix of upper 3x3 handles non-uniform scale properly
    var c00 = m[5] * m[10] - m[9] * m[6];
    var c01 = -(m[1] * m[10] - m[9] * m[2]);
    var c02 = m[1] * m[6] - m[5] * m[2];
    var c10 = -(m[4] * m[10] - m[8] * m[6]);
    var c11 = m[0] * m[10] - m[8] * m[2];
    var c12 = -(m[0] * m[6] - m[4] * m[2]);
    var c20 = m[4] * m[9] - m[8] * m[5];
    var c21 = -(m[0] * m[9] - m[8] * m[1]);
    var c22 = m[0] * m[5] - m[4] * m[1];
    var nx = c00 * n[0] + c10 * n[1] + c20 * n[2];
    var ny = c01 * n[0] + c11 * n[1] + c21 * n[2];
    var nz = c02 * n[0] + c12 * n[1] + c22 * n[2];
    var len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  function invert(m) {
    var inv = new Float32Array(16);
    inv[0] = m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15] + m[9]*m[7]*m[14] + m[13]*m[6]*m[11] - m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14] + m[8]*m[6]*m[15] - m[8]*m[7]*m[14] - m[12]*m[6]*m[11] + m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15] - m[4]*m[11]*m[13] - m[8]*m[5]*m[15] + m[8]*m[7]*m[13] + m[12]*m[5]*m[11] - m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14] + m[4]*m[10]*m[13] + m[8]*m[5]*m[14] - m[8]*m[6]*m[13] - m[12]*m[5]*m[10] + m[12]*m[6]*m[9];

    inv[1] = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14] + m[9]*m[2]*m[15] - m[9]*m[3]*m[14] - m[13]*m[2]*m[11] + m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15] - m[0]*m[11]*m[14] - m[8]*m[2]*m[15] + m[8]*m[3]*m[14] + m[12]*m[2]*m[11] - m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15] + m[0]*m[11]*m[13] + m[8]*m[1]*m[15] - m[8]*m[3]*m[13] - m[12]*m[1]*m[11] + m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14] - m[0]*m[10]*m[13] - m[8]*m[1]*m[14] + m[8]*m[2]*m[13] + m[12]*m[1]*m[10] - m[12]*m[2]*m[9];

    inv[2] = m[1]*m[6]*m[15] - m[1]*m[7]*m[14] - m[5]*m[2]*m[15] + m[5]*m[3]*m[14] + m[13]*m[2]*m[7] - m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15] + m[0]*m[7]*m[14] + m[4]*m[2]*m[15] - m[4]*m[3]*m[14] - m[12]*m[2]*m[7] + m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15] - m[0]*m[7]*m[13] - m[4]*m[1]*m[15] + m[4]*m[3]*m[13] + m[12]*m[1]*m[7] - m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14] + m[0]*m[6]*m[13] + m[4]*m[1]*m[14] - m[4]*m[2]*m[13] - m[12]*m[1]*m[6] + m[12]*m[2]*m[5];

    inv[3] = -m[1]*m[6]*m[11] + m[1]*m[7]*m[10] + m[5]*m[2]*m[11] - m[5]*m[3]*m[10] - m[9]*m[2]*m[7] + m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11] - m[0]*m[7]*m[10] - m[4]*m[2]*m[11] + m[4]*m[3]*m[10] + m[8]*m[2]*m[7] - m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11] + m[0]*m[7]*m[9] + m[4]*m[1]*m[11] - m[4]*m[3]*m[9] - m[8]*m[1]*m[7] + m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10] - m[0]*m[6]*m[9] - m[4]*m[1]*m[10] + m[4]*m[2]*m[9] + m[8]*m[1]*m[6] - m[8]*m[2]*m[5];

    var det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
    if (Math.abs(det) < 1e-9) return null;
    det = 1.0 / det;
    for (var i = 0; i < 16; i++) inv[i] *= det;
    return inv;
  }

  function projectPoint(p, vp, width, height) {
    var x = p[0], y = p[1], z = p[2];
    var cx = vp[0] * x + vp[4] * y + vp[8]  * z + vp[12];
    var cy = vp[1] * x + vp[5] * y + vp[9]  * z + vp[13];
    var cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw <= 0.001) return null;
    return {
      x: (cx / cw * 0.5 + 0.5) * width,
      y: (0.5 - cy / cw * 0.5) * height,
      depth: cw
    };
  }

  function unprojectNDC(ndcX, ndcY, ndcZ, invVP) {
    var x = invVP[0] * ndcX + invVP[4] * ndcY + invVP[8]  * ndcZ + invVP[12];
    var y = invVP[1] * ndcX + invVP[5] * ndcY + invVP[9]  * ndcZ + invVP[13];
    var z = invVP[2] * ndcX + invVP[6] * ndcY + invVP[10] * ndcZ + invVP[14];
    var w = invVP[3] * ndcX + invVP[7] * ndcY + invVP[11] * ndcZ + invVP[15];
    if (Math.abs(w) < 1e-8) return null;
    return [x / w, y / w, z / w];
  }

  function rayPlaneY(ndcX, ndcY, invVP, planeY) {
    if (!invVP) return null;
    var pNear = unprojectNDC(ndcX, ndcY, -1, invVP);
    var pFar  = unprojectNDC(ndcX, ndcY,  1, invVP);
    if (!pNear || !pFar) return null;
    var dy = pFar[1] - pNear[1];
    if (Math.abs(dy) < 1e-6) return null;
    var t = ((planeY || 0) - pNear[1]) / dy;
    if (t < 0 || t > 1.5) return null;
    return [
      pNear[0] + (pFar[0] - pNear[0]) * t,
      planeY || 0,
      pNear[2] + (pFar[2] - pNear[2]) * t
    ];
  }

  AMV.Math3D = {
    identity: identity,
    multiply: multiply,
    perspective: perspective,
    lookAt: lookAt,
    fromTranslation: fromTranslation,
    fromScale: fromScale,
    fromRotationX: fromRotationX,
    fromRotationY: fromRotationY,
    fromRotationZ: fromRotationZ,
    fromTRS: fromTRS,
    fromPosYawPitchRoll: fromPosYawPitchRoll,
    transformPoint: transformPoint,
    transformNormal: transformNormal,
    upperDeterminant: upperDeterminant,
    invert: invert,
    projectPoint: projectPoint,
    rayPlaneY: rayPlaneY
  };
})(typeof window !== 'undefined' ? window : globalThis);
