/* ==========================================================================
   KURLY clone — 列表页（카테고리 / 컬렉션 / 검색결과）
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var ICON = K.icon;

  var PER_PAGE = 96;
  var SORTS = [
    { v: '4', label: '추천순' },
    { v: '0', label: '신상품순' },
    { v: '1', label: '판매량순' },
    { v: '5', label: '혜택순' },
    { v: '3', label: '높은 가격순' },
    { v: '2', label: '낮은 가격순' },
  ];

  var state = {
    payload: null,
    items: [],
    filtered: [],
    page: 1,
    sort: '4',
    filters: { child: '', price: '', benefit: false, delivery: '' },
  };

  function parseQuery() {
    var o = {};
    (location.search || '')
      .replace(/^\?/, '')
      .split('&')
      .forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf('=');
        o[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = decodeURIComponent(i < 0 ? '' : kv.slice(i + 1));
      });
    return o;
  }

  function priceBucket(v) {
    var n = Number(v) || 0;
    if (!state.filters.price) return true;
    var r = state.filters.price.split('-');
    var min = Number(r[0]) || 0;
    var max = r[1] ? Number(r[1]) : Infinity;
    return n >= min && n < max;
  }

  function apply() {
    var f = state.filters;
    var list = state.items.slice();
    if (f.child) {
      list = list.filter(function (it) {
        return String(it.cat) === String(f.child) || (it.cats || []).indexOf(String(f.child)) >= 0;
      });
    }
    if (f.price) list = list.filter(function (it) { return priceBucket(it.sale); });
    if (f.benefit) list = list.filter(function (it) { return !!it.rate || !!it.coupon; });
    if (f.delivery) {
      list = list.filter(function (it) {
        return String(it.deliveryType || 'DAWN') === f.delivery;
      });
    }
    var s = state.sort;
    if (s === '2') list.sort(function (a, b) { return a.sale - b.sale; });
    else if (s === '3') list.sort(function (a, b) { return b.sale - a.sale; });
    else if (s === '1') list.sort(function (a, b) { return (b.reviewNum || 0) - (a.reviewNum || 0); });
    else if (s === '5') list.sort(function (a, b) { return (b.rate || 0) - (a.rate || 0); });
    else if (s === '0') list.sort(function (a, b) { return b.no - a.no; });
    state.filtered = list;
    state.page = 1;
    paint();
  }

  function paint() {
    var p = state.payload || {};
    var total = state.filtered.length;
    var pages = Math.max(1, Math.ceil(total / PER_PAGE));
    if (state.page > pages) state.page = pages;
    var slice = state.filtered.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);

    var grid = K.qs('[data-list-grid]');
    if (grid) {
      grid.innerHTML = slice.length
        ? slice.map(function (it) { return K.cardHTML(it); }).join('')
        : '<div class="k-empty" style="grid-column:1/-1"><b>조건에 맞는 상품이 없습니다.</b>필터를 초기화해보세요.</div>';
    }
    syncMobileCount(total);
    var countEl = K.qs('[data-list-count]');
    if (countEl) countEl.innerHTML = '<b>' + K.fmt(total) + '</b>개 상품';

    var paging = K.qs('[data-list-paging]');
    if (paging) {
      if (pages <= 1) paging.innerHTML = '';
      else {
        var start = Math.max(1, Math.min(state.page - 2, pages - 4));
        var html = '<button type="button" data-page="' + Math.max(1, state.page - 1) + '" ' + (state.page === 1 ? 'disabled' : '') + '>이전</button>';
        for (var i = start; i < start + 5 && i <= pages; i++) {
          html += '<button type="button" data-page="' + i + '" class="' + (i === state.page ? 'is-active' : '') + '">' + i + '</button>';
        }
        html += '<button type="button" data-page="' + Math.min(pages, state.page + 1) + '" ' + (state.page === pages ? 'disabled' : '') + '>다음</button>';
        paging.innerHTML = html;
      }
    }
    var sortBtn = K.qs('[data-sort-label]');
    if (sortBtn) {
      var s = SORTS.filter(function (x) { return x.v === state.sort; })[0];
      sortBtn.textContent = s ? s.label : '추천순';
    }
    var crumb = K.qs('[data-list-title]');
    if (crumb && p.title && !crumb.textContent.trim()) crumb.textContent = p.title;
  }

  function buildFilters(payload) {
    var host = K.qs('[data-list-filters]');
    if (!host) return;
    var children = payload.children || [];
    var html = '';
    if (children.length) {
      html +=
        '<div class="k-filter-group"><h4>하위 카테고리</h4><div class="k-filter-scroll">' +
        '<label><input type="radio" name="f-child" value="" ' + (!state.filters.child ? 'checked' : '') + '> 전체</label>' +
        children
          .map(function (c) {
            return (
              '<label><input type="radio" name="f-child" value="' + esc(c.code) + '"> ' + esc(c.name) + '</label>'
            );
          })
          .join('') +
        '</div></div>';
    }
    html +=
      '<div class="k-filter-group"><h4>가격대</h4>' +
      [
        ['', '전체'],
        ['0-10000', '1만원 미만'],
        ['10000-20000', '1만원~2만원'],
        ['20000-30000', '2만원~3만원'],
        ['30000-', '3만원 이상'],
      ]
        .map(function (r) {
          return (
            '<label><input type="radio" name="f-price" value="' + r[0] + '" ' + (state.filters.price === r[0] ? 'checked' : '') + '> ' + r[1] + '</label>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="k-filter-group"><h4>혜택·배송</h4>' +
      '<label><input type="checkbox" name="f-benefit" ' + (state.filters.benefit ? 'checked' : '') + '> 할인상품만</label>' +
      '<label><input type="radio" name="f-delivery" value="" ' + (!state.filters.delivery ? 'checked' : '') + '> 전체배송</label>' +
      '<label><input type="radio" name="f-delivery" value="DAWN" ' + (state.filters.delivery === 'DAWN' ? 'checked' : '') + '> 샛별배송</label>' +
      '<label><input type="radio" name="f-delivery" value="PARCEL" ' + (state.filters.delivery === 'PARCEL' ? 'checked' : '') + '> 택배배송</label>' +
      '</div>' +
      '<button type="button" class="k-filter-reset" data-filter-reset>필터 초기화</button>';
    host.innerHTML = html;

    host.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'f-child') state.filters.child = t.value;
      if (t.name === 'f-price') state.filters.price = t.value;
      if (t.name === 'f-benefit') state.filters.benefit = t.checked;
      if (t.name === 'f-delivery') state.filters.delivery = t.value;
      apply();
    });
    var reset = K.qs('[data-filter-reset]', host);
    if (reset) {
      reset.addEventListener('click', function () {
        state.filters = { child: '', price: '', benefit: false, delivery: '' };
        buildFilters(payload);
        apply();
      });
    }
  }

  function bindSort() {
    var btn = K.qs('[data-sort-btn]');
    var list = K.qs('[data-sort-list]');
    if (!btn || !list) return;
    list.innerHTML = SORTS.map(function (s) {
      return '<button type="button" data-sort="' + s.v + '" class="' + (s.v === state.sort ? 'is-active' : '') + '">' + s.label + '</button>';
    }).join('');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      list.classList.toggle('is-open');
    });
    document.addEventListener('click', function () {
      list.classList.remove('is-open');
    });
    list.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-sort]');
      if (!b) return;
      state.sort = b.getAttribute('data-sort');
      K.qsa('[data-sort]', list).forEach(function (x) {
        x.classList.toggle('is-active', x === b);
      });
      list.classList.remove('is-open');
      apply();
    });
  }

  function bindPaging() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-page]');
      if (!b) return;
      state.page = Number(b.getAttribute('data-page')) || 1;
      paint();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function bindMobileToolbar(payload) {
    var layout = K.qs('.k-list-layout');
    if (!layout) return;
    var filter = K.qs('.k-filter');
    var toolbar = document.createElement('div');
    toolbar.className = 'k-mtoolbar';
    toolbar.innerHTML =
      '<button type="button" class="k-mtoolbar__btn" data-filter-open>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M7 12h10M10 18h4" stroke-linecap="round"/></svg>' +
      '필터</button>' +
      '<span class="k-mtoolbar__count" data-m-count></span>' +
      '<button type="button" class="k-mtoolbar__btn" data-sort-open>' +
      '<span data-sort-label-m>추천순</span>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l7 7 7-7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    layout.parentNode.insertBefore(toolbar, layout);

    var mask = document.createElement('div');
    mask.className = 'k-sheet-mask';
    mask.setAttribute('data-filter-mask', '');
    document.body.appendChild(mask);

    var close = K.qs('[data-filter-close]');
    if (filter) {
      var head = document.createElement('div');
      head.className = 'k-sheet-head';
      head.innerHTML = '<b>필터</b><button type="button" data-filter-close aria-label="닫기">닫기</button>';
      filter.insertBefore(head, filter.firstChild);
    }
    function openSheet() {
      if (filter) filter.classList.add('is-open');
      mask.classList.add('is-open');
      document.body.classList.add('k-lock');
    }
    function closeSheet() {
      if (filter) filter.classList.remove('is-open');
      mask.classList.remove('is-open');
      document.body.classList.remove('k-lock');
    }
    K.qsa('[data-filter-open]').forEach(function (b) {
      b.addEventListener('click', openSheet);
    });
    mask.addEventListener('click', closeSheet);
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-filter-close]')) closeSheet();
    });

    /* 排序：移动端直接复用下拉，点了就关面板 */
    var sortBtn = K.qs('[data-sort-open]');
    var sortList = K.qs('[data-sort-list]');
    if (sortBtn && sortList) {
      sortBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var sheet = sortList.classList.contains('is-open');
        K.qsa('[data-sort-list]').forEach(function (l) {
          l.classList.toggle('is-open', !sheet);
        });
        sortList.classList.add('is-mobile');
      });
      document.addEventListener('click', function (e) {
        if (!e.target.closest || !e.target.closest('[data-sort]')) return;
        sortList.classList.remove('is-mobile');
      });
    }

    /* 子类目 chips（移动端） */
    var children = (payload && payload.children) || [];
    if (children.length) {
      var chips = document.createElement('div');
      chips.className = 'k-chips';
      chips.innerHTML =
        '<button type="button" class="k-chip is-active" data-chip="">전체보기</button>' +
        children
          .map(function (c) {
            return '<a class="k-chip" href="/categories/' + K.esc(c.code) + '">' + K.esc(c.name) + '</a>';
          })
          .join('');
      toolbar.parentNode.insertBefore(chips, toolbar);
    }
  }

  function syncMobileCount(total) {
    var el = K.qs('[data-m-count]');
    if (el) el.textContent = '총 ' + K.fmt(total) + '건';
    var lbl = K.qs('[data-sort-label-m]');
    if (lbl) {
      var s = SORTS.filter(function (x) { return x.v === state.sort; })[0];
      lbl.textContent = s ? s.label : '추천순';
    }
  }

  function boot() {
    var host = K.qs('[data-list]');
    if (!host) return;
    var src = host.getAttribute('data-src');
    var code = host.getAttribute('data-code') || '';
    if (!code) {
      var seg = location.pathname.split('/').filter(Boolean);
      if (seg[0] === 'categories') code = seg[1] || '';
      else if (seg[0] === 'collections') code = seg[1] || '';
      else if (seg[0] === 'market-benefit') code = 'market-benefit';
    }
    var q = parseQuery();
    K.mountLayout({ activeNav: host.getAttribute('data-nav') || '' });
    bindSort();
    bindPaging();

    if (src === 'search') {
      var kw = q.keyword || q.sword || '';
      var input = K.qs('[data-search-input]');
      if (input) input.value = kw;
      if (!kw) {
        host.innerHTML = '<div class="k-empty"><b>검색어를 입력해주세요.</b>찾으시는 상품을 검색해보세요.</div>';
        return;
      }
      var titleEl = K.qs('[data-list-title]');
      if (titleEl) titleEl.textContent = '“' + kw + '” 검색결과';
      K.api
        .search(kw, 1, 4)
        .then(function (res) {
          state.payload = { title: kw + ' 검색결과', items: res.items || [], children: [] };
          bindMobileToolbar(state.payload);
          state.items = res.items || [];
          buildFilters(state.payload);
          apply();
          if (global.PX) global.PX.search(kw);
        })
        .catch(function () {
          host.innerHTML = '<div class="k-empty"><b>검색 결과를 불러오지 못했습니다.</b></div>';
        });
      return;
    }

    var key = (src === 'cat' ? 'cat-' : src === 'coll' ? 'coll-' : '') + code;
    K.api
      .list(key)
      .then(function (payload) {
        state.payload = payload;
        state.items = payload.items || [];
        bindMobileToolbar(payload);
        var titleEl = K.qs('[data-list-title]');
        var descEl = K.qs('[data-list-desc]');
        var crumbEl = K.qs('[data-list-crumb]');
        if (titleEl) titleEl.textContent = payload.title || '';
        if (descEl) descEl.textContent = payload.subtitle || '';
        if (crumbEl) crumbEl.textContent = payload.title || '';
        document.title = (payload.title || '컬리') + ' - 마켓컬리';
        buildFilters(payload);
        apply();
        var banner = K.qs('[data-list-banner]');
        if (banner && payload.banner) {
          banner.innerHTML = '<img src="' + esc(payload.banner) + '" alt="' + esc(payload.title || '') + '">';
        }
      })
      .catch(function () {
        host.innerHTML = '<div class="k-empty"><b>상품을 불러오지 못했습니다.</b></div>';
      });
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
