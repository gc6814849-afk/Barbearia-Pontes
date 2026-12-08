/* Gerador de QR Code (modo byte, correção M, versões 1 a 10). Extraído de c.js. */
var QR = (function () {
  var EXP = [], LOG = [];
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function mul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function rs(data, n) {
    var g = [1];
    for (var i = 0; i < n; i++) { var ng = new Array(g.length + 1).fill(0); for (var j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; }
    var r = new Array(n).fill(0);
    data.forEach(function (b) { var f = b ^ r[0]; r.shift(); r.push(0); for (var k = 0; k < n; k++) r[k] ^= mul(g[k + 1], f); });
    return r;
  }
  // [ec por bloco, [qtd blocos, dados por bloco]...] — nível M
  var BL = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  var AL = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  function cap(v) { var b = BL[v], t = 0; for (var i = 1; i < b.length; i++) t += b[i][0] * b[i][1]; return t; }
  function bits(n, d) { var t = n << 10; while (dig(t) - dig(0x537) >= 0) t ^= 0x537 << (dig(t) - dig(0x537)); return ((n << 10) | t) ^ 0x5412; }
  function vbits(v) { var t = v << 12; while (dig(t) - dig(0x1f25) >= 0) t ^= 0x1f25 << (dig(t) - dig(0x1f25)); return (v << 12) | t; }
  function dig(x) { var n = 0; while (x) { n++; x >>>= 1; } return n; }
  function maskF(m, i, j) { switch (m) { case 0: return (i + j) % 2 === 0; case 1: return i % 2 === 0; case 2: return j % 3 === 0; case 3: return (i + j) % 3 === 0; case 4: return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0; case 5: return (i * j) % 2 + (i * j) % 3 === 0; case 6: return ((i * j) % 2 + (i * j) % 3) % 2 === 0; default: return ((i * j) % 3 + (i + j) % 2) % 2 === 0; } }
  function make(text) {
    var bytes = Array.from(new TextEncoder().encode(text)), v = 1;
    while (v <= 10 && (4 + (v < 10 ? 8 : 16) + bytes.length * 8) > cap(v) * 8) v++;
    if (v > 10) return null;
    var bb = [], put = function (val, len) { for (var i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var tot = cap(v) * 8; for (var i = 0; i < 4 && bb.length < tot; i++) bb.push(0); while (bb.length % 8) bb.push(0);
    var data = []; for (i = 0; i < bb.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bb[i + j]; data.push(x); }
    for (var p = 0; data.length < cap(v); p++) data.push(p % 2 ? 0x11 : 0xEC);
    var B = BL[v], ecn = B[0], blocks = [], ecs = [], off = 0;
    for (i = 1; i < B.length; i++) for (j = 0; j < B[i][0]; j++) { var d = data.slice(off, off + B[i][1]); off += B[i][1]; blocks.push(d); ecs.push(rs(d, ecn)); }
    var fin = [], mx = Math.max.apply(null, blocks.map(function (b) { return b.length; }));
    for (i = 0; i < mx; i++) blocks.forEach(function (b) { if (i < b.length) fin.push(b[i]); });
    for (i = 0; i < ecn; i++) ecs.forEach(function (e) { fin.push(e[i]); });
    var N = v * 4 + 17, best = null, bestP = Infinity;
    for (var m = 0; m < 8; m++) { var M = build(v, N, fin, m), pen = penalty(M, N); if (pen < bestP) { bestP = pen; best = M; } }
    return {n: N, m: best};
  }
  function build(v, N, fin, mask) {
    var M = []; for (var r = 0; r < N; r++) M.push(new Array(N).fill(null));
    function finder(r0, c0) { for (var r = -1; r <= 7; r++) for (var c = -1; c <= 7; c++) { var rr = r0 + r, cc = c0 + c; if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue; M[rr][cc] = (r >= 0 && r <= 6 && (c === 0 || c === 6)) || (c >= 0 && c <= 6 && (r === 0 || r === 6)) || (r >= 2 && r <= 4 && c >= 2 && c <= 4); } }
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    var al = AL[v]; al.forEach(function (r0) { al.forEach(function (c0) { if (M[r0][c0] !== null) return; for (var r = -2; r <= 2; r++) for (var c = -2; c <= 2; c++) M[r0 + r][c0 + c] = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0); }); });
    for (var i = 8; i < N - 8; i++) { if (M[i][6] === null) M[i][6] = i % 2 === 0; if (M[6][i] === null) M[6][i] = i % 2 === 0; }
    var fb = bits((0 << 3) | mask);
    for (i = 0; i < 15; i++) {
      var on = ((fb >> i) & 1) === 1;
      if (i < 6) M[i][8] = on; else if (i < 8) M[i + 1][8] = on; else M[N - 15 + i][8] = on;
      if (i < 8) M[8][N - i - 1] = on; else if (i < 9) M[8][15 - i - 1 + 1] = on; else M[8][15 - i - 1] = on;
    }
    M[N - 8][8] = true;
    if (v >= 7) { var vb = vbits(v); for (i = 0; i < 18; i++) { var o = ((vb >> i) & 1) === 1; M[Math.floor(i / 3)][i % 3 + N - 11] = o; M[i % 3 + N - 11][Math.floor(i / 3)] = o; } }
    var inc = -1, row = N - 1, bi = 7, by = 0;
    for (var col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (var c = 0; c < 2; c++) {
          if (M[row][col - c] === null) {
            var dark = by < fin.length ? ((fin[by] >>> bi) & 1) === 1 : false;
            if (maskF(mask, row, col - c)) dark = !dark;
            M[row][col - c] = dark; bi--; if (bi === -1) { by++; bi = 7; }
          }
        }
        row += inc; if (row < 0 || row >= N) { row -= inc; inc = -inc; break; }
      }
    }
    return M;
  }
  function penalty(M, N) {
    var p = 0, r, c, k, dark = 0;
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      if (M[r][c]) dark++;
      if (r < N - 1 && c < N - 1) { var s = M[r][c]; if (s === M[r + 1][c] && s === M[r][c + 1] && s === M[r + 1][c + 1]) p += 3; }
    }
    for (var dir = 0; dir < 2; dir++) for (r = 0; r < N; r++) {
      var run = 1;
      for (c = 1; c < N; c++) { var a = dir ? M[c][r] : M[r][c], b = dir ? M[c - 1][r] : M[r][c - 1]; if (a === b) { run++; if (c === N - 1 && run >= 5) p += 3 + run - 5; } else { if (run >= 5) p += 3 + run - 5; run = 1; } }
      for (c = 0; c < N - 10; c++) {
        var seq = []; for (k = 0; k < 11; k++) seq.push(dir ? M[c + k][r] : M[r][c + k]);
        var s1 = seq.join(), A = [true, false, true, true, true, false, true, false, false, false, false].join(), Bq = [false, false, false, false, true, false, true, true, true, false, true].join();
        if (s1 === A || s1 === Bq) p += 40;
      }
    }
    p += Math.floor(Math.abs(dark * 100 / (N * N) - 50) / 5) * 10;
    return p;
  }
  function svg(text) {
    var q = make(text); if (!q) return "";
    var d = "", Q = 4;
    for (var r = 0; r < q.n; r++) for (var c = 0; c < q.n; c++) if (q.m[r][c]) d += "M" + (c + Q) + " " + (r + Q) + "h1v1h-1z";
    var s = q.n + Q * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + s + " " + s + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#0E1013"/></svg>';
  }
  return {svg: svg};
})();
window.serranaQR = QR;
