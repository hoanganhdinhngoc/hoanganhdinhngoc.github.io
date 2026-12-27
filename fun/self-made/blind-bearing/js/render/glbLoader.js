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

      var rawNodes = [];
      var allRawTris = [];
      var minX = Infinity, minY = Infinity, minZ = Infinity;
      var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      function classifyNodeRole(name, isAircraft) {
        if (isAircraft) return 'HULL';
        var n = String(name || '').toLowerCase();
        if (/radar|dish|mast|antenna|scanner|array/.test(n)) return 'RADAR';
        if (/turret|cannon|gun|battery|ciws/.test(n)) return 'TURRET';
        return 'HULL';
      }

      function materialStyleFromGLTF(prim, fallbackBank, fallbackAccent) {
        var bank = fallbackBank;
        var accent = fallbackAccent;
        if (prim.material !== undefined && jsonChunk.materials && jsonChunk.materials[prim.material]) {
          var mat = jsonChunk.materials[prim.material];
          var pbr = mat.pbrMetallicRoughness || {};
          var bc = pbr.baseColorFactor;
          if (bc && bc.length >= 3) {
            var r = bc[0], g = bc[1], b = bc[2];
            var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            accent = Math.max(0.60, Math.min(1.0, 0.62 + lum * 0.38));
            if (r > b * 1.25 && r > 0.24) bank = 0.58;
            else if (lum > 0.72) bank = 0.06;
            else if (lum < 0.22) bank = 0.22;
          }
          if (mat.emissiveFactor && (mat.emissiveFactor[0] + mat.emissiveFactor[1] + mat.emissiveFactor[2]) > 0.4) {
            bank = 0.85;
            accent = 1.0;
          }
        }
        return { bank: bank, accent: accent };
      }

      var defaultBank = (opts && opts.matBank !== undefined) ? opts.matBank : 0.14;
      var defaultAccent = (opts && opts.accent !== undefined) ? opts.accent : 0.92;
      var isAircraftOpt = !!(opts && opts.isAircraft);

      function extractMeshTris(mesh, worldMat) {
        var prims = mesh.primitives || [];
        var flipWinding = matUpperDet(worldMat) < 0;
        var nodeTris = [];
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
          var mStyle = materialStyleFromGLTF(prim, defaultBank, defaultAccent);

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

            var triObj = { p0: p0, p1: p1, p2: p2, n0: n0, n1: n1, n2: n2, bank: mStyle.bank, accent: mStyle.accent };
            nodeTris.push(triObj);
            allRawTris.push(triObj);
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
        return nodeTris;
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
          if (node.mesh !== undefined && meshes[node.mesh]) {
            var nTris = extractMeshTris(meshes[node.mesh], world);
            if (nTris.length) {
              var nName = node.name || meshes[node.mesh].name || ('Part_' + rawNodes.length);
              var bbPivotWorld = (node.extras && Array.isArray(node.extras.bbPivot) && node.extras.bbPivot.length === 3)
                ? xformPoint(world, node.extras.bbPivot)
                : null;
              rawNodes.push({
                name: nName,
                role: classifyNodeRole(nName, isAircraftOpt),
                tris: nTris,
                worldOrigin: xformPoint(world, [0, 0, 0]),
                bbPivotWorld: bbPivotWorld,
                hasNodeOrigin: !!(node.translation || node.matrix || bbPivotWorld),
                extras: node.extras || null
              });
            }
          }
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
        for (var mi = 0; mi < meshes.length; mi++) {
          var mTris = extractMeshTris(meshes[mi], ident);
          if (mTris.length) {
            var mName = meshes[mi].name || ('Mesh_' + mi);
            rawNodes.push({
              name: mName,
              role: classifyNodeRole(mName, isAircraftOpt),
              tris: mTris,
              worldOrigin: [0, 0, 0],
              hasNodeOrigin: false,
              extras: null
            });
          }
        }
      }

      if (allRawTris.length === 0) throw new Error('GLB contained no triangle primitives');

      var dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
      var targetSize = (opts && opts.targetSize) || 2.4;
      var useXZSpan = !!(opts && (opts.isAircraft || opts.normalizeXZ));
      var maxSpan = useXZSpan ? Math.max(dx, dz, 1e-5) : Math.max(dx, dy, dz, 1e-5);
      var scale = targetSize / maxSpan;
      var cx = (minX + maxX) * 0.5;
      var cz = (minZ + maxZ) * 0.5;
      var baseY = (opts && opts.centerY) ? ((minY + maxY) * 0.5) : minY;

      var autoAlignYaw = 0;
      if (opts && opts.isAircraft) autoAlignYaw = estimateAircraftAlignYaw(allRawTris);
      else if (opts && opts.autoAlignForwardX && dz > dx * 1.15) autoAlignYaw = estimateBowSignAfterRotY90(allRawTris);

      var alignCos = Math.cos(-autoAlignYaw), alignSin = Math.sin(-autoAlignYaw);

      function toNormPt(p) {
        var rx = (p[0] - cx) * scale;
        var ry = (p[1] - baseY) * scale;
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

      function packTrisToFloat32(tris, originOffset) {
        var ox = originOffset ? originOffset[0] : 0;
        var oy = originOffset ? originOffset[1] : 0;
        var oz = originOffset ? originOffset[2] : 0;
        var arr = new Float32Array(tris.length * 3 * 8);
        for (var ti = 0; ti < tris.length; ti++) {
          var tr = tris[ti];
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
            var base = (ti * 3 + v) * 8;
            arr[base]     = pt[0] - ox; arr[base + 1] = pt[1] - oy; arr[base + 2] = pt[2] - oz;
            arr[base + 3] = nm[0];      arr[base + 4] = nm[1];      arr[base + 5] = nm[2];
            arr[base + 6] = tr.bank;    arr[base + 7] = tr.accent;
          }
        }
        return arr;
      }

      // Compute normalized bounds across all triangles
      var nMinX = Infinity, nMinY = Infinity, nMinZ = Infinity;
      var nMaxX = -Infinity, nMaxY = -Infinity, nMaxZ = -Infinity;
      var out = packTrisToFloat32(allRawTris, null);
      for (var bi = 0; bi + 7 < out.length; bi += 8) {
        var px = out[bi], py = out[bi + 1], pz = out[bi + 2];
        if (px < nMinX) nMinX = px; if (py < nMinY) nMinY = py; if (pz < nMinZ) nMinZ = pz;
        if (px > nMaxX) nMaxX = px; if (py > nMaxY) nMaxY = py; if (pz > nMaxZ) nMaxZ = pz;
      }
      var nSpanX = Math.max(1e-4, nMaxX - nMinX);

      // Separate articulated HULL, TURRET, and RADAR nodes preserving exact local pivots & restYaw
      var hullTris = [];
      var turrets = [];
      var radars = [];
      var secCount = (opts && opts.sectionCount > 1) ? Math.floor(opts.sectionCount) : 1;
      var secBuckets = [];
      for (var sb = 0; sb < secCount; sb++) secBuckets.push([]);

      for (var rn = 0; rn < rawNodes.length; rn++) {
        var nd = rawNodes[rn];
        if (nd.role === 'TURRET' || nd.role === 'RADAR') {
          var pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity, pMinZ = Infinity, pMaxZ = -Infinity;
          for (var kt = 0; kt < nd.tris.length; kt++) {
            var kPts = [nd.tris[kt].p0, nd.tris[kt].p1, nd.tris[kt].p2];
            for (var kp = 0; kp < 3; kp++) {
              if (kPts[kp][0] < pMinX) pMinX = kPts[kp][0];
              if (kPts[kp][0] > pMaxX) pMaxX = kPts[kp][0];
              if (kPts[kp][1] < pMinY) pMinY = kPts[kp][1];
              if (kPts[kp][1] > pMaxY) pMaxY = kPts[kp][1];
              if (kPts[kp][2] < pMinZ) pMinZ = kPts[kp][2];
              if (kPts[kp][2] > pMaxZ) pMaxZ = kPts[kp][2];
            }
          }
          var bcX = (pMinX + pMaxX) * 0.5;
          var bcZ = (pMinZ + pMaxZ) * 0.5;
          var partMaxDim = Math.max(pMaxX - pMinX, pMaxY - pMinY, pMaxZ - pMinZ, 0.02);
          var pivCand = nd.bbPivotWorld || (nd.hasNodeOrigin ? nd.worldOrigin : null);
          var pivRaw;
          if (pivCand && Math.hypot(pivCand[0] - bcX, pivCand[1] - pMinY, pivCand[2] - bcZ) <= partMaxDim * 1.65) {
            pivRaw = pivCand;
          } else {
            pivRaw = [bcX, pMinY, bcZ];
          }
          var pivNorm = toNormPt(pivRaw);
          var fracBow = Math.max(0, Math.min(0.999, (nMaxX - pivNorm[0]) / nSpanX));
          var pSecIdx = Math.floor(fracBow * secCount);
          var partVerts = packTrisToFloat32(nd.tris, pivNorm);
          if (nd.role === 'TURRET') {
            turrets.push({
              name: nd.name,
              vertices: partVerts,
              pivot: pivNorm,
              restYaw: (nd.extras && typeof nd.extras.bbRestYaw === 'number') ? nd.extras.bbRestYaw : 0,
              barrels: (nd.extras && nd.extras.bbBarrels) || 1,
              secIdx: pSecIdx
            });
          } else {
            radars.push({
              name: nd.name,
              vertices: partVerts,
              pivot: pivNorm,
              secIdx: pSecIdx
            });
          }
        } else {
          for (var ht = 0; ht < nd.tris.length; ht++) {
            var htr = nd.tris[ht];
            hullTris.push(htr);
            var cRaw = [
              (htr.p0[0] + htr.p1[0] + htr.p2[0]) / 3,
              (htr.p0[1] + htr.p1[1] + htr.p2[1]) / 3,
              (htr.p0[2] + htr.p1[2] + htr.p2[2]) / 3
            ];
            var cNorm = toNormPt(cRaw);
            var hFrac = Math.max(0, Math.min(0.999, (nMaxX - cNorm[0]) / nSpanX));
            secBuckets[Math.floor(hFrac * secCount)].push(htr);
          }
        }
      }

      var hullVertices = hullTris.length ? packTrisToFloat32(hullTris, null) : out;
      var sectionVertices = secBuckets.map(function (b) {
        return b.length ? packTrisToFloat32(b, null) : new Float32Array(0);
      });

      // Normalize optional gltf.extras.bbShipMeta into model space
      var rawMeta = (jsonChunk.extras && jsonChunk.extras.bbShipMeta) || null;
      var shipMeta = null;
      var isCarrierOpt = !!(opts && opts.isCarrier);
      if (rawMeta || isCarrierOpt) {
        shipMeta = {};
        if (rawMeta && rawMeta.flightDeck) {
          var fd = rawMeta.flightDeck;
          var fdMin = toNormPt([fd.minX, fd.y, fd.centerZ]);
          var fdMax = toNormPt([fd.maxX, fd.y, fd.centerZ]);
          shipMeta.flightDeck = {
            minX: Math.min(fdMin[0], fdMax[0]),
            maxX: Math.max(fdMin[0], fdMax[0]),
            y: fdMin[1],
            centerZ: fdMin[2],
            width: Math.abs((fd.width || 0.3) * scale),
            islandZ: toNormPt([0, fd.y, fd.islandZ || 0.16])[2]
          };
        }
        if (rawMeta && rawMeta.carrierFighterRatio) shipMeta.carrierFighterRatio = rawMeta.carrierFighterRatio;
        if (rawMeta && Array.isArray(rawMeta.exhaustAnchors)) {
          shipMeta.exhaustAnchors = rawMeta.exhaustAnchors.map(function (ea) {
            var ep = toNormPt([ea.x, ea.y, ea.z]);
            return { x: ep[0], y: ep[1], z: ep[2] };
          });
        }
        if (rawMeta && Array.isArray(rawMeta.missileAnchors)) {
          shipMeta.missileAnchors = rawMeta.missileAnchors.map(function (ma) {
            var mp = toNormPt([ma.x, ma.y, ma.z]);
            return { x: mp[0], y: mp[1], z: mp[2] };
          });
        }
        if (rawMeta && Array.isArray(rawMeta.torpedoAnchors)) {
          shipMeta.torpedoAnchors = rawMeta.torpedoAnchors.map(function (ta) {
            var tp = toNormPt([ta.x, ta.y, ta.z]);
            return { x: tp[0], y: tp[1], z: tp[2], dir: ta.dir || 0 };
          });
        }

        // Synthesize flightDeck for future custom carrier .glb files lacking bbShipMeta
        if (isCarrierOpt && !shipMeta.flightDeck) {
          var upYs = [];
          var yLo = nMinY + (nMaxY - nMinY) * 0.25;
          var yHi = nMinY + (nMaxY - nMinY) * 0.68;
          for (var sv = 0; sv < out.length; sv += 8) {
            if (out[sv + 4] > 0.78 && out[sv + 1] >= yLo && out[sv + 1] <= yHi) upYs.push(out[sv + 1]);
          }
          upYs.sort(function (a, b) { return a - b; });
          var synthY = upYs.length ? upYs[Math.floor(upYs.length * 0.5)] : (nMinY + (nMaxY - nMinY) * 0.44);
          var zSum = 0, zCnt = 0;
          for (var sv2 = 0; sv2 < out.length; sv2 += 8) {
            if (out[sv2 + 1] > synthY + 0.55) { zSum += out[sv2 + 2]; zCnt++; }
          }
          var spanX = Math.max(1e-4, nMaxX - nMinX);
          var spanZ = Math.max(1e-4, nMaxZ - nMinZ);
          shipMeta.flightDeck = {
            minX: nMinX + spanX * 0.06,
            maxX: nMaxX - spanX * 0.06,
            y: synthY,
            centerZ: (nMinZ + nMaxZ) * 0.5,
            width: spanZ * 0.65,
            islandZ: zCnt ? (zSum / zCnt) : (nMaxZ * 0.55)
          };
        }

        if (isCarrierOpt || shipMeta.flightDeck) {
          var cfd = shipMeta.flightDeck;
          if (!shipMeta.carrierFighterRatio) shipMeta.carrierFighterRatio = 0.078;
          var hullSpanX = Math.max(1e-4, nMaxX - nMinX);
          var sc18 = hullSpanX / 18.0;
          var numBins = 32;
          var pMinX = nMinX;
          var pMaxX = nMaxX;
          var pSpan = hullSpanX;
          var bi;

          // 1. Detect islandBox FIRST using scale-proportional height threshold so it works at any normalization scale
          var islandSign = cfd.islandZ >= cfd.centerZ ? 1 : -1;
          var islXBins = [];
          for (bi = 0; bi < numBins; bi++) {
            islXBins.push({ minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, count: 0 });
          }
          var islHeightThresh = cfd.y + Math.max(0.18, hullSpanX * 0.03);
          for (var wi0 = 0; wi0 < out.length; wi0 += 8) {
            var ix = out[wi0], iy = out[wi0 + 1], iz = out[wi0 + 2];
            if (iy > islHeightThresh && ((iz - cfd.centerZ) * islandSign > cfd.width * 0.16) && ix < nMaxX - hullSpanX * 0.06) {
              var ixb = Math.floor(((ix - pMinX) / pSpan) * numBins);
              if (ixb >= 0 && ixb < numBins) {
                var ibin = islXBins[ixb];
                if (ix < ibin.minX) ibin.minX = ix; if (ix > ibin.maxX) ibin.maxX = ix;
                if (iz < ibin.minZ) ibin.minZ = iz; if (iz > ibin.maxZ) ibin.maxZ = iz;
                ibin.count++;
              }
            }
          }
          // Keep only the densest contiguous island cluster (ignores thin distant masts/antennas)
          var peakIdx = -1, peakCnt = 0;
          for (bi = 0; bi < numBins; bi++) {
            if (islXBins[bi].count > peakCnt) { peakCnt = islXBins[bi].count; peakIdx = bi; }
          }
          var iMinX = Infinity, iMaxX = -Infinity, iMinZ = Infinity, iMaxZ = -Infinity, iCnt = 0;
          if (peakIdx >= 0 && peakCnt > 0) {
            var thresh = Math.max(20, peakCnt * 0.08);
            var loB = peakIdx, hiB = peakIdx;
            while (loB > 0 && islXBins[loB - 1].count >= thresh) loB--;
            while (hiB < numBins - 1 && islXBins[hiB + 1].count >= thresh) hiB++;
            for (bi = loB; bi <= hiB; bi++) {
              var cb = islXBins[bi];
              if (cb.count <= 0) continue;
              if (cb.minX < iMinX) iMinX = cb.minX; if (cb.maxX > iMaxX) iMaxX = cb.maxX;
              if (cb.minZ < iMinZ) iMinZ = cb.minZ; if (cb.maxZ > iMaxZ) iMaxZ = cb.maxZ;
              iCnt += cb.count;
            }
          }
          var islandBox = iCnt > 0 ? { minX: iMinX, maxX: iMaxX, minZ: iMinZ, maxZ: iMaxZ } : null;
          var padIX = 0.25 * sc18, padIZ = 0.15 * sc18;

          // 2. Compute clean 32-bin median deckProfileY strictly OUTSIDE islandBox (nMinX .. nMaxX)
          var binYs = [];
          for (bi = 0; bi < numBins; bi++) binYs.push([]);
          var centerBand = Math.max(0.85 * sc18, cfd.width * 0.34);
          var yFloor = cfd.y - 0.35 * sc18;
          var yCeil = cfd.y + hullSpanX * 0.055;
          for (var tiD = 0; tiD < out.length; tiD += 24) {
            var nyAvg = (out[tiD + 4] + out[tiD + 12] + out[tiD + 20]) / 3;
            if (nyAvg <= 0.68) continue;
            var tx0 = out[tiD], tx1 = out[tiD + 8], tx2 = out[tiD + 16];
            var ty0 = out[tiD + 1], ty1 = out[tiD + 9], ty2 = out[tiD + 17];
            var tz0 = out[tiD + 2], tz1 = out[tiD + 10], tz2 = out[tiD + 18];
            var txAvg = (tx0 + tx1 + tx2) / 3;
            var tyAvg = (ty0 + ty1 + ty2) / 3;
            var tzAvg = (tz0 + tz1 + tz2) / 3;
            if (Math.abs(tzAvg - cfd.centerZ) >= centerBand) continue;
            if (tyAvg < yFloor || tyAvg > yCeil) continue;
            if (islandBox && txAvg >= islandBox.minX - padIX && txAvg <= islandBox.maxX + padIX &&
                tzAvg >= islandBox.minZ - padIZ && tzAvg <= islandBox.maxZ + padIZ) continue;
            var tMinX = Math.min(tx0, tx1, tx2), tMaxX = Math.max(tx0, tx1, tx2);
            var b0 = Math.max(0, Math.floor(((tMinX - pMinX) / pSpan) * numBins));
            var b1 = Math.min(numBins - 1, Math.floor(((tMaxX - pMinX) / pSpan) * numBins));
            for (var bk = b0; bk <= b1; bk++) {
              binYs[bk].push(tyAvg);
            }
          }
          var rawProf = [];
          for (bi = 0; bi < numBins; bi++) {
            var arrY = binYs[bi];
            if (arrY.length > 0) {
              arrY.sort(function (a, b) { return a - b; });
              rawProf.push(arrY[Math.floor(arrY.length * 0.5)]);
            } else {
              rawProf.push(null);
            }
          }
          // Linearly interpolate any empty bins between populated neighbors
          var deckProfileY = [];
          for (bi = 0; bi < numBins; bi++) {
            var pyVal = rawProf[bi];
            if (pyVal === null) {
              var lIdx = -1, rIdx = -1;
              for (var bl = bi - 1; bl >= 0; bl--) { if (rawProf[bl] !== null) { lIdx = bl; break; } }
              for (var br = bi + 1; br < numBins; br++) { if (rawProf[br] !== null) { rIdx = br; break; } }
              if (lIdx >= 0 && rIdx >= 0) {
                var fracLR = (bi - lIdx) / (rIdx - lIdx);
                pyVal = rawProf[lIdx] + (rawProf[rIdx] - rawProf[lIdx]) * fracLR;
              } else if (lIdx >= 0) {
                pyVal = rawProf[lIdx];
              } else if (rIdx >= 0) {
                pyVal = rawProf[rIdx];
              } else {
                pyVal = cfd.y - 0.04 * sc18;
              }
            }
            deckProfileY.push({ x: pMinX + ((bi + 0.5) / numBins) * pSpan, y: pyVal });
          }

          var midBins = deckProfileY.slice(4, 21).map(function (pt) { return pt.y; }).sort(function (a, b) { return a - b; });
          var deckSurfaceY = midBins.length ? midBins[Math.floor(midBins.length * 0.5)] : (cfd.y - 0.04 * sc18);
          var bowTipY = Math.max(deckProfileY[numBins - 1].y, deckProfileY[numBins - 2].y);
          var hasSkiJump = (bowTipY - deckSurfaceY) > hullSpanX * 0.008;

          // Keep flat-deck carriers strictly level; on ski-jump carriers clamp minor seam dips to deckSurfaceY
          if (!hasSkiJump) {
            for (bi = 0; bi < numBins; bi++) {
              deckProfileY[bi].y = deckSurfaceY;
            }
          } else {
            for (bi = 0; bi < numBins; bi++) {
              if (deckProfileY[bi].y < deckSurfaceY) deckProfileY[bi].y = deckSurfaceY;
              if (bi > 0 && bi > Math.floor(numBins * 0.70) && deckProfileY[bi].y < deckProfileY[bi - 1].y) {
                deckProfileY[bi].y = deckProfileY[bi - 1].y;
              }
            }
          }

          // 3. Compute 32-bin deckWidthByX excluding islandBox
          var deckWidths = [];
          for (bi = 0; bi < numBins; bi++) deckWidths.push({ minZ: Infinity, maxZ: -Infinity, count: 0 });
          for (var wi = 0; wi < out.length; wi += 8) {
            var wx = out[wi], wy = out[wi + 1], wz = out[wi + 2], wny = out[wi + 4];
            if (wny <= 0.70) continue;
            var xb = Math.floor(((wx - pMinX) / pSpan) * numBins);
            if (xb < 0 || xb >= numBins) continue;
            var binRefY = deckProfileY[xb].y;
            if (Math.abs(wy - binRefY) >= 0.35 * sc18) continue;
            if (islandBox && wx >= islandBox.minX - padIX && wx <= islandBox.maxX + padIX &&
                (wz - cfd.centerZ) * islandSign >= (islandBox.minZ - cfd.centerZ) * islandSign - padIZ) continue;
            if (wz < deckWidths[xb].minZ) deckWidths[xb].minZ = wz;
            if (wz > deckWidths[xb].maxZ) deckWidths[xb].maxZ = wz;
            deckWidths[xb].count++;
          }

          shipMeta.deckProfileY = deckProfileY;
          shipMeta.deckSurfaceY = deckSurfaceY;
          shipMeta.hasSkiJump = hasSkiJump;
          shipMeta.islandBox = islandBox;
          shipMeta.deckWidthByX = deckWidths.map(function (dw, idx) {
            return {
              x: pMinX + ((idx + 0.5) / numBins) * pSpan,
              minZ: dw.count > 0 ? dw.minZ : (cfd.centerZ - cfd.width * 0.5),
              maxZ: dw.count > 0 ? dw.maxZ : (cfd.centerZ + cfd.width * 0.5),
              count: dw.count
            };
          });
        }
      }

      // Exact 5-ray upward-surface sampler so fire/smoke bases ALWAYS sit flush on real hull/superstructure steel (never floating on thin masts!)
      function sampleSurfacePoint(vertArr, ax, az, footR, yMaxCap) {
        if (!vertArr || vertArr.length < 24) return { ok: false };
        var offsets = [
          [0, 0],
          [footR, footR], [footR, -footR],
          [-footR, footR], [-footR, -footR]
        ];
        var best = [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity];
        var maxCap = (yMaxCap !== undefined) ? yMaxCap : Infinity;
        for (var ti = 0; ti + 23 < vertArr.length; ti += 24) {
          var nyAvg = (vertArr[ti + 4] + vertArr[ti + 12] + vertArr[ti + 20]) / 3;
          if (nyAvg < 0.28) continue;
          var x0 = vertArr[ti],      y0 = vertArr[ti + 1],  z0 = vertArr[ti + 2];
          var x1 = vertArr[ti + 8],  y1 = vertArr[ti + 9],  z1 = vertArr[ti + 10];
          var x2 = vertArr[ti + 16], y2 = vertArr[ti + 17], z2 = vertArr[ti + 18];
          var denom = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
          if (Math.abs(denom) < 0.0004) continue;
          var invD = 1.0 / denom;
          var tMinX = Math.min(x0, x1, x2), tMaxX = Math.max(x0, x1, x2);
          var tMinZ = Math.min(z0, z1, z2), tMaxZ = Math.max(z0, z1, z2);
          if (tMaxX < ax - footR || tMinX > ax + footR || tMaxZ < az - footR || tMinZ > az + footR) continue;
          for (var ri = 0; ri < 5; ri++) {
            var qx = ax + offsets[ri][0];
            var qz = az + offsets[ri][1];
            if (qx < tMinX || qx > tMaxX || qz < tMinZ || qz > tMaxZ) continue;
            var w0 = ((z1 - z2) * (qx - x2) + (x2 - x1) * (qz - z2)) * invD;
            var w1 = ((z2 - z0) * (qx - x2) + (x0 - x2) * (qz - z2)) * invD;
            var w2 = 1.0 - w0 - w1;
            if (w0 >= -0.001 && w1 >= -0.001 && w2 >= -0.001) {
              var hy = w0 * y0 + w1 * y1 + w2 * y2;
              if (hy <= maxCap && hy > best[ri]) best[ri] = hy;
            }
          }
        }
        var centerY = best[0];
        if (!Number.isFinite(centerY)) return { ok: false };
        var nearHits = [];
        for (var hi = 0; hi < 5; hi++) {
          if (Number.isFinite(best[hi]) && Math.abs(best[hi] - centerY) <= 0.45) {
            nearHits.push(best[hi]);
          }
        }
        if (nearHits.length < 3) return { ok: false };
        nearHits.sort(function (a, b) { return a - b; });
        var medY = nearHits[Math.floor(nearHits.length * 0.5)];
        return { ok: true, y: Math.min(centerY, medY) - 0.04 };
      }

      // Compute grounded surface-checked fireSlots (4 per ship) + sectionTopYs
      var nSpanZ = Math.max(1e-4, nMaxZ - nMinZ);
      var midX = (nMinX + nMaxX) * 0.5;
      var fireSlots = [];
      var sectionTopYs = [];
      function percentileY(arr, frac) {
        if (!arr.length) return 0.5;
        return arr[Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * frac)))];
      }
      function interpDeckProfile(xVal, fallbackY) {
        var cProf = shipMeta && shipMeta.deckProfileY;
        if (!cProf || cProf.length < 2) return fallbackY;
        if (xVal <= cProf[0].x) return cProf[0].y;
        if (xVal >= cProf[cProf.length - 1].x) return cProf[cProf.length - 1].y;
        for (var cp = 0; cp < cProf.length - 1; cp++) {
          if (xVal >= cProf[cp].x && xVal <= cProf[cp + 1].x) {
            var sp = Math.max(1e-5, cProf[cp + 1].x - cProf[cp].x);
            return cProf[cp].y + (cProf[cp + 1].y - cProf[cp].y) * ((xVal - cProf[cp].x) / sp);
          }
        }
        return fallbackY;
      }

      if (isCarrierOpt && shipMeta && shipMeta.deckProfileY && shipMeta.deckProfileY.length >= 2) {
        var cBase = (shipMeta.deckSurfaceY !== undefined) ? shipMeta.deckSurfaceY : (nMaxY * 0.42);
        var cfdS = shipMeta.flightDeck || { centerZ: 0, width: nSpanZ * 0.65, islandZ: nMaxZ * 0.5 };
        var islSignS = cfdS.islandZ >= cfdS.centerZ ? 1 : -1;
        var islBoxS = shipMeta.islandBox;
        var islMidX = islBoxS ? ((islBoxS.minX + islBoxS.maxX) * 0.5) : midX;
        var slot0Z = islBoxS
          ? (islBoxS.minZ > cfdS.centerZ ? islBoxS.minZ - cfdS.width * 0.22 : (islBoxS.maxZ < cfdS.centerZ ? islBoxS.maxZ + cfdS.width * 0.22 : cfdS.centerZ - islSignS * cfdS.width * 0.24))
          : (cfdS.centerZ - islSignS * cfdS.width * 0.20);
        var cvCoords = [
          [islMidX, slot0Z],
          [midX + nSpanX * 0.26, cfdS.centerZ - islSignS * cfdS.width * 0.08],
          [midX - nSpanX * 0.26, cfdS.centerZ - islSignS * cfdS.width * 0.06],
          [midX - nSpanX * 0.06, cfdS.centerZ - islSignS * cfdS.width * 0.28]
        ];
        for (var cfi = 0; cfi < cvCoords.length; cfi++) {
          var cxF = Math.max(nMinX + nSpanX * 0.12, Math.min(nMaxX - nSpanX * 0.12, cvCoords[cfi][0]));
          var czF = Math.max(nMinZ + nSpanZ * 0.16, Math.min(nMaxZ - nSpanZ * 0.16, cvCoords[cfi][1]));
          fireSlots.push({ x: cxF, y: interpDeckProfile(cxF, cBase) - 0.04, z: czF });
        }
        for (var csk = 0; csk < secCount; csk++) {
          var sxCenter = nMaxX - ((csk + 0.5) / secCount) * nSpanX;
          sectionTopYs.push(interpDeckProfile(sxCenter, cBase) - 0.04);
        }
      } else if (opts && opts.centerY) {
        var subXs = [0.06, 0.26, -0.24, -0.08];
        var subFoot = Math.max(0.08, nSpanZ * 0.18);
        for (var sfi = 0; sfi < 4; sfi++) {
          var sxf = midX + subXs[sfi] * nSpanX;
          var sHit = sampleSurfacePoint(hullVertices, sxf, 0, subFoot, nMaxY + 0.05);
          fireSlots.push({ x: sxf, y: sHit.ok ? sHit.y : Math.max(0.06, nMaxY * 0.55), z: 0 });
        }
        for (var ssk = 0; ssk < secCount; ssk++) {
          var ssv = sectionVertices[ssk];
          var sys = [];
          if (ssv && ssv.length) {
            for (var si0 = 1; si0 < ssv.length; si0 += 8) sys.push(ssv[si0]);
          }
          sys.sort(function (a, b) { return a - b; });
          var sCtrX = nMaxX - ((ssk + 0.5) / secCount) * nSpanX;
          var sCtrHit = sampleSurfacePoint(hullVertices, sCtrX, 0, subFoot, nMaxY + 0.05);
          sectionTopYs.push(sCtrHit.ok ? sCtrHit.y : (sys.length ? Math.max(0.06, percentileY(sys, 0.75)) : 0.14));
        }
      } else if (!(opts && opts.isAircraft)) {
        var allHullYs = [];
        for (var hyi = 1; hyi < hullVertices.length; hyi += 8) allHullYs.push(hullVertices[hyi]);
        allHullYs.sort(function (a, b) { return a - b; });
        var baseDeckY = allHullYs.length ? Math.max(0.18, percentileY(allHullYs, 0.55)) : Math.max(0.25, nMaxY * 0.35);
        var ySuperCap = baseDeckY + (nMaxY - baseDeckY) * 0.48;
        var footR = Math.max(0.08, Math.min(0.28, nSpanZ * 0.10));

        function scanZone(xLo, xHi, zAbsMax, minDistFrom, preferHigh) {
          var bestPt = null;
          var bestScore = -Infinity;
          var nxSteps = 7, nzSteps = 5;
          for (var ix = 0; ix < nxSteps; ix++) {
            var qx = xLo + (ix / (nxSteps - 1)) * (xHi - xLo);
            for (var iz = 0; iz < nzSteps; iz++) {
              var qz = (nzSteps === 1) ? 0 : (-zAbsMax + (iz / (nzSteps - 1)) * 2.0 * zAbsMax);
              if (minDistFrom) {
                var tooClose = false;
                for (var md = 0; md < minDistFrom.length; md++) {
                  if (Math.hypot(qx - minDistFrom[md].x, qz - minDistFrom[md].z) < minDistFrom[md].d) {
                    tooClose = true;
                    break;
                  }
                }
                if (tooClose) continue;
              }
              var res = sampleSurfacePoint(hullVertices, qx, qz, footR, ySuperCap);
              if (!res.ok) continue;
              var centerBias = 1.0 - (Math.abs(qz) / Math.max(0.01, zAbsMax));
              var score = preferHigh ? (res.y + centerBias * 0.12) : (res.y * 0.65 + centerBias * 0.35);
              if (score > bestScore) {
                bestScore = score;
                bestPt = { x: qx, y: res.y, z: qz };
              }
            }
          }
          return bestPt;
        }

        var slot0 = scanZone(midX - 0.14 * nSpanX, midX + 0.22 * nSpanX, 0.22 * nSpanZ, null, true);
        if (!slot0) {
          var r0 = sampleSurfacePoint(hullVertices, midX + 0.04 * nSpanX, 0, footR, ySuperCap);
          slot0 = { x: midX + 0.04 * nSpanX, y: r0.ok ? r0.y : (baseDeckY - 0.04), z: 0 };
        }
        var spMin = 0.14 * nSpanX;
        var slot1 = scanZone(midX + 0.16 * nSpanX, midX + 0.34 * nSpanX, 0.18 * nSpanZ, [{ x: slot0.x, z: slot0.z, d: spMin }], false);
        if (!slot1) {
          var r1 = sampleSurfacePoint(hullVertices, midX + 0.25 * nSpanX, 0, footR, ySuperCap);
          slot1 = { x: midX + 0.25 * nSpanX, y: r1.ok ? r1.y : (baseDeckY - 0.04), z: 0 };
        }
        var slot2 = scanZone(midX - 0.34 * nSpanX, midX - 0.10 * nSpanX, 0.20 * nSpanZ, [{ x: slot0.x, z: slot0.z, d: spMin }], false);
        if (!slot2) {
          var r2 = sampleSurfacePoint(hullVertices, midX - 0.22 * nSpanX, 0, footR, ySuperCap);
          slot2 = { x: midX - 0.22 * nSpanX, y: r2.ok ? r2.y : (baseDeckY - 0.04), z: 0 };
        }
        var slot3 = scanZone(midX - 0.12 * nSpanX, midX + 0.12 * nSpanX, 0.26 * nSpanZ, [{ x: slot0.x, z: slot0.z, d: 0.12 * nSpanX }], true);
        if (!slot3) {
          var fbX3 = midX - 0.08 * nSpanX;
          var r3 = sampleSurfacePoint(hullVertices, fbX3, 0, footR, ySuperCap);
          slot3 = { x: fbX3, y: r3.ok ? r3.y : (baseDeckY - 0.04), z: 0 };
        }
        fireSlots.push(slot0, slot1, slot2, slot3);

        for (var wsk = 0; wsk < secCount; wsk++) {
          var sX = nMaxX - ((wsk + 0.5) / secCount) * nSpanX;
          var secHit = sampleSurfacePoint(hullVertices, sX, 0, footR, ySuperCap);
          sectionTopYs.push(secHit.ok ? secHit.y : Math.max(0.14, baseDeckY - 0.04));
        }
      }

      // Build jagged torn midship split halves (bowHalfVertices / sternHalfVertices) for realistic sinking breakup
      var splitX = midX;
      var bowHalfVertices = null;
      var sternHalfVertices = null;
      if (!(opts && opts.isAircraft) && hullTris.length > 0) {
        var jagAmp = nSpanX * 0.052;
        function jaggedSplitX(y, z) {
          return splitX + (Math.sin(z * 5.7 + y * 3.1) * 0.52 + Math.cos(y * 7.3 - z * 4.2) * 0.34 + Math.sin((y + z) * 11.4) * 0.14) * jagAmp;
        }
        var bowHalfTris = [];
        var sternHalfTris = [];
        for (var jti = 0; jti < hullTris.length; jti++) {
          var jtr = hullTris[jti];
          var jRaw = [
            (jtr.p0[0] + jtr.p1[0] + jtr.p2[0]) / 3,
            (jtr.p0[1] + jtr.p1[1] + jtr.p2[1]) / 3,
            (jtr.p0[2] + jtr.p1[2] + jtr.p2[2]) / 3
          ];
          var jNorm = toNormPt(jRaw);
          if (jNorm[0] >= jaggedSplitX(jNorm[1], jNorm[2])) bowHalfTris.push(jtr);
          else sternHalfTris.push(jtr);
        }
        // Measure midship cross-section near splitX
        var csYs = [], csMinZ = Infinity, csMaxZ = -Infinity;
        var nearBand = nSpanX * 0.14;
        for (var cvi = 0; cvi + 7 < hullVertices.length; cvi += 8) {
          var cvx = hullVertices[cvi], cvy = hullVertices[cvi + 1], cvz = hullVertices[cvi + 2];
          if (Math.abs(cvx - splitX) <= nearBand) {
            csYs.push(cvy);
            if (cvz < csMinZ) csMinZ = cvz;
            if (cvz > csMaxZ) csMaxZ = cvz;
          }
        }
        if (!csYs.length || !Number.isFinite(csMinZ)) {
          csMinZ = nMinZ * 0.85;
          csMaxZ = nMaxZ * 0.85;
        }
        csYs.sort(function (a, b) { return a - b; });
        var csMinY = Math.max(nMinY, 0.0);
        var rawDeckY = csYs.length ? percentileY(csYs, 0.75) : (nMinY + (nMaxY - nMinY) * 0.50);
        var csDeckY = Math.max(csMinY + 0.35, Math.min(nMinY + (nMaxY - nMinY) * 0.65, rawDeckY));
        var bankHull = (opts && opts.matBank !== undefined) ? opts.matBank : 0.08;

        var bowBody = packTrisToFloat32(bowHalfTris, null);
        var sternBody = packTrisToFloat32(sternHalfTris, null);
        var bowCap = buildJaggedFractureCap(1, splitX, csMinY, csDeckY, csMinZ, csMaxZ, jagAmp, bankHull);
        var sternCap = buildJaggedFractureCap(-1, splitX, csMinY, csDeckY, csMinZ, csMaxZ, jagAmp, bankHull);
        bowHalfVertices = new Float32Array(bowBody.length + bowCap.length);
        bowHalfVertices.set(bowBody, 0);
        bowHalfVertices.set(bowCap, bowBody.length);
        sternHalfVertices = new Float32Array(sternBody.length + sternCap.length);
        sternHalfVertices.set(sternBody, 0);
        sternHalfVertices.set(sternCap, sternBody.length);
      }

      var exhaustAnchors = (shipMeta && shipMeta.exhaustAnchors && shipMeta.exhaustAnchors.length)
        ? shipMeta.exhaustAnchors
        : ((opts && opts.isAircraft) ? computeFighterExhaustAnchors(out, nMinX, nMaxX, nMinY, nMaxY, nMinZ, nMaxZ) : []);

      return {
        vertices: out,
        hullVertices: hullVertices,
        sectionVertices: sectionVertices,
        sectionTopYs: sectionTopYs,
        fireSlots: fireSlots,
        splitX: splitX,
        bowHalfVertices: bowHalfVertices,
        sternHalfVertices: sternHalfVertices,
        turrets: turrets,
        radars: radars,
        shipMeta: shipMeta,
        triangleCount: allRawTris.length,
        bounds: { min: [nMinX, nMinY, nMinZ], max: [nMaxX, nMaxY, nMaxZ] },
        autoAlignYaw: autoAlignYaw,
        exhaustAnchors: exhaustAnchors
      };
    },

    buildJaggedFractureCap: buildJaggedFractureCap
  };

  function buildJaggedFractureCap(signDir, splitX, minY, deckY, minZ, maxZ, jagAmp, bankCode) {
    var cols = 6, rows = 5;
    var h = Math.max(0.25, deckY - minY);
    var w = Math.max(0.25, maxZ - minZ);
    var midZ = (minZ + maxZ) * 0.5;
    var bk = (bankCode !== undefined) ? bankCode : 0.08;
    var tris = [];

    function jagX(y, z) {
      return splitX + (Math.sin(z * 5.7 + y * 3.1) * 0.52 + Math.cos(y * 7.3 - z * 4.2) * 0.34 + Math.sin((y + z) * 11.4) * 0.14) * jagAmp;
    }
    function roughBump(iy, iz) {
      return Math.sin(iy * 4.13 + iz * 7.91) * 0.58 + Math.cos(iy * 9.37 - iz * 3.17) * 0.42;
    }
    function pushFlatTri(a, b, c, acc) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var nx = uy * vz - uz * vy;
      var ny = uz * vx - ux * vz;
      var nz = ux * vy - uy * vx;
      var nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      tris.push(
        a[0], a[1], a[2], nx, ny, nz, bk, acc,
        b[0], b[1], b[2], nx, ny, nz, bk, acc,
        c[0], c[1], c[2], nx, ny, nz, bk, acc
      );
    }
    function pushDoubleSided(a, b, c, acc) {
      pushFlatTri(a, b, c, acc);
      pushFlatTri(a, c, b, acc * 0.92);
    }

    // 1. Subdivided 6x5 rough crumpled steel bulkhead with realistic hull V-taper near keel
    var grid = [];
    for (var ry = 0; ry <= rows; ry++) {
      var vyF = ry / rows;
      var y = minY + vyF * h;
      var taper = 0.56 + 0.44 * Math.sqrt(vyF);
      var rowPts = [];
      for (var cz = 0; cz <= cols; cz++) {
        var vzF = cz / cols;
        var zBase = minZ + vzF * w;
        var z = midZ + (zBase - midZ) * taper;
        var bump = roughBump(ry + (signDir > 0 ? 0.3 : 1.9), cz + (signDir > 0 ? 0.7 : 2.3)) * jagAmp * 0.90;
        var x = jagX(y, z) + bump;
        rowPts.push([x, y, z]);
      }
      grid.push(rowPts);
    }
    for (var ry2 = 0; ry2 < rows; ry2++) {
      for (var cz2 = 0; cz2 < cols; cz2++) {
        var p00 = grid[ry2][cz2];
        var p10 = grid[ry2][cz2 + 1];
        var p01 = grid[ry2 + 1][cz2];
        var p11 = grid[ry2 + 1][cz2 + 1];
        var accVal = 0.52 + 0.24 * Math.abs(roughBump(ry2 * 1.7, cz2 * 2.1));
        if (signDir > 0) {
          pushDoubleSided(p00, p01, p11, accVal);
          pushDoubleSided(p00, p11, p10, accVal * 0.95);
        } else {
          pushDoubleSided(p00, p11, p01, accVal);
          pushDoubleSided(p00, p10, p11, accVal * 0.95);
        }
      }
    }

    // 2. 14 large jagged ripped hull-plate teeth / angular steel shards jutting out along deck, sides & interior
    var numTeeth = 14;
    for (var ti = 0; ti < numTeeth; ti++) {
      var hashT = Math.abs(Math.sin(ti * 12.9898 + (signDir > 0 ? 1.7 : 5.3)) * 43758.5453) % 1;
      var hashT2 = Math.abs(Math.sin(ti * 78.233 + (signDir > 0 ? 3.1 : 8.7)) * 12345.6789) % 1;
      var baseA, baseB, bendY, bendZ;
      if (ti < 5) {
        // Torn deck plate shards jutting along top deck edge
        var zF0 = ti / 5;
        var zF1 = Math.min(1, zF0 + 0.14 + hashT * 0.08);
        var zA = minZ + zF0 * w;
        var zB = minZ + zF1 * w;
        baseA = [jagX(deckY, zA), deckY, zA];
        baseB = [jagX(deckY, zB), deckY, zB];
        bendY = (hashT2 - 0.35) * h * 0.24;
        bendZ = (hashT - 0.5) * w * 0.08;
      } else if (ti < 9) {
        // Starboard/port hull-plate ripping teeth
        var sideS = (ti % 2 === 0) ? 1 : -1;
        var yF0 = 0.12 + ((ti - 5) / 4) * 0.72;
        var yF1 = Math.min(0.98, yF0 + 0.18 + hashT * 0.12);
        var yA = minY + yF0 * h, yB = minY + yF1 * h;
        var tA = 0.56 + 0.44 * Math.sqrt(yF0), tB = 0.56 + 0.44 * Math.sqrt(yF1);
        var zSA = midZ + sideS * (w * 0.5) * tA;
        var zSB = midZ + sideS * (w * 0.5) * tB;
        baseA = [jagX(yA, zSA), yA, zSA];
        baseB = [jagX(yB, zSB), yB, zSB];
        bendY = (hashT - 0.5) * h * 0.18;
        bendZ = sideS * (0.04 + hashT2 * 0.14) * w;
      } else {
        // Interior jagged steel bulkhead ribs poking diagonally across the fracture face
        var rIdx = ti - 9;
        var ryF = 0.20 + (rIdx / 5) * 0.62;
        var rzF = 0.18 + ((rIdx * 0.37 + hashT * 0.25) % 0.64);
        var yR = minY + ryF * h;
        var tR = 0.56 + 0.44 * Math.sqrt(ryF);
        var zR = midZ + (minZ + rzF * w - midZ) * tR;
        var span = 0.12 + hashT2 * 0.12;
        baseA = [jagX(yR, zR), yR, zR - w * span * 0.5];
        baseB = [jagX(yR + h * 0.16, zR), yR + h * 0.16, zR + w * span * 0.5];
        bendY = (hashT - 0.5) * h * 0.20;
        bendZ = (hashT2 - 0.5) * w * 0.12;
      }
      var toothLen = jagAmp * (1.25 + hashT * 1.50);
      var tip = [
        (baseA[0] + baseB[0]) * 0.5 - signDir * toothLen,
        (baseA[1] + baseB[1]) * 0.5 + bendY,
        (baseA[2] + baseB[2]) * 0.5 + bendZ
      ];
      var tAcc = 0.56 + hashT2 * 0.22;
      pushDoubleSided(baseA, baseB, tip, tAcc);
    }

    return new Float32Array(tris);
  }
})(typeof window !== 'undefined' ? (window.BB = window.BB || {}) : (globalThis.BB = globalThis.BB || {}));
