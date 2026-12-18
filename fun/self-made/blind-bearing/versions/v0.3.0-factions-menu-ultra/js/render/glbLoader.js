(function (BB) {
  'use strict';

  // Zero-dependency glTF 2.0 Binary (.glb) parser with node hierarchy, smooth normals,
  // auto forward-axis alignment (+X bow / nose), and jet exhaust nozzle extraction.
  var COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  var TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

  function mat4Identity() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  function mat4Mul(a, b) {
    var out = new Array(16);
    for (var col = 0; col < 4; col++) {
      var b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4FromTRS(t, r, s) {
    var tx = t ? t[0] : 0, ty = t ? t[1] : 0, tz = t ? t[2] : 0;
    var qx = r ? r[0] : 0, qy = r ? r[1] : 0, qz = r ? r[2] : 0, qw = r ? r[3] : 1;
    var sx = s ? s[0] : 1, sy = s ? s[1] : 1, sz = s ? s[2] : 1;

    var x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    var xx = qx * x2, xy = qx * y2, xz = qx * z2;
    var yy = qy * y2, yz = qy * z2, zz = qz * z2;
    var wx = qw * x2, wy = qw * y2, wz = qw * z2;

    return [
      (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
      (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
      (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
      tx, ty, tz, 1
    ];
  }

  function matUpperDet(m) {
    return (
      m[0] * (m[5] * m[10] - m[9] * m[6]) -
      m[4] * (m[1] * m[10] - m[9] * m[2]) +
      m[8] * (m[1] * m[6]  - m[5] * m[2])
    );
  }

  function xformPoint(m, p) {
    return [
      m[0] * p[0] + m[4] * p[1] + m[8]  * p[2] + m[12],
      m[1] * p[0] + m[5] * p[1] + m[9]  * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]
    ];
  }

  function xformNorm(m, n) {
    var x = m[0] * n[0] + m[4] * n[1] + m[8]  * n[2];
    var y = m[1] * n[0] + m[5] * n[1] + m[9]  * n[2];
    var z = m[2] * n[0] + m[6] * n[1] + m[10] * n[2];
    var l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }

  function readAccessor(gltf, binBuffer, accIdx) {
    var acc = gltf.accessors && gltf.accessors[accIdx];
    if (!acc) return null;
    var bv = gltf.bufferViews && gltf.bufferViews[acc.bufferView];
    if (!bv) return null;

    var compCount = TYPE_COMPONENTS[acc.type] || 1;
    var compSize = COMPONENT_SIZE[acc.componentType] || 4;
    var byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    var stride = bv.byteStride || (compCount * compSize);
    var count = acc.count || 0;
    var norm = !!acc.normalized;
    var dv = new DataView(binBuffer);
    var out = new Float32Array(count * compCount);

    for (var i = 0; i < count; i++) {
      var base = byteOffset + i * stride;
      for (var c = 0; c < compCount; c++) {
        var off = base + c * compSize;
        var val = 0;
        switch (acc.componentType) {
          case 5126: val = dv.getFloat32(off, true); break;
          case 5125: val = dv.getUint32(off, true); break;
          case 5123: val = dv.getUint16(off, true); if (norm) val /= 65535; break;
          case 5122: val = dv.getInt16(off, true);  if (norm) val = Math.max(-1, val / 32767); break;
          case 5121: val = dv.getUint8(off);        if (norm) val /= 255; break;
          case 5120: val = dv.getInt8(off);         if (norm) val = Math.max(-1, val / 127); break;
        }
        out[i * compCount + c] = val;
      }
    }
    return { data: out, count: count, components: compCount };
  }

  function estimateAircraftAlignYaw(rawTris) {
    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (var i = 0; i < rawTris.length; i++) {
      var tr = rawTris[i];
      var pts = [tr.p0, tr.p1, tr.p2];
      for (var k = 0; k < 3; k++) {
        var p = pts[k];
        if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
        if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      }
    }
    var midX = (minX + maxX) * 0.5, midZ = (minZ + maxZ) * 0.5;
    var dx = Math.max(1e-5, maxX - minX), dz = Math.max(1e-5, maxZ - minZ);
    var posXMaxY = -Infinity, negXMaxY = -Infinity, posXCnt = 0, negXCnt = 0;
    var posZMaxY = -Infinity, negZMaxY = -Infinity, posZCnt = 0, negZCnt = 0;
    var total = 0;

    for (var t = 0; t < rawTris.length; t++) {
      var tr2 = rawTris[t];
      var pts2 = [tr2.p0, tr2.p1, tr2.p2];
      for (var q = 0; q < 3; q++) {
        var pt = pts2[q];
        total++;
        var nx = (pt[0] - midX) / (dx * 0.5);
        var nz = (pt[2] - midZ) / (dz * 0.5);
        if (nx > 0.35) { if (pt[1] > posXMaxY) posXMaxY = pt[1]; posXCnt++; }
        else if (nx < -0.35) { if (pt[1] > negXMaxY) negXMaxY = pt[1]; negXCnt++; }
        if (nz > 0.35) { if (pt[1] > posZMaxY) posZMaxY = pt[1]; posZCnt++; }
        else if (nz < -0.35) { if (pt[1] > negZMaxY) negZMaxY = pt[1]; negZCnt++; }
      }
    }
    var asymX = Math.abs(posXMaxY - negXMaxY) + Math.abs(posXCnt - negXCnt) / Math.max(1, total);
    var asymZ = Math.abs(posZMaxY - negZMaxY) + Math.abs(posZCnt - negZCnt) / Math.max(1, total);
    if (asymZ >= asymX) {
      return (negZMaxY >= posZMaxY) ? (-Math.PI * 0.5) : (Math.PI * 0.5);
    }
    return (posXMaxY > negXMaxY) ? Math.PI : 0;
  }

  function estimateBowSignAfterRotY90(rawTris) {
    var minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < rawTris.length; i++) {
      var pts = [rawTris[i].p0, rawTris[i].p1, rawTris[i].p2];
      for (var k = 0; k < 3; k++) {
        if (pts[k][1] < minY) minY = pts[k][1];
        if (pts[k][1] > maxY) maxY = pts[k][1];
        if (pts[k][2] < minZ) minZ = pts[k][2];
        if (pts[k][2] > maxZ) maxZ = pts[k][2];
      }
    }
    var lenZ = maxZ - minZ, hY = maxY - minY;
    var yCap = minY + hY * 0.45;
    var sumPos = 0, cntPos = 0, sumNeg = 0, cntNeg = 0;
    for (var j = 0; j < rawTris.length; j++) {
      var pts2 = [rawTris[j].p0, rawTris[j].p1, rawTris[j].p2];
      for (var q = 0; q < 3; q++) {
        if (pts2[q][1] > yCap) continue;
        var nz = (pts2[q][2] - (minZ + maxZ) * 0.5) / (lenZ * 0.5 || 1);
        if (nz > 0.62 && nz < 0.94) { sumPos += Math.abs(pts2[q][0]); cntPos++; }
        else if (nz < -0.62 && nz > -0.94) { sumNeg += Math.abs(pts2[q][0]); cntNeg++; }
      }
    }
    if (cntPos > 10 && cntNeg > 10) {
      if ((sumNeg / cntNeg) < (sumPos / cntPos) * 0.90) return -Math.PI * 0.5;
    }
    return Math.PI * 0.5;
  }

  function computeFighterExhaustAnchors(verts, minX, maxX, minY, maxY, minZ, maxZ) {
    var length = Math.max(0.05, maxX - minX);
    var height = Math.max(0.02, maxY - minY);
    var halfB  = Math.max(0.02, (maxZ - minZ) * 0.5);
    var aftCut = minX + length * 0.20;
    var yLowCut = minY + height * 0.06;
    var yHighCut = minY + height * 0.46;

    var portMinX = Infinity, portSumY = 0, portSumZ = 0, portCnt = 0;
    var stbdMinX = Infinity, stbdSumY = 0, stbdSumZ = 0, stbdCnt = 0;

    for (var i = 0; i + 7 < verts.length; i += 8) {
      var fx = verts[i], fy = verts[i + 1], fz = verts[i + 2];
      if (fx > aftCut || fy < yLowCut || fy > yHighCut) continue;
      if (fz > 0.002 && fz <= halfB * 0.14 && fx < stbdMinX) stbdMinX = fx;
      if (fz < -0.002 && fz >= -halfB * 0.14 && fx < portMinX) portMinX = fx;
    }

    var tol = length * 0.025;
    for (var j = 0; j + 7 < verts.length; j += 8) {
      var qx = verts[j], qy = verts[j + 1], qz = verts[j + 2];
      if (qy < yLowCut || qy > yHighCut) continue;
      if (qz > 0.002 && qz <= halfB * 0.14 && qx <= stbdMinX + tol) {
        stbdSumY += qy; stbdSumZ += qz; stbdCnt++;
      }
      if (qz < -0.002 && qz >= -halfB * 0.14 && qx <= portMinX + tol) {
        portSumY += qy; portSumZ += qz; portCnt++;
      }
    }

    if (stbdCnt > 0 && portCnt > 0) {
      var avgExX = Math.min(stbdMinX, portMinX) + length * 0.004;
      var avgExY = ((stbdSumY / stbdCnt) + (portSumY / portCnt)) * 0.5;
      var avgOffZ = ((stbdSumZ / stbdCnt) + Math.abs(portSumZ / portCnt)) * 0.5;
      return [
        { x: avgExX, y: avgExY, z:  avgOffZ },
        { x: avgExX, y: avgExY, z: -avgOffZ }
      ];
    }
    return [{ x: minX + length * 0.02, y: minY + height * 0.34, z: 0 }];
  }

  BB.GLBLoader = {
    customModels: {},

    parseGLB: function (arrayBuffer, opts) {
      if (!arrayBuffer || arrayBuffer.byteLength < 20) throw new Error('Invalid GLB buffer');
      var dv = new DataView(arrayBuffer);
      if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('Not a binary GLB file');
      if (dv.getUint32(4, true) !== 2) throw new Error('Unsupported glTF version');

      var offset = 12, jsonChunk = null, binChunk = null;
      var totalLen = Math.min(arrayBuffer.byteLength, dv.getUint32(8, true));
      while (offset + 8 <= totalLen) {
        var chunkLen = dv.getUint32(offset, true);
        var chunkType = dv.getUint32(offset + 4, true);
        var chunkStart = offset + 8;
        var chunkEnd = Math.min(totalLen, chunkStart + chunkLen);
        if (chunkType === 0x4E4F534A) {
          var bytes = new Uint8Array(arrayBuffer, chunkStart, chunkEnd - chunkStart);
          var text = (typeof TextDecoder !== 'undefined')
            ? new TextDecoder('utf-8').decode(bytes)
            : String.fromCharCode.apply(null, bytes);
          jsonChunk = JSON.parse(text);
        } else if (chunkType === 0x004E4942) {
          binChunk = arrayBuffer.slice(chunkStart, chunkEnd);
        }
        offset = chunkStart + chunkLen;
      }

      if (!jsonChunk || !binChunk || !jsonChunk.meshes || jsonChunk.meshes.length === 0) {
        throw new Error('GLB missing meshes or BIN chunk');
      }

      var rawTris = [];
      var minX = Infinity, minY = Infinity, minZ = Infinity;
      var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      function appendMesh(mesh, worldMat) {
        var prims = mesh.primitives || [];
        var flipWinding = matUpperDet(worldMat) < 0;
        for (var p = 0; p < prims.length; p++) {
          var prim = prims[p];
          var mode = (prim.mode !== undefined) ? prim.mode : 4;
          if (mode !== 4 && mode !== 5 && mode !== 6) continue;
          var posIdx = prim.attributes && prim.attributes.POSITION;
          if (posIdx === undefined) continue;
          var posAcc = readAccessor(jsonChunk, binChunk, posIdx);
          if (!posAcc) continue;
          var normIdx = prim.attributes && prim.attributes.NORMAL;
          var normAcc = (normIdx !== undefined) ? readAccessor(jsonChunk, binChunk, normIdx) : null;
          var idxAcc = (prim.indices !== undefined) ? readAccessor(jsonChunk, binChunk, prim.indices) : null;

          var rawIdx = [];
          if (idxAcc) {
            for (var i = 0; i < idxAcc.data.length; i++) rawIdx.push(idxAcc.data[i]);
          } else {
            for (var j = 0; j < posAcc.count; j++) rawIdx.push(j);
          }

          var triIndices = [];
          if (mode === 4) {
            for (var k = 0; k + 2 < rawIdx.length; k += 3) triIndices.push(rawIdx[k], rawIdx[k + 1], rawIdx[k + 2]);
          } else if (mode === 5) {
            for (var s = 0; s + 2 < rawIdx.length; s++) {
              if (s % 2 === 0) triIndices.push(rawIdx[s], rawIdx[s + 1], rawIdx[s + 2]);
              else triIndices.push(rawIdx[s + 1], rawIdx[s], rawIdx[s + 2]);
            }
          } else if (mode === 6) {
            for (var f = 1; f + 1 < rawIdx.length; f++) triIndices.push(rawIdx[0], rawIdx[f], rawIdx[f + 1]);
          }

          var pData = posAcc.data;
          var nData = normAcc ? normAcc.data : null;
          for (var t = 0; t + 2 < triIndices.length; t += 3) {
            var i0 = triIndices[t];
            var i1 = triIndices[flipWinding ? (t + 2) : (t + 1)];
            var i2 = triIndices[flipWinding ? (t + 1) : (t + 2)];

            var p0 = xformPoint(worldMat, [pData[i0 * 3], pData[i0 * 3 + 1], pData[i0 * 3 + 2]]);
            var p1 = xformPoint(worldMat, [pData[i1 * 3], pData[i1 * 3 + 1], pData[i1 * 3 + 2]]);
            var p2 = xformPoint(worldMat, [pData[i2 * 3], pData[i2 * 3 + 1], pData[i2 * 3 + 2]]);

            var n0 = nData ? xformNorm(worldMat, [nData[i0 * 3], nData[i0 * 3 + 1], nData[i0 * 3 + 2]]) : null;
            var n1 = nData ? xformNorm(worldMat, [nData[i1 * 3], nData[i1 * 3 + 1], nData[i1 * 3 + 2]]) : null;
            var n2 = nData ? xformNorm(worldMat, [nData[i2 * 3], nData[i2 * 3 + 1], nData[i2 * 3 + 2]]) : null;

            rawTris.push({ p0: p0, p1: p1, p2: p2, n0: n0, n1: n1, n2: n2 });
            var pts = [p0, p1, p2];
            for (var q = 0; q < 3; q++) {
              if (pts[q][0] < minX) minX = pts[q][0];
              if (pts[q][1] < minY) minY = pts[q][1];
              if (pts[q][2] < minZ) minZ = pts[q][2];
              if (pts[q][0] > maxX) maxX = pts[q][0];
              if (pts[q][1] > maxY) maxY = pts[q][1];
              if (pts[q][2] > maxZ) maxZ = pts[q][2];
            }
          }
        }
      }

      var nodes = jsonChunk.nodes || [];
      var scenes = jsonChunk.scenes || [];
      var meshes = jsonChunk.meshes || [];
      if (nodes.length) {
        var visited = {};
        var traverse = function (nodeIdx, parentMat) {
          if (visited[nodeIdx]) return;
          visited[nodeIdx] = true;
          var node = nodes[nodeIdx];
          if (!node) return;
          var local = (node.matrix && node.matrix.length === 16)
            ? node.matrix
            : mat4FromTRS(node.translation, node.rotation, node.scale);
          var world = mat4Mul(parentMat, local);
          if (node.mesh !== undefined && meshes[node.mesh]) appendMesh(meshes[node.mesh], world);
          var kids = node.children || [];
          for (var c = 0; c < kids.length; c++) traverse(kids[c], world);
        };
        var activeScene = scenes[jsonChunk.scene || 0];
        var rootList = (activeScene && activeScene.nodes) ? activeScene.nodes.slice() : [];
        if (!rootList.length) {
          var hasParent = {};
          for (var ni = 0; ni < nodes.length; ni++) {
            var ch = nodes[ni].children || [];
            for (var ci = 0; ci < ch.length; ci++) hasParent[ch[ci]] = true;
          }
          for (var r = 0; r < nodes.length; r++) if (!hasParent[r]) rootList.push(r);
        }
        for (var ri = 0; ri < rootList.length; ri++) traverse(rootList[ri], mat4Identity());
      } else {
        var ident = mat4Identity();
        for (var mi = 0; mi < meshes.length; mi++) appendMesh(meshes[mi], ident);
      }

      if (rawTris.length === 0) throw new Error('GLB contained no triangle primitives');

      var dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
      var targetSize = (opts && opts.targetSize) || 2.4;
      var matBank = (opts && opts.matBank !== undefined) ? opts.matBank : 0.15;
      var accent = (opts && opts.accent !== undefined) ? opts.accent : 0.85;
      var useXZSpan = !!(opts && (opts.isAircraft || opts.normalizeXZ));
      var maxSpan = useXZSpan ? Math.max(dx, dz, 1e-5) : Math.max(dx, dy, dz, 1e-5);
      var scale = targetSize / maxSpan;
      var cx = (minX + maxX) * 0.5;
      var cz = (minZ + maxZ) * 0.5;

      var autoAlignYaw = 0;
      if (opts && opts.isAircraft) autoAlignYaw = estimateAircraftAlignYaw(rawTris);
      else if (opts && opts.autoAlignForwardX && dz > dx * 1.15) autoAlignYaw = estimateBowSignAfterRotY90(rawTris);

      var alignCos = Math.cos(-autoAlignYaw), alignSin = Math.sin(-autoAlignYaw);

      function toNormPt(p) {
        var rx = (p[0] - cx) * scale;
        var ry = (p[1] - minY) * scale;
        var rz = (p[2] - cz) * scale;
        if (autoAlignYaw !== 0) {
          var tx = rx * alignCos + rz * alignSin;
          var tz = -rx * alignSin + rz * alignCos;
          rx = tx; rz = tz;
        }
        return [rx, ry, rz];
      }

      function rotNormVec(n) {
        if (autoAlignYaw === 0) return n;
        return [n[0] * alignCos + n[2] * alignSin, n[1], -n[0] * alignSin + n[2] * alignCos];
      }

      var triCount = rawTris.length;
      var out = new Float32Array(triCount * 3 * 8);
      var nMinX = Infinity, nMinY = Infinity, nMinZ = Infinity;
      var nMaxX = -Infinity, nMaxY = -Infinity, nMaxZ = -Infinity;

      for (var ti = 0; ti < triCount; ti++) {
        var tr = rawTris[ti];
        var b0 = toNormPt(tr.p0), b1 = toNormPt(tr.p1), b2 = toNormPt(tr.p2);
        var ux = b1[0] - b0[0], uy = b1[1] - b0[1], uz = b1[2] - b0[2];
        var vx = b2[0] - b0[0], vy = b2[1] - b0[1], vz = b2[2] - b0[2];
        var fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
        var nlen = Math.hypot(fx, fy, fz) || 1;
        fx /= nlen; fy /= nlen; fz /= nlen;

        var sn0 = tr.n0 ? rotNormVec(tr.n0) : [fx, fy, fz];
        var sn1 = tr.n1 ? rotNormVec(tr.n1) : [fx, fy, fz];
        var sn2 = tr.n2 ? rotNormVec(tr.n2) : [fx, fy, fz];

        var triPts = [b0, b1, b2];
        var triNorms = [sn0, sn1, sn2];
        for (var v = 0; v < 3; v++) {
          var pt = triPts[v], nm = triNorms[v];
          if (pt[0] < nMinX) nMinX = pt[0]; if (pt[1] < nMinY) nMinY = pt[1]; if (pt[2] < nMinZ) nMinZ = pt[2];
          if (pt[0] > nMaxX) nMaxX = pt[0]; if (pt[1] > nMaxY) nMaxY = pt[1]; if (pt[2] > nMaxZ) nMaxZ = pt[2];
          var base = (ti * 3 + v) * 8;
          out[base]     = pt[0]; out[base + 1] = pt[1]; out[base + 2] = pt[2];
          out[base + 3] = nm[0]; out[base + 4] = nm[1]; out[base + 5] = nm[2];
          out[base + 6] = matBank; out[base + 7] = accent;
        }
      }

      var exhaustAnchors = (opts && opts.isAircraft)
        ? computeFighterExhaustAnchors(out, nMinX, nMaxX, nMinY, nMaxY, nMinZ, nMaxZ)
        : [];

      return {
        vertices: out,
        triangleCount: triCount,
        bounds: { min: [nMinX, nMinY, nMinZ], max: [nMaxX, nMaxY, nMaxZ] },
        autoAlignYaw: autoAlignYaw,
        exhaustAnchors: exhaustAnchors
      };
    }
  };
})(typeof window !== 'undefined' ? (window.BB = window.BB || {}) : (globalThis.BB = globalThis.BB || {}));
