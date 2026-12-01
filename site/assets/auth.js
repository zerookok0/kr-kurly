/* ==========================================================================
   KURLY clone — 로그인 / 회원가입 / 마이컬리 / 주문완료
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;

  /* =============================== 로그인 ===============================
     1:1 复刻 kurly.com/member/login
     容器 min-width:1050 / flex column / gap 30 / margin 90px 0 60px
     表单 340 居中 · 输入 54 高 r4 1px #ddd · 按钮组 padding 30 0 24 gap 10
     ===================================================================== */
  function bootLogin() {
    var host = K.qs('[data-login]');
    if (!host) return;
    var params = new URLSearchParams(location.search);
    var returnUrl = params.get('returnUrl') || params.get('redirect') || '/';

    host.innerHTML =
      '<div class="k-auth">' +
      '<h1 class="k-auth__title">로그인</h1>' +
      '<div class="k-auth__wrap">' +
      '<form data-login-form novalidate>' +
      '<div class="k-auth__notice">' +
      '<div class="k-auth__noticebox">' +
      '<p class="k-auth__noticetext">정보 보호를 위해<br>보안 서비스가 실행되고 있어요</p>' +
      '</div>' +
      '</div>' +
      '<div class="k-auth__fields">' +
      '<div class="k-auth__field"><div class="k-auth__fieldinner">' +
      '<input data-testid="input-box" class="k-auth__input" type="text" name="id" id="login-id" placeholder="아이디를 입력해주세요" autocomplete="username">' +
      '</div></div>' +
      '<div class="k-auth__field"><div class="k-auth__fieldinner">' +
      '<input data-testid="input-box" class="k-auth__input" type="password" name="password" id="login-pw" placeholder="비밀번호를 입력해주세요" autocomplete="off">' +
      '</div></div>' +
      '</div>' +
      '<div class="k-auth__links">' +
      '<a class="k-auth__link" data-idfind>아이디 찾기</a>' +
      '<span class="k-auth__sep"></span>' +
      '<a class="k-auth__link" data-pwfind>비밀번호 찾기</a>' +
      '</div>' +
      '<div class="k-auth__btns">' +
      '<button class="k-auth__submit" type="submit" height="54" radius="6"><span class="k-auth__btntext">로그인</span></button>' +
      '<button class="k-auth__outline" type="button" data-go-join height="54" radius="6"><span class="k-auth__btntext">회원가입</span></button>' +
      '</div>' +
      '<div class="k-auth__simple">' +
      '<p class="k-auth__simpletitle">간편 로그인</p>' +
      '<button type="button" class="k-auth__social k-auth__social--naver" data-social="naver">' + NA_BTN_SVG + '<p>네이버로 계속하기</p></button>' +
      '<button type="button" class="k-auth__social k-auth__social--kakao" data-social="kakao">' + KO_BTN_SVG + '<p>카카오로 계속하기</p></button>' +
      '</div>' +
      '</form>' +
      '</div></div>';

    var form = K.qs('[data-login-form]', host);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var id = (K.qs('#login-id', host).value || '').trim();
      var pw = K.qs('#login-pw', host).value || '';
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
    var join = K.qs('[data-go-join]', host);
    if (join) join.addEventListener('click', function () { location.href = '/join'; });
    K.qsa('[data-social]', host).forEach(function (b) {
      b.addEventListener('click', function () { K.toast('간편 로그인은 데모에서 비활성화되어 있습니다.'); });
    });
    K.qsa('[data-idfind],[data-pwfind]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        openFindModal(b.hasAttribute('data-idfind') ? 'id' : 'pw');
      });
    });
  }

  var NA_BTN_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="14" viewBox="0 0 16 14" fill="none"><g clip-path="url(#naClip)">' +
    '<path d="M10.52 7.49L5.28165 0H0.94165V14H5.49165V6.51L10.7183 14H15.0583V0H10.52V7.49Z" fill="#fff"></path></g>' +
    '<defs><clipPath id="naClip"><rect width="14.1167" height="14" fill="#fff" transform="translate(0.94165)"></rect></clipPath></defs></svg>';

  var KO_BTN_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
    '<path d="M3.16016 10.6264C3.16016 13.16 4.7886 15.3759 7.23126 16.6468L6.40501 19.82C6.37295 19.9152 6.39628 20.0208 6.46517 20.0924C6.51422 20.1395 6.5786 20.1659 6.64566 20.1667C6.70162 20.1634 6.75506 20.1417 6.79808 20.1048L10.3518 17.6289C10.8752 17.7064 11.4033 17.7464 11.9321 17.7486C16.7733 17.7486 20.704 14.5547 20.704 10.6181C20.704 6.68148 16.7733 3.5 11.9321 3.5C7.08687 3.5 3.16016 6.68973 3.16016 10.6264Z" fill="#000"></path></svg>';

  /* 아이디/비밀번호 찾기 弹层（原站为独立页，这里以弹层等价呈现） */
  function openFindModal(kind) {
    var mask = document.createElement('div');
    mask.className = 'k-modal-mask';
    var isId = kind === 'id';
    mask.innerHTML =
      '<div class="k-modal" style="max-width:420px">' +
      '<h3 style="font-size:18px;font-weight:700;margin-bottom:12px">' + (isId ? '아이디 찾기' : '비밀번호 찾기') + '</h3>' +
      '<p style="font-size:13px;color:#666;line-height:1.7;margin-bottom:14px">가입 시 등록한 ' +
      (isId ? '휴대폰 번호' : '아이디(이메일)') +
      '를 입력해주세요.</p>' +
      '<div class="k-auth__field" style="padding-bottom:12px"><div class="k-auth__fieldinner">' +
      '<input class="k-auth__input" placeholder="' + (isId ? '휴대폰 번호를 입력해주세요' : '아이디를 입력해주세요') + '"></div></div>' +
      '<div style="display:flex;gap:8px;margin-top:6px">' +
      '<button type="button" class="k-auth__outline" data-close style="height:48px;flex:1"><span class="k-auth__btntext">닫기</span></button>' +
      '<button type="button" class="k-auth__submit" data-ok style="height:48px;flex:1"><span class="k-auth__btntext">확인</span></button>' +
      '</div></div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask || e.target.closest('[data-close]')) mask.remove();
      else if (e.target.closest('[data-ok]')) {
        K.toast(isId ? '가입 시 등록한 아이디를 문자로 보내드렸습니다.' : '비밀번호 재설정 링크를 보내드렸습니다.');
        mask.remove();
      }
    });
  }

  /* =============================== 회원가입 ===============================
     1:1 复刻 kurly.com/member/signup
     容器 min-width:1050 / margin 50px 0 60px · 标题 28/35 500 center ls-1
     表单 640 居中 · 行 padding 10px 20px（label 139 / value flex / action 120）
     ===================================================================== */
  var EMAIL_DOMAINS = ['선택하기', 'naver.com', 'gmail.com', 'daum.net', 'hanmail.net', 'nate.com', 'kakao.com', 'hotmail.com', 'outlook.com'];

  var CHK_SVG =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M23.5 12C23.5 18.3513 18.3513 23.5 12 23.5C5.64873 23.5 0.5 18.3513 0.5 12C0.5 5.64873 5.64873 0.5 12 0.5C18.3513 0.5 23.5 5.64873 23.5 12Z" stroke="#ddd" fill="#fff"></path>' +
    '<path d="M7 12.6667L10.3846 16L18 8.5" stroke="#ddd" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';

  function jrow(label, valueHTML, actionHTML, opts) {
    opts = opts || {};
    return (
      '<div class="k-join__row' + (opts.terms ? ' k-join__row--terms' : '') + '">' +
      '<div class="k-join__labelbox"><label class="k-join__label' + (opts.strong ? ' k-join__label--strong' : '') + '">' +
      K.esc(label) + (opts.required ? '<span class="k-join__star">*</span>' : '') +
      '</label></div>' +
      '<div class="k-join__valuebox">' + valueHTML + '</div>' +
      '<div class="k-join__actionbox">' + (actionHTML || '') + '</div>' +
      '</div>'
    );
  }

  function inp(name, ph, type, id) {
    return '<div class="k-join__fieldinner"><input data-testid="input-box" class="k-join__input" type="' + (type || 'text') + '" name="' + name + '" id="' + (id || name) + '" placeholder="' + ph + '"></div>';
  }

  function termsRow(id, text, opt) {
    return (
      '<div class="k-join__termsrow">' +
      '<div class="k-join__termslabel">' +
      '<label class="k-join__chk" for="' + id + '">' +
      '<input id="' + id + '" class="k-join__chkinput" type="checkbox">' +
      '<span class="k-join__chkbox">' + CHK_SVG + '</span>' +
      '<span>' + text + '</span>' +
      '</label>' +
      (opt ? '<span class="k-join__termsopt">' + opt + '</span>' : '') +
      '</div>' +
      '<a class="k-join__termsarrow" href="/terms" aria-label="약관보기" target="_blank" rel="noopener"></a>' +
      '</div>'
    );
  }

  function bootJoin() {
    var host = K.qs('[data-join]');
    if (!host) return;

    host.innerHTML =
      '<div class="k-join">' +
      '<h1 class="k-join__title">회원가입</h1>' +
      '<div class="k-join__formwrap">' +
      '<form data-join-form novalidate>' +
      '<div class="k-join__required"><span class="k-join__star">*</span> 필수입력사항</div>' +
      '<div class="k-join__group">' +
      jrow('아이디', inp('memberId', '아이디를 입력해주세요', 'text', 'memberId'), '', { required: true }) +
      jrow('비밀번호', inp('password', '비밀번호를 입력해주세요', 'password', 'password'), '', { required: true }) +
      jrow('비밀번호확인', inp('passwordConfirm', '비밀번호를 한번 더 입력해주세요', 'password', 'passwordConfirm'), '', { required: true }) +
      jrow('이름', inp('name', '이름을 입력해 주세요', 'text', 'name'), '', { required: true }) +
      jrow(
        '이메일',
        '<div class="k-join__emailbox">' +
          '<input class="k-join__input" type="text" name="emailId" id="emailId" placeholder="예: marketkurly">' +
          '<div class="k-join__at">@</div>' +
          '<div class="k-join__selectwrap">' +
          '<button type="button" class="k-join__selecttext is-empty" data-email-open id="emailDomainText">선택하기</button>' +
          '<button type="button" class="k-join__selectbtn" data-email-open aria-label="도메인 선택">' +
          '<img alt="arrow-down" src="https://res.kurly.com/dist/kurlymall-nx/_next/static/media/ic_arrow_down_48.33_4z-pbzzv90.svg"></button>' +
          '<ul class="k-join__selectlist" data-email-list>' +
          EMAIL_DOMAINS.map(function (d, i) {
            return '<li><button type="button" data-domain="' + (i === 0 ? '' : d) + '">' + d + '</button></li>';
          }).join('') +
          '</ul></div>' +
          '<input type="hidden" name="emailDomain" id="emailDomain" value="">' +
          '</div>',
        '',
        { required: true },
      ) +
      jrow('휴대폰', inp('mobileNumber', '숫자만 입력해주세요.', 'tel', 'mobileNumber'), '<button class="k-join__outline" type="button" data-send-code disabled><span class="k-join__btntext">인증번호 받기</span></button>', { required: true }) +
      jrow(
        '주소',
        '<button class="k-join__addrbtn" type="button" data-addr><span class="k-join__btntext"><img alt="" class="k-join__addricon" src="https://res.kurly.com/pc/service/cart/2007/ico_search.svg">주소 검색</span></button>' +
          '<span class="k-join__hint">배송지에 따라 상품 정보가 달라질 수 있습니다.</span>' +
          '<input type="hidden" name="address" id="address" value="">',
        '',
        { required: true },
      ) +
      jrow('성별', genderHTML(), '', {}) +
      jrow(
        '생년월일',
        '<div class="k-join__birth">' +
          '<div class="k-join__birthcell"><input class="k-join__birthinput" type="text" name="birthYear" placeholder="YYYY" maxlength="4"></div>' +
          '<span class="k-join__dash"></span>' +
          '<div class="k-join__birthcell"><input class="k-join__birthinput" type="text" name="birthMonth" placeholder="MM" maxlength="2"></div>' +
          '<span class="k-join__dash"></span>' +
          '<div class="k-join__birthcell"><input class="k-join__birthinput" type="text" name="birthDay" placeholder="DD" maxlength="2"></div>' +
          '</div>',
        '',
        {},
      ) +
      jrow(
        '추가입력 사항',
        '<div class="k-join__inline">' +
          '<label class="k-join__radio" for="add-recommender">' +
          '<input id="add-recommender" class="k-join__radioinput" type="radio" name="joinExtraInputType" value="RECOMMEND">' +
          '<span class="k-join__radioCircle"></span><span class="k-join__radiotext">친구초대 추천인 아이디</span></label>' +
          '</div>',
        '',
        {},
      ) +
      '</div>' +
      '<div class="k-join__divider"></div>' +
      '<div class="k-join__group k-join__group--terms">' +
      termsHTML() +
      '</div>' +
      '<div class="k-join__submitwrap">' +
      '<button class="k-join__submit" type="submit" height="52" radius="6"><span class="k-join__btntext">가입하기</span></button>' +
      '</div>' +
      '</form></div></div>';

    bindJoin(host);
  }

  function genderHTML() {
    var items = [
      ['MALE', '남자'],
      ['FEMALE', '여자'],
      ['NONE', '선택안함'],
    ];
    return (
      '<div class="k-join__fl between">' +
      items
        .map(function (it) {
          return (
            '<label class="k-join__radio" for="gender-' + it[0] + '">' +
            '<input id="gender-' + it[0] + '" class="k-join__radioinput" type="radio" name="gender" value="' + it[0] + '"' + (it[0] === 'NONE' ? ' checked' : '') + '>' +
            '<span class="k-join__radioCircle"></span>' +
            '<span class="k-join__radiotext">' + it[1] + '</span></label>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function termsHTML() {
    return (
      jrow(
        '이용약관동의',
        '<div class="k-join__termslist">' +
          '<div class="k-join__termsrow k-join__termsrow--all">' +
          '<div class="k-join__termslabel">' +
          '<label class="k-join__chk" for="TermsAgreeAll">' +
          '<input id="TermsAgreeAll" class="k-join__chkinput" type="checkbox" data-agree-all>' +
          '<span class="k-join__chkbox">' + CHK_SVG + '</span>' +
          '<span>전체 동의합니다</span></label>' +
          '</div></div>' +
          '<p class="k-join__termsdesc">선택 항목에 동의하지 않은 경우도 회원가입 및 일반적인 서비스를 이용할 수 있습니다.</p>' +
          '<div class="k-join__termsdivider"></div>' +
          termsRow('RequiredTermsCondition', '컬리 이용약관 동의', '(필수)') +
          termsRow('RequiredTermsOfPrivacy', '개인정보 수집∙이용', '(필수)') +
          termsRow('OptionTermsOfMktConsent', '이벤트 및 혜택정보 발송을 위한 수집·이용', '(선택)') +
          '<div class="k-join__termsrow k-join__termsrow--ad">' +
          '<div class="k-join__termslabel">' +
          '<label class="k-join__chk" for="SignupEventAll">' +
          '<input id="SignupEventAll" class="k-join__chkinput" type="checkbox" data-agree-all-ad>' +
          '<span class="k-join__chkbox">' + CHK_SVG + '</span>' +
          '<span>광고성 정보 수신</span></label>' +
          '<span class="k-join__termsopt">(선택)</span>' +
          '</div>' +
          '<div class="k-join__adchannels">' +
          ['Sms:문자', 'Email:이메일', 'Kakao:카카오']
            .map(function (c) {
              var p = c.split(':');
              return (
                '<label class="k-join__chk k-join__chk--sm" for="ad-' + p[0] + '">' +
                '<input id="ad-' + p[0] + '" class="k-join__chkinput" type="checkbox" data-agree-ad>' +
                '<span class="k-join__chkbox k-join__chkbox--sm">' + CHK_SVG + '</span>' +
                '<span>' + p[1] + '</span></label>'
              );
            })
            .join('') +
          '</div></div>' +
          termsRow('RequiredSignupAge', '본인은 만 14세 이상입니다.', '(필수)') +
          '</div>',
        '',
        { required: true, strong: true, terms: true },
      )
    );
  }

  function bindJoin(host) {
    var form = K.qs('[data-join-form]', host);

    /* 이메일 도메인 드롭다운 */
    var list = K.qs('[data-email-list]', host);
    var domText = K.qs('#emailDomainText', host);
    K.qsa('[data-email-open]', host).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        list.classList.toggle('is-open');
      });
    });
    document.addEventListener('click', function () {
      if (list) list.classList.remove('is-open');
    });
    if (list) {
      list.addEventListener('click', function (e) {
        var b = e.target.closest('[data-domain]');
        if (!b) return;
        var v = b.getAttribute('data-domain');
        K.qs('#emailDomain', host).value = v;
        domText.textContent = v || '선택하기';
        domText.classList.toggle('is-empty', !v);
        list.classList.remove('is-open');
      });
    }

    /* 휴대폰 → 인증번호 버튼 활성화 */
    var phone = K.qs('#mobileNumber', host);
    var send = K.qs('[data-send-code]', host);
    if (phone && send) {
      phone.addEventListener('input', function () {
        phone.value = phone.value.replace(/[^0-9]/g, '');
        send.disabled = phone.value.length < 10;
      });
      send.addEventListener('click', function () {
        K.toast('인증번호를 발송했습니다. (데모: 아무 숫자나 입력하세요)');
      });
    }

    /* 주소 검색（데모：直接填入示例地址） */
    var addrBtn = K.qs('[data-addr]', host);
    if (addrBtn) {
      addrBtn.addEventListener('click', function () {
        var v = '서울특별시 강남구 테헤란로 133';
        K.qs('#address', host).value = v;
        var span = K.qs('.k-join__addrhint', host);
        if (!span) {
          span = document.createElement('span');
          span.className = 'k-join__addrvalue';
          addrBtn.parentNode.appendChild(span);
        }
        span.textContent = v;
      });
    }

    /* 전체동의 */
    var all = K.qs('[data-agree-all]', host);
    if (all) {
      all.addEventListener('change', function () {
        K.qsa('[data-agree][data-agree]', host).forEach(function () {});
        K.qsa('input[type="checkbox"]', host).forEach(function (c) {
          if (c.hasAttribute('data-agree-all') || c.closest('.k-join__termslist')) c.checked = all.checked;
        });
      });
    }
    var allAd = K.qs('[data-agree-all-ad]', host);
    if (allAd) {
      allAd.addEventListener('change', function () {
        K.qsa('[data-agree-ad]', host).forEach(function (c) {
          c.checked = allAd.checked;
        });
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {};
      Array.prototype.forEach.call(form.querySelectorAll('input[name]'), function (el) {
        data[el.name] = (el.value || '').trim();
      });
      if (!data.memberId || !data.password || !data.name) {
        K.toast('필수 정보를 입력해주세요.');
        return;
      }
      if (data.password !== data.passwordConfirm) {
        K.toast('비밀번호가 일치하지 않습니다.');
        return;
      }
      if (!K.qs('#RequiredTermsCondition', host).checked || !K.qs('#RequiredTermsOfPrivacy', host).checked || !K.qs('#RequiredSignupAge', host).checked) {
        K.toast('필수 약관에 동의해주세요.');
        return;
      }
      K.user.set({
        id: data.memberId,
        name: data.name,
        email: (data.emailId || '') + (data.emailDomain ? '@' + data.emailDomain : ''),
        phone: data.mobileNumber,
        addr: data.address,
        at: Date.now(),
      });
      location.href = '/join-done';
    });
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

  /* =============================== 가입완료 =============================== */
  function bootJoinDone() {
    var host = K.qs('[data-join-done]');
    if (!host) return;
    var u = K.user.get() || {};
    host.innerHTML =
      '<div class="k-join" style="margin-top:120px">' +
      '<div style="width:640px;margin:0 auto;text-align:center">' +
      '<div class="k-order-done-icon" style="margin:0 auto 20px">' + K.icon.check + '</div>' +
      '<h1 style="margin:0;font-size:28px;line-height:35px;font-weight:500;letter-spacing:-1px;color:#333">회원가입이 완료되었습니다</h1>' +
      '<p style="margin:14px 0 0;font-size:14px;line-height:22px;color:#666">' +
      K.esc(u.name || '회원') + '님, 컬리에 오신 것을 환영합니다.<br>지금 바로 컬리의 신선한 상품을 만나보세요.</p>' +
      '<div style="margin-top:34px;padding:24px 0;border-top:1px solid #f4f4f4;border-bottom:1px solid #f4f4f4;text-align:left">' +
      '<dl style="margin:0;display:grid;grid-template-columns:96px minmax(0,1fr);gap:10px 12px;font-size:14px">' +
      '<dt style="color:#999">아이디</dt><dd style="margin:0;color:#333">' + K.esc(u.id || '-') + '</dd>' +
      '<dt style="color:#999">이름</dt><dd style="margin:0;color:#333">' + K.esc(u.name || '-') + '</dd>' +
      '<dt style="color:#999">휴대폰</dt><dd style="margin:0;color:#333">' + K.esc(u.phone || '-') + '</dd>' +
      '<dt style="color:#999">주소</dt><dd style="margin:0;color:#333">' + K.esc(u.addr || '-') + '</dd>' +
      '</dl></div>' +
      '<div style="display:flex;gap:10px;justify-content:center;margin-top:34px">' +
      '<a class="k-auth__outline" href="/" style="width:180px;height:54px;line-height:52px;text-decoration:none">' +
      '<span class="k-auth__btntext">메인으로</span></a>' +
      '<a class="k-auth__submit" href="/mypage" style="width:180px;height:54px;line-height:54px;text-decoration:none">' +
      '<span class="k-auth__btntext" style="color:#fff">마이컬리</span></a>' +
      '</div></div></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    K.mountLayout({ activeNav: '' });
    bootLogin();
    bootJoin();
    bootMypage();
    bootOrder();
    bootJoinDone();
  });
})(window);
