/* applets.js — the figures and the small programs of this post, on top of bpd-core.js
   (window.BPD, lifted from bpd-viz and bpd-markov) and schubert.js (window.SCH).

   1. static figures: BPDs, tiles, permutation matrices (data-bpd, data-tile, data-perm)
   2. the title picture (a reduced BPD of size 48, slowly kept in motion by the chain)
   3. slide 03: divided differences, step by step
   4. interlude: the drooper (after bpd-viz)
   5. interlude: three ways to compute S_w
   6. interlude: layered permutations
   7. interlude: random pipe dreams (Grothendieck permuton)
   8. interlude: the BPD sampler (after bpd-markov)  */
(function () {
'use strict';
var B = window.BPD, S = window.SCH;
if (!B || !S) return;
var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function tex(s, display) {
  try { return window.katex ? katex.renderToString(s, { displayMode: !!display, throwOnError: false, macros: Object.assign({}, window.POST_MACROS || {}) }) : s; }
  catch (e) { return s; }
}
function fmt(big) { return big.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function ms(t) { return t < 1 ? t.toFixed(2) + ' ms' : t < 1000 ? t.toFixed(0) + ' ms' : (t / 1000).toFixed(2) + ' s'; }
function visible(el, cb) {  // run cb(true/false) as el enters/leaves the screen
  if (!('IntersectionObserver' in window)) { cb(true); return; }
  new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting); }); }, { rootMargin: '100px' }).observe(el);
}

/* ------------------------------------------------------------------ 1. static figures */
$$('.fig-bpd[data-bpd]').forEach(function (el) {
  var m = JSON.parse(el.getAttribute('data-bpd'));
  el.innerHTML = S.bpdSVG(m, { labels: el.getAttribute('data-labels') === '1' });
});
var BUMP = '<svg class="bpd-svg" viewBox="-0.35 -0.35 1.7 1.7" aria-hidden="true"><rect class="bpd-bg" x="0" y="0" width="1" height="1" style="fill:none"/>' +
  '<rect x="0" y="0" width="1" height="1" fill="none" stroke="#ddd" stroke-width="0.04"/>' +
  '<path d="M0 .5H.18A.32 .32 0 0 0 .5 .18V0M.5 1V.82A.32 .32 0 0 1 .82 .5H1" fill="none" stroke="#2a6fe0" stroke-width="0.11"/>' +
  '<circle cx=".5" cy=".5" r=".72" fill="rgba(140,20,20,0.35)" stroke="#d01a12" stroke-width="0.09"/><path d="M.0 1.0L1.0 0" stroke="#d01a12" stroke-width="0.09"/></svg>';
$$('.tile[data-tile], .tic[data-tile]').forEach(function (el) {
  var t = el.getAttribute('data-tile');
  el.innerHTML = t === 'bump' ? BUMP : S.bpdSVG([[+t]], { grid: false });
});
$$('.fig-perm[data-perm]').forEach(function (el) {
  var w = el.getAttribute('data-perm').split(',').map(Number);
  var red = (el.getAttribute('data-red') || '').split(',').filter(Boolean).map(Number);
  el.innerHTML = S.permSVG(w, { red: red });
});

/* ------------------------------------------------------------------ 2. the title picture */
var title = { m: (window.TITLE_BPD || []).map(function (r) { return r.split('').map(Number); }) };
var TITLE_COLORS = title.m.length ? S.rainbow(title.m.length, 28, 300, 52) : null;
function drawTitle(canvas) {
  if (!canvas || !title.m.length) return;
  var ctx = canvas.getContext('2d'), n = title.m.length, cell = Math.floor(canvas.width / n), off = (canvas.width - n * cell) / 2;
  ctx.fillStyle = '#fbfbf8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  S.drawBPDCanvas(ctx, title.m, off, off, cell, { colors: TITLE_COLORS, grid: true, lineWidth: 0.3, blankFill: 'rgba(0,0,0,0.035)' });
}
(function () {
  var c = $('#title-canvas'), c2 = $('canvas.random-rbpd');
  if (!c) return;
  drawTitle(c);
  if (c2) { drawTitle(c2); visible(c2, function (on) { if (on) drawTitle(c2); }); }
  if (reduceMotion) return;
  var running = false, raf = 0;
  function frame() {
    for (var k = 0; k < 120; k++) {
      var nb = Math.random() < 0.75 ? S.flipStep(title.m, true) : S.droopStep(title.m);
      if (nb) title.m = nb;
    }
    drawTitle(c);
    raf = running ? requestAnimationFrame(frame) : 0;
  }
  visible(c, function (on) {
    running = on;
    if (on && !raf) setTimeout(function () { raf = requestAnimationFrame(frame); }, 1200);
  });
})();

