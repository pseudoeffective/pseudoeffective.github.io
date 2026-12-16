/* schubert.js — the mathematics behind the figures and applets of this post, on top of
   bpd-core.js (window.BPD). Exported as window.SCH:
     perm utilities;  polynomials (exact, BigInt) with divided differences;
     three ways to compute a Schubert polynomial (divided differences, transition, BPDs);
     principal specializations S_w(1) by transition; layered permutations;
     tracing the pipes of a BPD, and drawing a BPD as SVG or on a canvas;
     the Markov chain moves on (reduced) BPDs. */
(function () {
'use strict';
var B = window.BPD;

/* ------------------------------------------------------------------ permutations */
function parsePerm(s) {
  var a = String(s).trim().split(/[\s,]+/).filter(Boolean).map(Number);
  // allow a single string of digits like 1326754
  if (a.length === 1 && /^\d{2,9}$/.test(String(s).trim())) a = String(s).trim().split('').map(Number);
  var n = a.length, seen = {};
  if (!n) return null;
  for (var i = 0; i < n; i++) { if (!(a[i] >= 1 && a[i] <= n) || seen[a[i]]) return null; seen[a[i]] = 1; }
  return a;
}
function length(w) { var c = 0; for (var i = 0; i < w.length; i++) for (var j = i + 1; j < w.length; j++) if (w[i] > w[j]) c++; return c; }
function trim(w) { var n = w.length; while (n > 1 && w[n - 1] === n) n--; return w.slice(0, n); }
function permStr(w) { return w.length < 10 ? w.join('') : w.join(','); }
function code(w) { return w.map(function (x, i) { var c = 0; for (var j = i + 1; j < w.length; j++) if (w[j] < x) c++; return c; }); }

/* ------------------------------------------------------------------ polynomials
   A polynomial is a Map from exponent vectors (joined by ',') to BigInt coefficients. */
var NV = 0;  // number of variables in use (set by the caller)
function mono(e) { return e.join(','); }
function polyAdd(P, e, c) { var k = typeof e === 'string' ? e : mono(e); var v = (P.get(k) || 0n) + c; if (v === 0n) P.delete(k); else P.set(k, v); }
// divided difference d_k (k 1-based) applied to a polynomial, monomial by monomial:
// d_k(x_k^a x_{k+1}^b) = sign * sum of x_k^p x_{k+1}^q over p+q = max(a,b)-1, min(a,b) <= p,q
function ddiff(P, k) {
  var R = new Map();
  P.forEach(function (c, key) {
    var e = key.split(',').map(Number), a = e[k - 1], b = e[k];
    if (a === b) return;
    var hi = Math.max(a, b), lo = Math.min(a, b), s = a > b ? c : -c;
    for (var p = lo; p <= hi - 1; p++) {
      var f = e.slice(); f[k - 1] = p; f[k] = hi - 1 - p + lo; polyAdd(R, f, s);
    }
  });
  return R;
}
function polyEval1(P) { var s = 0n; P.forEach(function (c) { s += c; }); return s; }
function polyToTeX(P, maxTerms) {
  var keys = Array.from(P.keys());
  keys.sort(function (a, b) { var x = a.split(',').map(Number), y = b.split(',').map(Number); for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; });
  var out = [], shown = Math.min(keys.length, maxTerms || 1e9);
  for (var t = 0; t < shown; t++) {
    var e = keys[t].split(',').map(Number), c = P.get(keys[t]), m = '';
    e.forEach(function (d, i) { if (d) m += 'x_{' + (i + 1) + '}' + (d > 1 ? '^{' + d + '}' : ''); });
    out.push((c === 1n && m ? '' : c.toString()) + (m || (c === 1n ? '1' : '')));
  }
  var s = out.join(' + ');
  if (shown < keys.length) s += ' + \\cdots';
  return s || '0';
}

/* method 1: divided differences down from w0, along the reduced word that sorts w0 to w */
function schubertDD(w, onStep) {
  var n = w.length, e = [];
  for (var i = 0; i < n; i++) e.push(n - 1 - i);
  var P = new Map([[mono(e), 1n]]), cur = [];
  for (i = 0; i < n; i++) cur.push(n - i);   // w0
  // walk from w0 to w: at each step pick k with cur(k) > cur(k+1) that is not yet in place
  // relative to w, i.e. go down weak order; S_{cur s_k} = d_k S_cur when cur(k) > cur(k+1)
  var target = w, steps = 0;
  while (true) {
    // find k with cur(k)>cur(k+1) and cur s_k >= w in left weak order: check via inversion sets
    var k = -1;
    for (var j = 0; j < n - 1; j++) {
      if (cur[j] > cur[j + 1]) {
        // swapping values cur[j],cur[j+1] keeps w below iff in w the value cur[j] is left of cur[j+1]
        var pa = target.indexOf(cur[j]), pb = target.indexOf(cur[j + 1]);
        if (pa > pb) { k = j; break; }
      }
    }
    if (k < 0) break;
    P = ddiff(P, k + 1);
    var t = cur[k]; cur[k] = cur[k + 1]; cur[k + 1] = t;
    steps++;
    if (onStep) onStep(steps, P.size);
  }
  return P;
}
/* the same, as a resumable job (so that a page can show progress): returns {next()} */
function schubertDDJob(w) {
  var n = w.length, e = [], cur = [];
  for (var i = 0; i < n; i++) { e.push(n - 1 - i); cur.push(n - i); }
  var P = new Map([[mono(e), 1n]]), steps = 0, total = n * (n - 1) / 2 - length(w), maxSize = 1;
  return {
    total: total,
    next: function () {
      for (var j = 0; j < n - 1; j++) {
        if (cur[j] > cur[j + 1] && w.indexOf(cur[j]) > w.indexOf(cur[j + 1])) {
          P = ddiff(P, j + 1);
          var t = cur[j]; cur[j] = cur[j + 1]; cur[j + 1] = t;
          steps++; maxSize = Math.max(maxSize, P.size);
          return { done: false, steps: steps, size: P.size, maxSize: maxSize };
        }
      }
      return { done: true, steps: steps, size: P.size, maxSize: maxSize, poly: P };
    }
  };
}

/* method 2: transition (Lascoux–Schützenberger), with polynomials, ending at dominant
   (132-avoiding) permutations whose Schubert polynomial is the monomial x^code(w) */
function isDominant(w) {  // 132-avoiding
  var n = w.length;
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (w[i] < w[j]) for (var k = j + 1; k < n; k++) if (w[k] > w[i] && w[k] < w[j]) return false;
  return true;
}
function schubertTransition(w, N) {
  var memo = new Map();
  N = N || w.length;
  function rec(u) {
    u = trim(u);
    var key = u.join(',');
    if (memo.has(key)) return memo.get(key);
    var R;
    if (isDominant(u)) {
      var c = code(u), e = []; for (var i = 0; i < N; i++) e.push(c[i] || 0);
      R = new Map([[mono(e), 1n]]);
    } else {
      var n = u.length, r = -1, s = -1;
      for (i = n - 2; i >= 0; i--) if (u[i] > u[i + 1]) { r = i; break; }
      for (var j = n - 1; j > r; j--) if (u[j] < u[r]) { s = j; break; }
      var v = u.slice(); v[r] = u[s]; v[s] = u[r];
      R = new Map();
      rec(v).forEach(function (c, k) { var e = k.split(',').map(Number); e[r] += 1; polyAdd(R, e, c); });
      for (var q = 0; q < r; q++) if (v[q] < v[r]) {
        var ok = true;
        for (var p = q + 1; p < r; p++) if (v[q] < v[p] && v[p] < v[r]) { ok = false; break; }
        if (ok) { var x = v.slice(); x[q] = v[r]; x[r] = v[q]; rec(x).forEach(function (c, k) { polyAdd(R, k, c); }); }
      }
    }
    memo.set(key, R);
    return R;
  }
  var out = rec(w.slice());
  return { poly: out, states: memo.size };
}
/* the principal specialization S_w(1) by transition (numbers only) */
function schubertAt1(w, memo) {
  memo = memo || new Map();
  function rec(u) {
    var key = u.join(',');
    var got = memo.get(key); if (got !== undefined) return got;
    var n = u.length, r = -1, s = -1, i, j;
    for (i = n - 2; i >= 0; i--) if (u[i] > u[i + 1]) { r = i; break; }
    if (r < 0) return 1n;
    for (j = n - 1; j > r; j--) if (u[j] < u[r]) { s = j; break; }
    var v = u.slice(); v[r] = u[s]; v[s] = u[r];
    var t = rec(v);
    for (var q = 0; q < r; q++) if (v[q] < v[r]) {
      var ok = true;
      for (var p = q + 1; p < r; p++) if (v[q] < v[p] && v[p] < v[r]) { ok = false; break; }
      if (ok) { var x = v.slice(); x[q] = v[r]; x[r] = v[q]; t += rec(x); }
    }
    memo.set(key, t);
    return t;
  }
  return rec(w.slice());
}

/* method 4: co-transition (Knutson), climbing to w0. With k = min{j : j + w(j) <= n}, the
   length-raising swaps of w that involve position k all move it to the right [APP, Thm 2.3],
   and S_w = (1/x_k) sum_{j > k} S_{w t_kj} over those swaps (part (B) of the identity
   x_k S_w = (A) - (B) is empty). At x = 1 the division disappears. */
function cotransitionCovers(w) {
  var n = w.length, k = -1, i, j, out = [];
  for (i = 0; i < n; i++) if ((i + 1) + w[i] <= n) { k = i; break; }
  if (k < 0) return null;                       // only w0 has no such position
  for (j = k + 1; j < n; j++) if (w[j] > w[k]) {
    var ok = true;
    for (var p = k + 1; p < j; p++) if (w[k] < w[p] && w[p] < w[j]) { ok = false; break; }
    if (ok) { var v = w.slice(); v[k] = w[j]; v[j] = w[k]; out.push(v); }
  }
  return { k: k, covers: out };
}
function cotransitionAt1(w, memo) {
  memo = memo || new Map();
  function rec(u) {
    var key = u.join(','), got = memo.get(key);
    if (got !== undefined) return got;
    var c = cotransitionCovers(u), t = 0n;
    if (!c) t = 1n;
    else c.covers.forEach(function (v) { t += rec(v); });
    memo.set(key, t);
    return t;
  }
  return rec(w.slice());
}
function schubertCotransition(w) {
  var n = w.length, memo = new Map();
  function rec(u) {
    var key = u.join(','), got = memo.get(key);
    if (got !== undefined) return got;
    var c = cotransitionCovers(u), R = new Map();
    if (!c) { var e = []; for (var i = 0; i < n; i++) e.push(n - 1 - i); R.set(mono(e), 1n); }
    else c.covers.forEach(function (v) {
      rec(v).forEach(function (coef, key2) {          // divide by x_k: every term has x_k
        var f = key2.split(',').map(Number); f[c.k] -= 1; polyAdd(R, f, coef);
      });
    });
    memo.set(key, R);
    return R;
  }
  var P = rec(w.slice());
  return { poly: P, states: memo.size };
}

/* method 3: enumerate the reduced BPDs of w by droops from the Rothe BPD (Lam–Lee–Shimozono) */
function allDroops(m) {
  var n = m.length, out = [];
  for (var i1 = 0; i1 < n; i1++) for (var j1 = 0; j1 < n; j1++) {
    if (m[i1][j1] !== 2) continue;
    for (var i2 = i1 + 1; i2 < n; i2++) for (var j2 = j1 + 1; j2 < n; j2++)
      if (m[i2][j2] === 0 && B.canDroop(m, i1, j1, i2, j2)) out.push(B.applyDroop(m, i1, j1, i2, j2));
  }
  return out;
}
function mkey(m) { return m.map(function (r) { return r.join(''); }).join('/'); }
function enumerateRBPD(w, limit) {
  var s = B.rothe(w), seen = new Map([[mkey(s), s]]), stack = [s];
  limit = limit || Infinity;
  while (stack.length && seen.size < limit) {
    var m = stack.pop(), ds = allDroops(m);
    for (var t = 0; t < ds.length; t++) { var k = mkey(ds[t]); if (!seen.has(k)) { seen.set(k, ds[t]); stack.push(ds[t]); } }
  }
  return { list: Array.from(seen.values()), complete: stack.length === 0 };
}
function weight(m) { var e = []; for (var i = 0; i < m.length; i++) { var c = 0; for (var j = 0; j < m.length; j++) if (m[i][j] === 0) c++; e.push(c); } return e; }
function schubertBPD(w) {
  var r = enumerateRBPD(w), P = new Map(), N = w.length;
  r.list.forEach(function (m) { var e = weight(m); polyAdd(P, e, 1n); });
  return { poly: P, count: r.list.length };
}

/* ------------------------------------------------------------------ layered permutations */
function layered(bs) { var w = [], t = 0; bs.forEach(function (b) { for (var x = t + b; x > t; x--) w.push(x); t += b; }); return w; }
/* S_{1^a x w0^(b)}(1) = prod_{1<=i<j<=b} (2a+i+j-1)/(i+j-1)   (Fomin–Kirillov) */
function dominantBlock(a, b) {
  var num = 1n, den = 1n;
  for (var i = 1; i <= b; i++) for (var j = i + 1; j <= b; j++) { num *= BigInt(2 * a + i + j - 1); den *= BigInt(i + j - 1); }
  return num / den;
}
function layeredAt1(bs) { var p = 1n, t = 0; bs.forEach(function (b) { p *= dominantBlock(t, b); t += b; }); return p; }
function log2Block(a, b) { var s = 0; for (var i = 1; i <= b; i++) for (var j = i + 1; j <= b; j++) s += Math.log2(2 * a + i + j - 1) - Math.log2(i + j - 1); return s; }
/* best layered permutation of each size up to N (Morales–Pak–Panova): dynamic programming
   over the size b of the last block. With P(m) = log2 m!, the log of the block factor obeys
   L(a,b) = L(a,b-1) + [P(2a+2b-2) - P(2a+b-1)] - [P(2b-2) - P(b-1)], so the whole table
   costs O(N^2). */
function bestLayered(N) {
  var P = new Float64Array(2 * N + 2);
  for (var m = 1; m < P.length; m++) P[m] = P[m - 1] + Math.log2(m);
  var best = new Float64Array(N + 1), arg = [[]], L = [];
  for (var a = 0; a <= N; a++) {           // L[a][b] for a + b <= N
    var row = new Float64Array(N - a + 1);
    for (var bb = 2; a + bb <= N; bb++) row[bb] = row[bb - 1] + (P[2 * a + 2 * bb - 2] - P[2 * a + bb - 1]) - (P[2 * bb - 2] - P[bb - 1]);
    L.push(row);
  }
  for (var t = 1; t <= N; t++) {
    var bv = -Infinity, bb2 = 1;
    for (var b = 1; b <= t; b++) { var v = best[t - b] + L[t - b][b]; if (v > bv + 1e-9) { bv = v; bb2 = b; } }
    best[t] = bv; arg.push(arg[t - bb2].concat([bb2]));
  }
  return { log2: Array.prototype.slice.call(best), blocks: arg };
}

/* ------------------------------------------------------------------ pipes
   Pipes enter along the bottom edge (one per column) and leave along the right edge.
   trace(m) gives, for every cell, the pipe numbers of its horizontal and vertical strands
   (pipe j = the one entering column j, 0-based), and the permutation read along the way. */
function trace(m) {
  var n = m.length, H = [], V = [], i, j;
  for (i = 0; i < n; i++) { H.push(new Array(n).fill(-1)); V.push(new Array(n).fill(-1)); }
  var exitRow = new Array(n).fill(-1);
  for (var p = 0; p < n; p++) {
    i = n - 1; j = p; var dir = 'up', guard = 0;
    while (i >= 0 && j < n && guard++ < 4 * n * n) {
      var t = m[i][j];
      if (dir === 'up') {
        if (t === 4 || t === 1) { V[i][j] = p; i--; }
        else if (t === 2) { V[i][j] = p; H[i][j] = p; dir = 'right'; j++; }
        else break;
      } else {
        if (t === 5 || t === 1) { H[i][j] = p; j++; }
        else if (t === 3) { H[i][j] = p; V[i][j] = p; dir = 'up'; i--; }
        else break;
      }
    }
    if (j >= n) exitRow[i] = p;
  }
  return { H: H, V: V, w: exitRow.map(function (p) { return p + 1; }) };
}

/* ------------------------------------------------------------------ drawing
   A BPD as SVG, in the look of the Julia/bpd-viz pictures: white tiles on a light grid,
   orange blanks, blue pipes with rounded elbows. opts: {cell, colors (array of pipe colours
   or null), labels (bool), highlight: [[i,j],...], grid (bool), pipeWidth} */
var NS = 'http://www.w3.org/2000/svg';
function tilePath(t, x, y) {
  var r = 0.32;
  switch (t) {
    case 1: return ['M' + (x + .5) + ' ' + (y + 1) + 'V' + y, 'M' + x + ' ' + (y + .5) + 'H' + (x + 1)];
    case 2: return ['M' + (x + .5) + ' ' + (y + 1) + 'V' + (y + .5 + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + .5 + r) + ' ' + (y + .5) + 'H' + (x + 1)];
    case 3: return ['M' + x + ' ' + (y + .5) + 'H' + (x + .5 - r) + 'A' + r + ' ' + r + ' 0 0 0 ' + (x + .5) + ' ' + (y + .5 - r) + 'V' + y];
    case 4: return ['M' + (x + .5) + ' ' + (y + 1) + 'V' + y];
    case 5: return ['M' + x + ' ' + (y + .5) + 'H' + (x + 1)];
  }
  return [];
}
function bpdSVG(m, opts) {
  opts = opts || {};
  var n = m.length, pad = opts.labels ? 0.9 : 0.12, size = n + 2 * pad + (opts.labels ? 0 : 0);
  var vbx = -pad, vby = -pad, vbw = n + pad * (opts.labels ? 1.9 : 2), vbh = n + pad * (opts.labels ? 1.9 : 2);
  var s = '<svg xmlns="' + NS + '" class="bpd-svg" viewBox="' + vbx + ' ' + vby + ' ' + vbw + ' ' + vbh + '"' + (opts.title ? ' role="img" aria-label="' + opts.title + '"' : ' aria-hidden="true"') + '>';
  s += '<rect class="bpd-bg" x="0" y="0" width="' + n + '" height="' + n + '"/>';
  if (opts.grid !== false) {
    var g = '';
    for (var k = 1; k < n; k++) g += 'M' + k + ' 0V' + n + 'M0 ' + k + 'H' + n;
    s += '<path class="bpd-grid" d="' + g + '"/>';
  }
  var hl = {};
  (opts.highlight || []).forEach(function (c) { hl[c[0] + ',' + c[1]] = 1; });
  for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (m[i][j] === 0)
    s += '<rect class="bpd-blank' + (hl[i + ',' + j] ? ' hl' : '') + '" x="' + (j + .04) + '" y="' + (i + .04) + '" width=".92" height=".92"/>';
  s += '<rect class="bpd-frame" x="0" y="0" width="' + n + '" height="' + n + '"/>';
  var tr = opts.colors ? trace(m) : null;
  var paths = {};
  for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
    var t = m[i][j], ps = tilePath(t, j, i);
    ps.forEach(function (d, idx) {
      var p = 0;
      if (tr) { p = (t === 1 ? (idx === 0 ? tr.V[i][j] : tr.H[i][j]) : (t === 5 ? tr.H[i][j] : tr.V[i][j])); }
      (paths[p] = paths[p] || []).push(d);
    });
  }
  Object.keys(paths).forEach(function (p) {
    var col = tr ? (opts.colors[p] || '#888') : null;
    s += '<path class="bpd-pipe" d="' + paths[p].join('') + '"' + (col ? ' style="stroke:' + col + '"' : '') + '/>';
  });
  if (opts.labels) {
    var w = (tr || trace(m)).w;
    for (j = 0; j < n; j++) s += '<text class="bpd-label" x="' + (j + .5) + '" y="' + (n + .62) + '">' + (j + 1) + '</text>';
    for (i = 0; i < n; i++) s += '<text class="bpd-label" x="' + (n + .45) + '" y="' + (i + .5) + '" dominant-baseline="central">' + (w[i] > 0 ? w[i] : '') + '</text>';
  }
  if (opts.selected) s += '<rect class="bpd-selected" x="' + opts.selected[1] + '" y="' + opts.selected[0] + '" width="1" height="1"/>';
  s += '</svg>';
  return s;
}
function rainbow(n, from, span, light) {
  var a = [];
  for (var p = 0; p < n; p++) a.push('hsl(' + Math.round((from === undefined ? 28 : from) + (span === undefined ? 320 : span) * p / Math.max(1, n - 1)) + ' 88% ' + (light || 50) + '%)');
  return a;
}
/* canvas version, for large n (the sampler, the title picture) */
function drawBPDCanvas(ctx, m, x0, y0, cell, opts) {
  opts = opts || {};
  var n = m.length, tr = trace(m), cols = opts.colors || rainbow(n), lw = Math.max(1, cell * (opts.lineWidth || 0.22));
  ctx.save();
  ctx.fillStyle = opts.bg || '#fff';
  ctx.fillRect(x0, y0, n * cell, n * cell);
  if (opts.grid && cell >= 6) {
    ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var k = 1; k < n; k++) { ctx.moveTo(x0 + k * cell, y0); ctx.lineTo(x0 + k * cell, y0 + n * cell); ctx.moveTo(x0, y0 + k * cell); ctx.lineTo(x0 + n * cell, y0 + k * cell); }
    ctx.stroke();
  }
  var i, j;
  if (opts.blanks !== false) {
    ctx.fillStyle = opts.blankFill || 'rgba(248,170,90,0.35)';
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (m[i][j] === 0) ctx.fillRect(x0 + j * cell, y0 + i * cell, cell, cell);
  }
  ctx.lineWidth = lw; ctx.lineCap = 'butt';
  var r = cell * 0.32;
  for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
    var t = m[i][j], X = x0 + j * cell, Y = y0 + i * cell, c = cell / 2;
    if (t === 0) continue;
    if (t === 1 || t === 4) { ctx.strokeStyle = cols[tr.V[i][j]] || '#888'; ctx.beginPath(); ctx.moveTo(X + c, Y + cell); ctx.lineTo(X + c, Y); ctx.stroke(); }
    if (t === 1 || t === 5) { ctx.strokeStyle = cols[tr.H[i][j]] || '#888'; ctx.beginPath(); ctx.moveTo(X, Y + c); ctx.lineTo(X + cell, Y + c); ctx.stroke(); }
    if (t === 2) { ctx.strokeStyle = cols[tr.V[i][j]] || '#888'; ctx.beginPath(); ctx.moveTo(X + c, Y + cell); ctx.lineTo(X + c, Y + c + r); ctx.arcTo(X + c, Y + c, X + c + r, Y + c, r); ctx.lineTo(X + cell, Y + c); ctx.stroke(); }
    if (t === 3) { ctx.strokeStyle = cols[tr.H[i][j]] || '#888'; ctx.beginPath(); ctx.moveTo(X, Y + c); ctx.lineTo(X + c - r, Y + c); ctx.arcTo(X + c, Y + c, X + c, Y + c - r, r); ctx.lineTo(X + c, Y); ctx.stroke(); }
  }
  ctx.restore();
  return tr;
}
/* a permutation as a dot matrix: dot in row i, column w(i) (rows top to bottom) */
function permSVG(w, opts) {
  opts = opts || {};
  var n = w.length, red = {};
  (opts.red || []).forEach(function (i) { red[i] = 1; });
  var s = '<svg xmlns="' + NS + '" class="perm-svg" viewBox="-0.2 -0.2 ' + (n + 0.4) + ' ' + (n + 0.4) + '" aria-hidden="true"><rect class="perm-bg" x="-0.2" y="-0.2" width="' + (n + 0.4) + '" height="' + (n + 0.4) + '"/>';
  var g = '';
  for (var k = 0; k <= n; k++) g += 'M' + k + ' 0V' + n + 'M0 ' + k + 'H' + n;
  s += '<path class="perm-grid" d="' + g + '"/>';
  for (var i = 0; i < n; i++) s += '<circle class="perm-dot' + (red[i] ? ' red' : '') + '" cx="' + (w[i] - .5) + '" cy="' + (i + .5) + '" r="' + (opts.r || 0.28) + '"/>';
  return s + '</svg>';
}

