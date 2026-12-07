(function (WW) {
  'use strict';

  var CELL_PRESETS = {
    FINE:     [6, 10],
    STANDARD: [8, 13],
    COARSE:   [10, 16]
  };

  var VS_SCENE = [
    'attribute vec3 aPos;',
    'attribute vec3 aNorm;',
    'attribute float aBank;',
    'attribute float aAccent;',
    'uniform mat4 uMVP;',
    'uniform float uTime;',
    'varying vec3 vNorm;',
    'varying float vBank;',
    'varying float vAccent;',
    'varying float vDepth;',
    'void main() {',
    '  vec3 p = aPos;',
    '  if (aBank < 0.35 && aBank > 0.15) {',
    '    p.y += sin(p.x * 0.45 + uTime * 1.5) * 0.03 + cos(p.z * 0.45 + uTime * 1.1) * 0.02;',
    '  }',
    '  vec4 clip = uMVP * vec4(p, 1.0);',
    '  gl_Position = clip;',
    '  vNorm = aNorm;',
    '  vBank = aBank;',
    '  vAccent = aAccent;',
    '  vDepth = clamp(clip.z / max(clip.w, 0.001), 0.0, 1.0);',
    '}'
  ].join('\n');

  var FS_SCENE = [
    'precision mediump float;',
    'varying vec3 vNorm;',
    'varying float vBank;',
    'varying float vAccent;',
    'varying float vDepth;',
    'void main() {',
    '  vec3 n = normalize(vNorm);',
    '  vec3 sunDir = normalize(vec3(0.45, 0.85, 0.35));',
    '  float diff = max(dot(n, sunDir), 0.0);',
    '  float hemi = 0.5 + 0.5 * n.y;',
    '  float rim = pow(1.0 - abs(n.y), 2.0) * 0.22;',
    '  float base = (vBank < 0.35) ? 0.24 : (vBank < 0.62 ? 0.44 : 0.68);',
    '  float lum = clamp(base * 0.45 + diff * 0.62 + hemi * 0.18 + rim + vAccent * 0.18, 0.05, 1.0);',
    '  gl_FragColor = vec4(lum, vBank, vAccent, 1.0 - vDepth * 0.9);',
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
    'uniform sampler2D uScene;',
    'uniform sampler2D uAtlas;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCellSize;',
    'uniform float uTime;',
    'uniform float uAccentMode;',
    'varying vec2 vUv;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'void main() {',
    '  vec2 pixel = gl_FragCoord.xy;',
    '  vec2 cellIdx = floor(pixel / uCellSize);',
    '  vec2 cellLocal = fract(pixel / uCellSize);',
    '  vec2 centerUV = clamp(((cellIdx + 0.5) * uCellSize) / uResolution, 0.001, 0.999);',
    '',
    '  vec4 c = texture2D(uScene, centerUV);',
    '  float lum = c.r;',
    '  float bank = c.g;',
    '  float accent = c.b;',
    '  float depth = c.a;',
    '',
    '  if (bank < 0.06) {',
    '    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);',
    '    return;',
    '  }',
    '',
    '  vec2 stepUV = uCellSize / uResolution;',
    '  vec4 nL = texture2D(uScene, clamp(centerUV - vec2(stepUV.x, 0.0), 0.001, 0.999));',
    '  vec4 nR = texture2D(uScene, clamp(centerUV + vec2(stepUV.x, 0.0), 0.001, 0.999));',
    '  vec4 nU = texture2D(uScene, clamp(centerUV + vec2(0.0, stepUV.y), 0.001, 0.999));',
    '  vec4 nD = texture2D(uScene, clamp(centerUV - vec2(0.0, stepUV.y), 0.001, 0.999));',
    '',
    '  float edgeLum = abs(nL.r - nR.r) + abs(nU.r - nD.r);',
    '  float edgeDep = abs(nL.a - nR.a) + abs(nU.a - nD.a);',
    '  float edgeBank = abs(nL.g - nR.g) + abs(nU.g - nD.g);',
    '  float edge = clamp(edgeLum * 1.15 + edgeDep * 4.5 + edgeBank * 1.8, 0.0, 1.0);',
    '',
    '  float row = 0.0;',
    '  if (bank > 0.87) {',
    '    row = 3.0;',
    '  } else if (bank > 0.62) {',
    '    row = 2.0;',
    '  } else if (bank > 0.37) {',
    '    row = 1.0;',
    '  } else {',
    '    row = 0.0;',
    '  }',
    '',
    '  float effLum = lum;',
    '  if (row < 0.5) {',
    '    float wave = 0.5 + 0.5 * sin(cellIdx.x * 0.28 + cellIdx.y * 0.16 + uTime * 1.45);',
    '    effLum = clamp(0.14 + wave * 0.22 + edge * 0.45, 0.08, 0.85);',
    '  } else if (row < 1.5) {',
    '    float tex = (hash21(cellIdx) - 0.5) * 0.14;',
    '    effLum = clamp(lum * 0.82 + tex + edge * 0.42 + accent * 0.14, 0.15, 0.98);',
    '  } else {',
    '    effLum = clamp(lum * 0.92 + edge * 0.48 + accent * 0.20, 0.25, 1.0);',
    '  }',
    '',
    '  float col = floor(clamp(effLum, 0.0, 0.999) * 16.0);',
    '  float atlasU = (col + cellLocal.x) / 16.0;',
    '  float atlasV = (row + (1.0 - cellLocal.y)) / 4.0;',
    '  float glyph = texture2D(uAtlas, vec2(atlasU, atlasV)).r;',
    '',
    '  float outLum = glyph * clamp(effLum * 0.95 + edge * 0.30, 0.12, 1.0);',
    '  vec3 color = vec3(outLum);',
    '',
    '  if (uAccentMode > 0.5) {',
    '    if (row > 2.5 || accent > 0.86) {',
    '      color = vec3(outLum * 1.05, outLum * 0.78, outLum * 0.36);',
    '    } else if (row < 0.5) {',
    '      color = vec3(outLum * 0.72, outLum * 0.86, outLum * 1.05);',
    '    }',
    '  }',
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

  function createGlyphAtlasTexture(gl) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;  // 16 cols * 32px
    canvas.height = 128; // 4 rows * 32px
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 4 material banks mirroring reference video ig_ztryfu_Df_JH2FhK_G_001_video.mp4
    var banks = [
      '  ..~~--==>>~~==', // Bank 0: Ocean waves
      ' .,:;~-+=>*+==##', // Bank 1: Land & topographic relief
      ' .:|/I[H]SZN#0O@', // Bank 2: 3D Buildings & Military Units
      ' .:+*xX#%0O@&$#@'  // Bank 3: Missiles, Nuclear & Energy FX
    ];

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px "JetBrains Mono", "Fira Code", "Consolas", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var row = 0; row < 4; row++) {
      var chars = banks[row];
      for (var col = 0; col < 16; col++) {
        var ch = chars.charAt(col) || ' ';
        ctx.fillText(ch, col * 32 + 16, row * 32 + 17);
      }
    }

    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  WW.WebGLAsciiRenderer = function (canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.fallback2d = false;
    this.density = 'STANDARD';
    this.accentMode = false;
    this.showGrid = true;
    this.startTime = performance.now();

    // Camera state (world coords in [0..112] x [0..56])
    this.camera = {
      targetX: 28,
      targetZ: 24,
      distance: 32,
      yaw: 0.0,
      pitch: 0.78 // ~45 deg elevated isometric perspective
    };

    this.buffers = {
      ocean: { buf: null, count: 0 },
      terrain: { buf: null, count: 0 },
      buildings: { buf: null, count: 0 },
      units: { buf: null, count: 0 },
      effects: { buf: null, count: 0 },
      borders: { buf: null, count: 0 },
      grid: { buf: null, count: 0 },
      overlayLines: { buf: null, count: 0 }
    };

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

    this.sceneProg = createProgram(gl, VS_SCENE, FS_SCENE);
    this.asciiProg = createProgram(gl, VS_QUAD, FS_ASCII);
    this.lineProg = createProgram(gl, VS_LINE, FS_LINE);
    if (!this.sceneProg || !this.asciiProg || !this.lineProg) {
      this.fallback2d = true;
      this.gl = null;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }

    this.atlasTex = createGlyphAtlasTexture(gl);

    // Quad buffer
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    // Static ocean & grid buffers
    this.uploadMesh('ocean', WW.MeshLibrary.buildOceanMesh());
    this.uploadLines('grid', WW.MeshLibrary.buildGridLines());

    this.resize(this.canvas.clientWidth || window.innerWidth, this.canvas.clientHeight || window.innerHeight);
  };

  WW.WebGLAsciiRenderer.prototype.resize = function (w, h) {
    var width = Math.max(320, Math.floor(w));
    var height = Math.max(240, Math.floor(h));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.width = width;
    this.height = height;

    if (!this.gl) return;
    var gl = this.gl;

    // Recreate FBO + Depth Renderbuffer for new viewport dimensions (NPOT safe!)
    if (this.fbo) gl.deleteFramebuffer(this.fbo);
    if (this.fboTex) gl.deleteTexture(this.fboTex);
    if (this.depthRb) gl.deleteRenderbuffer(this.depthRb);

    this.fboTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);

    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fboTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depthRb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  WW.WebGLAsciiRenderer.prototype.uploadMesh = function (slot, float32) {
    if (!this.gl) return;
    var gl = this.gl;
    var item = this.buffers[slot];
    if (!item.buf) item.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, gl.STATIC_DRAW);
    item.count = float32.length / 8;
  };

  WW.WebGLAsciiRenderer.prototype.uploadLines = function (slot, float32) {
    if (!this.gl) return;
    var gl = this.gl;
    var item = this.buffers[slot];
    if (!item.buf) item.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    gl.bufferData(gl.ARRAY_BUFFER, float32, gl.STATIC_DRAW);
    item.count = float32.length / 7;
  };

  WW.WebGLAsciiRenderer.prototype.syncStateMeshes = function (state, uiContext) {
    if (!state) return;
    if (state.dirty.terrain) {
      this.uploadMesh('terrain', WW.MeshLibrary.buildTerrainMesh(state));
      state.dirty.terrain = false;
    }
    if (state.dirty.borders) {
      this.uploadLines('borders', WW.MeshLibrary.buildBordersLines(state));
      state.dirty.borders = false;
    }
    if (state.dirty.buildings) {
      this.uploadMesh('buildings', WW.MeshLibrary.buildBuildingsMesh(state));
      state.dirty.buildings = false;
    }
    if (state.dirty.units) {
      this.uploadMesh('units', WW.MeshLibrary.buildUnitsMesh(state));
      state.dirty.units = false;
    }
    this.uploadMesh('effects', WW.MeshLibrary.buildEffectsMesh(state));
    this.uploadLines('overlayLines', WW.MeshLibrary.buildOverlayLines(state, uiContext));
  };

  WW.WebGLAsciiRenderer.prototype.focusOnTile = function (x, y, dist) {
    this.camera.targetX = WW.wrapX(x) + 0.5;
    this.camera.targetZ = Math.max(2, Math.min(WW.GRID_H - 2, y + 0.5));
    if (dist !== undefined) this.camera.distance = dist;
  };

  WW.WebGLAsciiRenderer.prototype.computeCameraMatrices = function () {
    var cam = this.camera;
    var M = WW.Math3D;
    var aspect = (this.width || 1280) / (this.height || 720);
    var proj = M.mat4Perspective(44 * Math.PI / 180, aspect, 0.5, 260.0);

    var horiz = Math.cos(cam.pitch) * cam.distance;
    var eyeY = Math.sin(cam.pitch) * cam.distance;
    var eyeX = cam.targetX + Math.sin(cam.yaw) * horiz;
    var eyeZ = cam.targetZ + Math.cos(cam.yaw) * horiz;

    var view = M.mat4LookAt([eyeX, eyeY, eyeZ], [cam.targetX, 0.35, cam.targetZ], [0, 1, 0]);
    var vp = M.mat4Multiply(proj, view);
    this.lastVP = vp;
    this.lastInvVP = M.mat4Invert(vp);
    return vp;
  };

  WW.WebGLAsciiRenderer.prototype.drawMeshSlot = function (gl, prog, slot, mvp, timeSec) {
    var item = this.buffers[slot];
    if (!item || item.count === 0) return;

    var uMVP = gl.getUniformLocation(prog, 'uMVP');
    var uTime = gl.getUniformLocation(prog, 'uTime');
    gl.uniformMatrix4fv(uMVP, false, mvp);
    gl.uniform1f(uTime, timeSec);

    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 32; // 8 * 4 bytes

    var aPos = gl.getAttribLocation(prog, 'aPos');
    var aNorm = gl.getAttribLocation(prog, 'aNorm');
    var aBank = gl.getAttribLocation(prog, 'aBank');
    var aAccent = gl.getAttribLocation(prog, 'aAccent');

    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(aBank);
    gl.vertexAttribPointer(aBank, 1, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(aAccent);
    gl.vertexAttribPointer(aAccent, 1, gl.FLOAT, false, stride, 28);

    gl.drawArrays(gl.TRIANGLES, 0, item.count);
  };

  WW.WebGLAsciiRenderer.prototype.drawLineSlot = function (gl, prog, slot, mvp) {
    var item = this.buffers[slot];
    if (!item || item.count === 0) return;

    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uMVP'), false, mvp);
    gl.bindBuffer(gl.ARRAY_BUFFER, item.buf);
    var stride = 28; // 7 * 4 bytes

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
    if (this.fallback2d) {
      this.renderFallback2D(state, uiContext);
      return;
    }

    this.syncStateMeshes(state, uiContext);
    var gl = this.gl;
    var timeSec = (performance.now() - this.startTime) * 0.001;
    var vp = this.computeCameraMatrices();

    // Determine wrap offsets so Pacific wraps seamlessly across x=0 and x=112
    var offsets = [0];
    if (this.camera.targetX < 36) offsets.push(-WW.GRID_W);
    if (this.camera.targetX > WW.GRID_W - 36) offsets.push(WW.GRID_W);

    // === PASS 1: Render 3D World into FBO ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.sceneProg);

    for (var o = 0; o < offsets.length; o++) {
      var mvp = offsets[o] === 0 ? vp : WW.Math3D.mat4Translate(vp, offsets[o], 0, 0);
      this.drawMeshSlot(gl, this.sceneProg, 'ocean', mvp, timeSec);
      this.drawMeshSlot(gl, this.sceneProg, 'terrain', mvp, timeSec);
      this.drawMeshSlot(gl, this.sceneProg, 'buildings', mvp, timeSec);
      this.drawMeshSlot(gl, this.sceneProg, 'units', mvp, timeSec);
      this.drawMeshSlot(gl, this.sceneProg, 'effects', mvp, timeSec);
    }

    // === PASS 2: Full-Screen GPU ASCII Glyph Post-Processing ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);

    gl.useProgram(this.asciiProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uScene'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(gl.getUniformLocation(this.asciiProg, 'uAtlas'), 1);

    var cell = CELL_PRESETS[this.density] || CELL_PRESETS.STANDARD;
    gl.uniform2f(gl.getUniformLocation(this.asciiProg, 'uResolution'), this.width, this.height);
    gl.uniform2f(gl.getUniformLocation(this.asciiProg, 'uCellSize'), cell[0], cell[1]);
    gl.uniform1f(gl.getUniformLocation(this.asciiProg, 'uTime'), timeSec);
    gl.uniform1f(gl.getUniformLocation(this.asciiProg, 'uAccentMode'), this.accentMode ? 1.0 : 0.0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    var aQuad = gl.getAttribLocation(this.asciiProg, 'aQuad');
    gl.enableVertexAttribArray(aQuad);
    gl.vertexAttribPointer(aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // === PASS 3: Crisp 3D Vector Lines (Borders, Battleship Grid, Tactical Highlights, Trajectories) ===
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.lineProg);

    for (var o2 = 0; o2 < offsets.length; o2++) {
      var mvp2 = offsets[o2] === 0 ? vp : WW.Math3D.mat4Translate(vp, offsets[o2], 0, 0);
      if (this.showGrid) {
        this.drawLineSlot(gl, this.lineProg, 'grid', mvp2);
      }
      this.drawLineSlot(gl, this.lineProg, 'borders', mvp2);
      this.drawLineSlot(gl, this.lineProg, 'overlayLines', mvp2);
    }
  };

  WW.WebGLAsciiRenderer.prototype.screenToTile = function (clientX, clientY, state) {
    if (!state) return null;
    if (this.fallback2d) {
      return this.screenToTileFallback2D(clientX, clientY, state);
    }
    var rect = this.canvas.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    var ndcX = (x / rect.width) * 2 - 1;
    var ndcY = 1 - (y / rect.height) * 2;
    if (!this.lastInvVP) return null;

    var ray = WW.Math3D.unprojectRay(ndcX, ndcY, this.lastInvVP);
    if (!ray || Math.abs(ray.dir[1]) < 1e-4) return null;

    // 1. Check airborne aircraft plane (y ~ 1.75) for direct air-unit clicking
    var tAir = (1.75 - ray.origin[1]) / ray.dir[1];
    if (tAir > 0) {
      var ax = WW.wrapX(Math.floor(ray.origin[0] + ray.dir[0] * tAir));
      var az = Math.floor(ray.origin[2] + ray.dir[2] * tAir);
      if (WW.inBoundsY(az)) {
        var airU = WW.State.getUnitAt(state, ax, az, WW.DOMAIN.AIR);
        if (airU) return state.tiles[az * WW.GRID_W + ax];
      }
    }

    // 2. Check elevated building/capital spire plane (y ~ 0.95)
    var tBldg = (0.95 - ray.origin[1]) / ray.dir[1];
    if (tBldg > 0) {
      var bx = WW.wrapX(Math.floor(ray.origin[0] + ray.dir[0] * tBldg));
      var bz = Math.floor(ray.origin[2] + ray.dir[2] * tBldg);
      if (WW.inBoundsY(bz) && WW.State.getBuildingAt(state, bx, bz)) {
        return state.tiles[bz * WW.GRID_W + bx];
      }
    }

    // 3. Intersect with land plane y=0.45
    var tLand = (0.45 - ray.origin[1]) / ray.dir[1];
    if (tLand > 0) {
      var hx = ray.origin[0] + ray.dir[0] * tLand;
      var hz = ray.origin[2] + ray.dir[2] * tLand;
      var gy = Math.floor(hz);
      if (WW.inBoundsY(gy)) {
        var gx = WW.wrapX(Math.floor(hx));
        var cand = state.tiles[gy * WW.GRID_W + gx];
        if (cand && cand.isLand) return cand;
      }
    }

    // 4. Fallback to sea plane y=0.0
    var tSea = (0.0 - ray.origin[1]) / ray.dir[1];
    if (tSea > 0) {
      var sx = ray.origin[0] + ray.dir[0] * tSea;
      var sz = ray.origin[2] + ray.dir[2] * tSea;
      var gy2 = Math.floor(sz);
      if (WW.inBoundsY(gy2)) {
        return state.tiles[gy2 * WW.GRID_W + WW.wrapX(Math.floor(sx))];
      }
    }
    return null;
  };

  // Fallback Canvas2D ASCII Renderer if WebGL is disabled
  WW.WebGLAsciiRenderer.prototype.renderFallback2D = function (state, uiContext) {
    var ctx = this.ctx2d;
    var w = this.width, h = this.height;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    this.computeCameraMatrices();

    var scale = Math.max(8, Math.min(34, (h * 0.72) / (this.camera.distance * 0.65)));
    var cx = w * 0.5;
    var cy = h * 0.5;
    ctx.font = 'bold ' + Math.round(scale * 0.65) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var y = 0; y < WW.GRID_H; y++) {
      for (var x = 0; x < WW.GRID_W; x++) {
        var dx = WW.wrappedSignedDx(this.camera.targetX, x + 0.5);
        var dz = (y + 0.5) - this.camera.targetZ;
        var sx = cx + dx * scale;
        var sy = cy + dz * scale;
        if (sx < -scale || sx > w + scale || sy < -scale || sy > h + scale) continue;

        var t = state.tiles[y * WW.GRID_W + x];
        if (this.showGrid) {
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.strokeRect(sx - scale * 0.5, sy - scale * 0.5, scale, scale);
        }
        if (t.isLand) {
          ctx.fillStyle = t.owner === state.playerNationId ? '#FFFFFF' : '#AAAAAA';
          ctx.fillText(t.terrain === WW.TERRAIN.MOUNTAIN ? '^' : '#', sx, sy);
        } else {
          ctx.fillStyle = '#333333';
          ctx.fillText('~', sx, sy);
        }
      }
    }
  };

  WW.WebGLAsciiRenderer.prototype.screenToTileFallback2D = function (clientX, clientY, state) {
    var rect = this.canvas.getBoundingClientRect();
    var scale = Math.max(8, Math.min(34, (this.height * 0.72) / (this.camera.distance * 0.65)));
    var gx = WW.wrapX(Math.floor(this.camera.targetX + ((clientX - rect.left) - this.width * 0.5) / scale));
    var gy = Math.floor(this.camera.targetZ + ((clientY - rect.top) - this.height * 0.5) / scale);
    if (!WW.inBoundsY(gy)) return null;
    return state.tiles[gy * WW.GRID_W + gx];
  };
})(window.WW = window.WW || {});
