/**
 * Cloudflare Pages Functions 静态检查（本地就能抓到「打包期」错误）
 *   node scripts/check-functions.mjs
 *
 * 为什么要它：`wrangler pages functions build` 会在部署时才报
 *   `No matching export in "api/_order.js" for import "readOrder"`
 * 本地 dev server 不打包 Functions，所以必须单独静态校验 import/export 一致性。
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const FN = path.join(ROOT, 'functions');

const problems = [];
const warnings = [];
const files = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
}
walk(FN);

if (!files.length) {
  console.log('[functions] （无 functions 目录，跳过）');
  process.exit(0);
}

/** 收集一个模块导出的名字 */
function exportsOf(code) {
  const out = new Set();
  const add = (re, group = 1) => {
    let m;
    while ((m = re.exec(code))) out.add(m[group]);
  };
  add(/export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/g);
  add(/export\s+(?:const|let|var)\s+([A-Za-z0-9_$]+)/g);
  add(/export\s+class\s+([A-Za-z0-9_$]+)/g);
  /* export { a, b as c } */
  let m;
  const re = /export\s*\{([^}]*)\}/g;
  while ((m = re.exec(code))) {
    m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => out.add(s.split(/\s+as\s+/).pop().trim()));
  }
  if (/export\s+default\b/.test(code)) out.add('default');
  return out;
}

/** 收集 import 语句 */
function importsOf(code) {
  const out = [];
  const re = /import\s+(?:([\s\S]*?)\s+from\s+)?['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(code))) {
    const clause = (m[1] || '').trim();
    const spec = m[2];
    const named = [];
    let def = null;
    let ns = null;
    if (clause) {
      const brace = clause.match(/\{([\s\S]*)\}/);
      const before = clause.replace(/\{[\s\S]*\}/, '').replace(/,\s*$/, '').trim();
      if (before) {
        if (before.startsWith('*')) ns = before.replace(/^\*\s*as\s*/, '').trim();
        else def = before.replace(/,+$/, '').trim();
      }
      if (brace) {
        brace[1]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((s) => {
            const [orig, alias] = s.split(/\s+as\s+/);
            named.push({ imported: orig.trim(), local: (alias || orig).trim() });
          });
      }
    }
    out.push({ clause, spec, named, def, ns });
  }
  return out;
}

const exportCache = new Map();
function exportsFor(file) {
  if (exportCache.has(file)) return exportCache.get(file);
  const code = fs.readFileSync(file, 'utf8');
  const set = exportsOf(code);
  exportCache.set(file, set);
  return set;
}

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const code = fs.readFileSync(file, 'utf8');
  const imps = importsOf(code);

  for (const imp of imps) {
    /* Pages Functions 只接受相对路径 + 必须带扩展名（除 node: 内置） */
    if (!imp.spec.startsWith('.')) {
      if (!/^[a-z]+:/.test(imp.spec) && !imp.spec.startsWith('node:')) {
        warnings.push(`${rel}: 非相对导入 "${imp.spec}"（Pages 只支持相对路径与 node: 内置）`);
      }
      continue;
    }
    if (!/\.(js|mjs|ts|json)$/.test(imp.spec)) {
      problems.push(`${rel}: 相对导入缺少扩展名 "${imp.spec}"（Pages 需要 ./x.js）`);
      continue;
    }
    const target = path.resolve(path.dirname(file), imp.spec);
    if (!fs.existsSync(target)) {
      problems.push(`${rel}: 导入目标不存在 "${imp.spec}"`);
      continue;
    }
    if (!target.endsWith('.js')) continue;
    const exp = exportsFor(target);
    for (const n of imp.named) {
      if (!exp.has(n.imported)) {
        problems.push(
          `${rel}: 从 "${imp.spec}" 导入了 "${n.imported}"，但该文件只导出 [${[...exp].join(', ')}]`,
        );
      }
    }
    if (imp.def && !exp.has('default')) {
      problems.push(`${rel}: "${imp.spec}" 没有 default 导出`);
    }
  }

  /* 路由文件应导出 onRequest 系列 */
  const base = path.basename(file);
  if (base !== '_middleware.js' && !base.startsWith('_')) {
    const exp = [...exportsFor(file)];
    const handlers = exp.filter((e) => /^onRequest/.test(e));
    if (!handlers.length) {
      problems.push(`${rel}: 没有导出 onRequest* 处理器`);
    }
  }
  if (imps.some((i) => i.spec === './_order.js') && !fs.existsSync(path.join(path.dirname(file), '_order.js'))) {
    problems.push(`${rel}: 找不到 ./_order.js`);
  }
}

console.log(`[functions] 检查 ${files.length} 个文件`);
warnings.forEach((w) => console.log('  warn  ' + w));
if (problems.length) {
  console.error('\n[functions] ❌ 发现 ' + problems.length + ' 个问题（部署会失败）：');
  problems.forEach((p) => console.error('  - ' + p));
  process.exit(1);
}
console.log('[functions] ✅ import/export 一致，路由导出齐全');