/* ------------------------------------------------------------------ 3. divided differences, step by step */
(function () {
  var root = $('#dd-demo');
  if (!root) return;
  var out = $('.readout', root), svg = $('.spark', root), btn = $('[data-run]', root), busy = false;
  function draw(sizes, total) {
    var max = Math.max.apply(null, sizes.concat([1])), W = 300, H = 60, pts = sizes.map(function (v, i) {
      return [(i / Math.max(1, total)) * W, H - 4 - (H - 8) * v / max];
    });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    svg.innerHTML = pts.length ? '<path class="area" d="' + d + 'L' + pts[pts.length - 1][0].toFixed(1) + ' ' + H + 'L0 ' + H + 'Z"/><path d="' + d + '"/>' : '';
  }
  btn.addEventListener('click', function () {
    if (busy) return;
    busy = true; btn.disabled = true;
    var n = +$('[data-n]', root).value, path = $('[data-path]', root).value;
    var w = []; for (var i = 1; i <= n; i++) w.push(i); w[n - 2] = n; w[n - 1] = n - 1;
    var e = [], cur = []; for (i = 0; i < n; i++) { e.push(n - 1 - i); cur.push(n - i); }
    var P = new Map([[e.join(','), 1n]]), sizes = [1], total = n * (n - 1) / 2 - 1, t0 = performance.now(), work = 0;
    function step() {
      var ks = [];
      for (var j = 0; j < n - 1; j++) if (cur[j] > cur[j + 1] && w.indexOf(cur[j]) > w.indexOf(cur[j + 1])) ks.push(j);
      if (!ks.length) {
        draw(sizes, total);
        out.innerHTML = '<b>' + (sizes.length - 1) + '</b> steps &middot; largest intermediate: <b>' + fmt(BigInt(Math.max.apply(null, sizes))) + '</b> terms &middot; ' + ms(work) + ' of arithmetic<br>result: ' + tex(S.polyToTeX(P));
        busy = false; btn.disabled = false; return;
      }
      var k = path === 'left' ? ks[0] : path === 'right' ? ks[ks.length - 1] : ks[Math.floor(Math.random() * ks.length)];
      var t = performance.now();
      P = S.ddiff(P, k + 1);
      work += performance.now() - t;
      var tmp = cur[k]; cur[k] = cur[k + 1]; cur[k + 1] = tmp;
      sizes.push(P.size);
      draw(sizes, total);
      out.innerHTML = 'step <b>' + (sizes.length - 1) + '</b> of ' + total + ': applied ∂<sub>' + (k + 1) + '</sub>, <b>' + fmt(BigInt(P.size)) + '</b> terms';
      setTimeout(step, reduceMotion ? 0 : Math.max(10, 600 / total));
    }
    step();
  });
})();

