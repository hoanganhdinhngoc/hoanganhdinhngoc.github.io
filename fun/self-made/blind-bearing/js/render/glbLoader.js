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

      // Compute per-section superstructure elevation so fires sit naturally higher on bridge/superstructure sections
      var sectionTopYs = [];
      function percentileY(arr, frac) {
        if (!arr.length) return 0.5;
        return arr[Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * frac)))];
      }
      if (isCarrierOpt && shipMeta && shipMeta.deckProfileY && shipMeta.deckProfileY.length >= 2) {
        var cProf = shipMeta.deckProfileY;
        var cBase = (shipMeta.deckSurfaceY !== undefined) ? shipMeta.deckSurfaceY : (nMaxY * 0.42);
        for (var csk = 0; csk < secCount; csk++) {
          var sxCenter = nMaxX - ((csk + 0.5) / secCount) * nSpanX;
          var syVal = cBase;
          if (sxCenter <= cProf[0].x) syVal = cProf[0].y;
          else if (sxCenter >= cProf[cProf.length - 1].x) syVal = cProf[cProf.length - 1].y;
          else {
            for (var cp = 0; cp < cProf.length - 1; cp++) {
              if (sxCenter >= cProf[cp].x && sxCenter <= cProf[cp + 1].x) {
                var sp = Math.max(1e-5, cProf[cp + 1].x - cProf[cp].x);
                syVal = cProf[cp].y + (cProf[cp + 1].y - cProf[cp].y) * ((sxCenter - cProf[cp].x) / sp);
                break;
              }
            }
          }
          sectionTopYs.push(syVal);
        }
      } else if (opts && opts.centerY) {
        for (var ssk = 0; ssk < secCount; ssk++) {
          var ssv = sectionVertices[ssk];
          var sys = [];
          if (ssv && ssv.length) {
            for (var si0 = 1; si0 < ssv.length; si0 += 8) sys.push(ssv[si0]);
          }
          sys.sort(function (a, b) { return a - b; });
          sectionTopYs.push(sys.length ? Math.max(0.08, percentileY(sys, 0.80)) : 0.16);
        }
      } else {
        var bandHalfZ = Math.max(0.25, (nMaxZ - nMinZ) * 0.44);
        var secP55s = [], secP70s = [], secP88s = [];
        for (var wsk = 0; wsk < secCount; wsk++) {
          var wsv = sectionVertices[wsk];
          var bandYs = [], allYs = [];
          if (wsv && wsv.length) {
            for (var wi2 = 0; wi2 < wsv.length; wi2 += 8) {
              var wy2 = wsv[wi2 + 1], wz2 = wsv[wi2 + 2];
              allYs.push(wy2);
              if (Math.abs(wz2) <= bandHalfZ) bandYs.push(wy2);
            }
          }
          var useYs = bandYs.length >= 12 ? bandYs : allYs;
          useYs.sort(function (a, b) { return a - b; });
          secP55s.push(useYs.length ? percentileY(useYs, 0.55) : (nMaxY * 0.30));
          secP70s.push(useYs.length ? percentileY(useYs, 0.70) : (nMaxY * 0.35));
          secP88s.push(useYs.length ? percentileY(useYs, 0.88) : (nMaxY * 0.45));
        }
        var sortedP55 = secP55s.slice().sort(function (a, b) { return a - b; });
        var baseDeckY = Math.max(0.25, percentileY(sortedP55, 0.50));
        var maxElevCap = baseDeckY + (nMaxY - baseDeckY) * 0.56;
        for (var wsk2 = 0; wsk2 < secCount; wsk2++) {
          var rawElev = secP70s[wsk2] * 0.65 + secP88s[wsk2] * 0.35;
          sectionTopYs.push(Math.max(baseDeckY * 0.92, Math.min(maxElevCap, rawElev)));
        }
      }

      var exhaustAnchors = (shipMeta && shipMeta.exhaustAnchors && shipMeta.exhaustAnchors.length)
        ? shipMeta.exhaustAnchors
        : ((opts && opts.isAircraft) ? computeFighterExhaustAnchors(out, nMinX, nMaxX, nMinY, nMaxY, nMinZ, nMaxZ) : []);

      return {
        vertices: out,
        hullVertices: hullVertices,
        sectionVertices: sectionVertices,
        sectionTopYs: sectionTopYs,
        turrets: turrets,
        radars: radars,
        shipMeta: shipMeta,
        triangleCount: allRawTris.length,
        bounds: { min: [nMinX, nMinY, nMinZ], max: [nMaxX, nMaxY, nMaxZ] },
        autoAlignYaw: autoAlignYaw,
        exhaustAnchors: exhaustAnchors
      };
    }
  };
})(typeof window !== 'undefined' ? (window.BB = window.BB || {}) : (globalThis.BB = globalThis.BB || {}));
