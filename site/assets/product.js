/* ==========================================================================
   KURLY clone — 상품 상세
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;
  var ICON = K.icon;

  var state = { p: null, qty: 1, variant: null, img: 0, tab: 'detail', reviewFilter: 'all' };

  function noFromPath() {
    var m = location.pathname.match(/\/goods\/(\d+)/);
    if (m) return m[1];
    var q = new URLSearchParams(location.search);
    return q.get('no') || q.get('goodsNo') || '';
  }

  function money(n) {
    return won(n);
  }

  function badgeHTML(p) {
    var out = [];
    (p.stickers || []).forEach(function (s) {
      if (!s.text) return;
      out.push(
        '<span class="k-badge" style="background:' + esc(s.bg || '#5f0080') + ';color:' + esc(s.fg || '#fff') + '">' + esc(s.text) + '</span>',
      );
    });
    if (p.soldout) out.push('<span class="k-badge" style="background:#999">품절</span>');
    else if (p.lowStock) out.push('<span class="k-badge" style="background:#fa622f">마감임박</span>');
    return out.join(' ');
  }

  function priceHTML(p) {
    var sale = K.num(p.salePrice);
    var list = K.num(p.basePrice || p.retailPrice || p.salePrice);
    var r = p.rate || K.rate(sale, list);
    return (
      '<div class="k-pd-pricebox">' +
      '<div class="k-pd-origin">' +
      (list && list > sale ? '<b>' + money(list) + '</b>' : '<b>' + money(sale) + '</b>') +
      '</div>' +
      (list && list > sale
        ? '<div class="k-pd-final"><span class="k-pd-rate">-' + r + '%</span><span class="k-pd-sale">' + money(sale) + (p.multi ? '~' : '') + '</span></div>'
        : '') +
      (p.unitPrice ? '<p class="k-pd-unit">' + esc(p.unitPrice) + '</p>' : '') +
      (p.volume || p.salesUnit
        ? '<p class="k-pd-unit">' + esc([p.volume, p.salesUnit].filter(Boolean).join(' / ')) + '</p>'
        : '') +
      '</div>'
    );
  }

  /* 배송 타입 탭（샛별배송 / 낮배송 …） */
  function deliveryTabsHTML(p) {
    var list = (p.delivery || []).filter(Boolean);
    if (!list.length) list = [{ type: 'DAWN', label: '샛별배송', guide: '', fee: '3,000원 (4만원 이상 무료)' }];
    return (
      '<div class="k-pd-dtabs" data-dtabs>' +
      list
        .map(function (d, i) {
          return (
            '<button type="button" class="' + (i === 0 ? 'is-active' : '') + '" data-dtab="' + i + '">' + esc(d.label || '샛별배송') + '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  /* 상품 정보 rows（판매자/중량/원산지/유통기한…） */
  function infoRowsHTML(p) {
    var rows = [
      ['판매자', p.seller || '-'],
      ['판매단위', p.salesUnit || '-'],
      ['중량/용량', p.volume || '-'],
      ['원산지', p.origin || '-'],
      ['유통기한', p.expiration || '-'],
      ['보관방법', (p.storage || []).join(', ') || '-'],
      ['알레르기', p.allergy || '-'],
    ].filter(function (r) {
      return r[1] && r[1] !== '-';
    });
    if (!rows.length) return '';
    return (
      '<dl class="k-pd-specs">' +
      rows
        .map(function (r) {
          return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(String(r[1]).slice(0, 120)) + '</dd>';
        })
        .join('') +
      '</dl>'
    );
  }

  function benefitHTML(p) {
    var rows = [];
    if (p.brand && p.brand.name) rows.push('<div>브랜드 <b>' + esc(p.brand.name) + '</b></div>');
    if (p.reviewCount) rows.push('<div>리뷰 <b>' + K.reviewLabel(p.reviewCount) + '</b> · 구매 후 적립금 지급</div>');
    rows.push('<div>컬리페이 <b>최대 5%</b> 적립 · 무료배송 기준 ' + K.fmt(K.FREE_SHIP) + '원</div>');
    return '<div class="k-pd-benefit">' + rows.join('') + '</div>';
  }

  function deliveryHTML(p) {
    var list = p.delivery || [];
    if (!list.length) list = [{ type: 'DAWN', label: '샛별배송', guide: '', fee: '3,000원 (4만원 이상 무료)' }];
    return (
      '<div class="k-pd-delivery">' +
      list
        .map(function (d) {
          return (
            '<div class="k-pd-dtype">' +
            '<span class="k-badge">' + esc(d.label || '샛별배송') + '</span>' +
            '<span>' + esc(d.fee || '3,000원 (4만원 이상 무료)') + '</span>' +
            '</div>' +
            (d.guide ? '<div style="color:#999;white-space:pre-line">' + esc(d.guide) + '</div>' : '')
          );
        })
        .join('') +
      '</div>'
    );
  }

  function optionHTML(p) {
    var opts = [];
    if (p.option && Array.isArray(p.option.names) && p.option.names.length) {
      p.option.names.forEach(function (n, i) {
        opts.push({ v: String(i), label: n, price: null });
      });
    } else if ((p.variants || []).length > 1) {
      p.variants.forEach(function (v, i) {
        opts.push({ v: String(i), label: v.name, price: v.sale });
      });
    }
    if (!opts.length) return '';
    return (
      '<div class="k-pd-option"><select data-option aria-label="상품 옵션 선택">' +
      '<option value="">옵션을 선택해주세요</option>' +
      opts
        .map(function (o) {
          return '<option value="' + esc(o.v) + '">' + esc(o.label) + (o.price ? ' · ' + money(o.price) : '') + '</option>';
        })
        .join('') +
      '</select></div>'
    );
  }

  function currentPrice() {
    var p = state.p;
    if (state.variant && state.variant.sale) return K.num(state.variant.sale);
    return K.num(p.salePrice);
  }

  function paintQty() {
    var t = K.qs('[data-pd-total-price]');
    if (t) t.textContent = money(currentPrice() * state.qty);
    var mp = K.qs('[data-pd-mobile-price]');
    if (mp) mp.textContent = money(currentPrice() * state.qty);
    var input = K.qs('[data-qty-input]');
    if (input) input.value = String(state.qty);
  }

  /* 상세 블록：INTRO / CHECK_POINT / PICK / TIP（1:1 对应原站组件） */
  function blockHead(mods, fallback) {
    var h = mods.filter(function (m) { return m.t === 'html' && m.style === 'TITLE_2'; })[0];
    var html = h ? h.html : fallback ? '<p>' + esc(fallback) + '</p>' : '';
    return html ? '<h3 class="k-detail-h3">' + html + '</h3>' : '';
  }

  function checkBlock(mods) {
    var items = [];
    mods.forEach(function (m) {
      if (m.t === 'check') items = items.concat(m.items);
    });
    if (!items.length) return '';
    return (
      '<section class="k-dsec k-dsec--cp">' +
      blockHead(mods, 'Check Point') +
      '<div class="k-cp">' +
      items
        .map(function (it) {
          return (
            '<div class="k-cp__item">' +
            '<p class="k-cp__title"><i class="k-cp__dot"></i>' + esc(it.title) + '</p>' +
            '<div class="k-detail-html k-detail-html--sm">' + it.html + '</div>' +
            '</div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }

  function pickBlock(mods) {
    var picks = mods.filter(function (m) { return m.t === 'pick'; });
    if (!picks.length) return '';
    return (
      '<section class="k-dsec">' +
      blockHead(mods, "Kurly's Pick") +
      '<div class="k-pick">' +
      picks
        .map(function (m) {
          return (
            '<div class="k-pick__row">' +
            (m.img ? '<div class="k-pick__img"><img src="' + esc(m.img) + '" alt="" loading="lazy"></div>' : '') +
            '<div class="k-pick__body">' +
            (m.title ? '<p class="k-pick__title">' + m.title + '</p>' : '') +
            (m.html ? '<div class="k-detail-html k-detail-html--sm">' + m.html + '</div>' : '') +
            '</div></div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }

  function tipBlock(mods) {
    var tips = mods.filter(function (m) { return m.t === 'tip'; });
    if (!tips.length) return '';
    return (
      '<section class="k-dsec">' +
      blockHead(mods, "Kurly's Tip") +
      '<div class="k-tip">' +
      tips
        .map(function (m) {
          return (
            '<div class="k-tip__item">' +
            (m.title ? '<h4 class="k-tip__title">' + m.title + '</h4>' : '') +
            (m.html ? '<div class="k-detail-html k-detail-html--sm">' + m.html + '</div>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }

  function genericBlock(mods) {
    return (
      '<section class="k-dsec k-dsec--plain">' +
      mods
        .map(function (m) {
          if (m.t === 'img') return '<img class="k-detail-img" src="' + esc(m.src) + '" alt="' + esc(m.alt || '') + '" loading="lazy">';
          if (m.t === 'html') {
            var align = 'text-align:' + (m.align === 'center' ? 'center' : m.align === 'right' ? 'right' : 'left') + ';';
            return '<div class="k-detail-html" style="' + align + '">' + m.html + '</div>';
          }
          if (m.t === 'check') {
            return (
              '<div class="k-cp">' +
              m.items
                .map(function (it) {
                  return '<div class="k-cp__item"><p class="k-cp__title"><i class="k-cp__dot"></i>' + esc(it.title) + '</p><div class="k-detail-html k-detail-html--sm">' + it.html + '</div></div>';
                })
                .join('') +
              '</div>'
            );
          }
          return '';
        })
        .join('') +
      '</section>'
    );
  }

  function renderBlocks(blocks) {
    return (blocks || [])
      .map(function (b) {
        var mods = b.modules || [];
        if (b.type === 'CHECK_POINT') return checkBlock(mods);
        if (b.type === 'PICK') return pickBlock(mods);
        if (b.type === 'TIP') return tipBlock(mods);
        if (b.type === 'COMMENT') return '';
        return genericBlock(mods);
      })
      .join('');
  }

  function noticeTable(rows) {
    if (!rows || !rows.length) return '';
    return (
      '<table class="k-notice-table"><tbody>' +
      rows
        .map(function (r) {
          return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>';
        })
        .join('') +
      '</tbody></table>'
    );
  }

  function reviewsHTML(p) {
    var list = p.reviews || [];
    if (!list.length) {
      return '<div class="k-empty" style="padding:50px 0"><b>첫 리뷰를 작성해주세요</b>이 상품의 첫 번째 후기가 되어보세요.</div>';
    }
    var filtered = state.reviewFilter === 'photo' ? list.filter(function (r) { return (r.images || []).length; }) : list;
    return (
      '<div class="k-pd-review-summary">' +
      '<div><div class="k-pd-review-score">' + K.reviewLabel(p.reviewCount) + '</div>' +
      '<div class="k-pd-review-count">총 리뷰 ' + K.fmt(p.reviewCount) + '개</div></div>' +
      '<div class="k-pd-review-bars">' +
      '<div class="k-pd-review-bar"><span>포토리뷰</span><i><b style="width:' + Math.min(100, (list.filter(function (r) { return (r.images || []).length; }).length / list.length) * 100) + '%"></b></i></div>' +
      '<div class="k-pd-review-bar"><span>구매인증</span><i><b style="width:100%"></b></i></div>' +
      '</div></div>' +
      '<div style="display:flex;gap:6px;padding:12px 0">' +
      '<button type="button" class="k-btn k-btn--gray" data-review-filter="all" style="height:30px;font-size:11.5px">전체</button>' +
      '<button type="button" class="k-btn k-btn--gray" data-review-filter="photo" style="height:30px;font-size:11.5px">포토리뷰</button>' +
      '</div>' +
      (filtered.length
        ? filtered
            .map(function (r) {
              var imgsHTML = (r.images || []).length
                ? '<div class="k-review-imgs">' +
                  r.images
                    .slice(0, 6)
                    .map(function (src) {
                      return '<img src="' + esc(src) + '" alt="리뷰 이미지" loading="lazy">';
                    })
                    .join('') +
                  '</div>'
                : '';
              return (
                '<article class="k-review">' +
                '<div class="k-review-head">' +
                (r.grade ? '<span class="k-review-grade">' + esc(r.grade) + '</span>' : '') +
                '<span>' + esc(r.author || '고객') + '</span>' +
                '<span class="k-review-date">' + esc(r.date || '') + '</span>' +
                '</div>' +
                '<div class="k-review-body">' + esc(r.body || '') + '</div>' +
                imgsHTML +
                (r.product ? '<div class="k-review-product">옵션: ' + esc(r.product) + '</div>' : '') +
                '<div class="k-review-like">도움돼요 ' + (r.like || 0) + '</div>' +
                '</article>'
              );
            })
            .join('')
        : '<div class="k-empty" style="padding:40px 0">포토리뷰가 없습니다.</div>'
      )
    );
  }

  function render(p) {
    state.p = p;
    var host = K.qs('[data-product]');
    var catCode = (p.categories && p.categories[0]) || '';
    var imgs = (p.images || []).filter(Boolean);
    if (!imgs.length) imgs = ['/assets/placeholder.svg'];
    var sale = K.num(p.salePrice);
    var list = K.num(p.basePrice || p.retailPrice || sale);
    var r = p.rate || K.rate(sale, list);
    var tabs = [
      ['detail', '상품정보'],
      ['review', '후기 ' + K.reviewLabel(p.reviewCount)],
      ['qna', '문의'],
      ['guide', '배송·교환·환불'],
    ];

    host.innerHTML =
      '<div class="k-container">' +
      '<nav class="k-breadcrumb" style="padding-top:18px">' +
      '<a href="/">홈</a>' + ICON.chevronR +
      '<a href="/categories/' + esc(catCode) + '" data-breadcrumb-cat>' + esc(catCode || '카테고리') + '</a>' +
      '</nav>' +
      '<div class="k-pd">' +
      '<div class="k-pd-gallery">' +
      '<div class="k-pd-slider" data-pd-slider>' +
      imgs
        .slice(0, 8)
        .map(function (src, i) {
          return '<div class="k-pd-slide"><img src="' + esc(src) + '" alt="' + esc(p.name) + ' 상품 이미지 ' + (i + 1) + '" data-main-img="' + i + '"></div>';
        })
        .join('') +
      '</div>' +
      '<div class="k-pd-dots" data-pd-dots>' +
      imgs
        .slice(0, 8)
        .map(function (_, i) {
          return '<button type="button" class="' + (i === 0 ? 'is-active' : '') + '" data-pd-dot="' + i + '" aria-label="이미지 ' + (i + 1) + '"></button>';
        })
        .join('') +
      '</div>' +
      (imgs.length > 1
        ? '<div class="k-pd-thumbs">' +
          imgs
            .slice(0, 8)
            .map(function (src, i) {
              return '<button type="button" class="' + (i === 0 ? 'is-active' : '') + '" data-thumb="' + i + '"><img src="' + esc(src) + '" alt=""></button>';
            })
            .join('') +
          '</div>'
        : '') +
      (p.brand && p.brand.name
        ? '<a class="k-pd-brand" href="/collections/brand"><img src="' + esc(p.brand.image || '') + '" alt=""><span>' + esc(p.brand.name) + ' ›</span><em>브랜드관</em></a>'
        : '') +
      '</div>' +
      '<div class="k-pd-info">' +
      (badgeHTML(p) ? '<div style="margin-bottom:8px;display:flex;gap:4px">' + badgeHTML(p) + '</div>' : '') +
      '<h1 class="k-pd-title">' + esc(p.name) + '</h1>' +
      (p.short ? '<p class="k-pd-subtitle">' + esc(p.short) + '</p>' : '') +
      '<div class="k-pd-share">' +
      '<button type="button" class="k-btn k-btn--gray" style="height:28px;font-size:11px" data-share>' + ICON.share + ' 공유</button>' +
      '<span style="font-size:11.5px;color:#999;display:inline-flex;align-items:center;gap:4px">리뷰 ' + K.reviewLabel(p.reviewCount) + '</span>' +
      '</div>' +
      priceHTML(p) +
      deliveryTabsHTML(p) +
      infoRowsHTML(p) +
      benefitHTML(p) +
      deliveryHTML(p) +
      optionHTML(p) +
      '<div class="k-pd-qty"><span>수량</span>' +
      '<span class="k-stepper"><button type="button" data-qty="-1" aria-label="수량 감소">' + ICON.minus + '</button>' +
      '<input type="text" inputmode="numeric" value="1" data-qty-input aria-label="수량">' +
      '<button type="button" data-qty="1" aria-label="수량 증가">' + ICON.plus + '</button></span>' +
      '</div>' +
      '<div class="k-pd-total"><span>총 상품금액</span><b data-pd-total-price>' + money(sale) + '</b></div>' +
      '<div class="k-pd-actions">' +
      '<button type="button" class="k-icon-btn" data-wish aria-label="찜하기">' + ICON.heart + '</button>' +
      '<button type="button" class="k-btn k-btn--outline" data-add-cart>장바구니 담기</button>' +
      '<button type="button" class="k-btn k-btn--purple" data-buy-now>바로구매</button>' +
      '</div>' +
      '</div></div>' +
      '<div class="k-pd-tabs" data-pd-tabs>' +
      tabs
        .map(function (t) {
          return '<button type="button" data-tab="' + t[0] + '" class="' + (t[0] === 'detail' ? 'is-active' : '') + '">' + t[1] + '</button>';
        })
        .join('') +
      '</div>' +
      '<div data-pd-panel="detail" class="k-pd-detail">' +
      (renderBlocks(p.blocks) || '<p style="padding:40px 0;text-align:center;color:#999">상품 상세 정보가 없습니다.</p>') +
      '<h3 class="k-detail-title">상품정보 고시</h3>' +
      ((p.notices && p.notices[0] && p.notices[0].items) ? noticeTable(p.notices[0].items) : '') +
      ((p.headerNotices || []).length ? noticeTable(p.headerNotices) : '') +
      ((p.footerNotices || []).length ? noticeTable(p.footerNotices) : '') +
      ((p.noticesPlain || []).length ? noticeTable(p.noticesPlain) : '') +
      ((p.sellerNotice || []).length
        ? '<h3 class="k-detail-title">판매자 정보</h3>' + noticeTable(p.sellerNotice)
        : '') +
      (p.origin || p.expiration || p.allergy
        ? '<h3 class="k-detail-title">상품 부가정보</h3>' +
          noticeTable(
            [
              ['원산지', p.origin || '-'],
              ['보관방법', (p.storage || []).join(', ') || '-'],
              ['유통기한', p.expiration || '-'],
              ['알레르기', p.allergy || '-'],
              ['판매자', p.seller || '-'],
              ['A/S', p.afterSale || '-'],
            ].filter(function (x) { return true; }),
          )
        : '') +
      '</div>' +
      '<div data-pd-panel="review" class="k-pd-detail" hidden>' + reviewsHTML(p) + '</div>' +
      '<div data-pd-panel="qna" class="k-pd-detail" hidden>' +
      '<div class="k-empty" style="padding:50px 0"><b>등록된 상품 문의가 없습니다.</b>1:1 문의로 궁금한 점을 남겨주세요.</div>' +
      '</div>' +
      '<div data-pd-panel="guide" class="k-pd-detail" hidden>' +
      '<h3 class="k-detail-title">배송 안내</h3>' +
      noticeTable([
        ['배송방법', (p.delivery || []).map(function (d) { return d.label; }).join(', ') || '샛별배송'],
        ['배송비', '3,000원 (4만원 이상 무료배송)'],
        ['배송기간', '주문 마감(23시) 이후 다음날 아침 7시 전 도착'],
        ['교환/반품', '수령 후 7일 이내 신청 가능 (신선식품은 상품 특성상 제한)'],
      ]) +
      '<h3 class="k-detail-title">교환·환불 안내</h3>' +
      noticeTable([
        ['반품 배송비', '편도 3,000원 / 왕복 6,000원'],
        ['환불 기간', '반품 완료 후 3영업일 이내'],
        ['불가 사유', '신선식품 개봉·섭취, 상품 훼손 시'],
      ]) +
      '</div>' +
      '<div data-related style="padding:20px 0 70px"></div>' +
      '</div>' +
      '<div class="k-mobile-bar">' +
      '<button type="button" class="k-mobile-wish" data-wish aria-label="찜하기">' + ICON.heart + '</button>' +
      '<span class="k-mobile-price"><b data-pd-mobile-price>' + money(sale) + '</b><span data-pd-mobile-rate>' + (r ? r + '%' : '') + '</span></span>' +
      '<button type="button" class="k-btn k-btn--outline" data-add-cart>장바구니</button>' +
      '<button type="button" class="k-btn k-btn--purple" data-buy-now>바로구매</button>' +
      '</div>';

    bind(p, imgs);
    document.title = p.name + ' - 마켓컬리';
    if (global.PX) global.PX.viewContent(p);
    loadRelated(p);
    fillBreadcrumb(catCode);
  }

  function fillBreadcrumb(catCode) {
    if (!catCode) return;
    var el = K.qs('[data-breadcrumb-cat]');
    if (!el) return;
    K.api
      .menu()
      .then(function (menu) {
        var name = '';
        (menu.roots || []).forEach(function (r) {
          if (String(r.code) === String(catCode)) name = r.name;
          (r.children || []).forEach(function (c) {
            if (String(c.code) === String(catCode)) name = c.name;
          });
        });
        if (name) el.textContent = name;
      })
      .catch(function () {});
  }

  function addToCart() {
    var p = state.p;
    var optLabel = '';
    var sel = K.qs('[data-option]');
    if (sel && sel.value !== '') {
      optLabel = sel.options[sel.selectedIndex].textContent;
    } else if (sel) {
      K.toast('옵션을 선택해주세요.');
      sel.focus();
      return false;
    }
    var price = currentPrice();
    K.cart.add(
      {
        no: p.no,
        name: p.name,
        img: (p.images || [])[0],
        price: price,
        listPrice: p.basePrice || price,
        opt: optLabel,
        delivery: (p.delivery && p.delivery[0] && p.delivery[0].label) || '샛별배송',
        deliveryType: (p.delivery && p.delivery[0] && p.delivery[0].type) || 'DAWN',
        maxEa: p.maxEa,
      },
      state.qty,
    );
    if (global.PX) global.PX.addToCart({ no: p.no, name: p.name, salePrice: price }, state.qty);
    return true;
  }

  function bind(p, imgs) {
    var slider = K.qs('[data-pd-slider]');
    var slides = slider ? K.qsa('.k-pd-slide', slider) : [];
    function goTo(i, smooth) {
      if (!slider || !slides[i]) return;
      slider.scrollTo({ left: slides[i].offsetLeft - slider.offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
      K.qsa('[data-thumb]').forEach(function (x) {
        x.classList.toggle('is-active', Number(x.getAttribute('data-thumb')) === i);
      });
      K.qsa('[data-pd-dot]').forEach(function (x) {
        x.classList.toggle('is-active', Number(x.getAttribute('data-pd-dot')) === i);
      });
    }
    if (slider) {
      slider.addEventListener('scroll', function () {
        var w = slider.clientWidth || 1;
        var i = Math.round(slider.scrollLeft / w);
        K.qsa('[data-pd-dot]').forEach(function (x) {
          x.classList.toggle('is-active', Number(x.getAttribute('data-pd-dot')) === i);
        });
      });
    }
    K.qsa('[data-thumb]').forEach(function (b) {
      b.addEventListener('click', function () {
        goTo(Number(b.getAttribute('data-thumb')), true);
      });
    });
    K.qsa('[data-pd-dot]').forEach(function (b) {
      b.addEventListener('click', function () {
        goTo(Number(b.getAttribute('data-pd-dot')), true);
      });
    });
    K.qsa('[data-qty]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = Number(b.getAttribute('data-qty'));
        var max = p.maxEa ? K.num(p.maxEa) : 9999;
        state.qty = Math.max(1, Math.min(max, state.qty + d));
        paintQty();
      });
    });
    var input = K.qs('[data-qty-input]');
    if (input) {
      input.addEventListener('change', function () {
        var v = K.num(input.value) || 1;
        state.qty = Math.max(1, Math.min(p.maxEa ? K.num(p.maxEa) : 9999, v));
        paintQty();
      });
    }
    var sel = K.qs('[data-option]');
    if (sel) {
      sel.addEventListener('change', function () {
        var v = sel.value;
        state.variant = v === '' ? null : (p.variants || [])[Number(v)] || null;
        var priceEl = K.qs('.k-pd-sale');
        if (priceEl && state.variant && state.variant.sale) priceEl.textContent = money(state.variant.sale);
        paintQty();
      });
    }
    K.qsa('[data-add-cart]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        addToCart();
      });
    });
    K.qsa('[data-buy-now]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        if (addToCart()) location.href = '/checkout';
      });
    });
    var wish = K.qs('[data-wish]');
    if (wish) {
      wish.addEventListener('click', function () {
        wish.classList.toggle('is-on');
        K.toast(wish.classList.contains('is-on') ? '찜한 상품에 추가했습니다.' : '찜을 해제했습니다.');
      });
    }
    var share = K.qs('[data-share]');
    if (share) {
      share.addEventListener('click', function () {
        var url = location.href;
        if (navigator.share) navigator.share({ title: p.name, url: url }).catch(function () {});
        else if (navigator.clipboard) {
          navigator.clipboard.writeText(url).then(function () {
            K.toast('상품 주소를 복사했습니다.');
          });
        }
      });
    }
    K.qsa('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        var tab = b.getAttribute('data-tab');
        K.qsa('[data-tab]').forEach(function (x) {
          x.classList.toggle('is-active', x === b);
        });
        K.qsa('[data-pd-panel]').forEach(function (panel) {
          panel.hidden = panel.getAttribute('data-pd-panel') !== tab;
        });
        if (tab !== 'detail') {
          var top = K.qs('[data-pd-tabs]');
          if (top) window.scrollTo({ top: top.offsetTop - 10, behavior: 'smooth' });
        }
      });
    });
    K.qsa('[data-review-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.reviewFilter = b.getAttribute('data-review-filter');
        var panel = K.qs('[data-pd-panel="review"]');
        panel.innerHTML = reviewsHTML(p);
        bind(p, imgs);
      });
    });
    paintQty();
  }

  function loadRelated(p) {
    var host = K.qs('[data-related]');
    if (!host) return;
    var cat = (p.categories || [])[0];
    if (!cat) return;
    K.api
      .list('cat-' + cat)
      .then(function (payload) {
        var items = (payload.items || []).filter(function (it) {
          return String(it.no) !== String(p.no);
        }).slice(0, 12);
        if (!items.length) return;
        host.innerHTML =
          '<div class="k-sec__head" style="padding-left:0;align-items:flex-start">' +
          '<h2 class="k-sec__title" style="justify-content:flex-start;font-size:24px;line-height:32px">이 상품과 함께 많이 본 상품</h2>' +
          '</div>' +
          '<div class="k-track"><div class="k-track__inner">' +
          items
            .map(function (it) {
              return '<div class="k-track__item">' + K.cardHTML(it) + '</div>';
            })
            .join('') +
          '</div></div>';
      })
      .catch(function () {});
  }

  function boot() {
    K.mountLayout({ activeNav: '' });
    var host = K.qs('[data-product]');
    if (!host) return;
    var no = noFromPath();
    if (!no) {
      host.innerHTML = '<div class="k-empty"><b>상품을 찾을 수 없습니다.</b></div>';
      return;
    }
    host.innerHTML = '<div class="k-container" style="padding:40px 0"><div class="k-skel" style="height:420px"></div></div>';
    K.api
      .product(no)
      .then(render)
      .catch(function (e) {
        console.error('[product] render failed', e && e.stack ? e.stack : e);
        host.innerHTML =
          '<div class="k-container"><div class="k-empty"><b>상품을 불러오지 못했습니다.</b>' +
          esc(String((e && e.message) || e)) +
          '</div></div>';
      });
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