/* ------------------------------------------------------------------ Markov chain moves
   The 2x2 flips of bpd-markov (upmove/downmove at window (i,j), 1-based lower-right cell),
   optionally rejected when the result is not reduced; and droops/undroops on rectangles
   chosen as in [APP, Def. 5.7]: southeast corner uniform, offsets geometric. */
function involvesCross(b, nb, i, j) { return b[i - 1][j - 1] === 1 || nb[i - 1][j - 1] === 1 || b[i][j] === 1 || nb[i][j] === 1; }
function geom() { var k = 1; while (Math.random() < 0.5) k++; return k; }
function flipStep(m, reduced) {
  var n = m.length, i = 1 + Math.floor(Math.random() * (n - 1)), j = 1 + Math.floor(Math.random() * (n - 1));
  var f = Math.random() < 0.5 ? B.upmove : B.downmove, nb = f(m, i, j);
  if (!nb) return null;
  if (reduced && involvesCross(m, nb, i, j) && !B.bpd2permStrict(nb)) return null;
  return nb;
}
function droopStep(m) {
  var n = m.length, i2 = Math.floor(Math.random() * n), j2 = Math.floor(Math.random() * n);
  var i1 = i2 - geom(), j1 = j2 - geom();
  if (i1 < 0 || j1 < 0) return null;
  if (Math.random() < 0.5) return B.canDroop(m, i1, j1, i2, j2) ? B.applyDroop(m, i1, j1, i2, j2) : null;
  return B.canUndroop(m, i1, j1, i2, j2) ? B.applyUndroop(m, i1, j1, i2, j2) : null;
}
/* one step of the coupled pair of chains of bpd-markov (shared proposal) on all BPDs */
function coupledStep(b0, b1) {
  var n = b0.length, i = 1 + Math.floor(Math.random() * (n - 1)), j = 1 + Math.floor(Math.random() * (n - 1));
  var f = Math.random() < 0.5 ? B.upmove : B.downmove;
  return [f(b0, i, j) || b0, f(b1, i, j) || b1];
}

window.SCH = {
  parsePerm: parsePerm, length: length, permStr: permStr, code: code, trim: trim,
  ddiff: ddiff, polyEval1: polyEval1, polyToTeX: polyToTeX,
  schubertDD: schubertDD, schubertDDJob: schubertDDJob, schubertTransition: schubertTransition,
  schubertAt1: schubertAt1, cotransitionAt1: cotransitionAt1, schubertCotransition: schubertCotransition, enumerateRBPD: enumerateRBPD, schubertBPD: schubertBPD, weight: weight,
  layered: layered, dominantBlock: dominantBlock, layeredAt1: layeredAt1, bestLayered: bestLayered,
  trace: trace, bpdSVG: bpdSVG, drawBPDCanvas: drawBPDCanvas, rainbow: rainbow, permSVG: permSVG,
  flipStep: flipStep, droopStep: droopStep, coupledStep: coupledStep
};
})();
