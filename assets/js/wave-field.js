/*
 * WaveField: hero background for connieqinyang.com
 *
 * A free particle obeys the time-dependent Schrödinger equation
 *     iℏ ∂ψ/∂t = −(ℏ²/2m) ∇²ψ
 * whose general solution is a Fourier superposition of plane waves
 *     ψ(r,t) = Σⱼ Aⱼ exp(i(kⱼ·r − ωⱼt + φⱼ)),   ωⱼ = ℏ|kⱼ|²/2m.
 * Units are nondimensionalized (ℏ = m = 1), so ωⱼ = |kⱼ|²/2: short waves travel
 * faster than long ones (phase velocity |k|/2), which is what makes the surface
 * disperse instead of simply scrolling.
 *
 * Each plane wave is evaluated per vertex on the GPU. Re ψ is the surface height,
 * Im ψ is drawn as a faint second layer, and |ψ|² modulates line brightness.
 * The only non-physical term is a slowly varying spatial window that keeps the
 * left side calm for the headline and lets complexity build toward the right
 * (a composition choice, applied as an envelope on top of the solution).
 *
 * Usage: const wf = WaveField.mount(canvas, {theme:'dark'}); wf.setTheme('light'); wf.destroy();
 * No dependencies: raw WebGL 1 + GLSL ES 1.0, with a 2D-canvas static fallback.
 */
