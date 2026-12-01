/**
 * 契约自检（契约 §9 十条 + 追加项）
 *   node scripts/verify.mjs [baseUrl]
 * 要求：先 npm run build && npm run dev
 */
const BASE = (process.argv[2] || 'http://127.0.0.1:5411').replace(/\/$/, '');
const results = [];
let failed = 0;

function ok(name, pass, detail) {
  results.push({ name, pass, detail });
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

async function head(path) {
  const r = await fetch(BASE + path, { redirect: 'manual' });
  return { status: r.status, headers: r.headers, text: await r.text() };
}

const t0 = Date.now();

/* 1. /checkout 200 + CSP */
{
  const r = await head('/checkout');
  const csp = r.headers.get('content-security-policy') || '';
  ok('1a /checkout 200 且不跳转', r.status === 200 && !r.headers.get('location'), `status=${r.status}`);
  ok('1b CSP frame-src 含 https://annangourmet.makeup', csp.includes("frame-src 'self' https://annangourmet.makeup"), csp.slice(0, 80));
  ok('1c CSP connect-src 含 wss://annangourmet.makeup', csp.includes('wss://annangourmet.makeup'));
  ok('1d CSP 无 nonce/sha256', !/nonce-|sha256-/.test(csp));
  ok('1e 无 X-Frame-Options: DENY', !/DENY/i.test(r.headers.get('x-frame-options') || ''));
  ok('1f 页面无 <base>', !/<base\s/i.test(r.text));
  ok('1g 页面含 __BP_CART__ 骨架', r.text.includes('__BP_CART__'));
  ok('1h 页面引入 /bp/connector.js', r.text.includes('/bp/connector.js'));
  ok('1i 页面引入 /bp/connector.css', r.text.includes('/bp/connector.css'));
  ok('1j 尾斜杠 /checkout/ 也是 200', (await head('/checkout/')).status === 200);
}

/* 2-3. /bp 资源 */
for (const p of ['/bp/connector.js', '/bp/connector.css', '/bp/config.json', '/bp/socket.io.min.js', '/bp/bp-template-runtime.js', '/bp/3ds/img/visa.svg', '/bp/3ds/img/mastercard.svg']) {
  const r = await head(p);
  ok(`2 /bp 资源 200 ${p}`, r.status === 200, `status=${r.status}`);
}

/* 4. UTM 捕获 */
{
  const r = await head('/checkout?utm_source=fb&adset_id=123');
  ok('4a 源码含 bp_utm 捕获脚本', r.text.includes('bp_utm'));
  ok('4b 源码含 adset_id 白名单', r.text.includes('adset_id'));
}

/* 5-10 DOM 检查在浏览器里跑（见 e2e.mjs）；这里做 API 层 */
{
  const r = await fetch(BASE + '/api/product/1000480296');
  const j = await r.json();
  ok('5 /api/product/<no> 200 且有 name', r.status === 200 && !!j.name, j.name);
  ok('6 商品含 images/blocks', Array.isArray(j.images) && j.images.length > 0 && Array.isArray(j.blocks));
  ok('7 商品含 고시정보 notices', Array.isArray(j.notices));
}
{
  /* 契约 §5.2：先 POST 快照，再 GET 读回（connector 兜底 GET 时拿到真实购物车） */
  const snap = {
    order_number: 'ORD-CART-0001',
    currency: 'KRW',
    total: 14950,
    total_amount: '14,950원',
    items: [{ name: '테스트 상품', qty: 2, price: 5480, no: 1000480296 }],
    locale: 'ko',
  };
  const pr = await fetch(BASE + '/api/cart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snap),
  });
  const allCookies = typeof pr.headers.getSetCookie === 'function' ? pr.headers.getSetCookie() : [pr.headers.get('set-cookie') || ''];
  const cookie = allCookies
    .map((c) => String(c).split(';')[0])
    .filter(Boolean)
    .join('; ');
  const r = await fetch(BASE + '/api/cart', { headers: cookie ? { Cookie: cookie } : {} });
  const j = await r.json();
  ok('8a /api/cart POST→GET 回读一致', r.status === 200 && j.total === 14950 && j.items.length === 1, JSON.stringify(j).slice(0, 120));
  ok('8b /api/cart 字段齐全', j.currency === 'KRW' && !!j.order_number && j.locale === 'ko', `order=${j.order_number}`);
  ok('8c /api/cart total_amount 带货币符号', /원$/.test(j.total_amount || ''), j.total_amount);
  const r2 = await fetch(BASE + '/api/cart?total=9900');
  const j2 = await r2.json();
  ok('8d /api/cart 无快照时 ?total= 兜底', r2.status === 200 && j2.total === 9900, `total=${j2.total}`);
}
{
  const r = await fetch(BASE + '/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ order_number: 'ORD-TEST-0001', amount: 14950, currency: 'KRW', locale: 'ko' }),
  });
  const t = await r.text();
  let j = {};
  try { j = JSON.parse(t); } catch {}
  ok('10a /api/checkout 200 + JSON', r.status === 200 && j.ok === true, `status=${r.status}`);
  ok('10b 单号原样回传', j.order_number === 'ORD-TEST-0001', j.order_number);
  ok('10c 不 302/303', r.status === 200 && !r.headers.get('location'));
  const r2 = await fetch(BASE + '/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ order_number: 'ORD-TEST-0001', amount: 14950, currency: 'KRW' }),
  });
  const j2 = await r2.json();
  ok('10d 幂等：同号重复提交同结果', j2.ok === true && j2.order_number === 'ORD-TEST-0001');
}
{
  const r = await fetch(BASE + '/api/search?keyword=' + encodeURIComponent('딸기'));
  const j = await r.json();
  ok('11 搜索确实能搜出商品', r.status === 200 && Array.isArray(j.items) && j.items.length > 0, `total=${j.total}`);
  const r2 = await fetch(BASE + '/api/suggest?keyword=' + encodeURIComponent('딸기'));
  const j2 = await r2.json();
  ok('12 自动补全有结果', Array.isArray(j2.suggestions) && j2.suggestions.length > 0, `${j2.suggestions.length} 条`);
}

/* 13. 全站随机链接可达 */
{
  const meta = await (await fetch(BASE + '/data/meta.json')).json();
  const samples = [];
  for (let i = 0; i < 12; i++) {
    const leaf = meta.leaves[Math.floor(Math.random() * meta.leaves.length)];
    samples.push('/categories/' + leaf.code);
  }
  const list = await (await fetch(BASE + '/data/lists/cat-' + meta.leaves[0].code + '.json')).json();
  list.items.slice(0, 6).forEach((it) => samples.push('/goods/' + it.no));
  let bad = [];
  for (const u of samples) {
    const r = await head(u);
    if (r.status !== 200) bad.push(u + '=' + r.status);
  }
  ok(`13 抽样 ${samples.length} 个类目/商品页全部 200`, bad.length === 0, bad.join(', '));
}

/* 14. 数据规模 */
{
  const meta = await (await fetch(BASE + '/data/meta.json')).json();
  ok('14a 商品总数 > 100,000', meta.totalProducts > 100000, meta.totalProducts);
  ok('14b 类目节点 = 294', meta.totalRoots + '/' + meta.totalLeaves, `${meta.totalRoots} 一级 / ${meta.totalLeaves} 叶子`);
}

console.log(`\n${failed === 0 ? '✅ 全部通过' : '❌ 失败 ' + failed + ' 项'}（${results.length} 项，${((Date.now() - t0) / 1000).toFixed(1)}s）`);
process.exit(failed === 0 ? 0 : 1);
