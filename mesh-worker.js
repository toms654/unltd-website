/* Parts Unlimited: reads STL and OBJ files and measures them.
   Runs as a Web Worker so a large file never freezes the page. Also works as a plain script (self.unltdMesh). */
(function (G) {
'use strict';
var MAX_TRIS = 6e6;

function Grow(n) { this.a = new Float32Array(n || 65536); this.n = 0; }
Grow.prototype.push3 = function (x, y, z) {
  if (this.n + 3 > this.a.length) { var b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
  this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z;
};
Grow.prototype.done = function () { return this.a.slice(0, this.n - this.n % 9); };

function startsWithSolid(u8) {
  var i = 0;
  if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) i = 3;
  while (i < u8.length && i < 64 && u8[i] <= 32) i++;
  var s = '';
  for (var j = 0; j < 5; j++) s += String.fromCharCode(u8[i + j] || 0);
  return s.toLowerCase() === 'solid';
}

function stlBinary(dv, count) {
  if (count > MAX_TRIS) return null;
  var out = new Float32Array(count * 9), o = 0;
  for (var i = 0, p = 84; i < count; i++, p += 50)
    for (var j = 12; j < 48; j += 4) out[o++] = dv.getFloat32(p + j, true);
  return out;
}

function stlAscii(buf) {
  var text = new TextDecoder().decode(buf), g = new Grow();
  var re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, m;
  while ((m = re.exec(text))) g.push3(+m[1], +m[2], +m[3]);
  return g.done();
}

function readSTL(buf) {
  var n = buf.byteLength, u8 = new Uint8Array(buf), ascii = startsWithSolid(u8);
  if (n >= 84) {
    var dv = new DataView(buf), count = dv.getUint32(80, true), need = 84 + count * 50;
    if (count > 0 && need === n) return stlBinary(dv, count);           // exact size match: certainly binary
    if (ascii) { var t = stlAscii(buf); if (t.length >= 9) return t; }
    if (count > 0 && need <= n) return stlBinary(dv, count);            // binary with trailing bytes
    return null;
  }
  return ascii ? stlAscii(buf) : null;
}

function readOBJ(buf) {
  var text = new TextDecoder().decode(buf), vs = [], g = new Grow();
  var pos = 0, len = text.length;
  while (pos < len) {
    var end = text.indexOf('\n', pos);
    if (end < 0) end = len;
    var c0 = text.charCodeAt(pos), c1 = text.charCodeAt(pos + 1);
    if (c0 === 118 && (c1 === 32 || c1 === 9)) {                         // "v x y z"
      var p = text.slice(pos + 2, end).trim().split(/\s+/);
      vs.push(+p[0], +p[1], +p[2]);
    } else if (c0 === 102 && (c1 === 32 || c1 === 9)) {                  // "f a b c ..." (fan triangulated)
      var f = text.slice(pos + 2, end).trim().split(/\s+/), nv = vs.length / 3, idx = [];
      for (var i = 0; i < f.length; i++) {
        var k = parseInt(f[i], 10);
        if (k !== k) continue;
        k = k < 0 ? nv + k : k - 1;
        if (k < 0 || k >= nv) return null;
        idx.push(k * 3);
      }
      for (var j = 1; j + 1 < idx.length; j++) {
        g.push3(vs[idx[0]], vs[idx[0] + 1], vs[idx[0] + 2]);
        g.push3(vs[idx[j]], vs[idx[j] + 1], vs[idx[j] + 2]);
        g.push3(vs[idx[j + 1]], vs[idx[j + 1] + 1], vs[idx[j + 1] + 2]);
      }
      if (g.n > MAX_TRIS * 9) return null;
    }
    pos = end + 1;
  }
  return g.done();
}

function measure(pos) {
  var n = pos.length, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], i, a;
  for (i = 0; i < n; i++) {
    var v = pos[i];
    if (!(v > -1e9 && v < 1e9)) return { ok: false };                    // also catches NaN
    a = i % 3;
    if (v < lo[a]) lo[a] = v;
    if (v > hi[a]) hi[a] = v;
  }
  var cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, cz = (lo[2] + hi[2]) / 2, vol = 0;
  for (i = 0; i < n; i += 9) {                                           // signed volume around the centre
    var ax = pos[i] - cx, ay = pos[i + 1] - cy, az = pos[i + 2] - cz,
        bx = pos[i + 3] - cx, by = pos[i + 4] - cy, bz = pos[i + 5] - cz,
        ex = pos[i + 6] - cx, ey = pos[i + 7] - cy, ez = pos[i + 8] - cz;
    vol += ax * (by * ez - bz * ey) + ay * (bz * ex - bx * ez) + az * (bx * ey - by * ex);
  }
  vol = Math.abs(vol) / 6;
  var box = (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]);
  if (!(vol > 0) || vol > box * 1.001) vol = 0;                          // open or broken mesh: volume unknown
  return { ok: true, pos: pos, tris: n / 9, min: lo, max: hi, volume: vol };
}

function parse(buf, ext) {
  var tri = ext === 'obj' ? readOBJ(buf) : readSTL(buf);
  if (!tri || tri.length < 9) return { ok: false };
  return measure(tri);
}

if (typeof WorkerGlobalScope !== 'undefined' && G instanceof WorkerGlobalScope) {
  G.onmessage = function (e) {
    var r;
    try { r = parse(e.data.buf, e.data.ext); } catch (err) { r = { ok: false }; }
    G.postMessage(r, r.ok ? [r.pos.buffer] : []);
  };
} else {
  G.unltdMesh = { parse: parse };
}
})(self);
