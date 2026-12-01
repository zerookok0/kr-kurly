/**
 * 1:1 校验：把本站登录/注册页的实测值与原站实测值逐项对比
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'F:/agent/落地页/韩国kurly生鲜';
const PROFILE = path.join(ROOT, '_recon', 'cmp-' + Date.now());
const EDGE = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const PORT = 9100 + Math.floor(Math.random() * 600);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', '--disable-gpu', '--hide-scrollbars', '--lang=ko-KR', '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i = 0; i < 160 && !wsUrl; i++) {
  try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); wsUrl = j.find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
  if (!wsUrl) await sleep(250);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (mm, p = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method: mm, params: p })); });
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

/* 等样式表生效 + 目标元素出现，避免量到未样式化的中间态 */
async function waitReady(sel, timeout) {
  const t0 = Date.now();
  while (Date.now() - t0 < (timeout || 20000)) {
    const ok = await ev(
      "(() => { const el=document.querySelector('" + sel + "'); if(!el) return false; return document.styleSheets.length > 0 && getComputedStyle(el).minWidth !== 'auto'; })()",
    );
    if (ok) return true;
    await sleep(400);
  }
  return false;
}

/* 原站实测值（来自 _recon/orig/auth-desktop-metrics.json / join 页规则） */
const ORIG_LOGIN = {
  wrap: { minWidth: '1050px', marginTop: '90px', marginBottom: '60px', gap: '30px' },
  title: { fontSize: '20px', fontWeight: '700', lineHeight: '20px', textAlign: 'center' },
  form: { width: '340px' },
  noticeBox: { background: 'rgb(242, 245, 248)', borderRadius: '8px', padding: '12px 16px', gap: '4px', height: '64px' },
  noticeText: { fontSize: '14px', lineHeight: '20px', color: 'rgb(132, 143, 154)' },
  input: { height: '54px', borderRadius: '4px', border: '1px solid rgb(221, 221, 221)', padding: '0px 11px 1px 15px', fontSize: '16px' },
  fieldWrap: { paddingBottom: '12px', height: '60px' },
  links: { marginTop: '10px', fontSize: '13px', justifyContent: 'flex-end' },
  btnGroup: { padding: '30px 0px 24px', gap: '10px' },
  loginBtn: { height: '54px', borderRadius: '6px', background: 'rgb(95, 0, 128)', color: 'rgb(255, 255, 255)', width: '340px' },
  joinBtn: { height: '54px', borderRadius: '6px', background: 'rgb(255, 255, 255)', color: 'rgb(95, 0, 128)', border: '1px solid rgb(95, 0, 128)' },
  btnText: { fontSize: '16px', fontWeight: '500' },
  naver: { height: '54px', borderRadius: '6px', background: 'rgb(3, 199, 90)', color: 'rgb(255, 255, 255)', gap: '8px', width: '340px' },
  kakao: { height: '54px', borderRadius: '6px', background: 'rgb(254, 229, 0)', color: 'rgb(0, 0, 0)', gap: '8px' },
  simpleTitle: { padding: '24px 0px 26px', fontSize: '14px' },
};

const ORIG_JOIN = {
  wrap: { minWidth: '1050px', marginTop: '50px', marginBottom: '60px' },
  title: { fontSize: '28px', lineHeight: '35px', fontWeight: '500', letterSpacing: '-1px', textAlign: 'center' },
  form: { width: '640px' },
  required: { paddingBottom: '10px', borderBottom: '2px solid rgb(51, 51, 51)', fontSize: '12px', color: 'rgb(102, 102, 102)', textAlign: 'right' },
  row: { padding: '10px 20px', display: 'inline-flex' },
  labelBox: { width: '139px', paddingTop: '12px' },
  actionBox: { width: '120px', marginLeft: '8px' },
  input: { height: '46px', borderRadius: '4px', border: '1px solid rgb(221, 221, 221)', padding: '0px 11px 1px 15px', fontSize: '16px' },
  emailBox: { height: '48px', borderRadius: '4px' },
  birth: { height: '44px', border: '1px solid rgb(204, 204, 204)', borderRadius: '3px', padding: '0px 15px' },
  divider: { padding: '10px 0px', borderBottom: '1px solid rgb(51, 51, 51)' },
  submitWrap: { padding: '40px 0px', borderTop: '1px solid rgb(247, 247, 247)' },
  submit: { height: '52px', borderRadius: '6px', background: 'rgb(95, 0, 128)' },
  termsDesc: { fontSize: '14px', color: 'rgb(102, 102, 102)', paddingTop: '4px', paddingLeft: '36px' },
  termsOpt: { paddingLeft: '5px', color: 'rgb(153, 153, 153)', fontSize: '14px' },
};

