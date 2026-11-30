/* ==========================================================================
   KURLY clone — 首页（1:1 复刻 kurly.com/main 的 19 种 section 模板）
   实测：容器 1050 · section padding 40px 0 · 标题 28/36 500 居中 + 32px 箭头
        卡片 249×501 · 图 360:468 · 담기条 36 高 · 间距 18
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;
  var ICON = K.icon;

  var state = { sections: [], menu: null, heroTimer: null, tracks: [] };

  /* 32×32 箭头（原站 section 标题后那个） */
  var ARROW_32 =
    '<svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<g fill="none" fill-rule="evenodd"><path d="M0 0h32v32H0z"></path>' +
    '<path d="m10.952 23.384 2.096 2.146 10.055-9.825-9.701-10.278-2.182 2.06 7.677 8.133z" fill="#333" fill-rule="nonzero"></path></g></svg>';

  /* ------------------------- 链接归一化 ------------------------- */
  function normLink(link, section) {
    if (!link) return '/';
    var s = String(link);
    s = s.replace(/^https?:\/\/www\.kurly\.com/, '').replace(/^https?:\/\/kurly\.com/, '');
    var m;
    if ((m = s.match(/^\/(goods|product)\/(\d+)/))) return '/goods/' + m[2];
    if ((m = s.match(/^\/categories\/(\d+)/))) return '/categories/' + m[1];
    if ((m = s.match(/^\/collections\/([^?&#]+)/))) return '/collections/' + m[1];
    if ((m = s.match(/^\/panels\/([^?&#]+)/))) return '/panels/' + m[1];
    if ((m = s.match(/^\/collection-groups\/([^?&#]+)/))) return '/collections/' + m[1];
    if (s.indexOf('/shop/goods/goods_list.php?category=') === 0) {
      return '/categories/' + s.split('category=')[1].split('&')[0];
    }
    if (/^https?:\/\/event\.kurly\.com/.test(link)) {
      var code = section && section.data && section.data.collection_code;
      if (code) return '/collections/' + code;
      var first = section && section.data && section.data.products && section.data.products[0];
      if (first) return '/goods/' + first.no;
      return '/';
    }
    return s || '/';
  }

  /* ------------------------- 商品卡数据 ------------------------- */
  function cardOf(p) {
    var stickers = (p.stickers_v2 || [])
      .map(function (s) {
        var texts = (s.content && s.content.contents ? s.content.contents : []).map(function (c) {
          return c.text;
        });
        return {
          text: texts.filter(Boolean).join(' '),
          bg: (s.content && s.content.background_color_code) || '#5f0080',
          fg: (s.content && s.content.contents && s.content.contents[0] && s.content.contents[0].font_color_code) || '#fff',
        };
      })
      .filter(function (s) {
        return s.text;
      });
    var isCoupon = stickers.filter(function (s) {
      return /쿠폰|%/.test(s.text);
    });
    return {
      no: p.no,
      name: p.name,
      img: p.product_vertical_medium_url || p.list_image_url || '',
      sale: p.discounted_price != null ? p.discounted_price : p.sales_price,
      list: p.sales_price,
      rate: p.discount_rate,
      multi: !!p.is_multiple_price,
      reviewNum: reviewNumOf(p.review_count),
      soldout: !!p.is_sold_out,
      stickers: stickers,
      coupon: isCoupon.length ? isCoupon[0].text : '',
      deliveryLabel:
        (p.delivery_type_infos && p.delivery_type_infos[0] && (p.delivery_type_infos[0].short_description || p.delivery_type_infos[0].description)) ||
        '샛별배송',
      only: !!(p.tags || []).some(function (t) {
        return t && (t.type === 'KURLY_ONLY' || t.name === 'Kurly Only');
      }),
    };
  }

  function reviewNumOf(v) {
    if (typeof v === 'number') return v;
    var s = String(v || '').replace(/[^\d+]/g, '');
    if (s.indexOf('+') >= 0) return 9999;
    return Number(s) || 0;
  }

  /* ------------------------- 公共块 ------------------------- */
  function sectionHead(section, moreHref) {
    if (!section.title && !section.subtitle) return '';
    var inner =
      (section.title
        ? '<a class="k-sec__headlink" href="' + esc(moreHref || '/') + '"><h2 class="k-sec__title">' + esc(section.title) + ARROW_32 + '</h2></a>'
        : '') +
      (section.subtitle ? '<p class="k-sec__sub">' + esc(section.subtitle) + '</p>' : '');
    return '<div class="k-sec__head">' + inner + '</div>';
  }

  function track(products) {
    var items = products
      .map(function (p) {
        return '<div class="k-track__item">' + K.cardHTML(cardOf(p)) + '</div>';
      })
      .join('');
    return (
      '<div class="k-track" data-track>' +
      '<button type="button" class="k-track__nav k-track__nav--prev" data-track-prev aria-label="이전 상품">' +
      ICON.chevronL +
      '</button>' +
      '<div class="k-track__inner" data-track-inner>' +
      items +
      '</div>' +
      '<button type="button" class="k-track__nav k-track__nav--next" data-track-next aria-label="다음 상품">' +
      ICON.chevronR +
      '</button>' +
      '</div>'
    );
  }

  function wrapSection(inner) {
    return '<div class="k-sec"><section class="k-sec__inner">' + inner + '</section></div>';
  }

  /* ------------------------- 各模板 ------------------------- */
  var render = {
    /* 主轮播：full-bleed 1440×370 */
    main_banner: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<div class="k-hero" data-hero>' +
        '<div class="k-hero-track" data-hero-track>' +
        items
          .map(function (it) {
            return (
              '<div class="k-hero-slide"><a href="' +
              esc(normLink(it.link, s)) +
              '"><picture>' +
              '<source media="(max-width: 719px)" srcset="' + esc(it.main_banner_mobile_url || it.image_url) + '">' +
              '<img src="' + esc(it.main_banner_pc_url || it.image_url) + '" alt="' + esc(it.title || '') + '" fetchpriority="high">' +
              '</picture></a></div>'
            );
          })
          .join('') +
        '</div>' +
        '<button type="button" class="k-hero-nav k-hero-nav--prev" data-hero-prev aria-label="이전 배너">' + ICON.chevronL + '</button>' +
        '<button type="button" class="k-hero-nav k-hero-nav--next" data-hero-next aria-label="다음 배너">' + ICON.chevronR + '</button>' +
        '<div class="k-hero-dots">' +
        '<button type="button" data-hero-prev aria-label="이전">' + ICON.chevronL + '</button>' +
        '<span data-hero-index>1 / ' + items.length + '</span>' +
        '<button type="button" data-hero-next aria-label="다음">' + ICON.chevronR + '</button>' +
        '</div></div>'
      );
    },

    /* 4 列竖版 배너 */
    main_banner_carousel: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return wrapSection(
        sectionHead(s, normLink(items[0].link, s)) +
          '<div class="k-banners">' +
          items
            .slice(0, 8)
            .map(function (it) {
              return (
                '<a href="' + esc(normLink(it.link, s)) + '">' +
                '<img src="' + esc(it.main_vertical_banner_pc_url || it.image_url) + '" alt="' + esc(it.title || '') + '" loading="lazy">' +
                '</a>'
              );
            })
            .join('') +
          '</div>',
      );
    },

    /* 3 列横版 배너 */
    main_banner_carousel_horizontal: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return wrapSection(
        sectionHead(s, normLink(items[0].link, s)) +
          '<div class="k-banners k-banners--3">' +
          items
            .slice(0, 6)
            .map(function (it) {
              return (
                '<a href="' + esc(normLink(it.link, s)) + '">' +
                '<img src="' + esc(it.main_horizontal_banner_pc_url || it.image_url) + '" alt="' + esc(it.title || '') + '" loading="lazy">' +
                '</a>'
              );
            })
            .join('') +
          '</div>',
      );
    },

    /* 全宽 라인 배너 */
    random_line_banner: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<div class="k-sec" style="padding:12px 0"><div class="k-sec__inner">' +
        items
          .slice(0, 1)
          .map(function (it) {
            return (
              '<a class="k-linebanner" href="' + esc(normLink(it.link, s)) + '">' +
              '<img src="' + esc(it.image_url || it.banner_pc_url || '') + '" alt="' + esc(it.title || '') + '" loading="lazy">' +
              '</a>'
            );
          })
          .join('') +
        '</div></div>'
      );
    },

    /* 快捷入口（圆角图标） */
    quick_menu: function (s) {
      var quick = (state.menu && state.menu.quick) || [];
      if (!quick.length) return '';
      return wrapSection(
        '<div class="k-quick">' +
          quick
            .slice(0, 8)
            .map(function (q) {
              return (
                '<a href="' + esc(normLink(q.link, s)) + '">' +
                (q.icon ? '<img src="' + esc(q.icon) + '" alt="' + esc(q.name) + '" loading="lazy">' : '<span class="k-quick-ph"></span>') +
                '<span>' + esc(q.name) + '</span></a>'
              );
            })
            .join('') +
          '</div>',
      );
    },

    /* 商品轨道（随机 컬렉션 / MD / 오늘의 추천 / 광고 상품） */
    random_collection: renderRail,
    random_collection_nocache: renderRail,
    mab_collection: renderRail,
    today_recommendation: renderRail,
    ad_product_carousel: renderRail,

    /* MD특가：800×400 广告图 + 商品行（每行 2 个） */
    md_special_price: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      var end = items[0].promotion_end_time;
      return wrapSection(
        sectionHead(s, '') +
          (end
            ? '<div class="k-deal-head"><span class="k-deal-timer">' + ICON.clock + ' ' + esc(String(end).slice(5, 16).replace('T', ' ')) + ' 마감</span></div>'
            : '') +
          '<div class="k-mdspecial">' +
          items
            .slice(0, 2)
            .map(function (it) {
              var p = it.product || it;
              var sale = p.discounted_price != null ? p.discounted_price : p.sales_price;
              var list = p.sales_price;
              var r = p.discount_rate || K.rate(sale, list);
              return (
                '<div class="k-mdspecial__item" data-no="' + esc(p.no) + '">' +
                '<a class="k-mdspecial__link" href="/goods/' + esc(p.no) + '">' +
                '<div class="k-mdspecial__img"><img src="' + esc(it.image_url || p.product_vertical_medium_url || '') + '" alt="' + esc(p.name || '') + '" loading="lazy"></div>' +
                '<h4 class="k-card__name" style="margin-top:14px">' + esc(p.name || '') + '</h4>' +
                '<div class="k-card__pricerow" style="margin-top:6px">' +
                (list && list > sale ? '<span class="k-card__list">' + won(list) + '</span>' : '') +
                '<div class="k-card__prices">' +
                (r ? '<span class="k-card__rate">' + r + '%</span>' : '') +
                '<span class="k-card__sale">' + won(sale) + (p.is_multiple_price ? '~' : '') + '</span>' +
                '</div></div></a>' +
                '<button type="button" class="k-card__add" style="margin-top:12px" data-add="' + esc(p.no) + '" aria-label="장바구니 담기">' +
                '<span class="k-card__addicon">' + ICON.cart + '</span><span class="k-card__addtext">담기</span></button>' +
                '</div>'
              );
            })
            .join('') +
          '</div>',
      );
    },

    /* 특가（带计时器） */
    special_deal: function (s) {
      var items = (s.data && s.data.products) || (Array.isArray(s.data) ? s.data : []);
      if (!items.length) return '';
      var end = s.data && s.data.end_datetime;
      return wrapSection(
        sectionHead(s, s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '') +
          (end ? '<div class="k-deal-head"><span class="k-deal-timer">' + ICON.clock + ' 특가 마감 ' + esc(String(end).slice(5, 16).replace('T', ' ')) + '</span></div>' : '') +
          track(items),
      );
    },

    /* 마감세일 */
    closing_sale: function (s) {
      var items = (s.data && s.data.products) || [];
      if (!items.length) return '';
      return wrapSection(
        sectionHead(s, s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '') +
          '<div class="k-deal-head"><span class="k-deal-timer">' + ICON.clock + ' 마감임박 세일</span></div>' +
          track(items),
      );
    },

    /* 실시간 랭킹（数字列表） */
    random_collection_number: function (s) {
      var items = (s.data && s.data.products) || [];
      if (!items.length) return '';
      return wrapSection(
        sectionHead(s, s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '') +
          '<div class="k-numlist">' +
          items
            .slice(0, 18)
            .map(function (p, i) {
              return '<a href="/goods/' + esc(p.no) + '"><span>' + (i + 1) + '</span>' + esc(p.name) + '</a>';
            })
            .join('') +
          '</div>',
      );
    },

    /* 카테고리 랭킹（컬렉션 목록） */
    group_collection_product_number: function (s) {
      var collections = (s.data && s.data.collections) || [];
      if (!collections.length) return '';
      return wrapSection(
        sectionHead(s, '') +
          '<div class="k-numlist" style="grid-template-columns:repeat(4,1fr)">' +
          collections
            .map(function (c, i) {
              return '<a href="/collections/' + esc(c.code) + '"><span>' + (i + 1) + '</span>' + esc(c.name) + '</a>';
            })
            .join('') +
          '</div>',
      );
    },

    /* 브랜드 원형 */
    group_collection_circle: function (s) {
      var collections = (s.data && s.data.collections) || [];
      if (!collections.length) return '';
      return wrapSection(
        sectionHead(s, '') +
          '<div class="k-circle-grid">' +
          collections
            .slice(0, 16)
            .map(function (c) {
              return (
                '<a class="k-circle-item" href="/collections/' +
                esc(c.code) +
                '"><img src="' +
                esc(c.collection_thumbnail_pc_url || c.thumbnail_image_url || '') +
                '" alt="' +
                esc(c.name) +
                '" loading="lazy"><span>' +
                esc(c.name) +
                '</span></a>'
              );
            })
            .join('') +
          '</div>',
      );
    },

    /* MD 추천（分类胶囊） */
    md_choice: function (s) {
      var choices = (s.data && s.data.md_choices) || [];
      if (!choices.length) return '';
      return wrapSection(
        sectionHead(s, '') +
          '<div class="k-numlist" style="grid-template-columns:repeat(5,1fr)">' +
          choices
            .slice(0, 20)
            .map(function (c) {
              return '<a href="/categories/' + esc(c.code) + '"><span>MD</span>' + esc(c.name) + '</a>';
            })
            .join('') +
          '</div>',
      );
    },

    related_viewed_products: function () {
      return '';
    },
    notice_banner: function () {
      return '';
    },
  };

  function renderRail(s) {
    var items = (s.data && s.data.products) || (Array.isArray(s.data) ? s.data : []);
    if (!items.length) return '';
    var more = s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '';
    return wrapSection(sectionHead(s, more) + track(items.slice(0, 20)));
  }

  /* ------------------------- 交互 ------------------------- */
  function bindHero() {
    var hero = K.qs('[data-hero]');
    if (!hero) return;
    var trackEl = K.qs('[data-hero-track]', hero);
    var slides = K.qsa('.k-hero-slide', hero);
    var label = K.qs('[data-hero-index]', hero);
    if (slides.length < 2) {
      K.qsa('.k-hero-nav, [data-hero-prev], [data-hero-next]', hero).forEach(function (b) {
        b.style.display = 'none';
      });
      return;
    }
    var idx = 0;
    function go(n) {
      idx = (n + slides.length) % slides.length;
      trackEl.style.transform = 'translateX(' + -100 * idx + '%)';
      if (label) label.textContent = idx + 1 + ' / ' + slides.length;
    }
    function restart() {
      clearInterval(state.heroTimer);
      state.heroTimer = setInterval(function () {
        go(idx + 1);
      }, 5000);
    }
    K.qsa('[data-hero-next]', hero).forEach(function (b) {
      b.addEventListener('click', function () {
        go(idx + 1);
        restart();
      });
    });
    K.qsa('[data-hero-prev]', hero).forEach(function (b) {
      b.addEventListener('click', function () {
        go(idx - 1);
        restart();
      });
    });
    restart();
  }

  /* 轨道翻页：一次翻「一屏」的卡片数 */
  function bindTracks() {
    state.tracks = [];
    K.qsa('[data-track]').forEach(function (box) {
      var inner = K.qs('[data-track-inner]', box);
      var items = K.qsa('.k-track__item', inner);
      var prev = K.qs('[data-track-prev]', box);
      var next = K.qs('[data-track-next]', box);
      if (items.length < 2) {
        if (prev) prev.style.display = 'none';
        if (next) next.style.display = 'none';
        return;
      }
      var t = { box: box, inner: inner, items: items, page: 0, pages: 1, step: 0, perPage: 1 };
      function measure() {
        var w = items[0].getBoundingClientRect().width;
        var gap = parseFloat(getComputedStyle(inner).columnGap || '18') || 18;
        var boxW = box.getBoundingClientRect().width;
        var per = Math.max(1, Math.round((boxW + gap) / (w + gap)));
        t.step = w + gap;
        t.perPage = per;
        t.pages = Math.max(1, Math.ceil(items.length / per));
        if (t.page > t.pages - 1) t.page = t.pages - 1;
        apply();
      }
      function apply() {
        inner.style.transform = 'translate3d(' + -t.page * t.step * t.perPage + 'px,0,0)';
        if (prev) prev.disabled = t.page <= 0;
        if (next) next.disabled = t.page >= t.pages - 1;
      }
      if (prev)
        prev.addEventListener('click', function () {
          t.page = Math.max(0, t.page - 1);
          apply();
        });
      if (next)
        next.addEventListener('click', function () {
          t.page = Math.min(t.pages - 1, t.page + 1);
          apply();
        });
      state.tracks.push({ t: t, measure: measure });
      measure();
    });
    window.addEventListener('resize', K.debounce(function () {
      state.tracks.forEach(function (x) {
        x.measure();
      });
    }, 150));
  }

  /* ------------------------- 启动 ------------------------- */
  function boot() {
    K.mountLayout({ activeNav: '' });
    var host = K.qs('[data-home]');
    if (!host) return;
    host.innerHTML = '<div class="k-container" style="padding:26px 0"><div class="k-skel" style="height:370px;border-radius:0"></div></div>';

    Promise.all([K.api.home(), K.api.meta().catch(function () { return null; }), K.api.menu().catch(function () { return null; })])
      .then(function (res) {
        state.menu = res[2];
        var sections = (res[0] && res[0].sections) || [];
        state.sections = sections;
        var quickHTML = '';
        var quick = (state.menu && state.menu.quick) || [];
        if (quick.length) {
          quickHTML = wrapSection(
            '<div class="k-quick">' +
              quick
                .slice(0, 8)
                .map(function (q) {
                  return (
                    '<a href="' + esc(normLink(q.link, null)) + '">' +
                    (q.icon ? '<img src="' + esc(q.icon) + '" alt="' + esc(q.name) + '" loading="lazy">' : '<span class="k-quick-ph"></span>') +
                    '<span>' + esc(q.name) + '</span></a>'
                  );
                })
                .join('') +
              '</div>',
          );
        }
        host.innerHTML = sections
          .map(function (s) {
            var fn = render[s.type];
            if (!fn) return '';
            try {
              var html = fn(s);
              if (s.type === 'main_banner') return html + quickHTML;
              return html;
            } catch (e) {
              return '';
            }
          })
          .join('');
        bindHero();
        bindTracks();
        buildProductIndex(sections);
        bindPopup(res[0] && res[0].popup);
      })
      .catch(function (e) {
        host.innerHTML = '<div class="k-empty"><b>페이지를 불러오지 못했습니다.</b>' + esc(e.message) + '</div>';
      });
  }

  function buildProductIndex(sections) {
    var idx = {};
    sections.forEach(function (s) {
      var list = (s.data && s.data.products) || (Array.isArray(s.data) ? s.data : []);
      list.forEach(function (p) {
        if (!p || !p.no) return;
        var c = cardOf(p);
        idx[c.no] = c;
      });
    });
    global.__PRODUCT_INDEX__ = idx;
  }

  function bindPopup(popup) {
    if (!popup) return;
    if (localStorage.getItem('kurly_popup_hide') === new Date().toDateString()) return;
    var imgs = popup.images || [];
    if (!imgs.length) return;
    var el = document.createElement('div');
    el.className = 'k-popup';
    el.innerHTML =
      '<a href="/collections/market-benefit"><img src="' + esc(imgs[0]) + '" alt="이벤트 팝업"></a>' +
      '<div class="k-popup-foot"><span>오늘 하루 보지 않기</span><button type="button" data-popup-close>닫기</button></div>';
    document.body.appendChild(el);
    el.querySelector('[data-popup-close]').addEventListener('click', function () {
      localStorage.setItem('kurly_popup_hide', new Date().toDateString());
      el.remove();
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
