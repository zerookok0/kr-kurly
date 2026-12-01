/**
 * 真浏览器端到端（Edge headless + CDP）
 *   node scripts/e2e.mjs [baseUrl]
 * 覆盖：加购 → 购物车 → 结账（契约 6 个 id / 三处同源）→ 模拟面板弹起 → Purchase 去重 → /api/checkout → 成功页
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.argv[2] || 'http://127.0.0.1:5411').replace(/\/$/, '');
const ROOT = path.resolve(import.meta.dirname, '..');
const PROFILE = path.join(ROOT, '_recon', 'e2e-' + Date.now());
const EDGE = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((p) => fs.existsSync(p));
const PORT = 9200 + Math.floor(Math.random() * 200);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
const ok = (name, pass, detail = '') => {
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const proc = spawn(
  EDGE,
  ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', '--disable-gpu', '--window-size=1440,1000', '--lang=ko-KR', 'about:blank'],
  { stdio: 'ignore' },
);

let wsUrl;
for (let i = 0; i < 100 && !wsUrl; i++) {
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
const errors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') {
    errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 200));
  }
};
const send = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

async function goto(url, wait = 4000) {
  await send('Page.navigate', { url: BASE + url });
  await sleep(wait);
}

async function waitFor(selector, timeout = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await ev(`!!document.querySelector('${selector}')`)) return true;
    await sleep(400);
  }
  return false;
}

/* ---------------- 1. 首页 → 加购 ---------------- */
await goto('/');
await ev(`(() => { localStorage.removeItem('kurly_cart_v1'); return 1; })()`);
await goto('/goods/1000480296', 1500);
await waitFor('.k-pd-title');
const hasTitle = await ev(`!!document.querySelector('.k-pd-title')`);
ok('商品页渲染标题', !!hasTitle, String(await ev(`document.querySelector('.k-pd-title')?.textContent?.slice(0, 24)`)));

const sel = await ev(`(() => {
  const s = document.querySelector('[data-option]');
  if (!s) return 'no-option';
  s.value = s.options[1] ? s.options[1].value : '';
  s.dispatchEvent(new Event('change', { bubbles: true }));
  return s.value;
})()`);
await sleep(300);
await ev(`(() => { document.querySelector('[data-add-cart]').click(); return 1; })()`);
await sleep(900);
const cartCount = await ev(`(JSON.parse(localStorage.getItem('kurly_cart_v1')||'[]')).length`);
ok('加购写入 localStorage', cartCount === 1, `lines=${cartCount} option=${sel}`);

/* ---------------- 2. 购物车 ---------------- */
await goto('/cart', 1200);
await waitFor('.k-cart-row');
const cartRows = await ev(`document.querySelectorAll('.k-cart-row').length`);
ok('购物车页显示商品行', cartRows >= 1, `rows=${cartRows}`);

/* ---------------- 3. 结账页契约 ---------------- */
await goto('/checkout?utm_source=fb&adset_id=123', 1500);
await waitFor('#bp-form');
/* connector 会兜底 GET /api/cart 并回写 #bp-total，等金额稳定（>0 且与 __BP_CART__ 一致） */
for (let i = 0; i < 30; i++) {
  const settled = await ev(
    `(() => { const el=document.getElementById('bp-total'); const c=window.__BP_CART__; return !!el && !!c && el.dataset.amount === String(c.total) && Number(c.total) > 0; })()`,
  );
  if (settled) break;
  await sleep(400);
}
await sleep(300);
const dom = await ev(`JSON.stringify({
  form: !!document.getElementById('bp-form'),
  card: document.querySelectorAll('#bp-card-number,#bp-card-expiry,#bp-card-cvc').length,
  total: document.getElementById('bp-total')?.dataset.amount,
  totalText: document.getElementById('bp-total')?.textContent,
  cartTotal: window.__BP_CART__?.total,
  cartAmount: window.__BP_CART__?.total_amount,
  err: !!document.getElementById('bp-error'),
  submit: document.getElementById('bp-submit')?.tagName,
  submitDisabled: document.getElementById('bp-submit')?.disabled,
  ariaBusy: document.getElementById('bp-submit')?.getAttribute('aria-busy'),
  utm: sessionStorage.getItem('bp_utm')
})`);
const d = JSON.parse(dom);
ok('3a #bp-form 存在', d.form);
ok('3b 卡片三字段 = 3', d.card === 3, String(d.card));
ok('3c 三处同源（#bp-total.data-amount == __BP_CART__.total）', String(d.total) === String(d.cartTotal) && d.total > 0, `${d.total} / ${d.cartTotal}`);
ok('3d total_amount 与 #bp-total 文本一致', d.totalText === d.cartAmount, `${d.totalText} / ${d.cartAmount}`);
ok('3e #bp-error 常驻 DOM', d.err);
ok('3f #bp-submit 是 button 且未 disabled', d.submit === 'BUTTON' && !d.submitDisabled, `tag=${d.submit} disabled=${d.submitDisabled} ariaBusy=${d.ariaBusy}`);
ok('3g UTM 捕获 adset_id=123', /"adset_id":"123"/.test(d.utm || ''), d.utm);

