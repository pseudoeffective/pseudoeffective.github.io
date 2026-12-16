/* frames.js — scroll-driven frames (style/frames/frames.css).

   A frame is <section class="frame" data-title="…">, holding a .backdrop (one screen, pinned
   while the frame is on screen) and a .track of empty .tick elements, one per beat. The beat
   whose tick crosses the middle of the window is the current one, k = 1, 2, …

   Inside the backdrop:
     [data-beat="k"]    the text of beat k (see "beat modes" below)
     [data-b="k"]       shown from beat k on, and stays (data-b="k-m": beats k to m only)
   A frame with class "free" is an ordinary screen (no pinning, no beats), for applets.

   A frame may have more ticks than beats: the extra steps keep its last beat as it is, so
   the frame stays on screen a little longer.

   Beat modes. data-beats="stack" (the default) keeps the earlier beats of a frame on screen,
   dimmed, under which the new one appears; when the column is full, the stack slides up and
   the oldest text fades out at the top. data-beats="replace" shows one beat at a time, each
   replacing the last. Set it on <main> for the whole page, or on a <section class="frame">
   for that frame. (In stack mode data-beat="k-m" removes the beat after step m.)

   Also builds the little beat counter in each .frame-head and the rail of frames at the
   left edge of the window: one mark per frame, plus any other section with data-rail
   (data-mark="square" on a section draws its mark as a square). Without JavaScript nothing is pinned and everything is shown. */
