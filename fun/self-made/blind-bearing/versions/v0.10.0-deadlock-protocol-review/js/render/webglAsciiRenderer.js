(function (BB) {
  'use strict';

  var CELL_PRESETS = {
    ULTRA:    [3, 5],
    FINE:     [5, 7],
    STANDARD: [6, 10],
    COARSE:   [8, 12]
  };
  BB.DENSITY_ORDER = ['ULTRA', 'FINE', 'STANDARD', 'COARSE'];

  var VS_SCENE = [
    'attribute vec3 aPos;',
    'attribute vec3 aNorm;',
    'attribute float aBank;',
    'attribute float aAccent;',
    'uniform mat4 uModel;',
    'uniform mat4 uView;',
    'uniform mat4 uProj;',
    'uniform float uDepthNear;',
    'uniform float uDepthSpan;',
    'varying vec3 vWorldPos;',
    'varying vec3 vWorldNorm;',
    'varying vec3 vViewNorm;',
    'varying float vViewDepth;',
    'varying float vBank;',
    'varying float vAccent;',
    'void main() {',
    '  vec4 worldPos = uModel * vec4(aPos, 1.0);',
    '  vWorldPos = worldPos.xyz;',
    '  vec4 viewPos = uView * worldPos;',
    '  gl_Position = uProj * viewPos;',
    '  vWorldNorm = normalize((uModel * vec4(aNorm, 0.0)).xyz);',
    '  vViewNorm = normalize((uView * vec4(vWorldNorm, 0.0)).xyz);',
    '  vViewDepth = clamp((-viewPos.z - uDepthNear) / max(uDepthSpan, 1.0), 0.0, 0.999);',
    '  vBank = aBank;',
    '  vAccent = aAccent;',
    '}'
  ].join('\n');

  var FS_LIT = [
    'precision mediump float;',
    'uniform float uObjectId;',
    'uniform float uColorClass;',
    'uniform float uEntityFlag;',
    'uniform float uIsCloudPass;',
    'uniform float uWaterClipMode;',
    'uniform float uTime;',
    'uniform float uAllyCount;',
    'uniform vec3 uAllyPos[6];',
    'uniform sampler2D uFowTex;',
    'uniform float uMapSize;',
    'uniform float uApplyFow;',
    'varying vec3 vWorldPos;',
    'varying vec3 vWorldNorm;',
    'varying vec3 vViewNorm;',
    'varying float vViewDepth;',
    'varying float vBank;',
    'varying float vAccent;',
    'void main() {',
    '  vec3 vn = normalize(vViewNorm);',
    '  float wlFoam = 0.0;',
    '  float wlWet = 0.0;',
    '  float isSinkPass = 0.0;',
    '  float sinkRelY = 99.0;',
    '  if (uWaterClipMode > 0.5 && uWaterClipMode < 1.5) {',
    '    float waveY = 0.028 * sin(vWorldPos.x * 0.42 + uTime * 1.85) + 0.022 * cos(vWorldPos.z * 0.38 - uTime * 1.45);',
    '    float relY = vWorldPos.y - waveY;',
    '    if (relY < -0.10) discard;',
    '    if (relY < 0.01) wlWet = 1.0;',
    '    else if (relY < 0.16) wlFoam = 1.0 - smoothstep(0.03, 0.16, relY);',
    '  } else if (uWaterClipMode > 1.5) {',
    '    float waveYS = 0.028 * sin(vWorldPos.x * 0.42 + uTime * 1.85) + 0.022 * cos(vWorldPos.z * 0.38 - uTime * 1.45);',
    '    sinkRelY = vWorldPos.y - waveYS;',
    '    isSinkPass = 1.0;',
    '  }',
    '  if (uIsCloudPass > 0.5) {',
    '    float minD = 9999.0;',
    '    for (int i = 0; i < 6; i++) {',
    '      if (float(i) < uAllyCount) {',
    '        float d = distance(vWorldPos.xz, uAllyPos[i].xz);',
    '        if (d < minD) minD = d;',
    '      }',
    '    }',
    '    if (minD < 7.2) discard;',
    '    float edgeSoft = clamp(abs(vn.z), 0.0, 1.0);',
    '    float prox = minD < 14.2 ? clamp((minD - 7.2) / 7.0, 0.0, 1.0) : 1.0;',
    '    float cloudKeep = prox * smoothstep(0.10, 0.48, edgeSoft);',
    '    float stip = mod(floor(gl_FragCoord.x * 0.5) * 1.0 + floor(gl_FragCoord.y * 0.5) * 2.0, 4.0) / 4.0;',
    '    if (stip > cloudKeep) discard;',
    '  }',
    '  vec3 wn = normalize(vWorldNorm);',
    '  vec3 keySun = normalize(vec3(0.45, 0.85, 0.35));',
    '  vec3 fillSun = normalize(vec3(-0.60, 0.35, -0.50));',
    '  float diffKey = max(dot(wn, keySun), 0.0);',
    '  float diffFill = max(dot(wn, fillSun), 0.0) * 0.35;',
    '  float hemi = 0.5 + 0.5 * wn.y;',
    '  float rim = pow(1.0 - clamp(abs(vn.z), 0.0, 1.0), 2.0) * 0.28;',
    '  float fxBoost = (vBank > 0.78) ? 0.14 : 0.0;',
    '  float lum = clamp(0.18 + diffKey * 0.56 + diffFill + hemi * 0.16 + rim + vAccent * 0.10 + fxBoost, 0.12, 1.0);',
    '  float bankCode = (uColorClass >= 0.0) ? ((vBank > 0.78) ? vBank : uColorClass) : vBank;',
    '  if (isSinkPass > 0.5) {',
    '    if (sinkRelY < -0.02) {',
    '      lum *= 0.54;',
    '    } else if (sinkRelY >= -0.06 && sinkRelY < 0.22) {',
    '      float sFoam = 1.0 - smoothstep(-0.02, 0.22, abs(sinkRelY - 0.04));',
    '      lum = clamp(lum * 0.50 + 0.50 + sFoam * 0.26, 0.50, 1.0);',
    '    }',
    '    bankCode = 0.93;',
    '  } else if (wlWet > 0.5) {',
    '    lum *= 0.62;',
    '    bankCode = 0.195;',
    '  } else if (wlFoam > 0.22) {',
    '    lum = clamp(lum * 0.45 + 0.55 + wlFoam * 0.25, 0.55, 1.0);',
    '    bankCode = 0.845;',
    '  }',
    '  float outFlag = uEntityFlag;',
    '  if (uApplyFow > 0.5) {',
    '    float fowVal = texture2D(uFowTex, clamp(vWorldPos.xz / max(uMapSize, 1.0), 0.001, 0.999)).r;',
    '    lum = clamp(lum * mix(0.62, 1.12, fowVal), 0.16, 1.0);',
    '    outFlag = 0.01 + clamp(fowVal, 0.0, 1.0) * 0.08;',
    '  }',
    '  gl_FragColor = vec4(lum, bankCode, outFlag, uObjectId);',
    '}'
  ].join('\n');

  var FS_NORM = [
    'precision mediump float;',
    'uniform float uIsCloudPass;',
    'uniform float uWaterClipMode;',
    'uniform float uTime;',
    'uniform float uAllyCount;',
    'uniform vec3 uAllyPos[6];',
    'varying vec3 vWorldPos;',
    'varying vec3 vViewNorm;',
    'varying float vViewDepth;',
    'void main() {',
    '  if (uWaterClipMode > 0.5 && uWaterClipMode < 1.5) {',
    '    float waveY = 0.028 * sin(vWorldPos.x * 0.42 + uTime * 1.85) + 0.022 * cos(vWorldPos.z * 0.38 - uTime * 1.45);',
    '    if ((vWorldPos.y - waveY) < -0.10) discard;',
    '  }',
    '  vec3 vnRaw = normalize(vViewNorm);',
    '  if (uIsCloudPass > 0.5) {',
    '    float minD = 9999.0;',
    '    for (int i = 0; i < 6; i++) {',
    '      if (float(i) < uAllyCount) {',
    '        float d = distance(vWorldPos.xz, uAllyPos[i].xz);',
    '        if (d < minD) minD = d;',
    '      }',
    '    }',
    '    if (minD < 7.2) discard;',
    '    float edgeSoft = clamp(abs(vnRaw.z), 0.0, 1.0);',
    '    float prox = minD < 14.2 ? clamp((minD - 7.2) / 7.0, 0.0, 1.0) : 1.0;',
    '    float cloudKeep = prox * smoothstep(0.10, 0.48, edgeSoft);',
    '    float stip = mod(floor(gl_FragCoord.x * 0.5) * 1.0 + floor(gl_FragCoord.y * 0.5) * 2.0, 4.0) / 4.0;',
    '    if (stip > cloudKeep) discard;',
    '  }',
    '  vec3 vn = vnRaw * 0.5 + 0.5;',
    '  gl_FragColor = vec4(vn, clamp(vViewDepth, 0.0, 0.999));',
    '}'
  ].join('\n');

  var VS_QUAD = [
    'attribute vec2 aQuad;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = aQuad * 0.5 + 0.5;',
    '  gl_Position = vec4(aQuad, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FS_ASCII = [
    'precision mediump float;',
    'uniform sampler2D uLit;',
    'uniform sampler2D uNorm;',
    'uniform sampler2D uAtlas;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCellSize;',
    'uniform float uAccentMode;',
    'uniform float uTime;',
    'uniform float uCrtMode;',
    'varying vec2 vUv;',
    '',
    'void main() {',
    '  vec2 pixel = gl_FragCoord.xy;',
    '  vec2 pNdc = (pixel / uResolution) * 2.0 - 1.0;',
    '  float crtVig = 1.0;',
    '  float crtEdgeCA = 0.0;',
    '  vec2 crtCaDir = vec2(0.0);',
    '  if (uCrtMode > 0.5) {',
    '    float r2 = dot(pNdc, pNdc);',
    '    vec2 warpedNdc = pNdc * (1.0 + 0.145 * r2);',
    '    vec2 wUv = warpedNdc * 0.5 + 0.5;',
    '    if (wUv.x < 0.0 || wUv.x > 1.0 || wUv.y < 0.0 || wUv.y > 1.0) {',
    '      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return;',
    '    }',
    '    pixel = wUv * uResolution;',
    '    crtVig = clamp(1.0 - smoothstep(0.58, 1.48, length(pNdc)) * 0.52, 0.36, 1.0);',
    '    crtEdgeCA = smoothstep(0.42, 1.32, length(pNdc)) * 0.0028;',
    '    crtCaDir = normalize(pNdc + vec2(0.00001)) * crtEdgeCA;',
    '  }',
    '  vec2 cellIdx = floor(pixel / uCellSize);',
    '  vec2 cellLocal = fract(pixel / uCellSize);',
    '  vec2 centerUV = clamp(((cellIdx + 0.5) * uCellSize) / uResolution, 0.001, 0.999);',
    '  vec2 bestUV = centerUV;',
    '  vec4 litC = texture2D(uLit, centerUV);',
    '  vec4 normC = texture2D(uNorm, centerUV);',
    '',
    '  if (litC.a < 0.02) {',
    '    vec2 subOff = (uCellSize * 0.22) / uResolution;',
    '    vec2 sUV; vec4 s;',
    '    sUV = clamp(centerUV + vec2(subOff.x, 0.0), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV - vec2(subOff.x, 0.0), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV + vec2(0.0, subOff.y), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV - vec2(0.0, subOff.y), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a >= 0.02) {',
    '      normC = texture2D(uNorm, bestUV);',
    '    } else {',
    '      vec2 halo = (uCellSize * 0.45) / uResolution;',
    '      float nearObj = max(',
    '        max(texture2D(uLit, clamp(centerUV + vec2(halo.x, 0.0), 0.001, 0.999)).a,',
    '            texture2D(uLit, clamp(centerUV - vec2(halo.x, 0.0), 0.001, 0.999)).a),',
    '        max(texture2D(uLit, clamp(centerUV + vec2(0.0, halo.y), 0.001, 0.999)).a,',
    '            texture2D(uLit, clamp(centerUV - vec2(0.0, halo.y), 0.001, 0.999)).a));',
    '      if (nearObj >= 0.02) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.42); return; }',
    '      discard;',
    '    }',
    '  }',
    '',
    '  float lum = litC.r;',
    '  float bank = litC.g;',
    '  float entFlag = litC.b;',
    '  float objId = litC.a;',
    '  float depthC = normC.a;',
    '',
    '  bool isCloud = (bank > 0.64 && bank < 0.76);',
    '  bool isSmoke = (bank > 0.775 && bank < 0.805);',
    '  bool isWaterlineFoam = (bank > 0.835 && bank < 0.855);',
    '  bool isSinkingShip = (bank > 0.91 && bank < 0.96);',
    '  bool isFireSprite = (bank > 0.855 && bank <= 0.91 && entFlag > 0.44 && entFlag < 0.56);',
    '  bool isSpriteFx = isCloud || isSmoke || isFireSprite;',
    '',
    '  vec2 stepX = vec2(uCellSize.x / uResolution.x, 0.0);',
    '  vec2 stepY = vec2(0.0, uCellSize.y / uResolution.y);',
    '  vec2 uvL = clamp(bestUV - stepX, 0.001, 0.999);',
    '  vec2 uvR = clamp(bestUV + stepX, 0.001, 0.999);',
    '  vec2 uvU = clamp(bestUV + stepY, 0.001, 0.999);',
    '  vec2 uvD = clamp(bestUV - stepY, 0.001, 0.999);',
    '',
    '  vec4 litL = texture2D(uLit, uvL); vec4 normL = texture2D(uNorm, uvL);',
    '  vec4 litR = texture2D(uLit, uvR); vec4 normR = texture2D(uNorm, uvR);',
    '  vec4 litU = texture2D(uLit, uvU); vec4 normU = texture2D(uNorm, uvU);',
    '  vec4 litD = texture2D(uLit, uvD); vec4 normD = texture2D(uNorm, uvD);',
    '',
    '  bool diffL = litL.a < 0.02 || abs(litL.a - objId) > 0.0028;',
    '  bool diffR = litR.a < 0.02 || abs(litR.a - objId) > 0.0028;',
    '  bool diffU = litU.a < 0.02 || abs(litU.a - objId) > 0.0028;',
    '  bool diffD = litD.a < 0.02 || abs(litD.a - objId) > 0.0028;',
    '',
    '  bool frontL = (!isSpriteFx && litL.a >= 0.02 && !(litL.g > 0.64 && litL.g < 0.805) && diffL && (normL.a + 0.0025 < depthC));',
    '  bool frontR = (!isSpriteFx && litR.a >= 0.02 && !(litR.g > 0.64 && litR.g < 0.805) && diffR && (normR.a + 0.0025 < depthC));',
    '  bool frontU = (!isSpriteFx && litU.a >= 0.02 && !(litU.g > 0.64 && litU.g < 0.805) && diffU && (normU.a + 0.0025 < depthC));',
    '  bool frontD = (!isSpriteFx && litD.a >= 0.02 && !(litD.g > 0.64 && litD.g < 0.805) && diffD && (normD.a + 0.0025 < depthC));',
    '  if (frontL || frontR || frontU || frontD) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.92); return; }',
    '',
    '  float row = (bank > 0.83 && !isSinkingShip) ? 3.0 : ((bank > 0.58 && bank <= 0.78) ? 2.0 : 0.0);',
    '  float col = floor(clamp(lum, 0.0, 0.999) * 16.0);',
    '',
    '  float extL = diffL ? 1.0 : 0.0, extR = diffR ? 1.0 : 0.0, extU = diffU ? 1.0 : 0.0, extD = diffD ? 1.0 : 0.0;',
    '  float isOuterEdge = extL + extR + extU + extD;',
    '  float sameBreak = 0.0;',
    '  vec2 intGrad = vec2(0.0);',
    '  if (!diffL && !diffR) { float gd = length(normR.rgb - normL.rgb) + abs(normR.a - normL.a) * 4.5; sameBreak = max(sameBreak, gd); intGrad.x = abs(normR.a - normL.a) + length(normR.rgb - normL.rgb); }',
    '  if (!diffU && !diffD) { float gd2 = length(normU.rgb - normD.rgb) + abs(normU.a - normD.a) * 4.5; sameBreak = max(sameBreak, gd2); intGrad.y = abs(normU.a - normD.a) + length(normU.rgb - normD.rgb); }',
    '',
    '  bool isFlatTerrain = (bank >= 0.30 && bank < 0.35);',
    '  bool isCliff = (bank >= 0.35 && bank < 0.40);',
    '  bool isLkp = (!isSinkingShip && entFlag > 0.57 && entFlag < 0.65);',
    '  bool isSubmerged = (!isSinkingShip && entFlag > 0.10 && entFlag < 0.25);',
    '  float brightness = clamp(lum * 0.94 + 0.08, 0.22, 1.0);',
    '  if (isFlatTerrain) brightness = clamp(lum * 0.62 + 0.10, 0.20, 0.68);',
    '  if (isCliff) brightness = clamp(lum * 0.90 + 0.14, 0.34, 0.94);',
    '  if (isWaterlineFoam) {',
    '    float fw = mod(floor(cellIdx.x * 0.8 + uTime * 3.5), 4.0);',
    '    row = 1.0; col = fw < 1.0 ? 8.0 : (fw < 2.0 ? 1.0 : (fw < 3.0 ? 0.0 : 8.0));',
    '    brightness = clamp(0.86 + 0.14 * sin(uTime * 4.0 + cellIdx.x), 0.78, 1.0);',
    '  } else if (isCloud) {',
    '    row = 0.0; col = floor(clamp(lum * 0.42, 0.06, 0.38) * 16.0); brightness = (bank > 0.70) ? 0.58 : 0.40;',
    '  } else if (isSmoke) {',
    '    float flick = 0.06 * sin(uTime * 3.1 + cellIdx.x * 0.9 + cellIdx.y * 0.7);',
    '    row = 0.0; col = floor(clamp(0.18 + lum * 0.32 + flick, 0.08, 0.54) * 16.0); brightness = clamp(0.46 + lum * 0.26, 0.42, 0.74);',
    '  } else if (isFireSprite) {',
    '    float ff = 0.10 * sin(uTime * 16.0 + cellIdx.x * 1.7 + cellIdx.y * 2.3);',
    '    row = 3.0; col = floor(clamp(0.32 + lum * 0.62 + ff, 0.22, 0.98) * 16.0); brightness = clamp(0.86 + lum * 0.22, 0.85, 1.0);',
    '  } else if (isOuterEdge > 0.5) {',
    '    float ex = extR + extL; float ey = extU + extD; row = 1.0;',
    '    if (ey > ex * 1.45) col = 0.0; else if (ex > ey * 1.45) col = 2.0;',
    '    else if ((extU > 0.5 && extL > 0.5) || (extD > 0.5 && extR > 0.5)) col = 4.0; else col = 5.0;',
    '    brightness = isFlatTerrain ? 0.80 : 0.98;',
    '  } else if (sameBreak > 0.36 && (bank < 0.80 || isSinkingShip) && !isFlatTerrain) {',
    '    row = 1.0;',
    '    if (intGrad.y > intGrad.x * 1.45) col = 0.0; else if (intGrad.x > intGrad.y * 1.45) col = 2.0; else col = 4.0;',
    '    brightness = clamp(0.84 + sameBreak * 0.22, 0.85, 1.0);',
    '  }',
    '',
    '  vec2 safeLocal = clamp(cellLocal, 0.04, 0.96);',
    '  float glyph = texture2D(uAtlas, vec2((col + safeLocal.x) / 16.0, (row + (1.0 - safeLocal.y)) / 4.0)).r;',
    '  float outLum = glyph * brightness * (isLkp ? 0.58 : 1.0);',
    '  vec3 color = vec3(outLum);',
    '',
    '  bool isTerrainFow = (!isSinkingShip && entFlag > 0.004 && entFlag < 0.098);',
    '  float visFow = isTerrainFow ? clamp((entFlag - 0.01) / 0.08, 0.0, 1.0) : 1.0;',
    '',
    '  if (isSubmerged) {',
    '    float softG = mix(0.36, glyph, 0.46);',
    '    float wWave = 0.5 + 0.5 * sin(pixel.x * 0.045 + pixel.y * 0.028 + uTime * 2.1) * cos(pixel.x * 0.020 - pixel.y * 0.036 - uTime * 1.4);',
    '    if (uAccentMode > 0.5) {',
    '      bool subEnemy = (entFlag >= 0.185);',
    '      vec3 bodyCol = subEnemy ? vec3(0.10, 0.03, 0.04) : vec3(0.025, 0.045, 0.065);',
    '      vec3 rimCol = subEnemy ? vec3(0.52, 0.18, 0.20) : vec3(0.18, 0.40, 0.48);',
    '      vec3 caustic = subEnemy ? vec3(0.08, 0.05, 0.06) : vec3(0.05, 0.16, 0.22);',
    '      color = mix(bodyCol, rimCol, (isOuterEdge > 0.5 ? 0.65 : 0.0) + softG * 0.18) + caustic * wWave * 0.42;',
    '    } else {',
    '      color = mix(vec3(0.04, 0.05, 0.06), vec3(0.28, 0.30, 0.32), (isOuterEdge > 0.5 ? 0.55 : 0.0) + softG * 0.14);',
    '    }',
    '  } else if (isWaterlineFoam) {',
    '    vec3 fCol = mix(vec3(0.56, 0.92, 1.0), vec3(0.96, 1.0, 1.0), 0.55 + 0.35 * sin(uTime * 4.0 + cellIdx.x));',
    '    color = (uAccentMode > 0.5 ? fCol : vec3(0.92)) * max(0.32, outLum);',
    '  } else if (uAccentMode > 0.5) {',
    '    vec3 tint = vec3(0.90, 0.93, 0.95);',
    '    if (isSinkingShip) tint = mix(vec3(0.16, 0.30, 0.38), vec3(0.72, 0.56, 0.50), clamp(entFlag, 0.0, 1.0));',
    '    else if (isFireSprite) tint = mix(vec3(0.98, 0.26, 0.08), vec3(1.00, 0.90, 0.42), smoothstep(0.68, 0.98, lum));',
    '    else if (isSmoke) tint = mix(vec3(0.38, 0.42, 0.46), vec3(0.72, 0.75, 0.78), clamp(lum, 0.0, 1.0));',
    '    else if (bank < 0.12) tint = vec3(0.76, 0.88, 0.98);',
    '    else if (bank < 0.20) tint = vec3(0.42, 0.56, 0.66);',
    '    else if (bank < 0.30) tint = vec3(0.52, 0.90, 0.86);',
    '    else if (bank < 0.35) tint = vec3(0.46, 0.74, 0.50);',
    '    else if (bank < 0.40) tint = vec3(0.86, 0.76, 0.58);',
    '    else if (bank < 0.46) tint = vec3(0.30, 0.82, 0.44);',
    '    else if (bank < 0.56) tint = vec3(0.50, 0.90, 0.46);',
    '    else if (bank < 0.64) tint = vec3(1.00, 0.88, 0.62);',
    '    else if (bank < 0.70) tint = vec3(0.66, 0.78, 0.90);',
    '    else if (bank < 0.78) tint = vec3(0.76, 0.70, 0.92);',
    '    else if (bank < 0.84) tint = vec3(0.94, 0.97, 1.00);',
    '    else tint = vec3(1.00, 0.48, 0.22);',
    '',
    '    if (isTerrainFow) {',
    '      float gray = dot(tint, vec3(0.299, 0.587, 0.114));',
    '      tint = mix(vec3(gray * 0.68), clamp(tint * 1.24, 0.0, 1.0), visFow);',
    '      outLum *= mix(0.72, 1.18, visFow);',
    '    } else if (!isSpriteFx && !isSinkingShip && bank <= 0.83) {',
    '      if (isLkp) tint = vec3(0.58, 0.68, 0.78);',
    '      else if (entFlag > 0.68 && entFlag < 0.84) tint = mix(tint, vec3(0.98, 0.48, 0.46), 0.68);',
    '      else if (entFlag > 0.26 && entFlag < 0.42) tint = mix(tint, vec3(0.68, 0.34, 0.22), 0.34);',
    '      else if (entFlag > 0.86) { float sp = 0.90 + 0.10 * sin(uTime * 5.0); tint = mix(tint, vec3(0.54, 1.00, 0.90), 0.56) * sp; }',
    '    }',
    '    color = tint * outLum;',
    '  } else {',
    '    if (isSinkingShip) {',
    '      color = vec3(outLum * mix(0.45, 1.0, clamp(entFlag, 0.0, 1.0)));',
    '    } else {',
    '      if (isTerrainFow) outLum *= mix(0.68, 1.10, visFow);',
    '      color = vec3(entFlag > 0.86 ? min(1.0, outLum * 1.18 * (0.92 + 0.08 * sin(uTime * 5.0))) : outLum);',
    '    }',
    '  }',
    '',
    '  if (uCrtMode > 0.5 && crtEdgeCA > 0.0001) {',
    '    float caR = texture2D(uLit, clamp(bestUV + crtCaDir, 0.001, 0.999)).r;',
    '    float caB = texture2D(uLit, clamp(bestUV - crtCaDir, 0.001, 0.999)).r;',
    '    color.r = mix(color.r, caR * brightness * 0.92, clamp(crtEdgeCA * 120.0, 0.0, 0.35));',
    '    color.b = mix(color.b, caB * brightness * 0.98, clamp(crtEdgeCA * 120.0, 0.0, 0.35));',
    '  }',
    '  color *= crtVig;',
    '  float outA = isSinkingShip ? clamp(entFlag, 0.0, 1.0) : (isCloud ? (0.54 * mix(0.62, 1.0, visFow)) : (isSmoke ? 0.58 : (isFireSprite ? 0.92 : (isSubmerged ? 0.82 : (isWaterlineFoam ? 0.96 : (isLkp ? 0.65 : 1.0))))));',
    '  gl_FragColor = vec4(color, outA);',
    '}'
  ].join('\n');

  var VS_OCEAN = [
    'attribute vec3 aPos;',
    'uniform mat4 uMVP;',
    'varying vec2 vWorldXZ;',
    'void main() {',
    '  vWorldXZ = aPos.xz;',
    '  gl_Position = uMVP * vec4(aPos, 1.0);',
    '}'
  ].join('\n');

  var FS_OCEAN = [
    'precision mediump float;',
    'uniform sampler2D uFowTex;',
    'uniform float uMapSize;',
    'uniform float uTime;',
    'uniform float uAccentMode;',
    'varying vec2 vWorldXZ;',
    'void main() {',
    '  float fow = texture2D(uFowTex, clamp(vWorldXZ / max(uMapSize, 1.0), 0.0, 1.0)).r;',
    '  float r1 = sin(vWorldXZ.x * 0.28 + vWorldXZ.y * 0.16 - uTime * 1.05);',
    '  float r2 = sin(vWorldXZ.x * 0.14 - vWorldXZ.y * 0.24 + uTime * 0.72);',
    '  float ripple = 0.5 + 0.5 * (r1 * 0.55 + r2 * 0.45);',
    '  vec3 fowGray = vec3(0.11, 0.13, 0.155) + vec3(0.024, 0.028, 0.032) * ripple;',
    '  vec3 deepBlue = vec3(0.15, 0.44, 0.60);',
    '  vec3 lightBlue = vec3(0.28, 0.68, 0.82);',
    '  vec3 litCol = mix(deepBlue, lightBlue, ripple * 0.85 + 0.15);',
    '  vec3 col = mix(fowGray, litCol, fow);',
    '  float frontier = smoothstep(0.02, 0.18, fow) * (1.0 - smoothstep(0.18, 0.52, fow));',
    '  col += vec3(0.07, 0.22, 0.28) * frontier * 0.60;',
    '  if (uAccentMode < 0.5) {',
    '    float g = dot(col, vec3(0.3, 0.55, 0.15));',
    '    col = vec3(g * 0.94, g * 0.98, g * 1.04);',
    '  }',
    '  float alpha = mix(0.36, 0.46, fow);',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  var VS_SURF = [
    'attribute vec3 aPos;',
    'attribute vec2 aNormal;',
    'attribute float aPhase;',
    'attribute float aEdge;',
    'attribute float aWidth;',
    'attribute float aIntensity;',
    'uniform mat4 uMVP;',
    'uniform float uTime;',
    'varying vec2 vWorldXZ;',
    'varying float vAlpha;',
    'varying float vBreak;',
    'varying float vEdge;',
    'void main() {',
    '  float cyc = fract(uTime * 0.36 + aPhase);',
    '  float wobble = sin(aPhase * 12.0 + uTime * 1.4) * 0.10;',
    '  float distOut = mix(1.65, 0.02, pow(cyc, 0.86)) + wobble + aEdge * aWidth;',
    '  vec3 p = vec3(aPos.x + aNormal.x * distOut, aPos.y + 0.008 * sin(cyc * 3.14159), aPos.z + aNormal.y * distOut);',
    '  vWorldXZ = p.xz;',
    '  vAlpha = sin(cyc * 3.14159) * aIntensity;',
    '  vBreak = smoothstep(0.68, 0.94, cyc);',
    '  vEdge = aEdge;',
    '  gl_Position = uMVP * vec4(p, 1.0);',
    '}'
  ].join('\n');

  var FS_SURF = [
    'precision mediump float;',
    'uniform sampler2D uFowTex;',
    'uniform float uMapSize;',
    'varying vec2 vWorldXZ;',
    'varying float vAlpha;',
    'varying float vBreak;',
    'varying float vEdge;',
    'void main() {',
    '  float fow = texture2D(uFowTex, clamp(vWorldXZ / max(uMapSize, 1.0), 0.0, 1.0)).r;',
    '  float ribbonShape = sin(clamp(vEdge, 0.0, 1.0) * 3.14159);',
    '  vec3 litFoam = mix(vec3(0.36, 0.86, 0.98), vec3(0.94, 0.99, 1.0), vBreak * 0.82);',
    '  vec3 dimFoam = vec3(0.42, 0.46, 0.50);',
    '  vec3 col = mix(dimFoam, litFoam, fow);',
    '  float visMul = mix(0.24, 0.84, fow);',
    '  gl_FragColor = vec4(col, clamp(vAlpha * ribbonShape * visMul, 0.0, 0.92));',
    '}'
  ].join('\n');

  var VS_LINE = [
    'attribute vec3 aPos;',
    'attribute vec4 aColor;',
    'uniform mat4 uMVP;',
    'varying vec4 vColor;',
    'varying vec2 vWorldXZ;',
    'void main() { gl_Position = uMVP * vec4(aPos, 1.0); vColor = aColor; vWorldXZ = aPos.xz; }'
  ].join('\n');

  var FS_LINE = [
    'precision mediump float;',
    'uniform sampler2D uFowTex;',
    'uniform float uMapSize;',
    'uniform float uUseFowLine;',
    'varying vec4 vColor;',
    'varying vec2 vWorldXZ;',
    'void main() {',
    '  if (uUseFowLine > 0.5) {',
    '    float fow = texture2D(uFowTex, clamp(vWorldXZ / max(uMapSize, 1.0), 0.0, 1.0)).r;',
    '    if (uUseFowLine > 1.5) {',
    '      gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(0.02, 0.25, fow));',
    '    } else {',
    '      float g = dot(vColor.rgb, vec3(0.3, 0.58, 0.12));',
    '      vec3 c = mix(vec3(g * 0.48), vColor.rgb, fow);',
    '      gl_FragColor = vec4(c, vColor.a * mix(0.38, 1.0, fow));',
    '    }',
    '  } else {',
    '    gl_FragColor = vColor;',
    '  }',
    '}'
  ].join('\n');

  var VS_DECK_MARK = [
    'attribute vec3 aPos;',
    'attribute vec4 aColor;',
    'uniform mat4 uModel;',
    'uniform mat4 uView;',
    'uniform mat4 uProj;',
    'uniform float uDepthNear;',
    'uniform float uDepthSpan;',
    'varying vec4 vColor;',
    'varying float vViewDepth;',
    'void main() {',
    '  vec4 viewPos = uView * uModel * vec4(aPos, 1.0);',
    '  gl_Position = uProj * viewPos;',
    '  vViewDepth = (-viewPos.z - uDepthNear) / uDepthSpan;',
    '  vColor = aColor;',
    '}'
  ].join('\n');

  var FS_DECK_MARK = [
    'precision mediump float;',
    'uniform sampler2D uLit;',
    'uniform sampler2D uNorm;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCellSize;',
    'uniform float uShipObjId;',
    'uniform float uDepthTol;',
    'uniform float uAlphaMul;',
    'uniform float uAccentMode;',
    'varying vec4 vColor;',
    'varying float vViewDepth;',
    'void main() {',
    '  vec2 safeRes = max(uResolution, vec2(1.0));',
    '  vec2 uv = clamp(gl_FragCoord.xy / safeRes, 0.001, 0.999);',
    '  float pixObjId = texture2D(uLit, uv).a;',
    '  if (pixObjId < 0.02 || abs(pixObjId - uShipObjId) > 0.003) discard;',
    '  vec2 safeCell = max(uCellSize, vec2(1.0));',
    '  vec2 cellIdx = floor(gl_FragCoord.xy / safeCell);',
    '  vec2 cellUv = clamp(((cellIdx + 0.5) * safeCell) / safeRes, 0.001, 0.999);',
    '  float cellObjId = texture2D(uLit, cellUv).a;',
    '  if (cellObjId >= 0.02 && abs(cellObjId - uShipObjId) > 0.003) discard;',
    '  float sceneDepth = texture2D(uNorm, uv).a;',
    '  if (sceneDepth >= 0.996) discard;',
    '  if (vViewDepth > sceneDepth + uDepthTol) discard;',
    '  vec3 col = vColor.rgb;',
    '  if (uAccentMode < 0.5) {',
    '    float g = dot(col, vec3(0.299, 0.587, 0.114));',
    '    col = vec3(g);',
    '  }',
    '  gl_FragColor = vec4(col, vColor.a * uAlphaMul);',
    '}'
  ].join('\n');

  var VS_FX_PLUME = [
    'attribute vec3 aPos;',
    'attribute vec2 aUV;',
    'attribute vec4 aMeta;',
    'uniform mat4 uView;',
    'uniform mat4 uProj;',
    'uniform float uDepthNear;',
    'uniform float uDepthSpan;',
    'varying vec2 vUV;',
    'varying vec4 vMeta;',
    'varying float vViewDepth;',
    'void main() {',
    '  vec4 viewPos = uView * vec4(aPos, 1.0);',
    '  gl_Position = uProj * viewPos;',
    '  vViewDepth = (-viewPos.z - uDepthNear) / uDepthSpan;',
    '  vUV = aUV;',
    '  vMeta = aMeta;',
    '}'
  ].join('\n');

  var FS_FX_PLUME = [
    'precision mediump float;',
    'uniform sampler2D uNorm;',
    'uniform sampler2D uAtlas;',
    'uniform vec2 uResolution;',
    'uniform float uTime;',
    'uniform float uDepthSoft;',
    'uniform float uAccentMode;',
    'uniform float uDpr;',
    'varying vec2 vUV;',
    'varying vec4 vMeta;',
    'varying float vViewDepth;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'float vnoise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash21(i);',
    '  float b = hash21(i + vec2(1.0, 0.0));',
    '  float c = hash21(i + vec2(0.0, 1.0));',
    '  float d = hash21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
    '}',
    '',
    'float fbm(vec2 p) {',
    '  float v = 0.0;',
    '  float a = 0.5;',
    '  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);',
    '  for (int i = 0; i < 4; i++) {',
    '    v += a * vnoise(p);',
    '    p = rot * p * 2.03 + vec2(17.1, 31.7);',
    '    a *= 0.5;',
    '  }',
    '  return v;',
    '}',
    '',
    'float microAsciiGrain(float val, bool isFire) {',
    '  vec2 microCell = vec2(3.2, 4.6) * max(1.0, uDpr);',
    '  vec2 mLocal = fract(gl_FragCoord.xy / microCell);',
    '  float mRow = isFire ? 3.0 : 0.0;',
    '  float mCol = floor(clamp(val, 0.0, 0.99) * 16.0);',
    '  vec2 mUv = vec2((mCol + clamp(mLocal.x, 0.08, 0.92)) / 16.0, (mRow + (1.0 - clamp(mLocal.y, 0.08, 0.92))) / 4.0);',
    '  float mg = texture2D(uAtlas, mUv).r;',
    '  return mix(1.0, 0.56 + 0.56 * mg, 0.44);',
    '}',
    '',
    'void main() {',
    '  vec2 scUv = clamp(gl_FragCoord.xy / max(uResolution, vec2(1.0)), 0.001, 0.999);',
    '  float sceneDepth = texture2D(uNorm, scUv).a;',
    '  float depthFade = 1.0;',
    '  if (sceneDepth < 0.996) {',
    '    depthFade = smoothstep(-uDepthSoft * 0.45, uDepthSoft * 1.25, sceneDepth - vViewDepth);',
    '    if (depthFade <= 0.01) discard;',
    '  }',
    '',
    '  float fxType = vMeta.x;',
    '  float seed = vMeta.y;',
    '  float life = vMeta.z;',
    '  float heat = vMeta.w;',
    '  vec3 col = vec3(0.0);',
    '  float alpha = 0.0;',
    '',
    '  if (fxType < 0.5) {',
    '    // Mode 0: Domain-warped turbulent multi-tongue naval fuel fire + soot tips + embers',
    '    vec2 p = vec2((vUV.x - 0.5) * 2.25, vUV.y);',
    '    float sway = sin(uTime * 3.1 + p.y * 6.0 + seed * 6.283) * 0.16 * p.y;',
    '    float w1 = fbm(vec2(p.x * 2.8 + seed * 3.7, p.y * 2.4 - uTime * 2.9 + seed * 2.1)) - 0.5;',
    '    float w2 = fbm(vec2(p.x * 5.2 - seed * 4.3, p.y * 4.4 - uTime * 4.2)) - 0.5;',
    '    vec2 wp = vec2(p.x + sway + (w1 * 0.58 + w2 * 0.30) * (0.30 + 0.95 * p.y), p.y + w1 * 0.14);',
    '    float n1 = fbm(vec2(wp.x * 3.2 + seed * 7.1, wp.y * 2.8 - uTime * 3.4 + seed * 3.3));',
    '    float n2 = fbm(vec2(wp.x * 6.8 - seed * 5.2, wp.y * 6.2 - uTime * 5.3));',
    '    float turb = n1 * 0.56 + n2 * 0.44;',
    '    // Rounded irregular fuel-fire base hugging steel deck tightly and tapering into licking tongues',
    '    float widthAtY = mix(0.88, 0.24, pow(clamp(wp.y, 0.0, 1.0), 0.72));',
    '    float xDist = abs(wp.x) / max(0.10, widthAtY);',
    '    float baseCut = smoothstep(0.0, 0.06, p.y);',
    '    float topCut = smoothstep(1.04, 0.14, p.y);',
    '    float shape = (1.0 - smoothstep(0.05, 1.0, xDist)) * baseCut * topCut;',
    '    float erosion = smoothstep(0.24, 0.96, p.y) * (1.0 - n2) * 0.92;',
    '    float flameVal = shape * 1.08 + (turb - 0.49) * 1.44 * (0.20 + 0.88 * p.y) * baseCut - erosion;',
    '    float flameAlpha = smoothstep(0.15, 0.32, flameVal) * smoothstep(1.0, 0.74, p.y);',
    '    float t = clamp((flameVal - 0.14) * 1.35 * (1.0 - 0.50 * p.y), 0.0, 1.0);',
    '    vec3 sootEdge = vec3(0.08, 0.07, 0.08);',
    '    vec3 rust = vec3(0.38, 0.11, 0.03);',
    '    vec3 amber = vec3(0.74, 0.30, 0.07);',
    '    vec3 ochre = vec3(0.90, 0.58, 0.22);',
    '    vec3 fireCol = (t < 0.38) ? mix(rust, amber, t / 0.38) : mix(amber, ochre, clamp((t - 0.38) / 0.62, 0.0, 1.0));',
    '    vec2 coreP = vec2(wp.x * 2.5, (p.y - 0.16) * 4.2);',
    '    float core = exp(-dot(coreP, coreP)) * heat * smoothstep(0.12, 0.35, flameVal);',
    '    fireCol = mix(fireCol, ochre, clamp(core * 0.55, 0.0, 0.55));',
    '    // Dark soot blend on licking upper tips transitioning into oil smoke',
    '    float sootMix = smoothstep(0.42, 0.95, p.y) * smoothstep(0.55, 0.16, flameVal);',
    '    fireCol = mix(fireCol, sootEdge, clamp(sootMix * 0.84, 0.0, 0.84));',
    '    // Crisp rising ember sparks (boosted on hotter fires)',
    '    vec2 eGrid = vec2(p.x * 8.5 + sin(uTime * 1.9 + seed) * 0.45, p.y * 7.5 - uTime * 2.5 + seed * 11.0);',
    '    vec2 eCell = floor(eGrid);',
    '    vec2 eF = fract(eGrid) - 0.5;',
    '    float eRnd = hash21(eCell + floor(seed * 23.0));',
    '    vec2 eOff = vec2(hash21(eCell + 3.1) - 0.5, hash21(eCell + 7.7) - 0.5) * 0.48;',
    '    float eThresh = heat > 0.72 ? 0.855 : 0.895;',
    '    float emberAlpha = step(eThresh, eRnd) * smoothstep(0.22, 0.04, length(eF - eOff)) * smoothstep(0.18, 0.46, p.y) * smoothstep(1.0, 0.56, p.y) * 0.86 * life;',
    '    float grain = microAsciiGrain(clamp(0.28 + t * 0.65, 0.0, 0.99), true);',
    '    col = mix(fireCol * grain, vec3(0.96, 0.60, 0.22), clamp(emberAlpha, 0.0, 0.92));',
    '    alpha = clamp(flameAlpha * 0.86 * life + emberAlpha, 0.0, 0.92) * depthFade;',
    '  } else if (fxType < 1.5) {',
    '    // Mode 1: 4-tier smokeStyle ramp (0.62 faint wispy gray -> 1.44 pitch-black thick oil smoke)',
    '    float smokeStyle = clamp((fxType - 0.55) / 0.90, 0.0, 1.0);',
    '    vec2 sp = (vUV - 0.5) * 2.0;',
    '    float r = length(sp);',
    '    vec2 warp = vec2(fbm(sp * 1.8 + vec2(seed * 5.3, uTime * 0.12)), fbm(sp * 1.8 + vec2(9.2 - seed * 3.7, -uTime * 0.10))) - 0.5;',
    '    float n = fbm(sp * 2.35 + warp * 0.95 + vec2(seed * 4.1, -uTime * 0.16));',
    '    float nTop = fbm((sp + vec2(-0.10, 0.18)) * 2.35 + warp * 0.95 + vec2(seed * 4.1, -uTime * 0.16));',
    '    float edgeSoft = mix(0.14, 0.30, smokeStyle);',
    '    float edgeMask = smoothstep(1.02, edgeSoft, r + (0.48 - n) * mix(0.72, 0.52, smokeStyle));',
    '    float shade = clamp(0.45 + (n - nTop) * 1.65 + sp.y * 0.26, 0.0, 1.0);',
    '    vec3 soot = mix(vec3(0.24, 0.27, 0.30), vec3(0.025, 0.028, 0.035), smokeStyle);',
    '    vec3 ash  = mix(vec3(0.42, 0.46, 0.50), vec3(0.075, 0.082, 0.095), smokeStyle);',
    '    vec3 rim  = mix(vec3(0.62, 0.66, 0.70), vec3(0.14, 0.15, 0.17), smokeStyle);',
    '    vec3 smokeCol = (shade < 0.5) ? mix(soot, ash, shade * 2.0) : mix(ash, rim, (shade - 0.5) * 2.0);',
    '    smokeCol += vec3(0.44, 0.17, 0.05) * heat * smoothstep(0.68, 0.04, vUV.y) * (0.35 + 0.65 * n);',
    '    float fadeIn = smoothstep(0.0, 0.12, life);',
    '    float fadeOut = smoothstep(1.0, 0.36, life);',
    '    float grain = microAsciiGrain(clamp(0.18 + n * 0.52, 0.0, 0.99), false);',
    '    col = smokeCol * grain;',
    '    float densityAlpha = mix(0.36, 0.88, smokeStyle);',
    '    alpha = edgeMask * fadeIn * fadeOut * densityAlpha * depthFade;',
    '  } else if (fxType < 2.5) {',
    '    // Mode 2: High-resolution foamy sea-spray splash',
    '    vec2 sp = vec2((vUV.x - 0.5) * 2.0, vUV.y);',
    '    float wY = mix(0.85, 0.32, pow(clamp(sp.y, 0.0, 1.0), 0.65));',
    '    float xD = abs(sp.x) / max(0.10, wY);',
    '    float nS = fbm(vec2(sp.x * 3.4 + seed * 4.7, sp.y * 2.8 - uTime * 2.2));',
    '    float mask = (1.0 - xD * xD) * smoothstep(0.0, 0.12, sp.y) * smoothstep(1.0, 0.16, sp.y);',
    '    float spray = smoothstep(0.06, 0.42, mask + (nS - 0.44) * 0.65);',
    '    float fadeEnv = smoothstep(0.0, 0.10, life) * smoothstep(1.0, 0.30, life);',
    '    vec3 foamCol = mix(vec3(0.42, 0.66, 0.76), vec3(0.84, 0.90, 0.94), clamp(nS * 0.8 + sp.y * 0.35, 0.0, 1.0));',
    '    col = foamCol * microAsciiGrain(clamp(0.28 + nS * 0.55, 0.0, 0.99), false);',
    '    alpha = clamp(spray * fadeEnv * 0.74, 0.0, 0.82) * depthFade;',
    '  } else if (fxType < 3.5) {',
    '    // Mode 3: Expanding turbulent spherical explosive fireball (ordnance detonation)',
    '    vec2 sp = (vUV - 0.5) * 2.0;',
    '    float r = length(sp);',
    '    vec2 dir = normalize(sp + vec2(0.0001));',
    '    vec2 warp = vec2(fbm(sp * 2.1 + vec2(seed * 4.3, -uTime * 0.8)), fbm(sp * 2.1 + vec2(7.7 - seed * 3.1, uTime * 0.7))) - 0.5;',
    '    float n1 = fbm(sp * 2.9 + warp * 1.15 + dir * (-life * 1.4) + vec2(seed * 3.9, uTime * 0.5));',
    '    float n2 = fbm(sp * 5.8 + warp * 0.65 - vec2(uTime * 0.9, seed * 2.7));',
    '    float turb = n1 * 0.62 + n2 * 0.38;',
    '    float ballR = mix(0.48, 0.98, pow(clamp(life, 0.0, 1.0), 0.52));',
    '    float edge = ballR - r + (turb - 0.48) * 0.58;',
    '    float mask = smoothstep(-0.08, 0.16, edge);',
    '    float zSph = sqrt(max(0.0, 1.0 - clamp((r / max(0.2, ballR)), 0.0, 1.0) * clamp((r / max(0.2, ballR)), 0.0, 1.0)));',
    '    float blastHeat = clamp(heat * (1.0 - life * 0.86) * (0.58 + 0.55 * zSph + (turb - 0.46) * 1.25), 0.0, 1.0);',
    '    vec3 soot = vec3(0.09, 0.09, 0.11);',
    '    vec3 rust = vec3(0.48, 0.14, 0.04);',
    '    vec3 amber = vec3(0.86, 0.36, 0.08);',
    '    vec3 goldCore = vec3(1.00, 0.84, 0.48);',
    '    vec3 fCol = (blastHeat < 0.30) ? mix(soot, rust, blastHeat / 0.30) : ((blastHeat < 0.66) ? mix(rust, amber, (blastHeat - 0.30) / 0.36) : mix(amber, goldCore, (blastHeat - 0.66) / 0.34));',
    '    float sootCrack = smoothstep(0.56, 0.24, n2) * smoothstep(0.22, 0.72, life) * (1.0 - zSph * 0.42);',
    '    fCol = mix(fCol, soot, clamp(sootCrack * 0.78, 0.0, 0.82));',
    '    if (life < 0.42) {',
    '      float coreFlash = exp(-dot(sp, sp) * 5.2) * (1.0 - life / 0.42);',
    '      fCol = mix(fCol, vec3(1.0, 0.94, 0.72), clamp(coreFlash * 0.82, 0.0, 0.82));',
    '    }',
    '    if (life > 0.65) {',
    '      fCol = mix(fCol, vec3(0.14, 0.14, 0.16), smoothstep(0.65, 1.0, life) * 0.78);',
    '    }',
    '    float fadeEnv = smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.54, life);',
    '    float grain = microAsciiGrain(clamp(0.22 + blastHeat * 0.72, 0.0, 0.99), blastHeat > 0.35);',
    '    col = fCol * grain;',
    '    alpha = clamp(mask * fadeEnv * 0.94, 0.0, 0.94) * depthFade;',
    '  } else {',
    '    // Mode 4: Ballistic tumbling flying debris shards & incandescent sparks',
    '    vec2 sp = (vUV - 0.5) * 2.0;',
    '    float ang = seed * 6.28318 + uTime * (4.0 + fract(seed * 7.3) * 8.0);',
    '    float cs = cos(ang), sn = sin(ang);',
    '    vec2 rp = vec2(sp.x * cs - sp.y * sn, sp.x * sn + sp.y * cs);',
    '    if (heat > 0.80) {',
    '      float dSpk = length(vec2(rp.x * 1.45, rp.y * 0.90));',
    '      float mSpk = smoothstep(0.88, 0.18, dSpk);',
    '      col = mix(vec3(0.86, 0.36, 0.08), vec3(0.96, 0.64, 0.24), clamp(1.0 - dSpk, 0.0, 1.0));',
    '      alpha = mSpk * smoothstep(1.0, 0.15, life) * 0.92 * depthFade;',
    '    } else {',
    '      float poly = max(abs(rp.x) * 1.35 + abs(rp.y) * 0.45, abs(rp.y) * 1.65 + (rp.x * 0.25));',
    '      float mShd = smoothstep(0.86, 0.54, poly);',
    '      float hotEdge = smoothstep(0.32, 0.80, poly) * smoothstep(0.0, 0.25, rp.x + 0.35);',
    '      col = vec3(0.14, 0.15, 0.17) + vec3(0.82, 0.34, 0.10) * heat * hotEdge * 0.88;',
    '      alpha = mShd * smoothstep(1.0, 0.20, life) * 0.94 * depthFade;',
    '    }',
    '  }',
    '',
    '  if (alpha <= 0.008) discard;',
    '  if (uAccentMode < 0.5) {',
    '    float g = dot(col, vec3(0.299, 0.587, 0.114));',
    '    col = vec3(g);',
    '  }',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  var VS_DEADLOCK_WALL = [
    'attribute vec3 aPos;',
    'attribute vec2 aWallUV;',
    'uniform mat4 uMVP;',
    'varying vec2 vUV;',
    'void main() {',
    '  vUV = aWallUV;',
    '  gl_Position = uMVP * vec4(aPos, 1.0);',
    '}'
  ].join('\n');

  var FS_DEADLOCK_WALL = [
    'precision mediump float;',
    'uniform vec3 uWallColor;',
    'uniform float uTime;',
    'uniform float uPulse;',
    'varying vec2 vUV;',
    'void main() {',
    '  float h = clamp(vUV.y, 0.0, 1.0);',
    '  float baseGlow = pow(1.0 - h, 2.2) * 0.52;',
    '  float topRim = smoothstep(0.90, 0.995, h) * 0.42;',
    '  float scan1 = pow(0.5 + 0.5 * sin((h * 2.4 - uTime * 0.85) * 6.28318), 8.0) * 0.24;',
    '  float scan2 = pow(0.5 + 0.5 * sin((h * 6.0 - uTime * 1.4) * 6.28318), 10.0) * 0.14;',
    '  float gridU = smoothstep(0.94, 0.995, abs(sin(vUV.x * 24.0 * 3.14159))) * 0.16 * (1.0 - h * 0.45);',
    '  float bodyFade = (1.0 - h * 0.72) * 0.12;',
    '  float alpha = clamp((baseGlow + topRim + scan1 + scan2 + gridU + bodyFade) * uPulse, 0.0, 0.78);',
    '  vec3 col = mix(uWallColor, vec3(1.0, 0.97, 0.90), clamp(topRim * 0.9 + scan1 * 0.65 + baseGlow * 0.35, 0.0, 0.68));',
    '  gl_FragColor = vec4(col, alpha);',
    '}'
  ].join('\n');

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    return prog;
  }

  function getProgramLocations(gl, prog, uniforms, attribs) {
    var loc = { u: {}, a: {} };
    for (var i = 0; i < uniforms.length; i++) {
      var uName = uniforms[i];
      loc.u[uName] = gl.getUniformLocation(prog, uName) || gl.getUniformLocation(prog, uName + '[0]');
    }
    for (var j = 0; j < attribs.length; j++) loc.a[attribs[j]] = gl.getAttribLocation(prog, attribs[j]);
    return loc;
  }

  function createGlyphAtlasTexture(gl) {
    var canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var banks = [
      ' .,:-=+*oOHM#0@WN',
      '-=|I/\\+X~_^v<>*#',
      ' .,:;|/I[H]NM#0O@',
      ' .:+*xX#%0O@&$#@'
    ];
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    ctx.font = '900 106px "JetBrains Mono", "Fira Code", "Consolas", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var row = 0; row < 4; row++) {
      var chars = banks[row];
      ctx.lineWidth = (row === 1) ? 4.0 : 2.0;
      for (var col = 0; col < 16; col++) {
        var ch = chars.charAt(col) || ' ';
        if (ch === ' ') continue;
        ctx.save();
        ctx.translate(col * 64 + 32, row * 128 + 66);
        ctx.scale(row === 1 ? 1.05 : 1.14, 1.0);
        ctx.fillText(ch, 0, 0);
        ctx.strokeText(ch, 0, 0);
        ctx.restore();
      }
    }

    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  function createFBO(gl, width, height) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    var rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    var fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo: fbo, tex: tex, rb: rb };
  }

  function deleteFBO(gl, obj) {
    if (!obj) return;
    if (obj.fbo) gl.deleteFramebuffer(obj.fbo);
    if (obj.tex) gl.deleteTexture(obj.tex);
    if (obj.rb) gl.deleteRenderbuffer(obj.rb);
  }

  BB.WebGLAsciiRenderer = function (canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.fallback2d = false;
    this.density = 'ULTRA';
    this.userDensityOverride = false;
    this.accentMode = true;
    this.showGrid = false;
    this.showWeather = true;
    this.dpr = 1;
    this.startTime = performance.now();
    this.lastAnimTime = performance.now();

    var savedAnimSpeed = 'SLOW';
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('bb_anim_speed') === 'FAST') {
        savedAnimSpeed = 'FAST';
      }
    } catch (e) { /* ignore */ }
    this.animSpeedMode = savedAnimSpeed;

    this.camera = {
      targetX: 150,
      targetZ: 248,
      distance: 72,
      yaw: 0.0,
      pitch: 0.78,
      goalX: null,
      goalZ: null,
      goalDistance: null,
      goalPitch: null,
      goalYaw: null
    };

    this.shipVisuals = {};
    this.spin360ShipId = null;
    this.activeProjectiles = [];
    this.fadingTrails = [];
    this.activeAirMissions = [];
    this.impactBursts = [];
    this.debrisParticles = [];
    this.sinkingShips = {};
    this.liveShipCache = {};
    this.critDeckBlastTimers = {};
    this.lastGlobalDeckPopMs = 0;
    this.deadlockWallBuf = null;
    this.deadlockWallCount = 0;
    this.deadlockWallKey = '';
    this.inTransitCapIds = {};
    this.liveAirCoords = [];
    this.visibleCarrierDeckDraws = [];
    this.crtMode = false;
    this.fowGridN = 200;
    this.fowPixels = new Uint8Array(this.fowGridN * this.fowGridN * 4);
    this.fowTex = null;
    this.lastFowUpdateMs = 0;
    this.lastFowPhase = null;
    this.oceanBuf = null;
    this.shoreSurfBuf = null;
    this.shoreSurfCount = 0;
    this.allyPosUniform = new Float32Array(18);
    this.allyCount = 0;

    this.shipPartCache = {};
    this.factionModelCache = {};
    this.loadedUnitCount = 0;
    this.sharedMeshes = {};
    this.carrierFighterLoaded = false;
    this.fighterExhausts = [
      { x: -0.14, y: 0.025, z: 0.02 },
      { x: -0.14, y: 0.025, z: -0.02 }
    ];
    this.islandMeshes = [];
    this.weatherMeshes = { fog: null, storm: null };
    this.lineBuffers = {
      coastlines: { buf: null, count: 0 },
      weatherLines: { buf: null, count: 0 },
      grid: { buf: null, count: 0 },
      oceanWaves: { buf: null, count: 0 },
      tactical: { buf: null, count: 0 }
    };

    this.lastView = BB.Math3D.mat4Create();
    this.lastProj = BB.Math3D.mat4Create();
    this.lastVP = BB.Math3D.mat4Create();
    this.lastInvVP = BB.Math3D.mat4Create();
    this.init();
  };

  BB.WebGLAsciiRenderer.prototype.setCrtMode = function (on) {
    this.crtMode = !!on;
  };

  BB.WebGLAsciiRenderer.prototype.forceFowRefresh = function () {
    this.lastFowUpdateMs = 0;
  };

  BB.WebGLAsciiRenderer.prototype.getLiveAirPositions = function (side) {
    if (!this.liveAirCoords || !this.liveAirCoords.length) return [];
    if (!side) return this.liveAirCoords.slice();
    return this.liveAirCoords.filter(function (a) { return a.side === side; });
  };

  BB.WebGLAsciiRenderer.prototype.getAnimSpeedMode = function () {
    return this.animSpeedMode || 'SLOW';
  };

  BB.WebGLAsciiRenderer.prototype.getSpeedMultiplier = function () {
    return this.animSpeedMode === 'FAST' ? 3.5 : 1.0;
  };

  BB.WebGLAsciiRenderer.prototype.setAnimSpeedMode = function (mode) {
    this.animSpeedMode = (mode === 'FAST') ? 'FAST' : 'SLOW';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bb_anim_speed', this.animSpeedMode);
      }
    } catch (e) { /* ignore */ }
    return this.animSpeedMode;
  };

  BB.WebGLAsciiRenderer.prototype.toggleAnimSpeedMode = function () {
    return this.setAnimSpeedMode(this.animSpeedMode === 'FAST' ? 'SLOW' : 'FAST');
  };

  BB.WebGLAsciiRenderer.prototype.detectOptimalDensity = function (gl) {
    var maxTex = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 2048;
    var pxArea = (window.innerWidth || 1280) * (window.innerHeight || 720) * (window.devicePixelRatio || 1);
    if (maxTex >= 2048 && pxArea <= 9500000) return 'ULTRA';
    return 'FINE';
  };

  BB.WebGLAsciiRenderer.prototype.computeDynScale = function (camDist) {
    if (camDist <= 78.0) return 1.0;
    if (camDist <= 200.0) return 1.0 + (camDist - 78.0) * 0.0026;
    return Math.min(1.48, 1.3172 + (camDist - 200.0) * 0.0009);
  };

  BB.WebGLAsciiRenderer.prototype.getShipDraftY = function (ship) {
    if (!ship) return 0.0;
    if (ship.submerged) return BB.SUBSURFACE_Y !== undefined ? BB.SUBSURFACE_Y : -0.82;
    var len = ship.length || 6.8;
    if (ship.classId === 'SS') return 0.12;
    if (ship.classId === 'FSG') return -0.040 * len;
    return -0.036 * len; // CV, BB, CA, DD
  };

  BB.WebGLAsciiRenderer.prototype.isCapZoneInTransit = function (capId) {
    return !!(capId && this.inTransitCapIds && this.inTransitCapIds[capId]);
  };

  BB.WebGLAsciiRenderer.prototype.init = function () {
    var opts = { alpha: false, antialias: false, depth: true, preserveDrawingBuffer: false };
    var gl = this.canvas.getContext('webgl', opts) || this.canvas.getContext('experimental-webgl', opts);
    if (!gl) {
      this.fallback2d = true;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }
    this.gl = gl;
    if (!this.userDensityOverride) {
      this.density = this.detectOptimalDensity(gl);
    }

    this.litProg = createProgram(gl, VS_SCENE, FS_LIT);
    this.normProg = createProgram(gl, VS_SCENE, FS_NORM);
    this.asciiProg = createProgram(gl, VS_QUAD, FS_ASCII);
    this.lineProg = createProgram(gl, VS_LINE, FS_LINE);
    this.deckMarkProg = createProgram(gl, VS_DECK_MARK, FS_DECK_MARK);
    this.fxPlumeProg = createProgram(gl, VS_FX_PLUME, FS_FX_PLUME);
    this.oceanProg = createProgram(gl, VS_OCEAN, FS_OCEAN);
    this.surfProg = createProgram(gl, VS_SURF, FS_SURF);
    this.deadlockWallProg = createProgram(gl, VS_DEADLOCK_WALL, FS_DEADLOCK_WALL);
    if (!this.litProg || !this.normProg || !this.asciiProg || !this.lineProg || !this.oceanProg || !this.surfProg || !this.deadlockWallProg) {
      this.fallback2d = true;
      this.gl = null;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }

    var litU = ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uObjectId', 'uColorClass', 'uEntityFlag', 'uIsCloudPass', 'uWaterClipMode', 'uTime', 'uAllyCount', 'uAllyPos', 'uFowTex', 'uMapSize', 'uApplyFow'];
    var normU = ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uIsCloudPass', 'uWaterClipMode', 'uTime', 'uAllyCount', 'uAllyPos'];
    var sceneA = ['aPos', 'aNorm', 'aBank', 'aAccent'];
    this.litLoc = getProgramLocations(gl, this.litProg, litU, sceneA);
    this.normLoc = getProgramLocations(gl, this.normProg, normU, sceneA);
    this.asciiLoc = getProgramLocations(gl, this.asciiProg, ['uLit', 'uNorm', 'uAtlas', 'uResolution', 'uCellSize', 'uAccentMode', 'uTime', 'uCrtMode'], ['aQuad']);
    this.lineLoc = getProgramLocations(gl, this.lineProg, ['uMVP', 'uFowTex', 'uMapSize', 'uUseFowLine'], ['aPos', 'aColor']);
    this.deckMarkLoc = this.deckMarkProg ? getProgramLocations(gl, this.deckMarkProg, ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uLit', 'uNorm', 'uResolution', 'uCellSize', 'uShipObjId', 'uDepthTol', 'uAlphaMul', 'uAccentMode'], ['aPos', 'aColor']) : null;
    this.fxPlumeLoc = this.fxPlumeProg ? getProgramLocations(gl, this.fxPlumeProg, ['uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uNorm', 'uAtlas', 'uResolution', 'uTime', 'uDepthSoft', 'uAccentMode', 'uDpr'], ['aPos', 'aUV', 'aMeta']) : null;
    this.fxPlumeBuf = gl.createBuffer();
    this.fxPlumeQuads = [];
    this.oceanLoc = getProgramLocations(gl, this.oceanProg, ['uMVP', 'uFowTex', 'uMapSize', 'uTime', 'uAccentMode'], ['aPos']);
    this.surfLoc = getProgramLocations(gl, this.surfProg, ['uMVP', 'uFowTex', 'uMapSize', 'uTime'], ['aPos', 'aNormal', 'aPhase', 'aEdge', 'aWidth', 'aIntensity']);
    this.deadlockWallLoc = getProgramLocations(gl, this.deadlockWallProg, ['uMVP', 'uWallColor', 'uTime', 'uPulse'], ['aPos', 'aWallUV']);

    this.atlasTex = createGlyphAtlasTexture(gl);
    this.fowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fowTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (var fi = 0; fi < this.fowGridN * this.fowGridN; fi++) {
      this.fowPixels[fi * 4] = 255;
      this.fowPixels[fi * 4 + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.fowGridN, this.fowGridN, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.fowPixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    var Msz = BB.MAP_SIZE || 300;
    this.oceanBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.oceanBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      0, -0.02, 0, Msz, -0.02, 0, Msz, -0.02, Msz,
      0, -0.02, 0, Msz, -0.02, Msz, 0, -0.02, Msz
    ]), gl.STATIC_DRAW);

    this.buildReusableCaches();
    this.uploadLines('grid', BB.MeshLibrary.buildGridLines(), false);
    this.resize(this.canvas.clientWidth || window.innerWidth, this.canvas.clientHeight || window.innerHeight);
  };

  BB.WebGLAsciiRenderer.prototype.uploadMesh = function (float32) {
    if (!this.gl || !float32 || float32.length === 0) return { buf: null, count: 0 };
    var gl = this.gl;
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, gl.STATIC_DRAW);
    return { buf: buf, count: float32.length / 8 };
  };

  BB.WebGLAsciiRenderer.prototype.deleteMesh = function (item) {
    if (this.gl && item && item.buf) this.gl.deleteBuffer(item.buf);
  };

  BB.WebGLAsciiRenderer.prototype.uploadDeckMarkings = function (markData) {
    if (!this.gl || !markData) return null;
    var gl = this.gl;
    var makeItem = function (f32) {
      if (!f32 || f32.length === 0) return { buf: null, count: 0 };
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
      return { buf: buf, count: f32.length / 7 };
    };
    return {
      tarmac: makeItem(markData.tarmac),
      lines: makeItem(markData.lines)
    };
  };

  BB.WebGLAsciiRenderer.prototype.deleteDeckMarkings = function (dm) {
    if (!this.gl || !dm) return;
    if (dm.tarmac && dm.tarmac.buf) this.gl.deleteBuffer(dm.tarmac.buf);
    if (dm.lines && dm.lines.buf) this.gl.deleteBuffer(dm.lines.buf);
  };

  BB.WebGLAsciiRenderer.prototype.getShipFaction = function (ship) {
    if (!ship) return 'UFN';
    var v = ship.variantId && BB.getVariant ? BB.getVariant(ship.variantId) : null;
    if (v && v.faction) return v.faction;
    return ship.side === 'RED' ? 'CRN' : 'UFN';
  };

  BB.WebGLAsciiRenderer.prototype.buildReusableCaches = function () {
    for (var i = 0; i < BB.CLASS_ORDER.length; i++) {
      var clsId = BB.CLASS_ORDER[i];
      var cls = BB.CLASSES && BB.CLASSES[clsId];
      var parts = BB.MeshLibrary.buildShipParts(clsId);
      var secItems = parts.sections.map(this.uploadMesh.bind(this));
      var turretItems = [];
      for (var t = 0; t < parts.turrets.length; t++) {
        var tr = parts.turrets[t];
        turretItems.push({ meshItem: this.uploadMesh(tr.mesh), ox: tr.ox, oy: tr.oy, oz: tr.oz, restYaw: 0, secIdx: tr.secIdx });
      }
      var rdrItem = {
        meshItem: this.uploadMesh(parts.radarDish.mesh),
        ox: parts.radarDish.ox, oy: parts.radarDish.oy, oz: parts.radarDish.oz,
        secIdx: parts.radarDish.secIdx
      };
      var dmUFN = (clsId === 'CV' && BB.MeshLibrary.buildCarrierDeckMarkings)
        ? this.uploadDeckMarkings(BB.MeshLibrary.buildCarrierDeckMarkings({ shipMeta: parts.shipMeta, bounds: parts.bounds, faction: 'UFN' }))
        : null;
      var dmCRN = (clsId === 'CV' && BB.MeshLibrary.buildCarrierDeckMarkings)
        ? this.uploadDeckMarkings(BB.MeshLibrary.buildCarrierDeckMarkings({ shipMeta: parts.shipMeta, bounds: parts.bounds, faction: 'CRN' }))
        : null;
      var procTopYs = [];
      var pBaseY = (parts.shipMeta && parts.shipMeta.deckSurfaceY !== undefined) ? parts.shipMeta.deckSurfaceY : 0.72;
      var pMaxY = (parts.bounds && parts.bounds.max) ? parts.bounds.max[1] : pBaseY + 0.4;
      for (var psk = 0; psk < secItems.length; psk++) {
        var midDist = Math.abs((psk + 0.5) / secItems.length - 0.48);
        if (clsId === 'CV' || clsId === 'SS') procTopYs.push(pBaseY);
        else if (midDist < 0.24) procTopYs.push(pBaseY + Math.max(0, pMaxY - pBaseY) * 0.35);
        else procTopYs.push(pBaseY);
      }
      var pLenBase = parts.baseProcLength || 3.2;
      var pSuperY = (clsId === 'CV' || clsId === 'SS') ? (pBaseY - 0.04) : (pBaseY + Math.max(0, pMaxY - pBaseY) * 0.28);
      var procFireSlots = [
        { x:  0.04 * pLenBase, y: pSuperY, z: 0 },
        { x:  0.24 * pLenBase, y: pBaseY - 0.04, z: 0 },
        { x: -0.22 * pLenBase, y: pBaseY - 0.04, z: 0 },
        { x: -0.06 * pLenBase, y: pSuperY, z: clsId === 'CV' ? -0.18 : 0 }
      ];
      var procBowHalf = null, procSternHalf = null;
      if (BB.GLBLoader && BB.GLBLoader.buildJaggedFractureCap) {
        var pbArr = [], psArr = [], pMinZ = -0.35, pMaxZ = 0.35;
        for (var ps0 = 0; ps0 < parts.sections.length; ps0++) {
          var sArr = parts.sections[ps0];
          for (var pti = 0; pti + 23 < sArr.length; pti += 24) {
            var cxT = (sArr[pti] + sArr[pti + 8] + sArr[pti + 16]) / 3;
            var pz0 = sArr[pti + 2], pz1 = sArr[pti + 10], pz2 = sArr[pti + 18];
            if (Math.min(pz0, pz1, pz2) < pMinZ) pMinZ = Math.min(pz0, pz1, pz2);
            if (Math.max(pz0, pz1, pz2) > pMaxZ) pMaxZ = Math.max(pz0, pz1, pz2);
            var targetA = cxT >= 0 ? pbArr : psArr;
            for (var pv = 0; pv < 24; pv++) targetA.push(sArr[pti + pv]);
          }
        }
        var pJag = pLenBase * 0.052;
        var pBk = clsId === 'SS' ? 0.25 : 0.08;
        var pDeck = Math.max(0.32, pBaseY);
        var pBowCap = BB.GLBLoader.buildJaggedFractureCap(1, 0, 0, pDeck, pMinZ, pMaxZ, pJag, pBk);
        var pSternCap = BB.GLBLoader.buildJaggedFractureCap(-1, 0, 0, pDeck, pMinZ, pMaxZ, pJag, pBk);
        var pBowF = new Float32Array(pbArr.length + pBowCap.length);
        pBowF.set(pbArr, 0); pBowF.set(pBowCap, pbArr.length);
        var pSternF = new Float32Array(psArr.length + pSternCap.length);
        pSternF.set(psArr, 0); pSternF.set(pSternCap, psArr.length);
        procBowHalf = this.uploadMesh(pBowF);
        procSternHalf = this.uploadMesh(pSternF);
      }
      this.shipPartCache[clsId] = {
        sections: secItems,
        secCenters: parts.secCenters,
        sectionTopYs: procTopYs,
        fireSlots: procFireSlots,
        splitX: 0,
        bowHalf: procBowHalf,
        sternHalf: procSternHalf,
        turrets: turretItems,
        radars: [rdrItem],
        radarDish: rdrItem,
        shipMeta: parts.shipMeta || null,
        bounds: parts.bounds || null,
        deckMarkings: null,
        deckMarkingsUFN: dmUFN,
        deckMarkingsCRN: dmCRN,
        proceduralScale: (cls ? cls.length : 6.8) / pLenBase,
        customOverride: null
      };
    }
    this.sharedMeshes.plume = this.uploadMesh(BB.MeshLibrary.buildDamagePlumeMesh());
    this.sharedMeshes.fireSprite = this.uploadMesh(BB.MeshLibrary.buildFireSpriteMesh());
    this.sharedMeshes.smokeSprite = this.uploadMesh(BB.MeshLibrary.buildSmokeSpriteMesh());
    this.sharedMeshes.mine = this.uploadMesh(BB.MeshLibrary.buildSeaMineMesh());
    this.sharedMeshes.shell = this.uploadMesh(BB.MeshLibrary.buildShellMesh());
    this.sharedMeshes.missile = this.uploadMesh(BB.MeshLibrary.buildMissileMesh());
    this.sharedMeshes.torpedo = this.uploadMesh(BB.MeshLibrary.buildTorpedoMesh());
    this.sharedMeshes.rocket = this.uploadMesh(BB.MeshLibrary.buildRocketMesh());
    this.sharedMeshes.aircraft = this.uploadMesh(BB.MeshLibrary.buildAircraftMesh());
    this.sharedMeshes.aircraft.modelLength = 0.68;
    this.sharedMeshes.afterburner = this.uploadMesh(BB.MeshLibrary.buildJetAfterburnerMesh());
    this.sharedMeshes.bomb = this.uploadMesh(BB.MeshLibrary.buildBombMesh());
    var selfInit = this;
    setTimeout(function () { selfInit.loadManifestAssets(); }, 300);
  };

  BB.WebGLAsciiRenderer.prototype.setCustomUnitModel = function (slotKey, parsed) {
    if (!this.gl || !parsed || !slotKey) return false;
    var old = this.factionModelCache[slotKey];
    if (old) {
      if (old.meshItem) this.deleteMesh(old.meshItem);
      if (old.bowHalf) this.deleteMesh(old.bowHalf);
      if (old.sternHalf) this.deleteMesh(old.sternHalf);
      if (old.sections) old.sections.forEach(this.deleteMesh.bind(this));
      if (old.turrets) old.turrets.forEach(function (t) { this.deleteMesh(t.meshItem); }, this);
      if (old.radars) old.radars.forEach(function (r) { this.deleteMesh(r.meshItem); }, this);
      if (old.deckMarkings) this.deleteDeckMarkings(old.deckMarkings);
    }

    if (/_FIGHTER$/i.test(slotKey)) {
      var fLen = (parsed.bounds && parsed.bounds.max && parsed.bounds.min)
        ? Math.max(0.1, parsed.bounds.max[0] - parsed.bounds.min[0])
        : ((BB.getUnitTargetLength && BB.getUnitTargetLength('UFN_FIGHTER')) || 1.404);
      this.factionModelCache[slotKey] = {
        isAircraft: true,
        meshItem: this.uploadMesh(parsed.vertices),
        exhaustAnchors: (parsed.exhaustAnchors && parsed.exhaustAnchors.length) ? parsed.exhaustAnchors : this.fighterExhausts,
        bounds: parsed.bounds,
        modelLength: fLen
      };
      this.carrierFighterLoaded = true;
      this.loadedUnitCount = Object.keys(this.factionModelCache).length;
      return true;
    }

    var secVerts = (parsed.sectionVertices && parsed.sectionVertices.length) ? parsed.sectionVertices : [parsed.hullVertices || parsed.vertices];
    var secItems = secVerts.map(this.uploadMesh.bind(this));
    var minX = (parsed.bounds && parsed.bounds.min) ? parsed.bounds.min[0] : -0.8;
    var maxX = (parsed.bounds && parsed.bounds.max) ? parsed.bounds.max[0] : 0.8;
    var secCenters = [];
    for (var i = 0; i < secItems.length; i++) {
      var frac = (i + 0.5) / secItems.length;
      secCenters.push(maxX - frac * (maxX - minX));
    }

    var turretItems = (parsed.turrets || []).map(function (tr) {
      return {
        meshItem: this.uploadMesh(tr.vertices),
        ox: tr.pivot[0], oy: tr.pivot[1], oz: tr.pivot[2],
        restYaw: tr.restYaw || 0,
        secIdx: tr.secIdx || 0
      };
    }, this);
    var radarItems = (parsed.radars || []).map(function (rd) {
      return {
        meshItem: this.uploadMesh(rd.vertices),
        ox: rd.pivot[0], oy: rd.pivot[1], oz: rd.pivot[2],
        secIdx: rd.secIdx || 0
      };
    }, this);

    var cvFaction = /^CRN_/i.test(slotKey) ? 'CRN' : 'UFN';
    var deckMarkings = (/_CV$/i.test(slotKey) && BB.MeshLibrary.buildCarrierDeckMarkings)
      ? this.uploadDeckMarkings(BB.MeshLibrary.buildCarrierDeckMarkings({ shipMeta: parsed.shipMeta, bounds: parsed.bounds, faction: cvFaction }))
      : null;

    this.factionModelCache[slotKey] = {
      isGlb: true,
      faction: cvFaction,
      sections: secItems,
      secCenters: secCenters,
      sectionTopYs: parsed.sectionTopYs || null,
      fireSlots: (parsed.fireSlots && parsed.fireSlots.length) ? parsed.fireSlots : null,
      splitX: parsed.splitX !== undefined ? parsed.splitX : ((minX + maxX) * 0.5),
      bowHalf: (parsed.bowHalfVertices && parsed.bowHalfVertices.length) ? this.uploadMesh(parsed.bowHalfVertices) : null,
      sternHalf: (parsed.sternHalfVertices && parsed.sternHalfVertices.length) ? this.uploadMesh(parsed.sternHalfVertices) : null,
      turrets: turretItems,
      radars: radarItems,
      radarDish: radarItems[0] || null,
      shipMeta: parsed.shipMeta || null,
      bounds: parsed.bounds || null,
      deckMarkings: deckMarkings,
      proceduralScale: 1.0
    };
    this.loadedUnitCount = Object.keys(this.factionModelCache).length;
    return true;
  };

  BB.WebGLAsciiRenderer.prototype.loadManifestAssets = function () {
    var self = this;
    if (typeof fetch !== 'function' || typeof location === 'undefined' || !/^https?:$/i.test(location.protocol)) return;
    if (!BB.GLBLoader || !BB.GLBLoader.parseGLB) return;

    var units = BB.ASSET_MANIFEST && BB.ASSET_MANIFEST.models && BB.ASSET_MANIFEST.models.units;
    if (!units) return;

    var keys = Object.keys(units);
    keys.forEach(function (unitKey) {
      var url = units[unitKey];
      if (!url) return;
      var isFighter = /_FIGHTER$/i.test(unitKey);
      var classId = isFighter ? null : unitKey.split('_').slice(1).join('_');
      var clsDef = classId && BB.CLASSES ? BB.CLASSES[classId] : null;
      var targetLen = BB.getUnitTargetLength ? BB.getUnitTargetLength(unitKey) : (isFighter ? 1.404 : (clsDef ? clsDef.length : 6.8));
      var secCount = clsDef && clsDef.sectionSpecs ? clsDef.sectionSpecs.length : 1;

      fetch(url)
        .then(function (res) { return res.ok ? res.arrayBuffer() : null; })
        .then(function (buf) {
          if (!buf || !self.gl) return;
          var parsed = BB.GLBLoader.parseGLB(buf, {
            targetSize: targetLen,
            sectionCount: secCount,
            normalizeXZ: !isFighter,
            centerY: classId === 'SS',
            matBank: classId === 'SS' ? 0.25 : 0.08,
            accent: isFighter ? 0.96 : 0.94,
            isAircraft: isFighter,
            isCarrier: classId === 'CV',
            autoAlignForwardX: true
          });
          if (!parsed || !parsed.vertices || parsed.vertices.length === 0) return;
          self.setCustomUnitModel(unitKey, parsed);
          if (unitKey === 'UFN_FIGHTER' && parsed.exhaustAnchors && parsed.exhaustAnchors.length) {
            self.fighterExhausts = parsed.exhaustAnchors;
          }
        })
        .catch(function () { /* keep proportional procedural fallback when offline or file missing */ });
    });
  };

  BB.WebGLAsciiRenderer.prototype.setCustomShipMesh = function (classId, float32) {
    var slot = this.shipPartCache[classId];
    if (!slot) return;
    this.deleteMesh(slot.customOverride);
    slot.customOverride = float32 ? this.uploadMesh(float32) : null;
  };

  BB.WebGLAsciiRenderer.prototype.uploadLines = function (slot, float32, dynamic) {
    if (!this.gl) return;
    var gl = this.gl;
    var item = this.lineBuffers[slot];
    if (!item.buf) item.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    item.count = float32.length / 7;
  };

  BB.WebGLAsciiRenderer.prototype.resize = function (w, h) {
    this.cssWidth = Math.max(320, Math.floor(w));
    this.cssHeight = Math.max(240, Math.floor(h));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    var width = Math.floor(this.cssWidth * this.dpr);
    var height = Math.floor(this.cssHeight * this.dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.width = width;
    this.height = height;
    if (!this.gl) return;
    deleteFBO(this.gl, this.litFBO);
    deleteFBO(this.gl, this.normFBO);
    this.litFBO = createFBO(this.gl, width, height);
    this.normFBO = createFBO(this.gl, width, height);
  };

  BB.WebGLAsciiRenderer.prototype.getSemanticZoomTier = function () {
    var d = this.camera.distance;
    if (d <= BB.ZOOM.CLOSE_MAX) return 'CLOSEUP';
    if (d <= BB.ZOOM.STRATEGIC_START) return 'TACTICAL';
    return 'STRATEGIC';
  };

  BB.WebGLAsciiRenderer.prototype.flyTo = function (tx, tz, dist, pitch, immediate, yaw) {
    var cam = this.camera;
    var cx = BB.clamp(tx, 1, BB.MAP_SIZE - 1);
    var cz = BB.clamp(tz, 1, BB.MAP_SIZE - 1);
    if (immediate) {
      cam.targetX = cx; cam.targetZ = cz;
      if (dist !== undefined && dist !== null) cam.distance = dist;
      if (pitch !== undefined && pitch !== null) cam.pitch = pitch;
      if (yaw !== undefined && yaw !== null) cam.yaw = yaw;
      cam.goalX = cam.goalZ = cam.goalDistance = cam.goalPitch = cam.goalYaw = null;
    } else {
      cam.goalX = cx; cam.goalZ = cz;
      if (dist !== undefined && dist !== null) cam.goalDistance = dist;
      if (pitch !== undefined && pitch !== null) cam.goalPitch = pitch;
      if (yaw !== undefined && yaw !== null) cam.goalYaw = yaw;
    }
  };

  BB.WebGLAsciiRenderer.prototype.flyToShipCloseUp = function (ship) {
    if (!ship) return;
    var cls = BB.CLASSES[ship.classId];
    this.flyTo(ship.x, ship.z, cls ? Math.max(BB.ZOOM.MIN + 0.6, cls.closeUpDist * 0.72) : 12.0, 0.28, false, 0.84);
  };

  BB.WebGLAsciiRenderer.prototype.flyToStrategicOverview = function () {
    this.flyTo(150, 166, 325, 1.38, false, 0.0);
  };

  function chaikinSmoothPath(pts, passes) {
    var cur = pts.slice();
    for (var p = 0; p < passes; p++) {
      if (cur.length < 3) break;
      var next = [cur[0]];
      for (var i = 0; i < cur.length - 1; i++) {
        var a = cur[i], b = cur[i + 1];
        next.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
        next.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
      }
      next.push(cur[cur.length - 1]);
      cur = next;
    }
    return cur;
  }

  BB.WebGLAsciiRenderer.prototype.startShipMoveAnim = function (shipId, path, shipClass) {
    if (!path || path.length < 2) return;
    var vis = this.shipVisuals[shipId];
    if (!vis) {
      vis = {
        x: path[0].x, z: path[0].z, depthY: 0, yaw: Math.atan2(path[1].z - path[0].z, path[1].x - path[0].x),
        turretYaw: 0, radarYaw: 0, turnBank: 0, wakeTrail: [], lastWakeTime: -10,
        arcPts: null, arcCumLen: null, arcTotalLen: 0, arcDist: 0, baseWorldSpeed: 10,
        movingClassId: shipClass || 'DD'
      };
      this.shipVisuals[shipId] = vis;
    }
    var smoothed = chaikinSmoothPath(path, 2);
    var cumLen = [0];
    var total = 0;
    for (var i = 1; i < smoothed.length; i++) {
      total += Math.hypot(smoothed[i].x - smoothed[i - 1].x, smoothed[i].z - smoothed[i - 1].z);
      cumLen.push(total);
    }
    if (total < 0.05) return;
    vis.x = smoothed[0].x;
    vis.z = smoothed[0].z;
    vis.arcPts = smoothed;
    vis.arcCumLen = cumLen;
    vis.arcTotalLen = total;
    vis.arcDist = 0;
    vis.movingClassId = shipClass || vis.movingClassId || 'DD';
    // Slow realistic cruising pace: ~4.2s for a 54 km carrier move in SLOW mode, ~1.2s in FAST mode!
    vis.baseWorldSpeed = BB.clamp(total / 4.2, 7.5, 14.5);
    vis.wakeTrail = [{ x: smoothed[0].x, z: smoothed[0].z, t: (performance.now() - this.startTime) * 0.001 }];
    vis.lastWakeTime = (performance.now() - this.startTime) * 0.001;
    if (BB.Audio && BB.Audio.startShipMoveLoop) {
      BB.Audio.startShipMoveLoop(shipId, vis.movingClassId);
    }
  };

  BB.WebGLAsciiRenderer.prototype.toggleSpin360 = function (shipId) {
    if (this.spin360ShipId === shipId) { this.spin360ShipId = null; return false; }
    this.spin360ShipId = shipId;
    return true;
  };

  BB.WebGLAsciiRenderer.prototype.spawnImpactBurst = function (x, z, kind, opts) {
    opts = opts || {};
    var k = kind || 'HIT';
    var now = performance.now();
    var baseDur = k === 'SINK' ? 2600 : (k === 'SECONDARY_BLAST' ? 2000 : (k === 'DECK_POP' ? 1050 : (k === 'SPLASH' ? 1200 : (k === 'INTERCEPT' ? 1300 : 1900))));
    var durationMs = opts.durationMs !== undefined ? opts.durationMs : baseDur;
    var baseY = opts.baseY !== undefined ? opts.baseY : (k === 'SPLASH' ? 0.04 : 0.55);
    var scaleMul = opts.scaleMul !== undefined ? opts.scaleMul : (k === 'DECK_POP' ? 0.52 : 1.0);
    this.impactBursts.push({
      x: x,
      z: z,
      baseY: baseY,
      scaleMul: scaleMul,
      kind: k,
      startTime: now,
      durationMs: durationMs
    });

    // Spawn ballistic tumbling hull debris shards & glowing sparks on ordnance impacts
    if (k === 'HIT' || k === 'SINK' || k === 'SECONDARY_BLAST' || k === 'DECK_POP') {
      var pCount = k === 'SINK' ? 30 : (k === 'SECONDARY_BLAST' ? 14 : (k === 'DECK_POP' ? 3 : 18));
      for (var i = 0; i < pCount; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = (2.4 + Math.random() * 5.8) * (k === 'SINK' ? 1.18 : 1.0) * Math.max(0.65, scaleMul);
        var vy = (3.4 + Math.random() * 5.6) * (k === 'SINK' ? 1.15 : (k === 'DECK_POP' ? 0.85 : 1.0));
        var isSpark = (k === 'DECK_POP') ? (i === 2) : (i % 3 === 0);
        this.debrisParticles.push({
          x: x + Math.cos(ang) * 0.28,
          y: baseY + 0.10 + Math.random() * 0.30,
          z: z + Math.sin(ang) * 0.28,
          vx: Math.cos(ang) * spd,
          vy: vy,
          vz: Math.sin(ang) * spd,
          isSpark: isSpark,
          heat: isSpark ? 0.95 : (0.35 + Math.random() * 0.42),
          size: (isSpark ? (0.34 + Math.random() * 0.22) : (0.44 + Math.random() * 0.40)) * Math.max(0.65, scaleMul),
          seed: Math.random() * 100.0,
          startTime: now,
          lifeMs: opts.durationMs ? Math.max(1800, opts.durationMs * 0.42) : (isSpark ? (850 + Math.random() * 550) : (1500 + Math.random() * 900)),
          splashed: false
        });
      }
      if (this.debrisParticles.length > 260) {
        this.debrisParticles.splice(0, this.debrisParticles.length - 260);
      }
    }
  };

  BB.WebGLAsciiRenderer.prototype.triggerShipSink = function (shipObj, nowMs, opts) {
    if (!shipObj || !shipObj.id) return;
    if (this.sinkingShips[shipObj.id]) return;
    var cached = this.liveShipCache[shipObj.id] || {};
    var vis = this.shipVisuals[shipObj.id];
    var sx = vis ? vis.x : (shipObj.x !== undefined ? shipObj.x : (cached.x || 0));
    var sz = vis ? vis.z : (shipObj.z !== undefined ? shipObj.z : (cached.z || 0));
    var syaw = vis ? vis.yaw : (shipObj.heading !== undefined ? shipObj.heading : (cached.heading || 0));
    var classId = shipObj.classId || cached.classId || 'DD';
    var variantId = shipObj.variantId || cached.variantId || null;
    var side = shipObj.side || cached.side || 'RED';
    var submerged = (shipObj.submerged !== undefined) ? !!shipObj.submerged : !!cached.submerged;
    var secCount = (shipObj.sections && shipObj.sections.length) || cached.secCount || ((BB.CLASSES && BB.CLASSES[classId] && BB.CLASSES[classId].sections) ? BB.CLASSES[classId].sections.length : 3);
    var length = shipObj.length || cached.length || ((BB.CLASSES && BB.CLASSES[classId] && BB.CLASSES[classId].length) || 6.8);
    var baseDepth = vis && vis.depthY !== undefined ? vis.depthY : this.getShipDraftY({ classId: classId, length: length, submerged: submerged });
    var faction = this.getShipFaction({ variantId: variantId, side: side });
    var now = nowMs !== undefined ? nowMs : performance.now();

    var isBigShip = (classId === 'CV' || classId === 'BB' || classId === 'CA');
    var breakInHalf = (opts && opts.forceBreak !== undefined)
      ? !!opts.forceBreak
      : (isBigShip ? true : (Math.random() < 0.45));

    var rollDir = Math.random() < 0.5 ? -1 : 1;
    var pitchDir = Math.random() < 0.5 ? -1 : 1;
    var blastTimes = secCount <= 2 ? [850, 2150, 3550] : [850, 1950, 3150, 4350];
    var secBlasts = [];
    for (var bi = 0; bi < blastTimes.length; bi++) {
      secBlasts.push({
        atMs: blastTimes[bi],
        secIdx: Math.min(secCount - 1, bi % secCount),
        fired: false
      });
    }

    // Trigger initial SINK fireball if caller didn't already fire one at this spot in the last 180ms
    var hasRecentSink = false;
    for (var ib = 0; ib < this.impactBursts.length; ib++) {
      var b = this.impactBursts[ib];
      if (b.kind === 'SINK' && (now - b.startTime) < 180 && BB.dist(b.x, b.z, sx, sz) < 2.5) {
        hasRecentSink = true;
        break;
      }
    }
    if (!hasRecentSink) {
      this.spawnImpactBurst(sx, sz, 'SINK', { baseY: 0.72 });
    }

    this.sinkingShips[shipObj.id] = {
      id: shipObj.id,
      x: sx,
      z: sz,
      yaw: syaw,
      baseDepth: baseDepth,
      faction: faction,
      classId: classId,
      variantId: variantId,
      side: side,
      submerged: submerged,
      secCount: secCount,
      length: length,
      startTime: now,
      sinkDurationMs: 6200,
      fadeDurationMs: 1800,
      totalDurationMs: 8000,
      rollTarget: rollDir * (0.20 + Math.random() * 0.14),
      pitchTarget: pitchDir * (0.08 + Math.random() * 0.08),
      breakInHalf: breakInHalf,
      bowPitchMax: 0.42 + Math.random() * 0.14,
      sternPitchMax: -(0.36 + Math.random() * 0.14),
      bowRollTarget: rollDir * (0.14 + Math.random() * 0.14),
      sternRollTarget: -rollDir * (0.12 + Math.random() * 0.14),
      bowYawDrift: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.08),
      sternYawDrift: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.08),
      bowSinkRate: 0.96 + Math.random() * 0.12,
      sternSinkRate: 0.94 + Math.random() * 0.14,
      secBlasts: secBlasts
    };
    if (this.liveShipCache[shipObj.id]) delete this.liveShipCache[shipObj.id];
    if (BB.Audio && BB.Audio.stopShipMoveLoop) BB.Audio.stopShipMoveLoop(shipObj.id);
    if (BB.Audio && BB.Audio.startShipSinkBubble) BB.Audio.startShipSinkBubble(shipObj.id);
  };

  BB.WebGLAsciiRenderer.prototype.hasActiveSinkingShips = function () {
    return Object.keys(this.sinkingShips).length > 0;
  };

  BB.WebGLAsciiRenderer.prototype.hasActiveCombatSequence = function () {
    return Object.keys(this.sinkingShips).length > 0 ||
      (this.activeProjectiles && this.activeProjectiles.length > 0) ||
      (this.activeAirMissions && this.activeAirMissions.length > 0);
  };

  BB.WebGLAsciiRenderer.prototype.snapEnemyMoveAnims = function (viewerSide) {
    var keys = Object.keys(this.shipVisuals || {});
    for (var i = 0; i < keys.length; i++) {
      var vis = this.shipVisuals[keys[i]];
      if (vis && vis.side && vis.side !== viewerSide) {
        vis.arcPts = null;
        vis.arcCumLen = null;
        vis.arcTotalLen = 0;
        vis.arcDist = 0;
        vis.turnBank = 0;
        if (BB.Audio && BB.Audio.stopShipMoveLoop) BB.Audio.stopShipMoveLoop(keys[i]);
      }
    }
  };

  BB.WebGLAsciiRenderer.prototype.spawnProjectileAnim = function (ev) {
    var count = Math.max(1, ev.salvoCount || 1);
    var now = performance.now();
    var speedMul = this.getSpeedMultiplier();
    var baseDur = ev.durationMs || (ev.kind === 'TORPEDO' ? 2800 : (ev.kind === 'MISSILE' ? 2600 : 1500));
    var dur = Math.max(380, Math.round(baseDur / speedMul));
    var tx = ev.intercepted && ev.interceptX !== undefined ? ev.interceptX : ev.x2;
    var tz = ev.intercepted && ev.interceptZ !== undefined ? ev.interceptZ : ev.z2;
    var dHoriz = BB.dist(ev.x1, ev.z1, tx, tz);
    var perpX = dHoriz > 0.1 ? -(tz - ev.z1) / dHoriz : 0;
    var perpZ = dHoriz > 0.1 ?  (tx - ev.x1) / dHoriz : 1;

    for (var i = 0; i < count; i++) {
      var off = (count === 1) ? 0 : (i - (count - 1) * 0.5) * 0.52;
      this.activeProjectiles.push({
        kind: ev.kind || 'SHELL',
        x1: ev.x1 + perpX * off,
        z1: ev.z1 + perpZ * off,
        x2: tx + perpX * off,
        z2: tz + perpZ * off,
        segments: ev.segments || null,
        startTime: now + i * Math.round(130 / speedMul),
        durationMs: dur,
        underwater: ev.kind === 'TORPEDO',
        onImpact: (i === count - 1) ? ev.onImpact : null,
        impacted: false,
        trail: []
      });
    }
  };

  BB.WebGLAsciiRenderer.prototype.spawnAirMissionAnim = function (ev) {
    var speedMul = this.getSpeedMultiplier();
    var baseDur = ev.durationMs || (ev.kind === 'AIR_CAP' ? 4600 : 7200);
    this.activeAirMissions.push({
      isCap: ev.kind === 'AIR_CAP',
      side: ev.side || 'BLUE',
      capZoneId: ev.capZoneId || null,
      patrolRadius: ev.patrolRadius || BB.AIR_VISION_RADIUS || 46,
      carrierId: ev.attackerId,
      cx: ev.x1,
      cz: ev.z1,
      carrierHeading: ev.carrierHeading || 0,
      tx: ev.x2,
      tz: ev.z2,
      dogfight: ev.dogfight || null,
      startTime: performance.now(),
      durationMs: Math.max(1200, Math.round(baseDur / speedMul)),
      onImpact: ev.onImpact || null,
      impacted: false,
      tracers: []
    });
  };

  BB.WebGLAsciiRenderer.prototype.clearCombatAnimations = function () {
    this.activeProjectiles = [];
    this.fadingTrails = [];
    this.activeAirMissions = [];
    this.impactBursts = [];
    this.debrisParticles = [];
    this.sinkingShips = {};
    this.liveShipCache = {};
    this.critDeckBlastTimers = {};
    this.lastGlobalDeckPopMs = 0;
    if (BB.Audio && BB.Audio.stopAllMoveLoops) BB.Audio.stopAllMoveLoops();
    if (BB.Audio && BB.Audio.stopAllSinkAudio) BB.Audio.stopAllSinkAudio(160);
    else if (BB.Audio && BB.Audio.stopAllSinkBubbleLoops) BB.Audio.stopAllSinkBubbleLoops();
  };

  BB.WebGLAsciiRenderer.prototype.updateAnimations = function (sanitizedState, dt, uiContext) {
    var cam = this.camera;
    var k = Math.min(1, dt * 7.5);
    if (cam.goalX !== null) {
      cam.targetX += (cam.goalX - cam.targetX) * k;
      if (Math.abs(cam.goalX - cam.targetX) < 0.04) { cam.targetX = cam.goalX; cam.goalX = null; }
    }
    if (cam.goalZ !== null) {
      cam.targetZ += (cam.goalZ - cam.targetZ) * k;
      if (Math.abs(cam.goalZ - cam.targetZ) < 0.04) { cam.targetZ = cam.goalZ; cam.goalZ = null; }
    }
    if (cam.goalDistance !== null) {
      cam.distance += (cam.goalDistance - cam.distance) * k;
      if (Math.abs(cam.goalDistance - cam.distance) < 0.05) { cam.distance = cam.goalDistance; cam.goalDistance = null; }
    }
    if (cam.goalPitch !== null) {
      cam.pitch += (cam.goalPitch - cam.pitch) * k;
      if (Math.abs(cam.goalPitch - cam.pitch) < 0.005) { cam.pitch = cam.goalPitch; cam.goalPitch = null; }
    }
    if (cam.goalYaw !== null) {
      var dYaw = BB.angleDiff(cam.yaw, cam.goalYaw);
      cam.yaw += dYaw * k;
      if (Math.abs(dYaw) < 0.008) { cam.yaw = cam.goalYaw; cam.goalYaw = null; }
    }

    if (this.spin360ShipId && sanitizedState.ships[this.spin360ShipId]) {
      cam.yaw = (cam.yaw + dt * 0.72) % (Math.PI * 2);
      var sp = sanitizedState.ships[this.spin360ShipId];
      cam.targetX += (sp.x - cam.targetX) * k;
      cam.targetZ += (sp.z - cam.targetZ) * k;
    }

    var selId = uiContext && uiContext.selectedShipId;
    var cmdMode = uiContext && uiContext.commandMode;
    var subY = BB.SUBSURFACE_Y || -2.2;
    var nowMs = performance.now();
    var timeSec = (nowMs - this.startTime) * 0.001;
    var speedMul = this.getSpeedMultiplier();

    var keys = Object.keys(sanitizedState.ships);
    var liveSet = {};
    for (var i = 0; i < keys.length; i++) {
      var sid = keys[i];
      var s = sanitizedState.ships[sid];
      if (s.sunk) {
        if (this.liveShipCache[sid] && !this.sinkingShips[sid]) {
          this.triggerShipSink(s, nowMs);
        }
        continue;
      }
      liveSet[sid] = true;
      this.liveShipCache[sid] = {
        id: s.id,
        x: s.x,
        z: s.z,
        heading: s.heading,
        classId: s.classId,
        variantId: s.variantId,
        side: s.side,
        submerged: !!s.submerged,
        secCount: (s.sections && s.sections.length) || 3,
        length: s.length || 6.8
      };
      var goalDepth = this.getShipDraftY(s);
      var vis = this.shipVisuals[sid];
      if (!vis) {
        vis = {
          side: s.side,
          x: s.x, z: s.z,
          depthY: goalDepth,
          yaw: s.heading,
          turretYaw: s.turretAimTargetYaw !== undefined ? s.turretAimTargetYaw : s.turretYaw,
          radarYaw: s.radarAimTargetYaw !== undefined ? s.radarAimTargetYaw : s.radarYaw,
          turnBank: 0,
          wakeTrail: [],
          lastWakeTime: -10,
          arcPts: null, arcCumLen: null, arcTotalLen: 0, arcDist: 0, baseWorldSpeed: 10
        };
        this.shipVisuals[sid] = vis;
      } else {
        vis.side = s.side;
      }

      vis.depthY += (goalDepth - vis.depthY) * Math.min(1, dt * 4.5);

      if (vis.arcPts && vis.arcPts.length >= 2 && vis.arcTotalLen > 0) {
        var fracP = BB.clamp(vis.arcDist / vis.arcTotalLen, 0, 1);
        // Gentle acceleration / deceleration ease envelope so ship glides smoothly through the water
        var easeEnv = 0.65 + 0.55 * Math.sin(fracP * Math.PI);
        vis.arcDist += vis.baseWorldSpeed * easeEnv * speedMul * dt;

        if (vis.arcDist >= vis.arcTotalLen || s.sunk) {
          vis.x = s.x; vis.z = s.z;
          vis.arcPts = null; vis.arcCumLen = null; vis.arcTotalLen = 0; vis.arcDist = 0;
          vis.turnBank *= 0.5;
          if (BB.Audio && BB.Audio.stopShipMoveLoop) BB.Audio.stopShipMoveLoop(sid);
        } else {
          var segI = 0;
          while (segI < vis.arcCumLen.length - 2 && vis.arcCumLen[segI + 1] < vis.arcDist) segI++;
          var l0 = vis.arcCumLen[segI], l1 = vis.arcCumLen[segI + 1];
          var segT = (l1 > l0) ? ((vis.arcDist - l0) / (l1 - l0)) : 0;
          var pA = vis.arcPts[segI], pB = vis.arcPts[segI + 1];
          vis.x = pA.x + (pB.x - pA.x) * segT;
          vis.z = pA.z + (pB.z - pA.z) * segT;
          var desiredYaw = Math.atan2(pB.z - pA.z, pB.x - pA.x);
          var turnErr = BB.angleDiff(vis.yaw, desiredYaw);
          vis.yaw += turnErr * Math.min(1, dt * (5.2 * Math.min(2.0, speedMul)));
          vis.turnBank += (BB.clamp(-turnErr * 0.22, -0.11, 0.11) - vis.turnBank) * Math.min(1, dt * 6.0);
        }

        if (!s.submerged && (timeSec - vis.lastWakeTime >= 0.14)) {
          vis.wakeTrail.push({ x: vis.x, z: vis.z, t: timeSec });
          vis.lastWakeTime = timeSec;
          if (vis.wakeTrail.length > 34) vis.wakeTrail.shift();
        }
      } else {
        vis.x = s.x; vis.z = s.z;
        vis.yaw += BB.angleDiff(vis.yaw, s.heading) * Math.min(1, dt * 8.0);
        vis.turnBank *= Math.max(0, 1 - dt * 5.0);
      }

      // Fade out expired Kelvin wake samples smoothly even after stopping
      while (vis.wakeTrail && vis.wakeTrail.length > 0 && (timeSec - vis.wakeTrail[0].t) > 5.5) {
        vis.wakeTrail.shift();
      }

      // Physical slow turret slewing toward aim target (NEVER touched in RADAR mode!)
      var clsDef = BB.CLASSES[s.classId];
      var slewRate = (clsDef && clsDef.turretSlewRad) ? clsDef.turretSlewRad : 1.8;
      var goalTurret = s.turretAimTargetYaw !== undefined ? s.turretAimTargetYaw : s.turretYaw;
      var tDiff = BB.angleDiff(vis.turretYaw, goalTurret);
      var maxStep = slewRate * dt;
      vis.turretYaw += BB.clamp(tDiff, -maxStep, maxStep);
      s.turretYaw = vis.turretYaw;

      // Decoupled Radar Dish Aiming
      if (sid === selId && cmdMode === 'RADAR' && !s.submerged) {
        var goalRdr = s.radarAimTargetYaw !== undefined ? s.radarAimTargetYaw : s.radarYaw;
        var rDiff = BB.angleDiff(vis.radarYaw, goalRdr);
        var maxR = 4.6 * dt;
        vis.radarYaw += BB.clamp(rDiff, -maxR, maxR);
      } else if (s.radarActive && !s.submerged) {
        vis.radarYaw += dt * 2.2;
      } else {
        vis.radarYaw += BB.angleDiff(vis.radarYaw, s.radarYaw) * Math.min(1, dt * 6.0);
      }
    }

    // Step Live Projectiles (impact callback strictly fires at prog >= 1.0!)
    for (var pi = this.activeProjectiles.length - 1; pi >= 0; pi--) {
      var pj = this.activeProjectiles[pi];
      if (nowMs < pj.startTime) continue;
      var prog = (nowMs - pj.startTime) / pj.durationMs;
      if (prog >= 1.0) {
        if (!pj.impacted) {
          pj.impacted = true;
          if (pj.onImpact) pj.onImpact();
        }
        if (pj.trail && pj.trail.length >= 2 && (pj.kind === 'MISSILE' || pj.kind === 'ROCKET' || pj.kind === 'TORPEDO')) {
          this.fadingTrails.push({
            kind: pj.kind,
            points: pj.trail.slice(),
            bornAt: nowMs,
            durationMs: pj.kind === 'MISSILE' ? 3600 : (pj.kind === 'ROCKET' ? 1800 : 900)
          });
        }
        this.activeProjectiles.splice(pi, 1);
      }
    }

    // Expire lingered contrails
    for (var fti = this.fadingTrails.length - 1; fti >= 0; fti--) {
      if ((nowMs - this.fadingTrails[fti].bornAt) >= this.fadingTrails[fti].durationMs) {
        this.fadingTrails.splice(fti, 1);
      }
    }

    // Step Live Air Missions (Takeoff -> Ingress -> Dogfight -> Dive Bomb -> Impact/CAP Arrival! -> RTB Landing)
    for (var ai = this.activeAirMissions.length - 1; ai >= 0; ai--) {
      var am = this.activeAirMissions[ai];
      var aProg = (nowMs - am.startTime) / am.durationMs;
      if (!am.isCap && !am.impacted && aProg >= 0.63) {
        am.impacted = true;
        if (am.onImpact) am.onImpact();
      }
      if (am.isCap && !am.impacted && aProg >= 0.96) {
        am.impacted = true;
        if (am.onImpact) am.onImpact();
      }
      if (aProg >= 1.0) {
        this.activeAirMissions.splice(ai, 1);
      }
    }

    // Expire completed 3D ASCII Impact Fireballs / Smoke Plumes
    for (var bi = this.impactBursts.length - 1; bi >= 0; bi--) {
      if ((nowMs - this.impactBursts[bi].startTime) >= this.impactBursts[bi].durationMs) {
        this.impactBursts.splice(bi, 1);
      }
    }

    // Step Ballistic Flying Debris Shards & Glowing Sparks
    var safeDt = Math.min(0.08, Math.max(0.001, dt || 0.016));
    var drag = Math.pow(0.985, safeDt * 60.0);
    for (var dpi = this.debrisParticles.length - 1; dpi >= 0; dpi--) {
      var dp = this.debrisParticles[dpi];
      if ((nowMs - dp.startTime) >= dp.lifeMs) {
        this.debrisParticles.splice(dpi, 1);
        continue;
      }
      dp.vy -= 10.5 * safeDt;
      dp.vx *= drag;
      dp.vz *= drag;
      dp.x += dp.vx * safeDt;
      dp.y += dp.vy * safeDt;
      dp.z += dp.vz * safeDt;
      if (!dp.isSpark && !dp.splashed && dp.y <= 0.05 && dp.vy < 0) {
        dp.splashed = true;
        this.impactBursts.push({
          x: dp.x, z: dp.z, baseY: 0.04, scaleMul: 0.42, kind: 'SPLASH',
          startTime: nowMs, durationMs: 650
        });
      }
      if (dp.y < -0.6) {
        this.debrisParticles.splice(dpi, 1);
      }
    }

    // Step Sinking 3D Ships (fire staggered secondary compartment explosions & clear after underwater fade)
    var skKeys = Object.keys(this.sinkingShips);
    var dynScSink = this.computeDynScale(this.camera.distance);
    for (var ski = 0; ski < skKeys.length; ski++) {
      var skId = skKeys[ski];
      var skObj = this.sinkingShips[skId];
      var skAge = nowMs - skObj.startTime;
      var skParts = this.factionModelCache[skObj.faction + '_' + skObj.classId] || this.shipPartCache[skObj.classId];
      var skScale = dynScSink * ((skParts && skParts.proceduralScale) || 1.0);
      var skCos = Math.cos(skObj.yaw), skSin = Math.sin(skObj.yaw);
      for (var sbi = 0; sbi < skObj.secBlasts.length; sbi++) {
        var sb = skObj.secBlasts[sbi];
        if (!skObj.audioFading && !sb.fired && skAge >= sb.atMs) {
          sb.fired = true;
          var secLocalX = (skParts && skParts.secCenters && skParts.secCenters[sb.secIdx] !== undefined)
            ? skParts.secCenters[sb.secIdx]
            : ((sb.secIdx / Math.max(1, skObj.secCount - 1) - 0.5) * -0.55 * skObj.length / Math.max(0.1, skScale));
          var bxS = skObj.x + skCos * secLocalX * skScale;
          var bzS = skObj.z + skSin * secLocalX * skScale;
          var remainFrac = Math.max(0.0, 1.0 - skAge / skObj.sinkDurationMs);
          this.spawnImpactBurst(bxS, bzS, 'SECONDARY_BLAST', { baseY: 0.35 + remainFrac * 0.45, scaleMul: 0.92 });
          if (BB.Audio && BB.Audio.playSecondaryExplosion) BB.Audio.playSecondaryExplosion(0.64, skId);
        }
      }
      if (!skObj.audioFading && skAge >= skObj.totalDurationMs - 450) {
        skObj.audioFading = true;
        if (BB.Audio && BB.Audio.stopShipSinkAudio) BB.Audio.stopShipSinkAudio(skId, 450);
        else if (BB.Audio && BB.Audio.stopShipSinkBubble) BB.Audio.stopShipSinkBubble(skId);
      }
      if (skAge >= skObj.totalDurationMs) {
        if (BB.Audio && BB.Audio.stopShipSinkAudio) BB.Audio.stopShipSinkAudio(skId, 80);
        else if (BB.Audio && BB.Audio.stopShipSinkBubble) BB.Audio.stopShipSinkBubble(skId);
        delete this.sinkingShips[skId];
        if (Object.keys(this.sinkingShips).length === 0 && BB.Audio && BB.Audio.stopAllSinkAudio) {
          BB.Audio.stopAllSinkAudio(160);
        }
      }
    }

    // Purge stale movement animations for enemies hidden in FoW or sunk ships so discovery never ghost-walks
    var visKeys = Object.keys(this.shipVisuals);
    for (var vk = 0; vk < visKeys.length; vk++) {
      var vId = visKeys[vk];
      if (!liveSet[vId]) {
        var staleV = this.shipVisuals[vId];
        if (staleV) {
          staleV.arcPts = null; staleV.arcCumLen = null; staleV.arcTotalLen = 0; staleV.arcDist = 0;
          staleV.wakeTrail = [];
        }
        if (BB.Audio && BB.Audio.stopShipMoveLoop) BB.Audio.stopShipMoveLoop(vId);
        var shipRec = sanitizedState.ships[vId];
        if (!shipRec || (staleV && staleV.side && staleV.side !== sanitizedState.viewerSide)) {
          delete this.shipVisuals[vId];
        }
        if (this.critDeckBlastTimers[vId]) delete this.critDeckBlastTimers[vId];
      }
    }

    // Tier 4 ambient critical deck blasts (lightweight DECK_POP, strictly throttled!)
    var dynScPop = this.computeDynScale(this.camera.distance);
    for (var cpi = 0; cpi < keys.length; cpi++) {
      var cpId = keys[cpi];
      var cpS = sanitizedState.ships[cpId];
      if (!cpS || cpS.sunk || cpS.submerged || !cpS.sections || !cpS.sections.length) {
        if (this.critDeckBlastTimers[cpId]) delete this.critDeckBlastTimers[cpId];
        continue;
      }
      var cpHp = 0, cpMax = 0;
      for (var csi = 0; csi < cpS.sections.length; csi++) {
        cpHp += Math.max(0, cpS.sections[csi].hp || 0);
        cpMax += Math.max(1, cpS.sections[csi].maxHp || 1);
      }
      var cpFrac = cpMax > 0 ? (cpHp / cpMax) : 1.0;
      if (cpFrac >= 0.20) {
        if (this.critDeckBlastTimers[cpId]) delete this.critDeckBlastTimers[cpId];
        continue;
      }
      if (!this.critDeckBlastTimers[cpId]) {
        this.critDeckBlastTimers[cpId] = nowMs + 1400 + Math.random() * 2400;
        continue;
      }
      if (nowMs >= this.critDeckBlastTimers[cpId] && (nowMs - (this.lastGlobalDeckPopMs || 0)) >= 1400) {
        var cpFac = this.getShipFaction(cpS);
        var cpParts = this.factionModelCache[cpFac + '_' + cpS.classId] || this.shipPartCache[cpS.classId];
        var cpSlots = cpParts && cpParts.fireSlots;
        var cpVis = this.shipVisuals[cpId];
        var cpX = cpVis ? cpVis.x : cpS.x;
        var cpZ = cpVis ? cpVis.z : cpS.z;
        var cpYaw = cpVis ? cpVis.yaw : cpS.heading;
        var cpScale = dynScPop * ((cpParts && cpParts.proceduralScale) || 1.0);
        var cpDepth = (cpVis && cpVis.depthY !== undefined) ? cpVis.depthY : this.getShipDraftY(cpS);
        var sl = (cpSlots && cpSlots.length) ? cpSlots[Math.floor(Math.random() * cpSlots.length)] : { x: 0, y: 0.72, z: 0 };
        var cCos = Math.cos(cpYaw), cSin = Math.sin(cpYaw);
        var pxP = cpX + (cCos * sl.x - cSin * sl.z) * cpScale;
        var pzP = cpZ + (cSin * sl.x + cCos * sl.z) * cpScale;
        var pyP = cpDepth + sl.y * cpScale;
        this.spawnImpactBurst(pxP, pzP, 'DECK_POP', { baseY: pyP, scaleMul: 0.52, durationMs: 1050 });
        var closeMaxDist = (BB.ZOOM && BB.ZOOM.CLOSE_MAX) ? BB.ZOOM.CLOSE_MAX : 28.0;
        var camDistPop = this.camera.distance || 999;
        var horizDistPop = BB.dist(this.camera.targetX, this.camera.targetZ, pxP, pzP);
        if (sanitizedState.phase !== 'GAME_OVER' && camDistPop <= closeMaxDist && horizDistPop <= 22.0 && BB.Audio && BB.Audio.playDeckPop) {
          var zoomAtten = BB.clamp(1.0 - (camDistPop - 4.0) / Math.max(1.0, closeMaxDist - 4.0), 0.0, 1.0);
          var posAtten = BB.clamp(1.0 - horizDistPop / 22.0, 0.0, 1.0);
          var popVol = 0.025 + 0.095 * zoomAtten * posAtten;
          BB.Audio.playDeckPop(popVol);
        }
        this.lastGlobalDeckPopMs = nowMs;
        this.critDeckBlastTimers[cpId] = nowMs + 3400 + Math.random() * 2800;
      }
    }
  };

  BB.WebGLAsciiRenderer.prototype.syncMapMeshes = function (sanitizedState) {
    if (!this.gl || !sanitizedState || !sanitizedState.map) return;
    if (sanitizedState.dirty.map) {
      for (var i = 0; i < this.islandMeshes.length; i++) {
        this.deleteMesh(this.islandMeshes[i].terrain);
        this.deleteMesh(this.islandMeshes[i].houses);
        this.deleteMesh(this.islandMeshes[i].trees);
      }
      var built = BB.MeshLibrary.buildIslandMeshes(sanitizedState.map);
      this.islandMeshes = [];
      for (var b = 0; b < built.length; b++) {
        this.islandMeshes.push({
          islandId: built[b].islandId,
          cx: built[b].cx,
          cz: built[b].cz,
          radius: built[b].radius,
          terrain: this.uploadMesh(built[b].terrain),
          houses: this.uploadMesh(built[b].houses),
          trees: this.uploadMesh(built[b].trees)
        });
      }
      this.uploadLines('coastlines', BB.MeshLibrary.buildCoastlineLines(sanitizedState.map), false);

      var surfVerts = BB.MeshLibrary.buildShoreSurfMesh ? BB.MeshLibrary.buildShoreSurfMesh(sanitizedState.map) : null;
      if (!this.shoreSurfBuf) this.shoreSurfBuf = this.gl.createBuffer();
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.shoreSurfBuf);
      if (surfVerts && surfVerts.length > 0) {
        this.gl.bufferData(this.gl.ARRAY_BUFFER, surfVerts, this.gl.STATIC_DRAW);
        this.shoreSurfCount = surfVerts.length / 9;
      } else {
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(0), this.gl.STATIC_DRAW);
        this.shoreSurfCount = 0;
      }

      this.deleteMesh(this.weatherMeshes.fog);
      this.deleteMesh(this.weatherMeshes.storm);
      var wx = BB.MeshLibrary.buildWeatherGeometry(sanitizedState.map);
      this.weatherMeshes.fog = this.uploadMesh(wx.fogMesh);
      this.weatherMeshes.storm = this.uploadMesh(wx.stormMesh);
      this.uploadLines('weatherLines', wx.weatherLines, false);

      this.lastFowUpdateMs = 0;
      sanitizedState.dirty.map = false;
      sanitizedState.dirty.weather = false;
    }
  };

  BB.WebGLAsciiRenderer.prototype.computeCameraMatrices = function () {
    var cam = this.camera;
    var M = BB.Math3D;
    var aspect = (this.cssWidth || 1280) / (this.cssHeight || 720);
    var farPlane = Math.max(920.0, cam.distance * 3.8);
    var proj = M.mat4Perspective(42 * Math.PI / 180, aspect, 0.06, farPlane);
    var horiz = Math.cos(cam.pitch) * cam.distance;
    var eyeY = Math.sin(cam.pitch) * cam.distance;
    var eyeX = cam.targetX + Math.sin(cam.yaw) * horiz;
    var eyeZ = cam.targetZ + Math.cos(cam.yaw) * horiz;
    var view = M.mat4LookAt([eyeX, eyeY, eyeZ], [cam.targetX, 0.08, cam.targetZ], [0, 1, 0]);
    var vp = M.mat4Multiply(proj, view);
    this.lastView = view;
    this.lastProj = proj;
    this.lastVP = vp;
    this.lastInvVP = M.mat4Invert(vp);
    return vp;
  };

  function mat4Billboard(wx, wy, wz, scaleW, scaleH, viewMat) {
    var rx = viewMat[0], ry = viewMat[4], rz = viewMat[8];
    var ux = viewMat[1], uy = viewMat[5], uz = viewMat[9];
    var fx = viewMat[2], fy = viewMat[6], fz = viewMat[10];
    var out = new Float32Array(16);
    out[0] = rx * scaleW; out[1] = ry * scaleW; out[2] = rz * scaleW; out[3] = 0;
    out[4] = ux * scaleH; out[5] = uy * scaleH; out[6] = uz * scaleH; out[7] = 0;
    out[8] = fx;          out[9] = fy;          out[10] = fz;         out[11] = 0;
    out[12] = wx;         out[13] = wy;         out[14] = wz;         out[15] = 1;
    return out;
  }

  BB.WebGLAsciiRenderer.prototype.drawMesh = function (gl, loc, item, modelMat, viewMat, projMat, depthNear, depthSpan, objId, colorClass, entityFlag) {
    if (!item || !item.buf || item.count === 0) return;
    gl.uniformMatrix4fv(loc.u.uModel, false, modelMat);
    gl.uniformMatrix4fv(loc.u.uView, false, viewMat);
    gl.uniformMatrix4fv(loc.u.uProj, false, projMat);
    gl.uniform1f(loc.u.uDepthNear, depthNear);
    gl.uniform1f(loc.u.uDepthSpan, depthSpan);
    if (loc.u.uObjectId !== undefined && loc.u.uObjectId !== null) {
      gl.uniform1f(loc.u.uObjectId, objId);
      gl.uniform1f(loc.u.uColorClass, colorClass);
      gl.uniform1f(loc.u.uEntityFlag, entityFlag);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 32;
    gl.enableVertexAttribArray(loc.a.aPos);
    gl.vertexAttribPointer(loc.a.aPos, 3, gl.FLOAT, false, stride, 0);
    if (loc.a.aNorm >= 0) { gl.enableVertexAttribArray(loc.a.aNorm); gl.vertexAttribPointer(loc.a.aNorm, 3, gl.FLOAT, false, stride, 12); }
    if (loc.a.aBank >= 0) { gl.enableVertexAttribArray(loc.a.aBank); gl.vertexAttribPointer(loc.a.aBank, 1, gl.FLOAT, false, stride, 24); }
    if (loc.a.aAccent >= 0) { gl.enableVertexAttribArray(loc.a.aAccent); gl.vertexAttribPointer(loc.a.aAccent, 1, gl.FLOAT, false, stride, 28); }
    gl.drawArrays(gl.TRIANGLES, 0, item.count);
  };

  function evalProjectilePose(pj, now) {
    var t = BB.clamp((now - pj.startTime) / pj.durationMs, 0, 1);
    var pos, nextPos;

    if (pj.segments && pj.segments.length > 0) {
      var pts = pj.segments[0];
      var fIdx = t * (pts.length - 1);
      var i0 = Math.min(pts.length - 2, Math.floor(fIdx));
      var frac = fIdx - i0;
      var a = pts[i0], b = pts[i0 + 1];
      pos = [a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac, a.z + (b.z - a.z) * frac];
      nextPos = [b.x, b.y, b.z];
    } else {
      var t2 = Math.min(1, t + 0.015);
      pos = BB.Math3D.sampleTrajectoryPoint(pj.kind, pj.x1, pj.z1, pj.x2, pj.z2, t);
      nextPos = BB.Math3D.sampleTrajectoryPoint(pj.kind, pj.x1, pj.z1, pj.x2, pj.z2, t2);
    }

    var dx = nextPos[0] - pos[0], dy = nextPos[1] - pos[1], dz = nextPos[2] - pos[2];
    var hLen = Math.hypot(dx, dz) || 1e-4;
    var yaw = Math.atan2(dz, dx);
    var pitch = Math.atan2(dy, hLen);
    return { pos: pos, yaw: yaw, pitch: pitch };
  }

  BB.WebGLAsciiRenderer.prototype.renderScenePass = function (gl, loc, sanitizedState, uiContext, viewMat, projMat, timeSec) {
    var M = BB.Math3D;
    var cam = this.camera;
    var camDist = cam.distance;
    var dynScale = this.computeDynScale(camDist);
    var depthNear = Math.max(0.06, camDist * 0.12);
    var depthSpan = Math.max(55.0, camDist * 2.40);
    // Keep wide horizon visible at closest zoom so neighboring allied ships & islands always appear when rotating!
    var cullRadius = Math.max(185.0, camDist * 2.35 + 85.0);
    var showProps = camDist <= BB.ZOOM.PROP_CULL;
    var ident = M.mat4Create();
    var slotCounter = 2;
    var subY = BB.SUBSURFACE_Y !== undefined ? BB.SUBSURFACE_Y : -0.82;
    var self = this;
    this.visibleCarrierDeckDraws = [];
    this.fxPlumeQuads = [];

    // Collect friendly ship coordinates for cloud anti-occlusion uniform
    this.allyCount = 0;
    var allKeys = Object.keys(sanitizedState.ships);
    for (var ak = 0; ak < allKeys.length && this.allyCount < 6; ak++) {
      var ash = sanitizedState.ships[allKeys[ak]];
      if (!ash.sunk && ash.side === sanitizedState.viewerSide) {
        var avis = this.shipVisuals[ash.id];
        this.allyPosUniform[this.allyCount * 3] = avis ? avis.x : ash.x;
        this.allyPosUniform[this.allyCount * 3 + 1] = 0;
        this.allyPosUniform[this.allyCount * 3 + 2] = avis ? avis.z : ash.z;
        this.allyCount++;
      }
    }

    if (loc.u.uIsCloudPass) gl.uniform1f(loc.u.uIsCloudPass, 0.0);
    if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, 0.0);
    if (loc.u.uTime) gl.uniform1f(loc.u.uTime, timeSec);
    if (loc.u.uAllyCount) gl.uniform1f(loc.u.uAllyCount, this.allyCount);
    if (loc.u.uAllyPos) gl.uniform3fv(loc.u.uAllyPos, this.allyPosUniform);
    if (loc.u.uMapSize) gl.uniform1f(loc.u.uMapSize, BB.MAP_SIZE || 300);
    if (loc.u.uFowTex) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.fowTex);
      gl.uniform1i(loc.u.uFowTex, 3);
    }

    // 1. Procedural Smooth Islands (Full natural color in revealed zones, translucent soft gray in Fog of War!)
    if (loc.u.uApplyFow) gl.uniform1f(loc.u.uApplyFow, 1.0);
    for (var ii = 0; ii < this.islandMeshes.length; ii++) {
      var im = this.islandMeshes[ii];
      if (BB.dist(cam.targetX, cam.targetZ, im.cx, im.cz) > cullRadius + im.radius * 1.6) continue;
      slotCounter++;
      var islObjId = ((slotCounter % 230) + 12) / 255.0;
      this.drawMesh(gl, loc, im.terrain, ident, viewMat, projMat, depthNear, depthSpan, islObjId, -1.0, 0.50);
      if (showProps) {
        slotCounter++;
        this.drawMesh(gl, loc, im.houses, ident, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
        slotCounter++;
        this.drawMesh(gl, loc, im.trees, ident, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
      }
    }
    if (loc.u.uApplyFow) gl.uniform1f(loc.u.uApplyFow, 0.0);

    // 2. Underwater Moored Sea Mines (proportional scale to ships)
    var mines = sanitizedState.mines || [];
    var mineScale = Math.max(0.75, Math.min(1.8, dynScale * 0.85));
    for (var mi = 0; mi < mines.length; mi++) {
      var mn = mines[mi];
      if (BB.dist(cam.targetX, cam.targetZ, mn.x, mn.z) > cullRadius) continue;
      slotCounter++;
      var mMat = M.mat4FromTransform(mn.x, subY + 0.32 + Math.sin(timeSec * 2.2 + mi) * 0.03, mn.z, timeSec * 0.4, 0, mineScale);
      var mFlag = mn.side === sanitizedState.viewerSide ? 0.50 : 0.74;
      this.drawMesh(gl, loc, this.sharedMeshes.mine, mMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, mFlag);
    }

    // 3. LKP Ghost Silhouettes (faction-aware GLB or scaled procedural fallback, waterline-clipped!)
    if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, 1.0);
    var lkps = sanitizedState.lkps || [];
    for (var li = 0; li < lkps.length; li++) {
      var lkp = lkps[li];
      var lFac = lkp.variantId && BB.getVariant(lkp.variantId) ? BB.getVariant(lkp.variantId).faction : 'CRN';
      var lParts = this.factionModelCache[lFac + '_' + lkp.classId] || this.shipPartCache[lkp.classId];
      if (!lParts || BB.dist(cam.targetX, cam.targetZ, lkp.x, lkp.z) > cullRadius) continue;
      slotCounter++;
      var lObjId = ((slotCounter % 230) + 12) / 255.0;
      var lScale = dynScale * (lParts.proceduralScale || 1.0);
      var lDraft = this.getShipDraftY({ classId: lkp.classId, length: (BB.CLASSES[lkp.classId] && BB.CLASSES[lkp.classId].length) || 6.8, submerged: false });
      var lMat = M.mat4FromTransform(lkp.x, lDraft, lkp.z, lkp.heading || 0, 0, lScale);
      for (var ls = 0; ls < lParts.sections.length; ls++) {
        this.drawMesh(gl, loc, lParts.sections[ls], lMat, viewMat, projMat, depthNear, depthSpan, lObjId, 0.06, 0.60);
      }
    }
    if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, 0.0);

    // Helper: pick faction fighter mesh & exhaust anchors
    function getFighterRig(fac) {
      var fm = self.factionModelCache[fac + '_FIGHTER'];
      if (fm && fm.meshItem && fm.meshItem.buf) return fm;
      return {
        meshItem: self.sharedMeshes.aircraft,
        exhaustAnchors: self.fighterExhausts,
        modelLength: (self.sharedMeshes.aircraft && self.sharedMeshes.aircraft.modelLength) || 0.68
      };
    }

    // 4. Surviving Friendly & Visible Enemy Warships (Articulated Faction GLBs + Waterline Draft Immersion + 2D Fire/Smoke!)
    var nowMs = performance.now();
    var busyCarrierIds = {};
    for (var bmi = 0; bmi < this.activeAirMissions.length; bmi++) {
      var bam = this.activeAirMissions[bmi];
      if (!bam || !bam.carrierId) continue;
      if (nowMs >= bam.startTime && nowMs <= bam.startTime + bam.durationMs) {
        busyCarrierIds[bam.carrierId] = true;
      }
    }

    var selId = uiContext && uiContext.selectedShipId;
    var shipKeys = Object.keys(sanitizedState.ships);
    for (var si = 0; si < shipKeys.length; si++) {
      var s = sanitizedState.ships[shipKeys[si]];
      if (s.sunk) continue;
      var sFac = this.getShipFaction(s);
      var parts = this.factionModelCache[sFac + '_' + s.classId] || this.shipPartCache[s.classId];
      if (!parts) continue;
      var vis = this.shipVisuals[s.id];
      var sx = vis ? vis.x : s.x;
      var sz = vis ? vis.z : s.z;
      if (BB.dist(cam.targetX, cam.targetZ, sx, sz) > cullRadius + s.length * 2.0) continue;

      slotCounter++;
      var shipObjId = ((slotCounter % 230) + 12) / 255.0;
      var syaw = vis ? vis.yaw : s.heading;
      var stYaw = vis ? vis.turretYaw : s.turretYaw;
      var srYaw = vis ? vis.radarYaw : s.radarYaw;

      var shipRenderScale = dynScale * (parts.proceduralScale || 1.0);
      var baseDepth = vis && vis.depthY !== undefined ? vis.depthY : this.getShipDraftY(s);
      var bob = s.submerged ? (Math.sin(timeSec * 1.1 + sx) * 0.015) : (Math.sin(timeSec * 1.65 + sx * 0.14 + sz * 0.09) * 0.022);
      var turnRoll = (vis && vis.turnBank) ? vis.turnBank : 0.0;
      var roll = s.submerged ? 0.0 : (Math.sin(timeSec * 1.25 + sz * 0.18) * 0.028 + turnRoll);
      var hullMat = M.mat4FromTransform(sx, baseDepth + bob, sz, syaw, roll, shipRenderScale);
      var isSel = (selId === s.id);
      var isEnemy = s.side !== sanitizedState.viewerSide;
      var baseColor = (s.classId === 'SS') ? 0.25 : 0.06;

      if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, s.submerged ? 0.0 : 1.0);

      function secFlag(secIdx) {
        // Both friendly (0.16) and detected enemy (0.21) submerged subs render visibly dark/black under the translucent water!
        if (s.submerged) return isEnemy ? 0.21 : 0.16;
        var sec = s.sections[secIdx];
        if (sec && sec.hp < sec.maxHp * 0.65) return 0.34;
        if (isEnemy) return 0.74;
        if (isSel) return 0.94;
        return 0.52;
      }

      if (parts.customOverride) {
        this.drawMesh(gl, loc, parts.customOverride, hullMat, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, secFlag(0));
      } else {
        for (var k = 0; k < parts.sections.length; k++) {
          this.drawMesh(gl, loc, parts.sections[k], hullMat, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, secFlag(k));
        }

        var relTurretYaw = BB.angleDiff(syaw, stYaw);
        for (var ti = 0; ti < parts.turrets.length; ti++) {
          var tr = parts.turrets[ti];
          var deltaYaw = BB.angleDiff(tr.restYaw || 0, relTurretYaw);
          var tWorld = M.mat4Multiply(hullMat, M.mat4Multiply(M.mat4Translate(ident, tr.ox, tr.oy, tr.oz), M.mat4RotateY(deltaYaw)));
          this.drawMesh(gl, loc, tr.meshItem, tWorld, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, secFlag(Math.min(s.sections.length - 1, tr.secIdx || 0)));
        }

        var radarList = parts.radars && parts.radars.length ? parts.radars : (parts.radarDish ? [parts.radarDish] : []);
        for (var ri = 0; ri < radarList.length; ri++) {
          var rd = radarList[ri];
          var rWorld = M.mat4Multiply(hullMat, M.mat4Multiply(M.mat4Translate(ident, rd.ox, rd.oy, rd.oz), M.mat4RotateY(BB.angleDiff(syaw, srYaw))));
          this.drawMesh(gl, loc, rd.meshItem, rWorld, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, secFlag(Math.min(s.sections.length - 1, rd.secIdx || 0)));
        }

        // Queue painted carrier flight deck runway markings for depth-tested post-ASCII composite
        if (s.classId === 'CV') {
          var dmUse = parts.deckMarkings || (sFac === 'CRN' ? parts.deckMarkingsCRN : parts.deckMarkingsUFN);
          if (dmUse) this.visibleCarrierDeckDraws.push({ hullMat: hullMat, deckMarkings: dmUse, objId: shipObjId, alpha: 1.0 });
        }

        // Idle Carrier Jets parked strictly off-runway on flight deck apron; 100% hidden when flight ops are active!
        if (s.classId === 'CV' && !busyCarrierIds[s.id]) {
          var fRig = getFighterRig(sFac);
          if (fRig && fRig.meshItem && fRig.meshItem.buf) {
            var carSpan = (parts.bounds && parts.bounds.max && parts.bounds.min)
              ? Math.max(2.0, parts.bounds.max[0] - parts.bounds.min[0])
              : (BB.CLASSES.CV.length / (parts.proceduralScale || 1.0));
            var fighterModelLen = fRig.modelLength || ((BB.getUnitTargetLength && BB.getUnitTargetLength('UFN_FIGHTER')) || 1.404);
            var fighterLocalScale = (carSpan * (BB.AIRCRAFT_TO_CV_RATIO || 0.078)) / Math.max(0.1, fighterModelLen);
            var parkedSpots = (BB.MeshLibrary && BB.MeshLibrary.computeCarrierParkedSpots)
              ? BB.MeshLibrary.computeCarrierParkedSpots({ shipMeta: parts.shipMeta, bounds: parts.bounds, faction: sFac })
              : [
                { x: -carSpan * 0.25, y: 0.95, z: -0.65, yaw: 0.22 },
                { x:  0.0,            y: 0.95, z: -0.65, yaw: 0.20 },
                { x:  carSpan * 0.25, y: 0.95, z: -0.65, yaw: 0.18 }
              ];
            for (var pki = 0; pki < parkedSpots.length; pki++) {
              var sp = parkedSpots[pki];
              var spy = ((sp.y !== undefined) ? sp.y : ((parts.shipMeta && parts.shipMeta.deckSurfaceY) || 0.95)) + 0.04;
              var apMat = M.mat4Multiply(hullMat, M.mat4FromPosYawPitchRoll(sp.x, spy, sp.z, sp.yaw, 0, 0, fighterLocalScale));
              slotCounter++;
              var jetObjId = ((slotCounter % 230) + 12) / 255.0;
              this.drawMesh(gl, loc, fRig.meshItem, apMat, viewMat, projMat, depthNear, depthSpan, jetObjId, 0.26, isEnemy ? 0.74 : 0.52);
            }
          }
        }
      }

      if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, 0.0);

      // 4-Tier HP-Based Damage Fire & Smoke anchored strictly to surface-raycast fireSlots (zero floating!)
      if (!s.submerged && s.sections && s.sections.length > 0) {
        var totalHp = 0, totalMaxHp = 0;
        for (var hsi = 0; hsi < s.sections.length; hsi++) {
          totalHp += Math.max(0, s.sections[hsi].hp || 0);
          totalMaxHp += Math.max(1, s.sections[hsi].maxHp || 1);
        }
        var hpFrac = totalMaxHp > 0 ? (totalHp / totalMaxHp) : 1.0;
        var dmgTier = hpFrac >= 0.88 ? 0 : (hpFrac >= 0.65 ? 1 : (hpFrac >= 0.42 ? 2 : (hpFrac >= 0.20 ? 3 : 4)));
        if (dmgTier > 0) {
          var cosS = Math.cos(syaw), sinS = Math.sin(syaw);
          var deckLocalY = (parts.shipMeta && parts.shipMeta.deckSurfaceY !== undefined)
            ? parts.shipMeta.deckSurfaceY
            : ((parts.bounds && parts.bounds.max) ? Math.min(1.15, parts.bounds.max[1] * 0.30) : 0.72);
          var hullBeam = (parts.bounds && parts.bounds.max && parts.bounds.min)
            ? Math.max(1.2, (parts.bounds.max[2] - parts.bounds.min[2]) * shipRenderScale)
            : (2.2 * dynScale);
          var bS = Math.max(0.56, Math.min(1.48, hullBeam * 0.31));
          var slots = (parts.fireSlots && parts.fireSlots.length >= 2) ? parts.fireSlots : [
            { x: 0, y: deckLocalY - 0.04, z: 0 },
            { x: 1.0, y: deckLocalY - 0.04, z: 0 },
            { x: -1.0, y: deckLocalY - 0.04, z: 0 },
            { x: -0.4, y: deckLocalY - 0.04, z: 0 }
          ];
          var rendererQuads = this.fxPlumeQuads;
          var emitSlot = function (slotIdx, fireMul, smokeStyle, puffCount, smokeW, riseMul, windMul, hugTight, fireHeat) {
            var sl = slots[Math.min(slots.length - 1, slotIdx)];
            var wx = sx + (cosS * sl.x - sinS * sl.z) * shipRenderScale;
            var wz = sz + (sinS * sl.x + cosS * sl.z) * shipRenderScale;
            var wy = baseDepth + bob + sl.y * shipRenderScale;
            var fW = 0, fH = 0;
            if (fireMul > 0) {
              fW = fireMul * bS * 1.06;
              fH = fireMul * bS * 0.94;
              var jitX = Math.sin(slotIdx * 3.7 + shipObjId * 11.0) * fW * 0.08;
              var jitZ = Math.cos(slotIdx * 2.9 + shipObjId * 13.0) * fW * 0.08;
              rendererQuads.push({
                x: wx + jitX, y: wy - fH * 0.06, z: wz + jitZ,
                w: fW, h: fH,
                fxType: 0.0, seed: 1.37 + slotIdx * 3.13 + shipObjId * 19.0,
                life: fireMul >= 1.2 ? 0.96 : 0.84, heat: fireHeat,
                anchorBottom: true
              });
              if (fireMul >= 1.35) {
                // Secondary licking tongue inside large Tier 3/4 conflagration
                rendererQuads.push({
                  x: wx + cosS * fW * 0.22 - sinS * fW * 0.12,
                  y: wy - fH * 0.06,
                  z: wz + sinS * fW * 0.22 + cosS * fW * 0.12,
                  w: fW * 0.72, h: fH * 0.78,
                  fxType: 0.0, seed: 5.91 + slotIdx * 2.41 + shipObjId * 13.0,
                  life: 0.88, heat: 0.92,
                  anchorBottom: true
                });
              }
            }
            var yStart = wy + (fireMul > 0 ? fH * (hugTight ? 0.28 : 0.42) : 0.08);
            var sScale = Math.max(0.75, Math.min(2.15, bS * smokeW));
            for (var spIdx = 0; spIdx < puffCount; spIdx++) {
              var phase = (timeSec * (0.24 + (smokeStyle - 0.6) * 0.05) + spIdx / puffCount + slotIdx * 0.19) % 1.0;
              var tCurve = Math.pow(phase, 1.06);
              var rise = tCurve * riseMul * Math.max(0.88, Math.min(2.1, sScale * 1.05));
              var windFactor = Math.pow(tCurve, hugTight ? 1.52 : 1.35);
              var sway = Math.sin(timeSec * 0.95 + spIdx * 1.7 + slotIdx * 2.2) * (0.04 + windFactor * 0.34);
              var windX = windFactor * windMul * Math.max(0.82, sScale * 0.82) + sway;
              var windZ = windFactor * windMul * 0.44 * Math.max(0.82, sScale * 0.82);
              var puffW = (fireMul > 0 ? fW * (hugTight ? 0.56 : 0.48) : bS * 0.52) + Math.pow(tCurve, 0.82) * sScale * (hugTight ? 2.45 : 2.10);
              var puffHeat = fireMul > 0 ? (Math.max(0.0, 1.0 - tCurve * 2.5) * fireHeat * 0.88) : 0.0;
              rendererQuads.push({
                x: wx + windX, y: yStart + rise, z: wz + windZ,
                w: puffW * 1.08, h: puffW * 0.94,
                fxType: smokeStyle, seed: 2.13 + spIdx * 4.37 + slotIdx * 1.89 + shipObjId * 11.0,
                life: phase, heat: puffHeat,
                anchorBottom: false
              });
            }
          };

          if (dmgTier === 1) {
            // Tier 1: Lightest — single faint wispy gray smoke plume near bridge, NO fire
            emitSlot(0, 0.0, 0.62, 5, 0.88, 3.6, 2.4, false, 0.0);
          } else if (dmgTier === 2) {
            // Tier 2: Small fire + stronger smoke + tiny ember fire
            emitSlot(0, 0.72, 0.90, 7, 1.05, 4.8, 3.2, false, 0.85);
            emitSlot(1, 0.46, 0.80, 4, 0.76, 3.4, 2.3, false, 0.82);
          } else if (dmgTier === 3) {
            // Tier 3: One LARGE fire (hugging darker smoke) + middle fires on earlier spots
            var largeSlot = (s.sections.length <= 2) ? 1 : 2;
            emitSlot(largeSlot, 1.48, 1.20, 9, 1.25, 6.4, 4.2, true, 1.0);
            emitSlot(0, 0.94, 1.14, 7, 1.10, 5.2, 3.5, true, 0.90);
            if (s.sections.length > 2) emitSlot(1, 0.90, 1.12, 7, 1.06, 4.9, 3.3, true, 0.88);
          } else {
            // Tier 4: Maximum conflagrations + thick pitch-black dense smoke hugging flame halos
            var activeSlots = (s.classId === 'FSG') ? 2 : ((s.classId === 'DD' || s.classId === 'SS') ? 3 : 4);
            for (var tsI = 0; tsI < activeSlots; tsI++) {
              var mulT4 = tsI === 0 ? 1.60 : (tsI === 2 ? 1.54 : 1.46);
              emitSlot(tsI, mulT4, 1.44, tsI === 0 ? 10 : 9, 1.38, 6.9, 4.5, true, 1.0);
            }
          }
        }
      }
    }

    // 4b. Active Sinking 3D Ships (6.2s siren + break-in-half rough torn bulkhead + 3s post-sink smoke + 1.8s underwater fade)
    var sinkKeysR = Object.keys(this.sinkingShips);
    for (var sr = 0; sr < sinkKeysR.length; sr++) {
      var skR = this.sinkingShips[sinkKeysR[sr]];
      var sParts = this.factionModelCache[skR.faction + '_' + skR.classId] || this.shipPartCache[skR.classId];
      if (!sParts) continue;
      if (BB.dist(cam.targetX, cam.targetZ, skR.x, skR.z) > cullRadius + skR.length * 2.5) continue;

      var skAgeR = Math.max(0, nowMs - skR.startTime);
      var sinkT = BB.clamp(skAgeR / skR.sinkDurationMs, 0, 1);
      var sinkEase = sinkT * sinkT * (3.0 - 2.0 * sinkT);
      var fadeT = BB.clamp((skAgeR - skR.sinkDurationMs) / skR.fadeDurationMs, 0, 1);
      var sinkAlpha = skAgeR <= skR.sinkDurationMs ? 1.0 : Math.max(0.02, 1.0 - fadeT * fadeT);
      var skScaleR = dynScale * (sParts.proceduralScale || 1.0);
      var maxHullH = (sParts.bounds && sParts.bounds.max) ? Math.max(1.2, sParts.bounds.max[1] * skScaleR) : (2.6 * dynScale);
      var halfLenR = skR.length * 0.46 * dynScale;
      var skCosR = Math.cos(skR.yaw), skSinR = Math.sin(skR.yaw);

      function smooth01(a, b, x) {
        var t = BB.clamp((x - a) / Math.max(1e-5, b - a), 0, 1);
        return t * t * (3.0 - 2.0 * t);
      }

      var canBreak = !!(skR.breakInHalf && sParts.bowHalf && sParts.sternHalf && !sParts.customOverride);
      if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, 2.0);
      if (canBreak) {
        var crackT = smooth01(0.04, 0.42, sinkT);
        var plungeT = smooth01(0.28, 1.0, sinkT);
        var splitXLocal = sParts.splitX || 0;
        var gapBow = crackT * skR.length * 0.055 * dynScale + plungeT * skR.length * 0.055 * dynScale;
        var gapStern = crackT * skR.length * 0.055 * dynScale + plungeT * skR.length * 0.050 * dynScale;
        var bowPitch = skR.bowPitchMax * Math.sin(crackT * Math.PI * 0.5) * (1.0 - plungeT * 0.12);
        var sternPitch = skR.sternPitchMax * Math.sin(crackT * Math.PI * 0.5) * (1.0 - plungeT * 0.12);
        var bowRoll = skR.bowRollTarget * plungeT;
        var sternRoll = skR.sternRollTarget * plungeT;
        var bowDrop = plungeT * skR.bowSinkRate * (maxHullH + halfLenR * Math.sin(Math.abs(bowPitch)) + 1.15) + crackT * 0.35;
        var sternDrop = plungeT * skR.sternSinkRate * (maxHullH + halfLenR * Math.sin(Math.abs(sternPitch)) + 1.15) + crackT * 0.32;

        var bowWX = skR.x + skCosR * (splitXLocal * skScaleR + gapBow);
        var bowWZ = skR.z + skSinR * (splitXLocal * skScaleR + gapBow);
        var sternWX = skR.x + skCosR * (splitXLocal * skScaleR - gapStern);
        var sternWZ = skR.z + skSinR * (splitXLocal * skScaleR - gapStern);

        var invSplit = M.mat4Translate(ident, -splitXLocal, 0, 0);
        var bowMat = M.mat4Multiply(M.mat4FromPosYawPitchRoll(bowWX, skR.baseDepth - bowDrop, bowWZ, skR.yaw + skR.bowYawDrift * plungeT, bowPitch, bowRoll, skScaleR), invSplit);
        var sternMat = M.mat4Multiply(M.mat4FromPosYawPitchRoll(sternWX, skR.baseDepth - sternDrop, sternWZ, skR.yaw + skR.sternYawDrift * plungeT, sternPitch, sternRoll, skScaleR), invSplit);

        slotCounter++;
        var bowObjId = ((slotCounter % 230) + 12) / 255.0;
        slotCounter++;
        var sternObjId = ((slotCounter % 230) + 12) / 255.0;
        this.drawMesh(gl, loc, sParts.bowHalf, bowMat, viewMat, projMat, depthNear, depthSpan, bowObjId, 0.93, sinkAlpha);
        this.drawMesh(gl, loc, sParts.sternHalf, sternMat, viewMat, projMat, depthNear, depthSpan, sternObjId, 0.93, sinkAlpha);

        for (var skTiB = 0; skTiB < sParts.turrets.length; skTiB++) {
          var sTrB = sParts.turrets[skTiB];
          var isBowT = sTrB.ox >= splitXLocal;
          var stMatB = M.mat4Multiply(isBowT ? bowMat : sternMat, M.mat4Translate(ident, sTrB.ox, sTrB.oy, sTrB.oz));
          this.drawMesh(gl, loc, sTrB.meshItem, stMatB, viewMat, projMat, depthNear, depthSpan, isBowT ? bowObjId : sternObjId, 0.93, sinkAlpha);
        }
        var sRdrListB = sParts.radars && sParts.radars.length ? sParts.radars : (sParts.radarDish ? [sParts.radarDish] : []);
        for (var skRiB = 0; skRiB < sRdrListB.length; skRiB++) {
          var sRdB = sRdrListB[skRiB];
          var isBowR = sRdB.ox >= splitXLocal;
          var srMatB = M.mat4Multiply(isBowR ? bowMat : sternMat, M.mat4Translate(ident, sRdB.ox, sRdB.oy, sRdB.oz));
          this.drawMesh(gl, loc, sRdB.meshItem, srMatB, viewMat, projMat, depthNear, depthSpan, isBowR ? bowObjId : sternObjId, 0.93, sinkAlpha);
        }
        if (skR.classId === 'CV') {
          var sDmUseB = sParts.deckMarkings || (skR.faction === 'CRN' ? sParts.deckMarkingsCRN : sParts.deckMarkingsUFN);
          var dmFadeB = Math.max(0.0, 1.0 - crackT * 2.2) * sinkAlpha;
          if (sDmUseB && dmFadeB > 0.02) {
            var skMatWhole = M.mat4FromPosYawPitchRoll(skR.x, skR.baseDepth - bowDrop * 0.4, skR.z, skR.yaw, 0, 0, skScaleR);
            this.visibleCarrierDeckDraws.push({ hullMat: skMatWhole, deckMarkings: sDmUseB, objId: bowObjId, alpha: dmFadeB });
          }
        }
      } else {
        var sinkDrop = sinkEase * (maxHullH + 1.15);
        var skPitch = skR.pitchTarget * sinkEase;
        var skRoll = skR.rollTarget * sinkEase + Math.sin(timeSec * 2.4 + sr) * 0.025 * (1.0 - sinkEase);
        var skMat = M.mat4FromPosYawPitchRoll(skR.x, skR.baseDepth - sinkDrop, skR.z, skR.yaw, skPitch, skRoll, skScaleR);

        slotCounter++;
        var sinkObjId = ((slotCounter % 230) + 12) / 255.0;
        if (sParts.customOverride) {
          this.drawMesh(gl, loc, sParts.customOverride, skMat, viewMat, projMat, depthNear, depthSpan, sinkObjId, 0.93, sinkAlpha);
        } else {
          for (var skSecI = 0; skSecI < sParts.sections.length; skSecI++) {
            this.drawMesh(gl, loc, sParts.sections[skSecI], skMat, viewMat, projMat, depthNear, depthSpan, sinkObjId, 0.93, sinkAlpha);
          }
          for (var skTi = 0; skTi < sParts.turrets.length; skTi++) {
            var sTr = sParts.turrets[skTi];
            var stMat = M.mat4Multiply(skMat, M.mat4Translate(ident, sTr.ox, sTr.oy, sTr.oz));
            this.drawMesh(gl, loc, sTr.meshItem, stMat, viewMat, projMat, depthNear, depthSpan, sinkObjId, 0.93, sinkAlpha);
          }
          var sRdrList = sParts.radars && sParts.radars.length ? sParts.radars : (sParts.radarDish ? [sParts.radarDish] : []);
          for (var skRi = 0; skRi < sRdrList.length; skRi++) {
            var sRd = sRdrList[skRi];
            var srMat = M.mat4Multiply(skMat, M.mat4Translate(ident, sRd.ox, sRd.oy, sRd.oz));
            this.drawMesh(gl, loc, sRd.meshItem, srMat, viewMat, projMat, depthNear, depthSpan, sinkObjId, 0.93, sinkAlpha);
          }
          if (skR.classId === 'CV') {
            var sDmUse = sParts.deckMarkings || (skR.faction === 'CRN' ? sParts.deckMarkingsCRN : sParts.deckMarkingsUFN);
            var dmFade = Math.max(0.0, 1.0 - sinkEase * 1.55) * sinkAlpha;
            if (sDmUse && dmFade > 0.02) {
              this.visibleCarrierDeckDraws.push({ hullMat: skMat, deckMarkings: sDmUse, objId: sinkObjId, alpha: dmFade });
            }
          }
        }
      }
      if (loc.u.uWaterClipMode) gl.uniform1f(loc.u.uWaterClipMode, 0.0);

      // Boiling whitewater foam ring while hull plunges beneath the waves
      if (sinkEase < 0.92) {
        for (var wfI = 0; wfI < 5; wfI++) {
          var along = (wfI / 4 - 0.5) * 2.0 * halfLenR;
          var wfPhase = (timeSec * 0.68 + wfI * 0.23 + sr * 0.19) % 1.0;
          var wfSide = (wfI % 2 === 0 ? 1 : -1) * (0.55 + wfPhase * 0.95) * Math.max(0.9, dynScale * 0.75);
          this.fxPlumeQuads.push({
            x: skR.x + skCosR * along - skSinR * wfSide,
            y: 0.03,
            z: skR.z + skSinR * along + skCosR * wfSide,
            w: (1.5 + wfPhase * 1.4) * Math.max(0.85, dynScale * 0.78),
            h: (0.95 + (1.0 - sinkEase) * 0.85) * Math.max(0.85, dynScale * 0.78),
            fxType: 2.0, seed: 8.1 + wfI * 2.3 + sr * 3.7,
            life: wfPhase, heat: 0.0,
            anchorBottom: true
          });
        }
      }

      // 3-Second Post-Sink Smoke Column rising straight from exact sink spot (12 staggered puffs over 0..2800ms, each lives 2200ms)
      for (var psI = 0; psI < 12; psI++) {
        var bornAtMs = psI * 255;
        var pAgeMs = skAgeR - bornAtMs;
        if (pAgeMs < 0 || pAgeMs > 2200) continue;
        var pLife = pAgeMs / 2200;
        var pOff = ((psI % 5) - 2) * halfLenR * 0.22;
        var pRise = Math.pow(pLife, 0.88) * 6.2 * Math.max(0.90, dynScale * 0.85);
        var pWind = Math.pow(pLife, 1.35) * 2.6 * Math.max(0.85, dynScale * 0.80);
        this.fxPlumeQuads.push({
          x: skR.x + skCosR * pOff + pWind,
          y: 0.18 + pRise,
          z: skR.z + skSinR * pOff + pWind * 0.45,
          w: (1.45 + Math.pow(pLife, 0.78) * 3.1) * Math.max(0.85, dynScale * 0.85),
          h: (1.28 + Math.pow(pLife, 0.78) * 2.7) * Math.max(0.85, dynScale * 0.85),
          fxType: 1.28, seed: 4.3 + psI * 3.7 + sr * 2.9,
          life: pLife, heat: Math.max(0, 1.0 - pLife * 2.2) * (1.0 - sinkEase) * 0.70,
          anchorBottom: false
        });
      }
    }

    // 5. Distinct Live 3D Projectiles (Realistic scale relative to 2x ships!)
    var projScaleBase = Math.max(0.95, Math.min(2.0, dynScale * 0.95));
    for (var pi = 0; pi < this.activeProjectiles.length; pi++) {
      var pj = this.activeProjectiles[pi];
      if (nowMs < pj.startTime) continue;
      var pose = evalProjectilePose(pj, nowMs);
      var sampleGap = pj.kind === 'MISSILE' ? 0.75 : (pj.kind === 'ROCKET' ? 0.55 : 0.45);
      var maxPts = pj.kind === 'MISSILE' ? 240 : (pj.kind === 'ROCKET' ? 100 : (pj.kind === 'TORPEDO' ? 55 : 34));
      if (pj.trail.length === 0 || BB.dist(pose.pos[0], pose.pos[2], pj.trail[pj.trail.length - 1][0], pj.trail[pj.trail.length - 1][2]) > sampleGap) {
        pj.trail.push(pose.pos.slice());
        if (pj.trail.length > maxPts) pj.trail.shift();
      }
      var meshItem = pj.kind === 'TORPEDO' ? this.sharedMeshes.torpedo :
        (pj.kind === 'SHELL' ? this.sharedMeshes.shell :
        (pj.kind === 'ROCKET' ? this.sharedMeshes.rocket : this.sharedMeshes.missile));
      var baseKindScale = pj.kind === 'TORPEDO' ? 0.72 : (pj.kind === 'SHELL' ? 0.48 : (pj.kind === 'ROCKET' ? 0.58 : 0.82));
      slotCounter++;
      var pMat = M.mat4FromPosYawPitchRoll(pose.pos[0], pose.pos[1], pose.pos[2], pose.yaw, pose.pitch, 0, baseKindScale * projScaleBase);
      var pBank = pj.kind === 'TORPEDO' ? 0.25 : 0.86;
      this.drawMesh(gl, loc, meshItem, pMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, pBank, pj.kind === 'TORPEDO' ? 0.16 : 0.94);
    }

    // 6. Live Multi-Stage Carrier Air Wing Squadrons (Faction Fighter GLBs + Clear-Runway Catapult & RTB)
    var airRatio = BB.AIRCRAFT_TO_CV_RATIO || 0.078;
    var defaultCvLen = (BB.CLASSES && BB.CLASSES.CV && BB.CLASSES.CV.length) || 18.0;
    var calcJetScale = function (rig, altT) {
      var mLen = (rig && rig.modelLength) ? rig.modelLength : ((BB.getUnitTargetLength && BB.getUnitTargetLength('UFN_FIGHTER')) || 1.404);
      var deckSc = dynScale * ((defaultCvLen * airRatio) / Math.max(0.1, mLen));
      var boost = camDist > 78 ? 0.35 : 0.10;
      return deckSc * (1.0 + BB.clamp(altT || 0, 0, 1) * boost);
    };
    var drawJetFlames = function (jetMat, seed, power, exhausts) {
      if (!self.sharedMeshes.afterburner || !self.sharedMeshes.afterburner.buf || power <= 0.05) return;
      var list = (exhausts && exhausts.length) ? exhausts : self.fighterExhausts;
      for (var ei = 0; ei < list.length; ei++) {
        var ez = list[ei];
        var flk = (0.85 + 0.30 * Math.sin(timeSec * 38.0 + seed * 2.3 + ei)) * power;
        var fMat = M.mat4Multiply(jetMat, M.mat4Translate(ident, ez.x, ez.y, ez.z));
        fMat[0] *= flk; fMat[1] *= flk; fMat[2] *= flk;
        self.drawMesh(gl, loc, self.sharedMeshes.afterburner, fMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, 0.88, 1.0);
      }
    };

    var inTransitCapIds = {};
    var liveAirCoords = [];
    for (var ai = 0; ai < this.activeAirMissions.length; ai++) {
      var am = this.activeAirMissions[ai];
      var prog = BB.clamp((nowMs - am.startTime) / am.durationMs, 0, 1);
      am.tracers = [];
      if (am.isCap && am.capZoneId && prog < 0.995) {
        inTransitCapIds[am.capZoneId] = true;
      }

      var carShip = am.carrierId && sanitizedState.ships[am.carrierId];
      var carVis = carShip && this.shipVisuals[carShip.id];
      var carFac = carShip ? this.getShipFaction(carShip) : (am.side === 'RED' ? 'CRN' : 'UFN');
      var carParts = this.factionModelCache[carFac + '_CV'] || this.shipPartCache.CV;
      var carFd = carParts && carParts.shipMeta && carParts.shipMeta.flightDeck;
      var carFighter = getFighterRig(carFac);
      var foeFighter = getFighterRig(carFac === 'UFN' ? 'CRN' : 'UFN');

      var curCx = carVis ? carVis.x : (carShip ? carShip.x : am.cx);
      var curCz = carVis ? carVis.z : (carShip ? carShip.z : am.cz);
      var curHeading = carVis ? carVis.yaw : (carShip ? carShip.heading : am.carrierHeading);
      var cosH = Math.cos(curHeading), sinH = Math.sin(curHeading);
      var aimAng = Math.atan2(am.tz - curCz, am.tx - curCx);
      var targetDist = Math.max(1.0, BB.dist(curCx, curCz, am.tx, am.tz));
      var carDraftY = carShip
        ? ((carVis && carVis.depthY !== undefined) ? carVis.depthY : this.getShipDraftY(carShip))
        : this.getShipDraftY({ classId: 'CV', length: defaultCvLen, submerged: false });
      var rawDeckY = (carParts && carParts.shipMeta && carParts.shipMeta.deckSurfaceY !== undefined)
        ? carParts.shipMeta.deckSurfaceY
        : (carFd ? carFd.y : 0.44);
      var carScale = dynScale * ((carParts && carParts.proceduralScale) || 1.0);
      var cvDeckY = carDraftY + rawDeckY * carScale;
      var deckMinX = (carFd ? carFd.minX : -7.5) * carScale;
      var deckMaxX = (carFd ? carFd.maxX : 7.5) * carScale;
      var deckCenterZ = (carFd ? carFd.centerZ : 0.0) * carScale;
      var bowX = Math.min(deckMaxX, targetDist * 0.45);
      var climbDist = Math.min(14.0, Math.max(4.5, targetDist * 0.35));

      for (var wIdx = 0; wIdx < 3; wIdx++) {
        var stagger = wIdx * 0.08;
        var activeSpan = 1.0 - 0.16;
        if (prog < stagger) continue;
        if (!am.isCap && prog > stagger + activeSpan) continue;
        var p = BB.clamp((prog - stagger) / activeSpan, 0, 1);
        var x = curCx, y = cvDeckY, z = curCz, yaw = curHeading, pitch = 0, bank = 0, flamePow = 1.0;
        var latOff = (wIdx - 1) * 2.8;
        var pxPerp = -Math.sin(aimAng), pzPerp = Math.cos(aimAng);

        if (am.isCap) {
          var orbR0 = Math.min((am.patrolRadius || 24) * 0.52, 13.5);
          var ringAng = aimAng + (wIdx / 3) * Math.PI * 2;
          var ringX = am.tx + Math.cos(ringAng) * orbR0;
          var ringZ = am.tz + Math.sin(ringAng) * orbR0;
          if (prog >= stagger + activeSpan) {
            var holdSec = (prog - (stagger + activeSpan)) * (am.durationMs * 0.001);
            var hAng = ringAng + holdSec * 0.55;
            x = am.tx + Math.cos(hAng) * orbR0;
            z = am.tz + Math.sin(hAng) * orbR0;
            y = 3.2 + wIdx * 0.14;
            yaw = hAng + Math.PI * 0.5;
            bank = 0.32;
            flamePow = 0.85;
          } else if (p < 0.24) {
            var uCap = p / 0.24;
            if (uCap < 0.42) {
              var rollT = uCap / 0.42;
              var deckX = deckMinX * 0.85 + rollT * (bowX - deckMinX * 0.85);
              var deckZ = deckCenterZ;
              x = curCx + cosH * deckX - sinH * deckZ;
              z = curCz + sinH * deckX + cosH * deckZ;
              y = cvDeckY + rollT * 0.04;
              yaw = curHeading;
              pitch = rollT * 0.08;
              flamePow = 1.25;
            } else {
              var climbT = (uCap - 0.42) / 0.58;
              var distOut = bowX + climbT * climbDist;
              var deckZ2 = deckCenterZ * (1 - climbT);
              x = curCx + cosH * distOut - sinH * deckZ2 + pxPerp * latOff * climbT;
              z = curCz + sinH * distOut + cosH * deckZ2 + pzPerp * latOff * climbT;
              y = cvDeckY + 0.04 + climbT * 3.1;
              yaw = curHeading + BB.angleDiff(curHeading, aimAng) * climbT;
              pitch = 0.42;
              bank = BB.clamp(BB.angleDiff(curHeading, aimAng) * 0.35, -0.45, 0.45) * (1 - climbT * 0.5);
              flamePow = 1.15;
            }
          } else {
            var u2 = (p - 0.24) / 0.76;
            var startX = curCx + cosH * (bowX + climbDist) + pxPerp * latOff;
            var startZ = curCz + sinH * (bowX + climbDist) + pzPerp * latOff;
            var destX = am.tx + pxPerp * latOff + (ringX - (am.tx + pxPerp * latOff)) * Math.max(0, (u2 - 0.65) / 0.35);
            var destZ = am.tz + pzPerp * latOff + (ringZ - (am.tz + pzPerp * latOff)) * Math.max(0, (u2 - 0.65) / 0.35);
            x = startX + (destX - startX) * u2;
            z = startZ + (destZ - startZ) * u2;
            y = 3.2 + Math.sin(u2 * Math.PI) * 0.4;
            var entryYaw = ringAng + Math.PI * 0.5;
            yaw = u2 < 0.75 ? aimAng : (aimAng + BB.angleDiff(aimAng, entryYaw) * ((u2 - 0.75) / 0.25));
            bank = u2 < 0.75 ? ((wIdx - 1) * 0.14) : 0.32 * ((u2 - 0.75) / 0.25);
            flamePow = 0.90;
          }
        } else {
          if (p < 0.18) {
            var u0 = p / 0.18;
            if (u0 < 0.42) {
              var catT = u0 / 0.42;
              var dX = deckMinX * 0.85 + catT * (bowX - deckMinX * 0.85);
              var dZ = deckCenterZ;
              x = curCx + cosH * dX - sinH * dZ;
              z = curCz + sinH * dX + cosH * dZ;
              y = cvDeckY + catT * 0.04;
              yaw = curHeading;
              pitch = catT * 0.09;
              flamePow = 1.30;
            } else {
              var clT = (u0 - 0.42) / 0.58;
              var launchDist = bowX + clT * climbDist;
              x = curCx + cosH * launchDist + pxPerp * latOff * clT;
              z = curCz + sinH * launchDist + pzPerp * latOff * clT;
              y = cvDeckY + 0.04 + clT * 3.4;
              yaw = curHeading + BB.angleDiff(curHeading, aimAng) * clT;
              pitch = 0.46;
              bank = BB.clamp(BB.angleDiff(curHeading, aimAng) * 0.35, -0.45, 0.45) * (1 - clT * 0.5);
              flamePow = 1.15;
            }
          } else if (p < 0.38) {
            var u1 = (p - 0.18) / 0.20;
            var sX = curCx + cosH * (bowX + climbDist) + pxPerp * latOff;
            var sZ = curCz + sinH * (bowX + climbDist) + pzPerp * latOff;
            x = sX + (am.tx + pxPerp * latOff - sX) * u1;
            z = sZ + (am.tz + pzPerp * latOff - sZ) * u1;
            y = 3.6;
            yaw = aimAng;
            flamePow = 0.95;
          } else if (p < 0.68) {
            var u2b = (p - 0.38) / 0.30;
            var orbA = aimAng + u2b * Math.PI * 1.4 + wIdx * 2.1;
            var orbR = Math.min(9.5, Math.max(3.5, targetDist * 0.42));
            x = am.tx + Math.cos(orbA) * orbR;
            z = am.tz + Math.sin(orbA) * orbR;
            yaw = orbA + Math.PI * 0.5;
            bank = 0.45;
            flamePow = 1.05;
            if (u2b > 0.55) {
              var dive = Math.sin(((u2b - 0.55) / 0.45) * Math.PI);
              y = 3.6 - dive * 1.9;
              pitch = u2b < 0.78 ? -0.45 : 0.35;
              var bFrac = BB.clamp((u2b - 0.62) / 0.30, 0, 1);
              var bx = x + (am.tx - x) * bFrac;
              var bz = z + (am.tz - z) * bFrac;
              var by = (3.6 - 1.0) * (1 - bFrac) + 0.12;
              slotCounter++;
              var bMat = M.mat4FromPosYawPitchRoll(bx, by, bz, yaw, -1.1, 0, 0.48 * projScaleBase);
              this.drawMesh(gl, loc, this.sharedMeshes.bomb, bMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, 0.88, 0.94);
            } else {
              y = 3.6;
            }

            if (am.dogfight && wIdx < 2) {
              var eOrbA = -orbA + 1.2;
              var ex = am.dogfight.capX + Math.cos(eOrbA) * 5.0;
              var ez = am.dogfight.capZ + Math.sin(eOrbA) * 5.0;
              slotCounter++;
              var foeJetSc = calcJetScale(foeFighter, 1.0);
              var eMat = M.mat4FromPosYawPitchRoll(ex, 3.4, ez, eOrbA - Math.PI * 0.5, 0.1, -0.5, foeJetSc);
              this.drawMesh(gl, loc, foeFighter.meshItem, eMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, 0.82, 0.74);
              drawJetFlames(eMat, wIdx + 7, 1.0, foeFighter.exhaustAnchors);
              if (Math.sin(timeSec * 18 + wIdx * 2.5) > 0.2) {
                am.tracers.push({ p0: [x, y, z], p1: [ex, 3.4, ez], col: [1.0, 0.85, 0.35, 0.9] });
              }
            }
          } else {
            var u3 = (p - 0.68) / 0.32;
            var sternX = curCx - cosH * 14.5 * dynScale;
            var sternZ = curCz - sinH * 14.5 * dynScale;
            if (u3 < 0.72) {
              var qApp = u3 / 0.72;
              var rtbAng = Math.atan2(sternZ - am.tz, sternX - am.tx);
              var rtbOff = Math.sin(qApp * Math.PI) * 5.2;
              x = am.tx + (sternX - am.tx) * qApp + pxPerp * latOff * (1 - qApp) + sinH * rtbOff;
              z = am.tz + (sternZ - am.tz) * qApp + pzPerp * latOff * (1 - qApp) - cosH * rtbOff;
              y = 3.6 * (1 - qApp) + (cvDeckY + 0.32) * qApp;
              yaw = qApp > 0.75 ? (rtbAng + BB.angleDiff(rtbAng, curHeading) * ((qApp - 0.75) / 0.25)) : rtbAng;
              pitch = -0.22 * (1 - qApp);
              flamePow = 0.65 * (1 - qApp * 0.4);
            } else {
              var qArr = (u3 - 0.72) / 0.28;
              var landX = deckMinX + qArr * (deckMaxX * 0.3 - deckMinX);
              var landZ = deckCenterZ;
              x = curCx + cosH * landX - sinH * landZ;
              z = curCz + sinH * landX + cosH * landZ;
              y = cvDeckY + 0.32 * (1 - qArr);
              yaw = curHeading;
              pitch = 0.06 * (1 - qArr);
              flamePow = 0.0;
            }
          }
        }

        if (wIdx === 0 && y > 1.0) {
          liveAirCoords.push({ x: x, z: z, side: am.side || 'BLUE', radius: BB.AIR_VISION_RADIUS || 46 });
        }

        var altT = BB.clamp((y - cvDeckY) / 2.6, 0, 1);
        var plScale = calcJetScale(carFighter, altT);
        slotCounter++;
        var plMat = M.mat4FromPosYawPitchRoll(x, y, z, yaw, pitch, bank, plScale);
        this.drawMesh(gl, loc, carFighter.meshItem, plMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, 0.82, 0.94);
        drawJetFlames(plMat, wIdx + ai * 3, flamePow, carFighter.exhaustAnchors);
      }
    }
    this.inTransitCapIds = inTransitCapIds;
    this.liveAirCoords = liveAirCoords;

    // 7. Continuous Circling Fighter CAP Patrols inside active CAP Zones
    var capZones = sanitizedState.capZones || [];
    for (var czI = 0; czI < capZones.length; czI++) {
      var cap = capZones[czI];
      if (cap.arrived === false || (cap.id && inTransitCapIds[cap.id])) continue;
      if (BB.dist(cam.targetX, cam.targetZ, cap.x, cap.z) > cullRadius + cap.radius) continue;
      var capEnemy = cap.side !== sanitizedState.viewerSide;
      var capRig = getFighterRig(cap.side === 'RED' ? 'CRN' : 'UFN');
      var capJetSc = calcJetScale(capRig, 1.0);
      for (var cp = 0; cp < 3; cp++) {
        var cAng = timeSec * 0.55 + (cp / 3) * Math.PI * 2 + czI;
        var cR = Math.min(cap.radius * 0.52, 13.5);
        var cpx = cap.x + Math.cos(cAng) * cR;
        var cpz = cap.z + Math.sin(cAng) * cR;
        slotCounter++;
        var capMat = M.mat4FromPosYawPitchRoll(cpx, 3.2 + cp * 0.14, cpz, cAng + Math.PI * 0.5, 0, 0.32, capJetSc);
        this.drawMesh(gl, loc, capRig.meshItem, capMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, 0.82, capEnemy ? 0.74 : 0.94);
        drawJetFlames(capMat, cp + czI * 5, 0.85, capRig.exhaustAnchors);
      }
    }

    // 7b. High-Resolution Spherical Explosive Fireballs, Shock-Spray, Smoke & Ballistic Debris Shards
    for (var ib = 0; ib < this.impactBursts.length; ib++) {
      var bst = this.impactBursts[ib];
      var bAge = BB.clamp((nowMs - bst.startTime) / bst.durationMs, 0, 1);
      if (BB.dist(cam.targetX, cam.targetZ, bst.x, bst.z) > cullRadius + 24) continue;
      var isSplash = bst.kind === 'SPLASH';
      var isSink = bst.kind === 'SINK';
      var isSecBlast = bst.kind === 'SECONDARY_BLAST';
      var isDeckPop = bst.kind === 'DECK_POP';
      var sMul = bst.scaleMul || 1.0;
      var bBaseY = bst.baseY !== undefined ? bst.baseY : (isSplash ? 0.04 : 0.55);
      var riseY = (isSplash ? 2.6 : (isSink ? 7.6 : (isDeckPop ? 2.8 : (isSecBlast ? 4.4 : 5.2)))) * Math.pow(bAge, 0.72) * sMul;
      var bScale = (isSink ? 3.55 : (isSplash ? 1.85 : (isDeckPop ? 1.65 : (isSecBlast ? 2.05 : 2.45)))) * sMul * Math.max(0.95, Math.min(1.85, dynScale));
      if (isSplash) {
        var spCount = sMul < 0.6 ? 2 : 3;
        for (var spI = 0; spI < spCount; spI++) {
          var spLife = BB.clamp(bAge * (0.95 + spI * 0.14), 0, 1);
          this.fxPlumeQuads.push({
            x: bst.x + (spI - (spCount - 1) * 0.5) * bScale * 0.28,
            y: 0.04,
            z: bst.z + Math.sin(ib * 2.3 + spI * 2.1) * bScale * 0.20,
            w: bScale * (0.85 + spI * 0.12) * (0.7 + bAge * 0.65),
            h: bScale * (1.25 + (1 - Math.abs(spI - 1)) * 0.35) * (0.65 + Math.sin(bAge * Math.PI) * 0.85),
            fxType: 2.0, seed: 3.1 + ib * 1.9 + spI * 2.7,
            life: spLife, heat: 0.0,
            anchorBottom: true
          });
        }
      } else {
        // Mode 3: Expanding spherical ordnance detonation fireball
        if (bAge < 0.68) {
          var fbT = bAge / 0.68;
          var fCount = isSink ? 3 : (isDeckPop ? 1 : 2);
          for (var fbI = 0; fbI < fCount; fbI++) {
            var fbDelay = fbI * 0.11;
            var fbLife = BB.clamp((fbT - fbDelay) / Math.max(0.3, 1.0 - fbDelay), 0, 1);
            if (fbT < fbDelay) continue;
            var fbAng = ib * 1.7 + fbI * 2.3;
            var fbOff = fbI === 0 ? 0.0 : bScale * (0.28 + fbI * 0.12);
            var fbSz = bScale * (isSink ? 1.52 : (isDeckPop ? 1.15 : 1.30)) * (1.0 - fbI * 0.22) * (0.68 + fbLife * 0.72);
            this.fxPlumeQuads.push({
              x: bst.x + Math.cos(fbAng) * fbOff,
              y: bBaseY + riseY * 0.22 + fbI * bScale * 0.16,
              z: bst.z + Math.sin(fbAng) * fbOff * 0.85,
              w: fbSz, h: fbSz * 0.94,
              fxType: 3.0, seed: 7.4 + ib * 3.1 + fbI * 4.7,
              life: fbLife, heat: Math.max(0.18, 1.0 - fbLife * 0.62),
              anchorBottom: false
            });
          }
        }
        // Shock-spray plumes erupting around waterline for HIT / SINK
        if (!isSecBlast && !isDeckPop && bAge < 0.72) {
          var ssLife = bAge / 0.72;
          for (var ssI = 0; ssI < 2; ssI++) {
            var ssSide = ssI === 0 ? -1 : 1;
            var ssAng = ib * 1.3 + ssI * Math.PI * 0.85;
            this.fxPlumeQuads.push({
              x: bst.x + Math.cos(ssAng) * bScale * (0.48 + ssLife * 0.30) * ssSide,
              y: 0.04,
              z: bst.z + Math.sin(ssAng) * bScale * (0.42 + ssLife * 0.28) * ssSide,
              w: bScale * (0.62 + ssLife * 0.42),
              h: bScale * (0.85 + Math.sin(ssLife * Math.PI) * 0.65),
              fxType: 2.0, seed: 9.2 + ib * 2.1 + ssI * 3.3,
              life: ssLife, heat: 0.0,
              anchorBottom: true
            });
          }
        }
        // Dark billowing detonation smoke column
        var expPuffs = isSink ? 7 : (isDeckPop ? 2 : (isSecBlast ? 5 : 6));
        for (var epI = 0; epI < expPuffs; epI++) {
          var epT = BB.clamp(bAge * 0.94 + epI * 0.08 - 0.06, 0, 1);
          var angE = (epI / expPuffs) * Math.PI * 2 + ib * 1.3;
          var spread = bScale * (0.16 + epT * 0.58);
          this.fxPlumeQuads.push({
            x: bst.x + Math.cos(angE) * spread + epT * 1.2,
            y: bBaseY + riseY * (0.42 + epI * 0.16),
            z: bst.z + Math.sin(angE) * spread * 0.8 + epT * 0.5,
            w: bScale * (0.72 + Math.pow(epT, 0.70) * 1.55),
            h: bScale * (0.66 + Math.pow(epT, 0.70) * 1.34),
            fxType: isDeckPop ? 1.36 : 1.24, seed: 1.7 + ib * 2.9 + epI * 5.1,
            life: epT, heat: Math.max(0.0, 1.0 - bAge * 2.1) * (isSink ? 1.0 : 0.85),
            anchorBottom: false
          });
        }
      }
    }

    // 7c. Tumbling Ballistic Hull Debris Shards & Glowing Sparks (Mode 4)
    for (var dpiR = 0; dpiR < this.debrisParticles.length; dpiR++) {
      var dpR = this.debrisParticles[dpiR];
      if (BB.dist(cam.targetX, cam.targetZ, dpR.x, dpR.z) > cullRadius + 24) continue;
      var dpAge = BB.clamp((nowMs - dpR.startTime) / dpR.lifeMs, 0, 1);
      var dpSz = dpR.size * Math.max(0.85, Math.min(1.65, dynScale * 0.85));
      this.fxPlumeQuads.push({
        x: dpR.x, y: dpR.y, z: dpR.z,
        w: dpSz, h: dpSz,
        fxType: 4.0, seed: dpR.seed,
        life: dpAge, heat: dpR.heat,
        anchorBottom: false
      });
    }

    // 8. Soft Anti-Occluding Ellipsoid Clouds (fade automatically around friendly ships & visible in translucent gray FoW!)
    if (this.showWeather) {
      if (loc.u.uIsCloudPass) gl.uniform1f(loc.u.uIsCloudPass, 1.0);
      if (loc.u.uApplyFow) gl.uniform1f(loc.u.uApplyFow, 1.0);
      var cloudBob = M.mat4Translate(ident, Math.sin(timeSec * 0.3) * 0.25, Math.sin(timeSec * 0.55) * 0.06, Math.cos(timeSec * 0.25) * 0.20);
      if (this.weatherMeshes.fog) {
        slotCounter++;
        this.drawMesh(gl, loc, this.weatherMeshes.fog, cloudBob, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
      }
      if (this.weatherMeshes.storm) {
        slotCounter++;
        this.drawMesh(gl, loc, this.weatherMeshes.storm, cloudBob, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
      }
      if (loc.u.uApplyFow) gl.uniform1f(loc.u.uApplyFow, 0.0);
      if (loc.u.uIsCloudPass) gl.uniform1f(loc.u.uIsCloudPass, 0.0);
    }
  };

  BB.WebGLAsciiRenderer.prototype.drawLineSlot = function (gl, slot, mvp, useFowLine) {
    var item = this.lineBuffers[slot];
    if (!item || !item.buf || item.count === 0) return;
    gl.uniformMatrix4fv(this.lineLoc.u.uMVP, false, mvp);
    if (this.lineLoc.u.uUseFowLine) gl.uniform1f(this.lineLoc.u.uUseFowLine, useFowLine || 0.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 28;
    gl.enableVertexAttribArray(this.lineLoc.a.aPos);
    gl.vertexAttribPointer(this.lineLoc.a.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.lineLoc.a.aColor);
    gl.vertexAttribPointer(this.lineLoc.a.aColor, 4, gl.FLOAT, false, stride, 12);
    gl.drawArrays(gl.LINES, 0, item.count);
  };

  BB.WebGLAsciiRenderer.prototype.updateFowTexture = function (gl, sanitizedState, nowMs) {
    if (!this.fowTex || !BB.Sensors || !BB.Sensors.fillFogTexture) return;
    var phaseChanged = sanitizedState.phase !== this.lastFowPhase;
    if (!phaseChanged && (nowMs - this.lastFowUpdateMs) < 100) return;
    this.lastFowUpdateMs = nowMs;
    this.lastFowPhase = sanitizedState.phase;
    var liveAir = this.getLiveAirPositions(sanitizedState.viewerSide);
    BB.Sensors.fillFogTexture(sanitizedState, liveAir, this.shipVisuals, this.fowPixels, this.fowGridN);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.fowTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.fowGridN, this.fowGridN, gl.RGBA, gl.UNSIGNED_BYTE, this.fowPixels);
  };

  BB.WebGLAsciiRenderer.prototype.render = function (sanitizedState, uiContext) {
    if (!sanitizedState) return;
    var now = performance.now();
    var dt = Math.min(0.05, (now - this.lastAnimTime) * 0.001);
    this.lastAnimTime = now;
    var timeSec = (now - this.startTime) * 0.001;

    this.updateAnimations(sanitizedState, dt, uiContext);
    if (this.fallback2d) {
      this.computeCameraMatrices();
      return;
    }

    this.syncMapMeshes(sanitizedState);
    if (BB.MeshLibrary.buildOceanWaveLines) {
      this.uploadLines('oceanWaves', BB.MeshLibrary.buildOceanWaveLines(sanitizedState, timeSec, this.camera), true);
    }
    var dScaleFrame = this.computeDynScale(this.camera.distance);
    this.uploadLines('tactical', BB.MeshLibrary.buildTacticalLines(sanitizedState, uiContext, timeSec, this.camera, this.shipVisuals, {
      activeProjectiles: this.activeProjectiles,
      fadingTrails: this.fadingTrails,
      activeAirMissions: this.activeAirMissions,
      nowMs: now,
      dynScale: dScaleFrame
    }), true);

    var gl = this.gl;
    var vp = this.computeCameraMatrices();
    var mapSz = BB.MAP_SIZE || 300;
    this.updateFowTexture(gl, sanitizedState, now);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.litFBO.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.litProg);
    this.renderScenePass(gl, this.litLoc, sanitizedState, uiContext, this.lastView, this.lastProj, timeSec);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.normFBO.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0.5, 0.5, 1.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.normProg);
    this.renderScenePass(gl, this.normLoc, sanitizedState, uiContext, this.lastView, this.lastProj, timeSec);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.fowTex);

    // 1. Translucent Light-Blue Revealed Ocean Surface (pure black inside Fog of War!)
    if (this.oceanProg && this.oceanBuf) {
      gl.useProgram(this.oceanProg);
      gl.uniformMatrix4fv(this.oceanLoc.u.uMVP, false, vp);
      gl.uniform1i(this.oceanLoc.u.uFowTex, 3);
      gl.uniform1f(this.oceanLoc.u.uMapSize, mapSz);
      gl.uniform1f(this.oceanLoc.u.uTime, timeSec);
      gl.uniform1f(this.oceanLoc.u.uAccentMode, this.accentMode ? 1.0 : 0.0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.oceanBuf);
      gl.enableVertexAttribArray(this.oceanLoc.a.aPos);
      gl.vertexAttribPointer(this.oceanLoc.a.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // 2. Continuous Animated Shoreline Breaking Surf Waves around all islands
    if (this.surfProg && this.shoreSurfBuf && this.shoreSurfCount > 0) {
      gl.useProgram(this.surfProg);
      gl.uniformMatrix4fv(this.surfLoc.u.uMVP, false, vp);
      gl.uniform1i(this.surfLoc.u.uFowTex, 3);
      gl.uniform1f(this.surfLoc.u.uMapSize, mapSz);
      gl.uniform1f(this.surfLoc.u.uTime, timeSec);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shoreSurfBuf);
      var sStride = 36;
      gl.enableVertexAttribArray(this.surfLoc.a.aPos);
      gl.vertexAttribPointer(this.surfLoc.a.aPos, 3, gl.FLOAT, false, sStride, 0);
      gl.enableVertexAttribArray(this.surfLoc.a.aNormal);
      gl.vertexAttribPointer(this.surfLoc.a.aNormal, 2, gl.FLOAT, false, sStride, 12);
      gl.enableVertexAttribArray(this.surfLoc.a.aPhase);
      gl.vertexAttribPointer(this.surfLoc.a.aPhase, 1, gl.FLOAT, false, sStride, 20);
      gl.enableVertexAttribArray(this.surfLoc.a.aEdge);
      gl.vertexAttribPointer(this.surfLoc.a.aEdge, 1, gl.FLOAT, false, sStride, 24);
      gl.enableVertexAttribArray(this.surfLoc.a.aWidth);
      gl.vertexAttribPointer(this.surfLoc.a.aWidth, 1, gl.FLOAT, false, sStride, 28);
      gl.enableVertexAttribArray(this.surfLoc.a.aIntensity);
      gl.vertexAttribPointer(this.surfLoc.a.aIntensity, 1, gl.FLOAT, false, sStride, 32);
      gl.drawArrays(gl.TRIANGLES, 0, this.shoreSurfCount);
    }

    // 3. FoW-Aware Grid, Ocean Swells, Weather Lines, Coastlines & Full-Bright Tactical Overlays
    gl.useProgram(this.lineProg);
    if (this.lineLoc.u.uFowTex) gl.uniform1i(this.lineLoc.u.uFowTex, 3);
    if (this.lineLoc.u.uMapSize) gl.uniform1f(this.lineLoc.u.uMapSize, mapSz);
    if (this.showGrid) this.drawLineSlot(gl, 'grid', vp, 1.0);
    this.drawLineSlot(gl, 'oceanWaves', vp, 2.0);
    if (this.showWeather) this.drawLineSlot(gl, 'weatherLines', vp, 1.0);
    this.drawLineSlot(gl, 'coastlines', vp, 1.0);
    this.drawLineSlot(gl, 'tactical', vp, 0.0);

    // 3b. DEADLOCK PROTOCOL Vertical Translucent Energy Curtain Wall (y = 0.05..14.0)
    var dl = sanitizedState.deadlock;
    if (this.deadlockWallProg && dl && dl.active && dl.zone) {
      var dlz = dl.zone;
      var wallKey = [dlz.shape, dlz.x.toFixed(1), dlz.z.toFixed(1), dlz.radius || 0, dlz.halfW || 0, dlz.halfH || 0].join(':');
      if (this.deadlockWallKey !== wallKey) {
        this.deadlockWallKey = wallKey;
        var wv = [];
        var y0 = 0.05, y1 = 14.0;
        if (dlz.shape === 'RECT') {
          var rx0 = dlz.x - (dlz.halfW || 54), rx1 = dlz.x + (dlz.halfW || 54);
          var rz0 = dlz.z - (dlz.halfH || 34), rz1 = dlz.z + (dlz.halfH || 34);
          var rc = [[rx0, rz0], [rx1, rz0], [rx1, rz1], [rx0, rz1]];
          for (var wi = 0; wi < 4; wi++) {
            var a = rc[wi], b = rc[(wi + 1) % 4];
            var u0 = wi * 0.25, u1 = (wi + 1) * 0.25;
            wv.push(a[0], y0, a[1], u0, 0,  b[0], y0, b[1], u1, 0,  b[0], y1, b[1], u1, 1);
            wv.push(a[0], y0, a[1], u0, 0,  b[0], y1, b[1], u1, 1,  a[0], y1, a[1], u0, 1);
          }
        } else {
          var segsW = 64, radW = dlz.radius || 44;
          for (var sw = 0; sw < segsW; sw++) {
            var ang0 = (sw / segsW) * Math.PI * 2;
            var ang1 = ((sw + 1) / segsW) * Math.PI * 2;
            var x0w = dlz.x + Math.cos(ang0) * radW, z0w = dlz.z + Math.sin(ang0) * radW;
            var x1w = dlz.x + Math.cos(ang1) * radW, z1w = dlz.z + Math.sin(ang1) * radW;
            var su0 = sw / segsW, su1 = (sw + 1) / segsW;
            wv.push(x0w, y0, z0w, su0, 0,  x1w, y0, z1w, su1, 0,  x1w, y1, z1w, su1, 1);
            wv.push(x0w, y0, z0w, su0, 0,  x1w, y1, z1w, su1, 1,  x0w, y1, z0w, su0, 1);
          }
        }
        if (!this.deadlockWallBuf) this.deadlockWallBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.deadlockWallBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(wv), gl.STATIC_DRAW);
        this.deadlockWallCount = wv.length / 5;
      }
      if (this.deadlockWallBuf && this.deadlockWallCount > 0) {
        var wc = [1.0, 0.28, 0.22];
        if (dl.status === 'HOLDING_BLUE') wc = [0.16, 0.94, 0.84];
        else if (dl.status === 'HOLDING_RED') wc = [1.0, 0.34, 0.28];
        else if (dl.status === 'CONTESTED') wc = [1.0, 0.80, 0.20];
        var dlPulse = 0.80 + 0.20 * Math.sin(timeSec * 3.6);
        gl.useProgram(this.deadlockWallProg);
        gl.uniformMatrix4fv(this.deadlockWallLoc.u.uMVP, false, vp);
        gl.uniform3f(this.deadlockWallLoc.u.uWallColor, wc[0], wc[1], wc[2]);
        gl.uniform1f(this.deadlockWallLoc.u.uTime, timeSec);
        gl.uniform1f(this.deadlockWallLoc.u.uPulse, dlPulse);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.deadlockWallBuf);
        gl.enableVertexAttribArray(this.deadlockWallLoc.a.aPos);
        gl.vertexAttribPointer(this.deadlockWallLoc.a.aPos, 3, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(this.deadlockWallLoc.a.aWallUV);
        gl.vertexAttribPointer(this.deadlockWallLoc.a.aWallUV, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLES, 0, this.deadlockWallCount);
      }
    }

    // 4. 3D ASCII Composite Pass (with optional CRT curvature/vignette in Menu & Setup ONLY!)
    gl.useProgram(this.asciiProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex); gl.uniform1i(this.asciiLoc.u.uLit, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex); gl.uniform1i(this.asciiLoc.u.uNorm, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex); gl.uniform1i(this.asciiLoc.u.uAtlas, 2);

    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.FINE;
    gl.uniform2f(this.asciiLoc.u.uResolution, this.width, this.height);
    gl.uniform2f(this.asciiLoc.u.uCellSize, cell[0] * this.dpr, cell[1] * this.dpr);
    gl.uniform1f(this.asciiLoc.u.uAccentMode, this.accentMode ? 1.0 : 0.0);
    gl.uniform1f(this.asciiLoc.u.uTime, timeSec);
    if (this.asciiLoc.u.uCrtMode) gl.uniform1f(this.asciiLoc.u.uCrtMode, this.crtMode ? 1.0 : 0.0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(this.asciiLoc.a.aQuad);
    gl.vertexAttribPointer(this.asciiLoc.a.aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 5. Depth-Tested Painted Carrier Flight Deck Runway Markings (post-ASCII, occluded by island/jets!)
    this.drawCarrierDeckMarkings(gl, this.lastView, this.lastProj);

    // 6. High-Resolution Procedural Fire, Billowing Smoke & Sea-Spray Plumes (post-ASCII, soft depth occlusion)
    this.drawFxPlumes(gl, this.lastView, this.lastProj, timeSec);
  };

  BB.WebGLAsciiRenderer.prototype.drawCarrierDeckMarkings = function (gl, viewMat, projMat) {
    if (!this.deckMarkProg || !this.deckMarkLoc || this.crtMode) return;
    if (!this.visibleCarrierDeckDraws || this.visibleCarrierDeckDraws.length === 0) return;

    var camDist = this.camera.distance;
    var depthNear = Math.max(0.06, camDist * 0.12);
    var depthSpan = Math.max(55.0, camDist * 2.40);
    var depthTol = Math.min(0.010, Math.max(0.0032, 0.24 / depthSpan));
    var distAlpha = camDist <= 145 ? 1.0 : Math.max(0.42, 1.0 - (camDist - 145) / 260);
    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.FINE;

    var loc = this.deckMarkLoc;
    gl.useProgram(this.deckMarkProg);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex);
    gl.uniform1i(loc.u.uLit, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(loc.u.uNorm, 1);
    gl.uniform2f(loc.u.uResolution, this.width, this.height);
    gl.uniform2f(loc.u.uCellSize, cell[0] * this.dpr, cell[1] * this.dpr);
    gl.uniformMatrix4fv(loc.u.uView, false, viewMat);
    gl.uniformMatrix4fv(loc.u.uProj, false, projMat);
    gl.uniform1f(loc.u.uDepthNear, depthNear);
    gl.uniform1f(loc.u.uDepthSpan, depthSpan);
    gl.uniform1f(loc.u.uDepthTol, depthTol);
    gl.uniform1f(loc.u.uAccentMode, this.accentMode ? 1.0 : 0.0);

    var stride = 28;
    for (var i = 0; i < this.visibleCarrierDeckDraws.length; i++) {
      var dr = this.visibleCarrierDeckDraws[i];
      var dm = dr.deckMarkings;
      if (!dm) continue;
      gl.uniformMatrix4fv(loc.u.uModel, false, dr.hullMat);
      gl.uniform1f(loc.u.uShipObjId, dr.objId || 0.0);
      gl.uniform1f(loc.u.uAlphaMul, (dr.alpha !== undefined ? dr.alpha : 1.0) * distAlpha);

      if (dm.tarmac && dm.tarmac.buf && dm.tarmac.count > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, dm.tarmac.buf);
        gl.enableVertexAttribArray(loc.a.aPos);
        gl.vertexAttribPointer(loc.a.aPos, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(loc.a.aColor);
        gl.vertexAttribPointer(loc.a.aColor, 4, gl.FLOAT, false, stride, 12);
        gl.drawArrays(gl.TRIANGLES, 0, dm.tarmac.count);
      }
      if (dm.lines && dm.lines.buf && dm.lines.count > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, dm.lines.buf);
        gl.enableVertexAttribArray(loc.a.aPos);
        gl.vertexAttribPointer(loc.a.aPos, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(loc.a.aColor);
        gl.vertexAttribPointer(loc.a.aColor, 4, gl.FLOAT, false, stride, 12);
        gl.drawArrays(gl.LINES, 0, dm.lines.count);
      }
    }
  };

  BB.WebGLAsciiRenderer.prototype.drawFxPlumes = function (gl, viewMat, projMat, timeSec) {
    if (!this.fxPlumeProg || !this.fxPlumeLoc || !this.fxPlumeBuf || this.crtMode) return;
    var quads = this.fxPlumeQuads;
    if (!quads || quads.length === 0) return;

    var camDist = this.camera.distance;
    var depthNear = Math.max(0.06, camDist * 0.12);
    var depthSpan = Math.max(55.0, camDist * 2.40);
    var depthSoft = Math.min(0.045, Math.max(0.014, 1.8 / depthSpan));

    // Camera basis vectors extracted from column-major viewMat
    var rx = viewMat[0], ry = viewMat[4], rz = viewMat[8];
    var ux = viewMat[1], uy = viewMat[5], uz = viewMat[9];
    var fx = viewMat[2], fy = viewMat[6], fz = viewMat[10];

    // Sort back-to-front (most negative view-space Z first; fire draws cleanly inside smoke)
    for (var s = 0; s < quads.length; s++) {
      var sq = quads[s];
      sq.vz = viewMat[2] * sq.x + viewMat[6] * sq.y + viewMat[10] * sq.z + viewMat[14];
    }
    function fxLayerOrder(t) { return t < 0.5 ? 2 : (t < 1.5 ? 0 : (t < 2.5 ? 1 : (t < 3.5 ? 3 : 4))); }
    quads.sort(function (a, b) {
      if (Math.abs(a.vz - b.vz) > 0.05) return a.vz - b.vz;
      return fxLayerOrder(a.fxType) - fxLayerOrder(b.fxType);
    });

    var count = quads.length;
    var data = new Float32Array(count * 6 * 9);
    var ptr = 0;
    function pushVert(px, py, pz, u, v, fxType, seed, life, heat) {
      data[ptr++] = px; data[ptr++] = py; data[ptr++] = pz;
      data[ptr++] = u;  data[ptr++] = v;
      data[ptr++] = fxType; data[ptr++] = seed; data[ptr++] = life; data[ptr++] = heat;
    }

    for (var i = 0; i < count; i++) {
      var q = quads[i];
      var nudge = 0.14 * q.w;
      var cx = q.x + fx * nudge;
      var cy = q.y + fy * nudge;
      var cz = q.z + fz * nudge;
      var hw = q.w * 0.5;
      var yBot = q.anchorBottom ? 0.0 : -q.h * 0.5;
      var yTop = q.anchorBottom ? q.h : q.h * 0.5;

      var x0 = cx - rx * hw + ux * yBot, y0 = cy - ry * hw + uy * yBot, z0 = cz - rz * hw + uz * yBot;
      var x1 = cx + rx * hw + ux * yBot, y1 = cy + ry * hw + uy * yBot, z1 = cz + rz * hw + uz * yBot;
      var x2 = cx + rx * hw + ux * yTop, y2 = cy + ry * hw + uy * yTop, z2 = cz + rz * hw + uz * yTop;
      var x3 = cx - rx * hw + ux * yTop, y3 = cy - ry * hw + uy * yTop, z3 = cz - rz * hw + uz * yTop;

      pushVert(x0, y0, z0, 0, 0, q.fxType, q.seed, q.life, q.heat);
      pushVert(x1, y1, z1, 1, 0, q.fxType, q.seed, q.life, q.heat);
      pushVert(x2, y2, z2, 1, 1, q.fxType, q.seed, q.life, q.heat);
      pushVert(x0, y0, z0, 0, 0, q.fxType, q.seed, q.life, q.heat);
      pushVert(x2, y2, z2, 1, 1, q.fxType, q.seed, q.life, q.heat);
      pushVert(x3, y3, z3, 0, 1, q.fxType, q.seed, q.life, q.heat);
    }

    var loc = this.fxPlumeLoc;
    gl.useProgram(this.fxPlumeProg);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(loc.u.uNorm, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(loc.u.uAtlas, 2);
    gl.uniformMatrix4fv(loc.u.uView, false, viewMat);
    gl.uniformMatrix4fv(loc.u.uProj, false, projMat);
    gl.uniform1f(loc.u.uDepthNear, depthNear);
    gl.uniform1f(loc.u.uDepthSpan, depthSpan);
    gl.uniform1f(loc.u.uDepthSoft, depthSoft);
    gl.uniform2f(loc.u.uResolution, this.width, this.height);
    gl.uniform1f(loc.u.uTime, timeSec);
    gl.uniform1f(loc.u.uAccentMode, this.accentMode ? 1.0 : 0.0);
    gl.uniform1f(loc.u.uDpr, this.dpr || 1.0);

    var stride = 36;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxPlumeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.a.aPos);
    gl.vertexAttribPointer(loc.a.aPos, 3, gl.FLOAT, false, stride, 0);
    if (loc.a.aUV >= 0) {
      gl.enableVertexAttribArray(loc.a.aUV);
      gl.vertexAttribPointer(loc.a.aUV, 2, gl.FLOAT, false, stride, 12);
    }
    if (loc.a.aMeta >= 0) {
      gl.enableVertexAttribArray(loc.a.aMeta);
      gl.vertexAttribPointer(loc.a.aMeta, 4, gl.FLOAT, false, stride, 20);
    }
    gl.drawArrays(gl.TRIANGLES, 0, count * 6);
    if (loc.a.aUV >= 0) gl.disableVertexAttribArray(loc.a.aUV);
    if (loc.a.aMeta >= 0) gl.disableVertexAttribArray(loc.a.aMeta);
  };

  BB.WebGLAsciiRenderer.prototype.screenToWorld = function (clientX, clientY, sanitizedState) {
    if (!sanitizedState || !this.lastInvVP) return null;
    var rect = this.canvas.getBoundingClientRect();
    var ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    var ray = BB.Math3D.unprojectRay(ndcX, ndcY, this.lastInvVP);
    if (!ray || Math.abs(ray.dir[1]) < 1e-4) return null;

    var sxScreen = clientX - rect.left, syScreen = clientY - rect.top;
    var bestShip = null, bestScore = Infinity;
    var dynScale = this.computeDynScale(this.camera.distance);

    var keys = Object.keys(sanitizedState.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = sanitizedState.ships[keys[i]];
      if (s.sunk) continue;
      var vis = this.shipVisuals[s.id];
      var wx = vis ? vis.x : s.x, wz = vis ? vis.z : s.z;
      var wy = (vis && vis.depthY !== undefined ? vis.depthY : this.getShipDraftY(s)) + 0.45 * dynScale;
      var pt = BB.Math3D.projectPoint([wx, wy, wz], this.lastVP, rect.width, rect.height);
      if (!pt) continue;
      var hitPx = Math.min(68, Math.max(20, (s.length * dynScale * 150) / Math.max(4.0, this.camera.distance)));
      var pd = Math.hypot(sxScreen - pt.x, syScreen - pt.y);
      if (pd < hitPx && pd < bestScore) { bestScore = pd; bestShip = s; }
    }

    var tGround = (0.0 - ray.origin[1]) / ray.dir[1];
    if (tGround <= 0) return null;
    var rx = ray.origin[0] + ray.dir[0] * tGround;
    var rz = ray.origin[2] + ray.dir[2] * tGround;
    var inBounds = (rx >= 0 && rx <= BB.MAP_SIZE && rz >= 0 && rz <= BB.MAP_SIZE);
    var cx = BB.clamp(rx, 0, BB.MAP_SIZE - 0.01);
    var cz = BB.clamp(rz, 0, BB.MAP_SIZE - 0.01);

    var tTop = Math.max(0, (3.8 - ray.origin[1]) / ray.dir[1]);
    if (tTop < tGround && tGround - tTop < 60) {
      for (var k = 0; k <= 30; k++) {
        var tt = tTop + (tGround - tTop) * (k / 30);
        var px = ray.origin[0] + ray.dir[0] * tt;
        var py = ray.origin[1] + ray.dir[1] * tt;
        var pz = ray.origin[2] + ray.dir[2] * tt;
        var th = BB.MapGenerator.getHeight(sanitizedState.map, px, pz) * (BB.ELEV_SCALE || 3.6);
        if (th > 0.08 && py <= th) {
          cx = BB.clamp(px, 0, BB.MAP_SIZE - 0.01);
          cz = BB.clamp(pz, 0, BB.MAP_SIZE - 0.01);
          break;
        }
      }
    }

    return {
      x: bestShip ? bestShip.x : cx,
      z: bestShip ? bestShip.z : cz,
      rawX: cx, rawZ: cz,
      ship: bestShip,
      isLand: BB.MapGenerator.isLand(sanitizedState.map, cx, cz),
      isCliff: BB.MapGenerator.isCliff(sanitizedState.map, cx, cz),
      weather: BB.MapGenerator.getWeatherAt(sanitizedState.map, cx, cz),
      inBounds: inBounds
    };
  };
})(window.BB = window.BB || {});