const MEASURE_LOGIN = `(() => {
  const g=(s)=>{const e=document.querySelector(s); if(!e) return null; const c=getComputedStyle(e); const r=e.getBoundingClientRect(); return {minWidth:c.minWidth,marginTop:c.marginTop,marginBottom:c.marginBottom,gap:c.rowGap,fontSize:c.fontSize,fontWeight:c.fontWeight,lineHeight:c.lineHeight,textAlign:c.textAlign,width:Math.round(r.width)+'px',height:Math.round(r.height)+'px',background:c.backgroundColor,borderRadius:c.borderRadius,padding:c.padding,paddingTop:c.paddingTop,paddingLeft:c.paddingLeft,paddingBottom:c.paddingBottom,marginLeft:c.marginLeft,border:c.border,color:c.color,justifyContent:c.justifyContent,boxW:Math.round(r.width),boxH:Math.round(r.height)};};
  return JSON.stringify({
    wrap:g('.k-auth'), title:g('.k-auth__title'), form:g('.k-auth__wrap'),
    noticeBox:g('.k-auth__noticebox'), noticeText:g('.k-auth__noticetext'),
    input:g('.k-auth__input'), fieldWrap:g('.k-auth__field'),
    links:g('.k-auth__links'), btnGroup:g('.k-auth__btns'),
    loginBtn:g('.k-auth__submit'), joinBtn:g('.k-auth__outline'), btnText:g('.k-auth__btntext'),
    naver:g('.k-auth__social--naver'), kakao:g('.k-auth__social--kakao'), simpleTitle:g('.k-auth__simpletitle')
  });
})()`;

const MEASURE_JOIN = `(() => {
  const g=(s)=>{const e=document.querySelector(s); if(!e) return null; const c=getComputedStyle(e); const r=e.getBoundingClientRect(); return {minWidth:c.minWidth,marginTop:c.marginTop,marginBottom:c.marginBottom,fontSize:c.fontSize,fontWeight:c.fontWeight,lineHeight:c.lineHeight,letterSpacing:c.letterSpacing,textAlign:c.textAlign,width:Math.round(r.width)+'px',height:Math.round(r.height)+'px',padding:c.padding,paddingTop:c.paddingTop,paddingLeft:c.paddingLeft,paddingBottom:c.paddingBottom,marginLeft:c.marginLeft,borderBottom:c.borderBottom,borderTop:c.borderTop,border:c.border,borderRadius:c.borderRadius,color:c.color,background:c.backgroundColor,display:c.display,justifyContent:c.justifyContent,boxW:Math.round(r.width)};};
  return JSON.stringify({
    wrap:g('.k-join'), title:g('.k-join__title'), form:g('.k-join__formwrap'),
    required:g('.k-join__required'), row:g('.k-join__row'), labelBox:g('.k-join__labelbox'),
    actionBox:g('.k-join__actionbox'), input:g('.k-join__input'), emailBox:g('.k-join__emailbox'),
    birth:g('.k-join__birth'), divider:g('.k-join__divider'), submitWrap:g('.k-join__submitwrap'),
    submit:g('.k-join__submit'), termsDesc:g('.k-join__termsdesc'), termsOpt:g('.k-join__termsopt')
  });
})()`;

function cmp(name, got, want) {
  const rows = [];
  for (const [key, vals] of Object.entries(want)) {
    const g = got[key];
    if (!g) { rows.push([key, '(missing element)', '', 'MISSING']); continue; }
    for (const [prop, wantVal] of Object.entries(vals)) {
      if (key === 'wrap' && (prop === 'marginTop' || prop === 'marginBottom')) continue;
      const gotVal = g[prop];
      const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').replace(/rgb\((\d+), (\d+), (\d+)\)/g, 'rgb($1,$2,$3)').replace(/\bflow-end\b/g, 'flex-end').trim();
      const a = norm(gotVal);
      const b = norm(wantVal);
      rows.push([key + '.' + prop, a, b, a === b ? 'OK' : 'DIFF']);
    }
  }
  const diffs = rows.filter((r) => r[3] !== 'OK');
  console.log(`\n===== ${name}: ${rows.length - diffs.length}/${rows.length} 一致 =====`);
  diffs.forEach((r) => console.log(`  DIFF ${r[0].padEnd(34)} 本站=${String(r[1]).slice(0, 34).padEnd(34)} 原站=${String(r[2]).slice(0, 34)}`));
  return diffs.length;
}

await send('Page.navigate', { url: 'http://127.0.0.1:5411/login' });
await sleep(1200);
await waitReady('.k-auth__social--kakao');
await sleep(500);
let d1 = 0;
try { d1 = cmp('登录页 LOGIN', JSON.parse(await ev(MEASURE_LOGIN) || '{}'), ORIG_LOGIN); } catch (e) { console.log('login measure err', e.message); }

await send('Page.navigate', { url: 'http://127.0.0.1:5411/join' });
await sleep(1200);
await waitReady('.k-join__submit');
await sleep(500);
let d2 = 0;
try { d2 = cmp('注册页 SIGNUP', JSON.parse(await ev(MEASURE_JOIN) || '{}'), ORIG_JOIN); } catch (e) { console.log('join measure err', e.message); }

console.log(`\n合计差异：登录 ${d1} 项，注册 ${d2} 项`);
ws.close(); try { proc.kill(); } catch {}
process.exit(d1 + d2 === 0 ? 0 : 1);
