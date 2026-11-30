/* ==========================================================================
   KURLY clone — 로그인 / 회원가입 / 마이컬리 / 주문완료
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;

  /* ------------------------------- 로그인 ------------------------------- */
  function bootLogin() {
    var host = K.qs('[data-login]');
    if (!host) return;
    var params = new URLSearchParams(location.search);
    var returnUrl = params.get('returnUrl') || params.get('redirect') || '/';

    host.innerHTML =
      '<div class="k-auth">' +
      '<h1>로그인</h1>' +
      '<p class="k-auth-sub">컬리에서 건강한 일상을 만나보세요</p>' +
      '<form class="k-auth-form" data-login-form novalidate>' +
      '<input type="text" name="id" id="login-id" autocomplete="username" placeholder="아이디(이메일)를 입력해주세요" aria-label="아이디">' +
      '<input type="password" name="pw" id="login-pw" autocomplete="current-password" placeholder="비밀번호를 입력해주세요" aria-label="비밀번호">' +
      '<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#888;margin-top:2px">' +
      '<input type="checkbox" name="remember" style="accent-color:#5f0080"> 자동로그인</label>' +
      '<button type="submit" class="k-btn k-btn--purple k-btn--block k-btn--lg" style="margin-top:6px">로그인</button>' +
      '</form>' +
      '<div class="k-auth-links"><a href="/join">아이디 찾기</a><span>|</span><a href="/join">비밀번호 찾기</a></div>' +
      '<div class="k-auth-bottom">아직 회원이 아니신가요? <a href="/join">회원가입</a></div>' +
      '<div style="margin-top:26px;padding-top:18px;border-top:1px solid #eee">' +
      '<p style="font-size:11.5px;color:#aaa;text-align:center;line-height:1.8">' +
      '본 페이지는 데모 환경으로, 등록된 계정이 없어도 아이디와 비밀번호를 입력하면 로그인됩니다.' +
      '</p></div></div>';

    var form = K.qs('[data-login-form]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var id = (K.qs('#login-id').value || '').trim();
      var pw = K.qs('#login-pw').value || '';
      if (!id || !pw) {
        K.toast('아이디와 비밀번호를 입력해주세요.');
        return;
      }
      K.user.set({ id: id, name: id.split('@')[0] || '컬리회원', email: id.indexOf('@') > 0 ? id : '', at: Date.now() });
      K.toast('로그인 성공했습니다.');
      setTimeout(function () {
        location.href = returnUrl;
      }, 400);
    });
  }

  /* ------------------------------- 회원가입 ------------------------------- */
  function bootJoin() {
    var host = K.qs('[data-join]');
    if (!host) return;
    var step = 1;

    function stepsHTML() {
      return (
        '<ol class="k-join-steps">' +
        ['약관동의', '정보입력', '가입완료']
          .map(function (t, i) {
            return '<li class="' + (step === i + 1 ? 'is-active' : '') + '">' + i + 1 + '. ' + t + '</li>';
          })
          .join('') +
        '</ol>'
      );
    }

    function paint() {
      var body = '';
      if (step === 1) {
        body =
          '<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;margin-bottom:10px">' +
          '<input type="checkbox" data-agree-all style="accent-color:#5f0080"> 전체 동의</label>' +
          '<div class="k-terms-box">' +
          '컬리 이용약관\n\n제1조 (목적) 본 약관은 주식회사 컬리가 운영하는 컬리(이하 "회사")의 인터넷 쇼핑몰에서 제공하는 서비스의 이용과 관련하여 회사와 회원 간의 권리·의무 및 책임사항을 규정함을 목적으로 합니다.\n\n' +
          '제2조 (정의) "회원"이란 회사가 제공하는 서비스에 접속하여 본 약관에 따라 회원가입을 하고 회사와 이용계약을 체결한 자를 말합니다.\n\n' +
          '제3조 (약관의効力) 본 약관은 회원이 동의한 때부터効力を発生します。\n' +
          '</div>' +
          '<div style="display:grid;gap:8px;margin-top:14px;font-size:12.5px;color:#666">' +
          '<label><input type="checkbox" data-agree required style="accent-color:#5f0080"> 이용약관 동의 (필수)</label>' +
          '<label><input type="checkbox" data-agree required style="accent-color:#5f0080"> 개인정보 수집·이용 동의 (필수)</label>' +
          '<label><input type="checkbox" data-agree required style="accent-color:#5f0080"> 만 14세 이상입니다 (필수)</label>' +
          '<label><input type="checkbox" data-agree style="accent-color:#5f0080"> 마케팅 정보 수신 동의 (선택)</label>' +
          '</div>' +
          '<button type="button" class="k-btn k-btn--purple k-btn--block k-btn--lg" style="margin-top:18px" data-next>다음</button>';
      } else if (step === 2) {
        body =
          '<form class="k-auth-form" data-join-form novalidate>' +
          '<input type="text" name="name" placeholder="이름" aria-label="이름" required>' +
          '<input type="text" name="id" placeholder="아이디(이메일)" aria-label="아이디" required>' +
          '<input type="password" name="pw" placeholder="비밀번호 (영문+숫자 8자 이상)" aria-label="비밀번호" required>' +
          '<input type="password" name="pw2" placeholder="비밀번호 확인" aria-label="비밀번호 확인" required>' +
          '<input type="tel" name="phone" placeholder="휴대폰 번호 (- 없이)" aria-label="휴대폰" required>' +
          '<input type="text" name="zip" placeholder="우편번호" aria-label="우편번호">' +
          '<input type="text" name="addr" placeholder="주소" aria-label="주소">' +
          '<input type="text" name="addr2" placeholder="상세주소" aria-label="상세주소">' +
          '<button type="submit" class="k-btn k-btn--purple k-btn--block k-btn--lg" style="margin-top:8px">가입하기</button>' +
          '</form>';
      } else {
        var u = K.user.get() || {};
        body =
          '<div style="text-align:center;padding:20px 0">' +
          '<div class="k-order-done-icon" style="margin:0 auto 16px">' + K.icon.check + '</div>' +
          '<h2 style="font-size:20px;font-weight:700">회원가입이 완료되었습니다</h2>' +
          '<p style="margin-top:8px;font-size:13px;color:#888">' + esc(u.name || '') + '님, 컬리에 오신 것을 환영합니다.</p>' +
          '<div style="display:flex;gap:8px;justify-content:center;margin-top:22px">' +
          '<a class="k-btn k-btn--outline" href="/">메인으로</a>' +
          '<a class="k-btn k-btn--purple" href="/mypage">마이컬리</a>' +
          '</div></div>';
      }
      host.innerHTML = '<div class="k-auth" style="max-width:520px"><h1>회원가입</h1>' + stepsHTML() + body + '</div>';
      bind();
    }

    function bind() {
      var next = K.qs('[data-next]');
      if (next) {
        next.addEventListener('click', function () {
          var required = K.qsa('[data-agree][required]');
          var ok = required.every(function (c) {
            return c.checked;
          });
          if (!ok) {
            K.toast('필수 약관에 동의해주세요.');
            return;
          }
          step = 2;
          paint();
        });
      }
      var all = K.qs('[data-agree-all]');
      if (all) {
        all.addEventListener('change', function () {
          K.qsa('[data-agree]').forEach(function (c) {
            c.checked = all.checked;
          });
        });
      }
      var form = K.qs('[data-join-form]');
      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var data = {};
          Array.prototype.forEach.call(form.elements, function (el) {
            if (el.name) data[el.name] = el.value.trim();
          });
          if (!data.name || !data.id || !data.pw) {
            K.toast('필수 정보를 입력해주세요.');
            return;
          }
          if (data.pw !== data.pw2) {
            K.toast('비밀번호가 일치하지 않습니다.');
            return;
          }
          K.user.set({
            id: data.id,
            name: data.name,
            email: data.id.indexOf('@') > 0 ? data.id : '',
            phone: data.phone,
            addr: [data.addr, data.addr2].filter(Boolean).join(' '),
            at: Date.now(),
          });
          step = 3;
          paint();
        });
      }
    }

    paint();
  }

  /* ------------------------------- 마이컬리 ------------------------------- */
  function bootMypage() {
    var host = K.qs('[data-mypage]');
    if (!host) return;
    var u = K.user.get();
    if (!u) {
      host.innerHTML =
        '<div class="k-container"><div class="k-empty" style="padding:100px 0"><b>로그인이 필요합니다.</b>' +
        '<a class="k-btn k-btn--purple" style="margin-top:18px" href="/login?returnUrl=/mypage">로그인</a></div></div>';
      return;
    }
    var orders = [];
    try {
      orders = JSON.parse(localStorage.getItem('kurly_orders_v1') || '[]');
    } catch (e) {}
    host.innerHTML =
      '<div class="k-container"><div class="k-mypage">' +
      '<nav class="k-mypage-nav">' +
      '<a href="/mypage" class="is-active">주문내역</a>' +
      '<a href="/mypage">배송조회</a>' +
      '<a href="/mypage">찜한 상품</a>' +
      '<a href="/mypage">쿠폰</a>' +
      '<a href="/mypage">적립금</a>' +
      '<a href="/mypage">개인정보 수정</a>' +
      '<a href="#" data-logout>로그아웃</a>' +
      '</nav>' +
      '<div>' +
      '<div class="k-mypage-card">' +
      '<h2>' + esc(u.name || '회원') + '님 <span style="font-size:12px;color:#999;font-weight:400">' + esc(u.id || '') + '</span></h2>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center;font-size:12px;color:#888">' +
      '<div style="padding:14px;border-radius:8px;background:#fafafa">쿠폰<br><b style="font-size:18px;color:#5f0080">3</b>장</div>' +
      '<div style="padding:14px;border-radius:8px;background:#fafafa">적립금<br><b style="font-size:18px;color:#5f0080">2,400</b>원</div>' +
      '<div style="padding:14px;border-radius:8px;background:#fafafa">등급<br><b style="font-size:18px;color:#5f0080">' + (u.grade || 'VIP') + '</b></div>' +
      '</div></div>' +
      '<div class="k-mypage-card"><h2>최근 주문내역</h2>' +
      (orders.length
        ? orders
            .slice(0, 5)
            .map(function (o) {
              return (
                '<a class="k-order-row" href="/order/' + esc(o.order_number) + '">' +
                '<img src="' + esc((o.items && o.items[0] && o.items[0].img) || '') + '" alt="">' +
                '<span><span class="k-order-no">' + esc(o.order_number) + '</span><br>' +
                esc(new Date(o.at || Date.now()).toLocaleDateString('ko-KR')) + ' · ' + won(o.total || 0) + '</span>' +
                '<span class="k-order-status">' + esc(o.status || '결제완료') + '</span></a>'
              );
            })
            .join('')
        : '<div class="k-empty" style="padding:36px 0">주문 내역이 없습니다.</div>') +
      '</div></div></div></div>';

    var logout = K.qs('[data-logout]');
    if (logout) {
      logout.addEventListener('click', function (e) {
        e.preventDefault();
        K.user.logout();
      });
    }
  }

  /* ------------------------------- 주문완료 ------------------------------- */
  function bootOrder() {
    var host = K.qs('[data-order]');
    if (!host) return;
    var m = location.pathname.match(/\/order\/([^/?#]+)/);
    var orderNo = m ? decodeURIComponent(m[1]) : '';
    var orders = [];
    try {
      orders = JSON.parse(localStorage.getItem('kurly_orders_v1') || '[]');
    } catch (e) {}
    var order =
      orders.filter(function (o) {
        return String(o.order_number) === String(orderNo);
      })[0] || { order_number: orderNo, items: [], total: 0, at: Date.now() };

    host.innerHTML =
      '<div class="k-container"><div class="k-order-done">' +
      '<div class="k-order-done-icon">' + K.icon.check + '</div>' +
      '<h1>주문이 완료되었습니다</h1>' +
      '<p class="k-order-done-sub">주문번호 <b>' + esc(order.order_number) + '</b> · ' + esc(new Date(order.at || Date.now()).toLocaleString('ko-KR')) + '</p>' +
      '<div class="k-order-box"><dl>' +
      '<dt>주문번호</dt><dd>' + esc(order.order_number) + '</dd>' +
      '<dt>결제금액</dt><dd>' + won(order.total || 0) + '</dd>' +
      '<dt>결제수단</dt><dd>' + esc(order.pay || '신용카드') + '</dd>' +
      '<dt>배송방법</dt><dd>' + esc(order.delivery || '샛별배송') + '</dd>' +
      (order.store ? '<dt>픽업지점</dt><dd>' + esc(order.store) + '</dd>' : '') +
      '<dt>주문상태</dt><dd>결제완료 · 상품준비중</dd>' +
      '</dl>' +
      ((order.items || []).length
        ? '<div style="margin-top:16px;border-top:1px solid #eee;padding-top:14px">' +
          order.items
            .map(function (it) {
              return (
                '<div class="k-co-item" style="margin-bottom:8px"><img src="' + esc(it.img || '') + '" alt="">' +
                '<span class="k-co-item-name">' + esc(it.name) + '</span>' +
                '<span>' + it.qty + '개</span></div>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div>' +
      '<div style="display:flex;gap:8px;justify-content:center;margin-top:24px">' +
      '<a class="k-btn k-btn--outline" href="/mypage">주문내역 보기</a>' +
      '<a class="k-btn k-btn--purple" href="/">쇼핑 계속하기</a>' +
      '</div></div></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    K.mountLayout({ activeNav: '' });
    bootLogin();
    bootJoin();
    bootMypage();
    bootOrder();
  });
})(window);
