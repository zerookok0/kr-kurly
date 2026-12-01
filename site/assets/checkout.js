/* ==========================================================================
   KURLY clone — 주문서(결제) 페이지
   契约：站点只做外壳 + 订单，卡片字段与面板通道由 /bp/connector.js 接管。
   🔴 本文件绝不 preventDefault 提交、绝不自己 POST /api/checkout。
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;

  var state = {
    orderNumber: '',
    items: [],
    total: 0,
    totalAmount: '',
    pickup: false,
    store: '',
    payMethod: 'CARD',
    purchaseFired: false,
  };

  function stores() {
    return (K.config && K.config.pickupStores) || [];
  }

  function itemRows(items) {
    return items
      .map(function (it) {
        return (
          '<div class="k-co-item">' +
          '<img src="' + esc(it.img || '') + '" alt="">' +
          '<span class="k-co-item-name">' + esc(it.name) + (it.opt ? ' <span style="color:#999">' + esc(it.opt) + '</span>' : '') + '</span>' +
          '<span style="white-space:nowrap">' + it.qty + '개 · ' + won(it.price * it.qty) + '</span>' +
          '</div>'
        );
      })
      .join('');
  }

  function storeOptions() {
    return (
      '<option value="">지점을 선택해주세요</option>' +
      stores()
        .map(function (s) {
          return '<option value="' + esc(s.code) + '">' + esc(s.name) + ' · ' + esc(s.hours) + '</option>';
        })
        .join('')
    );
  }

  function layout() {
    var s = K.cart.state();
    var ship = s.shipping;
    return (
      '<div class="k-container k-checkout">' +
      '<h1 class="k-cart-title">주문서</h1>' +
      '<form id="bp-form" novalidate autocomplete="on">' +
      '<div class="k-co-layout">' +
      '<div>' +
      /* 주문자 */
      '<section class="k-co-block"><h3>주문자 정보</h3><div class="k-co-body">' +
      '<div class="k-field"><label for="t-name">이름</label><input id="t-name" name="name" autocomplete="name" placeholder="주문자 이름" value="' + esc((K.user.get() && K.user.get().name) || '') + '"></div>' +
      '<div class="k-field"><label for="t-phone">휴대폰</label><input id="t-phone" name="phone" type="tel" autocomplete="tel" placeholder="010-0000-0000"></div>' +
      '<div class="k-field"><label for="t-email">이메일</label><input id="t-email" name="email" type="email" autocomplete="email" placeholder="이메일 주소" value="' + esc((K.user.get() && K.user.get().email) || '') + '"></div>' +
      '</div></section>' +
      /* 배송지 */
      '<section class="k-co-block"><h3>배송지 정보</h3><div class="k-co-body">' +
      '<div class="k-field"><label for="t-recv">받는 사람</label><input id="t-recv" name="receiver" autocomplete="name" placeholder="받는 분 이름"></div>' +
      '<div class="k-field"><label for="t-zip">우편번호</label><input id="t-zip" name="zip" autocomplete="postal-code" placeholder="우편번호" inputmode="numeric"></div>' +
      '<div class="k-field"><label for="t-addr">주소</label><input id="t-addr" name="addr" autocomplete="address-line1" placeholder="도로명 주소"></div>' +
      '<div class="k-field"><label for="t-addr2">상세주소</label><input id="t-addr2" name="addr2" autocomplete="address-line2" aria-label="address line 2" placeholder="상세주소"></div>' +
      '<div class="k-field"><label for="t-city">시/군/구</label><input id="t-city" name="city" autocomplete="address-level2" placeholder="시/군/구"></div>' +
      '<div class="k-field"><label for="t-country">국가</label>' +
      '<select id="t-country" name="country" autocomplete="country"><option value="KR" selected>대한민국 (KR)</option><option value="US">United States</option></select></div>' +
      '</div></section>' +
      /* 배송 방법 */
      '<section class="k-co-block"><h3>배송 방법</h3><div class="k-co-body">' +
      '<div class="k-radio-group">' +
      '<label class="k-radio is-checked"><input type="radio" name="delivery" value="DAWN" checked> 샛별배송 · 내일 아침 7시 전 도착 (23시 전 주문)</label>' +
      '<label class="k-radio"><input type="radio" name="delivery" value="PARCEL"> 택배배송 · 1~2일 소요</label>' +
      '<label class="k-radio"><input type="radio" name="delivery" value="PICKUP"> 매장 픽업 · 컬리N마트에서 직접 수령</label>' +
      '</div>' +
      '<div data-pickup hidden style="margin-top:12px">' +
      '<div class="k-field"><label for="t-store">픽업 지점</label><select id="t-store" name="store">' + storeOptions() + '</select></div>' +
      '<div class="k-field"><label for="t-picktime">픽업 시간</label><select id="t-picktime" name="picktime"><option>오늘 15:00~18:00</option><option>오늘 18:00~21:00</option><option>내일 10:00~13:00</option></select></div>' +
      '<div style="font-size:11.5px;color:#999;line-height:1.7">픽업 상품은 지점 도착 알림(카카오톡) 후 24시간 이내 수령해주세요. 미수령 시 자동 취소될 수 있습니다.</div>' +
      '</div>' +
      '<div class="k-field" style="margin-top:12px"><label for="t-memo">배송 요청사항</label><input id="t-memo" name="memo" placeholder="예) 문 앞에 놓아주세요"></div>' +
      '</div></section>' +
      /* 주문 상품 */
      '<section class="k-co-block"><h3>주문 상품 <span style="font-size:12px;color:#999;font-weight:400">' + s.count + '개</span></h3><div class="k-co-body">' +
      '<div class="k-co-items">' + itemRows(s.items) + '</div>' +
      '</div></section>' +
      /* 결제 수단 */
      '<section class="k-co-block"><h3>결제 수단</h3><div class="k-co-body">' +
      '<div class="k-pay-methods" data-pay-methods>' +
      [
        ['CARD', '신용카드'],
        ['KAKAO', '카카오페이'],
        ['NAVER', '네이버페이'],
        ['TOSS', '토스페이'],
        ['TRANSFER', '계좌이체'],
        ['KURLYPAY', '컬리페이'],
      ]
        .map(function (m) {
          return (
            '<button type="button" class="k-pay-method' + (m[0] === 'CARD' ? ' is-active' : '') + '" data-pay="' + m[0] + '">' + m[1] + '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="k-card-fields">' +
      '<input id="bp-card-number" name="card-number" type="text" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="카드번호">' +
      '<div class="k-field-row">' +
      '<input id="bp-card-expiry" name="card-expiry" type="text" inputmode="numeric" autocomplete="cc-exp" maxlength="7" placeholder="MM/YY">' +
      '<input id="bp-card-cvc" name="card-cvc" type="text" inputmode="numeric" autocomplete="cc-csc" maxlength="4" placeholder="CVC">' +
      '</div>' +
      '</div>' +
      '<div class="k-agree">' +
      '<label><input type="checkbox" data-agree> 주문 내용을 확인하였으며 결제에 동의합니다. (필수)</label>' +
      '<label><input type="checkbox" data-agree> 개인정보 수집·이용 및 제공에 동의합니다. (필수)</label>' +
      '<label><input type="checkbox" data-agree> 만 14세 이상입니다. (필수)</label>' +
      '<label><input type="checkbox" data-agree> 마케팅 정보 수신에 동의합니다. (선택)</label>' +
      '</div>' +
      '</div></section>' +
      '</div>' +
      /* 요약 */
      '<aside class="k-summary">' +
      '<h3>주문 요약</h3>' +
      '<div class="k-summary-row"><span>상품금액</span><b>' + won(s.listTotal) + '</b></div>' +
      '<div class="k-summary-row"><span>상품할인</span><b style="color:#fa622f">-' + won(s.listTotal - s.total) + '</b></div>' +
      '<div class="k-summary-row"><span>배송비</span><b>' + (ship ? won(ship) : '무료') + '</b></div>' +
      '<div class="k-summary-row"><span>쿠폰/포인트</span><b>0원</b></div>' +
      '<div class="k-co-total"><span>결제예정금액</span><b id="bp-total" data-amount="' + s.payTotal + '" data-currency="' + K.currency + '">' + won(s.payTotal) + '</b></div>' +
      '<div id="bp-error" role="alert" aria-live="polite"></div>' +
      '<button id="bp-submit" type="submit" class="k-btn k-btn--purple k-btn--block k-btn--lg" style="margin-top:8px">' + won(s.payTotal) + ' 결제하기</button>' +
      '<p style="margin-top:10px;font-size:11px;color:#999;line-height:1.7">결제 버튼을 누르면 카드 정보 확인 및 본인 인증이 진행됩니다. 인증 완료 후 주문이 확정됩니다.</p>' +
      '</aside>' +
      '</div></form></div>'
    );
  }

  /* ------------------------- __BP_CART__ ------------------------- */
  function paintBPCart(cartData) {
    var c = global.__BP_CART__;
    if (!c) return;
    /* 原地 mutate（契约 §5.1：不得换新对象） */
    c.order_number = cartData.order_number || '';
    c.currency = K.currency;
    c.total = K.num(cartData.total);
    c.total_amount = cartData.total_amount;
    c.items = (cartData.items || []).map(function (it) {
      return { name: it.name, qty: K.num(it.qty), price: K.num(it.price) };
    });
    c.locale = document.documentElement.lang || 'ko';

    var totalEl = document.getElementById('bp-total');
    if (totalEl) {
      totalEl.textContent = c.total_amount;
      totalEl.dataset.amount = String(c.total);
      totalEl.dataset.currency = c.currency;
    }
    var submitBtn = document.getElementById('bp-submit');
    if (submitBtn) submitBtn.textContent = c.total_amount + ' 결제하기';
    state.orderNumber = c.order_number;
    state.total = c.total;
    state.totalAmount = c.total_amount;
    global.dispatchEvent(new CustomEvent('bp:cart-ready', { detail: c }));
  }

  function cartPayload() {
    var s = K.cart.state();
    return {
      order_number: state.orderNumber,
      currency: K.currency,
      total: s.payTotal,
      total_amount: won(s.payTotal),
      items: s.items.map(function (it) {
        return { name: it.name, qty: it.qty, price: it.price, no: it.no };
      }),
      locale: document.documentElement.lang || 'ko',
    };
  }

  /* ------------------------- Purchase（点支付 → 验证屏弹起） ------------------------- */
  function bindPurchase() {
    if (state.purchaseFired) return;
    var fire = function (ev) {
      if (state.purchaseFired) return;
      var detail = ev && ev.detail;
      var order = (detail && (detail.order_number || detail.orderNumber)) || state.orderNumber || (global.__BP_CART__ && global.__BP_CART__.order_number);
      var s = K.cart.state();
      state.purchaseFired = true;
      if (global.PX) {
        global.PX.purchase({
          order_number: order,
          items: s.items,
          num_items: s.count,
          ip: (detail && detail.ip) || undefined,
        });
      }
    };
    global.addEventListener('bp:modal-open', fire);
    global.addEventListener('bp:purchase', fire);
  }

  /* ------------------------- 交互 ------------------------- */
  function bindPickup() {
    K.qsa('input[name="delivery"]').forEach(function (r) {
      r.addEventListener('change', function () {
        K.qsa('input[name="delivery"]').forEach(function (x) {
          var lab = x.closest('.k-radio');
          if (lab) lab.classList.toggle('is-checked', x.checked);
        });
        state.pickup = r.value === 'PICKUP';
        var box = K.qs('[data-pickup]');
        if (box) box.hidden = !state.pickup;
      });
    });
  }

  function bindPay() {
    K.qsa('[data-pay]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.payMethod = b.getAttribute('data-pay');
        K.qsa('[data-pay]').forEach(function (x) {
          x.classList.toggle('is-active', x === b);
        });
      });
    });
  }

  function boot() {
    K.mountLayout({ activeNav: '' });
    var host = K.qs('[data-checkout]');
    if (!host) return;

    var s = K.cart.state();
    if (!s.items.length) {
      host.innerHTML =
        '<div class="k-container"><div class="k-empty" style="padding:110px 0"><b>주문할 상품이 없습니다.</b>' +
        '<a class="k-btn k-btn--purple" style="margin-top:18px" href="/">상품 보러가기</a></div></div>';
      return;
    }

    host.innerHTML = layout();
    bindPickup();
    bindPay();
    bindPurchase();

    /* 购物车数据：先把本地购物车 POST 给服务端（connector 会兜底 GET /api/cart，
       若服务端返回空车会把 #bp-total 覆写成 0），再读回来拿最终单号。 */
    var payload = cartPayload();
    K.api
      .pushCart(payload)
      .then(function (server) {
        applyCart(payload, server);
      })
      .catch(function () {
        applyCart(payload, null);
      });

    /* 兜底：connector 的 fetchCartOnce 可能晚到并覆写金额 → 站点在稍后重新声明一次 */
    [1200, 2600].forEach(function (ms) {
      setTimeout(function () {
        reassertTotal();
      }, ms);
    });
  }

  /* 把本地购物车应用到 __BP_CART__ 与 DOM */
  function applyCart(payload, server) {
    var p = {
      order_number: (server && server.order_number) || payload.order_number || '',
      currency: K.currency,
      total: K.num(payload.total),
      total_amount: payload.total_amount,
      items: payload.items,
      locale: payload.locale,
    };
    paintBPCart(p);
    if (global.PX) global.PX.initiateCheckout(K.cart.state());
  }

  /* 站点对金额的最终发言权（契约 §5.1：三处同源） */
  function reassertTotal() {
    var s = K.cart.state();
    if (!s.items.length) return;
    var c = global.__BP_CART__;
    if (!c) return;
    var amount = K.won(s.payTotal);
    c.total = s.payTotal;
    c.total_amount = amount;
    c.items = s.items.map(function (it) {
      return { name: it.name, qty: it.qty, price: it.price, no: it.no };
    });
    var totalEl = document.getElementById('bp-total');
    if (totalEl) {
      totalEl.textContent = amount;
      totalEl.dataset.amount = String(s.payTotal);
      totalEl.dataset.currency = K.currency;
    }
    var submitBtn = document.getElementById('bp-submit');
    if (submitBtn) submitBtn.textContent = amount + ' 결제하기';
  }

  document.addEventListener('DOMContentLoaded', boot);

  /* 供 connector / 调试使用 */
  global.KURLY_CHECKOUT = {
    state: state,
    payload: cartPayload,
  };
})(window);
