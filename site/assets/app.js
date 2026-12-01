/* ==========================================================================
   KURLY clone — 站点运行时（数据访问 / 价格 / 购物车 / 布局 / 组件渲染）
   全局命名空间：window.K
   ========================================================================== */
(function (global) {
  'use strict';

  var CONFIG = global.KURLY_CONFIG || {};
  var CURRENCY = CONFIG.currency || 'KRW';
  var SHIP_FREE = CONFIG.freeShippingThreshold || 40000;
  var SHIP_FEE = CONFIG.shippingFee == null ? 3000 : CONFIG.shippingFee;

  /* ------------------------------ 小工具 ------------------------------ */
  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }
  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function num(n) {
    var v = Number(n);
    if (!isFinite(v)) return 0;
    return Math.round(v);
  }
  function fmt(n) {
    return num(n)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(n) {
    return fmt(n) + '원';
  }
  function rate(sale, list) {
    if (!list || !sale || Number(list) <= Number(sale)) return 0;
    return Math.round((1 - Number(sale) / Number(list)) * 100);
  }
  function reviewLabel(n) {
    var v = num(n);
    if (v >= 1000) return '9,999+';
    return fmt(v);
  }
  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(null, args);
      }, ms);
    };
  }
  function once(fn) {
    var done = false;
    return function () {
      if (done) return;
      done = true;
      return fn.apply(null, arguments);
    };
  }

  /* ------------------------------ 数据访问 ------------------------------ */
  var inflight = Object.create(null);
  var resolved = Object.create(null);
  function getJSON(url) {
    if (url in resolved) return Promise.resolve(resolved[url]);
    if (inflight[url]) return inflight[url];
    var p = fetch(url, { credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
        return r.json();
      })
      .then(function (j) {
        resolved[url] = j;
        delete inflight[url];
        return j;
      })
      .catch(function (e) {
        delete inflight[url];
        throw e;
      });
    inflight[url] = p;
    return p;
  }
  function dataURL(p) {
    return (CONFIG.dataBase || '/data/') + p;
  }
  var api = {
    menu: function () {
      return getJSON(dataURL('menu.json'));
    },
    home: function () {
      return getJSON(dataURL('home.json'));
    },
    meta: function () {
      return getJSON(dataURL('meta.json'));
    },
    list: function (key) {
      return getJSON(dataURL('lists/' + key + '.json'));
    },
    product: function (no) {
      return getJSON('/api/product/' + encodeURIComponent(no));
    },
    search: function (q, page, sort) {
      return getJSON(
        '/api/search?keyword=' +
          encodeURIComponent(q || '') +
          '&page=' +
          (page || 1) +
          '&sort=' +
          (sort || 4),
      );
    },
    suggest: function (q) {
      return getJSON('/api/suggest?keyword=' + encodeURIComponent(q || ''));
    },
    cart: function (total) {
      return getJSON('/api/cart?total=' + (Number(total) || 0));
    },
    pushCart: function (payload) {
      return fetch('/api/cart', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload || {}),
      })
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .catch(function () {
          return null;
        });
    },
  };

  /* ------------------------------ 购物车 ------------------------------ */
  var CART_KEY = 'kurly_cart_v1';

  function readCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }
  function writeCart(items) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('k:cart', { detail: cart.state() }));
    paintCartCount();
  }
  function lineKey(it) {
    return String(it.no) + '::' + (it.opt || '');
  }
  var cart = {
    items: readCart,
    add: function (item, qty, silent) {
      var items = readCart();
      var q = Math.max(1, num(qty || item.qty || 1));
      var key = lineKey(item);
      var found = null;
      for (var i = 0; i < items.length; i++) {
        if (lineKey(items[i]) === key) {
          found = items[i];
          break;
        }
      }
      var max = item.maxEa ? num(item.maxEa) : 9999;
      if (found) {
        found.qty = Math.min(max, found.qty + q);
      } else {
        items.push({
          no: item.no,
          name: item.name,
          img: item.img,
          price: num(item.price),
          listPrice: num(item.listPrice || item.price),
          qty: Math.min(max, q),
          opt: item.opt || '',
          delivery: item.delivery || '샛별배송',
          deliveryType: item.deliveryType || 'DAWN',
          maxEa: max,
        });
      }
      writeCart(items);
      if (!silent) toast('장바구니에 상품을 담았습니다.');
      return items;
    },
    setQty: function (key, qty) {
      var items = readCart();
      for (var i = 0; i < items.length; i++) {
        if (lineKey(items[i]) === key) {
          items[i].qty = Math.max(1, Math.min(num(items[i].maxEa || 9999), num(qty)));
        }
      }
      writeCart(items);
    },
    remove: function (key) {
      writeCart(
        readCart().filter(function (it) {
          return lineKey(it) !== key;
        }),
      );
    },
    clear: function () {
      writeCart([]);
    },
    count: function () {
      return readCart().reduce(function (a, it) {
        return a + num(it.qty);
      }, 0);
    },
    total: function () {
      return readCart().reduce(function (a, it) {
        return a + num(it.price) * num(it.qty);
      }, 0);
    },
    listTotal: function () {
      return readCart().reduce(function (a, it) {
        return a + num(it.listPrice || it.price) * num(it.qty);
      }, 0);
    },
    shipping: function () {
      var t = cart.total();
      if (!t) return 0;
      return t >= SHIP_FREE ? 0 : SHIP_FEE;
    },
    payTotal: function () {
      return cart.total() + cart.shipping();
    },
    state: function () {
      return {
        items: readCart(),
        count: cart.count(),
        total: cart.total(),
        listTotal: cart.listTotal(),
        shipping: cart.shipping(),
        payTotal: cart.payTotal(),
      };
    },
    key: lineKey,
  };

  function paintCartCount() {
    var n = cart.count();
    qsa('[data-cart-count]').forEach(function (el) {
      el.textContent = String(n);
      el.style.display = n ? '' : 'none';
    });
  }

  /* ------------------------------ 用户 ------------------------------ */
  var USER_KEY = 'kurly_user_v1';
  var user = {
    get: function () {
      try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
      } catch (e) {
        return null;
      }
    },
    set: function (u) {
      try {
        if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
        else localStorage.removeItem(USER_KEY);
      } catch (e) {}
      paintUser();
      document.dispatchEvent(new CustomEvent('k:user', { detail: u }));
    },
    logout: function () {
      user.set(null);
      toast('로그아웃되었습니다.');
      setTimeout(function () {
        location.href = '/';
      }, 500);
    },
  };
  function paintUser() {
    var u = user.get();
    qsa('[data-auth-label]').forEach(function (el) {
      el.textContent = u ? (u.name || '마이컬리') : '로그인';
    });
    qsa('[data-auth-link]').forEach(function (el) {
      el.setAttribute('href', u ? '/mypage' : '/login');
    });
  }

  /* ------------------------------ 图标 ------------------------------ */
  var ICON = {
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21" stroke-linecap="round"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.9-3.6 3.7-5.4 7.2-5.4s6.3 1.8 7.2 5.4" stroke-linecap="round"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 4h2.2l1.5 10.2h10.4L19 7H6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s6.5-6.2 6.5-10.6A6.5 6.5 0 0 0 5.5 10.4C5.5 14.8 12 21 12 21Z" stroke-linejoin="round"/><circle cx="12" cy="10.2" r="2.2"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18" stroke-linecap="round"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18" stroke-linecap="round"/></svg>',
    chevronR:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevronL:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevronD:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l7 7 7-7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14" stroke-linecap="round"/></svg>',
    heart:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" stroke-linejoin="round"/></svg>',
    share:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v11M8.5 6.5 12 3l3.5 3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7h14v-7" stroke-linecap="round"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M9 11h4M11 9v4" stroke-linecap="round"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12.5l4.5 4.5L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L3.5 9.4l6.6-.9z"/></svg>',
    truck:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" stroke-linejoin="round"/><circle cx="7" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/></svg>',
    store:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9l1.5-4h13L20 9M4 9h16v10H4z" stroke-linejoin="round"/><path d="M9 19v-5h6v5" stroke-linejoin="round"/></svg>',
    clock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.6" stroke-linecap="round"/></svg>',
  };

  /* ------------------------------ 布局：头部 ------------------------------ */
  var NAV_ITEMS = [
    { label: '베스트', href: '/collections/market-best' },
    { label: '세일', href: '/collections/market-sale' },
    { label: '패션', href: '/panels/fashion' },
    { label: '리빙', href: '/panels/living' },
    { label: '신상', href: '/collections/market-new' },
    { label: '특가/혜택', href: '/collections/market-benefit' },
    { label: '샛별·하루 배송안내', href: '/user-guide/delivery' },
  ];

  var TOP_BANNER = {
    text: '지금 가입하고 <b>최대 1만 2천원 할인 쿠폰</b> 받아가세요!',
    href: '/join',
  };

  function headerHTML(activeNav) {
    var u = user.get();
    return (
      '' +
      '<div class="k-topbanner" data-topbanner>' +
      '<a href="' +
      esc(TOP_BANNER.href) +
      '"><span>' +
      TOP_BANNER.text +
      '</span></a>' +
      '<button type="button" class="k-topbanner-close" data-topbanner-close aria-label="배너 닫기">' +
      ICON.close +
      '<span>배너 하루 안보기</span></button>' +
      '</div>' +
      '<div class="k-util"><div class="k-container">' +
      '<a href="/join">회원가입</a><i class="k-util-sep"></i>' +
      '<a href="/login">로그인</a><i class="k-util-sep"></i>' +
      '<div class="k-util-menu"><a href="/faq">고객센터</a>' +
      '<div class="k-util-menu-list">' +
      '<a href="/notice">공지사항</a>' +
      '<a href="/faq">자주하는 질문</a>' +
      '<a href="/inquiry">1:1 문의</a>' +
      '<a href="/bulk-order">대량주문 문의</a>' +
      '</div></div>' +
      '</div></div>' +
      '<header class="k-header"><div class="k-container k-header-inner">' +
      '<button type="button" class="k-hamburger" data-drawer-open aria-label="카테고리 열기">' +
      ICON.menu +
      '</button>' +
      '<a class="k-logo" href="/" aria-label="컬리 홈">' +
      '<img src="/assets/logo.svg" alt="컬리" width="82" height="42">' +
      '</a>' +
      '<div class="k-tabs k-tabs--inline">' +
      '<a href="/" class="is-active">마켓컬리</a>' +
      '<a href="/panels/beauty">뷰티컬리</a>' +
      '</div>' +
      '<div class="k-search">' +
      '<form action="/search" method="get" role="search" data-search-form>' +
      '<input type="search" name="keyword" placeholder="검색어를 입력해주세요" autocomplete="off" aria-label="상품 검색" data-search-input>' +
      '<button type="submit" aria-label="검색">' +
      ICON.search +
      '</button>' +
      '</form>' +
      '<ul class="k-suggest" data-suggest></ul>' +
      '</div>' +
      '<div class="k-header-icons">' +
      '<button type="button" class="k-hicon k-hicon--search" data-search-open aria-label="검색">' +
      ICON.search +
      '<span>검색</span></button>' +
      '<a class="k-hicon k-hide-m" href="/mypage">' +
      ICON.pin +
      '<span>배송지</span></a>' +
      '<a class="k-hicon k-hide-m" data-auth-link href="' +
      (u ? '/mypage' : '/login') +
      '">' +
      ICON.user +
      '<span data-auth-label>' +
      (u ? esc(u.name || '마이컬리') : '로그인') +
      '</span></a>' +
      '<a class="k-hicon" href="/cart">' +
      ICON.cart +
      '<span class="k-cart-count" data-cart-count>0</span>' +
      '<span class="k-hide-m">장바구니</span></a>' +
      '<a class="k-hicon k-hide-m" href="/faq">' +
      ICON.info +
      '<span>고객센터</span></a>' +
      '</div>' +
      '</div></header>' +
      '<div class="k-tabs k-tabs--row"><div class="k-container">' +
      '<a href="/" class="is-active">마켓컬리</a>' +
      '<a href="/panels/beauty">뷰티컬리</a>' +
      '</div></div>' +
      '<nav class="k-nav"><div class="k-container">' +
      '<button type="button" class="k-nav-cat" data-drawer-open>' +
      ICON.menu +
      '<span>카테고리</span></button>' +
      NAV_ITEMS.map(function (it) {
        return (
          '<a class="k-nav-link' +
          (activeNav === it.label ? ' is-active' : '') +
          '" href="' +
          it.href +
          '">' +
          it.label +
          '</a>'
        );
      }).join('') +
      '</div></nav>' +
      '<div class="k-searchoverlay" data-search-overlay aria-hidden="true">' +
      '<div class="k-searchoverlay__head">' +
      '<form action="/search" method="get" role="search">' +
      '<input type="search" name="keyword" placeholder="검색어를 입력해주세요" autocomplete="off" aria-label="상품 검색" data-search-input-m> ' +
      '<button type="submit" aria-label="검색">' + ICON.search + '</button>' +
      '</form>' +
      '<button type="button" class="k-searchoverlay__close" data-search-close aria-label="닫기">닫기</button>' +
      '</div>' +
      '<ul class="k-suggest k-suggest--overlay" data-suggest-m></ul>' +
      '</div>'
    );
  }

  function drawerHTML(menu) {
    var roots = (menu && menu.roots) || [];
    var first = roots[0];
    var sub = first ? first.children || [] : [];
    return (
      '<div class="k-drawer-mask" data-drawer-mask></div>' +
      '<aside class="k-drawer" data-drawer aria-hidden="true">' +
      '<div class="k-drawer-head"><span>카테고리</span>' +
      '<button type="button" data-drawer-close aria-label="닫기">' +
      ICON.close +
      '</button></div>' +
      '<div class="k-drawer-body">' +
      '<div class="k-drawer-col" data-drawer-roots>' +
      roots
        .map(function (r, i) {
          return (
            '<button type="button" data-drawer-root="' +
            esc(r.code) +
            '" class="' +
            (i === 0 ? 'is-active' : '') +
            '">' +
            esc(r.name) +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="k-drawer-sub" data-drawer-sub>' +
      sub
        .map(function (c) {
          return '<a href="/categories/' + esc(c.code) + '">' + esc(c.name) + '</a>';
        })
        .join('') +
      '</div></div></aside>'
    );
  }

  function footerHTML() {
    return (
      '<footer class="k-footer"><div class="k-container">' +
      '<div class="k-footer-top">' +
      '<div class="k-footer-col"><h4>컬리</h4>' +
      '<a href="/about">회사소개</a><a href="/join">인재채용</a><a href="/partnership">제휴문의</a>' +
      '<a href="/notice">공지사항</a><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a></div>' +
      '<div class="k-footer-col"><h4>고객행복센터</h4>' +
      '<a href="/faq">자주하는 질문</a><a href="/inquiry">1:1 문의</a><a href="/notice">공지사항</a>' +
      '<a href="/user-guide/delivery">배송안내</a><a href="/exchange">교환/환불</a></div>' +
      '<div class="k-footer-col"><h4>제휴·입점</h4>' +
      '<a href="/partnership">입점문의</a><a href="/bulk-order">대량주문</a><a href="/giftcard">상품권</a>' +
      '<a href="/cctv">영상정보처리기기 운영방침</a><a href="/youth">청소년보호정책</a></div>' +
      '<div class="k-footer-col"><h4>컬리 서비스</h4>' +
      '<a href="/collections/market-best">베스트</a><a href="/collections/market-sale">세일</a>' +
      '<a href="/panels/fashion">패션</a><a href="/panels/living">리빙</a>' +
      '<a href="/collections/market-new">신상품</a></div>' +
      '</div>' +
      '<div class="k-footer-info">' +
      '<div><b>법인명</b> 주식회사 컬리 · <b>사업자등록번호</b> 261-81-23567 · <b>통신판매업</b> 제2018-서울강남-01371호</div>' +
      '<div><b>주소</b> 서울특별시 강남구 테헤란로 133, 18층 (역삼동) · <b>대표</b> 김슬아 · <b>개인정보보호책임자</b> 김진국</div>' +
      '<div><b>고객센터</b> 1644-1101 · <b>이메일</b> help@kurlycorp.com · <b>호스팅</b> Amazon Web Services</div>' +
      '<div>마켓컬리는 통신판매중개자이며 통신판매의 당사자가 아닙니다. 상품·거래 정보 및 거래에 대한 책임은 판매자에게 있습니다.</div>' +
      '<div class="k-footer-pay"><span>신용카드</span><span>카카오페이</span><span>네이버페이</span><span>토스페이</span><span>계좌이체</span><span>컬리페이</span></div>' +
      '<div class="k-footer-copy">© KURLY CORP. ALL RIGHTS RESERVED</div>' +
      '</div></div></footer>'
    );
  }

  /* ------------------------------ 布局装配 ------------------------------ */
  function mountLayout(opts) {
    opts = opts || {};
    var head = qs('[data-layout="header"]');
    var foot = qs('[data-layout="footer"]');
    if (head) head.innerHTML = headerHTML(opts.activeNav);
    if (foot) foot.innerHTML = footerHTML();
    var drawerHost = document.createElement('div');
    drawerHost.setAttribute('data-layout', 'drawer');
    document.body.appendChild(drawerHost);

    api
      .menu()
      .then(function (menu) {
        drawerHost.innerHTML = drawerHTML(menu);
        bindDrawer(menu);
      })
      .catch(function () {});

    bindTopBanner();
    bindSuggest();
    bindMobileSearch();
    paintCartCount();
    paintUser();
  }

  /* 移动端搜索浮层 */
  function bindMobileSearch() {
    var overlay = qs('[data-search-overlay]');
    if (!overlay) return;
    var input = qs('[data-search-input-m]', overlay);
    var box = qs('[data-suggest-m]', overlay);
    function open() {
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.classList.add('k-lock');
      setTimeout(function () {
        if (input) input.focus();
      }, 60);
    }
    function close() {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('k-lock');
    }
    qsa('[data-search-open]').forEach(function (b) {
      b.addEventListener('click', open);
    });
    qsa('[data-search-close]').forEach(function (b) {
      b.addEventListener('click', close);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
    if (!input || !box) return;
    var run = debounce(function () {
      var v = input.value.trim();
      if (!v) {
        box.innerHTML = '';
        return;
      }
      api
        .suggest(v)
        .then(function (j) {
          var items = (j && j.suggestions) || [];
          box.innerHTML = items
            .map(function (s) {
              return '<li><a href="/search?keyword=' + encodeURIComponent(s) + '">' + esc(s) + '</a></li>';
            })
            .join('');
        })
        .catch(function () {});
    }, 180);
    input.addEventListener('input', run);
  }

  function bindTopBanner() {
    var banner = qs('[data-topbanner]');
    if (!banner) return;
    if (localStorage.getItem('kurly_banner_hide') === new Date().toDateString()) {
      banner.remove();
      return;
    }
    var btn = qs('[data-topbanner-close]', banner);
    if (btn) {
      btn.addEventListener('click', function () {
        localStorage.setItem('kurly_banner_hide', new Date().toDateString());
        banner.remove();
      });
    }
  }

  function bindDrawer(menu) {
    var mask = qs('[data-drawer-mask]');
    var drawer = qs('[data-drawer]');
    if (!drawer) return;
    var roots = (menu && menu.roots) || [];
    function open() {
      drawer.classList.add('is-open');
      mask.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      document.body.classList.add('k-lock');
    }
    function close() {
      drawer.classList.remove('is-open');
      mask.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('k-lock');
    }
    qsa('[data-drawer-open]').forEach(function (b) {
      b.addEventListener('click', open);
    });
    qsa('[data-drawer-close]').forEach(function (b) {
      b.addEventListener('click', close);
    });
    mask.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
    var sub = qs('[data-drawer-sub]');
    qsa('[data-drawer-root]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        qsa('[data-drawer-root]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        var code = btn.getAttribute('data-drawer-root');
        var root = roots.filter(function (r) {
          return String(r.code) === String(code);
        })[0];
        sub.innerHTML =
          '<a class="k-drawer-subtitle" href="/categories/' +
          esc(code) +
          '">' +
          esc((root && root.name) || '전체보기') +
          ' 전체보기</a>' +
          ((root && root.children) || [])
            .map(function (c) {
              return '<a href="/categories/' + esc(c.code) + '">' + esc(c.name) + '</a>';
            })
            .join('');
      });
    });
  }

  function bindSuggest() {
    var input = qs('[data-search-input]');
    var box = qs('[data-suggest]');
    if (!input || !box) return;
    var idx = -1;
    var run = debounce(function () {
      var v = input.value.trim();
      if (!v) {
        box.classList.remove('is-open');
        return;
      }
      api
        .suggest(v)
        .then(function (j) {
          var items = (j && j.suggestions) || [];
          if (!items.length) {
            box.classList.remove('is-open');
            return;
          }
          box.innerHTML = items
            .map(function (s) {
              return (
                '<li><a href="/search?keyword=' + encodeURIComponent(s) + '">' + esc(s) + '</a></li>'
              );
            })
            .join('');
          box.classList.add('is-open');
          idx = -1;
        })
        .catch(function () {});
    }, 180);
    input.addEventListener('input', run);
    input.addEventListener('focus', function () {
      if (input.value.trim()) run();
    });
    document.addEventListener('click', function (e) {
      if (!box.contains(e.target) && e.target !== input) box.classList.remove('is-open');
    });
    input.addEventListener('keydown', function (e) {
      var lis = qsa('li a', box);
      if (!lis.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        idx = e.key === 'ArrowDown' ? (idx + 1) % lis.length : (idx - 1 + lis.length) % lis.length;
        lis[idx].classList.add('is-active');
      } else if (e.key === 'Enter' && idx >= 0) {
        e.preventDefault();
        location.href = lis[idx].getAttribute('href');
      }
    });
  }

  /* ------------------------------ 商品卡（1:1 复刻 kurly.com 实测结构） ------------------------------ */
  var CARD_CART_SVG = "<svg width=\"18\" height=\"18\" viewBox=\"0 0 18 18\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M1.53516 2.70001H3.93316L5.76816 10.609H13.6482L15.2992 4.35901H4.86916M12.8582 14.933C13.0098 14.9375 13.1609 14.9115 13.3024 14.8566C13.4438 14.8017 13.5728 14.7189 13.6817 14.6132C13.7906 14.5075 13.8771 14.381 13.9363 14.2412C13.9954 14.1015 14.0258 13.9513 14.0258 13.7995C14.0258 13.6478 13.9954 13.4975 13.9363 13.3578C13.8771 13.218 13.7906 13.0915 13.6817 12.9858C13.5728 12.8801 13.4438 12.7974 13.3024 12.7424C13.1609 12.6875 13.0098 12.6615 12.8582 12.666C12.5634 12.6748 12.2836 12.798 12.0782 13.0096C11.8727 13.2213 11.7578 13.5046 11.7578 13.7995C11.7578 14.0944 11.8727 14.3778 12.0782 14.5894C12.2836 14.801 12.5634 14.9243 12.8582 14.933ZM6.49316 14.933C6.64484 14.9375 6.79589 14.9115 6.93735 14.8566C7.07881 14.8017 7.20781 14.7189 7.31669 14.6132C7.42558 14.5075 7.51214 14.381 7.57126 14.2412C7.63037 14.1015 7.66083 13.9513 7.66083 13.7995C7.66083 13.6478 7.63037 13.4975 7.57126 13.3578C7.51214 13.218 7.42558 13.0915 7.31669 12.9858C7.20781 12.8801 7.07881 12.7974 6.93735 12.7424C6.79589 12.6875 6.64484 12.6615 6.49316 12.666C6.19836 12.6748 5.91858 12.798 5.71315 13.0096C5.50773 13.2213 5.39283 13.5046 5.39283 13.7995C5.39283 14.0944 5.50773 14.3778 5.71315 14.5894C5.91858 14.801 6.19836 14.9243 6.49316 14.933Z\" stroke=\"#333333\" stroke-linecap=\"square\" stroke-linejoin=\"round\"></path></svg>";
  var CARD_BUBBLE_SVG = "<svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <mask id=\"path-1-inside-1_1513_17755\" fill=\"white\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M3 2C1.89543 2 1 2.89543 1 4V8.67201C1 9.77658 1.89543 10.672 3 10.672H5.11212L6.33682 12.7653C6.5299 13.0954 7.00688 13.0954 7.19995 12.7653L8.42465 10.672H10.5C11.6046 10.672 12.5 9.77658 12.5 8.67201V4C12.5 2.89543 11.6046 2 10.5 2H3Z\"> </path> </mask> <path fill=\"#999\" d=\"M5.11212 10.672L5.97526 10.167L5.68564 9.67201H5.11212V10.672ZM6.33682 12.7653L5.47369 13.2703L5.47369 13.2703L6.33682 12.7653ZM7.19995 12.7653L6.33682 12.2604L6.33682 12.2604L7.19995 12.7653ZM8.42465 10.672V9.67201H7.85113L7.56152 10.167L8.42465 10.672ZM2 4C2 3.44772 2.44772 3 3 3V1C1.34315 1 0 2.34315 0 4H2ZM2 8.67201V4H0V8.67201H2ZM3 9.67201C2.44772 9.67201 2 9.22429 2 8.67201H0C0 10.3289 1.34315 11.672 3 11.672V9.67201ZM5.11212 9.67201H3V11.672H5.11212V9.67201ZM7.19995 12.2604L5.97526 10.167L4.24899 11.177L5.47369 13.2703L7.19995 12.2604ZM6.33682 12.2604C6.5299 11.9304 7.00688 11.9304 7.19995 12.2604L5.47369 13.2703C6.05291 14.2604 7.48386 14.2604 8.06309 13.2703L6.33682 12.2604ZM7.56152 10.167L6.33682 12.2604L8.06309 13.2703L9.28779 11.177L7.56152 10.167ZM10.5 9.67201H8.42465V11.672H10.5V9.67201ZM11.5 8.67201C11.5 9.22429 11.0523 9.67201 10.5 9.67201V11.672C12.1569 11.672 13.5 10.3289 13.5 8.67201H11.5ZM11.5 4V8.67201H13.5V4H11.5ZM10.5 3C11.0523 3 11.5 3.44772 11.5 4H13.5C13.5 2.34315 12.1569 1 10.5 1V3ZM3 3H10.5V1H3V3Z\" mask=\"url(#path-1-inside-1_1513_17755)\"> </path> <circle fill=\"#999\" cx=\"4.34998\" cy=\"6.17871\" r=\"0.75\"> </circle> <circle fill=\"#999\" cx=\"6.75\" cy=\"6.17871\" r=\"0.75\"> </circle> <circle fill=\"#999\" cx=\"9.15002\" cy=\"6.17871\" r=\"0.75\"> </circle> </svg>";

  function cardHTML(p, opts) {
    opts = opts || {};
    var sale = num(p.sale != null ? p.sale : p.salePrice);
    var list = num(p.list != null ? p.list : p.listPrice || p.basePrice);
    var r = p.rate != null ? num(p.rate) : rate(sale, list);
    var review = p.reviewNum != null ? p.reviewNum : p.review;
    var stickers = (p.stickers || []).slice(0, 2);
    var href = '/goods/' + p.no;
    return (
      '<a class="k-card' + (p.soldout ? ' k-card--soldout' : '') + '" href="' + href + '" data-no="' + esc(p.no) + '">' +
      '<div class="k-card__thumbwrap">' +
      '<div class="k-card__thumb">' +
      '<div class="k-card__thumbinner"><img src="' + esc(p.img || '') + '" alt="' + esc(p.name) + '" loading="lazy" width="360" height="468"></div>' +
      (stickers.length
        ? '<div class="k-card__stickers">' +
          stickers
            .map(function (s) {
              return '<span class="k-card__sticker" style="background:' + esc(s.bg || '#5f0080') + ';color:' + esc(s.fg || '#fff') + '">' + esc(s.text || '') + '</span>';
            })
            .join('') +
          '</div>'
        : '') +
      '</div></div>' +
      '<button type="button" class="k-card__add" data-add="' + esc(p.no) + '" aria-label="장바구니 담기">' +
      '<span class="k-card__addicon">' + CARD_CART_SVG + '</span>' +
      '<span class="k-card__addtext">담기</span>' +
      '</button>' +
      '<div class="k-card__info">' +
      '<div class="k-card__titlerow"><h4 class="k-card__name">' + esc(p.name) + '</h4></div>' +
      '<div class="k-card__pricerow">' +
      (list && list > sale ? '<span class="k-card__list">' + won(list) + '</span>' : '') +
      '<div class="k-card__prices">' +
      (r ? '<span class="k-card__rate">' + r + '%</span>' : '') +
      '<span class="k-card__sale">' + won(sale) + (p.multi ? '~' : '') + '</span>' +
      '</div></div>' +
      (review ? '<div class="k-card__review">' + CARD_BUBBLE_SVG + '<span>' + esc(reviewLabel(review)) + '</span></div>' : '') +
      (p.only ? '<div class="k-card__only"><span>Kurly Only</span></div>' : '') +
      '</div></a>'
    );
  }

  function gridHTML(list) {
    return list.map(function (p) {
      return cardHTML(p);
    }).join('');
  }

  /* ------------------------------ 加购（事件委托） ------------------------------ */
  function productLite(no) {
    var p = (global.__PRODUCT_INDEX__ || {})[no];
    return p || null;
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-add]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var no = btn.getAttribute('data-add');
    var lite = productLite(no);
    if (lite) {
      cart.add(
        {
          no: lite.no,
          name: lite.name,
          img: lite.img,
          price: lite.sale,
          listPrice: lite.list,
          delivery: lite.deliveryLabel || '샛별배송',
          deliveryType: 'DAWN',
          maxEa: lite.maxEa,
        },
        1,
      );
      return;
    }
    api
      .product(no)
      .then(function (p) {
        cart.add(
          {
            no: p.no,
            name: p.name,
            img: (p.images && p.images[0]) || '',
            price: p.salePrice,
            listPrice: p.basePrice || p.salePrice,
            delivery: (p.delivery && p.delivery[0] && p.delivery[0].label) || '샛별배송',
            deliveryType: (p.delivery && p.delivery[0] && p.delivery[0].type) || 'DAWN',
            maxEa: p.maxEa,
          },
          1,
        );
      })
      .catch(function () {
        toast('상품 정보를 불러오지 못했습니다.');
      });
  });

  /* ------------------------------ 토스트 ------------------------------ */
  function toast(msg) {
    var wrap = qs('.k-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'k-toast-wrap';
      document.body.appendChild(wrap);
    }
    var el = document.createElement('div');
    el.className = 'k-toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity .2s';
      setTimeout(function () {
        el.remove();
      }, 220);
    }, 1800);
  }

  /* ------------------------------ UTM ------------------------------ */
  function utm() {
    try {
      return JSON.parse(sessionStorage.getItem('bp_utm') || '{}');
    } catch (e) {
      return {};
    }
  }

  /* ------------------------------ 订单号 ------------------------------ */
  function newOrderNumber() {
    var d = new Date();
    var pad = function (n) {
      return String(n).padStart(2, '0');
    };
    var rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
    return (
      'ORD-' +
      d.getFullYear() +
      pad(d.getMonth() + 1) +
      pad(d.getDate()) +
      '-' +
      pad(d.getHours()) +
      pad(d.getMinutes()) +
      rnd
    );
  }

  /* ------------------------------ 导出 ------------------------------ */
  global.K = {
    config: CONFIG,
    currency: CURRENCY,
    esc: esc,
    num: num,
    fmt: fmt,
    won: won,
    rate: rate,
    reviewLabel: reviewLabel,
    debounce: debounce,
    once: once,
    qs: qs,
    qsa: qsa,
    api: api,
    cart: cart,
    user: user,
    icon: ICON,
    headerHTML: headerHTML,
    footerHTML: footerHTML,
    mountLayout: mountLayout,
    cardHTML: cardHTML,
    gridHTML: gridHTML,
    toast: toast,
    utm: utm,
    newOrderNumber: newOrderNumber,
    paintCartCount: paintCartCount,
    FREE_SHIP: SHIP_FREE,
    SHIP_FEE: SHIP_FEE,
  };

  document.addEventListener('DOMContentLoaded', function () {
    paintCartCount();
    paintUser();
  });
})(window);