/* ------------------------------------------------------------------ 4. the drooper */
(function () {
  var root = $('#drooper');
  if (!root) return;
  var board = $('[data-board]', root), info = $('[data-info]', root), sum = $('[data-sum]', root), gal = $('[data-gallery]', root);
  var st = { w: null, m: null, hist: [], sel: null, msg: '' };
  function monomial(m) {
    var e = S.weight(m), s = '';
    e.forEach(function (d, i) { if (d) s += 'x_{' + (i + 1) + '}' + (d > 1 ? '^{' + d + '}' : ''); });
    return s || '1';
  }
  function render() {
    board.innerHTML = S.bpdSVG(st.m, { labels: true, selected: st.sel });
    var svg = $('svg', board); svg.classList.add('clickable');
    var w = B.bpd2permStrict(st.m), reduced = !!w, wd = B.bpd2perm(st.m);
    info.innerHTML = 'permutation <b>' + S.permStr(wd) + '</b> &middot; ' + (reduced ? '<span class="good">reduced</span>' : '<span class="bad">not reduced</span>') +
      '<br>weight ' + tex(monomial(st.m)) + (st.msg ? '<br>' + st.msg : '');
  }
  function load() {
    var w = S.parsePerm($('[data-w]', root).value);
    if (!w || w.length > 12) { info.innerHTML = '<span class="bad">enter a permutation of 1..n, n ≤ 12</span>'; return; }
    st.w = w; st.m = B.rothe(w); st.hist = []; st.sel = null; st.msg = 'the Rothe BPD of ' + S.permStr(w);
    gal.innerHTML = ''; sum.innerHTML = '';
    render();
  }
  function apply(m2, what) { st.hist.push(st.m); st.m = m2; st.sel = null; st.msg = what; render(); }
  board.addEventListener('click', function (ev) {
    var svg = $('svg', board); if (!svg) return;
    var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var p = pt.matrixTransform(svg.getScreenCTM().inverse()), n = st.m.length;
    var i = Math.floor(p.y), j = Math.floor(p.x);
    if (i < 0 || j < 0 || i >= n || j >= n) return;
    if (!st.sel) { st.sel = [i, j]; st.msg = 'corner (' + (i + 1) + ',' + (j + 1) + ') chosen; now click the opposite corner'; render(); return; }
    var a = st.sel, K = $('[data-k]', root).checked;
    var r1 = Math.min(a[0], i), c1 = Math.min(a[1], j), r2 = Math.max(a[0], i), c2 = Math.max(a[1], j);
    st.sel = null;
    if (i > a[0] && j > a[1]) {
      if (B.canDroop(st.m, r1, c1, r2, c2)) return apply(B.applyDroop(st.m, r1, c1, r2, c2), 'droop');
      if (K && B.canKdroop(st.m, r1, c1, r2, c2)) return apply(B.applyKdroop(st.m, r1, c1, r2, c2), 'K-droop');
      st.msg = '<span class="bad">no droop on that rectangle</span>';
    } else if (i < a[0] && j < a[1]) {
      if (B.canUndroop(st.m, r1, c1, r2, c2)) return apply(B.applyUndroop(st.m, r1, c1, r2, c2), 'undroop');
      if (K && B.canUnKdroop(st.m, r1, c1, r2, c2)) return apply(B.applyUnKdroop(st.m, r1, c1, r2, c2), 'un-K-droop');
      st.msg = '<span class="bad">no undroop on that rectangle</span>';
    } else st.msg = '<span class="bad">the second corner must be strictly southeast (droop) or northwest (undroop) of the first</span>';
    render();
  });
  $('[data-rothe]', root).addEventListener('click', load);
  $('[data-w]', root).addEventListener('change', load);
  $('[data-undo]', root).addEventListener('click', function () { if (st.hist.length) { st.m = st.hist.pop(); st.sel = null; st.msg = 'undone'; render(); } });
  $('[data-random]', root).addEventListener('click', function () {
    var n = st.m.length, c = [], K = $('[data-k]', root).checked;
    for (var i1 = 0; i1 < n; i1++) for (var j1 = 0; j1 < n; j1++) if (st.m[i1][j1] === 2)
      for (var i2 = i1 + 1; i2 < n; i2++) for (var j2 = j1 + 1; j2 < n; j2++) if (st.m[i2][j2] === 0) {
        if (B.canDroop(st.m, i1, j1, i2, j2)) c.push([B.applyDroop, i1, j1, i2, j2, 'droop']);
        else if (K && B.canKdroop(st.m, i1, j1, i2, j2)) c.push([B.applyKdroop, i1, j1, i2, j2, 'K-droop']);
      }
    if (!c.length) { st.msg = 'no droops left: every blank is as far southeast as it can go'; render(); return; }
    var x = c[Math.floor(Math.random() * c.length)];
    apply(x[0](st.m, x[1], x[2], x[3], x[4]), x[5] + ' at (' + (x[1] + 1) + ',' + (x[2] + 1) + ')–(' + (x[3] + 1) + ',' + (x[4] + 1) + ')');
  });
  $('[data-all]', root).addEventListener('click', function () {
    var t = performance.now(), r = S.enumerateRBPD(st.w, 600), dt = performance.now() - t;
    var P = new Map();
    r.list.forEach(function (m) { var e = S.weight(m), k = e.join(','); P.set(k, (P.get(k) || 0n) + 1n); });
    var shown = r.list.slice(0, 120), cur = st.m.map(function (x) { return x.join(''); }).join('/');
    gal.innerHTML = shown.map(function (m, idx) {
      var key = m.map(function (x) { return x.join(''); }).join('/');
      return '<figure data-i="' + idx + '"' + (key === cur ? ' class="cur"' : '') + '><div class="panel">' + S.bpdSVG(m, {}) + '</div><figcaption>' + tex(monomial(m)) + '</figcaption></figure>';
    }).join('');
    gal._list = shown;
    if (!r.complete) { sum.innerHTML = 'more than 600 reduced BPDs; showing the first 120. Try a smaller permutation.'; return; }
    var T = S.schubertTransition(st.w).poly, same = T.size === P.size;
    P.forEach(function (v, k) { if (T.get(k) !== v) same = false; });
    sum.innerHTML = '<b>' + r.list.length + '</b> reduced BPDs, found by droops in ' + ms(dt) + (r.list.length > 120 ? ' (first 120 shown)' : '') +
      '<br>sum of weights ' + (same ? '<span class="good">= \u{1D516}<sub>w</sub>, as computed by transition</span>' : '<span class="bad">differs from transition!</span>');
  });
  gal.addEventListener('click', function (ev) {
    var f = ev.target.closest('figure'); if (!f || !gal._list) return;
    apply(gal._list[+f.getAttribute('data-i')], 'picked from the list');
    $$('figure', gal).forEach(function (g) { g.classList.toggle('cur', g === f); });
  });
  load();
})();

