/**
 * 本地预览服务器（模拟 Cloudflare Pages + Functions 路由），无需依赖。
 *   npm run build && npm run dev  →  http://127.0.0.1:5411
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { URL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 5411);
const BUCKETS = 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.gz': 'application/gzip',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline' https://res.kurly.com",
  "img-src 'self' data: https:",
  "font-src 'self' data: https: https://res.kurly.com",
  "connect-src 'self' https://annangourmet.makeup wss://annangourmet.makeup https://connect.facebook.net https://www.facebook.com",
  "frame-src 'self' https://annangourmet.makeup https://www.facebook.com",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

function send(res, status, body, type, extra = {}) {
  res.writeHead(status, {
    'Content-Type': type || 'application/octet-stream',
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'payment=(self), clipboard-write=(self)',
    'Cache-Control': 'no-store',
    ...extra,
  });
  res.end(body);
}

function readShard(bucket) {
  const file = path.join(DIST, 'data', 'p', `${bucket}.json.gz`);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  } catch {
    return null;
  }
}

let searchCache = null;
function searchIndex() {
  if (searchCache) return searchCache;
  const dir = path.join(DIST, 'data', 'search');
  const rows = [];
  for (let i = 0; i < 8; i++) {
    const f = path.join(dir, `${i}.tsv`);
    if (!fs.existsSync(f)) continue;
    rows.push(...fs.readFileSync(f, 'utf8').split('\n').filter(Boolean));
  }
  searchCache = rows;
  return searchCache;
}

function card(line) {
  const [no, name, sale, list, rate, review, img, cat] = line.split('\t');
  return {
    no: Number(no),
    name,
    img,
    sale: Number(sale),
    list: Number(list),
    rate: Number(rate) || 0,
    multi: false,
    review: Number(review) >= 1000 ? '9,999+' : String(review || ''),
    reviewNum: Number(review) || 0,
    soldout: false,
    lowStock: false,
    stickers: [],
    coupon: '',
    deliveryType: 'DAWN',
    cats: cat ? [cat] : [],
  };
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i < 0) return;
    out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function newOrderNo() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `ORD-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function serveStatic(urlPath, res) {
  let file = path.join(DIST, decodeURIComponent(urlPath));
  if (!file.startsWith(DIST)) return send(res, 403, 'forbidden', 'text/plain');
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) file = file.replace(/[\\/]+$/, '');
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file = file + '.html';
  if (!fs.existsSync(file)) {
    const notFound = path.join(DIST, '404.html');
    return send(res, 404, fs.readFileSync(notFound), 'text/html; charset=utf-8');
  }
  const ext = path.extname(file).toLowerCase();
  const buf = fs.readFileSync(file);
  send(res, 200, buf, MIME[ext] || 'application/octet-stream', {
    'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=300',
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  /* ---------------- API ---------------- */
  if (p === '/api/cart') {
    const cookies = parseCookies(req);
    const number = cookies.kurly_order || newOrderNo();
    const readSaved = () => {
      if (!cookies.kurly_cart) return null;
      try {
        return JSON.parse(decodeURIComponent(cookies.kurly_cart));
      } catch {
        return null;
      }
    };
    const setOrder = (extra) => ({ 'Set-Cookie': [`kurly_order=${encodeURIComponent(number)}; Path=/; Max-Age=86400; SameSite=Lax`].concat(extra || []) });

    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        let j = {};
        try { j = JSON.parse(body || '{}'); } catch {}
        const items = (Array.isArray(j.items) ? j.items : []).slice(0, 40).map((it) => ({
          name: String(it.name || '').slice(0, 60),
          qty: Math.max(1, Math.round(Number(it.qty) || 1)),
          price: Math.round(Number(it.price) || 0),
          no: it.no || null,
        }));
        const out = {
          order_number: String(j.order_number || number),
          currency: String(j.currency || 'KRW'),
          total: Math.round(Number(j.total) || 0),
          total_amount: String(j.total_amount || ''),
          items,
          locale: String(j.locale || 'ko'),
        };
        send(res, 200, JSON.stringify(out), 'application/json; charset=utf-8', {
          'Set-Cookie': [`kurly_order=${encodeURIComponent(out.order_number)}; Path=/; Max-Age=86400; SameSite=Lax`,
            `kurly_cart=${encodeURIComponent(JSON.stringify(out))}; Path=/; Max-Age=21600; SameSite=Lax`],
        });
      });
      return;
    }

    const saved = readSaved();
    let out = saved || { order_number: number, currency: 'KRW', total: 0, total_amount: '0원', items: [], locale: 'ko' };
    if (!saved) {
      const qTotal = Math.round(Number(url.searchParams.get('total') || 0));
      if (qTotal > 0) {
        out.total = qTotal;
        out.total_amount = qTotal.toLocaleString('ko-KR') + '원';
      }
    }
    if (!out.order_number) out.order_number = number;
    return send(res, 200, JSON.stringify(out), 'application/json; charset=utf-8', setOrder());
  }

  if (p === '/api/checkout' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let j = {};
      try {
        j = JSON.parse(body || '{}');
      } catch {}
      const number = String(j.order_number || '').trim();
      const amount = Number(j.amount);
      if (!number) return send(res, 200, JSON.stringify({ ok: false, error_code: 'missing_order_number', message: '주문번호가 없습니다.' }), 'application/json; charset=utf-8');
      if (!Number.isFinite(amount) || amount <= 0)
        return send(res, 200, JSON.stringify({ ok: false, error_code: 'invalid_amount', message: '결제 금액이 올바르지 않습니다.' }), 'application/json; charset=utf-8');
      send(
        res,
        200,
        JSON.stringify({
          ok: true,
          order_number: number,
          amount,
          amount_text: amount.toLocaleString('ko-KR') + '원',
          currency: j.currency || 'KRW',
        }),
        'application/json; charset=utf-8',
        { 'Set-Cookie': `kurly_order=${encodeURIComponent(number)}; Path=/; Max-Age=86400; SameSite=Lax` },
      );
    });
    return;
  }

  const mProduct = p.match(/^\/api\/product\/(\d+)$/);
  if (mProduct) {
    const no = Number(mProduct[1]);
    const map = readShard(no % BUCKETS);
    const product = map ? map[String(no)] || map[no] : null;
    if (product) return send(res, 200, JSON.stringify(product), 'application/json; charset=utf-8');
    /* 兜底：搜索分片 */
    try {
      const line = searchIndex().find((l) => l.startsWith(no + '\t'));
      if (line) {
        const [noStr, name, sale, list, rate, review, img, cat] = line.split('\t');
        const rv = Number(review) || 0;
        const rec = {
          no: Number(noStr), name, short: '', images: img ? [img] : [], blocks: [],
          notices: [], headerNotices: [], footerNotices: [], noticesPlain: [], ewg: [],
          brand: null, option: null, variants: [], origin: '', storage: [], allergy: '',
          seller: '컬리', sellerNotice: [], afterSale: '1644-1101', volume: '', salesUnit: '',
          expiration: '', unitPrice: '',
          delivery: [{ type: 'DAWN', label: '샛별배송', guide: '', fee: '3,000원 (4만원 이상 무료)' }],
          categories: cat ? [Number(cat)] : [], reviewCount: rv, reviews: [],
          maxEa: 9999, minEa: 1, soldout: false, lowStock: false, multi: false,
          basePrice: Number(list) || 0, retailPrice: Number(list) || 0, salePrice: Number(sale) || 0,
          rate: Number(rate) || 0, stickers: [], tags: [], __fallback: true,
        };
        return send(res, 200, JSON.stringify(rec), 'application/json; charset=utf-8');
      }
    } catch {}
    return send(res, 404, JSON.stringify({ error: 'not_found' }), 'application/json');
  }

  if (p === '/api/search') {
    const keyword = (url.searchParams.get('keyword') || '').trim();
    if (!keyword) return send(res, 200, JSON.stringify({ items: [], total: 0 }), 'application/json');
    const q = keyword.toLowerCase().replace(/\s+/g, '');
    const items = [];
    for (const line of searchIndex()) {
      if (!line) continue;
      const t1 = line.indexOf('\t');
      const name = line.slice(t1 + 1, line.indexOf('\t', t1 + 1));
      if (name.toLowerCase().replace(/\s+/g, '').indexOf(q) >= 0) items.push(card(line));
      if (items.length >= 600) break;
    }
    const sort = url.searchParams.get('sort') || '4';
    if (sort === '2') items.sort((a, b) => a.sale - b.sale);
    else if (sort === '3') items.sort((a, b) => b.sale - a.sale);
    else if (sort === '1') items.sort((a, b) => b.reviewNum - a.reviewNum);
    else if (sort === '0') items.sort((a, b) => b.no - a.no);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    return send(res, 200, JSON.stringify({ items: items.slice((page - 1) * 96, page * 96), total: items.length, page, keyword }), 'application/json; charset=utf-8');
  }

  if (p === '/api/suggest') {
    const keyword = (url.searchParams.get('keyword') || '').trim();
    if (!keyword) return send(res, 200, JSON.stringify({ suggestions: [] }), 'application/json');
    const q = keyword.toLowerCase().replace(/\s+/g, '');
    const out = [];
    for (const line of searchIndex()) {
      if (!line) continue;
      const t1 = line.indexOf('\t');
      const name = line.slice(t1 + 1, line.indexOf('\t', t1 + 1));
      if (name.toLowerCase().replace(/\s+/g, '').indexOf(q) >= 0 && !out.includes(name)) out.push(name);
      if (out.length >= 10) break;
    }
    return send(res, 200, JSON.stringify({ suggestions: out }), 'application/json; charset=utf-8');
  }

  /* ---------------- 路由外壳 ---------------- */
  if (/^\/goods\/\d+\/?$/.test(p)) return serveStatic('/product.html', res);
  if (/^\/categories\/[^/]+\/?$/.test(p)) return serveStatic('/category.html', res);
  if (/^\/collections\/[^/]+\/?$/.test(p)) return serveStatic('/collection.html', res) ;
  if (/^\/panels\/(fashion|living|beauty)\/?$/.test(p)) return serveStatic(`/${p.split('/')[2]}.html`, res);
  if (/^\/order\/[^/]+\/?$/.test(p)) return serveStatic('/order.html', res);
  if (p === '/user-guide/delivery' || p === '/user-guide/delivery/') return serveStatic('/delivery-guide.html', res);
  if (p === '/market-benefit') return serveStatic('/collection.html', res);

  serveStatic(p, res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[serve] http://127.0.0.1:${PORT}  (dist)`);
});
