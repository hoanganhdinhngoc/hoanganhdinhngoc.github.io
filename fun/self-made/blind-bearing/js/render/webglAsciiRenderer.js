(function (BB) {
  'use strict';

  var CELL_PRESETS = {
    ULTRA:    [4, 6],
    FINE:     [5, 8],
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
    '  float fxBoost = (vBank > 0.78) ? 0.14 : 0.0;',
    '  float lum = clamp(0.18 + diffKey * 0.56 + diffFill + hemi * 0.16 + rim + vAccent * 0.10 + fxBoost, 0.12, 1.0);',
    '  float bankCode = (uColorClass >= 0.0) ? ((vBank > 0.78) ? vBank : uColorClass) : vBank;',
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
    '      vec2 halo = (uCellSize * 0.62) / uResolution;',
    '      float nearObj = max(',
    '        max(texture2D(uLit, clamp(centerUV + vec2(halo.x, 0.0), 0.001, 0.999)).a,',
    '            texture2D(uLit, clamp(centerUV - vec2(halo.x, 0.0), 0.001, 0.999)).a),',
    '        max(texture2D(uLit, clamp(centerUV + vec2(0.0, halo.y), 0.001, 0.999)).a,',
    '            texture2D(uLit, clamp(centerUV - vec2(0.0, halo.y), 0.001, 0.999)).a)',
    '      );',
    '      if (nearObj >= 0.02) {',
    '        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.90);',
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
    '  // Crisp 1-cell black separation cut on background models where a closer object overlaps',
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
    '  if (bank > 0.83) {',
    '    row = 3.0;', // Flame / Plume / Beacon
    '  } else if (bank > 0.58 && bank <= 0.78) {',
    '    row = 2.0;', // Architecture / Clouds / Vehicles
    '  } else {',
    '    row = 0.0;', // General 3D Hull / Terrain / Foliage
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
    '  bool isCloud = (bank > 0.64 && bank < 0.76);',
    '  bool isLandTerrain = (bank >= 0.30 && bank < 0.40);',
    '  float brightness = clamp(lum * 0.94 + 0.08, 0.22, 1.0);',
    '  if (isLandTerrain) {',
    '    brightness = clamp(lum * 0.62 + 0.04, 0.16, 0.64);',
    '  }',
    '  if (isCloud) {',
    '    row = 0.0;',
    '    col = floor(clamp(lum * 0.55, 0.05, 0.50) * 16.0);',
    '    brightness = (bank > 0.70) ? 0.66 : 0.42;',
    '  } else if (isOuterEdge > 0.5) {',
    '    float ex = extR + extL;',
    '    float ey = extU + extD;',
    '    row = 1.0;',
    '    if (ey > ex * 1.45) col = 0.0;',
    '    else if (ex > ey * 1.45) col = 2.0;',
    '    else if ((extU > 0.5 && extL > 0.5) || (extD > 0.5 && extR > 0.5)) col = 4.0;',
    '    else col = 5.0;',
    '    brightness = isLandTerrain ? 0.78 : 0.98;',
    '  } else if (sameBreak > 0.44 && bank < 0.80 && !isLandTerrain) {',
    '    row = 1.0;',
    '    if (intGrad.y > intGrad.x * 1.45) col = 0.0;',
    '    else if (intGrad.x > intGrad.y * 1.45) col = 2.0;',
    '    else col = 4.0;',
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
    '    vec3 tint = vec3(0.90, 0.93, 0.95);',
    '    if (bank < 0.12) {',
    '      tint = vec3(0.76, 0.88, 0.98);',
    '    } else if (bank < 0.20) {',
    '      tint = vec3(0.68, 0.78, 0.88);',
    '    } else if (bank < 0.30) {',
    '      tint = vec3(0.56, 0.92, 0.86);',
    '    } else if (bank < 0.40) {',
    '      tint = vec3(0.60, 0.63, 0.62);',
    '    } else if (bank < 0.52) {',
    '      tint = vec3(0.52, 0.88, 0.52);',
    '    } else if (bank < 0.64) {',
    '      tint = vec3(0.98, 0.90, 0.72);',
    '    } else if (bank < 0.70) {',
    '      tint = vec3(0.64, 0.78, 0.90);',
    '    } else if (bank < 0.78) {',
    '      tint = vec3(0.76, 0.70, 0.94);',
    '    } else if (bank < 0.84) {',
    '      tint = vec3(0.94, 0.97, 1.00);',
    '    } else {',
    '      tint = vec3(1.00, 0.48, 0.22);',
    '    }',
    '',
    '    if (bank <= 0.83) {',
    '      if (entFlag > 0.68 && entFlag < 0.84) {',
    '        tint = mix(tint, vec3(0.98, 0.50, 0.48), 0.65);',
    '      } else if (entFlag > 0.10 && entFlag < 0.25) {',
    '        tint = mix(tint, vec3(0.32, 0.62, 0.66), 0.55);',
    '        outLum *= 0.65;',
    '      } else if (entFlag > 0.26 && entFlag < 0.42) {',
    '        tint = mix(tint, vec3(0.98, 0.54, 0.32), 0.45);',
    '      } else if (entFlag > 0.86) {',
    '        float selPulse = 0.90 + 0.10 * sin(uTime * 5.0);',
    '        tint = mix(tint, vec3(0.54, 1.00, 0.90), 0.58) * selPulse;',
    '      }',
    '    }',
    '    color = tint * outLum;',
    '  } else if (entFlag > 0.86) {',
    '    float mPulse = 0.92 + 0.08 * sin(uTime * 5.0);',
    '    color = vec3(min(1.0, outLum * 1.18 * mPulse));',
    '  }',
    '',
    '  gl_FragColor = vec4(color, isCloud ? 0.72 : 1.0);',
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
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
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

  function getProgramLocations(gl, prog, uniforms, attribs) {
    var loc = { u: {}, a: {} };
    for (var i = 0; i < uniforms.length; i++) {
      loc.u[uniforms[i]] = gl.getUniformLocation(prog, uniforms[i]);
    }
    for (var j = 0; j < attribs.length; j++) {
      loc.a[attribs[j]] = gl.getAttribLocation(prog, attribs[j]);
    }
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
    this.density = 'FINE';
    this.accentMode = true;
    this.showGrid = false;
    this.showWeather = true;
    this.dpr = 1;
    this.startTime = performance.now();
    this.lastAnimTime = performance.now();

    this.camera = {
      targetX: 50,
      targetZ: 74,
      distance: 28,
      yaw: 0.0,
      pitch: 0.72,
      goalX: null,
      goalZ: null,
      goalDistance: null,
      goalPitch: null,
      goalYaw: null
    };

    this.shipVisuals = {};
    this.spin360ShipId = null;

    this.shipPartCache = {};
    this.sharedMeshes = {};
    this.islandMeshes = [];
    this.weatherMeshes = { fog: null, storm: null };
    this.lineBuffers = {
      coastlines: { buf: null, count: 0 },
      weatherLines: { buf: null, count: 0 },
      grid: { buf: null, count: 0 },
      tactical: { buf: null, count: 0 }
    };

    this.lastView = BB.Math3D.mat4Create();
    this.lastProj = BB.Math3D.mat4Create();
    this.lastVP = BB.Math3D.mat4Create();
    this.lastInvVP = BB.Math3D.mat4Create();
    this.init();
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

    // Cache uniform & attribute locations once (zero per-frame lookup allocations)
    var sceneU = ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uObjectId', 'uColorClass', 'uEntityFlag'];
    var sceneA = ['aPos', 'aNorm', 'aBank', 'aAccent'];
    this.litLoc = getProgramLocations(gl, this.litProg, sceneU, sceneA);
    this.normLoc = getProgramLocations(gl, this.normProg, ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan'], ['aPos', 'aNorm', 'aBank', 'aAccent']);
    this.asciiLoc = getProgramLocations(gl, this.asciiProg, ['uLit', 'uNorm', 'uAtlas', 'uResolution', 'uCellSize', 'uAccentMode', 'uTime'], ['aQuad']);
    this.lineLoc = getProgramLocations(gl, this.lineProg, ['uMVP'], ['aPos', 'aColor']);

    this.atlasTex = createGlyphAtlasTexture(gl);
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    this.buildReusableCaches();
    this.uploadLines('grid', BB.MeshLibrary.buildGridLines());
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

  BB.WebGLAsciiRenderer.prototype.buildReusableCaches = function () {
    for (var i = 0; i < BB.CLASS_ORDER.length; i++) {
      var clsId = BB.CLASS_ORDER[i];
      var parts = BB.MeshLibrary.buildShipParts(clsId);
      var turretItems = [];
      for (var t = 0; t < parts.turrets.length; t++) {
        var tr = parts.turrets[t];
        turretItems.push({
          meshItem: this.uploadMesh(tr.mesh),
          ox: tr.ox, oy: tr.oy, oz: tr.oz, sec: tr.sec
        });
      }
      this.shipPartCache[clsId] = {
        bow: this.uploadMesh(parts.bow),
        mid: this.uploadMesh(parts.mid),
        stern: this.uploadMesh(parts.stern),
        turrets: turretItems,
        radarDish: {
          meshItem: this.uploadMesh(parts.radarDish.mesh),
          ox: parts.radarDish.ox, oy: parts.radarDish.oy, oz: parts.radarDish.oz
        }
      };
    }
    this.sharedMeshes.plume = this.uploadMesh(BB.MeshLibrary.buildDamagePlumeMesh());
    this.sharedMeshes.vehicle = this.uploadMesh(BB.MeshLibrary.buildVehicleMesh());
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
    var closeDist = cls ? cls.closeUpDist : 6.2;
    this.flyTo(ship.x, ship.z, closeDist, 0.42, false, 0.84);
  };

  BB.WebGLAsciiRenderer.prototype.flyToStrategicOverview = function () {
    this.flyTo(50, 56, 118, 1.34, false, 0.0);
  };

  BB.WebGLAsciiRenderer.prototype.startShipMoveAnim = function (shipId, path) {
    if (!path || path.length < 2) return;
    var vis = this.shipVisuals[shipId];
    if (!vis) {
      vis = { x: path[0].x, z: path[0].z, yaw: 0, turretYaw: 0, radarYaw: 0, pathQueue: null, pathIdx: 0, segT: 0 };
      this.shipVisuals[shipId] = vis;
    }
    vis.x = path[0].x;
    vis.z = path[0].z;
    vis.pathQueue = path;
    vis.pathIdx = 0;
    vis.segT = 0;
  };

  BB.WebGLAsciiRenderer.prototype.toggleSpin360 = function (shipId) {
    if (this.spin360ShipId === shipId) {
      this.spin360ShipId = null;
      return false;
    }
    this.spin360ShipId = shipId;
    return true;
  };

  BB.WebGLAsciiRenderer.prototype.updateAnimations = function (state, dt) {
    var cam = this.camera;
    var k = Math.min(1, dt * 7.5);
    if (cam.goalX !== null) {
      cam.targetX += (cam.goalX - cam.targetX) * k;
      if (Math.abs(cam.goalX - cam.targetX) < 0.03) { cam.targetX = cam.goalX; cam.goalX = null; }
    }
    if (cam.goalZ !== null) {
      cam.targetZ += (cam.goalZ - cam.targetZ) * k;
      if (Math.abs(cam.goalZ - cam.targetZ) < 0.03) { cam.targetZ = cam.goalZ; cam.goalZ = null; }
    }
    if (cam.goalDistance !== null) {
      cam.distance += (cam.goalDistance - cam.distance) * k;
      if (Math.abs(cam.goalDistance - cam.distance) < 0.04) { cam.distance = cam.goalDistance; cam.goalDistance = null; }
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

    if (this.spin360ShipId && state.ships[this.spin360ShipId]) {
      cam.yaw = (cam.yaw + dt * 0.75) % (Math.PI * 2);
      var sp = state.ships[this.spin360ShipId];
      cam.targetX += (sp.x - cam.targetX) * k;
      cam.targetZ += (sp.z - cam.targetZ) * k;
    }

    // Update road patrol vehicles on islands
    if (state.map && state.map.islands) {
      for (var ii = 0; ii < state.map.islands.length; ii++) {
        var vehs = state.map.islands[ii].props.vehicles;
        for (var vi = 0; vi < vehs.length; vi++) {
          var v = vehs[vi];
          v.t += dt * v.speed * v.dir;
          if (v.t >= 1.0) { v.t = 1.0; v.dir = -1; }
          else if (v.t <= 0.0) { v.t = 0.0; v.dir = 1; }
        }
      }
    }

    // Smooth sailing along A* water waypoints + turret & radar slewing
    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var sid = keys[i];
      var s = state.ships[sid];
      var vis = this.shipVisuals[sid];
      if (!vis) {
        vis = { x: s.x, z: s.z, yaw: s.heading, turretYaw: s.turretYaw, radarYaw: s.radarYaw, pathQueue: null, pathIdx: 0, segT: 0 };
        this.shipVisuals[sid] = vis;
      }
      if (vis.pathQueue && vis.pathQueue.length >= 2) {
        vis.segT += dt * 5.2;
        while (vis.segT >= 1.0 && vis.pathIdx < vis.pathQueue.length - 1) {
          vis.segT -= 1.0;
          vis.pathIdx++;
        }
        if (vis.pathIdx >= vis.pathQueue.length - 1) {
          vis.x = s.x; vis.z = s.z;
          vis.pathQueue = null; vis.pathIdx = 0; vis.segT = 0;
        } else {
          var pA = vis.pathQueue[vis.pathIdx];
          var pB = vis.pathQueue[vis.pathIdx + 1];
          var segDx = pB.x - pA.x, segDz = pB.z - pA.z;
          var segLen = Math.max(0.25, Math.hypot(segDx, segDz));
          var frac = Math.min(1.0, vis.segT);
          vis.x = pA.x + segDx * frac;
          vis.z = pA.z + segDz * frac;
          vis.yaw += BB.angleDiff(vis.yaw, Math.atan2(segDz, segDx)) * Math.min(1, dt * 10.0);
          void segLen;
        }
      } else {
        vis.x = s.x;
        vis.z = s.z;
        vis.yaw += BB.angleDiff(vis.yaw, s.heading) * Math.min(1, dt * 8.0);
      }
      vis.turretYaw += BB.angleDiff(vis.turretYaw, s.turretYaw) * Math.min(1, dt * 9.0);
      vis.radarYaw += s.radarActive && !s.submerged ? (dt * 2.2) : BB.angleDiff(vis.radarYaw, s.radarYaw) * Math.min(1, dt * 6.0);
    }
  };

  BB.WebGLAsciiRenderer.prototype.syncMapMeshes = function (state) {
    if (!this.gl || !state || !state.map) return;
    if (state.dirty.map) {
      for (var i = 0; i < this.islandMeshes.length; i++) {
        this.deleteMesh(this.islandMeshes[i].terrain);
        this.deleteMesh(this.islandMeshes[i].houses);
        this.deleteMesh(this.islandMeshes[i].trees);
      }
      var built = BB.MeshLibrary.buildIslandMeshes(state.map);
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
      this.uploadLines('coastlines', BB.MeshLibrary.buildCoastlineAndRoadLines(state.map), false);

      this.deleteMesh(this.weatherMeshes.fog);
      this.deleteMesh(this.weatherMeshes.storm);
      var wx = BB.MeshLibrary.buildWeatherGeometry(state.map);
      this.weatherMeshes.fog = this.uploadMesh(wx.fogMesh);
      this.weatherMeshes.storm = this.uploadMesh(wx.stormMesh);
      this.uploadLines('weatherLines', wx.weatherLines, false);

      state.dirty.map = false;
      state.dirty.weather = false;
    }
  };

  BB.WebGLAsciiRenderer.prototype.computeCameraMatrices = function () {
    var cam = this.camera;
    var M = BB.Math3D;
    var aspect = (this.cssWidth || 1280) / (this.cssHeight || 720);
    var proj = M.mat4Perspective(42 * Math.PI / 180, aspect, 0.25, 360.0);
    var horiz = Math.cos(cam.pitch) * cam.distance;
    var eyeY = Math.sin(cam.pitch) * cam.distance;
    var eyeX = cam.targetX + Math.sin(cam.yaw) * horiz;
    var eyeZ = cam.targetZ + Math.cos(cam.yaw) * horiz;
    var view = M.mat4LookAt([eyeX, eyeY, eyeZ], [cam.targetX, 0.12, cam.targetZ], [0, 1, 0]);
    var vp = M.mat4Multiply(proj, view);
    this.lastView = view;
    this.lastProj = proj;
    this.lastVP = vp;
    this.lastInvVP = M.mat4Invert(vp);
    return vp;
  };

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
    if (loc.a.aNorm >= 0) {
      gl.enableVertexAttribArray(loc.a.aNorm);
      gl.vertexAttribPointer(loc.a.aNorm, 3, gl.FLOAT, false, stride, 12);
    }
    if (loc.a.aBank >= 0) {
      gl.enableVertexAttribArray(loc.a.aBank);
      gl.vertexAttribPointer(loc.a.aBank, 1, gl.FLOAT, false, stride, 24);
    }
    if (loc.a.aAccent >= 0) {
      gl.enableVertexAttribArray(loc.a.aAccent);
      gl.vertexAttribPointer(loc.a.aAccent, 1, gl.FLOAT, false, stride, 28);
    }
    gl.drawArrays(gl.TRIANGLES, 0, item.count);
  };

  BB.WebGLAsciiRenderer.prototype.renderScenePass = function (gl, loc, state, uiContext, viewMat, projMat, timeSec) {
    var M = BB.Math3D;
    var cam = this.camera;
    var camDist = cam.distance;
    // Close-up (<=14): pure 1.0 true scale so BB fills 1/3 width naturally; gently boost mid tactical
    var dynScale = camDist <= 15.0 ? 1.0 : Math.min(1.65, 1.0 + (camDist - 15.0) * 0.015);
    var depthNear = Math.max(0.25, camDist * 0.20);
    var depthSpan = Math.max(6.0, camDist * 1.95);
    var cullRadius = camDist * 1.65 + 16.0;
    var showProps = camDist <= BB.ZOOM.PROP_CULL;
    var ident = M.mat4Create();
    var slotCounter = 2;

    // 1. Islands (Terrain, Buildings, Trees, Road Vehicles) with Distance + Prop Culling
    for (var ii = 0; ii < this.islandMeshes.length; ii++) {
      var im = this.islandMeshes[ii];
      if (BB.dist(cam.targetX, cam.targetZ, im.cx, im.cz) > cullRadius + im.radius * 1.4) continue;

      slotCounter++;
      var islObjId = ((slotCounter % 230) + 12) / 255.0;
      this.drawMesh(gl, loc, im.terrain, ident, viewMat, projMat, depthNear, depthSpan, islObjId, -1.0, 0.50);

      if (showProps) {
        slotCounter++;
        this.drawMesh(gl, loc, im.houses, ident, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
        slotCounter++;
        this.drawMesh(gl, loc, im.trees, ident, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);

        // Moving Vehicles along Island Roads
        var islData = state.map.islands[im.islandId];
        var vehs = islData ? islData.props.vehicles : [];
        for (var vi = 0; vi < vehs.length; vi++) {
          var veh = vehs[vi];
          var road = islData.props.roads[veh.roadIdx];
          if (!road || road.length < 2) continue;
          var segF = BB.clamp(veh.t, 0, 0.999) * (road.length - 1);
          var rIdx = Math.floor(segF);
          var frac = segF - rIdx;
          var pA = road[rIdx], pB = road[rIdx + 1];
          var vx = pA.x + (pB.x - pA.x) * frac;
          var vy = pA.y + (pB.y - pA.y) * frac;
          var vz = pA.z + (pB.z - pA.z) * frac;
          var vYaw = Math.atan2((pB.z - pA.z) * veh.dir, (pB.x - pA.x) * veh.dir);
          slotCounter++;
          var vMat = M.mat4FromTransform(vx, vy, vz, vYaw, 0.0, 1.38);
          this.drawMesh(gl, loc, this.sharedMeshes.vehicle, vMat, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.55);
        }
      }
    }

    // 2. Articulated Ships (BOW + MIDSHIP + STERN + Rotating Turrets + Spinning Radar + Damage Plumes)
    var selId = uiContext && uiContext.selectedShipId;
    var shipKeys = Object.keys(state.ships);
    for (var si = 0; si < shipKeys.length; si++) {
      var s = state.ships[shipKeys[si]];
      var parts = this.shipPartCache[s.classId];
      if (!parts) continue;
      var vis = this.shipVisuals[s.id];
      var sx = vis ? vis.x : s.x;
      var sz = vis ? vis.z : s.z;
      if (BB.dist(cam.targetX, cam.targetZ, sx, sz) > cullRadius + s.length) continue;

      slotCounter++;
      var shipObjId = ((slotCounter % 230) + 12) / 255.0; // Shared ID unifies Bow/Mid/Stern as 1 cohesive ship silhouette
      var syaw = vis ? vis.yaw : s.heading;
      var stYaw = vis ? vis.turretYaw : s.turretYaw;
      var srYaw = vis ? vis.radarYaw : s.radarYaw;

      var depthY = s.submerged ? -0.14 : (Math.sin(timeSec * 1.7 + sx * 0.4) * 0.018);
      var roll = s.submerged ? 0.0 : (Math.sin(timeSec * 1.3 + sz * 0.5) * 0.032);
      var hullMat = M.mat4FromTransform(sx, depthY, sz, syaw, roll, dynScale);

      var isSel = (selId === s.id);
      var baseColor = (s.classId === 'SS') ? 0.25 : 0.06;

      function sectionFlag(secKey) {
        if (s.submerged) return 0.16;
        var sec = s.sections[secKey];
        if (sec && sec.hp < sec.maxHp * 0.65) return 0.34; // Damaged scorch tint visible even when selected
        if (s.side === 'CONTACT') return 0.74;
        if (isSel) return 0.94;
        return 0.52;
      }

      // Draw BOW, MIDSHIP, STERN
      this.drawMesh(gl, loc, parts.bow, hullMat, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, sectionFlag('BOW'));
      this.drawMesh(gl, loc, parts.mid, hullMat, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, sectionFlag('MIDSHIP'));
      this.drawMesh(gl, loc, parts.stern, hullMat, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, sectionFlag('STERN'));

      // Draw Articulated Rotating Turrets
      var relTurretYaw = BB.angleDiff(syaw, stYaw);
      for (var ti = 0; ti < parts.turrets.length; ti++) {
        var tr = parts.turrets[ti];
        var tOffset = M.mat4Multiply(M.mat4Translate(ident, tr.ox, tr.oy, tr.oz), M.mat4RotateY(relTurretYaw));
        var tWorld = M.mat4Multiply(hullMat, tOffset);
        this.drawMesh(gl, loc, tr.meshItem, tWorld, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, sectionFlag(tr.sec || 'BOW'));
      }

      // Draw Spinning Radar Mast
      var rd = parts.radarDish;
      var relRadarYaw = BB.angleDiff(syaw, srYaw);
      var rOffset = M.mat4Multiply(M.mat4Translate(ident, rd.ox, rd.oy, rd.oz), M.mat4RotateY(relRadarYaw));
      var rWorld = M.mat4Multiply(hullMat, rOffset);
      this.drawMesh(gl, loc, rd.meshItem, rWorld, viewMat, projMat, depthNear, depthSpan, shipObjId, baseColor, sectionFlag('BOW'));

      // Draw Animated Burning / Smoke Plumes on Damaged / Destroyed Hull Sections
      var secPositions = { BOW: s.length * 0.28, MIDSHIP: 0.0, STERN: -s.length * 0.28 };
      for (var sk = 0; sk < BB.SECTIONS.length; sk++) {
        var secKey = BB.SECTIONS[sk];
        var sec = s.sections[secKey];
        if (!sec || sec.hp >= sec.maxHp * 0.65 || s.submerged) continue;
        var pScale = (sec.hp <= 0 ? 1.32 : 0.85) * (0.9 + 0.14 * Math.sin(timeSec * 8.0 + sk * 2.1));
        var lx = secPositions[secKey];
        var pOff = M.mat4Multiply(hullMat, M.mat4FromTransform(lx, 0.28, 0.0, timeSec * 1.4 + sk, 0, pScale));
        this.drawMesh(gl, loc, this.sharedMeshes.plume, pOff, viewMat, projMat, depthNear, depthSpan, shipObjId, 0.88, 0.50);
      }
    }

    // 3. 3D Volumetric Fog & Storm Clouds
    if (this.showWeather) {
      var cloudBob = M.mat4Translate(ident, Math.sin(timeSec * 0.35) * 0.22, Math.sin(timeSec * 0.6) * 0.05, Math.cos(timeSec * 0.28) * 0.18);
      if (this.weatherMeshes.fog) {
        slotCounter++;
        this.drawMesh(gl, loc, this.weatherMeshes.fog, cloudBob, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
      }
      if (this.weatherMeshes.storm) {
        slotCounter++;
        this.drawMesh(gl, loc, this.weatherMeshes.storm, cloudBob, viewMat, projMat, depthNear, depthSpan, ((slotCounter % 230) + 12) / 255.0, -1.0, 0.50);
      }
    }
  };

  BB.WebGLAsciiRenderer.prototype.drawLineSlot = function (gl, slot, mvp) {
    var item = this.lineBuffers[slot];
    if (!item || !item.buf || item.count === 0) return;
    gl.uniformMatrix4fv(this.lineLoc.u.uMVP, false, mvp);
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 28;
    gl.enableVertexAttribArray(this.lineLoc.a.aPos);
    gl.vertexAttribPointer(this.lineLoc.a.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.lineLoc.a.aColor);
    gl.vertexAttribPointer(this.lineLoc.a.aColor, 4, gl.FLOAT, false, stride, 12);
    gl.drawArrays(gl.LINES, 0, item.count);
  };

  BB.WebGLAsciiRenderer.prototype.render = function (state, uiContext) {
    if (!state) return;
    var now = performance.now();
    var dt = Math.min(0.05, (now - this.lastAnimTime) * 0.001);
    this.lastAnimTime = now;
    var timeSec = (now - this.startTime) * 0.001;

    this.updateAnimations(state, dt);

    if (this.fallback2d) {
      this.computeCameraMatrices();
      this.renderFallback2D(state);
      return;
    }

    this.syncMapMeshes(state);
    this.uploadLines('tactical', BB.MeshLibrary.buildTacticalLines(state, uiContext, timeSec, this.camera), true);

    var gl = this.gl;
    var vp = this.computeCameraMatrices();

    // PASS 1A: Lit + Object-ID FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.litFBO.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.litProg);
    this.renderScenePass(gl, this.litLoc, state, uiContext, this.lastView, this.lastProj, timeSec);

    // PASS 1B: View-Normals + Linear Depth FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.normFBO.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0.5, 0.5, 1.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.normProg);
    this.renderScenePass(gl, this.normLoc, state, uiContext, this.lastView, this.lastProj, timeSec);

    // PASS 2: Crisp Ocean Lines, Chaikin Coastlines, Occluded Radar Cones & Range Rings
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.lineProg);
    if (this.showGrid) this.drawLineSlot(gl, 'grid', vp);
    if (this.showWeather) this.drawLineSlot(gl, 'weatherLines', vp);
    this.drawLineSlot(gl, 'coastlines', vp);
    this.drawLineSlot(gl, 'tactical', vp);

    // PASS 3: High-Res Tightly-Packed 3D ASCII Fullscreen Compositor
    gl.useProgram(this.asciiProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex);
    gl.uniform1i(this.asciiLoc.u.uLit, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(this.asciiLoc.u.uNorm, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(this.asciiLoc.u.uAtlas, 2);

    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.FINE;
    gl.uniform2f(this.asciiLoc.u.uResolution, this.width, this.height);
    gl.uniform2f(this.asciiLoc.u.uCellSize, cell[0] * this.dpr, cell[1] * this.dpr);
    gl.uniform1f(this.asciiLoc.u.uAccentMode, this.accentMode ? 1.0 : 0.0);
    gl.uniform1f(this.asciiLoc.u.uTime, timeSec);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(this.asciiLoc.a.aQuad);
    gl.vertexAttribPointer(this.asciiLoc.a.aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  BB.WebGLAsciiRenderer.prototype.screenToWorld = function (clientX, clientY, state) {
    if (!state || !this.lastInvVP) return null;
    var rect = this.canvas.getBoundingClientRect();
    var ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    var ray = BB.Math3D.unprojectRay(ndcX, ndcY, this.lastInvVP);
    if (!ray || Math.abs(ray.dir[1]) < 1e-4) return null;

    // 1. Check Ship Screen-Space Hit Box first so tall warships click cleanly at close-up angles
    var sxScreen = clientX - rect.left;
    var syScreen = clientY - rect.top;
    var bestShip = null;
    var bestScore = Infinity;
    var dynScale = this.camera.distance <= 15.0 ? 1.0 : Math.min(1.65, 1.0 + (this.camera.distance - 15.0) * 0.015);

    var keys = Object.keys(state.ships);
    for (var i = 0; i < keys.length; i++) {
      var s = state.ships[keys[i]];
      var vis = this.shipVisuals[s.id];
      var wx = vis ? vis.x : s.x, wz = vis ? vis.z : s.z;
      var pt = BB.Math3D.projectPoint([wx, 0.25 * dynScale, wz], this.lastVP, rect.width, rect.height);
      if (!pt) continue;
      var hitPx = Math.max(22, (s.length * dynScale * 380) / Math.max(3, this.camera.distance));
      var pd = Math.hypot(sxScreen - pt.x, syScreen - pt.y);
      if (pd < hitPx && pd < bestScore) {
        bestScore = pd;
        bestShip = s;
      }
    }

    // 2. Raycast against y = 0 ocean plane (and check elevated island peaks along ray)
    var tGround = (0.0 - ray.origin[1]) / ray.dir[1];
    if (tGround <= 0) return null;
    var rx = ray.origin[0] + ray.dir[0] * tGround;
    var rz = ray.origin[2] + ray.dir[2] * tGround;
    var inBounds = (rx >= 0 && rx <= BB.MAP_SIZE && rz >= 0 && rz <= BB.MAP_SIZE);
    var cx = BB.clamp(rx, 0, BB.MAP_SIZE - 0.01);
    var cz = BB.clamp(rz, 0, BB.MAP_SIZE - 0.01);

    // Refine elevated island hit when hovering high peaks
    var tTop = Math.max(0, (2.3 - ray.origin[1]) / ray.dir[1]);
    if (tTop < tGround && tGround - tTop < 45) {
      var steps = 28;
      for (var k = 0; k <= steps; k++) {
        var tt = tTop + (tGround - tTop) * (k / steps);
        var px = ray.origin[0] + ray.dir[0] * tt;
        var py = ray.origin[1] + ray.dir[1] * tt;
        var pz = ray.origin[2] + ray.dir[2] * tt;
        var th = BB.MapGenerator.getHeight(state.map, px, pz) * 2.2;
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
      rawX: cx,
      rawZ: cz,
      ship: bestShip,
      isLand: BB.MapGenerator.isLand(state.map, cx, cz),
      weather: BB.MapGenerator.getWeatherAt(state.map, cx, cz),
      inBounds: inBounds
    };
  };

  BB.WebGLAsciiRenderer.prototype.renderFallback2D = function (state) {
    var ctx = this.ctx2d;
    if (!ctx) return;
    var w = this.cssWidth || this.canvas.width, h = this.cssHeight || this.canvas.height;
    ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#88FFEE';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('BLIND BEARING // 2D FALLBACK MODE (WebGL Unavailable)', 20, 80);
    void state;
  };
})(window.BB = window.BB || {});