(function () {
  'use strict';
  var frames = Array.prototype.slice.call(document.querySelectorAll('.frame'));
  if (!frames.length) return;

  function range(s, exact) {
    var m = String(s).split('-'), a = parseInt(m[0], 10);
    return [a, m.length > 1 ? parseInt(m[1], 10) : (exact ? a : Infinity)];
  }

  frames.forEach(function (frame) {
    if (frame.classList.contains('free')) return;
    var ticks = Array.prototype.slice.call(frame.querySelectorAll('.track .tick'));
    var n = Math.max(1, ticks.length);
    var builds = Array.prototype.slice.call(frame.querySelectorAll('.backdrop [data-b]')).map(function (el) {
      return { el: el, r: range(el.getAttribute('data-b'), false) };
    });
    var beats = Array.prototype.slice.call(frame.querySelectorAll('.backdrop [data-beat]')).map(function (el) {
      return { el: el, r: range(el.getAttribute('data-beat'), true) };
    });
    var lastBeat = beats.reduce(function (m, it) { return Math.max(m, it.r[0]); }, 1);
    // the beat counter
    var head = frame.querySelector('.frame-head'), pips = [];
    if (head && n > 1) {
      var box = document.createElement('span');
      box.className = 'pips';
      box.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < n; i++) { var p = document.createElement('i'); box.appendChild(p); pips.push(p); }
      head.appendChild(box);
    }
    var holder = frame.closest('[data-beats]');
    var mode = frame.getAttribute('data-beats') || (holder && holder.getAttribute('data-beats')) || 'stack';
    frame.classList.add('beats-' + mode);
    var col = frame.querySelector('.col'), stack = frame.querySelector('.beats');
    frame._layout = function () {
      if (mode !== 'stack' || !col || !stack) return;
      var H = col.clientHeight, h = stack.scrollHeight, cur = stack.querySelector('.beat.on:last-of-type, .beat.current');
      var off;
      if (h <= H) { off = (H - h) / 2; col.classList.remove('overflow'); }
      else { off = H - h; col.classList.add('overflow'); }
      stack.style.transform = 'translateY(' + Math.round(off) + 'px)';
    };
    frame._show = function (k) {
      if (frame._at === k) return;
      var prev = frame._at || 0;
      frame._at = k;
      builds.forEach(function (it) {
        var on = it.r[0] <= k && k <= it.r[1];
        it.el.classList.toggle('on', on);
        it.el.classList.toggle('off', !on && it.r[0] <= k);
      });
      // steps past the last beat (extra ticks, to let a frame linger) keep the last beat current
      var kb = Math.min(k, lastBeat);
      beats.forEach(function (it) {
        var cur = it.r[0] <= kb && kb <= it.r[1], on = cur;
        if (mode === 'stack') {
          var end = it.el.getAttribute('data-beat').indexOf('-') > 0 ? it.r[1] : Infinity;
          on = it.r[0] <= kb && kb <= end;
          it.el.classList.toggle('current', cur);
          it.el.classList.toggle('fresh', cur && kb > Math.min(prev, lastBeat));
        }
        it.el.classList.toggle('on', on);
        it.el.classList.toggle('past', !on && it.r[1] < kb);
        it.el.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
      frame._layout();
      pips.forEach(function (p, i) { p.classList.toggle('on', i < k); });
      frame.dispatchEvent(new CustomEvent('beat', { detail: { k: k } }));
    };
    frame._show(1);
    ticks.forEach(function (t, i) { t.setAttribute('data-k', String(i + 1)); });
  });

  /* re-measure the stacks once the formulas are typeset and the fonts are in, and on resize */
  function relayout() { frames.forEach(function (f) { if (f._layout) f._layout(); }); }
  window.addEventListener('resize', relayout);
  window.addEventListener('load', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  new MutationObserver(relayout).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  if (!('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var f = e.target.closest('.frame');
      if (f && f._show) f._show(parseInt(e.target.getAttribute('data-k'), 10));
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('.frame .track .tick').forEach(function (t) { io.observe(t); });

  /* the rail: one mark per frame, at the left edge */
  var rail = document.createElement('nav');
  rail.className = 'rail';
  rail.setAttribute('aria-label', 'Frames');
  // every frame gets a mark, and so does any other section marked data-rail (e.g. the references);
  // data-mark="square" on a section makes its mark a square instead of a circle
  var marked = Array.prototype.slice.call(document.querySelectorAll('.frame, [data-rail]'));
  marked.forEach(function (f, i) {
    if (!f.id) f.id = 'frame-' + (i + 1);
    var a = document.createElement('a');
    a.href = '#' + f.id;
    a.title = f.getAttribute('data-title') || ('frame ' + (i + 1));
    a.setAttribute('aria-label', a.title);
    if (f.classList.contains('free')) a.classList.add('free');
    if (f.getAttribute('data-mark') === 'square') a.classList.add('square');
    rail.appendChild(a);
    f._rail = a;
  });
  document.body.appendChild(rail);
  var io2 = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) marked.forEach(function (f) { f._rail.classList.toggle('on', f === e.target); }); });
  }, { rootMargin: '-50% 0px -50% 0px' });
  marked.forEach(function (f) { io2.observe(f); });
  // a short last section may never reach the middle of the window: light it at the bottom of the page
  window.addEventListener('scroll', function () {
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2)
      marked.forEach(function (f, i) { f._rail.classList.toggle('on', i === marked.length - 1); });
  }, { passive: true });

  /* keyboard: j / k (or ArrowDown / ArrowUp with Alt) step to the next / previous beat */
  var stops = [];
  function collect() {
    stops = [];
    frames.forEach(function (f) {
      var ts = f.querySelectorAll('.track .tick');
      if (!ts.length) { stops.push(f.getBoundingClientRect().top + window.scrollY); return; }
      ts.forEach(function (t) { var r = t.getBoundingClientRect(); stops.push(r.top + window.scrollY + r.height / 2 - window.innerHeight / 2); });
    });
  }
  document.addEventListener('keydown', function (ev) {
    var tag = (ev.target && ev.target.tagName) || '';
    if (/INPUT|SELECT|TEXTAREA/.test(tag)) return;
    var down = ev.key === 'j' || (ev.altKey && ev.key === 'ArrowDown');
    var up = ev.key === 'k' || (ev.altKey && ev.key === 'ArrowUp');
    if (!down && !up) return;
    collect();
    var y = window.scrollY, target = null;
    if (down) { for (var i = 0; i < stops.length; i++) if (stops[i] > y + 4) { target = stops[i]; break; } }
    else { for (var j = stops.length - 1; j >= 0; j--) if (stops[j] < y - 4) { target = stops[j]; break; } }
    if (target !== null) { ev.preventDefault(); window.scrollTo({ top: target, behavior: 'smooth' }); }
  });
})();
