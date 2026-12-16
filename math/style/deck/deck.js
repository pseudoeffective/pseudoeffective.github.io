/* deck.js — the scrolling slides of style/deck/deck.css.

   Markup: <section class="scene" data-title="…"> holds a .board (with one .slide) and
   .steps (a list of .step, each with data-step="k"). Elements of the slide carry data-b="k":
   they appear at build k and stay; data-b="k-m" shows them from build k to build m only.
   The step whose card crosses the middle of the window is the current one; its number is
   the build shown on the board. Above the first card the board shows build 1.

   Also: the pill in the top-left corner (a.where) names the scene on screen and links back
   to the contents. Without JavaScript every build is shown (deck.css hides them only under
   .js), so the page still reads as a sequence of finished slides. */
(function () {
  'use strict';
  var scenes = Array.prototype.slice.call(document.querySelectorAll('.scene'));
  if (!scenes.length) return;

  function parseRange(s) {
    var m = String(s).split('-');
    return [parseInt(m[0], 10), m.length > 1 ? parseInt(m[1], 10) : Infinity];
  }

  scenes.forEach(function (scene, idx) {
    var items = Array.prototype.slice.call(scene.querySelectorAll('.slide [data-b]')).map(function (el) {
      return { el: el, r: parseRange(el.getAttribute('data-b')) };
    });
    scene._show = function (k) {
      if (scene._at === k) return;
      var prev = scene._at || 0;
      scene._at = k;
      items.forEach(function (it) {
        var visible = it.r[0] <= k && k <= it.r[1];
        it.el.classList.toggle('on', visible);
        it.el.classList.toggle('off', !visible && it.r[0] <= k);  // retired builds fade, not wipe
      });
      scene.querySelectorAll('.step').forEach(function (s) {
        s.classList.toggle('active', parseInt(s.getAttribute('data-step'), 10) === k);
      });
      scene.dispatchEvent(new CustomEvent('build', { detail: { k: k, prev: prev } }));
    };
    scene._show(1);
  });

  /* which card is in the middle of the window */
  var steps = Array.prototype.slice.call(document.querySelectorAll('.scene .step'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var scene = e.target.closest('.scene');
        scene._show(parseInt(e.target.getAttribute('data-step'), 10));
      });
    }, { rootMargin: '-48% 0px -48% 0px' });
    steps.forEach(function (s) { io.observe(s); });
  } else {
    scenes.forEach(function (s) { s._show(99); });
  }

  /* the pill naming the current scene */
  var pill = document.querySelector('.where');
  if (pill && 'IntersectionObserver' in window) {
    var current = null;
    var sections = Array.prototype.slice.call(document.querySelectorAll('.scene, .interlude'));
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) current = e.target; });
      if (current && current.getAttribute('data-title')) {
        pill.innerHTML = '<span class="num">' + (current.getAttribute('data-num') || '') + '</span>' + current.getAttribute('data-title');
        pill.classList.add('on');
      }
    }, { rootMargin: '-50% 0px -50% 0px' });
    sections.forEach(function (s) { io2.observe(s); });
    var landing = document.querySelector('.landing, .contents');
    if (landing) new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) pill.classList.remove('on'); });
    }, { rootMargin: '-50% 0px -50% 0px' }).observe(landing);
    document.querySelectorAll('.contents').forEach(function (c) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) pill.classList.remove('on'); });
      }, { rootMargin: '-50% 0px -50% 0px' }).observe(c);
    });
  }
})();
