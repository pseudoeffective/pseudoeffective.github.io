/* article.js — behaviour of the article layout (style/deck/article.css):
   1. the contents column marks the section being read;
   2. figures with class "build" reveal their parts (data-b="1", "2", …) one at a time when
      they first come into view, with buttons to step back and forth or replay. The caption
      of the current step, if any, is taken from data-cap on the step's first element. */
(function () {
  'use strict';

  /* 1. contents */
  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  if (links.length && 'IntersectionObserver' in window) {
    var current = null;
    function mark() {
      var y = window.innerHeight * 0.3, best = -1;
      targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= y) best = i; });
      if (best !== current) {
        current = best;
        links.forEach(function (a, i) { a.classList.toggle('on', i === best); });
      }
    }
    var pending = false;
    window.addEventListener('scroll', function () { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; mark(); }); } }, { passive: true });
    mark();
  }

  /* 2. figures that build */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Array.prototype.slice.call(document.querySelectorAll('.build')).forEach(function (fig) {
    var parts = Array.prototype.slice.call(fig.querySelectorAll('[data-b]'));
    var max = parts.reduce(function (m, p) { return Math.max(m, parseInt(p.getAttribute('data-b'), 10)); }, 0);
    var k = 0, timer = null;
    var bar = document.createElement('div');
    bar.className = 'build-controls';
    bar.innerHTML = '<button type="button" data-prev aria-label="previous step">‹</button><button type="button" data-next aria-label="next step">›</button><button type="button" data-replay>replay</button><span class="build-cap" aria-live="polite"></span>';
    fig.appendChild(bar);
    var cap = bar.querySelector('.build-cap');
    function show(j) {
      k = Math.max(0, Math.min(max, j));
      parts.forEach(function (p) { p.classList.toggle('on', parseInt(p.getAttribute('data-b'), 10) <= k); });
      var c = parts.filter(function (p) { return parseInt(p.getAttribute('data-b'), 10) === k && p.hasAttribute('data-cap'); })[0];
      cap.innerHTML = c ? c.getAttribute('data-cap') : '';
      if (c && window.katex && /\\\(/.test(cap.innerHTML)) {
        cap.innerHTML = cap.innerHTML.replace(/\\\(([\s\S]*?)\\\)/g, function (_, t) {
          return katex.renderToString(t, { throwOnError: false, macros: Object.assign({}, window.POST_MACROS || {}) });
        });
      }
    }
    function play() {
      clearInterval(timer);
      show(1);
      timer = setInterval(function () { if (k >= max) { clearInterval(timer); return; } show(k + 1); }, 1500);
    }
    bar.querySelector('[data-prev]').addEventListener('click', function () { clearInterval(timer); show(k - 1); });
    bar.querySelector('[data-next]').addEventListener('click', function () { clearInterval(timer); show(k + 1); });
    bar.querySelector('[data-replay]').addEventListener('click', play);
    if (reduce || !('IntersectionObserver' in window)) { show(max); return; }
    show(0);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); setTimeout(play, 300); } });
    }, { threshold: 0.6 });
    io.observe(fig);
  });
})();
