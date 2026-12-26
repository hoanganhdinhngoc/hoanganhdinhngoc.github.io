(function (root) {
  'use strict';

  var AMV = root.AMV = root.AMV || {};
  var M3 = AMV.Math3D;

  var COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  var TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

  function decodeUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    var out = '', chunk = 8192;
    for (var i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + chunk)));
    }
    return out;
  }

  function decodeBase64DataUri(uri) {
    var comma = uri.indexOf(',');
    if (comma < 0) throw new Error('Invalid data URI in glTF buffer');
    var b64 = uri.slice(comma + 1);
    var binStr = (typeof atob === 'function')
      ? atob(b64)
      : Buffer.from(b64, 'base64').toString('binary');
    var bytes = new Uint8Array(binStr.length);
    for (var i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return bytes.buffer;
  }

  function classifyNodeRole(name, bounds, archetype) {
    var n = (name || '').toLowerCase();
    if (/radar|dish|mast|antenna|scanner|array/.test(n)) return 'RADAR';
    if (/turret|cannon|gun|battery|ciws/.test(n)) return 'TURRET';
    if (/torpedo|tube|missile|vls|launcher|mine/.test(n)) return 'TORPEDO';
    if (/aircraft|plane|jet|fighter|heli|bomber|wing/.test(n)) return 'AIRCRAFT';
    if (/sail|rigging|flag|prop/.test(n)) return 'PROP';
    return 'HULL';
  }

  function detectArchetype(filename) {
    var fn = (filename || '').toLowerCase();
    if (/carrier|cv/.test(fn)) return 'CARRIER';
    if (/bomber|cargo-plane|prop|b-17|b-29|dauntless|mustang|spitfire/.test(fn)) return 'PROP_AIRCRAFT';
    if (/fighter|jet|aircraft|plane|f-14|f-15|f-16|f-18|f-22|f-35/.test(fn)) return 'FIGHTER_JET';
    if (/sub|u-boat|ss/.test(fn)) return 'SUBMARINE';
    if (/landing|amphibious|lpd|lst|lhd/.test(fn)) return 'LANDING';
    if (/pirate|galleon|schooner|tall-ship|sail|frigate-sail/.test(fn)) return 'SAIL';
    if (/destroyer|cruiser|battleship|frigate|corvette|dd|ca|bb/.test(fn)) return 'DESTROYER';
    return 'WARSHIP';
  }

  function materialStyleFromGLTF(gltf, prim, archetype) {
    var defaultBank = archetype === 'SUBMARINE' ? 0.18 : (archetype === 'SAIL' ? 0.58 : 0.14);
    var bank = defaultBank;
    var accent = 0.90;
    if (prim.material !== undefined && gltf.materials && gltf.materials[prim.material]) {
      var mat = gltf.materials[prim.material];
      var pbr = mat.pbrMetallicRoughness || {};
      var bc = pbr.baseColorFactor;
      if (bc && bc.length >= 3) {
        var r = bc[0], g = bc[1], b = bc[2];
        var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        accent = Math.max(0.55, Math.min(1.0, 0.58 + lum * 0.42));
        if (r > b * 1.25 && r > 0.24) bank = 0.58; // Wood / brass / deck marking
        else if (lum > 0.74) bank = 0.08;          // Bright superstructure / sailcloth
        else if (lum < 0.22) bank = 0.18;          // Dark hull / submarine casing
        else bank = defaultBank;
      }
      if (mat.emissiveFactor && (mat.emissiveFactor[0] + mat.emissiveFactor[1] + mat.emissiveFactor[2]) > 0.4) {
        bank = 0.85;
        accent = 1.0;
      }
    }
    return { bank: bank, accent: accent };
  }

  function readGltfAccessor(gltf, buffers, accIdx) {
    var acc = gltf.accessors && gltf.accessors[accIdx];
    if (!acc) return null;
    var bv = gltf.bufferViews && gltf.bufferViews[acc.bufferView];
    if (!bv) return null;
    var bin = buffers[bv.buffer || 0];
    if (!bin) return null;

    var compCount = TYPE_COMPONENTS[acc.type] || 1;
    var compSize = COMPONENT_SIZE[acc.componentType] || 4;
    var byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    var stride = bv.byteStride || (compCount * compSize);
    var count = acc.count || 0;
    var norm = !!acc.normalized;
    var dv = new DataView(bin);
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

  function extractPrimitiveTriangles(prim, posAcc, normAcc, worldMat, matStyle) {
    var mode = (prim.mode !== undefined) ? prim.mode : 4;
    if (mode !== 4 && mode !== 5 && mode !== 6) return [];

    var idxAcc = (prim.indices !== undefined) ? prim._idxAcc : null;
    var rawIdx = [];
    if (idxAcc) {
      for (var i = 0; i < idxAcc.data.length; i++) rawIdx.push(idxAcc.data[i]);
    } else {
      for (var j = 0; j < posAcc.count; j++) rawIdx.push(j);
    }

    var triVertIndices = [];
    if (mode === 4) {
      for (var k = 0; k + 2 < rawIdx.length; k += 3) {
        triVertIndices.push(rawIdx[k], rawIdx[k + 1], rawIdx[k + 2]);
      }
    } else if (mode === 5) { // TRIANGLE_STRIP
      for (var s = 0; s + 2 < rawIdx.length; s++) {
        if (s % 2 === 0) triVertIndices.push(rawIdx[s], rawIdx[s + 1], rawIdx[s + 2]);
        else triVertIndices.push(rawIdx[s + 1], rawIdx[s], rawIdx[s + 2]);
      }
    } else if (mode === 6) { // TRIANGLE_FAN
      for (var f = 1; f + 1 < rawIdx.length; f++) {
        triVertIndices.push(rawIdx[0], rawIdx[f], rawIdx[f + 1]);
      }
    }

    var flipWinding = M3.upperDeterminant(worldMat) < 0;
    var tris = [];
    var pData = posAcc.data;
    var nData = normAcc ? normAcc.data : null;

    for (var t = 0; t + 2 < triVertIndices.length; t += 3) {
      var i0 = triVertIndices[t];
      var i1 = triVertIndices[flipWinding ? (t + 2) : (t + 1)];
      var i2 = triVertIndices[flipWinding ? (t + 1) : (t + 2)];

      var p0 = M3.transformPoint(worldMat, [pData[i0 * 3], pData[i0 * 3 + 1], pData[i0 * 3 + 2]]);
      var p1 = M3.transformPoint(worldMat, [pData[i1 * 3], pData[i1 * 3 + 1], pData[i1 * 3 + 2]]);
      var p2 = M3.transformPoint(worldMat, [pData[i2 * 3], pData[i2 * 3 + 1], pData[i2 * 3 + 2]]);

      var n0 = nData ? M3.transformNormal(worldMat, [nData[i0 * 3], nData[i0 * 3 + 1], nData[i0 * 3 + 2]]) : null;
      var n1 = nData ? M3.transformNormal(worldMat, [nData[i1 * 3], nData[i1 * 3 + 1], nData[i1 * 3 + 2]]) : null;
      var n2 = nData ? M3.transformNormal(worldMat, [nData[i2 * 3], nData[i2 * 3 + 1], nData[i2 * 3 + 2]]) : null;

      tris.push({
        p0: p0, p1: p1, p2: p2,
        n0: n0, n1: n1, n2: n2,
        bank: matStyle.bank,
        accent: matStyle.accent
      });
    }
    return tris;
  }

  function parseGLTFStructure(gltf, buffers, filename) {
    var archetype = detectArchetype(filename);
    var rawNodes = [];
    var scenes = gltf.scenes || [];
    var nodes = gltf.nodes || [];
    var meshes = gltf.meshes || [];
    if (!meshes.length) throw new Error('glTF contains no meshes');

    function getNodeLocalMatrix(node) {
      if (node.matrix && node.matrix.length === 16) return new Float32Array(node.matrix);
      return M3.fromTRS(node.translation, node.rotation, node.scale);
    }

    var visited = {};
    function traverse(nodeIdx, parentMat) {
      if (visited[nodeIdx]) return;
      visited[nodeIdx] = true;
      var node = nodes[nodeIdx];
      if (!node) return;
      var worldMat = M3.multiply(parentMat, getNodeLocalMatrix(node));

      if (node.mesh !== undefined && meshes[node.mesh]) {
        var mesh = meshes[node.mesh];
        var tris = [];
        var prims = mesh.primitives || [];
        for (var p = 0; p < prims.length; p++) {
          var prim = prims[p];
          var posIdx = prim.attributes && prim.attributes.POSITION;
          if (posIdx === undefined) continue;
          var posAcc = readGltfAccessor(gltf, buffers, posIdx);
          if (!posAcc) continue;
          var normAcc = (prim.attributes.NORMAL !== undefined)
            ? readGltfAccessor(gltf, buffers, prim.attributes.NORMAL)
            : null;
          prim._idxAcc = (prim.indices !== undefined) ? readGltfAccessor(gltf, buffers, prim.indices) : null;
          var mStyle = materialStyleFromGLTF(gltf, prim, archetype);
          var ptris = extractPrimitiveTriangles(prim, posAcc, normAcc, worldMat, mStyle);
          for (var ti = 0; ti < ptris.length; ti++) tris.push(ptris[ti]);
        }
        if (tris.length) {
          rawNodes.push({
            name: node.name || mesh.name || ('Part_' + rawNodes.length),
            tris: tris,
            worldOrigin: M3.transformPoint(worldMat, [0, 0, 0]),
            hasNodeOrigin: !!(node.translation || node.matrix || (node.extras && Array.isArray(node.extras.bbPivot))),
            extras: node.extras || null
          });
        }
      }
      var kids = node.children || [];
      for (var c = 0; c < kids.length; c++) traverse(kids[c], worldMat);
    }

    if (nodes.length) {
      var activeScene = scenes[gltf.scene || 0];
      var rootList = (activeScene && activeScene.nodes) ? activeScene.nodes.slice() : [];
      if (!rootList.length) {
        var hasParent = {};
        for (var ni = 0; ni < nodes.length; ni++) {
          var ch = nodes[ni].children || [];
          for (var ci = 0; ci < ch.length; ci++) hasParent[ch[ci]] = true;
        }
        for (var r = 0; r < nodes.length; r++) if (!hasParent[r]) rootList.push(r);
      }
      for (var ri = 0; ri < rootList.length; ri++) traverse(rootList[ri], M3.identity());
    } else {
      for (var mi = 0; mi < meshes.length; mi++) {
        var m = meshes[mi], mTris = [];
        for (var pi = 0; pi < (m.primitives || []).length; pi++) {
          var pr = m.primitives[pi];
          var pa = pr.attributes && pr.attributes.POSITION !== undefined ? readGltfAccessor(gltf, buffers, pr.attributes.POSITION) : null;
          if (!pa) continue;
          var na = pr.attributes.NORMAL !== undefined ? readGltfAccessor(gltf, buffers, pr.attributes.NORMAL) : null;
          pr._idxAcc = pr.indices !== undefined ? readGltfAccessor(gltf, buffers, pr.indices) : null;
          var ms = materialStyleFromGLTF(gltf, pr, archetype);
          var pts = extractPrimitiveTriangles(pr, pa, na, M3.identity(), ms);
          for (var tq = 0; tq < pts.length; tq++) mTris.push(pts[tq]);
        }
        if (mTris.length) rawNodes.push({ name: m.name || ('Mesh_' + mi), tris: mTris, worldOrigin: [0, 0, 0], hasNodeOrigin: false, extras: null });
      }
    }

    if (!rawNodes.length) throw new Error('No triangle geometry extracted from model');
    return { rawNodes: rawNodes, archetype: archetype, shipMeta: (gltf.extras && gltf.extras.bbShipMeta) || null };
  }

  function parseGLB(arrayBuffer, filename) {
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
        jsonChunk = JSON.parse(decodeUtf8(new Uint8Array(arrayBuffer, chunkStart, chunkEnd - chunkStart)));
      } else if (chunkType === 0x004E4942) {
        binChunk = arrayBuffer.slice(chunkStart, chunkEnd);
      }
      offset = chunkStart + chunkLen;
    }
    if (!jsonChunk) throw new Error('GLB missing JSON chunk');
    var buffers = [];
    if (binChunk) buffers.push(binChunk);
    else if (jsonChunk.buffers) {
      for (var i = 0; i < jsonChunk.buffers.length; i++) {
        if (jsonChunk.buffers[i].uri && jsonChunk.buffers[i].uri.indexOf('data:') === 0) {
          buffers.push(decodeBase64DataUri(jsonChunk.buffers[i].uri));
        }
      }
    }
    var parsed = parseGLTFStructure(jsonChunk, buffers, filename);
    return buildNormalizedModel(parsed.rawNodes, filename, 'GLB', arrayBuffer.byteLength, parsed.archetype, parsed.shipMeta);
  }

  async function parseGLTF(textOrBuffer, filename, baseUrl) {
    var text = (typeof textOrBuffer === 'string') ? textOrBuffer : decodeUtf8(new Uint8Array(textOrBuffer));
    var byteLen = (typeof textOrBuffer === 'string') ? textOrBuffer.length : textOrBuffer.byteLength;
    var gltf = JSON.parse(text);
    var buffers = [];
    var bufs = gltf.buffers || [];
    for (var i = 0; i < bufs.length; i++) {
      var uri = bufs[i].uri || '';
      if (uri.indexOf('data:') === 0) {
        buffers.push(decodeBase64DataUri(uri));
      } else if (uri && baseUrl && typeof fetch === 'function') {
        var cleanBase = baseUrl.replace(/[^/]*$/, '');
        var res = await fetch(cleanBase + uri);
        if (!res.ok) throw new Error('Failed loading external glTF buffer: ' + uri);
        buffers.push(await res.arrayBuffer());
      } else {
        throw new Error('glTF external buffer missing or inaccessible: ' + uri);
      }
    }
    var parsed = parseGLTFStructure(gltf, buffers, filename);
    return buildNormalizedModel(parsed.rawNodes, filename, 'GLTF', byteLen, parsed.archetype, parsed.shipMeta);
  }

  function parseOBJ(textOrBuffer, filename) {
    var text = (typeof textOrBuffer === 'string') ? textOrBuffer : decodeUtf8(new Uint8Array(textOrBuffer));
    var byteLen = (typeof textOrBuffer === 'string') ? textOrBuffer.length : textOrBuffer.byteLength;
    var archetype = detectArchetype(filename);
    var bank = archetype === 'SUBMARINE' ? 0.18 : (archetype === 'SAIL' ? 0.58 : 0.14);

    var verts = [];
    var norms = [];
    var groups = {};
    var groupOrder = [];
    var curName = 'Hull';

    function getGroup(name) {
      if (!groups[name]) { groups[name] = []; groupOrder.push(name); }
      return groups[name];
    }

    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.charCodeAt(0) === 35) continue;
      var parts = line.split(/\s+/);
      var cmd = parts[0];
      if (cmd === 'v' && parts.length >= 4) {
        verts.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
      } else if (cmd === 'vn' && parts.length >= 4) {
        var nx = parseFloat(parts[1]) || 0, ny = parseFloat(parts[2]) || 0, nz = parseFloat(parts[3]) || 0;
        var nl = Math.hypot(nx, ny, nz) || 1;
        norms.push([nx / nl, ny / nl, nz / nl]);
      } else if (cmd === 'o' || cmd === 'g') {
        curName = parts.slice(1).join('_') || 'Group_' + groupOrder.length;
      } else if (cmd === 'f' && parts.length >= 4) {
        var face = [];
        for (var k = 1; k < parts.length; k++) {
          var seg = parts[k].split('/');
          var vi = parseInt(seg[0], 10);
          if (isNaN(vi)) continue;
          vi = vi < 0 ? (verts.length + vi) : (vi - 1);
          var ni = (seg.length >= 3 && seg[2] !== '') ? parseInt(seg[2], 10) : NaN;
          if (!isNaN(ni)) ni = ni < 0 ? (norms.length + ni) : (ni - 1);
          face.push({ p: verts[vi], n: (!isNaN(ni) && norms[ni]) ? norms[ni] : null });
        }
        var target = getGroup(curName);
        for (var f = 1; f + 1 < face.length; f++) {
          if (face[0].p && face[f].p && face[f + 1].p) {
            target.push({
              p0: face[0].p, p1: face[f].p, p2: face[f + 1].p,
              n0: face[0].n, n1: face[f].n, n2: face[f + 1].n,
              bank: bank, accent: 0.90
            });
          }
        }
      }
    }

    var rawNodes = [];
    for (var gi = 0; gi < groupOrder.length; gi++) {
      var gName = groupOrder[gi];
      if (groups[gName].length) rawNodes.push({ name: gName, tris: groups[gName] });
    }
    if (!rawNodes.length) throw new Error('OBJ contains no face triangles');
    return buildNormalizedModel(rawNodes, filename, 'OBJ', byteLen, archetype);
  }

  function parseSTL(arrayBuffer, filename) {
    if (!arrayBuffer || arrayBuffer.byteLength < 15) throw new Error('Invalid STL buffer');
    var archetype = detectArchetype(filename);
    var bank = archetype === 'SUBMARINE' ? 0.18 : (archetype === 'SAIL' ? 0.58 : 0.14);
    var tris = [];

    var dv = new DataView(arrayBuffer);
    var binCount = arrayBuffer.byteLength >= 84 ? dv.getUint32(80, true) : 0;
    var isBinary = (arrayBuffer.byteLength >= 84 && 84 + binCount * 50 === arrayBuffer.byteLength);

    if (isBinary) {
      for (var t = 0; t < binCount; t++) {
        var off = 84 + t * 50;
        var nx = dv.getFloat32(off, true), ny = dv.getFloat32(off + 4, true), nz = dv.getFloat32(off + 8, true);
        var nl = Math.hypot(nx, ny, nz);
        var n = (nl > 1e-6) ? [nx / nl, ny / nl, nz / nl] : null;
        var p0 = [dv.getFloat32(off + 12, true), dv.getFloat32(off + 16, true), dv.getFloat32(off + 20, true)];
        var p1 = [dv.getFloat32(off + 24, true), dv.getFloat32(off + 28, true), dv.getFloat32(off + 32, true)];
        var p2 = [dv.getFloat32(off + 36, true), dv.getFloat32(off + 40, true), dv.getFloat32(off + 44, true)];
        tris.push({ p0: p0, p1: p1, p2: p2, n0: n, n1: n, n2: n, bank: bank, accent: 0.90 });
      }
    } else {
      var text = decodeUtf8(new Uint8Array(arrayBuffer));
      var lines = text.split(/\r?\n/);
      var curNorm = null, curVerts = [];
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i].trim();
        if (ln.indexOf('facet normal') === 0) {
          var np = ln.split(/\s+/);
          var ax = parseFloat(np[2]) || 0, ay = parseFloat(np[3]) || 0, az = parseFloat(np[4]) || 0;
          var al = Math.hypot(ax, ay, az);
          curNorm = al > 1e-6 ? [ax / al, ay / al, az / al] : null;
          curVerts = [];
        } else if (ln.indexOf('vertex ') === 0) {
          var vp = ln.split(/\s+/);
          curVerts.push([parseFloat(vp[1]) || 0, parseFloat(vp[2]) || 0, parseFloat(vp[3]) || 0]);
        } else if (ln.indexOf('endfacet') === 0) {
          if (curVerts.length >= 3) {
            tris.push({
              p0: curVerts[0], p1: curVerts[1], p2: curVerts[2],
              n0: curNorm, n1: curNorm, n2: curNorm,
              bank: bank, accent: 0.90
            });
          }
        }
      }
    }

    if (!tris.length) throw new Error('STL contains no triangles');
    return buildNormalizedModel([{ name: 'STL_Hull', tris: tris }], filename, 'STL', arrayBuffer.byteLength, archetype);
  }

  function parsePLY(arrayBuffer, filename) {
    var bytes = new Uint8Array(arrayBuffer);
    var headerEnd = -1;
    var scanLimit = Math.min(bytes.length, 16384);
    var headerText = '';
    for (var i = 0; i < scanLimit; i++) {
      headerText += String.fromCharCode(bytes[i]);
      if (headerText.length >= 10 && headerText.slice(-10) === 'end_header') {
        var nl = i + 1;
        if (bytes[nl] === 13) nl++;
        if (bytes[nl] === 10) nl++;
        headerEnd = nl;
        break;
      }
    }
    if (headerEnd < 0) throw new Error('Invalid PLY header');

    var hdrLines = headerText.split(/\r?\n/);
    var format = 'ascii';
    var elements = [];
    var curElem = null;
    for (var li = 0; li < hdrLines.length; li++) {
      var pts = hdrLines[li].trim().split(/\s+/);
      if (pts[0] === 'format') format = pts[1] || 'ascii';
      else if (pts[0] === 'element') {
        curElem = { name: pts[1], count: parseInt(pts[2], 10) || 0, props: [] };
        elements.push(curElem);
      } else if (pts[0] === 'property' && curElem) {
        if (pts[1] === 'list') curElem.props.push({ list: true, countType: pts[2], valType: pts[3], name: pts[4] });
        else curElem.props.push({ list: false, type: pts[1], name: pts[2] });
      }
    }

    var archetype = detectArchetype(filename);
    var bank = archetype === 'SUBMARINE' ? 0.18 : (archetype === 'SAIL' ? 0.58 : 0.14);
    var verts = [];
    var tris = [];

    if (format === 'ascii') {
      var bodyLines = decodeUtf8(bytes.subarray(headerEnd)).split(/\r?\n/);
      var linePtr = 0;
      for (var ei = 0; ei < elements.length; ei++) {
        var el = elements[ei];
        var xi = -1, yi = -1, zi = -1, nxi = -1, nyi = -1, nzi = -1;
        for (var pi = 0; pi < el.props.length; pi++) {
          var pn = el.props[pi].name;
          if (pn === 'x') xi = pi; else if (pn === 'y') yi = pi; else if (pn === 'z') zi = pi;
          else if (pn === 'nx') nxi = pi; else if (pn === 'ny') nyi = pi; else if (pn === 'nz') nzi = pi;
        }
        for (var c = 0; c < el.count; c++) {
          while (linePtr < bodyLines.length && !bodyLines[linePtr].trim()) linePtr++;
          if (linePtr >= bodyLines.length) break;
          var vals = bodyLines[linePtr++].trim().split(/\s+/);
          if (el.name === 'vertex') {
            var pos = [parseFloat(vals[xi]) || 0, parseFloat(vals[yi]) || 0, parseFloat(vals[zi]) || 0];
            var nrm = (nxi >= 0 && nyi >= 0 && nzi >= 0) ? [parseFloat(vals[nxi]) || 0, parseFloat(vals[nyi]) || 0, parseFloat(vals[nzi]) || 0] : null;
            verts.push({ p: pos, n: nrm });
          } else if (el.name === 'face') {
            var cnt = parseInt(vals[0], 10) || 0;
            for (var k = 1; k + 1 < cnt; k++) {
              var a = verts[parseInt(vals[1], 10)], b = verts[parseInt(vals[1 + k], 10)], d = verts[parseInt(vals[2 + k], 10)];
              if (a && b && d) tris.push({ p0: a.p, p1: b.p, p2: d.p, n0: a.n, n1: b.n, n2: d.n, bank: bank, accent: 0.90 });
            }
          }
        }
      }
    } else {
      var little = (format === 'binary_little_endian');
      var dv = new DataView(arrayBuffer, headerEnd);
      var off = 0;
      function readNum(t) {
        var v = 0;
        switch (t) {
          case 'char': case 'int8': v = dv.getInt8(off); off += 1; break;
          case 'uchar': case 'uint8': v = dv.getUint8(off); off += 1; break;
          case 'short': case 'int16': v = dv.getInt16(off, little); off += 2; break;
          case 'ushort': case 'uint16': v = dv.getUint16(off, little); off += 2; break;
          case 'int': case 'int32': v = dv.getInt32(off, little); off += 4; break;
          case 'uint': case 'uint32': v = dv.getUint32(off, little); off += 4; break;
          case 'double': case 'float64': v = dv.getFloat64(off, little); off += 8; break;
          default: v = dv.getFloat32(off, little); off += 4; break;
        }
        return v;
      }
      for (var ei2 = 0; ei2 < elements.length; ei2++) {
        var el2 = elements[ei2];
        for (var c2 = 0; c2 < el2.count; c2++) {
          if (el2.name === 'vertex') {
            var vx = 0, vy = 0, vz = 0, vnx = null, vny = null, vnz = null;
            for (var p2 = 0; p2 < el2.props.length; p2++) {
              var pr = el2.props[p2];
              if (pr.list) {
                var lc = readNum(pr.countType);
                for (var li2 = 0; li2 < lc; li2++) readNum(pr.valType);
              } else {
                var val = readNum(pr.type);
                if (pr.name === 'x') vx = val; else if (pr.name === 'y') vy = val; else if (pr.name === 'z') vz = val;
                else if (pr.name === 'nx') vnx = val; else if (pr.name === 'ny') vny = val; else if (pr.name === 'nz') vnz = val;
              }
            }
            verts.push({ p: [vx, vy, vz], n: vnx !== null ? [vnx, vny, vnz] : null });
          } else if (el2.name === 'face') {
            var fIdx = [];
            for (var p3 = 0; p3 < el2.props.length; p3++) {
              var pr3 = el2.props[p3];
              if (pr3.list) {
                var nIdx = readNum(pr3.countType);
                for (var ii = 0; ii < nIdx; ii++) fIdx.push(readNum(pr3.valType));
              } else {
                readNum(pr3.type);
              }
            }
            for (var fi = 1; fi + 1 < fIdx.length; fi++) {
              var va = verts[fIdx[0]], vb = verts[fIdx[fi]], vc = verts[fIdx[fi + 1]];
              if (va && vb && vc) tris.push({ p0: va.p, p1: vb.p, p2: vc.p, n0: va.n, n1: vb.n, n2: vc.n, bank: bank, accent: 0.90 });
            }
          } else {
            for (var p4 = 0; p4 < el2.props.length; p4++) {
              var pr4 = el2.props[p4];
              if (pr4.list) { var lc2 = readNum(pr4.countType); for (var jj = 0; jj < lc2; jj++) readNum(pr4.valType); }
              else readNum(pr4.type);
            }
          }
        }
      }
    }

    if (!tris.length) throw new Error('PLY contains no triangles');
    return buildNormalizedModel([{ name: 'PLY_Hull', tris: tris }], filename, 'PLY', arrayBuffer.byteLength, archetype);
  }

  function parseGPB(arrayBuffer, filename) {
    if (!arrayBuffer || arrayBuffer.byteLength < 12) throw new Error('Empty or invalid GPB file');
    var dv = new DataView(arrayBuffer);
    if (dv.getUint32(0, true) === 0x46546C67) {
      var res = parseGLB(arrayBuffer, filename);
      res.format = 'GPB (glTF)';
      return res;
    }
    var head = decodeUtf8(new Uint8Array(arrayBuffer, 0, Math.min(256, arrayBuffer.byteLength))).trimStart();
    if (head.indexOf('ply') === 0) {
      var pRes = parsePLY(arrayBuffer, filename);
      pRes.format = 'GPB (PLY)';
      return pRes;
    }
    if (head.indexOf('solid') === 0 && head.indexOf('facet') >= 0) {
      var sRes = parseSTL(arrayBuffer, filename);
      sRes.format = 'GPB (STL)';
      return sRes;
    }
    if (/^\s*(#|o |g |v )/m.test(head)) {
      var oRes = parseOBJ(arrayBuffer, filename);
      oRes.format = 'GPB (OBJ)';
      return oRes;
    }
    throw new Error('Proprietary binary .gpb detected (not glTF/OBJ/STL/PLY). Please export/convert to .glb, .obj, .stl, or .ply.');
  }

  function estimateAircraftAlignYaw(rawNodes) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (var n = 0; n < rawNodes.length; n++) {
      var ts = rawNodes[n].tris;
      for (var i = 0; i < ts.length; i++) {
        var pts = [ts[i].p0, ts[i].p1, ts[i].p2];
        for (var k = 0; k < 3; k++) {
          var p = pts[k];
          if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
          if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
          if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
        }
      }
    }
    var midX = (minX + maxX) * 0.5, midZ = (minZ + maxZ) * 0.5;
    var dx = Math.max(1e-5, maxX - minX), dz = Math.max(1e-5, maxZ - minZ);
    var posXMaxY = -Infinity, negXMaxY = -Infinity, posXCnt = 0, negXCnt = 0;
    var posZMaxY = -Infinity, negZMaxY = -Infinity, posZCnt = 0, negZCnt = 0;
    var total = 0;
    for (var n2 = 0; n2 < rawNodes.length; n2++) {
      var ts2 = rawNodes[n2].tris;
      for (var j = 0; j < ts2.length; j++) {
        var pts2 = [ts2[j].p0, ts2[j].p1, ts2[j].p2];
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
    }
    var asymX = Math.abs(posXMaxY - negXMaxY) + Math.abs(posXCnt - negXCnt) / Math.max(1, total);
    var asymZ = Math.abs(posZMaxY - negZMaxY) + Math.abs(posZCnt - negZCnt) / Math.max(1, total);
    if (asymZ >= asymX) {
      // Fuselage is along raw Z; put tall tail fin at -X and nose at +X
      return (negZMaxY >= posZMaxY) ? (-Math.PI * 0.5) : (Math.PI * 0.5);
    }
    // Fuselage is already along raw X
    return (posXMaxY > negXMaxY) ? Math.PI : 0;
  }

  function estimateBowSignAfterRotY90(rawNodes) {
    // Check average lateral |X| width near the top/bottom ends of raw Z (which becomes +X after +90 deg rotY)
    var minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var n = 0; n < rawNodes.length; n++) {
      var ts = rawNodes[n].tris;
      for (var i = 0; i < ts.length; i++) {
        var pts = [ts[i].p0, ts[i].p1, ts[i].p2];
        for (var k = 0; k < 3; k++) {
          if (pts[k][1] < minY) minY = pts[k][1];
          if (pts[k][1] > maxY) maxY = pts[k][1];
          if (pts[k][2] < minZ) minZ = pts[k][2];
          if (pts[k][2] > maxZ) maxZ = pts[k][2];
        }
      }
    }
    var lenZ = maxZ - minZ, hY = maxY - minY;
    var yCap = minY + hY * 0.45;
    var sumPos = 0, cntPos = 0, sumNeg = 0, cntNeg = 0;
    for (var n2 = 0; n2 < rawNodes.length; n2++) {
      var ts2 = rawNodes[n2].tris;
      for (var j = 0; j < ts2.length; j++) {
        var pts2 = [ts2[j].p0, ts2[j].p1, ts2[j].p2];
        for (var q = 0; q < 3; q++) {
          if (pts2[q][1] > yCap) continue;
          var nz = (pts2[q][2] - (minZ + maxZ) * 0.5) / (lenZ * 0.5 || 1);
          if (nz > 0.62 && nz < 0.94) { sumPos += Math.abs(pts2[q][0]); cntPos++; }
          else if (nz < -0.62 && nz > -0.94) { sumNeg += Math.abs(pts2[q][0]); cntNeg++; }
        }
      }
    }
    if (cntPos > 10 && cntNeg > 10) {
      var avgPos = sumPos / cntPos;
      var avgNeg = sumNeg / cntNeg;
      if (avgNeg < avgPos * 0.90) return -Math.PI * 0.5;
    }
    return Math.PI * 0.5;
  }

  function computeAircraftAnchors(nodes, bounds, archetype) {
    var length = Math.max(0.5, bounds.max[0] - bounds.min[0]);
    var height = Math.max(0.2, bounds.max[1] - bounds.min[1]);
    var beam   = Math.max(0.2, bounds.max[2] - bounds.min[2]);
    var halfB  = beam * 0.5;

    var propAnchors = [];
    var exhaustAnchors = [];

    if (archetype === 'PROP_AIRCRAFT') {
      var SLICES = 36;
      var zMin = halfB * 0.12, zMax = halfB * 0.72;
      var zSpan = Math.max(0.05, zMax - zMin);
      var sliceMaxX = new Float32Array(SLICES);
      for (var si = 0; si < SLICES; si++) sliceMaxX[si] = -Infinity;
      var noseMaxX = -Infinity, noseSumY = 0, noseCnt = 0;

      for (var ni = 0; ni < nodes.length; ni++) {
        var sv = nodes[ni].smoothVerts;
        for (var i = 0; i + 7 < sv.length; i += 8) {
          var vx = sv[i], vy = sv[i + 1], vz = sv[i + 2];
          if (Math.abs(vz) <= halfB * 0.08 && vx > bounds.max[0] - length * 0.12) {
            if (vx > noseMaxX) noseMaxX = vx;
            noseSumY += vy; noseCnt++;
          }
          if (vz >= zMin && vz <= zMax) {
            var sl = Math.min(SLICES - 1, Math.floor(((vz - zMin) / zSpan) * SLICES));
            if (vx > sliceMaxX[sl]) sliceMaxX[sl] = vx;
          }
        }
      }

      var sliceSumY = new Float32Array(SLICES);
      var sliceCntY = new Float32Array(SLICES);
      for (var ni2 = 0; ni2 < nodes.length; ni2++) {
        var sv2 = nodes[ni2].smoothVerts;
        for (var j = 0; j + 7 < sv2.length; j += 8) {
          var px = sv2[j], py = sv2[j + 1], pz = sv2[j + 2];
          if (pz >= zMin && pz <= zMax) {
            var sl2 = Math.min(SLICES - 1, Math.floor(((pz - zMin) / zSpan) * SLICES));
            if (px >= sliceMaxX[sl2] - 0.12) {
              sliceSumY[sl2] += py;
              sliceCntY[sl2]++;
            }
          }
        }
      }

      var rawPeaks = [];
      for (var s = 2; s < SLICES - 2; s++) {
        var cur = sliceMaxX[s];
        if (!Number.isFinite(cur)) continue;
        var baseL = sliceMaxX[Math.max(0, s - 3)];
        var baseR = sliceMaxX[Math.min(SLICES - 1, s + 3)];
        if (!Number.isFinite(baseL) || !Number.isFinite(baseR)) continue;
        if (cur >= sliceMaxX[s - 1] && cur >= sliceMaxX[s + 1] && cur > baseL + 0.04 && cur > baseR + 0.04) {
          var cz = zMin + ((s + 0.5) / SLICES) * zSpan;
          var cy = sliceCntY[s] > 0 ? (sliceSumY[s] / sliceCntY[s]) : height * 0.44;
          if (!rawPeaks.length || (cz - rawPeaks[rawPeaks.length - 1].z) > 0.30) {
            rawPeaks.push({ x: cur + 0.03, y: cy, z: cz, maxX: cur });
          } else if (cur > rawPeaks[rawPeaks.length - 1].maxX) {
            rawPeaks[rawPeaks.length - 1] = { x: cur + 0.03, y: cy, z: cz, maxX: cur };
          }
        }
      }

      for (var pk = 0; pk < rawPeaks.length; pk++) {
        var pObj = rawPeaks[pk];
        propAnchors.push({ x: pObj.x, y: pObj.y, z:  pObj.z, radius: 0.36 });
        propAnchors.push({ x: pObj.x, y: pObj.y, z: -pObj.z, radius: 0.36 });
      }
      if (!propAnchors.length) {
        propAnchors.push({
          x: (Number.isFinite(noseMaxX) ? noseMaxX : bounds.max[0]) + 0.04,
          y: noseCnt > 0 ? (noseSumY / noseCnt) : height * 0.45,
          z: 0,
          radius: 0.45
        });
      }
    } else if (archetype === 'FIGHTER_JET') {
      // Detect twin fuselage engine nozzles inside |z| <= 0.14*halfB & engine deck height (avoiding outer vertical tails)
      var portMinX = Infinity, portSumY = 0, portSumZ = 0, portCnt = 0;
      var stbdMinX = Infinity, stbdSumY = 0, stbdSumZ = 0, stbdCnt = 0;
      var aftCut = bounds.min[0] + length * 0.20;
      var yLowCut = height * 0.06, yHighCut = height * 0.46;

      for (var fi = 0; fi < nodes.length; fi++) {
        var fsv = nodes[fi].smoothVerts;
        for (var k = 0; k + 7 < fsv.length; k += 8) {
          var fx = fsv[k], fy = fsv[k + 1], fz = fsv[k + 2];
          if (fx > aftCut || fy < yLowCut || fy > yHighCut) continue;
          if (fz > 0.02 && fz <= halfB * 0.14 && fx < stbdMinX) stbdMinX = fx;
          if (fz < -0.02 && fz >= -halfB * 0.14 && fx < portMinX) portMinX = fx;
        }
      }
      for (var fi2 = 0; fi2 < nodes.length; fi2++) {
        var fsv2 = nodes[fi2].smoothVerts;
        for (var m = 0; m + 7 < fsv2.length; m += 8) {
          var qx = fsv2[m], qy = fsv2[m + 1], qz = fsv2[m + 2];
          if (qy < yLowCut || qy > yHighCut) continue;
          if (qz > 0.02 && qz <= halfB * 0.14 && qx <= stbdMinX + 0.12) { stbdSumY += qy; stbdSumZ += qz; stbdCnt++; }
          if (qz < -0.02 && qz >= -halfB * 0.14 && qx <= portMinX + 0.12) { portSumY += qy; portSumZ += qz; portCnt++; }
        }
      }

      if (stbdCnt > 0 && portCnt > 0) {
        var avgExX = Math.min(stbdMinX, portMinX) + 0.02;
        var avgExY = ((stbdSumY / stbdCnt) + (portSumY / portCnt)) * 0.5;
        var avgOffZ = ((stbdSumZ / stbdCnt) + Math.abs(portSumZ / portCnt)) * 0.5;
        exhaustAnchors.push({ x: avgExX, y: avgExY, z:  avgOffZ });
        exhaustAnchors.push({ x: avgExX, y: avgExY, z: -avgOffZ });
      } else {
        exhaustAnchors.push({ x: bounds.min[0] + 0.10, y: height * 0.34, z: 0 });
      }
    }

    return {
      deckY: height * 0.5,
      bowDeckY: height * 0.5,
      midDeckY: height * 0.5,
      sternDeckY: height * 0.5,
      waterlineY: height * 0.25,
      hullLength: length,
      hullBeam: beam,
      hullHeight: height,
      radarAnchor: null,
      turretAnchors: [],
      torpedoAnchors: [],
      propAnchors: propAnchors,
      exhaustAnchors: exhaustAnchors,
      flightDeck: { minX: -1, maxX: 1, y: height * 0.5, centerZ: 0, width: beam, islandZ: 0 }
    };
  }

  function computeAnchors(nodes, bounds, archetype) {
    if (archetype === 'PROP_AIRCRAFT' || archetype === 'FIGHTER_JET') {
      return computeAircraftAnchors(nodes, bounds, archetype);
    }

    var length = Math.max(0.5, bounds.max[0] - bounds.min[0]);
    var height = Math.max(0.2, bounds.max[1] - bounds.min[1]);
    var beam   = Math.max(0.2, bounds.max[2] - bounds.min[2]);
    var halfL = length * 0.5;
    var halfB = beam * 0.5;

    var BINS = 28;
    var deckHist = new Float32Array(BINS);
    var bowHist  = new Float32Array(BINS);
    var sternHist = new Float32Array(BINS);
    var yLow = height * 0.16, yHigh = height * 0.88;

    var peakY = height * 0.55;
    var peakSumX = 0, peakSumZ = 0, peakCnt = 0;
    var topThreshY = height * 0.78;
    var islandSumZ = 0, islandCnt = 0;

    for (var ni = 0; ni < nodes.length; ni++) {
      var fv = nodes[ni].flatVerts;
      for (var i = 0; i + 23 < fv.length; i += 24) {
        var x0 = fv[i], y0 = fv[i + 1], z0 = fv[i + 2];
        var x1 = fv[i + 8], y1 = fv[i + 9], z1 = fv[i + 10];
        var x2 = fv[i + 16], y2 = fv[i + 17], z2 = fv[i + 18];
        var ny = fv[i + 4];
        var cy = (y0 + y1 + y2) / 3;
        var cx = (x0 + x1 + x2) / 3;
        var cz = (z0 + z1 + z2) / 3;

        // Track tallest superstructure cluster
        if (cy >= topThreshY) {
          peakSumX += cx;
          peakSumZ += cz;
          peakCnt++;
          if (cy > peakY && cy <= height) peakY = Math.max(peakY, Math.max(y0, y1, y2));
        }
        if (cy > height * 0.52 && Math.abs(cz) > beam * 0.12) {
          islandSumZ += cz;
          islandCnt++;
        }

        if (ny > 0.70 && cy >= yLow && cy <= yHigh && Math.abs(cz) <= halfB * 0.42) {
          var ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
          var vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
          var area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
          var bi = Math.max(0, Math.min(BINS - 1, Math.floor(((cy - yLow) / (yHigh - yLow)) * BINS)));
          deckHist[bi] += area;
          if (cx > halfL * 0.18 && cx < halfL * 0.72) bowHist[bi] += area;
          if (cx < -halfL * 0.18 && cx > -halfL * 0.72) sternHist[bi] += area;
        }
      }
    }

    function histPeakY(hArr, fallback) {
      var bestIdx = -1, bestVal = 0;
      for (var b = 0; b < BINS; b++) {
        var smooth = hArr[b] + (b > 0 ? hArr[b - 1] * 0.4 : 0) + (b + 1 < BINS ? hArr[b + 1] * 0.4 : 0);
        if (smooth > bestVal) { bestVal = smooth; bestIdx = b; }
      }
      if (bestIdx < 0) return fallback;
      return yLow + ((bestIdx + 0.5) / BINS) * (yHigh - yLow);
    }

    var midDeckY   = histPeakY(deckHist, height * (archetype === 'SUBMARINE' ? 0.58 : 0.44));
    var bowDeckY   = histPeakY(bowHist, midDeckY);
    var sternDeckY = histPeakY(sternHist, midDeckY);

    var radarX = peakCnt > 0 ? (peakSumX / peakCnt) : (archetype === 'CARRIER' ? -halfL * 0.08 : halfL * 0.05);
    var radarZ = peakCnt > 0 ? (peakSumZ / peakCnt) : 0;
    var radarY = Math.max(midDeckY + 0.10, peakY - 0.36);

    var turretScale = Math.max(0.55, Math.min(1.15, beam * 0.48));
    var turretAnchors = archetype === 'SAIL'
      ? [{ x: halfL * 0.22, y: bowDeckY, z: 0, scale: turretScale * 0.85, barrels: 1 }]
      : [
          { x: halfL * 0.44, y: bowDeckY, z: 0, scale: turretScale, barrels: archetype === 'CARRIER' ? 1 : 2 },
          { x: -halfL * 0.44, y: sternDeckY, z: 0, scale: turretScale * 0.92, barrels: 2 }
        ];

    var torpedoAnchors = [
      { x: halfL * 0.28, y: height * 0.24, z: halfB * 0.62, dir: 0 },
      { x: halfL * 0.28, y: height * 0.24, z: -halfB * 0.62, dir: 0 }
    ];

    var islandZ = islandCnt > 12 ? (islandSumZ / islandCnt) : (halfB * 0.42);
    var flightCenterZ = archetype === 'CARRIER' ? Math.max(-halfB * 0.26, Math.min(halfB * 0.26, -islandZ * 0.28)) : 0;
    var flightDeckY = archetype === 'CARRIER' ? midDeckY : Math.max(midDeckY, height * 0.56);

    return {
      deckY: midDeckY,
      bowDeckY: bowDeckY,
      midDeckY: midDeckY,
      sternDeckY: sternDeckY,
      waterlineY: height * (archetype === 'SUBMARINE' ? 0.36 : 0.20),
      hullLength: length,
      hullBeam: beam,
      hullHeight: height,
      radarAnchor: [radarX, radarY, radarZ],
      turretAnchors: turretAnchors,
      torpedoAnchors: torpedoAnchors,
      propAnchors: [],
      exhaustAnchors: [],
      flightDeck: {
        minX: -halfL * 0.78,
        maxX: halfL * 0.82,
        y: flightDeckY,
        centerZ: flightCenterZ,
        width: beam * 0.68,
        islandZ: islandZ
      }
    };
  }

  function buildNormalizedModel(rawNodes, filename, format, fileSize, archetype, shipMeta) {
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (var n = 0; n < rawNodes.length; n++) {
      var ts = rawNodes[n].tris;
      for (var i = 0; i < ts.length; i++) {
        var pts = [ts[i].p0, ts[i].p1, ts[i].p2];
        for (var q = 0; q < 3; q++) {
          var p = pts[q];
          if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[2] < minZ) minZ = p[2];
          if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; if (p[2] > maxZ) maxZ = p[2];
        }
      }
    }

    var dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
    var maxSpanXZ = Math.max(dx, dz, 1e-5);
    var targetSpan = 5.4;
    var scaleToFit = targetSpan / maxSpanXZ;
    var cx = (minX + maxX) * 0.5;
    var cz = (minZ + maxZ) * 0.5;

    var autoAlignYaw = (archetype === 'PROP_AIRCRAFT' || archetype === 'FIGHTER_JET')
      ? estimateAircraftAlignYaw(rawNodes)
      : ((dz > dx * 1.15) ? estimateBowSignAfterRotY90(rawNodes) : 0);
    var alignCos = Math.cos(-autoAlignYaw), alignSin = Math.sin(-autoAlignYaw);

    var nMinX = Infinity, nMinY = Infinity, nMinZ = Infinity;
    var nMaxX = -Infinity, nMaxY = -Infinity, nMaxZ = -Infinity;
    var nodes = [];
    var totalTris = 0, totalVerts = 0;
    var hasNativeRig = { radar: false, turret: false, torpedo: false, aircraft: false };

    function toNormalized(p) {
      var rx = (p[0] - cx) * scaleToFit;
      var ry = (p[1] - minY) * scaleToFit;
      var rz = (p[2] - cz) * scaleToFit;
      if (autoAlignYaw !== 0) {
        var tx = rx * alignCos + rz * alignSin;
        var tz = -rx * alignSin + rz * alignCos;
        rx = tx; rz = tz;
      }
      return [rx, ry, rz];
    }

    function rotateNormal(nrm) {
      if (autoAlignYaw === 0) return nrm;
      return [
        nrm[0] * alignCos + nrm[2] * alignSin,
        nrm[1],
        -nrm[0] * alignSin + nrm[2] * alignCos
      ];
    }

    for (var ni = 0; ni < rawNodes.length; ni++) {
      var rn = rawNodes[ni];
      var tris = rn.tris;
      var triCount = tris.length;
      var smoothVerts = new Float32Array(triCount * 24);
      var flatVerts   = new Float32Array(triCount * 24);

      var bMinX = Infinity, bMinY = Infinity, bMinZ = Infinity;
      var bMaxX = -Infinity, bMaxY = -Infinity, bMaxZ = -Infinity;

      for (var ti = 0; ti < triCount; ti++) {
        var tr = tris[ti];
        var q0 = toNormalized(tr.p0);
        var q1 = toNormalized(tr.p1);
        var q2 = toNormalized(tr.p2);

        var qs = [q0, q1, q2];
        for (var vi = 0; vi < 3; vi++) {
          var q = qs[vi];
          if (q[0] < bMinX) bMinX = q[0]; if (q[1] < bMinY) bMinY = q[1]; if (q[2] < bMinZ) bMinZ = q[2];
          if (q[0] > bMaxX) bMaxX = q[0]; if (q[1] > bMaxY) bMaxY = q[1]; if (q[2] > bMaxZ) bMaxZ = q[2];
        }

        var ux = q1[0] - q0[0], uy = q1[1] - q0[1], uz = q1[2] - q0[2];
        var vx = q2[0] - q0[0], vy = q2[1] - q0[1], vz = q2[2] - q0[2];
        var fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
        var fl = Math.hypot(fx, fy, fz) || 1;
        fx /= fl; fy /= fl; fz /= fl;

        var sn0 = tr.n0 ? rotateNormal(tr.n0) : [fx, fy, fz];
        var sn1 = tr.n1 ? rotateNormal(tr.n1) : [fx, fy, fz];
        var sn2 = tr.n2 ? rotateNormal(tr.n2) : [fx, fy, fz];
        var sNorms = [sn0, sn1, sn2];

        for (var k = 0; k < 3; k++) {
          var base = (ti * 3 + k) * 8;
          var pt = qs[k], sn = sNorms[k];
          smoothVerts[base]     = pt[0]; smoothVerts[base + 1] = pt[1]; smoothVerts[base + 2] = pt[2];
          smoothVerts[base + 3] = sn[0]; smoothVerts[base + 4] = sn[1]; smoothVerts[base + 5] = sn[2];
          smoothVerts[base + 6] = tr.bank; smoothVerts[base + 7] = tr.accent;

          flatVerts[base]     = pt[0]; flatVerts[base + 1] = pt[1]; flatVerts[base + 2] = pt[2];
          flatVerts[base + 3] = fx;    flatVerts[base + 4] = fy;    flatVerts[base + 5] = fz;
          flatVerts[base + 6] = tr.bank; flatVerts[base + 7] = tr.accent;
        }
      }

      if (bMinX < nMinX) nMinX = bMinX; if (bMinY < nMinY) nMinY = bMinY; if (bMinZ < nMinZ) nMinZ = bMinZ;
      if (bMaxX > nMaxX) nMaxX = bMaxX; if (bMaxY > nMaxY) nMaxY = bMaxY; if (bMaxZ > nMaxZ) nMaxZ = bMaxZ;

      var nBounds = { min: [bMinX, bMinY, bMinZ], max: [bMaxX, bMaxY, bMaxZ] };
      var role = classifyNodeRole(rn.name, nBounds, archetype);
      if (role === 'RADAR') hasNativeRig.radar = true;
      else if (role === 'TURRET') hasNativeRig.turret = true;
      else if (role === 'TORPEDO') hasNativeRig.torpedo = true;
      else if (role === 'AIRCRAFT') hasNativeRig.aircraft = true;

      var bcX = (bMinX + bMaxX) * 0.5, bcZ = (bMinZ + bMaxZ) * 0.5;
      var pivot = [bcX, bMinY, bcZ];
      var maxDim = Math.max(bMaxX - bMinX, bMaxY - bMinY, bMaxZ - bMinZ, 0.05);
      if (rn.extras && Array.isArray(rn.extras.bbPivot) && rn.extras.bbPivot.length === 3) {
        var bp = rn.extras.bbPivot;
        var wo = rn.worldOrigin || [0, 0, 0];
        var np = toNormalized([wo[0] + bp[0], wo[1] + bp[1], wo[2] + bp[2]]);
        if (Math.hypot(np[0] - bcX, np[1] - bMinY, np[2] - bcZ) <= maxDim * 1.5) pivot = np;
      } else if (rn.hasNodeOrigin && rn.worldOrigin) {
        var nwo = toNormalized(rn.worldOrigin);
        if (Math.hypot(nwo[0] - bcX, nwo[1] - bMinY, nwo[2] - bcZ) <= maxDim * 1.5) pivot = nwo;
      }

      nodes.push({
        id: 'node_' + ni,
        name: rn.name || ('Part_' + ni),
        role: role,
        pivot: pivot,
        restYaw: (rn.extras && rn.extras.bbRestYaw) || 0,
        barrels: (rn.extras && rn.extras.bbBarrels) || 1,
        bounds: nBounds,
        triangleCount: triCount,
        vertexCount: triCount * 3,
        smoothVerts: smoothVerts,
        flatVerts: flatVerts,
        visible: true
      });
      totalTris += triCount;
      totalVerts += triCount * 3;
    }

    var normBounds = { min: [nMinX, nMinY, nMinZ], max: [nMaxX, nMaxY, nMaxZ] };
    var anchors = computeAnchors(nodes, normBounds, archetype);

    // Derive exact native radar/turret anchors so sweep cones & fireBroadside originate from real pivots!
    if (hasNativeRig.radar) {
      for (var rdI = 0; rdI < nodes.length; rdI++) {
        if (nodes[rdI].role === 'RADAR') { anchors.radarAnchor = nodes[rdI].pivot.slice(); break; }
      }
    }
    if (hasNativeRig.turret) {
      var natTurrets = [];
      for (var trI = 0; trI < nodes.length; trI++) {
        if (nodes[trI].role === 'TURRET') {
          var tn = nodes[trI];
          natTurrets.push({
            x: tn.pivot[0],
            y: tn.pivot[1],
            z: tn.pivot[2],
            scale: Math.max(0.45, Math.min(1.1, (tn.bounds.max[2] - tn.bounds.min[2]) * 1.2)),
            barrels: tn.barrels || 1,
            restYaw: tn.restYaw || 0
          });
        }
      }
      if (natTurrets.length) anchors.turretAnchors = natTurrets;
    }

    // Apply normalized shipMeta overrides emitted in gltf.extras.bbShipMeta
    if (shipMeta && typeof shipMeta === 'object') {
      if (Array.isArray(shipMeta.torpedoAnchors) && shipMeta.torpedoAnchors.length) {
        anchors.torpedoAnchors = shipMeta.torpedoAnchors.map(function (ta) {
          var np = toNormalized([ta.x || 0, ta.y || 0, ta.z || 0]);
          return { x: np[0], y: np[1], z: np[2], dir: (ta.dir || 0) - autoAlignYaw };
        });
      }
      if (Array.isArray(shipMeta.missileAnchors) && shipMeta.missileAnchors.length) {
        anchors.missileAnchors = shipMeta.missileAnchors.map(function (ma) {
          var np = toNormalized([ma.x || 0, ma.y || 0, ma.z || 0]);
          return { x: np[0], y: np[1], z: np[2] };
        });
      }
      if (Array.isArray(shipMeta.exhaustAnchors) && shipMeta.exhaustAnchors.length) {
        anchors.exhaustAnchors = shipMeta.exhaustAnchors.map(function (ea) {
          var np = toNormalized([ea.x || 0, ea.y || 0, ea.z || 0]);
          return { x: np[0], y: np[1], z: np[2] };
        });
      }
      if (shipMeta.flightDeck && typeof shipMeta.flightDeck === 'object') {
        var fdM = shipMeta.flightDeck;
        var pMin = toNormalized([fdM.minX || -0.7, fdM.y || 0.2, fdM.centerZ || 0]);
        var pMax = toNormalized([fdM.maxX || 0.7, fdM.y || 0.2, fdM.centerZ || 0]);
        anchors.flightDeck = {
          minX: Math.min(pMin[0], pMax[0]),
          maxX: Math.max(pMin[0], pMax[0]),
          y: (pMin[1] + pMax[1]) * 0.5,
          centerZ: (pMin[2] + pMax[2]) * 0.5,
          width: (fdM.width || 0.3) * scaleToFit,
          islandZ: (fdM.islandZ || 0.1) * scaleToFit
        };
      }
      if (shipMeta.carrierFighterRatio) anchors.carrierFighterRatio = shipMeta.carrierFighterRatio;
    }

    if (archetype === 'CARRIER' && anchors.flightDeck) {
      var cfd = anchors.flightDeck;
      var hullSpanX = Math.max(1e-4, nMaxX - nMinX);
      var sc18 = hullSpanX / 18.0;
      var numBins = 32;
      var pMinX = nMinX, pSpan = hullSpanX;
      var islandSign = cfd.islandZ >= cfd.centerZ ? 1 : -1;
      var bi;

      var islXBins = [];
      for (bi = 0; bi < numBins; bi++) islXBins.push({ minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, count: 0 });
      var islHeightThresh = cfd.y + Math.max(0.06, hullSpanX * 0.03);
      for (var n0 = 0; n0 < nodes.length; n0++) {
        var sv0 = nodes[n0].smoothVerts;
        for (var v0 = 0; v0 < sv0.length; v0 += 8) {
          var ix = sv0[v0], iy = sv0[v0 + 1], iz = sv0[v0 + 2];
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
      }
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

      var binYs = [];
      for (bi = 0; bi < numBins; bi++) binYs.push([]);
      var centerBand = Math.max(0.85 * sc18, cfd.width * 0.34);
      var yFloor = cfd.y - 0.35 * sc18;
      var yCeil = cfd.y + hullSpanX * 0.055;
      for (var n1 = 0; n1 < nodes.length; n1++) {
        var sv1 = nodes[n1].smoothVerts;
        for (var tiD = 0; tiD < sv1.length; tiD += 24) {
          var nyAvg = (sv1[tiD + 4] + sv1[tiD + 12] + sv1[tiD + 20]) / 3;
          if (nyAvg <= 0.68) continue;
          var tx0 = sv1[tiD], tx1 = sv1[tiD + 8], tx2 = sv1[tiD + 16];
          var ty0 = sv1[tiD + 1], ty1 = sv1[tiD + 9], ty2 = sv1[tiD + 17];
          var tz0 = sv1[tiD + 2], tz1 = sv1[tiD + 10], tz2 = sv1[tiD + 18];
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
          for (var bk = b0; bk <= b1; bk++) binYs[bk].push(tyAvg);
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
      var deckProfileY = [];
      for (bi = 0; bi < numBins; bi++) {
        var pyVal = rawProf[bi];
        if (pyVal === null) {
          var lIdx = -1, rIdx = -1;
          for (var bl = bi - 1; bl >= 0; bl--) { if (rawProf[bl] !== null) { lIdx = bl; break; } }
          for (var br = bi + 1; br < numBins; br++) { if (rawProf[br] !== null) { rIdx = br; break; } }
          if (lIdx >= 0 && rIdx >= 0) pyVal = rawProf[lIdx] + (rawProf[rIdx] - rawProf[lIdx]) * ((bi - lIdx) / (rIdx - lIdx));
          else if (lIdx >= 0) pyVal = rawProf[lIdx];
          else if (rIdx >= 0) pyVal = rawProf[rIdx];
          else pyVal = cfd.y - 0.04 * sc18;
        }
        deckProfileY.push({ x: pMinX + ((bi + 0.5) / numBins) * pSpan, y: pyVal });
      }
      var midBins = deckProfileY.slice(4, 21).map(function (pt) { return pt.y; }).sort(function (a, b) { return a - b; });
      var deckSurfaceY = midBins.length ? midBins[Math.floor(midBins.length * 0.5)] : (cfd.y - 0.04 * sc18);
      var bowTipY = Math.max(deckProfileY[numBins - 1].y, deckProfileY[numBins - 2].y);
      var hasSkiJump = (bowTipY - deckSurfaceY) > hullSpanX * 0.008;
      if (!hasSkiJump) {
        for (bi = 0; bi < numBins; bi++) deckProfileY[bi].y = deckSurfaceY;
      } else {
        for (bi = 0; bi < numBins; bi++) {
          if (deckProfileY[bi].y < deckSurfaceY) deckProfileY[bi].y = deckSurfaceY;
          if (bi > 0 && bi > Math.floor(numBins * 0.70) && deckProfileY[bi].y < deckProfileY[bi - 1].y) {
            deckProfileY[bi].y = deckProfileY[bi - 1].y;
          }
        }
      }
      var deckWidths = [];
      for (bi = 0; bi < numBins; bi++) deckWidths.push({ minZ: Infinity, maxZ: -Infinity, count: 0 });
      for (var n2 = 0; n2 < nodes.length; n2++) {
        var sv2 = nodes[n2].smoothVerts;
        for (var wi = 0; wi < sv2.length; wi += 8) {
          var wx = sv2[wi], wy = sv2[wi + 1], wz = sv2[wi + 2], wny = sv2[wi + 4];
          if (wny <= 0.70) continue;
          var xb = Math.floor(((wx - pMinX) / pSpan) * numBins);
          if (xb < 0 || xb >= numBins) continue;
          if (Math.abs(wy - deckProfileY[xb].y) >= 0.35 * sc18) continue;
          if (islandBox && wx >= islandBox.minX - padIX && wx <= islandBox.maxX + padIX &&
              (wz - cfd.centerZ) * islandSign >= (islandBox.minZ - cfd.centerZ) * islandSign - padIZ) continue;
          if (wz < deckWidths[xb].minZ) deckWidths[xb].minZ = wz;
          if (wz > deckWidths[xb].maxZ) deckWidths[xb].maxZ = wz;
          deckWidths[xb].count++;
        }
      }
      anchors.deckProfileY = deckProfileY;
      anchors.deckSurfaceY = deckSurfaceY;
      anchors.hasSkiJump = hasSkiJump;
      anchors.islandBox = islandBox;
      anchors.deckWidthByX = deckWidths.map(function (dw, idx) {
        return {
          x: pMinX + ((idx + 0.5) / numBins) * pSpan,
          minZ: dw.count > 0 ? dw.minZ : (cfd.centerZ - cfd.width * 0.5),
          maxZ: dw.count > 0 ? dw.maxZ : (cfd.centerZ + cfd.width * 0.5),
          count: dw.count
        };
      });
    }

    return {
      name: filename,
      format: format,
      fileSize: fileSize || 0,
      rawBounds: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ], dims: [dx, dy, dz] },
      normBounds: normBounds,
      autoAlignYaw: autoAlignYaw,
      scaleToFit: scaleToFit,
      nodes: nodes,
      totalTriangles: totalTris,
      totalVertices: totalVerts,
      archetype: archetype,
      anchors: anchors,
      hasNativeRig: hasNativeRig
    };
  }

  function toStandaloneArrayBuffer(input) {
    if (input instanceof ArrayBuffer) return input;
    if (ArrayBuffer.isView(input)) {
      return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
    }
    if (typeof input === 'string') {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(input).buffer;
      var arr = new Uint8Array(input.length);
      for (var i = 0; i < input.length; i++) arr[i] = input.charCodeAt(i) & 0xff;
      return arr.buffer;
    }
    throw new Error('Unsupported model input buffer');
  }

  async function loadModelFromBuffer(arrayBuffer, filename, baseUrl) {
    var ab = toStandaloneArrayBuffer(arrayBuffer);
    var lower = (filename || '').toLowerCase();
    var dot = lower.lastIndexOf('.');
    var ext = dot >= 0 ? lower.slice(dot) : '.glb';
    switch (ext) {
      case '.glb':  return parseGLB(ab, filename);
      case '.gltf': return await parseGLTF(ab, filename, baseUrl);
      case '.obj':  return parseOBJ(ab, filename);
      case '.stl':  return parseSTL(ab, filename);
      case '.ply':  return parsePLY(ab, filename);
      case '.gpb':  return parseGPB(ab, filename);
      default:      return parseGPB(ab, filename);
    }
  }

  AMV.Loaders = {
    parseGLB: parseGLB,
    parseGLTF: parseGLTF,
    parseOBJ: parseOBJ,
    parseSTL: parseSTL,
    parsePLY: parsePLY,
    parseGPB: parseGPB,
    loadModelFromBuffer: loadModelFromBuffer,
    buildNormalizedModel: buildNormalizedModel,
    detectArchetype: detectArchetype
  };
})(typeof window !== 'undefined' ? window : globalThis);