/* ------------------------------------------------------------------ 5. three ways to compute
   Two modes (buttons data-mode="x" / "1"). For S_w(x) all four methods carry polynomials.
   For S_w(1), transition and co-transition work with integers only (S.schubertAt1), the BPDs are only counted,
   but divided differences still have to carry whole polynomials: \partial_k cannot be applied
   after setting the variables to 1. The methods run one after another, so that the table
   fills in as they finish. */
(function () {
  var root = $('#calculator');
  if (!root) return;
  var out = $('[data-poly]', root), mode = 'x', run = 0;
  var LIM = { x: { dd: 10, tr: 10, co: 9, bpd: 10 }, 1: { dd: 10, tr: 15, co: 14, bpd: 10 } };
  function row(m) { return $('tr[data-m="' + m + '"]', root); }
  function set(m, cells) { var tds = $$('td', row(m)); cells.forEach(function (c, i) { tds[i + 1].innerHTML = c; }); }
  function go() {
    var w = S.parsePerm($('[data-w]', root).value), me = ++run, L = LIM[mode];
    $$('tr', root).forEach(function (r) { r.classList.remove('win'); });
    if (!w) { out.innerHTML = '<span class="bad">enter a permutation of 1..n</span>'; return; }
    var n = w.length, times = {}, poly = null, val = null;
    ['dd', 'tr', 'co', 'bpd'].forEach(function (m) { if (!row(m)) return; set(m, [n <= L[m] ? 'waiting' : 'skipped', n <= L[m] ? '' : 'n ≤ ' + L[m] + ' here', '']); });
    out.innerHTML = '<span class="readout">computing…</span>';
    var jobs = [];
    if (n <= L.tr) jobs.push(function () {
      var t = performance.now();
      if (mode === 'x') {
        var T = S.schubertTransition(w); times.tr = performance.now() - t; poly = T.poly;
        set('tr', [ms(times.tr), fmt(BigInt(T.states)) + ' permutations, polynomials', fmt(S.polyEval1(T.poly))]);
      } else {
        var memo = new Map(), v = S.schubertAt1(w, memo); times.tr = performance.now() - t; val = v;
        set('tr', [ms(times.tr), fmt(BigInt(memo.size)) + ' permutations, integers only', fmt(v)]);
      }
    });
    if (n <= L.co && row('co')) jobs.push(function () {
      var t = performance.now();
      if (mode === 'x') {
        var C = S.schubertCotransition(w); times.co = performance.now() - t; poly = poly || C.poly;
        set('co', [ms(times.co), fmt(BigInt(C.states)) + ' permutations, polynomials', fmt(S.polyEval1(C.poly))]);
      } else {
        var memo = new Map(), v = S.cotransitionAt1(w, memo); times.co = performance.now() - t; val = val || v;
        set('co', [ms(times.co), fmt(BigInt(memo.size)) + ' permutations, integers only', fmt(v)]);
      }
    });
    if (n <= L.dd) jobs.push(function () {
      var t = performance.now(), job = S.schubertDDJob(w), r; while (!(r = job.next()).done) {} times.dd = performance.now() - t;
      var v = S.polyEval1(r.poly); poly = poly || r.poly; val = val || v;
      set('dd', [ms(times.dd), r.steps + ' steps, up to ' + fmt(BigInt(r.maxSize)) + ' terms' + (mode === '1' ? ', then set x = 1' : ''), fmt(v)]);
    });
    if (n <= L.bpd) jobs.push(function () {
      var t = performance.now(), E = S.enumerateRBPD(w, 200000); times.bpd = performance.now() - t;
      if (E.complete) set('bpd', [ms(times.bpd), fmt(BigInt(E.list.length)) + ' BPDs' + (mode === '1' ? ', counted' : ''), fmt(BigInt(E.list.length))]);
      else set('bpd', ['stopped', 'over 200,000 BPDs', '']);
    });
    function finish() {
      var best = Object.keys(times).sort(function (a, b) { return times[a] - times[b]; })[0];
      if (best) row(best).classList.add('win');
      if (mode === 'x' && poly) {
        var nt = poly.size;
        out.innerHTML = tex('\\S_{' + S.permStr(w) + '}=' + S.polyToTeX(poly, 60)) + '<div class="readout">' + fmt(BigInt(nt)) + ' monomials' + (nt > 60 ? ', first 60 shown (reverse lexicographic)' : '') + '</div>';
      } else if (mode === '1' && val !== null) {
        var cmp = (times.dd && times.tr) ? '<div class="readout">transition, in integers, was <b>' + Math.max(1, Math.round(times.dd / Math.max(times.tr, 0.01))) + '×</b> faster than divided differences here</div>' : '';
        out.innerHTML = tex('\\S_{' + S.permStr(w) + '}(1)=' + fmt(val).replace(/,/g, '{,}')) + cmp;
      } else out.innerHTML = '';
    }
    (function next() {
      if (me !== run) return;           // a newer computation has started
      var j = jobs.shift();
      if (!j) { finish(); return; }
      setTimeout(function () { if (me === run) { j(); next(); } }, 30);
    })();
  }
  $$('[data-mode]', root).forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.getAttribute('data-mode');
      $$('[data-mode]', root).forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      root.classList.toggle('mode-1', mode === '1');
      go();
    });
  });
  $('[data-go]', root).addEventListener('click', go);
  $('[data-w]', root).addEventListener('change', go);
  $$('[data-try]', root).forEach(function (b) { b.addEventListener('click', function () { $('[data-w]', root).value = b.getAttribute('data-try'); go(); }); });
  visible(root, function (on) { if (on && !root._done) { root._done = true; go(); } });
})();

