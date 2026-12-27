(function (root) {
  'use strict';

  var AMV = root.AMV = root.AMV || {};
  var M3 = AMV.Math3D;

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
    'varying vec3 vWorldNorm;',
    'varying vec3 vViewNorm;',
    'varying float vViewDepth;',
    'varying float vBank;',
    'varying float vAccent;',
    'void main() {',
    '  vec3 wn = normalize(vWorldNorm);',
    '  vec3 vn = normalize(vViewNorm);',
    '  vec3 keySun = normalize(vec3(0.45, 0.85, 0.38));',
    '  vec3 fillSun = normalize(vec3(-0.62, 0.35, -0.48));',
    '  float diffKey = max(dot(wn, keySun), 0.0);',
    '  float diffFill = max(dot(wn, fillSun), 0.0) * 0.36;',
    '  float hemi = 0.5 + 0.5 * wn.y;',
    '  float rim = pow(1.0 - clamp(abs(vn.z), 0.0, 1.0), 2.0) * 0.30;',
    '  float fxBoost = (vBank > 0.78) ? 0.16 : 0.0;',
    '  float lum = clamp(0.16 + diffKey * 0.54 + diffFill + hemi * 0.16 + rim + vAccent * 0.12 + fxBoost, 0.10, 1.0);',
    '  float bankCode = (uColorClass >= 0.0) ? ((vBank > 0.78) ? vBank : uColorClass) : vBank;',
    '  gl_FragColor = vec4(lum, bankCode, vAccent, uObjectId);',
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

  // uRenderMode: 0.0 = ASCII Color, 1.0 = ASCII Mono (B&W), 2.0 = Solid 3D Comparison
  var FS_ASCII = [
    'precision mediump float;',
    'uniform sampler2D uLit;',
    'uniform sampler2D uNorm;',
    'uniform sampler2D uAtlas;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCellSize;',
    'uniform float uRenderMode;',
    'uniform float uSubmerge;',
    'varying vec2 vUv;',
    '',
    'vec3 paletteTint(float bank) {',
    '  if (bank < 0.12) return vec3(0.90, 0.95, 1.00);',
    '  if (bank < 0.20) return vec3(0.76, 0.86, 0.96);',
    '  if (bank < 0.30) return vec3(0.46, 0.96, 0.90);',
    '  if (bank < 0.64) return vec3(0.98, 0.85, 0.62);',
    '  return vec3(1.00, 0.52, 0.24);',
    '}',
    '',
    'void main() {',
    '  if (uRenderMode > 1.5) {',
    '    vec4 sLit = texture2D(uLit, vUv);',
    '    if (sLit.a < 0.02) discard;',
    '    vec2 px = 1.5 / uResolution;',
    '    float oL = texture2D(uLit, clamp(vUv - vec2(px.x, 0.0), 0.001, 0.999)).a;',
    '    float oR = texture2D(uLit, clamp(vUv + vec2(px.x, 0.0), 0.001, 0.999)).a;',
    '    float oU = texture2D(uLit, clamp(vUv + vec2(0.0, px.y), 0.001, 0.999)).a;',
    '    float oD = texture2D(uLit, clamp(vUv - vec2(0.0, px.y), 0.001, 0.999)).a;',
    '    vec3 tint = paletteTint(sLit.g);',
    '    float edge = (oL < 0.02 || oR < 0.02 || oU < 0.02 || oD < 0.02 || abs(oL - sLit.a) > 0.005 || abs(oR - sLit.a) > 0.005) ? 1.0 : 0.0;',
    '    vec3 col = tint * clamp(sLit.r * 1.08 + edge * 0.25, 0.14, 1.0);',
    '    if (uSubmerge > 0.5) col = mix(col, vec3(0.24, 0.72, 0.82) * sLit.r, 0.45);',
    '    gl_FragColor = vec4(col, 1.0);',
    '    return;',
    '  }',
    '',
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
    '    vec2 sUV; vec4 s;',
    '    sUV = clamp(centerUV + vec2(subOff.x, 0.0), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV - vec2(subOff.x, 0.0), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV + vec2(0.0, subOff.y), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a < 0.02) { sUV = clamp(centerUV - vec2(0.0, subOff.y), 0.001, 0.999); s = texture2D(uLit, sUV); if (s.a >= 0.02) { litC = s; bestUV = sUV; } }',
    '    if (litC.a >= 0.02) {',
    '      normC = texture2D(uNorm, bestUV);',
    '    } else {',
    '      discard;',
    '    }',
    '  }',
    '',
    '  float lum = litC.r;',
    '  float bank = litC.g;',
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
    '  bool frontL = (litL.a >= 0.02 && diffL && (normL.a + 0.0025 < depthC));',
    '  bool frontR = (litR.a >= 0.02 && diffR && (normR.a + 0.0025 < depthC));',
    '  bool frontU = (litU.a >= 0.02 && diffU && (normU.a + 0.0025 < depthC));',
    '  bool frontD = (litD.a >= 0.02 && diffD && (normD.a + 0.0025 < depthC));',
    '  if (frontL || frontR || frontU || frontD) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }',
    '',
    '  float row = (bank > 0.80) ? 3.0 : 0.0;',
    '  float col = floor(clamp(lum, 0.0, 0.999) * 16.0);',
    '',
    '  float extL = diffL ? 1.0 : 0.0, extR = diffR ? 1.0 : 0.0, extU = diffU ? 1.0 : 0.0, extD = diffD ? 1.0 : 0.0;',
    '  float isOuterEdge = extL + extR + extU + extD;',
    '  float sameBreak = 0.0;',
    '  vec2 intGrad = vec2(0.0);',
    '  if (!diffL && !diffR) { float gd = length(normR.rgb - normL.rgb) + abs(normR.a - normL.a) * 4.5; sameBreak = max(sameBreak, gd); intGrad.x = abs(normR.a - normL.a) + length(normR.rgb - normL.rgb); }',
    '  if (!diffU && !diffD) { float gd2 = length(normU.rgb - normD.rgb) + abs(normU.a - normD.a) * 4.5; sameBreak = max(sameBreak, gd2); intGrad.y = abs(normU.a - normD.a) + length(normU.rgb - normD.rgb); }',
    '',
    '  float brightness = clamp(lum * 0.94 + 0.10, 0.24, 1.0);',
    '  if (isOuterEdge > 0.5) {',
    '    float ex = extR + extL; float ey = extU + extD; row = 1.0;',
    '    if (ey > ex * 1.45) col = 0.0; else if (ex > ey * 1.45) col = 2.0;',
    '    else if ((extU > 0.5 && extL > 0.5) || (extD > 0.5 && extR > 0.5)) col = 4.0; else col = 5.0;',
    '    brightness = 0.98;',
    '  } else if (sameBreak > 0.38 && bank < 0.80) {',
    '    row = 1.0;',
    '    if (intGrad.y > intGrad.x * 1.45) col = 0.0; else if (intGrad.x > intGrad.y * 1.45) col = 2.0; else col = 4.0;',
    '    brightness = clamp(0.84 + sameBreak * 0.20, 0.84, 1.0);',
    '  }',
    '',
    '  vec2 safeLocal = clamp(cellLocal, 0.04, 0.96);',
    '  float glyph = texture2D(uAtlas, vec2((col + safeLocal.x) / 16.0, (row + (1.0 - safeLocal.y)) / 4.0)).r;',
    '  float outLum = glyph * brightness;',
    '  vec3 color = vec3(outLum);',
    '  if (uRenderMode < 0.5) {',
    '    vec3 tint = paletteTint(bank);',
    '    if (uSubmerge > 0.5 && bank < 0.78) tint = mix(tint, vec3(0.32, 0.78, 0.88), 0.58);',
    '    color = tint * outLum;',
    '  }',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  var VS_LINE = [
    'attribute vec3 aPos;',
    'attribute vec4 aColor;',
    'uniform mat4 uMVP;',
    'varying vec4 vColor;',
    'void main() { gl_Position = uMVP * vec4(aPos, 1.0); vColor = aColor; }'
  ].join('\n');

  var FS_LINE = [
    'precision mediump float;',
    'varying vec4 vColor;',
    'void main() { gl_FragColor = vColor; }'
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
    'uniform float uDepthTol;',
    'uniform float uRenderMode;',
    'varying vec4 vColor;',
    'varying float vViewDepth;',
    'void main() {',
    '  vec2 safeRes = max(uResolution, vec2(1.0));',
    '  vec2 uv = clamp(gl_FragCoord.xy / safeRes, 0.001, 0.999);',
    '  float pixObjId = texture2D(uLit, uv).a;',
    '  if (pixObjId < 0.02 || pixObjId > 0.70) discard;',
    '  vec2 safeCell = max(uCellSize, vec2(1.0));',
    '  vec2 cellIdx = floor(gl_FragCoord.xy / safeCell);',
    '  vec2 cellUv = clamp(((cellIdx + 0.5) * safeCell) / safeRes, 0.001, 0.999);',
    '  float cellObjId = texture2D(uLit, cellUv).a;',
    '  if (cellObjId >= 0.02 && cellObjId > 0.70) discard;',
    '  float sceneDepth = texture2D(uNorm, uv).a;',
    '  if (sceneDepth >= 0.996) discard;',
    '  if (vViewDepth > sceneDepth + uDepthTol) discard;',
    '  vec3 col = vColor.rgb;',
    '  if (uRenderMode > 0.5 && uRenderMode < 1.5) {',
    '    float g = dot(col, vec3(0.299, 0.587, 0.114));',
    '    col = vec3(g);',
    '  }',
    '  gl_FragColor = vec4(col, vColor.a);',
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
      console.error('Shader link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  function getLocations(gl, prog, uniforms, attribs) {
    var out = { u: {}, a: {} };
    for (var i = 0; i < uniforms.length; i++) out.u[uniforms[i]] = gl.getUniformLocation(prog, uniforms[i]);
    for (var j = 0; j < attribs.length; j++) out.a[attribs[j]] = gl.getAttribLocation(prog, attribs[j]);
    return out;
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
    ctx.font = '900 106px "JetBrains Mono", "Consolas", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var r = 0; r < 4; r++) {
      var rowChars = banks[r];
      ctx.lineWidth = (r === 1) ? 4.0 : 2.0;
      for (var c = 0; c < 16; c++) {
        var ch = rowChars.charAt(c) || ' ';
        if (ch === ' ') continue;
        ctx.save();
        ctx.translate(c * 64 + 32, r * 128 + 66);
        ctx.scale(r === 1 ? 1.05 : 1.14, 1.0);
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

  function AsciiEngine(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.width = 900;
    this.height = 640;
    this.dpr = 1;

    this.density = 'FINE';
    this.renderMode = 'ASCII_COLOR'; // ASCII_COLOR | ASCII_MONO | SOLID
    this.normalMode = 'SMOOTH';      // SMOOTH | FLAT
    this.showGrid = true;
    this.autoSpin = false;

    this.camera = {
      targetX: 0, targetY: 0.9, targetZ: 0,
      yaw: 0.65, pitch: 0.44, distance: 7.4,
      goalTargetX: null, goalTargetY: null, goalTargetZ: null,
      goalYaw: null, goalPitch: null, goalDistance: null
    };

    this.currentModel = null;
    this.nodeGPU = [];
    this.sharedGPU = {};
    this.lineBuf = null;
    this.deckMarkBuf = null;
    this.deckMarkRef = null;
    this.deckMarkCount = 0;
    this.lastVP = null;
    this.lastInvVP = null;
  }

  AsciiEngine.prototype.init = function (rig) {
    var gl = this.canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }) ||
             this.canvas.getContext('experimental-webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return false;
    this.gl = gl;

    this.progLit   = createProgram(gl, VS_SCENE, FS_LIT);
    this.progNorm  = createProgram(gl, VS_SCENE, FS_NORM);
    this.progAscii = createProgram(gl, VS_QUAD, FS_ASCII);
    this.progLine  = createProgram(gl, VS_LINE, FS_LINE);
    this.progDeckMark = createProgram(gl, VS_DECK_MARK, FS_DECK_MARK);
    if (!this.progLit || !this.progNorm || !this.progAscii || !this.progLine) return false;

    this.locLit   = getLocations(gl, this.progLit, ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uObjectId', 'uColorClass'], ['aPos', 'aNorm', 'aBank', 'aAccent']);
    this.locNorm  = getLocations(gl, this.progNorm, ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan'], ['aPos', 'aNorm', 'aBank', 'aAccent']);
    this.locAscii = getLocations(gl, this.progAscii, ['uLit', 'uNorm', 'uAtlas', 'uResolution', 'uCellSize', 'uRenderMode', 'uSubmerge'], ['aQuad']);
    this.locLine  = getLocations(gl, this.progLine, ['uMVP'], ['aPos', 'aColor']);
    this.locDeckMark = this.progDeckMark ? getLocations(gl, this.progDeckMark, ['uModel', 'uView', 'uProj', 'uDepthNear', 'uDepthSpan', 'uLit', 'uNorm', 'uResolution', 'uCellSize', 'uDepthTol', 'uRenderMode'], ['aPos', 'aColor']) : null;

    this.atlasTex = createGlyphAtlasTexture(gl);
    this.quadVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    this.lineBuf = gl.createBuffer();
    this.deckMarkBuf = gl.createBuffer();

    // Upload shared component meshes once
    if (rig && rig.sharedMeshes) {
      var keys = Object.keys(rig.sharedMeshes);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i], arr = rig.sharedMeshes[k];
        var vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
        this.sharedGPU[k] = { buf: vbo, count: arr.length / 8, vertsRef: arr };
      }
    }

    this.resize();
    return true;
  };

  AsciiEngine.prototype.resize = function () {
    if (!this.gl) return;
    var rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(240, Math.floor(rect.width * this.dpr));
    var h = Math.max(180, Math.floor(rect.height * this.dpr));
    if (this.canvas.width === w && this.canvas.height === h && this.litFBO) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.width = w;
    this.height = h;

    deleteFBO(this.gl, this.litFBO);
    deleteFBO(this.gl, this.normFBO);
    this.litFBO = createFBO(this.gl, w, h);
    this.normFBO = createFBO(this.gl, w, h);
  };

  AsciiEngine.prototype.setModel = function (model) {
    var gl = this.gl;
    if (gl) {
      for (var i = 0; i < this.nodeGPU.length; i++) {
        gl.deleteBuffer(this.nodeGPU[i].smoothBuf);
        gl.deleteBuffer(this.nodeGPU[i].flatBuf);
      }
    }
    this.nodeGPU = [];
    this.deckMarkRef = null;
    this.deckMarkCount = 0;
    this.currentModel = model;
    if (!gl || !model) return;

    for (var n = 0; n < model.nodes.length; n++) {
      var nd = model.nodes[n];
      var sb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sb);
      gl.bufferData(gl.ARRAY_BUFFER, nd.smoothVerts, gl.STATIC_DRAW);

      var fb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, fb);
      gl.bufferData(gl.ARRAY_BUFFER, nd.flatVerts, gl.STATIC_DRAW);

      this.nodeGPU.push({
        node: nd,
        smoothBuf: sb,
        flatBuf: fb,
        count: nd.vertexCount
      });
    }

    var focusY = Math.max(0.55, Math.min(1.6, model.anchors.hullHeight * 0.44));
    this.setPreset('RESET', focusY);
  };

  AsciiEngine.prototype.setPreset = function (preset, customY) {
    var c = this.camera;
    var h = (this.currentModel && this.currentModel.anchors) ? this.currentModel.anchors.hullHeight : 1.8;
    var fy = (customY !== undefined) ? customY : Math.max(0.55, Math.min(1.65, h * 0.42));
    c.goalTargetX = 0; c.goalTargetY = fy; c.goalTargetZ = 0;
    switch (preset) {
      case 'CLOSE':    c.goalYaw = 0.56; c.goalPitch = 0.34; c.goalDistance = 3.9; break;
      case 'TACTICAL': c.goalYaw = 0.72; c.goalPitch = 0.62; c.goalDistance = 8.4; break;
      case 'SIDE':     c.goalYaw = 1.57; c.goalPitch = 0.16; c.goalDistance = 7.2; break;
      case 'TOP':      c.goalYaw = 0.00; c.goalPitch = 1.48; c.goalDistance = 8.8; break;
      case 'BOW':      c.goalYaw = 0.00; c.goalPitch = 0.24; c.goalDistance = 6.2; break;
      default:         c.goalYaw = 0.66; c.goalPitch = 0.42; c.goalDistance = 7.2; break;
    }
  };

  AsciiEngine.prototype.orbitBy = function (dYaw, dPitch) {
    var c = this.camera;
    c.goalYaw = null; c.goalPitch = null;
    c.yaw += dYaw;
    c.pitch = Math.max(-0.65, Math.min(1.52, c.pitch + dPitch));
  };

  AsciiEngine.prototype.panBy = function (dxPixels, dyPixels) {
    var c = this.camera;
    c.goalTargetX = null; c.goalTargetY = null; c.goalTargetZ = null;
    var scale = c.distance * 0.0014;
    var cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
    // Screen right is (-sin(yaw), 0, cos(yaw)) roughly when eye is along +cos(yaw)
    c.targetX += (-sy * dxPixels + cy * dyPixels * Math.sin(c.pitch)) * scale;
    c.targetZ += ( cy * dxPixels + sy * dyPixels * Math.sin(c.pitch)) * scale;
    c.targetY = Math.max(-2.2, Math.min(5.0, c.targetY + dyPixels * Math.cos(c.pitch) * scale));
  };

  AsciiEngine.prototype.zoomBy = function (wheelDelta) {
    var c = this.camera;
    c.goalDistance = null;
    var factor = Math.pow(1.0012, wheelDelta);
    c.distance = Math.max(1.8, Math.min(26.0, c.distance * factor));
  };

  AsciiEngine.prototype.screenToWorld = function (clientX, clientY, planeY) {
    if (!this.lastInvVP) return null;
    var rect = this.canvas.getBoundingClientRect();
    var ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    var ndcY = 1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2;
    return M3.rayPlaneY(ndcX, ndcY, this.lastInvVP, planeY || 0);
  };

  AsciiEngine.prototype.updateCamera = function (dt) {
    var c = this.camera;
    if (this.autoSpin && c.goalYaw === null) c.yaw += dt * 0.42;
    var k = Math.min(1, dt * 10.0);
    if (c.goalTargetX !== null) {
      c.targetX += (c.goalTargetX - c.targetX) * k;
      c.targetY += (c.goalTargetY - c.targetY) * k;
      c.targetZ += (c.goalTargetZ - c.targetZ) * k;
      if (Math.hypot(c.goalTargetX - c.targetX, c.goalTargetY - c.targetY, c.goalTargetZ - c.targetZ) < 0.01) {
        c.goalTargetX = c.goalTargetY = c.goalTargetZ = null;
      }
    }
    if (c.goalYaw !== null) {
      c.yaw += (c.goalYaw - c.yaw) * k;
      c.pitch += (c.goalPitch - c.pitch) * k;
      c.distance += (c.goalDistance - c.distance) * k;
      if (Math.abs(c.goalYaw - c.yaw) < 0.005 && Math.abs(c.goalDistance - c.distance) < 0.02) {
        c.goalYaw = c.goalPitch = c.goalDistance = null;
      }
    }
  };

  function bindSceneAttribs(gl, loc) {
    var stride = 32;
    gl.enableVertexAttribArray(loc.a.aPos);
    gl.vertexAttribPointer(loc.a.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.a.aNorm);
    gl.vertexAttribPointer(loc.a.aNorm, 3, gl.FLOAT, false, stride, 12);
    if (loc.a.aBank >= 0) {
      gl.enableVertexAttribArray(loc.a.aBank);
      gl.vertexAttribPointer(loc.a.aBank, 1, gl.FLOAT, false, stride, 24);
    }
    if (loc.a.aAccent >= 0) {
      gl.enableVertexAttribArray(loc.a.aAccent);
      gl.vertexAttribPointer(loc.a.aAccent, 1, gl.FLOAT, false, stride, 28);
    }
  }

  AsciiEngine.prototype.getSharedGPU = function (vertsRef) {
    var keys = Object.keys(this.sharedGPU);
    for (var i = 0; i < keys.length; i++) {
      var item = this.sharedGPU[keys[i]];
      if (item.vertsRef === vertsRef) return item;
    }
    // Dynamically cache if needed
    var vbo = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, vbo);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, vertsRef, this.gl.STATIC_DRAW);
    var rec = { buf: vbo, count: vertsRef.length / 8, vertsRef: vertsRef };
    this.sharedGPU['dyn_' + keys.length] = rec;
    return rec;
  };

  AsciiEngine.prototype.render = function (dt, rig, frameData) {
    var gl = this.gl;
    if (!gl || !this.currentModel) return;
    this.resize();
    this.updateCamera(dt);

    var c = this.camera;
    var eyeX = c.targetX + Math.cos(c.pitch) * Math.cos(c.yaw) * c.distance;
    var eyeY = c.targetY + Math.sin(c.pitch) * c.distance;
    var eyeZ = c.targetZ + Math.cos(c.pitch) * Math.sin(c.yaw) * c.distance;
    var eye = [eyeX, eyeY, eyeZ];
    var target = [c.targetX, c.targetY, c.targetZ];

    var view = M3.lookAt(eye, target, [0, 1, 0]);
    var proj = M3.perspective(46 * Math.PI / 180, this.width / Math.max(1, this.height), 0.12, 85.0);
    var vp = M3.multiply(proj, view);
    this.lastVP = vp;
    this.lastInvVP = M3.invert(vp);

    var depthNear = Math.max(0.5, c.distance * 0.28);
    var depthSpan = Math.max(5.0, c.distance * 1.45);
    var shipMatrix = frameData.shipMatrix;

    // Collect draw calls: [ { vbo, count, matrix, objId, colorClass } ]
    var calls = [];
    for (var ni = 0; ni < this.nodeGPU.length; ni++) {
      var ng = this.nodeGPU[ni];
      var nd = ng.node;
      if (!nd.visible) continue;
      var mat = shipMatrix;
      if (nd.role === 'RADAR' && rig.radarMode !== 'OFF') {
        var p = nd.pivot;
        var pivotMat = M3.multiply(M3.fromTranslation(p[0], p[1], p[2]),
          M3.multiply(M3.fromRotationY(-rig.radarAngle), M3.fromTranslation(-p[0], -p[1], -p[2])));
        mat = M3.multiply(shipMatrix, pivotMat);
      } else if (nd.role === 'TURRET' && rig.turretMode !== 'OFF') {
        var tp = nd.pivot;
        var tYaw = (rig.turretMode === 'CURSOR' && nd.restYaw) ? (rig.turretAngle - nd.restYaw) : rig.turretAngle;
        var tMat = M3.multiply(M3.fromTranslation(tp[0], tp[1], tp[2]),
          M3.multiply(M3.fromRotationY(-tYaw), M3.fromTranslation(-tp[0], -tp[1], -tp[2])));
        mat = M3.multiply(shipMatrix, tMat);
      }
      calls.push({
        buf: this.normalMode === 'FLAT' ? ng.flatBuf : ng.smoothBuf,
        count: ng.count,
        matrix: mat,
        objId: 0.22 + (ni % 12) * 0.03,
        colorClass: -1.0
      });
    }

    for (var di = 0; di < frameData.drawItems.length; di++) {
      var item = frameData.drawItems[di];
      var gpu = this.getSharedGPU(item.verts);
      calls.push({
        buf: gpu.buf,
        count: gpu.count,
        matrix: item.matrix,
        objId: item.objId,
        colorClass: item.colorClass
      });
    }

    // Pass 1 & Pass 2: Dual-FBO (Lit + Normal/Depth)
    var passes = [
      { fbo: this.litFBO.fbo, prog: this.progLit, loc: this.locLit, isLit: true },
      { fbo: this.normFBO.fbo, prog: this.progNorm, loc: this.locNorm, isLit: false }
    ];

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);

    for (var pIdx = 0; pIdx < 2; pIdx++) {
      var ps = passes[pIdx];
      gl.bindFramebuffer(gl.FRAMEBUFFER, ps.fbo);
      gl.viewport(0, 0, this.width, this.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(ps.prog);
      gl.uniformMatrix4fv(ps.loc.u.uView, false, view);
      gl.uniformMatrix4fv(ps.loc.u.uProj, false, proj);
      gl.uniform1f(ps.loc.u.uDepthNear, depthNear);
      gl.uniform1f(ps.loc.u.uDepthSpan, depthSpan);

      for (var ci = 0; ci < calls.length; ci++) {
        var call = calls[ci];
        gl.uniformMatrix4fv(ps.loc.u.uModel, false, call.matrix);
        if (ps.isLit) {
          gl.uniform1f(ps.loc.u.uObjectId, call.objId);
          gl.uniform1f(ps.loc.u.uColorClass, call.colorClass);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, call.buf);
        bindSceneAttribs(gl, ps.loc);
        gl.drawArrays(gl.TRIANGLES, 0, call.count);
      }
    }

    // Pass 3: Screen Composition (Pure Black BG -> Grid/Lines -> Dual-FBO ASCII Overlay -> Foremost FX Lines)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);

    // 3A. Waterline Grid + Bow Axis Indicator (Behind ship)
    if (this.showGrid) {
      var gridLines = [];
      var gCol = rig.submergeMode ? [0.18, 0.56, 0.65, 0.42] : [0.22, 0.34, 0.42, 0.40];
      for (var g = -4; g <= 4; g++) {
        gridLines.push({ a: [g, 0, -4], b: [g, 0, 4], col: gCol });
        gridLines.push({ a: [-4, 0, g], b: [4, 0, g], col: gCol });
      }
      // Bow +X direction chevron
      var cAngle = rig.extraYaw;
      var bowTip = [Math.cos(cAngle) * 3.85, 0.02, Math.sin(cAngle) * 3.85];
      var bowL   = [Math.cos(cAngle + 0.14) * 3.35, 0.02, Math.sin(cAngle + 0.14) * 3.35];
      var bowR   = [Math.cos(cAngle - 0.14) * 3.35, 0.02, Math.sin(cAngle - 0.14) * 3.35];
      gridLines.push({ a: [Math.cos(cAngle) * 2.8, 0.02, Math.sin(cAngle) * 2.8], b: bowTip, col: [0.38, 1.0, 0.88, 0.8] });
      gridLines.push({ a: bowTip, b: bowL, col: [0.38, 1.0, 0.88, 0.8] });
      gridLines.push({ a: bowTip, b: bowR, col: [0.38, 1.0, 0.88, 0.8] });
      this.drawLines(gridLines, vp);
    }

    // 3B. ASCII Post-Processing Quad
    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.FINE;
    var modeFloat = this.renderMode === 'SOLID' ? 2.0 : (this.renderMode === 'ASCII_MONO' ? 1.0 : 0.0);

    gl.useProgram(this.progAscii);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex);
    gl.uniform1i(this.locAscii.u.uLit, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(this.locAscii.u.uNorm, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(this.locAscii.u.uAtlas, 2);

    gl.uniform2f(this.locAscii.u.uResolution, this.width, this.height);
    gl.uniform2f(this.locAscii.u.uCellSize, cell[0] * this.dpr, cell[1] * this.dpr);
    gl.uniform1f(this.locAscii.u.uRenderMode, modeFloat);
    gl.uniform1f(this.locAscii.u.uSubmerge, rig.submergeMode ? 1.0 : 0.0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
    gl.enableVertexAttribArray(this.locAscii.a.aQuad);
    gl.vertexAttribPointer(this.locAscii.a.aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 3B.2. Depth-Tested Solid Painted Carrier Flight Deck Markings
    if (frameData.deckMarkTris && frameData.deckMarkTris.length > 0) {
      this.drawDeckMarkings(frameData.deckMarkTris, shipMatrix, frameData.deckOffsetY || 0, view, proj, depthNear, depthSpan, modeFloat);
    }

    // 3C. Component Vectors, Radar Cone, Jet Vapor Trails & Glide Slope
    if (frameData.lineSegs && frameData.lineSegs.length) {
      this.drawLines(frameData.lineSegs, vp);
    }

    gl.disable(gl.BLEND);
  };

  AsciiEngine.prototype.drawDeckMarkings = function (tris, shipMatrix, deckOffsetY, view, proj, depthNear, depthSpan, modeFloat) {
    if (!this.progDeckMark || !this.locDeckMark || !this.deckMarkBuf || !tris || !tris.length) return;
    var gl = this.gl;
    if (this.deckMarkRef !== tris) {
      this.deckMarkRef = tris;
      this.deckMarkCount = tris.length / 7;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.deckMarkBuf);
      gl.bufferData(gl.ARRAY_BUFFER, tris, gl.STATIC_DRAW);
    }
    var modelMat = deckOffsetY ? M3.multiply(shipMatrix, M3.fromTranslation(0, deckOffsetY, 0)) : shipMatrix;
    var depthTol = Math.min(0.009, Math.max(0.003, 0.10 / Math.max(1.0, depthSpan)));
    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.FINE;
    var loc = this.locDeckMark;
    gl.useProgram(this.progDeckMark);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFBO.tex);
    gl.uniform1i(loc.u.uLit, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normFBO.tex);
    gl.uniform1i(loc.u.uNorm, 1);
    gl.uniform2f(loc.u.uResolution, this.width, this.height);
    gl.uniform2f(loc.u.uCellSize, cell[0] * this.dpr, cell[1] * this.dpr);
    gl.uniformMatrix4fv(loc.u.uModel, false, modelMat);
    gl.uniformMatrix4fv(loc.u.uView, false, view);
    gl.uniformMatrix4fv(loc.u.uProj, false, proj);
    gl.uniform1f(loc.u.uDepthNear, depthNear);
    gl.uniform1f(loc.u.uDepthSpan, depthSpan);
    gl.uniform1f(loc.u.uDepthTol, depthTol);
    gl.uniform1f(loc.u.uRenderMode, modeFloat);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.deckMarkBuf);
    gl.enableVertexAttribArray(loc.a.aPos);
    gl.vertexAttribPointer(loc.a.aPos, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(loc.a.aColor);
    gl.vertexAttribPointer(loc.a.aColor, 4, gl.FLOAT, false, 28, 12);
    gl.drawArrays(gl.TRIANGLES, 0, this.deckMarkCount);
  };

  AsciiEngine.prototype.drawLines = function (segs, vp) {
    if (!segs || !segs.length) return;
    var gl = this.gl;
    var arr = new Float32Array(segs.length * 14);
    for (var i = 0; i < segs.length; i++) {
      var sg = segs[i], b = i * 14;
      arr[b]     = sg.a[0]; arr[b + 1] = sg.a[1]; arr[b + 2] = sg.a[2];
      arr[b + 3] = sg.col[0]; arr[b + 4] = sg.col[1]; arr[b + 5] = sg.col[2]; arr[b + 6] = sg.col[3];
      arr[b + 7] = sg.b[0]; arr[b + 8] = sg.b[1]; arr[b + 9] = sg.b[2];
      arr[b + 10] = sg.col[0]; arr[b + 11] = sg.col[1]; arr[b + 12] = sg.col[2]; arr[b + 13] = sg.col[3];
    }
    gl.useProgram(this.progLine);
    gl.uniformMatrix4fv(this.locLine.u.uMVP, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locLine.a.aPos);
    gl.vertexAttribPointer(this.locLine.a.aPos, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(this.locLine.a.aColor);
    gl.vertexAttribPointer(this.locLine.a.aColor, 4, gl.FLOAT, false, 28, 12);
    gl.drawArrays(gl.LINES, 0, segs.length * 2);
  };

  AMV.AsciiEngine = AsciiEngine;
})(typeof window !== 'undefined' ? window : globalThis);
