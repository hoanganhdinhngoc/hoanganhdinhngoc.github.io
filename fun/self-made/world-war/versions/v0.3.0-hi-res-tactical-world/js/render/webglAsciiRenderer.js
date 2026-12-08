(function (WW) {
  'use strict';

  var CELL_PRESETS = {
    ULTRA:    [4, 6],
    FINE:     [5, 8],
    STANDARD: [6, 10],
    COARSE:   [8, 12]
  };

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
    'varying vec3 vWorldNorm;',
    'varying vec3 vViewNorm;',
    'varying float vViewDepth;',
    'varying float vBank;',
    'varying float vAccent;',
    'void main() {',
    '  vec4 worldPos = uModel * vec4(aPos, 1.0);',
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
    'varying vec3 vWorldNorm;',
    'varying vec3 vViewNorm;',
    'varying float vBank;',
    'varying float vAccent;',
    'void main() {',
    '  vec3 wn = normalize(vWorldNorm);',
    '  vec3 vn = normalize(vViewNorm);',
    '  vec3 keySun = normalize(vec3(0.45, 0.85, 0.35));',
    '  vec3 fillSun = normalize(vec3(-0.60, 0.35, -0.50));',
    '  float diffKey = max(dot(wn, keySun), 0.0);',
    '  float diffFill = max(dot(wn, fillSun), 0.0) * 0.35;',
    '  float hemi = 0.5 + 0.5 * wn.y;',
    '  float rim = pow(1.0 - clamp(abs(vn.z), 0.0, 1.0), 2.0) * 0.28;',
    '  float fxBoost = (vBank > 0.72) ? 0.14 : 0.0;',
    '  float lum = clamp(0.18 + diffKey * 0.56 + diffFill + hemi * 0.16 + rim + vAccent * 0.10 + fxBoost, 0.12, 1.0);',
    '  float bankCode = (vBank > 0.72) ? 0.86 : uColorClass;',
    '  gl_FragColor = vec4(lum, bankCode, uEntityFlag, uObjectId);',
    '}'
  ].join('\n');

  var FS_NORM = [
    'precision mediump float;',
    'varying vec3 vViewNorm;',
    'varying float vViewDepth;',
    'void main() {',
    '  vec3 vn = normalize(vViewNorm) * 0.5 + 0.5;',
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

  // High-Res Dual-FBO Directional-Edge 3D ASCII Compositor with Object-ID Occlusion Separation
  var FS_ASCII = [
    'precision mediump float;',
    'uniform sampler2D uLit;',
    'uniform sampler2D uNorm;',
    'uniform sampler2D uAtlas;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCellSize;',
    'uniform float uAccentMode;',
    'uniform float uTime;',
    'varying vec2 vUv;',
    '',
    'void main() {',
    '  vec2 pixel = gl_FragCoord.xy;',
    '  vec2 cellIdx = floor(pixel / uCellSize);',
    '  vec2 cellLocal = fract(pixel / uCellSize);',
    '  vec2 centerUV = clamp(((cellIdx + 0.5) * uCellSize) / uResolution, 0.001, 0.999);',
    '  vec2 bestUV = centerUV;',
    '  vec4 litC = texture2D(uLit, centerUV);',
    '  vec4 normC = texture2D(uNorm, centerUV);',
    '',
    '  if (litC.a < 0.02) {',
    '    vec2 subOff = (uCellSize * 0.30) / uResolution;',
    '    vec2 sUV;',
    '    vec4 s;',
    '    sUV = clamp(centerUV + vec2(subOff.x, 0.0), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV - vec2(subOff.x, 0.0), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV + vec2(0.0, subOff.y), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV - vec2(0.0, subOff.y), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a >= 0.02) {',
    '      normC = texture2D(uNorm, bestUV);',
    '    } else {',
    '      vec2 halo = (uCellSize * 0.65) / uResolution;',
    '      float nearObj = max(',
    '        max(texture2D(uLit, clamp(centerUV + vec2(halo.x, 0.0), 0.001, 0.999)).a,',
    '            texture2D(uLit, clamp(centerUV - vec2(halo.x, 0.0), 0.001, 0.999)).a),',
    '        max(texture2D(uLit, clamp(centerUV + vec2(0.0, halo.y), 0.001, 0.999)).a,',
    '            texture2D(uLit, clamp(centerUV - vec2(0.0, halo.y), 0.001, 0.999)).a)',
    '      );',
    '      if (nearObj >= 0.02) {',
    '        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.92);',
    '        return;',
    '      }',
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
    '  // Crisp 1-cell black separation cut on background models where a closer foreground object overlaps',
    '  bool frontL = (litL.a >= 0.02 && diffL && (normL.a + 0.0025 < depthC));',
    '  bool frontR = (litR.a >= 0.02 && diffR && (normR.a + 0.0025 < depthC));',
    '  bool frontU = (litU.a >= 0.02 && diffU && (normU.a + 0.0025 < depthC));',
    '  bool frontD = (litD.a >= 0.02 && diffD && (normD.a + 0.0025 < depthC));',
    '  if (frontL || frontR || frontU || frontD) {',
    '    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);',
    '    return;',
    '  }',
    '',
    '  float row = 0.0;',
    '  float col = floor(clamp(lum, 0.0, 0.999) * 16.0);',
    '  if (bank > 0.78) {',
    '    row = 3.0;',
    '  } else if (bank > 0.64 && bank < 0.78) {',
    '    row = 2.0;',
    '  } else {',
    '    row = 0.0;',
    '  }',
    '',
    '  float extL = diffL ? 1.0 : 0.0;',
    '  float extR = diffR ? 1.0 : 0.0;',
    '  float extU = diffU ? 1.0 : 0.0;',
    '  float extD = diffD ? 1.0 : 0.0;',
    '  float isOuterEdge = extL + extR + extU + extD;',
    '',
    '  float sameBreak = 0.0;',
    '  vec2 intGrad = vec2(0.0);',
    '  if (!diffL && !diffR) { float gd = length(normR.rgb - normL.rgb) + abs(normR.a - normL.a) * 4.5; sameBreak = max(sameBreak, gd); intGrad.x = abs(normR.a - normL.a) + length(normR.rgb - normL.rgb); }',
    '  if (!diffU && !diffD) { float gd2 = length(normU.rgb - normD.rgb) + abs(normU.a - normD.a) * 4.5; sameBreak = max(sameBreak, gd2); intGrad.y = abs(normU.a - normD.a) + length(normU.rgb - normD.rgb); }',
    '',
    '  float brightness = clamp(lum * 0.94 + 0.08, 0.22, 1.0);',
    '  if (isOuterEdge > 0.5) {',
    '    float ex = extR + extL;',
    '    float ey = extU + extD;',
    '    row = 1.0;',
    '    if (ey > ex * 1.45) {',
    '      col = 0.0;', // - horizontal silhouette boundary
    '    } else if (ex > ey * 1.45) {',
    '      col = 2.0;', // | vertical silhouette boundary
    '    } else if ((extU > 0.5 && extL > 0.5) || (extD > 0.5 && extR > 0.5)) {',
    '      col = 4.0;', // / diagonal corner edge
    '    } else {',
    '      col = 5.0;', // \ diagonal corner edge
    '    }',
    '    brightness = 0.98;',
    '  } else if (sameBreak > 0.44 && bank < 0.78) {',
    '    row = 1.0;',
    '    if (intGrad.y > intGrad.x * 1.45) {',
    '      col = 0.0;',
    '    } else if (intGrad.x > intGrad.y * 1.45) {',
    '      col = 2.0;',
    '    } else {',
    '      col = 4.0;',
    '    }',
    '    brightness = clamp(0.84 + sameBreak * 0.22, 0.85, 1.0);',
    '  }',
    '',
    '  vec2 safeLocal = clamp(cellLocal, 0.04, 0.96);',
    '  float atlasU = (col + safeLocal.x) / 16.0;',
    '  float atlasV = (row + (1.0 - safeLocal.y)) / 4.0;',
    '  float glyph = texture2D(uAtlas, vec2(atlasU, atlasV)).r;',
    '  float outLum = glyph * brightness;',
    '  vec3 color = vec3(outLum);',
    '',
    '  if (uAccentMode > 0.5) {',
    '    vec3 tint = vec3(0.90, 0.93, 0.92);',
    '    if (bank < 0.14) {',
    '      tint = vec3(0.76, 0.88, 0.78);', // Land infantry/tanks: muted sage-silver
    '    } else if (bank < 0.27) {',
    '      tint = vec3(0.92, 0.82, 0.64);', // Artillery & Mobile Missile: muted sand-amber
    '    } else if (bank < 0.40) {',
    '      tint = vec3(0.68, 0.82, 0.95);', // Surface Navy: pale steel-ice blue
    '    } else if (bank < 0.52) {',
    '      tint = vec3(0.58, 0.85, 0.82);', // Submarine: pale cyan-teal
    '    } else if (bank < 0.64) {',
    '      tint = vec3(0.80, 0.84, 0.96);', // Aircraft: pale periwinkle-silver
    '    } else if (bank < 0.78) {',
    '      tint = vec3(0.92, 0.91, 0.86);', // Buildings & Cities: warm ivory
    '    } else {',
    '      tint = vec3(0.96, 0.72, 0.54);', // Nuclear / FX / Warheads: muted coral-amber
    '    }',
    '    if (entFlag > 0.66 && entFlag < 0.84) {',
    '      tint = mix(tint, vec3(0.96, 0.56, 0.52), 0.55);', // At-war enemy gentle coral tint
    '    } else if (entFlag > 0.28 && entFlag < 0.44) {',
    '      tint = mix(tint, vec3(0.66, 0.88, 0.98), 0.28);', // Allied tint
    '    }',
    '    if (entFlag > 0.86) {',
    '      float selPulse = 0.88 + 0.12 * sin(uTime * 5.2);',
    '      tint = mix(tint, vec3(0.56, 1.0, 0.90), 0.72) * selPulse;', // Selected bright cyan-mint highlight
    '    }',
    '    color = tint * outLum;',
    '  } else if (entFlag > 0.86) {',
    '    float mPulse = 0.90 + 0.10 * sin(uTime * 5.2);',
    '    color = vec3(min(1.0, outLum * 1.18 * mPulse));',
    '  }',
    '',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  var VS_LINE = [
    'attribute vec3 aPos;',
    'attribute vec4 aColor;',
    'uniform mat4 uMVP;',
    'varying vec4 vColor;',
    'void main() {',
    '  gl_Position = uMVP * vec4(aPos, 1.0);',
    '  vColor = aColor;',
    '}'
  ].join('\n');

  var FS_LINE = [
    'precision mediump float;',
    'varying vec4 vColor;',
    'void main() {',
    '  gl_FragColor = vColor;',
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
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  // Tightly packed 1024x512 Mipmapped Atlas (64x128 per glyph) so ASCII characters fill ~92-95% of cell area with zero gutters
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
        var cx = col * 64 + 32;
        var cy = row * 128 + 66;
        ctx.save();
        ctx.translate(cx, cy);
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

  function angleDiff(fromRad, toRad) {
    var d = (toRad - fromRad) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function getUnitColorClass(type) {
    if (type === 'INFANTRY' || type === 'TANK') return 0.08;
    if (type === 'ARTILLERY' || type === 'MOBILE_MISSILE') return 0.20;
    if (type === 'DESTROYER' || type === 'CRUISER' || type === 'BATTLESHIP' || type === 'CARRIER') return 0.34;
    if (type === 'SUBMARINE') return 0.46;
    return 0.58; // AIR
  }

  function getEntityFlag(state, ownerId, isSelected) {
    if (isSelected) return 0.95;
    if (!state || !ownerId) return 0.15;
    var pId = state.playerNationId;
    if (ownerId === pId) return 0.55;
    if (WW.Diplomacy.isAtWar(state, pId, ownerId)) return 0.75;
    if (WW.Diplomacy.isAllied(state, pId, ownerId)) return 0.35;
    return 0.15;
  }

  WW.WebGLAsciiRenderer = function (canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.fallback2d = false;
    this.density = 'FINE';
    this.accentMode = true; // Tactical Muted Color profile by default (toggleable to Mono)
    this.showGrid = false;
    this.dpr = 1;
    this.startTime = performance.now();
    this.lastAnimTime = performance.now();

    this.camera = {
      targetX: 56,
      targetZ: 36,
      distance: 36,
      yaw: 0.0,
      pitch: 0.68,
      goalX: null,
      goalZ: null,
      goalDistance: null
    };

    this.unitVisuals = {};
    this.spin360UnitId = null;

    this.modelCache = {};
    this.lineBuffers = {
      nationalBorders: { buf: null, count: 0 },
      regionBorders: { buf: null, count: 0 },
      mountains: { buf: null, count: 0 },
      grid: { buf: null, count: 0 },
      groundMotion: { buf: null, count: 0 },
      skyOverlay: { buf: null, count: 0 }
    };
    this.effectsBuf = { buf: null, count: 0 };

    this.lastView = WW.Math3D.mat4Create();
    this.lastProj = WW.Math3D.mat4Create();
    this.lastVP = WW.Math3D.mat4Create();
    this.lastInvVP = WW.Math3D.mat4Create();
    this.init();
  };

  WW.WebGLAsciiRenderer.prototype.init = function () {
    var opts = { alpha: false, antialias: false, depth: true, preserveDrawingBuffer: false };
    var gl = this.canvas.getContext('webgl', opts) || this.canvas.getContext('experimental-webgl', opts);
    if (!gl) {
      this.fallback2d = true;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }
    this.gl = gl;

    this.litProg = createProgram(gl, VS_SCENE, FS_LIT);
    this.normProg = createProgram(gl, VS_SCENE, FS_NORM);
    this.asciiProg = createProgram(gl, VS_QUAD, FS_ASCII);
    this.lineProg = createProgram(gl, VS_LINE, FS_LINE);
    if (!this.litProg || !this.normProg || !this.asciiProg || !this.lineProg) {
      this.fallback2d = true;
      this.gl = null;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }

    this.atlasTex = createGlyphAtlasTexture(gl);
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    this.buildReusableModelCache();
    this.uploadLines('grid', WW.MeshLibrary.buildGridLines());

    this.resize(this.canvas.clientWidth || window.innerWidth, this.canvas.clientHeight || window.innerHeight);
  };

  WW.WebGLAsciiRenderer.prototype.uploadMeshData = function (float32) {
    var gl = this.gl;
    if (!gl) return { buf: null, count: 0, cpuVerts: float32 };
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, gl.STATIC_DRAW);
    return { buf: buf, count: float32.length / 8, cpuVerts: float32 };
  };

  WW.WebGLAsciiRenderer.prototype.buildReusableModelCache = function () {
    for (var i = 0; i < WW.UNIT_ORDER.length; i++) {
      var ut = WW.UNIT_ORDER[i];
      var custom = WW.GLBLoader && WW.GLBLoader.customModels[ut];
      var verts = custom ? custom.vertices : WW.MeshLibrary.buildUnitModel(ut);
      this.modelCache['UNIT_' + ut] = this.uploadMeshData(verts);
    }
    this.modelCache['BLDG_CAPITAL'] = this.uploadMeshData(WW.MeshLibrary.buildBuildingModel('CITY', true, 2));
    for (var lvl = 1; lvl <= 5; lvl++) {
      this.modelCache['BLDG_CITY_' + lvl] = this.uploadMeshData(WW.MeshLibrary.buildBuildingModel('CITY', false, lvl));
    }
    var bTypes = ['BARRACKS', 'HARBOR', 'AIRBASE', 'TECH_CENTER', 'NUCLEAR_SILO'];
    for (var b = 0; b < bTypes.length; b++) {
      this.modelCache['BLDG_' + bTypes[b]] = this.uploadMeshData(WW.MeshLibrary.buildBuildingModel(bTypes[b], false, 1));
    }
  };

  WW.WebGLAsciiRenderer.prototype.setCustomModel = function (unitType, float32) {
    var old = this.modelCache['UNIT_' + unitType];
    if (this.gl && old && old.buf) this.gl.deleteBuffer(old.buf);
    this.modelCache['UNIT_' + unitType] = this.uploadMeshData(float32);
  };

  WW.WebGLAsciiRenderer.prototype.clearCustomModel = function (unitType) {
    var old = this.modelCache['UNIT_' + unitType];
    if (this.gl && old && old.buf) this.gl.deleteBuffer(old.buf);
    this.modelCache['UNIT_' + unitType] = this.uploadMeshData(WW.MeshLibrary.buildUnitModel(unitType));
  };

  WW.WebGLAsciiRenderer.prototype.getUnitTriangleCount = function (unitType) {
    var item = this.modelCache['UNIT_' + unitType];
    return item ? Math.round(item.count / 3) : 0;
  };

  WW.WebGLAsciiRenderer.prototype.resize = function (w, h) {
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

  WW.WebGLAsciiRenderer.prototype.uploadLines = function (slot, float32) {
    if (!this.gl) return;
    var gl = this.gl;
    var item = this.lineBuffers[slot];
    if (!item.buf) item.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, gl.STATIC_DRAW);
    item.count = float32.length / 7;
  };

  WW.WebGLAsciiRenderer.prototype.uploadDynamicMesh = function (targetObj, float32) {
    if (!this.gl) return;
    var gl = this.gl;
    if (!targetObj.buf) targetObj.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, targetObj.buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, gl.DYNAMIC_DRAW);
    targetObj.count = float32.length / 8;
  };

  WW.WebGLAsciiRenderer.prototype.focusOnTile = function (x, y, dist, immediate) {
    var tx = WW.wrapX(x) + 0.5;
    var tz = Math.max(2, Math.min(WW.GRID_H - 2, y + 0.5));
    if (immediate) {
      this.camera.targetX = tx;
      this.camera.targetZ = tz;
      if (dist !== undefined) this.camera.distance = dist;
      this.camera.goalX = null;
      this.camera.goalZ = null;
      this.camera.goalDistance = null;
    } else {
      this.camera.goalX = tx;
      this.camera.goalZ = tz;
      if (dist !== undefined) this.camera.goalDistance = dist;
    }
  };

  WW.WebGLAsciiRenderer.prototype.startMoveAnimation = function (unitId, path) {
    if (!path || path.length < 2) return;
    var vis = this.unitVisuals[unitId];
    if (!vis) {
      vis = { x: path[0].x, z: path[0].y, yaw: 0, pathQueue: null, pathIdx: 0, segT: 0 };
      this.unitVisuals[unitId] = vis;
    }
    vis.x = path[0].x;
    vis.z = path[0].y;
    vis.pathQueue = path;
    vis.pathIdx = 0;
    vis.segT = 0;
  };

  WW.WebGLAsciiRenderer.prototype.toggleSpin360 = function (unitId) {
    if (this.spin360UnitId === unitId) {
      this.spin360UnitId = null;
      return false;
    }
    this.spin360UnitId = unitId;
    return true;
  };

  WW.WebGLAsciiRenderer.prototype.setUnitAngleDeg = function (unitId, deg) {
    this.spin360UnitId = null;
    var vis = this.unitVisuals[unitId];
    if (vis) {
      vis.yaw = (deg * Math.PI) / 180;
    }
  };

  WW.WebGLAsciiRenderer.prototype.updateAnimations = function (state, dt) {
    var cam = this.camera;
    var lerpFactor = Math.min(1, dt * 8.0);
    if (cam.goalX !== null) {
      var dxCam = WW.wrappedSignedDx(cam.targetX, cam.goalX);
      cam.targetX = WW.wrapX(cam.targetX + dxCam * lerpFactor);
      if (Math.abs(dxCam) < 0.04) { cam.targetX = cam.goalX; cam.goalX = null; }
    }
    if (cam.goalZ !== null) {
      var dzCam = cam.goalZ - cam.targetZ;
      cam.targetZ += dzCam * lerpFactor;
      if (Math.abs(dzCam) < 0.04) { cam.targetZ = cam.goalZ; cam.goalZ = null; }
    }
    if (cam.goalDistance !== null) {
      var dd = cam.goalDistance - cam.distance;
      cam.distance += dd * lerpFactor;
      if (Math.abs(dd) < 0.06) { cam.distance = cam.goalDistance; cam.goalDistance = null; }
    }

    var uKeys = Object.keys(state.units);
    var activeSet = {};
    for (var i = 0; i < uKeys.length; i++) {
      var uid = uKeys[i];
      var u = state.units[uid];
      activeSet[uid] = true;
      var vis = this.unitVisuals[uid];
      if (!vis) {
        vis = { x: u.x, z: u.y, yaw: u.heading || 0, pathQueue: null, pathIdx: 0, segT: 0 };
        this.unitVisuals[uid] = vis;
      }

      if (vis.pathQueue && vis.pathQueue.length >= 2) {
        var speed = 7.5; // fast, smooth tiles/sec along waypoint arrow
        vis.segT += dt * speed;
        while (vis.segT >= 1.0 && vis.pathIdx < vis.pathQueue.length - 1) {
          vis.segT -= 1.0;
          vis.pathIdx++;
        }
        if (vis.pathIdx >= vis.pathQueue.length - 1) {
          vis.x = u.x;
          vis.z = u.y;
          vis.pathQueue = null;
          vis.pathIdx = 0;
          vis.segT = 0;
        } else {
          var pA = vis.pathQueue[vis.pathIdx];
          var pB = vis.pathQueue[vis.pathIdx + 1];
          var segDx = WW.wrappedSignedDx(pA.x, pB.x);
          var segDz = pB.y - pA.y;
          vis.x = WW.wrapX(pA.x + segDx * vis.segT);
          vis.z = pA.y + segDz * vis.segT;
          var targetYaw = Math.atan2(segDz, segDx);
          vis.yaw += angleDiff(vis.yaw, targetYaw) * Math.min(1, dt * 14.0);
        }
      } else {
        vis.x = u.x;
        vis.z = u.y;
        if (this.spin360UnitId === uid) {
          vis.yaw = (vis.yaw + dt * 1.35) % (Math.PI * 2);
        } else {
          var goalYaw = u.heading || 0;
          vis.yaw += angleDiff(vis.yaw, goalYaw) * Math.min(1, dt * 10.0);
        }
      }
    }

    var visKeys = Object.keys(this.unitVisuals);
    for (var j = 0; j < visKeys.length; j++) {
      if (!activeSet[visKeys[j]]) delete this.unitVisuals[visKeys[j]];
    }
    if (this.spin360UnitId && !activeSet[this.spin360UnitId]) {
      this.spin360UnitId = null;
    }
  };

  WW.WebGLAsciiRenderer.prototype.syncStateMeshes = function (state, uiContext, timeSec) {
    if (!state) return;
    if (state.dirty.terrain) {
      this.uploadLines('mountains', WW.MeshLibrary.buildMountainChevrons(state));
      state.dirty.terrain = false;
    }
    if (state.dirty.borders) {
      var borders = WW.MeshLibrary.buildSmoothBorderBuffers(state);
      this.uploadLines('nationalBorders', borders.national);
      this.uploadLines('regionBorders', borders.region);
      state.dirty.borders = false;
    }
    state.dirty.buildings = false;
    state.dirty.units = false;

    var ctx = Object.assign({}, uiContext || {});
    if (ctx.selectedUnitId && this.unitVisuals[ctx.selectedUnitId] && this.unitVisuals[ctx.selectedUnitId].pathQueue) {
      ctx.activeMotionPath = this.unitVisuals[ctx.selectedUnitId].pathQueue;
    }

    this.uploadDynamicMesh(this.effectsBuf, WW.MeshLibrary.buildEffectsMesh(state));
    this.uploadLines('groundMotion', WW.MeshLibrary.buildGroundMotionLines(state, ctx, timeSec));
    this.uploadLines('skyOverlay', WW.MeshLibrary.buildSkyOverlayLines(state, ctx));
  };

  WW.WebGLAsciiRenderer.prototype.computeCameraMatrices = function () {
    var cam = this.camera;
    var M = WW.Math3D;
    var aspect = (this.cssWidth || 1280) / (this.cssHeight || 720);
    var proj = M.mat4Perspective(42 * Math.PI / 180, aspect, 0.25, 480.0);

    var horiz = Math.cos(cam.pitch) * cam.distance;
    var eyeY = Math.sin(cam.pitch) * cam.distance;
    var eyeX = cam.targetX + Math.sin(cam.yaw) * horiz;
    var eyeZ = cam.targetZ + Math.cos(cam.yaw) * horiz;

    var view = M.mat4LookAt([eyeX, eyeY, eyeZ], [cam.targetX, 0.15, cam.targetZ], [0, 1, 0]);
    var vp = M.mat4Multiply(proj, view);
    this.lastView = view;
    this.lastProj = proj;
    this.lastVP = vp;
    this.lastInvVP = M.mat4Invert(vp);
    return vp;
  };

  WW.WebGLAsciiRenderer.prototype.drawModelInstance = function (gl, prog, item, modelMat, viewMat, projMat, depthNear, depthSpan, objId, colorClass, entityFlag) {
    if (!item || !item.buf || item.count === 0) return;
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uModel'), false, modelMat);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uView'), false, viewMat);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uProj'), false, projMat);
    gl.uniform1f(gl.getUniformLocation(prog, 'uDepthNear'), depthNear);
    gl.uniform1f(gl.getUniformLocation(prog, 'uDepthSpan'), depthSpan);

    var uObjLoc = gl.getUniformLocation(prog, 'uObjectId');
    if (uObjLoc) {
      gl.uniform1f(uObjLoc, objId);
      gl.uniform1f(gl.getUniformLocation(prog, 'uColorClass'), colorClass);
      gl.uniform1f(gl.getUniformLocation(prog, 'uEntityFlag'), entityFlag);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 32;
    var aPos = gl.getAttribLocation(prog, 'aPos');
    var aNorm = gl.getAttribLocation(prog, 'aNorm');
    var aBank = gl.getAttribLocation(prog, 'aBank');
    var aAccent = gl.getAttribLocation(prog, 'aAccent');

    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    if (aNorm >= 0) {
      gl.enableVertexAttribArray(aNorm);
      gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, stride, 12);
    }
    if (aBank >= 0) {
      gl.enableVertexAttribArray(aBank);
      gl.vertexAttribPointer(aBank, 1, gl.FLOAT, false, stride, 24);
    }
    if (aAccent >= 0) {
      gl.enableVertexAttribArray(aAccent);
      gl.vertexAttribPointer(aAccent, 1, gl.FLOAT, false, stride, 28);
    }
    gl.drawArrays(gl.TRIANGLES, 0, item.count);
  };

  WW.WebGLAsciiRenderer.prototype.renderScenePass = function (gl, prog, state, uiContext, offsets, viewMat, projMat, timeSec) {
    gl.useProgram(prog);
    var M = WW.Math3D;
    var camDist = this.camera.distance;
    var dynScale = Math.max(1.0, Math.min(2.35, 1.0 + (camDist - 14.0) * 0.015));
    var depthNear = Math.max(0.3, camDist * 0.22);
    var depthSpan = Math.max(8.0, camDist * 1.85);
    var pId = state.playerNationId;
    var ctx = uiContext || {};
    var selTile = ctx.selectedTile;

    var bKeys = Object.keys(state.buildings);
    var uKeys = Object.keys(state.units);
    var slotCounter = 0;

    for (var o = 0; o < offsets.length; o++) {
      var offX = offsets[o];

      // Draw Buildings
      for (var i = 0; i < bKeys.length; i++) {
        var b = state.buildings[bKeys[i]];
        var key = b.isCapital ? 'BLDG_CAPITAL' : (b.type === 'CITY' ? ('BLDG_CITY_' + (b.level || 1)) : ('BLDG_' + b.type));
        var bItem = this.modelCache[key];
        if (!bItem) continue;
        slotCounter++;
        var bObjId = ((slotCounter % 244) + 10) / 255.0;
        var isBldgSelected = !!(selTile && !ctx.selectedUnitId && selTile.x === b.x && selTile.y === b.y);
        var bFlag = getEntityFlag(state, b.owner, isBldgSelected);
        var bColor = b.type === 'NUCLEAR_SILO' ? 0.84 : 0.70;
        var bYaw = b.type === 'TECH_CENTER' ? timeSec * 0.45 : 0.0;
        var mMat = M.mat4FromTransform(b.x + 0.5 + offX, 0.0, b.y + 0.5, bYaw, 0.0, dynScale);
        this.drawModelInstance(gl, prog, bItem, mMat, viewMat, projMat, depthNear, depthSpan, bObjId, bColor, bFlag);
      }

      // Draw Military Units with smooth 360 heading & unique Object-IDs
      for (var j = 0; j < uKeys.length; j++) {
        var u = state.units[uKeys[j]];
        if (WW.UNITS[u.type].stealth && !WW.Combat.isSubmarineVisibleTo(state, u, pId)) continue;
        var uItem = this.modelCache['UNIT_' + u.type];
        if (!uItem) continue;
        slotCounter++;
        var uObjId = ((slotCounter % 244) + 10) / 255.0;
        var isUnitSelected = ctx.selectedUnitId === u.id;
        var uFlag = getEntityFlag(state, u.owner, isUnitSelected);
        var uColor = getUnitColorClass(u.type);

        var vis = this.unitVisuals[u.id];
        var ux = (vis ? vis.x : u.x) + 0.5 + offX;
        var uz = (vis ? vis.z : u.y) + 0.5;
        var uyaw = vis ? vis.yaw : (u.heading || 0);

        var hasBldg = !!WW.State.getBuildingAt(state, Math.round((vis ? vis.x : u.x)), Math.round((vis ? vis.z : u.y)));
        if (hasBldg) { ux += 0.24; uz += 0.24; }

        var bobY = 0.0;
        var roll = 0.0;
        var dom = WW.UNITS[u.type].domain;
        if (dom === WW.DOMAIN.SEA) {
          bobY = Math.sin(timeSec * 1.9 + u.x) * 0.02;
          roll = Math.sin(timeSec * 1.4 + u.y) * 0.035;
        } else if (dom === WW.DOMAIN.AIR) {
          bobY = Math.sin(timeSec * 2.5 + u.x) * 0.05;
          roll = Math.sin(timeSec * 1.8 + u.y) * 0.06;
        }

        var uMat = M.mat4FromTransform(ux, bobY, uz, uyaw, roll, dynScale);
        this.drawModelInstance(gl, prog, uItem, uMat, viewMat, projMat, depthNear, depthSpan, uObjId, uColor, uFlag);
      }

      // Draw Active Explosion / Nuclear Effects
      if (this.effectsBuf.count > 0) {
        slotCounter++;
        var effMat = M.mat4FromTransform(offX, 0.0, 0.0, 0.0, 0.0, 1.0);
        this.drawModelInstance(gl, prog, this.effectsBuf, effMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 244) + 10) / 255.0, 0.84, 0.90);
      }
    }
  };

  WW.WebGLAsciiRenderer.prototype.drawLineSlot = function (gl, prog, slot, mvp) {
    var item = this.lineBuffers[slot];
    if (!item || !item.buf || item.count === 0) return;
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uMVP'), false, mvp);
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 28;
    var aPos = gl.getAttribLocation(prog, 'aPos');
    var aColor = gl.getAttribLocation(prog, 'aColor');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, stride, 12);
    gl.drawArrays(gl.LINES, 0, item.count);
  };

  WW.WebGLAsciiRenderer.prototype.render = function (state, uiContext) {
    if (!state) return;
    var now = performance.now();
    var dt = Math.min(0.05, (now - this.lastAnimTime) * 0.001);
    this.lastAnimTime = now;
    var timeSec = (now - this.startTime) * 0.001;

    this.updateAnimations(state, dt);

    if (this.fallback2d) {
      this.renderFallback2D(state, uiContext);
      return;
    }

    this.syncStateMeshes(state, uiContext, timeSec);
    var gl = this.gl;
    var vp = this.computeCameraMatrices();

    var offsets = [0];
    if (this.camera.targetX < 75) offsets.push(-WW.GRID_W);
    if (this.camera.targetX > WW.GRID_W - 75) offsets.push(WW.GRID_W);

    // === PASS 1A: Studio Lit + Object-ID FBO ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.litFBO.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.renderScenePass(gl, this.litProg, state, uiContext, offsets, this.lastView, this.lastProj, timeSec);

    // === PASS 1B: View-Normal + Tight Linear Depth FBO ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.normFBO.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0.5, 0.5, 1.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.renderScenePass(gl, this.normProg, state, uiContext, offsets, this.lastView, this.lastProj, timeSec);

    // === PASS 2 & 3: Screen Composition ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Layer A: Smooth Chaikin Borders, Dashed Regions, Mountains, Range Rings & Motion Arrows
    gl.useProgram(this.lineProg);
    for (var o1 = 0; o1 < offsets.length; o1++) {
      var mvp1 = offsets[o1] === 0 ? vp : WW.Math3D.mat4Translate(vp, offsets[o1], 0, 0);
      if (this.showGrid) this.drawLineSlot(gl, this.lineProg, 'grid', mvp1);
      this.drawLineSlot(gl, this.lineProg, 'mountains', mvp1);
      this.drawLineSlot(gl, this.lineProg, 'regionBorders', mvp1);
      this.drawLineSlot(gl, this.lineProg, 'nationalBorders', mvp1);
      this.drawLineSlot(gl, this.lineProg, 'groundMotion', mvp1);
    }

    // Layer B: Tightly Packed Directional-Edge 3D ASCII Models Pass
    gl.useProgram(this.asciiProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uLit'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uNorm'), 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uAtlas'), 2);

    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.FINE;
    gl.uniform2f(gl.getUniformLocation(this.asciiProg, 'uResolution'), this.width, this.height);
    gl.uniform2f(gl.getUniformLocation(this.asciiProg, 'uCellSize'), cell[0] * this.dpr, cell[1] * this.dpr);
    gl.uniform1f(gl.getUniformLocation(this.asciiProg, 'uAccentMode'), this.accentMode ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(this.asciiProg, 'uTime'), timeSec);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    var aQuad = gl.getAttribLocation(this.asciiProg, 'aQuad');
    gl.enableVertexAttribArray(aQuad);
    gl.vertexAttribPointer(aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Layer C: Sky Target Crosshairs & High-Altitude Ballistic / Hover Preview Arcs
    gl.useProgram(this.lineProg);
    for (var o2 = 0; o2 < offsets.length; o2++) {
      var mvp2 = offsets[o2] === 0 ? vp : WW.Math3D.mat4Translate(vp, offsets[o2], 0, 0);
      this.drawLineSlot(gl, this.lineProg, 'skyOverlay', mvp2);
    }
  };

  WW.WebGLAsciiRenderer.prototype.screenToTile = function (clientX, clientY, state) {
    if (!state) return null;
    if (this.fallback2d) return this.screenToTileFallback2D(clientX, clientY, state);

    var rect = this.canvas.getBoundingClientRect();
    var ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    if (!this.lastInvVP) return null;

    var ray = WW.Math3D.unprojectRay(ndcX, ndcY, this.lastInvVP);
    if (!ray || Math.abs(ray.dir[1]) < 1e-4) return null;

    var tAir = (0.85 - ray.origin[1]) / ray.dir[1];
    if (tAir > 0) {
      var ax = WW.wrapX(Math.floor(ray.origin[0] + ray.dir[0] * tAir));
      var az = Math.floor(ray.origin[2] + ray.dir[2] * tAir);
      if (WW.inBoundsY(az)) {
        var airU = WW.State.getUnitAt(state, ax, az, WW.DOMAIN.AIR);
        if (airU) return state.tiles[az * WW.GRID_W + ax];
      }
    }

    var tBldg = (0.65 - ray.origin[1]) / ray.dir[1];
    if (tBldg > 0) {
      var bx = WW.wrapX(Math.floor(ray.origin[0] + ray.dir[0] * tBldg));
      var bz = Math.floor(ray.origin[2] + ray.dir[2] * tBldg);
      if (WW.inBoundsY(bz) && WW.State.getBuildingAt(state, bx, bz)) {
        return state.tiles[bz * WW.GRID_W + bx];
      }
    }

    var tGround = (0.0 - ray.origin[1]) / ray.dir[1];
    if (tGround > 0) {
      var gx = WW.wrapX(Math.floor(ray.origin[0] + ray.dir[0] * tGround));
      var gz = Math.floor(ray.origin[2] + ray.dir[2] * tGround);
      if (WW.inBoundsY(gz)) {
        return state.tiles[gz * WW.GRID_W + gx];
      }
    }
    return null;
  };

  WW.WebGLAsciiRenderer.prototype.renderFallback2D = function (state, uiContext) {
    var ctx = this.ctx2d;
    var w = this.cssWidth || this.width, h = this.cssHeight || this.height;
    ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    this.computeCameraMatrices();

    var scale = Math.max(6, Math.min(48, (h * 0.72) / (this.camera.distance * 0.65)));
    var cx = w * 0.5, cy = h * 0.5;
    ctx.font = 'bold ' + Math.round(scale * 0.6) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var y = 0; y < WW.GRID_H; y++) {
      for (var x = 0; x < WW.GRID_W; x++) {
        var dx = WW.wrappedSignedDx(this.camera.targetX, x + 0.5);
        var dz = (y + 0.5) - this.camera.targetZ;
        var sx = cx + dx * scale, sy = cy + dz * scale;
        if (sx < -scale || sx > w + scale || sy < -scale || sy > h + scale) continue;
        var t = state.tiles[y * WW.GRID_W + x];
        var right = state.tiles[y * WW.GRID_W + WW.wrapX(x + 1)];
        if (t.isLand && right.owner !== t.owner) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.beginPath(); ctx.moveTo(sx + scale * 0.5, sy - scale * 0.5); ctx.lineTo(sx + scale * 0.5, sy + scale * 0.5); ctx.stroke();
        }
        var u = WW.State.getUnitAt(state, x, y);
        if (u) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(WW.UNITS[u.type].code, sx, sy);
        }
      }
    }
  };

  WW.WebGLAsciiRenderer.prototype.screenToTileFallback2D = function (clientX, clientY, state) {
    var rect = this.canvas.getBoundingClientRect();
    var w = this.cssWidth || this.width, h = this.cssHeight || this.height;
    var scale = Math.max(6, Math.min(48, (h * 0.72) / (this.camera.distance * 0.65)));
    var gx = WW.wrapX(Math.floor(this.camera.targetX + ((clientX - rect.left) - w * 0.5) / scale));
    var gy = Math.floor(this.camera.targetZ + ((clientY - rect.top) - h * 0.5) / scale);
    if (!WW.inBoundsY(gy)) return null;
    return state.tiles[gy * WW.GRID_W + gx];
  };

  // Dedicated Live 360° Turntable 3D ASCII Preview Renderer for the 3D Hangar Modal
  WW.HangarPreviewRenderer = function (canvas, mainRenderer) {
    this.canvas = canvas;
    this.mainRenderer = mainRenderer;
    this.gl = null;
    this.yaw = 0.6;
    this.pitch = 0.45;
    this.distance = 2.35;
    this.autoSpin = true;
    this.unitType = 'TANK';
    this.modelItem = null;
    this.startTime = performance.now();
    this.init();
  };

  WW.HangarPreviewRenderer.prototype.init = function () {
    var gl = this.canvas.getContext('webgl', { alpha: false, depth: true }) ||
             this.canvas.getContext('experimental-webgl', { alpha: false, depth: true });
    if (!gl) return;
    this.gl = gl;
    this.litProg = createProgram(gl, VS_SCENE, FS_LIT);
    this.normProg = createProgram(gl, VS_SCENE, FS_NORM);
    this.asciiProg = createProgram(gl, VS_QUAD, FS_ASCII);
    this.atlasTex = createGlyphAtlasTexture(gl);
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.litFBO = createFBO(gl, this.canvas.width, this.canvas.height);
    this.normFBO = createFBO(gl, this.canvas.width, this.canvas.height);
    this.setUnitType(this.unitType);
  };

  WW.HangarPreviewRenderer.prototype.setUnitType = function (ut) {
    this.unitType = ut;
    if (!this.gl) return;
    var gl = this.gl;
    if (this.modelItem && this.modelItem.buf) gl.deleteBuffer(this.modelItem.buf);
    var srcVerts = (WW.GLBLoader && WW.GLBLoader.customModels[ut])
      ? WW.GLBLoader.customModels[ut].vertices
      : WW.MeshLibrary.buildUnitModel(ut);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, srcVerts, gl.STATIC_DRAW);
    this.modelItem = { buf: buf, count: srcVerts.length / 8 };
  };

  WW.HangarPreviewRenderer.prototype.dispose = function () {
    if (!this.gl) return;
    var gl = this.gl;
    deleteFBO(gl, this.litFBO);
    deleteFBO(gl, this.normFBO);
    if (this.modelItem && this.modelItem.buf) gl.deleteBuffer(this.modelItem.buf);
    if (this.quadBuf) gl.deleteBuffer(this.quadBuf);
    if (this.atlasTex) gl.deleteTexture(this.atlasTex);
    this.gl = null;
  };

  WW.HangarPreviewRenderer.prototype.renderFrame = function (dt) {
    if (!this.gl || !this.modelItem) return;
    if (this.autoSpin) this.yaw = (this.yaw + dt * 1.05) % (Math.PI * 2);
    var gl = this.gl;
    var w = this.canvas.width, h = this.canvas.height;
    var M = WW.Math3D;
    var isAir = WW.UNITS[this.unitType] && WW.UNITS[this.unitType].domain === WW.DOMAIN.AIR &&
      !(WW.GLBLoader && WW.GLBLoader.customModels[this.unitType]);
    var centerY = isAir ? 1.08 : 0.34;
    var proj = M.mat4Perspective(38 * Math.PI / 180, w / h, 0.1, 40.0);
    var horiz = Math.cos(this.pitch) * this.distance;
    var eyeY = Math.sin(this.pitch) * this.distance + centerY;
    var view = M.mat4LookAt([Math.sin(this.yaw) * horiz, eyeY, Math.cos(this.yaw) * horiz], [0, centerY, 0], [0, 1, 0]);
    var model = M.mat4FromTransform(0, 0, 0, 0, 0, 1.38);
    var colorClass = getUnitColorClass(this.unitType);
    var depthNear = 0.5;
    var depthSpan = 6.0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.litFBO.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.litProg);
    WW.WebGLAsciiRenderer.prototype.drawModelInstance.call(this, gl, this.litProg, this.modelItem, model, view, proj, depthNear, depthSpan, 0.5, colorClass, 0.55);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.normFBO.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.5, 0.5, 1.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.normProg);
    WW.WebGLAsciiRenderer.prototype.drawModelInstance.call(this, gl, this.normProg, this.modelItem, model, view, proj, depthNear, depthSpan, 0.5, colorClass, 0.55);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.asciiProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uLit'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uNorm'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uAtlas'), 2);

    var cell = CELL_PRESETS[this.mainRenderer ? this.mainRenderer.density : 'FINE'] || [5, 8];
    gl.uniform2f(gl.getUniformLocation(this.asciiProg, 'uResolution'), w, h);
    gl.uniform2f(gl.getUniformLocation(this.asciiProg, 'uCellSize'), cell[0], cell[1]);
    gl.uniform1f(gl.getUniformLocation(this.asciiProg, 'uAccentMode'), (this.mainRenderer && !this.mainRenderer.accentMode) ? 0.0 : 1.0);
    gl.uniform1f(gl.getUniformLocation(this.asciiProg, 'uTime'), (performance.now() - this.startTime) * 0.001);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    var aQuad = gl.getAttribLocation(this.asciiProg, 'aQuad');
    gl.enableVertexAttribArray(aQuad);
    gl.vertexAttribPointer(aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
})(window.WW = window.WW || {});