/* ------------------------------------------------------------------ 6. layered permutations */
(function () {
  var root = $('#layered');
  if (!root) return;
  var N = 400, best = S.bestLayered(N), out = $('[data-out]', root), chart = $('[data-chart]', root);
  var LIMIT = 0.2932362762;
  function drawChart(mark) {
    var W = 320, H = 200, L = 34, R = 10, T = 10, Bt = 24, y0 = 0.1, y1 = 0.31;
    function X(n) { return L + (W - L - R) * n / N; }
    function Y(v) { return T + (H - T - Bt) * (1 - (v - y0) / (y1 - y0)); }
    var d = '';
    for (var n = 2; n <= N; n++) d += (n === 2 ? 'M' : 'L') + X(n).toFixed(1) + ' ' + Y(best.log2[n] / (n * n)).toFixed(1);
    var s = '<path class="axis" d="M' + L + ' ' + T + 'V' + (H - Bt) + 'H' + (W - R) + '"/>';
    [0.1, 0.2, 0.3].forEach(function (v) { s += '<text x="2" y="' + (Y(v) + 3) + '">' + v.toFixed(1) + '</text>'; });
    [0, 100, 200, 300, 400].forEach(function (v) { s += '<text x="' + (X(v) - 8) + '" y="' + (H - 8) + '">' + v + '</text>'; });
    s += '<path class="limit" d="M' + L + ' ' + Y(LIMIT) + 'H' + (W - R) + '"/>';
    s += '<path class="line" d="' + d + '"/>';
    if (mark && mark <= N) s += '<circle class="mark" cx="' + X(mark) + '" cy="' + Y(best.log2[mark] / (mark * mark)) + '" r="3.5"/>';
    chart.innerHTML = s;
  }
  function show(bs, note) {
    var w = S.layered(bs), n = w.length, v = S.layeredAt1(bs), l2 = 0, t = 0;
    bs.forEach(function (b) { for (var i = 1; i <= b; i++) for (var j = i + 1; j <= b; j++) l2 += Math.log2(2 * t + i + j - 1) - Math.log2(i + j - 1); t += b; });
    $('[data-perm]', root).innerHTML = S.permSVG(w, { r: n > 60 ? 0.45 : 0.3 });
    $('[data-permcap]', root).textContent = 'w(' + bs.join(',') + ') ∈ S' + n;
    var digits = v.toString();
    out.innerHTML = (note ? note + '<br>' : '') + tex('\\S_{w}(1)=') + ' <b>' + (digits.length > 60 ? digits.slice(0, 6) + '… (' + digits.length + ' digits)' : fmt(v)) + '</b>' +
      '<br>' + tex('\\log_2\\S_w(1)/n^2') + ' = <b>' + (l2 / (n * n)).toFixed(4) + '</b>' +
      (n <= N ? '<br>best layered of size ' + n + ': w(' + best.blocks[n].join(',') + ')' + (best.blocks[n].join() === bs.join() ? ' <span class="good">— this one</span>' : ' <span class="bad">— this one is ' + (100 * (1 - Math.pow(2, l2 - best.log2[n]))).toPrecision(3) + '% below it</span>') : '');
    if (n === 17 && bs.join() === '1,2,4,10') out.innerHTML += '<br><span class="note">but two permutations of size 17 do better: see the counterexample.</span>';
    drawChart(n);
  }
  function fromInput() {
    var bs = $('[data-blocks]', root).value.split(/[\s,]+/).filter(Boolean).map(Number);
    if (!bs.length || bs.some(function (b) { return !(b >= 1 && b === Math.floor(b)); }) || bs.reduce(function (a, b) { return a + b; }, 0) > 600) {
      out.innerHTML = '<span class="bad">enter block sizes, e.g. 1,2,4,10 (total at most 600)</span>'; return;
    }
    show(bs);
  }
  $('[data-go]', root).addEventListener('click', fromInput);
  $('[data-blocks]', root).addEventListener('change', fromInput);
  $('[data-best]', root).addEventListener('click', function () {
    var n = Math.max(1, Math.min(N, +$('[data-n]', root).value || 17));
    $('[data-blocks]', root).value = best.blocks[n].join(',');
    var bs = best.blocks[n];
    var ratios = bs.length > 2 ? bs.slice(0, -1).map(function (b, i) { return (b / bs[i + 1]).toFixed(2); }).slice(-3).join(', ') : '';
    show(bs, 'the best layered permutation of size ' + n + (ratios ? ' (ratios of consecutive blocks: … ' + ratios + '; the limit is α ≈ 0.433)' : ''));
  });
  $('[data-brute]', root).addEventListener('click', function () {
    var bo = $('[data-bruteout]', root), memo = new Map(), n = 1, lines = [];
    function perms(a, cb) {  // Heap's algorithm
      var c = new Array(a.length).fill(0), i = 0; cb(a);
      while (i < a.length) { if (c[i] < i) { var k = i % 2 ? c[i] : 0, t = a[k]; a[k] = a[i]; a[i] = t; cb(a); c[i]++; i = 0; } else { c[i] = 0; i++; } }
    }
    function next() {
      if (n > 8) { bo.innerHTML = lines.join('<br>') + '<br><span class="good">for every n ≤ 8 the maximum over all of S<sub>n</sub> equals the layered maximum, as in the table.</span>'; return; }
      var t = performance.now(), mx = 0n, arg = [], a = []; for (var i = 1; i <= n; i++) a.push(i);
      perms(a, function (w) { var v = S.schubertAt1(w, memo); if (v > mx) { mx = v; arg = [w.join('')]; } else if (v === mx) arg.push(w.join('')); });
      lines.push('n = ' + n + ': max ' + fmt(mx) + ' at ' + arg.join(', ') + ' &middot; ' + ms(performance.now() - t));
      bo.innerHTML = lines.join('<br>');
      n++; setTimeout(next, 20);
    }
    bo.innerHTML = 'running…'; setTimeout(next, 20);
  });
  show([1, 2, 4, 10]);
})();