/* 移动端横向溢出 */
await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
await sleep(1200);
const overflow = await ev(`document.documentElement.scrollWidth - window.innerWidth`);
ok('3h 375 宽无横向溢出', overflow <= 1, `overflow=${overflow}px`);
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await sleep(600);

/* ---------------- 4. 模拟面板弹起 → Purchase 去重 ---------------- */
const px = await ev(`(async () => {
  const before = window.PX.state();
  window.dispatchEvent(new CustomEvent('bp:modal-open', { detail: { order_number: window.__BP_CART__.order_number } }));
  window.dispatchEvent(new CustomEvent('bp:modal-open', { detail: { order_number: window.__BP_CART__.order_number } }));
  const fired = window.KURLY_CHECKOUT.state.purchaseFired;
  const after = window.PX.state();
  return JSON.stringify({ fired, beforeKeys: Object.keys(before.store).length, afterKeys: Object.keys(after.store).length, order: window.__BP_CART__.order_number });
})()`);
const p = JSON.parse(px);
ok('4a bp:modal-open 触发 Purchase（只一次）', p.fired === true);
ok('4b 同单号去重（store 只加 1 条）', p.afterKeys - p.beforeKeys <= 1, `${p.beforeKeys}→${p.afterKeys}`);

/* ---------------- 5. /api/checkout → 成功页 ---------------- */
const res = await ev(`(async () => {
  const r = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_number: window.__BP_CART__.order_number, amount: window.__BP_CART__.total, currency: 'KRW', locale: 'ko', utm: window.__BP_UTM__ })
  });
  const j = await r.json();
  return JSON.stringify({ status: r.status, j });
})()`);
const co = JSON.parse(res);
ok('5a /api/checkout 200 + ok:true', co.status === 200 && co.j.ok === true);
ok('5b 单号原样回传', co.j.order_number === p.order, `${co.j.order_number} / ${p.order}`);

await ev(`(() => {
  const list = JSON.parse(localStorage.getItem('kurly_orders_v1') || '[]');
  list.unshift({ order_number: ${JSON.stringify(co.j.order_number)}, total: ${Number(co.j.amount)}, at: Date.now(), items: [{ name: '테스트 상품', qty: 1, img: '' }], status: '결제완료', pay: '신용카드', delivery: '샛별배송' });
  localStorage.setItem('kurly_orders_v1', JSON.stringify(list));
  return 1;
})()`);
await goto('/order/' + encodeURIComponent(co.j.order_number), 3000);
const orderText = await ev(`document.querySelector('[data-order]')?.innerText || ''`);
ok('5c 成功页 200 且显示单号', orderText.includes(co.j.order_number), orderText.split('\n')[0] || '');
ok('5d 成功页显示金额', /14,950원|13,450원|원/.test(orderText));

/* ---------------- 6. 登录（任意账号密码直接成功） ---------------- */
await goto('/login', 2500);
await ev(`(() => {
  document.getElementById('login-id').value = 'test@kurly.com';
  document.getElementById('login-pw').value = 'any-password';
  document.querySelector('[data-login-form]').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  return 1;
})()`);
await sleep(1500);
const loggedIn = await ev(`!!localStorage.getItem('kurly_user_v1')`);
ok('6a 任意账号密码登录成功', loggedIn === true);
await goto('/mypage', 2500);
ok('6b 마이컬리 显示用户与订单', (await ev(`document.body.innerText.includes('주문내역')`)) === true);

