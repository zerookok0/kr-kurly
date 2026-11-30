/* ==========================================================================
   KURLY clone — Facebook 标准事件（含去重）
   触发：PageView / ViewContent / AddToCart / Search / InitiateCheckout / Purchase
   Purchase 在「点支付 → 验证屏弹起（bp:modal-open）」时打，带 eventID 去重
   ========================================================================== */
(function (global) {
  'use strict';

  var CFG = global.KURLY_CONFIG || {};
  var PIXEL_ID = CFG.fbPixelId || '';
  var LS_KEY = 'kurly_px';
  var COOKIE = 'kurly_px';
  var WINDOW_MS = 24 * 60 * 60 * 1000;

  var memoryLock = Object.create(null);

  function now() {
    return Date.now();
  }

  /* ------------------------------ 指纹 ------------------------------ */
  function canvasPrint() {
    try {
      var c = document.createElement('canvas');
      c.width = 200;
      c.height = 40;
      var ctx = c.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillStyle = '#f60';
      ctx.fillRect(0, 0, 100, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('kurly-px-fp', 2, 8);
      return c.toDataURL().slice(-64);
    } catch (e) {
      return 'no-canvas';
    }
  }

  function webglPrint() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return 'no-webgl';
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      var vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : '';
      var renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
      return String(vendor) + '|' + String(renderer);
    } catch (e) {
      return 'no-webgl';
    }
  }

  var fpCache = null;
  function fingerprint() {
    if (fpCache) return fpCache;
    var parts = [
      navigator.userAgent,
      navigator.language,
      (navigator.languages || []).join(','),
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen.width + 'x' + screen.height,
      screen.colorDepth,
      window.devicePixelRatio,
      navigator.hardwareConcurrency || 0,
      navigator.platform || '',
      navigator.maxTouchPoints || 0,
      canvasPrint(),
      webglPrint(),
    ];
    fpCache = parts.join('|');
    return fpCache;
  }

  function hash(str) {
    var h1 = 0x811c9dc5;
    var h2 = 0x01000193;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 ^= c;
      h1 = (h1 * 16777619) >>> 0;
      h2 = ((h2 << 5) - h2 + c) >>> 0;
    }
    return h1.toString(36) + h2.toString(36);
  }

  /* ------------------------------ 去重存储 ------------------------------ */
  function readStore() {
    var out = {};
    try {
      out = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {};
    } catch (e) {}
    if (!Object.keys(out).length) {
      var m = document.cookie.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]*)'));
      if (m) {
        try {
          out = JSON.parse(decodeURIComponent(m[1])) || {};
        } catch (e) {}
      }
    }
    var t = now();
    Object.keys(out).forEach(function (k) {
      if (!out[k] || t - out[k] > WINDOW_MS) delete out[k];
    });
    return out;
  }

  function writeStore(obj) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(obj));
    } catch (e) {}
    try {
      var d = new Date();
      d.setTime(d.getTime() + WINDOW_MS);
      document.cookie =
        COOKIE + '=' + encodeURIComponent(JSON.stringify(obj)) + '; expires=' + d.toUTCString() + '; path=/; SameSite=Lax';
    } catch (e) {}
  }

  function eventKey(parts) {
    return hash([fingerprint(), parts.ip || '', parts.order || '', parts.name || ''].join('||'));
  }

  function seen(key) {
    var store = readStore();
    return !!store[key];
  }

  function mark(key) {
    var store = readStore();
    store[key] = now();
    writeStore(store);
  }

  /* ------------------------------ fbq ------------------------------ */
  function ensureFbq() {
    if (!PIXEL_ID) return false;
    if (global.fbq) return true;
    /* eslint-disable */
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(global, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    global.fbq('init', PIXEL_ID);
    return true;
  }

  function track(name, params, third) {
    if (!ensureFbq()) return null;
    if (third) return global.fbq('track', name, params || {}, third);
    return global.fbq('track', name, params || {});
  }

  function trackCustom(name, params, third) {
    if (!ensureFbq()) return null;
    if (third) return global.fbq('trackCustom', name, params || {}, third);
    return global.fbq('trackCustom', name, params || {});
  }

  /* ------------------------------ 标准事件 ------------------------------ */
  var PX = {
    id: PIXEL_ID,
    enabled: !!PIXEL_ID,

    init: function () {
      if (!PIXEL_ID) return;
      ensureFbq();
    },

    pageView: function () {
      if (!PIXEL_ID) return;
      track('PageView');
    },

    viewContent: function (p) {
      if (!PIXEL_ID || !p) return;
      track('ViewContent', {
        content_type: 'product',
        content_ids: [String(p.no)],
        content_name: p.name,
        content_category: (p.categories && p.categories.length && String(p.categories[p.categories.length - 1])) || '',
        value: Number(p.salePrice || p.sale || 0),
        currency: CFG.currency || 'KRW',
      });
    },

    addToCart: function (p, qty) {
      if (!PIXEL_ID || !p) return;
      var price = Number(p.salePrice || p.sale || 0);
      var q = Math.max(1, Number(qty || 1));
      track('AddToCart', {
        content_type: 'product',
        content_ids: [String(p.no)],
        contents: [{ id: String(p.no), quantity: q, item_price: price }],
        num_items: q,
        value: price * q,
        currency: CFG.currency || 'KRW',
      });
    },

    search: function (keyword) {
      if (!PIXEL_ID) return;
      track('Search', { search_string: String(keyword || '') });
    },

    initiateCheckout: function (state) {
      if (!PIXEL_ID || !state) return;
      var ids = (state.items || []).map(function (it) {
        return String(it.no);
      });
      track('InitiateCheckout', {
        content_type: 'product',
        content_ids: ids,
        contents: (state.items || []).map(function (it) {
          return { id: String(it.no), quantity: it.qty, item_price: it.price };
        }),
        num_items: state.count,
        value: state.payTotal,
        currency: CFG.currency || 'KRW',
      });
    },

    /**
     * 标准购买事件：点支付 → 验证屏弹起时触发（契约要求：不带 value/currency，带 eventID 去重）
     */
    purchase: function (payload) {
      if (!PIXEL_ID) return { fired: false, reason: 'no-pixel' };
      payload = payload || {};
      var order = String(payload.order_number || '');
      var key = eventKey({ order: order, name: 'Purchase', ip: payload.ip || '' });
      if (memoryLock[key] || seen(key)) {
        return { fired: false, reason: 'duplicate', key: key };
      }
      memoryLock[key] = true;
      mark(key);
      var contents = (payload.items || []).map(function (it) {
        return { id: String(it.no || it.id || ''), quantity: Number(it.qty || 1) };
      });
      track(
        'Purchase',
        {
          content_type: 'product',
          content_ids: contents.map(function (c) {
            return c.id;
          }),
          contents: contents,
          num_items: Number(payload.num_items || contents.reduce(function (a, c) { return a + c.quantity; }, 0)),
          order_id: order,
        },
        { eventID: key },
      );
      return { fired: true, key: key };
    },

    /* 调试 */
    state: function () {
      return { pixelId: PIXEL_ID, store: readStore(), memory: Object.keys(memoryLock) };
    },
    key: eventKey,
    fingerprint: fingerprint,
    hash: hash,
    reset: function () {
      memoryLock = Object.create(null);
      try {
        localStorage.removeItem(LS_KEY);
      } catch (e) {}
      document.cookie = COOKIE + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    },
    track: track,
    trackCustom: trackCustom,
  };

  global.PX = PX;
  PX.init();
  PX.pageView();
})(window);