/* ------------------------------------------------------------------ 7. random pipe dreams */
(function () {
  var root = $('#pipedreams');
  if (!root) return;
  var cv = $('[data-heat]', root), ctx = cv.getContext('2d'), cnt = $('[data-count]', root), btn = $('[data-run]', root);
  var st = { n: 100, H: null, samples: 0, running: false };
  function reset() { st.n = +$('[data-n]', root).value; st.H = new Float64Array(st.n * st.n); st.samples = 0; paint(); cnt.textContent = '0 samples'; }
  function sample() {
    var n = st.n, u = new Int32Array(n);
    for (var i = 0; i < n; i++) u[i] = i + 1;
    for (var r = 1; r < n; r++) for (var j = n - r; j >= 1; j--) {   // row r, right to left
      if (Math.random() < 0.5) { var a = r + j - 2; if (u[a] < u[a + 1]) { var t = u[a]; u[a] = u[a + 1]; u[a + 1] = t; } }
    }
    for (i = 0; i < n; i++) st.H[i * n + u[i] - 1] += 1;
    st.samples++;
  }
  function paint() {
    var n = st.n, img = ctx.createImageData(n, n), mx = 0, i;
    var sorted = Array.prototype.slice.call(st.H).sort(function (a, b) { return a - b; });
    mx = sorted[Math.floor(sorted.length * 0.995)] || 1;
    for (i = 0; i < n * n; i++) {
      var v = Math.min(1, st.H[i] / mx);
      img.data[4 * i] = 255 - Math.round(7 * v); img.data[4 * i + 1] = 255 - Math.round(115 * v); img.data[4 * i + 2] = 255 - Math.round(250 * v); img.data[4 * i + 3] = 255;
    }
    var tmp = document.createElement('canvas'); tmp.width = n; tmp.height = n; tmp.getContext('2d').putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(tmp, 0, 0, cv.width, cv.height);
  }
  function loop() {
    if (!st.running) return;
    var t = performance.now();
    while (performance.now() - t < 28) sample();
    paint(); cnt.textContent = fmt(BigInt(st.samples)) + ' samples';
    requestAnimationFrame(loop);
  }
  btn.addEventListener('click', function () {
    st.running = !st.running; btn.textContent = st.running ? 'pause' : 'run'; btn.setAttribute('aria-pressed', String(st.running));
    if (st.running) loop();
  });
  $('[data-clear]', root).addEventListener('click', reset);
  $('[data-n]', root).addEventListener('change', reset);
  visible(root, function (on) { if (!on && st.running) { st.running = false; btn.textContent = 'run'; btn.setAttribute('aria-pressed', 'false'); } });
  reset();
})();

