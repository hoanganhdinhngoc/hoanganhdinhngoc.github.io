(function (WW) {
  'use strict';

  // Zero-dependency glTF 2.0 Binary (.glb) parser compatible with:
  //   - https://github.com/ztryfu/mytripo_public (.glb / .low.glb / .rig.glb)
  //   - https://github.com/microsoft/TRELLIS.2
  // Normalizes Y-up geometry to base y=0 centered on XZ, scaled to targetSize,
  // outputting interleaved [px, py, pz, nx, ny, nz, matBank, accent] triangles.

  var COMPONENT_SIZE = {
    5120: 1, // BYTE
    5121: 1, // UNSIGNED_BYTE
    5122: 2, // SHORT
    5123: 2, // UNSIGNED_SHORT
    5125: 4, // UNSIGNED_INT
    5126: 4  // FLOAT
  };

  var TYPE_COMPONENTS = {
    SCALAR: 1,
    VEC2: 2,
    VEC3: 3,
    VEC4: 4,
    MAT4: 16
  };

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
          case 5123: val = dv.getUint16(off, true); break;
          case 5122: val = dv.getInt16(off, true); break;
          case 5121: val = dv.getUint8(off); break;
          case 5120: val = dv.getInt8(off); break;
        }
        out[i * compCount + c] = val;
      }
    }
    return { data: out, count: count, components: compCount };
  }

  WW.GLBLoader = {
    customModels: {},

    parseGLB: function (arrayBuffer, opts) {
      if (!arrayBuffer || arrayBuffer.byteLength < 20) {
        throw new Error('Invalid GLB buffer');
      }
      var dv = new DataView(arrayBuffer);
      var magic = dv.getUint32(0, true);
      if (magic !== 0x46546C67) { // 'glTF'
        throw new Error('Not a binary GLB file');
      }
      var version = dv.getUint32(4, true);
      if (version !== 2) {
        throw new Error('Unsupported glTF version: ' + version);
      }

      var offset = 12;
      var jsonChunk = null;
      var binChunk = null;
      var totalLen = Math.min(arrayBuffer.byteLength, dv.getUint32(8, true));

      while (offset + 8 <= totalLen) {
        var chunkLen = dv.getUint32(offset, true);
        var chunkType = dv.getUint32(offset + 4, true);
        var chunkStart = offset + 8;
        var chunkEnd = Math.min(totalLen, chunkStart + chunkLen);
        if (chunkType === 0x4E4F534A) { // 'JSON'
          var bytes = new Uint8Array(arrayBuffer, chunkStart, chunkEnd - chunkStart);
          var text = (typeof TextDecoder !== 'undefined')
            ? new TextDecoder('utf-8').decode(bytes)
            : String.fromCharCode.apply(null, bytes);
          jsonChunk = JSON.parse(text);
        } else if (chunkType === 0x004E4942) { // 'BIN'
          binChunk = arrayBuffer.slice(chunkStart, chunkEnd);
        }
        offset = chunkStart + chunkLen;
      }

      if (!jsonChunk || !binChunk || !jsonChunk.meshes || jsonChunk.meshes.length === 0) {
        throw new Error('GLB missing meshes or BIN chunk');
      }

      var rawPositions = [];
      var minX = Infinity, minY = Infinity, minZ = Infinity;
      var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      for (var m = 0; m < jsonChunk.meshes.length; m++) {
        var mesh = jsonChunk.meshes[m];
        var prims = mesh.primitives || [];
        for (var p = 0; p < prims.length; p++) {
          var prim = prims[p];
          if (prim.mode !== undefined && prim.mode !== 4) continue; // TRIANGLES only
          var posAcc = readAccessor(jsonChunk, binChunk, prim.attributes && prim.attributes.POSITION);
          if (!posAcc) continue;
          var idxAcc = (prim.indices !== undefined) ? readAccessor(jsonChunk, binChunk, prim.indices) : null;

          var triIndices = [];
          if (idxAcc) {
            for (var i = 0; i < idxAcc.data.length; i++) triIndices.push(idxAcc.data[i]);
          } else {
            for (var j = 0; j < posAcc.count; j++) triIndices.push(j);
          }

          for (var t = 0; t + 2 < triIndices.length; t += 3) {
            var i0 = triIndices[t], i1 = triIndices[t + 1], i2 = triIndices[t + 2];
            var p0 = [posAcc.data[i0 * 3], posAcc.data[i0 * 3 + 1], posAcc.data[i0 * 3 + 2]];
            var p1 = [posAcc.data[i1 * 3], posAcc.data[i1 * 3 + 1], posAcc.data[i1 * 3 + 2]];
            var p2 = [posAcc.data[i2 * 3], posAcc.data[i2 * 3 + 1], posAcc.data[i2 * 3 + 2]];
            rawPositions.push(p0, p1, p2);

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

      if (rawPositions.length === 0) {
        throw new Error('GLB contained no triangle primitives');
      }

      // Normalize to Y-up base y=0, centered X/Z, fit within targetSize
      var targetSize = (opts && opts.targetSize) || 0.96;
      var matBank = (opts && opts.matBank !== undefined) ? opts.matBank : 0.75;
      var accent = (opts && opts.accent !== undefined) ? opts.accent : 0.85;
      var spanX = maxX - minX, spanY = maxY - minY, spanZ = maxZ - minZ;
      var maxSpan = Math.max(spanX, spanY, spanZ, 1e-5);
      var scale = targetSize / maxSpan;
      var cx = (minX + maxX) * 0.5;
      var cz = (minZ + maxZ) * 0.5;

      var triCount = rawPositions.length / 3;
      var out = new Float32Array(rawPositions.length * 8);

      for (var ti = 0; ti < triCount; ti++) {
        var a0 = rawPositions[ti * 3];
        var a1 = rawPositions[ti * 3 + 1];
        var a2 = rawPositions[ti * 3 + 2];

        var b0 = [(a0[0] - cx) * scale, (a0[1] - minY) * scale, (a0[2] - cz) * scale];
        var b1 = [(a1[0] - cx) * scale, (a1[1] - minY) * scale, (a1[2] - cz) * scale];
        var b2 = [(a2[0] - cx) * scale, (a2[1] - minY) * scale, (a2[2] - cz) * scale];

        // Crisp per-triangle flat normal (matches mytripo_public low-poly style)
        var ux = b1[0] - b0[0], uy = b1[1] - b0[1], uz = b1[2] - b0[2];
        var vx = b2[0] - b0[0], vy = b2[1] - b0[1], vz = b2[2] - b0[2];
        var nx = uy * vz - uz * vy;
        var ny = uz * vx - ux * vz;
        var nz = ux * vy - uy * vx;
        var nlen = Math.hypot(nx, ny, nz) || 1;
        nx /= nlen; ny /= nlen; nz /= nlen;

        var triPts = [b0, b1, b2];
        for (var v = 0; v < 3; v++) {
          var base = (ti * 3 + v) * 8;
          out[base]     = triPts[v][0];
          out[base + 1] = triPts[v][1];
          out[base + 2] = triPts[v][2];
          out[base + 3] = nx;
          out[base + 4] = ny;
          out[base + 5] = nz;
          out[base + 6] = matBank;
          out[base + 7] = accent;
        }
      }

      return {
        vertices: out,
        triangleCount: triCount
      };
    },

    loadFromFile: function (file, unitType, renderer, callback) {
      if (!file || typeof FileReader === 'undefined') {
        if (callback) callback(new Error('FileReader unavailable'));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = WW.GLBLoader.parseGLB(reader.result, {
            targetSize: 1.05,
            matBank: 0.05,
            accent: 0.90
          });
          WW.GLBLoader.customModels[unitType] = {
            name: file.name,
            triangleCount: parsed.triangleCount,
            vertices: parsed.vertices
          };
          if (renderer && renderer.setCustomModel) {
            renderer.setCustomModel(unitType, parsed.vertices);
          }
          if (callback) callback(null, WW.GLBLoader.customModels[unitType]);
        } catch (err) {
          if (callback) callback(err);
        }
      };
      reader.readAsArrayBuffer(file);
    },

    resetModel: function (unitType, renderer) {
      delete WW.GLBLoader.customModels[unitType];
      if (renderer && renderer.clearCustomModel) {
        renderer.clearCustomModel(unitType);
      }
    }
  };
})(window.WW = window.WW || {});
