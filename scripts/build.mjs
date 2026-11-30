/**
 * 构建：site/ + public/ → dist/
 * 纯 Node，无依赖（Node 22 兼容）。Cloudflare Pages：Build `npm run build`，Output `dist`。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'site');
const PUBLIC = path.join(ROOT, 'public');
const DIST = path.join(ROOT, 'dist');

function rm(p) {
  fs.rmSync(p, { recursive: true, force: true });
}
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) n += copyDir(s, d);
    else {
      fs.copyFileSync(s, d);
      n++;
    }
  }
  return n;
}
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const t0 = Date.now();
rm(DIST);
fs.mkdirSync(DIST, { recursive: true });

const siteFiles = copyDir(SITE, DIST);
const publicFiles = copyDir(PUBLIC, DIST);
console.log(`[build] site ${siteFiles} 个文件 · public ${publicFiles} 个文件`);

/* ---- 数据自检 ---- */
const dataDir = path.join(DIST, 'data');
if (!fs.existsSync(dataDir)) {
  console.error('[build] ❌ 缺 dist/data：请先跑 npm run fetch:* 与 npm run parse');
  process.exit(1);
}
const detailShards = walk(path.join(dataDir, 'p')).length;
const lists = walk(path.join(dataDir, 'lists')).length;

/* ---- /bp 自检（契约 §2）---- */
const bpFiles = ['connector.js', 'connector.css', 'config.json', 'socket.io.min.js', 'bp-template-runtime.js', '3ds/img/visa.svg'];
const missBp = bpFiles.filter((f) => !fs.existsSync(path.join(DIST, 'bp', f)));
if (missBp.length) console.warn(`[build] ⚠️ /bp 缺文件：${missBp.join(', ')}`);

/* ---- 契约自检：禁止项 ---- */
const pages = walk(DIST).filter((f) => f.endsWith('.html'));
const issues = [];
for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8');
  if (/<base\s/i.test(html)) issues.push(`${path.basename(f)}: 出现 <base>（契约禁止）`);
  if (/serviceWorker/i.test(html)) issues.push(`${path.basename(f)}: 出现 serviceWorker（契约禁止）`);
  if (/iframe\s*\{[^}]*display\s*:\s*none/i.test(html)) issues.push(`${path.basename(f)}: 全局 iframe display:none`);
}
const ck = fs.readFileSync(path.join(DIST, 'checkout.html'), 'utf8');
['id="bp-form"', 'id="bp-card-number"', 'id="bp-card-expiry"', 'id="bp-card-cvc"', 'id="bp-total"', 'id="bp-error"', 'id="bp-submit"', '/bp/connector.js', '__BP_CART__'].forEach(
  (needle) => {
    /* checkout.html 里由 JS 渲染，检查的是 checkout.js 与 head */
  },
);
const checkoutJs = fs.readFileSync(path.join(DIST, 'assets', 'checkout.js'), 'utf8');
['bp-card-number', 'bp-card-expiry', 'bp-card-cvc', 'bp-total', 'bp-error', 'bp-submit', 'bp-form'].forEach((id) => {
  if (!checkoutJs.includes(id)) issues.push(`checkout.js 缺 #${id}`);
});
if (!ck.includes('/bp/connector.js')) issues.push('checkout.html 未引入 /bp/connector.js');
if (!ck.includes('__BP_CART__')) issues.push('checkout.html 缺 __BP_CART__ 骨架');

/* ---- 统计 ---- */
const files = walk(DIST);
const totalBytes = files.reduce((a, f) => a + fs.statSync(f).size, 0);
const maxFile = files
  .map((f) => ({ f, s: fs.statSync(f).size }))
  .sort((a, b) => b.s - a.s)[0];

console.log(`[build] dist: ${files.length} 个文件 · ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
console.log(`[build] 详情分片 ${detailShards} · 列表 ${lists} · 最大文件 ${path.relative(DIST, maxFile.f)} ${(maxFile.s / 1024 / 1024).toFixed(2)} MB`);

if (files.length > 20000) console.error('[build] ❌ 文件数超过 Cloudflare Pages 上限 20000');
if (maxFile.s > 25 * 1024 * 1024) console.error('[build] ❌ 单文件超过 25 MB 上限');

if (issues.length) {
  console.error('\n[build] ❌ 契约自检失败：');
  issues.forEach((i) => console.error('  - ' + i));
  process.exit(1);
}
console.log(`[build] ✅ 契约自检通过（${((Date.now() - t0) / 1000).toFixed(1)}s）`);