/* ------------------------------------------------------------------ 8. the BPD sampler */
(function () {
  var root = $('#sampler');
  if (!root) return;
  var c0 = $('[data-c0]', root), c1 = $('[data-c1]', root), stat = $('[data-stat]', root), row = $('.sampler-row', root), btn = $('[data-start]', root);
  var SPEEDS = [1, 5, 30, 200, 1000, 5000, 20000];
  var st = {};
  function draw(canvas, m) {
    var ctx = canvas.getContext('2d'), n = m.length, cell = Math.floor(canvas.width / n), off = Math.floor((canvas.width - n * cell) / 2);
    ctx.fillStyle = '#fbfbf8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    S.drawBPDCanvas(ctx, m, off, off, cell, { colors: S.rainbow(n, 28, 300, 50), grid: true, lineWidth: n > 40 ? 0.3 : 0.22 });
  }
  function reset() {
    stop();
    var n = Math.max(3, Math.min(80, +$('[data-n]', root).value || 30)), mode = $('[data-mode]', root).value;
    var id = [], w0 = []; for (var i = 1; i <= n; i++) { id.push(i); w0.push(n + 1 - i); }
    st = { n: n, mode: mode, t: 0, met: false, b0: B.rothe(mode === 'all' ? id : w0), b1: B.rothe(w0), acc: 0 };
    row.classList.toggle('single', mode !== 'all');
    render();
  }
  function render() {
    draw(c0, st.b0);
    if (st.mode === 'all') {
      draw(c1, st.b1);
      $('[data-cap0]', root).textContent = 'chain started from the identity';
      $('[data-cap1]', root).textContent = 'chain started from w₀';
      stat.innerHTML = 't = <b>' + fmt(BigInt(st.t)) + '</b> &middot; ' + (st.met ? '<span class="good">the chains met at t = ' + fmt(BigInt(st.met)) + '</span>' : 'not met yet');
    } else {
      var w = S.trace(st.b0).w, l = S.length(w);
      $('[data-cap0]', root).textContent = 'chain started from the Rothe BPD of w₀';
      stat.innerHTML = 't = <b>' + fmt(BigInt(st.t)) + '</b> &middot; accepted ' + fmt(BigInt(st.acc)) + ' &middot; ℓ(w)/C(n,2) = <b>' + (l / (st.n * (st.n - 1) / 2)).toFixed(3) + '</b>';
    }
  }
  function advance(k) {
    for (var s = 0; s < k; s++) {
      st.t++;
      if (st.mode === 'all') {
        var p = S.coupledStep(st.b0, st.b1); st.b0 = p[0]; st.b1 = p[1];
        if ((st.t & 63) === 0 && B.equalM(st.b0, st.b1)) { st.met = st.t; stop(); return; }
      } else {
        var nb = (st.mode === 'droops' && Math.random() < 0.25) ? S.droopStep(st.b0) : S.flipStep(st.b0, true);
        if (nb) { st.b0 = nb; st.acc++; }
      }
    }
  }
  function loop() {
    if (!st.running) return;
    advance(SPEEDS[+$('[data-speed]', root).value]);
    render();
    st.raf = requestAnimationFrame(loop);
  }
  function stop() { st.running = false; if (st.raf) cancelAnimationFrame(st.raf); btn.textContent = 'start'; btn.setAttribute('aria-pressed', 'false'); }
  btn.addEventListener('click', function () {
    if (st.running) { stop(); return; }
    if (st.met) reset();
    st.running = true; btn.textContent = 'stop'; btn.setAttribute('aria-pressed', 'true'); loop();
  });
  $('[data-step]', root).addEventListener('click', function () { stop(); advance(1); render(); });
  $('[data-reset]', root).addEventListener('click', reset);
  $('[data-mode]', root).addEventListener('change', reset);
  $('[data-n]', root).addEventListener('change', reset);
  visible(root, function (on) { if (!on) stop(); });
  reset();
})();
})();
