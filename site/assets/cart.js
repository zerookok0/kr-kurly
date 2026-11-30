/* ==========================================================================
   KURLY clone — 장바구니
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;
  var ICON = K.icon;

  function groupBy(items) {
    var map = {};
    items.forEach(function (it) {
      var key = it.deliveryType === 'PARCEL' ? 'PARCEL' : 'DAWN';
      (map[key] = map[key] || []).push(it);
    });
    return map;
  }

  var LABEL = { DAWN: '샛별배송', PARCEL: '택배배송' };

  function rowHTML(it) {
    var key = K.cart.key(it);
    return (
      '<div class="k-cart-row" data-key="' + esc(key) + '">' +
      '<a href="/goods/' + esc(it.no) + '"><img src="' + esc(it.img) + '" alt="' + esc(it.name) + '" loading="lazy"></a>' +
      '<div class="k-cart-info">' +
      '<a class="k-cart-name" href="/goods/' + esc(it.no) + '">' + esc(it.name) + '</a>' +
      (it.opt ? '<div class="k-cart-opt">옵션: ' + esc(it.opt) + '</div>' : '') +
      '<div class="k-cart-foot">' +
      '<span class="k-stepper">' +
      '<button type="button" data-cart-qty="-1" aria-label="수량 감소">' + ICON.minus + '</button>' +
      '<input type="text" inputmode="numeric" value="' + it.qty + '" data-cart-input aria-label="수량">' +
      '<button type="button" data-cart-qty="1" aria-label="수량 증가">' + ICON.plus + '</button>' +
      '</span>' +
      '<span class="k-cart-price"><b>' + won(it.price * it.qty) + '</b>' +
      (it.listPrice > it.price ? '<span>' + won(it.listPrice * it.qty) + '</span>' : '') +
      '</span>' +
      '</div>' +
      '<div style="margin-top:8px"><button type="button" class="k-cart-remove" data-cart-remove>삭제</button></div>' +
      '</div></div>'
    );
  }

  function summaryHTML() {
    var s = K.cart.state();
    return (
      '<aside class="k-summary">' +
      '<h3>결제금액</h3>' +
      '<div class="k-summary-row"><span>상품금액</span><b>' + won(s.listTotal) + '</b></div>' +
      '<div class="k-summary-row"><span>상품할인금액</span><b style="color:#fa622f">-' + won(s.listTotal - s.total) + '</b></div>' +
      '<div class="k-summary-row"><span>배송비</span><b>' + (s.shipping ? won(s.shipping) : '무료') + '</b></div>' +
      '<div class="k-summary-total"><span>결제예정금액</span><b>' + won(s.payTotal) + '</b></div>' +
      '<button type="button" class="k-btn k-btn--purple k-btn--block k-btn--lg" data-go-checkout>주문하기</button>' +
      '<p style="margin-top:10px;font-size:11px;color:#999;line-height:1.6">' +
      (s.total >= K.FREE_SHIP ? '무료배송 적용' : K.fmt(K.FREE_SHIP - s.total) + '원 더 담으면 무료배송') +
      '</p></aside>'
    );
  }

  function paint() {
    var host = K.qs('[data-cart]');
    if (!host) return;
    var s = K.cart.state();
    if (!s.items.length) {
      host.innerHTML =
        '<div class="k-container"><h1 class="k-cart-title">장바구니</h1>' +
        '<div class="k-empty"><b>장바구니에 담긴 상품이 없습니다.</b>' +
        '<a class="k-btn k-btn--purple" style="margin-top:18px" href="/">상품 보러가기</a></div></div>';
      return;
    }
    var groups = groupBy(s.items);
    host.innerHTML =
      '<div class="k-container"><h1 class="k-cart-title">장바구니 <span style="font-size:14px;color:#999;font-weight:400">' + s.count + '개</span></h1>' +
      '<div class="k-cart-layout">' +
      '<div>' +
      Object.keys(groups)
        .map(function (type) {
          return (
            '<section class="k-cart-group">' +
            '<div class="k-cart-group-head">' + ICON.truck + LABEL[type] + '</div>' +
            groups[type].map(rowHTML).join('') +
            '</section>'
          );
        })
        .join('') +
      '</div>' +
      summaryHTML() +
      '</div></div>';
    bind();
  }

  function bind() {
    var host = K.qs('[data-cart]');
    if (!host) return;
    host.addEventListener('click', function (e) {
      var t = e.target;
      var row = t.closest && t.closest('[data-key]');
      if (t.closest && t.closest('[data-cart-remove]')) {
        K.cart.remove(row.getAttribute('data-key'));
        paint();
        return;
      }
      var step = t.closest && t.closest('[data-cart-qty]');
      if (step) {
        var key = row.getAttribute('data-key');
        var cur = K.cart.items().filter(function (it) {
          return K.cart.key(it) === key;
        })[0];
        if (cur) K.cart.setQty(key, cur.qty + Number(step.getAttribute('data-cart-qty')));
        paint();
        return;
      }
      if (t.closest && t.closest('[data-go-checkout]')) {
        location.href = '/checkout';
      }
    });
    host.addEventListener('change', function (e) {
      var input = e.target.closest && e.target.closest('[data-cart-input]');
      if (!input) return;
      var row = input.closest('[data-key]');
      K.cart.setQty(row.getAttribute('data-key'), K.num(input.value) || 1);
      paint();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    K.mountLayout({ activeNav: '' });
    paint();
  });
})(window);
