/* figures.js — figures particular to this page (the rest are drawn by applets.js).
   .fig-asm[data-bpd]: the alternating sign matrix of a BPD (+1 at each r-elbow, -1 at each
   j-elbow, 0 elsewhere), drawn as a grid of the same size as the BPD picture. */
(function () {
  'use strict';
  document.querySelectorAll('.fig-asm[data-bpd]').forEach(function (el) {
    var m = JSON.parse(el.getAttribute('data-bpd')), n = m.length, pad = 0.12;
    var s = '<svg class="asm-svg" viewBox="' + (-pad) + ' ' + (-pad) + ' ' + (n + 2 * pad) + ' ' + (n + 2 * pad) + '" role="img" aria-label="alternating sign matrix">';
    s += '<rect class="asm-bg" x="0" y="0" width="' + n + '" height="' + n + '"/>';
    var g = '';
    for (var k = 1; k < n; k++) g += 'M' + k + ' 0V' + n + 'M0 ' + k + 'H' + n;
    s += '<path class="asm-grid" d="' + g + '"/><rect class="asm-frame" x="0" y="0" width="' + n + '" height="' + n + '"/>';
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var t = m[i][j], v = t === 2 ? 1 : t === 3 ? -1 : 0;
      s += '<text class="asm-' + (v > 0 ? 'p' : v < 0 ? 'm' : 'z') + '" x="' + (j + 0.5) + '" y="' + (i + 0.53) + '">' + (v > 0 ? '1' : v < 0 ? '−1' : '0') + '</text>';
    }
    el.innerHTML = s + '</svg>';
  });
})();
