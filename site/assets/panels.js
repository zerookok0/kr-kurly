/* ==========================================================================
   KURLY clone — 패널(패션/리빙/뷰티) 카테고리 그리드
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;

  document.addEventListener('DOMContentLoaded', function () {
    var host = K.qs('[data-panel]');
    if (!host) return;
    K.mountLayout({ activeNav: '' });
    var code = host.getAttribute('data-panel-code');
    var grid = K.qs('[data-panel-grid]', host);
    grid.innerHTML = '<div class="k-skel" style="height:200px;grid-column:1/-1"></div>';

    K.api
      .menu()
      .then(function (menu) {
        var roots = (menu && menu.roots) || [];
        var root = roots.filter(function (r) {
          return String(r.code) === String(code);
        })[0];
        if (!root) {
          grid.innerHTML = '<div class="k-empty" style="grid-column:1/-1"><b>카테고리를 찾을 수 없습니다.</b></div>';
          return;
        }
        var kids = root.children || [];
        grid.innerHTML = kids
          .map(function (c) {
            return (
              '<a class="k-card" href="/categories/' + K.esc(c.code) + '">' +
              '<div class="k-card-thumb" style="aspect-ratio:1/0.7;display:grid;place-items:center;background:#f7f7f7">' +
              '<span style="font-size:14px;font-weight:700;color:#5f0080;padding:0 10px;text-align:center">' + K.esc(c.name) + '</span>' +
              '</div>' +
              '<div class="k-card-info"><p class="k-card-name">' + K.esc(c.name) + '</p></div></a>'
            );
          })
          .join('');
      })
      .catch(function () {
        grid.innerHTML = '<div class="k-empty" style="grid-column:1/-1"><b>카테고리를 불러오지 못했습니다.</b></div>';
      });
  });
})(window);