(function (global) {
  'use strict';

  // plane waves: [kx, kz, amplitude, phase] and the window ramp [start, end] in screen u ∈ [-1, 1]
  var WAVES = [
    [0.75, 0.12, 1.00, 0.0], [-0.95, 0.45, 0.70, 1.7], [1.25, -0.60, 0.55, 3.1], [1.70, 0.95, 0.40, 0.6],
    [-1.45, -0.85, 0.38, 4.4], [2.30, 0.35, 0.24, 2.2], [0.55, 1.35, 0.32, 5.0], [-1.10, 1.20, 0.28, 0.9]
  ];
  var WIN = [[-1.2, 0.3], [-0.9, 0.5], [-0.6, 0.7], [-0.3, 0.9], [-0.1, 1.0], [0.2, 1.1], [0.0, 0.9], [0.1, 1.0]];
  var N = WAVES.length;
  var LX = 13.0, LZ = 2.4;          // physical half-extent of the strip (nondimensional)
  var TIME_SCALE = 0.22;            // seconds → nondimensional time; keeps the motion slow
  var LEVELS = [                    // mesh resolution tiers: rows along x, columns across depth
    { rows: 22, cols: 80, sx: 170, sz: 18 },
    { rows: 30, cols: 110, sx: 260, sz: 24 },
    { rows: 38, cols: 140, sx: 360, sz: 30 }
  ];
  var THEMES = {
    dark: { line: [0.835, 0.871, 0.918], deep: [0.514, 0.580, 0.675], alpha: 0.46, ghost: 0.13, additive: true },
    light: { line: [0.098, 0.118, 0.149], deep: [0.514, 0.580, 0.675], alpha: 0.42, ghost: 0.10, additive: false }
  };

  var VERT = [
    'precision highp float;',
    'attribute vec2 aUV;',
    'uniform mat4 uMVP;',
    'uniform vec2 uHalf;',
    'uniform float uT, uAmp, uLayer, uCenterY;',
    'uniform vec4 uK[' + N + '];',
    'uniform vec2 uW[' + N + '];',
    'varying float vI, vFog, vU;',
    'void main(){',
    '  float u = aUV.x, v = aUV.y;',
    '  vec2 r = vec2(u * ' + LX.toFixed(2) + ', v * ' + LZ.toFixed(2) + ');',
    '  float re = 0.0, im = 0.0;',
    '  for (int j = 0; j < ' + N + '; j++) {',
    '    vec2 k = uK[j].xy;',
    '    float w = 0.5 * dot(k, k);',                       // ω = |k|²/2  (ℏ = m = 1)
    '    float ph = dot(k, r) - w * uT + uK[j].w;',
    '    float a = uK[j].z * smoothstep(uW[j].x, uW[j].y, u);',
    '    re += a * cos(ph); im += a * sin(ph);',
    '  }',
    '  float env = pow(smoothstep(-0.85, 0.7, u), 1.3);',
    '  float h = mix(re, im, uLayer);',
    '  vec3 p = vec3(u * uHalf.x, env * uAmp * h, v * uHalf.y);',
    '  float rho = (re * re + im * im) * env;',            // |ψ|², windowed
    '  vI = clamp(0.45 + 0.22 * rho, 0.0, 1.6);',
    '  vFog = mix(0.35, 1.0, 0.5 + 0.5 * v);',
    '  vU = u;',
    '  gl_Position = uMVP * vec4(p, 1.0);',
    '  gl_Position.y += uCenterY * gl_Position.w;',
    '}'
  ].join('\n');

  var FRAG = [
    'precision mediump float;',
    'uniform vec3 uLine, uDeep;',
    'uniform float uAlpha;',
    'varying float vI, vFog, vU;',
    'void main(){',
    '  float a = uAlpha * vI * vFog * mix(0.16, 1.0, smoothstep(-0.9, 0.25, vU));',
    '  vec3 c = mix(uDeep, uLine, clamp(vI * vFog, 0.0, 1.0));',
    '  gl_FragColor = vec4(c, a);',
    '}'
  ].join('\n');

  /* ---------- small matrix helpers (column-major, as GL expects) ---------- */
  function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function lookAt(e, t) {
    var z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  }
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
    }
    return o;
  }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function smooth(e0, e1, x) { var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

  /* ---------- camera: shared by the GPU path and the fallback ---------- */
  var FOV = 28 * Math.PI / 180, DIST = 2.7;
  function camera(aspect, px, py) {
    var halfX = DIST * Math.tan(FOV / 2) * Math.max(aspect, 0.6) * 1.12;
    var eye = [px * 0.22, 0.15 + py * 0.06, DIST], target = [px * 0.07, 0, 0];
    return { mvp: mul(perspective(FOV, aspect, 0.1, 20), lookAt(eye, target)), half: [halfX, 0.5] };
  }
  function layout(w, h) {                       // band height and amplitude per breakpoint
    var narrow = w < 760;
    // phones: the band runs just under the nav, behind the name (about 200px down), a little fainter so the text stays crisp
    if (narrow) return { centerY: 1 - 2 * Math.min(205, h * 0.3) / h, amp: 0.05, fade: 0.72 };
    return { centerY: -0.13, amp: 0.125, fade: 1 };
  }

  /* ---------- mesh: line segments along x (rows) and across depth (columns) ---------- */
  function buildMesh(L) {
    var out = [], i, j, u, v;
    for (i = 0; i < L.rows; i++) {
      v = -1 + 2 * i / (L.rows - 1);
      for (j = 0; j < L.sx - 1; j++) out.push(-1 + 2 * j / (L.sx - 1), v, -1 + 2 * (j + 1) / (L.sx - 1), v);
    }
    for (i = 0; i < L.cols; i++) {
      u = -1 + 2 * i / (L.cols - 1);
      for (j = 0; j < L.sz - 1; j++) out.push(u, -1 + 2 * j / (L.sz - 1), u, -1 + 2 * (j + 1) / (L.sz - 1));
    }
    return new Float32Array(out);
  }

  function mount(canvas, opts) {
    opts = opts || {};
    var theme = THEMES[opts.theme] ? opts.theme : 'dark';
    var reduce = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var host = opts.observe || canvas.parentElement;
    var mobile = global.matchMedia && matchMedia('(pointer: coarse)').matches;
    var dprCap = mobile ? 1.5 : 2, dpr = Math.min(global.devicePixelRatio || 1, dprCap);
    var level = mobile ? 1 : 2;
    var gl = null, prog, buf, count = 0, loc = {}, raf = 0, visible = true, destroyed = false;
    var t0 = performance.now(), last = t0, tSim = 37.0;   // start mid-evolution, not at a symmetric t = 0
    var px = 0, py = 0, tx = 0, ty = 0, frames = 0, acc = 0;
    var listeners = [];
    function on(el, ev, fn, o) { el.addEventListener(ev, fn, o); listeners.push([el, ev, fn, o]); }

    function size() {
      var r = canvas.getBoundingClientRect(), w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      return r;
    }

    /* ---------- WebGL path ---------- */
    function initGL() {
      gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }) ||
           canvas.getContext('experimental-webgl', { antialias: true, alpha: true });
      if (!gl) return false;
      var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return false;
      prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      gl.deleteShader(vs); gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      ['uMVP', 'uHalf', 'uT', 'uAmp', 'uLayer', 'uCenterY', 'uK', 'uW', 'uLine', 'uDeep', 'uAlpha'].forEach(function (n) {
        loc[n] = gl.getUniformLocation(prog, n);
      });
      loc.aUV = gl.getAttribLocation(prog, 'aUV');
      gl.uniform4fv(loc.uK, new Float32Array([].concat.apply([], WAVES)));
      gl.uniform2fv(loc.uW, new Float32Array([].concat.apply([], WIN)));
      buf = gl.createBuffer();
      upload();
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      return true;
    }
    function compile(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
      return s;
    }
    function upload() {
      var data = buildMesh(LEVELS[level]); count = data.length / 2;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc.aUV); gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 0, 0);
    }
    function draw() {
      var r = size(), cam = camera(r.width / r.height, px, py), lay = layout(r.width, r.height), th = THEMES[theme];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (th.additive) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(loc.uMVP, false, new Float32Array(cam.mvp));
      gl.uniform2f(loc.uHalf, cam.half[0], cam.half[1]);
      gl.uniform1f(loc.uT, tSim);
      gl.uniform1f(loc.uCenterY, lay.centerY);
      gl.uniform3fv(loc.uLine, th.line); gl.uniform3fv(loc.uDeep, th.deep);
      // hairlines get dimmer per CSS pixel as DPR rises; compensate so the look is stable across screens
      var k = Math.sqrt(dpr);
      // ghost layer: Im ψ, slightly taller and very faint, drawn first so Re ψ sits on top
      gl.uniform1f(loc.uLayer, 1); gl.uniform1f(loc.uAmp, lay.amp * 1.25); gl.uniform1f(loc.uAlpha, th.ghost * k * lay.fade);
      gl.drawArrays(gl.LINES, 0, count);
      gl.uniform1f(loc.uLayer, 0); gl.uniform1f(loc.uAmp, lay.amp); gl.uniform1f(loc.uAlpha, th.alpha * k * lay.fade);
      gl.drawArrays(gl.LINES, 0, count);
    }

    /* ---------- loop: slow time, damped parallax, adaptive quality ---------- */
    function frame(now) {
      raf = 0;
      if (destroyed || !visible) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      tSim += dt * TIME_SCALE;
      var ease = 1 - Math.exp(-dt / 1.1);           // first-order lag: the camera drifts toward the cursor, never snaps
      px += (tx - px) * ease; py += (ty - py) * ease;
      draw();
      adapt(dt);
      raf = requestAnimationFrame(frame);
    }
    function adapt(dt) {
      frames++; acc += dt;
      if (frames < 90) return;
      var avg = acc / frames; frames = 0; acc = 0;
      if (avg > 0.024) {                            // under ~42 fps: shed pixels first, then geometry
        if (dpr > 1) { dpr = Math.max(1, dpr - 0.5); }
        else if (level > 0) { level--; upload(); }
      }
    }
    function start() { if (!raf && !reduce && visible && !destroyed && gl) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    /* ---------- static fallback: same math on the CPU, one frame on a 2D canvas ---------- */
    function fallback() {
      var ctx = canvas.getContext('2d'); if (!ctx) return;
      var r = size(), cam = camera(r.width / r.height, 0, 0), lay = layout(r.width, r.height), th = THEMES[theme], m = cam.mvp;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;
      var rows = 30, sx = 220;
      for (var i = 0; i < rows; i++) {
        var v = -1 + 2 * i / (rows - 1);
        ctx.beginPath();
        for (var j = 0; j < sx; j++) {
          var u = -1 + 2 * j / (sx - 1), X = u * LX, Z = v * LZ, re = 0;
          for (var q = 0; q < N; q++) {
            var w = WAVES[q], ph = w[0] * X + w[1] * Z - 0.5 * (w[0] * w[0] + w[1] * w[1]) * tSim + w[3];
            re += w[2] * smooth(WIN[q][0], WIN[q][1], u) * Math.cos(ph);
          }
          var p = [u * cam.half[0], Math.pow(smooth(-0.85, 0.7, u), 1.3) * lay.amp * re, v * cam.half[1], 1];
          var cx = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], cy = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], cw = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
          var sxp = (cx / cw * 0.5 + 0.5) * canvas.width, syp = (1 - (cy / cw + lay.centerY) * 0.5 - 0.5) * canvas.height;
          j ? ctx.lineTo(sxp, syp) : ctx.moveTo(sxp, syp);
        }
        var c = th.line.map(function (x) { return Math.round(x * 255); });
        ctx.strokeStyle = 'rgba(' + c.join(',') + ',' + (0.12 + 0.25 * (0.5 + 0.5 * v)).toFixed(3) + ')';
        ctx.stroke();
      }
    }

    /* ---------- wiring ---------- */
    var ok = false;
    try { ok = initGL(); } catch (e) { ok = false; }
    if (!ok) { gl = null; fallback(); }
    else { draw(); start(); }

    if (!reduce) {
      on(global, 'pointermove', function (e) {
        tx = (e.clientX / global.innerWidth) * 2 - 1;
        ty = (e.clientY / global.innerHeight) * 2 - 1;
      }, { passive: true });
      on(document.documentElement, 'pointerleave', function () { tx = 0; ty = 0; });
    }
    on(global, 'resize', function () { if (gl) { if (!raf) draw(); } else fallback(); });
    on(document, 'visibilitychange', function () { if (document.hidden) stop(); else start(); });
    on(canvas, 'webglcontextlost', function (e) { e.preventDefault(); stop(); });
    on(canvas, 'webglcontextrestored', function () { if (initGL()) { draw(); start(); } });
    var io = null;
    if ('IntersectionObserver' in global && host) {
      io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? start() : stop(); }, { threshold: 0 });
      io.observe(host);
    }

    return {
      setTheme: function (t) { if (THEMES[t]) { theme = t; if (gl) { if (!raf) draw(); } else fallback(); } },
      destroy: function () {
        destroyed = true; stop();
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); listeners = [];
        if (io) io.disconnect();
        if (gl) {
          gl.deleteBuffer(buf); gl.deleteProgram(prog);
          var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
          gl = null;
        }
      }
    };
  }

  global.WaveField = { mount: mount };
})(window);