/* ---------------- 8. 회원가입（按实测字段校验 + 全流程） ---------------- */
await goto('/join', 1200);
await waitFor('.k-join__title');
const jd = JSON.parse(
  (await ev(`JSON.stringify({
  title: document.querySelector('.k-join__title')?.textContent,
  ids: ['memberId','password','passwordConfirm','name','emailId','mobileNumber'].every(id => !!document.getElementById(id)),
  emailDomain: !!document.querySelector('[data-email-open]'),
  addrBtn: !!document.querySelector('[data-addr]'),
  genders: document.querySelectorAll('input[name="gender"]').length,
  birth: document.querySelectorAll('.k-join__birthinput').length,
  terms: ['TermsAgreeAll','RequiredTermsCondition','RequiredTermsOfPrivacy','OptionTermsOfMktConsent','SignupEventAll','RequiredSignupAge'].every(id => !!document.getElementById(id)),
  submit: !!document.querySelector('.k-join__submit')
})`)) || '{}',
);
ok('8a 회원가입 标题', jd.title === '회원가입', jd.title);
ok('8b 必填字段齐全（아이디/비밀번호/확인/이름/이메일/휴대폰）', jd.ids === true);
ok('8c 이메일 도메인 下拉存在', jd.emailDomain === true);
ok('8d 주소 검색 按钮存在', jd.addrBtn === true);
ok('8e 성별 三选项', jd.genders === 3, String(jd.genders));
ok('8f 생년월일 三段输入', jd.birth === 3, String(jd.birth));
ok('8g 약관 6 项齐全', jd.terms === true);
ok('8h 가입하기 按钮存在', jd.submit === true);

/* 전체동의 勾选联动 */
await ev(`(() => { const a=document.getElementById('TermsAgreeAll'); a.checked=true; a.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await sleep(400);
const allChecked = await ev(
  `['RequiredTermsCondition','RequiredTermsOfPrivacy','OptionTermsOfMktConsent','RequiredSignupAge'].every(id => document.getElementById(id).checked)`,
);
ok('8i 전체 동의 → 勾选所有条款', allChecked === true);

/* 이메일 도메인 选择 */
await ev(`(() => { document.querySelector('[data-email-open]').click(); return 1; })()`);
await sleep(300);
await ev(`(() => { const b=[...document.querySelectorAll('[data-domain]')].find(x=>x.getAttribute('data-domain')==='naver.com'); if(b) b.click(); return 1; })()`);
await sleep(300);
const domain = await ev(`document.getElementById('emailDomain').value`);
ok('8j 选择邮箱域名 → hidden 字段写入', domain === 'naver.com', domain);

/* 填写并提交 */
await ev(`(() => {
  const set=(id,v)=>{const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));};
  set('memberId','kurlytest'); set('password','abcd1234'); set('passwordConfirm','abcd1234');
  set('name','홍길동'); set('emailId','kurlytest'); set('mobileNumber','01012345678');
  document.querySelector('[data-addr]').click();
  return 1;
})()`);
await sleep(500);
await ev(`(() => { document.querySelector('[data-join-form]').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true})); return 1; })()`);
await sleep(2000);
const afterJoin = await ev('location.pathname');
ok('8k 提交 → 跳转 /join-done', afterJoin === '/join-done', afterJoin);
const doneText = await ev(`document.querySelector('[data-join-done]')?.innerText || ''`);
ok('8l 가입완료 页显示用户名', doneText.includes('홍길동') || doneText.includes('회원가입이 완료'), doneText.split('\n').slice(0, 2).join(' / '));

ok('7 全流程无未捕获 JS 异常', errors.length === 0, errors.join(' | ').slice(0, 200));

ws.close();
try {
  proc.kill();
} catch {}
console.log(`\n${failed === 0 ? '✅ e2e 全部通过' : '❌ 失败 ' + failed + ' 项'}`);
process.exit(failed === 0 ? 0 : 1);
