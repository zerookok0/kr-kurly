/* ==========================================================================
   KURLY clone — 首页（19 种 section 模板渲染）
   ========================================================================== */
(function (global) {
  'use strict';
  var K = global.K;
  var esc = K.esc;
  var won = K.won;
  var num = K.num;
  var ICON = K.icon;

  var state = { sections: [], timer: null };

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

  function cardOf(p) {
    return {
      no: p.no,
      name: p.name,
      img: p.product_vertical_medium_url || p.list_image_url || p.image_url || '',
      sale: p.discounted_price != null ? p.discounted_price : p.sales_price,
      list: p.sales_price,
      rate: p.discount_rate,
      multi: !!p.is_multiple_price,
      review: p.review_count,
      reviewNum: reviewNumOf(p.review_count),
      soldout: !!p.is_sold_out,
      lowStock: !!p.is_low_stock,
      stickers: (p.stickers_v2 || []).map(function (s) {
        return {
          text: (s.content && s.content.contents ? s.content.contents.map(function (c) { return c.text; }).join(' ') : ''),
          bg: (s.content && s.content.background_color_code) || '#5f0080',
          fg: (s.content && s.content.contents && s.content.contents[0] && s.content.contents[0].font_color_code) || '#fff',
        };
      }),
      deliveryLabel:
        (p.delivery_type_infos && p.delivery_type_infos[0] && (p.delivery_type_infos[0].short_description || p.delivery_type_infos[0].description)) || '샛별배송',
      coupon: couponText(p),
      stockPct: p.stock_pct || null,
    };
  }

  function reviewNumOf(v) {
    if (typeof v === 'number') return v;
    var s = String(v || '').replace(/[^\d+]/g, '');
    if (s.indexOf('+') >= 0) return 9999;
    return Number(s) || 0;
  }

  function couponText(p) {
    var coupons = (p.stickers_v2 || []).filter(function (s) {
      return s.sticker_type === 'COUPON' || s.type === 'TOP_LEFT_TEXT';
    });
    if (!coupons.length) return '';
    var txt = coupons
      .map(function (c) {
        return c.content && c.content.contents ? c.content.contents.map(function (x) { return x.text; }).join(' ') : '';
      })
      .filter(Boolean)
      .join(' ');
    return txt && txt.length < 24 ? txt : '';
  }

  /* ------------------------- 公共块 ------------------------- */
  function head(section, moreHref) {
    if (!section.title && !section.subtitle) return '';
    return (
      '<div class="k-section-head"><div>' +
      (section.title ? '<h2 class="k-section-title">' + esc(section.title) + '</h2>' : '') +
      (section.subtitle ? '<p class="k-section-sub">' + esc(section.subtitle) + '</p>' : '') +
      '</div>' +
      (moreHref
        ? '<a class="k-section-more" href="' + esc(moreHref) + '">전체보기 ' + ICON.chevronR + '</a>'
        : '') +
      '</div>'
    );
  }

  function rail(products) {
    return (
      '<div class="k-rail-wrap">' +
      '<button type="button" class="k-rail-btn k-rail-btn--prev" data-rail="prev" aria-label="이전">' +
      ICON.chevronL +
      '</button>' +
      '<div class="k-rail" data-rail-track>' +
      products
        .map(function (p) {
          return K.cardHTML(cardOf(p));
        })
        .join('') +
      '</div>' +
      '<button type="button" class="k-rail-btn k-rail-btn--next" data-rail="next" aria-label="다음">' +
      ICON.chevronR +
      '</button>' +
      '</div>'
    );
  }

  function grid4(products) {
    return (
      '<div class="k-grid k-grid--4">' +
      products
        .slice(0, 8)
        .map(function (p) {
          return K.cardHTML(cardOf(p));
        })
        .join('') +
      '</div>'
    );
  }

  /* ------------------------- 各模板 ------------------------- */
  var render = {
    main_banner: function (s) {
      var items = (s.data || []).filter(function (i) { return i; });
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
              '<source media="(max-width: 720px)" srcset="' + esc(it.main_banner_mobile_url || it.image_url) + '">' +
              '<img src="' + esc(it.main_banner_pc_url || it.image_url) + '" alt="' + esc(it.title || '') + '" fetchpriority="high">' +
              '</picture></a></div>'
            );
          })
          .join('') +
        '</div>' +
        '<button type="button" class="k-hero-nav k-hero-nav--prev" data-hero-prev aria-label="이전 배너">' + ICON.chevronL + '</button>' +
        '<button type="button" class="k-hero-nav k-hero-nav--next" data-hero-next aria-label="다음 배너">' + ICON.chevronR + '</button>' +
        '<div class="k-hero-dots" data-hero-dots>' +
        '<button type="button" data-hero-prev aria-label="이전">' + ICON.chevronL + '</button>' +
        '<span data-hero-index>1 / ' + items.length + '</span>' +
        '<button type="button" data-hero-next aria-label="다음">' + ICON.chevronR + '</button>' +
        '</div></div>'
      );
    },

    main_banner_carousel: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, normLink(items[0].link, s)) +
        '<div class="k-grid k-grid--4" style="grid-template-columns:repeat(4,1fr)">' +
        items
          .slice(0, 8)
          .map(function (it) {
            return (
              '<a href="' + esc(normLink(it.link, s)) + '" style="display:block;border-radius:8px;overflow:hidden;background:var(--bg-2)">' +
              '<img src="' + esc(it.main_vertical_banner_pc_url || it.image_url) + '" alt="' + esc(it.title || '') + '" loading="lazy" style="width:100%;height:auto">' +
              '</a>'
            );
          })
          .join('') +
        '</div></section>'
      );
    },

    main_banner_carousel_horizontal: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, normLink(items[0].link, s)) +
        '<div class="k-grid k-grid--3" style="grid-template-columns:repeat(3,1fr)">' +
        items
          .slice(0, 6)
          .map(function (it) {
            return (
              '<a href="' + esc(normLink(it.link, s)) + '" style="display:block;border-radius:8px;overflow:hidden;background:var(--bg-2)">' +
              '<img src="' + esc(it.main_horizontal_banner_pc_url || it.image_url) + '" alt="' + esc(it.title || '') + '" loading="lazy" style="width:100%;height:auto">' +
              '</a>'
            );
          })
          .join('') +
        '</div></section>'
      );
    },

    random_line_banner: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<section class="k-section" style="padding:12px 0">' +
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
        '</section>'
      );
    },

    random_collection: renderCollectionRail,
    random_collection_nocache: renderCollectionRail,
    mab_collection: renderCollectionRail,
    today_recommendation: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, '') +
        grid4(items) +
        '</section>'
      );
    },
    special_deal: function (s) {
      var items = (s.data && s.data.products) || (Array.isArray(s.data) ? s.data : []);
      if (!items.length) return '';
      var end = s.data && s.data.end_datetime;
      return (
        '<section class="k-section">' +
        head(s, s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '') +
        (end ? '<div class="k-deal-head"><span class="k-deal-timer">' + ICON.clock + ' 마감임박 ' + esc(end.slice(5, 16).replace('T', ' ')) + ' 까지</span></div>' : '') +
        grid4(items) +
        '</section>'
      );
    },
    closing_sale: function (s) {
      var items = (s.data && s.data.products) || [];
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '') +
        '<div class="k-deal-head"><span class="k-deal-timer">' + ICON.clock + ' 마감 세일 진행중</span></div>' +
        grid4(items) +
        '</section>'
      );
    },
    md_special_price: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, '') +
        '<div class="k-grid k-grid--4">' +
        items
          .slice(0, 4)
          .map(function (it) {
            var p = it.product || it;
            var card = K.cardHTML(cardOf(p));
            if (it.image_url) {
              card = card.replace(
                /<div class="k-card-thumb">[\s\S]*?<\/div>/,
                '<div class="k-card-thumb"><img src="' + esc(it.image_url) + '" alt="' + esc(p.name || '') + '" loading="lazy"></div>',
              );
            }
            return card;
          })
          .join('') +
        '</div></section>'
      );
    },
    ad_product_carousel: function (s) {
      var items = (s.data || []).filter(Boolean);
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, '') +
        '<div class="k-grid k-grid--4">' +
        items
          .slice(0, 4)
          .map(function (it) {
            return K.cardHTML(cardOf(it.product || it));
          })
          .join('') +
        '</div></section>'
      );
    },
    random_collection_number: function (s) {
      var items = (s.data && s.data.products) || [];
      if (!items.length) return '';
      return (
        '<section class="k-section">' +
        head(s, s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '') +
        '<div class="k-numlist">' +
        items
          .slice(0, 18)
          .map(function (p, i) {
            return (
              '<a href="/goods/' +
              esc(p.no) +
              '"><span>' +
              (i + 1) +
              '</span>' +
              esc(p.name) +
              '</a>'
            );
          })
          .join('') +
        '</div></section>'
      );
    },
    group_collection_product_number: function (s) {
      var data = s.data || {};
      var collections = data.collections || [];
      if (!collections.length) return '';
      return (
        '<section class="k-section">' +
        head(s, '') +
        '<div class="k-numlist" style="grid-template-columns:repeat(4,1fr)">' +
        collections
          .map(function (c, i) {
            return (
              '<a href="/collections/' +
              esc(c.code) +
              '"><span>' +
              (i + 1) +
              '</span>' +
              esc(c.name) +
              '</a>'
            );
          })
          .join('') +
        '</div></section>'
      );
    },
    group_collection_circle: function (s) {
      var collections = (s.data && s.data.collections) || [];
      if (!collections.length) return '';
      return (
        '<section class="k-section">' +
        head(s, '') +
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
        '</div></section>'
      );
    },
    md_choice: function (s) {
      var choices = (s.data && s.data.md_choices) || [];
      if (!choices.length) return '';
      return (
        '<section class="k-section">' +
        head(s, '') +
        '<div class="k-numlist" style="grid-template-columns:repeat(5,1fr)">' +
        choices
          .slice(0, 20)
          .map(function (c) {
            var code = (c.code || '').replace(/^0+/, '') || c.code;
            return (
              '<a href="/categories/' +
              esc(c.code) +
              '"><span>MD</span>' +
              esc(c.name) +
              '</a>'
            );
          })
          .join('') +
        '</div></section>'
      );
    },

    related_viewed_products: function () { return ''; },
    notice_banner: function () { return ''; },
    quick_menu: function (s) {
      var quick = (state.menu && state.menu.quick) || [];
      if (!quick.length) return '';
      return (
        '<section class="k-section" style="padding:6px 0 14px"><div class="k-quick">' +
        quick
          .slice(0, 8)
          .map(function (q) {
            var href = normLink(q.link, s) || '/';
            return (
              '<a href="' + esc(href) + '">' +
              (q.icon ? '<img src="' + esc(q.icon) + '" alt="' + esc(q.name) + '" loading="lazy">' : '<span class="k-quick-ph"></span>') +
              '<span>' + esc(q.name) + '</span></a>'
            );
          })
          .join('') +
        '</div></section>'
      );
    },
  };

  function renderCollectionRail(s) {
    var items = (s.data && s.data.products) || (Array.isArray(s.data) ? s.data : []);
    if (!items.length) return '';
    var more = s.data && s.data.collection_code ? '/collections/' + s.data.collection_code : '';
    return '<section class="k-section">' + head(s, more) + rail(items.slice(0, 20)) + '</section>';
  }

  /* ------------------------- 交互 ------------------------- */
  function bindHero() {
    var hero = K.qs('[data-hero]');
    if (!hero) return;
    var track = K.qs('[data-hero-track]', hero);
    var slides = K.qsa('.k-hero-slide', hero);
    if (slides.length < 2) {
      K.qsa('.k-hero-nav, [data-hero-prev], [data-hero-next]', hero).forEach(function (b) {
        b.style.display = 'none';
      });
      return;
    }
    var idx = 0;
    var label = K.qs('[data-hero-index]', hero);
    function go(n) {
      idx = (n + slides.length) % slides.length;
      track.style.transform = 'translateX(' + -100 * idx + '%)';
      if (label) label.textContent = idx + 1 + ' / ' + slides.length;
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
    function restart() {
      clearInterval(state.timer);
      state.timer = setInterval(function () {
        go(idx + 1);
      }, 5000);
    }
    restart();
  }

  function bindRails() {
    K.qsa('[data-rail]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var track = btn.parentNode.querySelector('[data-rail-track]');
        if (!track) return;
        var step = track.querySelector('*') ? track.querySelector('*').getBoundingClientRect().width + 18 : 300;
        track.scrollBy({ left: btn.getAttribute('data-rail') === 'next' ? step * 2 : -step * 2, behavior: 'smooth' });
      });
    });
  }

  /* ------------------------- 启动 ------------------------- */
  function boot() {
    K.mountLayout({ activeNav: '' });
    var host = K.qs('[data-home]');
    if (!host) return;
    host.innerHTML =
      '<div class="k-container" style="padding:26px 0">' +
      Array.from({ length: 4 })
        .map(function () {
          return '<div class="k-skel k-skel-card" style="height:280px;margin-bottom:16px"></div>';
        })
        .join('') +
      '</div>';

    Promise.all([K.api.home(), K.api.meta().catch(function () { return null; }), K.api.menu().catch(function () { return null; })])
      .then(function (res) {
        state.menu = res[2];
        var sections = (res[0] && res[0].sections) || [];
        state.sections = sections;
        var html = sections
          .map(function (s) {
            var fn = render[s.type];
            if (!fn) return '';
            try {
              return fn(s);
            } catch (e) {
              return '';
            }
          })
          .join('');
        host.innerHTML = html;
        bindHero();
        bindRails();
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
      list = list.filter(function (p) {
        return p && p.no;
      });
      list.forEach(function (p) {
        var c = cardOf(p);
        idx[c.no] = {
          no: c.no,
          name: c.name,
          img: c.img,
          sale: c.sale,
          list: c.list,
          maxEa: p.max_ea,
          deliveryLabel: c.deliveryLabel,
        };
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
      '<a href="/collections/market-benefit"><img src="' + esc(imgs[0]) + '" alt="이벤트 팝업" style="width:100%"></a>' +
      '<div class="k-popup-foot"><span>오늘 하루 보지 않기</span><button type="button" data-popup-close>닫기</button></div>';
    document.body.appendChild(el);
    el.querySelector('[data-popup-close]').addEventListener('click', function () {
      localStorage.setItem('kurly_popup_hide', new Date().toDateString());
      el.remove();
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
