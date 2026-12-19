/* Parts Unlimited: a small WebGL viewer that "prints" the visitor's own part, layer by layer.
   Loaded only after someone picks a 3D file. No dependencies. */
(function () {
'use strict';

var VS = [
  'attribute vec3 p;',
  'uniform mat4 uMVP, uMV;',
  'uniform float uZ0, uZS;',
  'varying vec3 vV; varying float vZ; varying vec2 vXY;',
  'void main(){',
  '  vec4 w = vec4(p, 1.0);',
  '  vV = (uMV * w).xyz;',
  '  vZ = (p.z - uZ0) * uZS;',
  '  vXY = p.xy;',
  '  gl_Position = uMVP * w;',
  '}'
].join('\n');

var FS = [
  '#extension GL_OES_standard_derivatives : enable',
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform float uCut, uHot, uGlow, uOpen, uLayers, uMode, uGrid, uPlate;',
  'uniform vec3 uUp;',
  'varying vec3 vV; varying float vZ; varying vec2 vXY;',
  'void main(){',
  '  if (uMode > 0.5) {',                                   // build plate with a millimetre grid
  '    vec2 q = vXY / uGrid;',
  '    vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-5));',
  '    float line = 1.0 - min(min(g.x, g.y), 1.0);',
  '    float edge = 1.0 - smoothstep(0.78, 1.0, length(vXY) / uPlate);',
  '    vec3 c = mix(vec3(0.118, 0.130, 0.145), vec3(0.265, 0.290, 0.320), line);',
  '    gl_FragColor = vec4(c, edge);',
  '    return;',
  '  }',
  '  if (vZ > uCut) discard;',                              // not printed yet
  '  vec3 col;',
  '  if (!gl_FrontFacing && uOpen > 0.5) {',                // looking into the open top: fresh infill
  '    float h = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) / 7.0));',
  '    col = mix(vec3(0.80, 0.27, 0.08), vec3(1.0, 0.46, 0.18), h);',
  '  } else {',
  '    vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));',     // flat shading without stored normals
  '    float d = max(dot(n, normalize(vec3(-0.38, 0.52, 0.76))), 0.0);',
  '    float f = vZ * uLayers - 0.25, w = max(fwidth(f), 1e-4);',
  '    float off = max(smoothstep(0.25, 0.6, w), smoothstep(0.9, 0.98, abs(dot(n, uUp))));',   // no layer lines where they would be too dense, or on flat tops
  '    float lines = mix(0.90, 1.0, max(smoothstep(0.5 - w, 0.5 + w, fract(f)), off));',
  '    vec3 base = mix(vec3(0.17, 0.185, 0.20), vec3(0.80, 0.82, 0.84), d) * lines;',
  '    float hot = uGlow * smoothstep(uHot - 0.07, uHot, vZ);',
  '    col = mix(base, vec3(1.0, 0.37, 0.12), hot);',
  '  }',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');

function persp(fov, asp, n, f) {
  var t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
  o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
  return o;
}
function lookAt(e) {                                         // looks at the origin, Z is up
  var l = Math.hypot(e[0], e[1], e[2]), f = [-e[0] / l, -e[1] / l, -e[2] / l];
  var s = [f[1], -f[0], 0], sl = Math.hypot(s[0], s[1]) || 1;
  s[0] /= sl; s[1] /= sl;
  var u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
  var d = function (a) { return a[0] * e[0] + a[1] * e[1] + a[2] * e[2]; };
  return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -d(s), -d(u), d(f), 1]);
}
function mul(a, b) {
  var o = new Float32Array(16);
  for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

window.unltdViewer = function (canvas) {
  var gl = null;
  try { gl = canvas.getContext('webgl', { alpha: false, antialias: true }) || canvas.getContext('experimental-webgl', { alpha: false, antialias: true }); } catch (e) {}
  if (!gl || !gl.getExtension('OES_standard_derivatives')) return null;

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  try {
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { return null; }
  gl.useProgram(prog);
  var U = {};
  ['uMVP', 'uMV', 'uZ0', 'uZS', 'uCut', 'uHot', 'uGlow', 'uOpen', 'uLayers', 'uMode', 'uGrid', 'uPlate', 'uUp'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  gl.enableVertexAttribArray(0);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.094, 0.106, 0.122, 1);

  var meshBuf = gl.createBuffer(), plateBuf = gl.createBuffer();
  var count = 0, size = [1, 1, 1], radius = 1, plate = 1, grid = 10;
  var yaw = -0.9, pitch = 0.5, spin = true, dragging = false, reduce = false;
  var cut = 2, glow = 0, t0 = 0, last = 0, raf = 0, onScreen = true, lost = false, dirty = true;
  var PRINT_MS = 3600, COOL_MS = 700;

  function fit() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  }

  function draw() {
    if (lost || !count) return;
    fit();
    var asp = canvas.width / canvas.height, fov = 0.56, tf = Math.tan(fov / 2);
    // frame the part for the current tilt: it turns around its vertical axis, so only its radius and height matter
    var cp = Math.cos(pitch), sp = Math.sin(Math.abs(pitch)), rxy = Math.hypot(size[0], size[1]) / 2, hz = size[2] / 2;
    var dist = Math.max((hz * cp + rxy * sp) / tf, rxy / (tf * asp)) * 1.1 + (rxy * cp + hz * sp) * 0.6;
    var eye = [dist * cp * Math.cos(yaw), dist * cp * Math.sin(yaw), dist * Math.sin(pitch)];
    var mv = lookAt(eye), mvp = mul(persp(fov, asp, Math.max(dist - radius * 1.2, dist * 0.02), dist + plate * 3), mv);
    gl.uniformMatrix4fv(U.uMVP, false, mvp);
    gl.uniformMatrix4fv(U.uMV, false, mv);
    gl.uniform3f(U.uUp, mv[8], mv[9], mv[10]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.uniform1f(U.uMode, 1);                                // plate, blended into the background at its rim
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, plateBuf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); gl.disable(gl.BLEND);

    gl.uniform1f(U.uMode, 0);
    gl.uniform1f(U.uCut, cut);
    gl.uniform1f(U.uHot, Math.min(cut, 1));
    gl.uniform1f(U.uGlow, glow);
    gl.uniform1f(U.uOpen, cut < 1 ? 1 : 0);
    gl.uniform1f(U.uLayers, Math.max(12, Math.min(90, canvas.clientHeight * (size[2] / (2 * radius)) / 4)));
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function tick(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var busy = false;
    if (t0) {
      var e = now - t0;
      if (e < PRINT_MS) { cut = e / PRINT_MS; glow = 1; busy = true; }
      else if (e < PRINT_MS + COOL_MS) { cut = 2; glow = 1 - (e - PRINT_MS) / COOL_MS; busy = true; }
      else { cut = 2; glow = 0; t0 = 0; canvas.setAttribute('data-state', 'done'); }
      dirty = true;
    }
    if (spin && !dragging && !reduce) { yaw += dt * 0.32; busy = true; dirty = true; }
    if (dirty) { draw(); dirty = false; }
    if ((busy || dragging) && onScreen && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function kick() { dirty = true; if (!raf && count && !lost) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  canvas.addEventListener('pointerdown', function (e) {
    dragging = true; spin = false;
    var x = e.clientX, y = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    function move(ev) {
      yaw -= (ev.clientX - x) * 0.011; pitch = Math.max(-0.15, Math.min(1.45, pitch + (ev.clientY - y) * 0.011));
      x = ev.clientX; y = ev.clientY; kick();
    }
    function up() {
      dragging = false;
      canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    }
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    kick();
  });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; canvas.setAttribute('data-state', 'lost'); });
  if (window.ResizeObserver) new ResizeObserver(kick).observe(canvas);
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; if (onScreen) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

  function start() {
    if (reduce) { cut = 2; glow = 0; t0 = 0; canvas.setAttribute('data-state', 'done'); }
    else { cut = 0; glow = 1; t0 = performance.now(); canvas.setAttribute('data-state', 'printing'); }
    kick();
  }

  return {
    // pos: triangle soup in millimetres (x, y, z per corner). It is recentred in place.
    show: function (pos, lo, hi, opts) {
      if (lost) return false;
      reduce = !!(opts && opts.reduce);
      var c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
      for (var i = 0; i < pos.length; i += 3) { pos[i] -= c[0]; pos[i + 1] -= c[1]; pos[i + 2] -= c[2]; }
      size = [hi[0] - lo[0], hi[1] - lo[1], Math.max(hi[2] - lo[2], 1e-6)];
      radius = Math.max(Math.hypot(size[0], size[1], size[2]) / 2, 1e-6);
      plate = Math.max(size[0], size[1], size[2] * 0.6) * 1.15 + radius * 0.25;
      grid = Math.pow(10, Math.round(Math.log(radius * 2 / 8) / Math.LN10));
      count = pos.length / 3;
      gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
      var z = -size[2] / 2 - size[2] * 0.002;
      gl.bindBuffer(gl.ARRAY_BUFFER, plateBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-plate, -plate, z, plate, -plate, z, -plate, plate, z, plate, plate, z]), gl.STATIC_DRAW);
      gl.uniform1f(U.uZ0, -size[2] / 2); gl.uniform1f(U.uZS, 1 / size[2]);
      gl.uniform1f(U.uGrid, grid); gl.uniform1f(U.uPlate, plate);
      yaw = -0.9; pitch = 0.5; spin = true;
      start();
      return gl.getError() === gl.NO_ERROR;
    },
    replay: function () { if (count && !lost) start(); },
    clear: function () {
      count = 0; t0 = 0;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (lost) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
      gl.bufferData(gl.ARRAY_BUFFER, 1, gl.STATIC_DRAW);
      canvas.removeAttribute('data-state');
    }
  };
};
})();
