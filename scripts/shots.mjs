/**
 * 预览截图（Edge headless + CDP）：npm run dev 后执行 npm run shots
 * 输出 preview/*.png
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.argv[2] || 'http://127.0.0.1:5411').replace(/\/$/, '');
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'preview');
fs.mkdirSync(OUT, { recursive: true });

const EDGE = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((p) => fs.existsSync(p));
if (!EDGE) {
  console.error('no browser');
  process.exit(1);
}

const PROFILE = path.join(ROOT, '.shots-profile');
const PORT = 9800 + Math.floor(Math.random() * 150);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SHOTS = [
  { name: 'home', url: '/', w: 1440, h: 1200, ready: '.k-card' },
  { name: 'home-full', url: '/', w: 1440, h: 1200, ready: '.k-card', full: true },
  { name: 'category', url: '/categories/907', w: 1440, h: 1200, ready: '.k-card' },
  { name: 'product', url: '/goods/1000480296', w: 1440, h: 1200, ready: '.k-pd-title' },
  { name: 'product-review', url: '/goods/1000480296', w: 1440, h: 1000, ready: '.k-pd-title', click: '[data-tab="review"]' },
  { name: 'product-detail', url: '/goods/1000480296', w: 1440, h: 1400, ready: '.k-dsec', scrollTo: '.k-pd-tabs' },
  { name: 'mobile-product-detail', url: '/goods/1000480296', w: 390, h: 900, ready: '.k-dsec', scrollTo: '.k-pd-tabs' },
  { name: 'search', url: '/search?keyword=' + encodeURIComponent('\uB530\uAE30'), w: 1440, h: 1200, ready: '.k-card' },
  { name: 'cart-empty', url: '/cart', w: 1440, h: 800, ready: '.k-cart-title' },
  { name: 'collection', url: '/collections/sale231107', w: 1440, h: 1200, ready: '.k-card' },
  { name: 'panels-fashion', url: '/panels/fashion', w: 1440, h: 1000, ready: '.k-card' },
  { name: 'cart', url: '/cart', w: 1440, h: 1000, ready: '.k-cart-row', seed: true },
  { name: 'order', url: '/order/ORD-20261130-DEMO01', w: 1440, h: 1000, ready: '.k-order-done' },
  { name: 'checkout', url: '/checkout?utm_source=fb&adset_id=123', w: 1440, h: 1200, ready: '#bp-form', seed: true },
  { name: 'login', url: '/login', w: 1440, h: 900, ready: '.k-auth' },
  { name: 'join', url: '/join', w: 1440, h: 1000, ready: '.k-join-steps' },
  { name: 'auth-login', url: '/login', w: 1440, h: 1200, ready: '.k-auth__title' },
  { name: 'auth-join', url: '/join', w: 1440, h: 1700, ready: '.k-join__title' },
  { name: 'auth-join-done', url: '/join-done', w: 1440, h: 900, ready: '.k-join' },
  { name: 'mobile-auth-login', url: '/login', w: 390, h: 900, ready: '.k-auth__title' },
  { name: 'mobile-auth-join', url: '/join', w: 390, h: 900, ready: '.k-join__title' },
  { name: 'terms', url: '/terms', w: 1440, h: 1200, ready: '.k-doc h1' },
  { name: 'mobile-home', url: '/', w: 390, h: 844, ready: '.k-card' },
  { name: 'mobile-category', url: '/categories/907', w: 390, h: 844, ready: '.k-card' },
  { name: 'mobile-search', url: '/search?keyword=' + encodeURIComponent('\uB530\uAE30'), w: 390, h: 844, ready: '.k-card' },
  { name: 'mobile-cart', url: '/cart', w: 390, h: 844, ready: '.k-cart-row', seed: true },
  { name: 'mobile-product', url: '/goods/1000480296', w: 390, h: 844, ready: '.k-pd-title' },
  { name: 'mobile-checkout', url: '/checkout', w: 390, h: 844, ready: '#bp-form', seed: true },
];

const proc = spawn(
  EDGE,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--lang=ko-KR',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let wsUrl;
for (let i = 0; i < 80 && !wsUrl; i++) {
  try {
    const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    wsUrl = j.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch {}
  if (!wsUrl) await sleep(250);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expr) =>
  (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable');
await send('Runtime.enable');

const SEED = `(() => {
  localStorage.setItem('kurly_cart_v1', JSON.stringify([
    {no:1000480296,name:'[비비고] 순살 생선구이 6종 (택1)',img:'https://product-image.kurly.com/hdims/resize/%5E%3E360x%3E468/cropcenter/360x468/quality/85/src/product/image/6a1611e6-05ca-4e5f-8484-df3c5f023e7a.jpg',price:4980,listPrice:5480,qty:2,opt:'',delivery:'샛별배송',deliveryType:'DAWN',maxEa:9999},
    {no:1000120872,name:'[KF365] 무농약 국산콩 콩나물 300g',img:'https://product-image.kurly.com/hdims/resize/%5E%3E360x%3E468/cropcenter/360x468/quality/85/src/product/image/6a1611e6-05ca-4e5f-8484-df3c5f023e7a.jpg',price:1990,listPrice:2490,qty:1,opt:'',delivery:'샛별배송',deliveryType:'DAWN',maxEa:9999}
  ]));
  return 'seeded';
})()`;

for (const s of SHOTS) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: s.w,
    height: s.h,
    deviceScaleFactor: 1,
    mobile: s.w < 500,
  });
  if (s.seed) {
    await send('Page.navigate', { url: BASE + '/' });
    await sleep(2000);
    await ev(SEED);
  }
  await send('Page.navigate', { url: BASE + s.url });
  await sleep(2500);
  if (s.ready) {
    for (let i = 0; i < 60; i++) {
      const ok = await ev(`!!document.querySelector('${s.ready}')`);
      if (ok) break;
      await sleep(500);
    }
    await sleep(900);
  }
  if (s.click) {
    await ev(`(()=>{const el=document.querySelector('${s.click}'); if(el) el.click(); return !!el;})()`);
    await sleep(1200);
  }
  if (s.full) {
    /* 慢滚动触发全部懒加载图片，再回到顶部截整页 */
    const hh = await ev('document.body.scrollHeight');
    for (let y = 0; y < hh; y += 700) {
      await ev(`window.scrollTo(0, ${y})`);
      await sleep(320);
    }
    await sleep(1500);
  }
  await ev('window.scrollTo(0, 900)');
  await sleep(700);
  await ev('window.scrollTo(0, 0)');
  await sleep(400);
  if (s.scrollTo) {
    await ev(`(() => { const el = document.querySelector('${s.scrollTo}'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8); return 1; })()`);
    await sleep(1200);
  }

  let clip;
  if (s.full) {
    const h = await ev('Math.min(document.body.scrollHeight, 6000)');
    clip = { x: 0, y: 0, width: s.w, height: h, scale: 0.5 };
  }
  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    ...(clip ? { clip } : {}),
    captureBeyondViewport: !!clip,
  });
  if (shot.result?.data) {
    fs.writeFileSync(path.join(OUT, `${s.name}.png`), Buffer.from(shot.result.data, 'base64'));
    console.log('OK', s.name);
  } else {
    console.log('FAIL', s.name, JSON.stringify(shot).slice(0, 120));
  }
}

ws.close();
try {
  proc.kill();
} catch {}
process.exit(0);
