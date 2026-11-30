/**
 * 抓取全量商品列表：按 262 个叶子类目翻页（per_page=96）。
 * 产物：raw/lists/<code>/p<page>.json
 *       raw/index/products.json  { no: { codes:[...], name, ... } }  （列表级精简）
 */
import fs from 'node:fs';
import path from 'node:path';
import { RAW, ensureDir, readJson, writeJson, getJson, pool, API_HEADERS } from './lib/kurly.mjs';

const API = 'https://api.kurly.com';
const PER = 96;
const CONCURRENCY = Number(process.env.CONCURRENCY || 8);

function leavesOf(menu) {
  const roots = (menu?.data?.main || []).filter((r) => r.kind === 'product_category');
  const leaves = [];
  const walk = (node, parents) => {
    const kids = (node.sub_category_groups || []).filter((k) => k.kind === 'product_category');
    const chain = [...parents, node.code];
    if (!kids.length) {
      leaves.push({ code: node.code, name: node.name, chain, displayName: node.display_name || node.name });
      return;
    }
    kids.forEach((k) => walk({ ...k, sub_category_groups: k.sub_category_groups || [] }, chain));
  };
  roots.forEach((r) => walk(r, []));
  return { roots, leaves };
}

async function totalOf(code) {
  const j = await getJson(
    `${API}/collection/v2/home/sites/market/product-categories/${code}/products?sort_type=4&page=1&per_page=1&filters=`,
  );
  return j?.meta?.pagination?.total ?? 0;
}

async function main() {
  const menu = readJson(path.join(RAW, 'menu.json'));
  if (!menu) throw new Error('先跑 fetch-menu.mjs（缺 raw/menu.json）');
  const { roots, leaves } = leavesOf(menu);
  console.log(`一级 ${roots.length}，叶子 ${leaves.length}`);

  // 1. 取每个叶子的 total
  const totalsFile = path.join(RAW, 'index', 'leaf-totals.json');
  let totals = readJson(totalsFile, null);
  if (!totals) {
    console.log('抓取叶子总数 …');
    const map = {};
    await pool(leaves, 8, async (l) => { map[l.code] = await totalOf(l.code); }, { label: 'totals' });
    totals = map;
    writeJson(totalsFile, totals);
  }

  // 2. 展开成 (code, page) 任务
  const tasks = [];
  for (const l of leaves) {
    const total = totals[l.code] || 0;
    const pages = Math.max(1, Math.ceil(total / PER));
    for (let p = 1; p <= pages; p++) tasks.push({ code: l.code, page: p });
  }
  console.log(`列表分页任务 ${tasks.length} 个（预计 ${(tasks.length * 0.12).toFixed(0)} MB）`);

  const todo = tasks.filter((t) => !fs.existsSync(path.join(RAW, 'lists', t.code, `p${t.page}.json`)));
  console.log(`待抓 ${todo.length}（已存在 ${tasks.length - todo.length}）`);

  await pool(
    todo,
    CONCURRENCY,
    async (t) => {
      const j = await getJson(
        `${API}/collection/v2/home/sites/market/product-categories/${t.code}/products?sort_type=4&page=${t.page}&per_page=${PER}&filters=`,
      );
      if (!j || !Array.isArray(j.data)) throw new Error('bad payload ' + t.code + '/' + t.page);
      writeJson(path.join(RAW, 'lists', t.code, `p${t.page}.json`), {
        code: t.code,
        page: t.page,
        total: j.meta?.pagination?.total ?? 0,
        data: j.data,
      });
    },
    { label: 'lists' },
  );

  // 3. 合并出唯一商品 + 类目归属
  console.log('合并唯一商品 …');
  const products = new Map();
  const leafNames = Object.fromEntries(leaves.map((l) => [l.code, l.name]));
  for (const l of leaves) {
    const dir = path.join(RAW, 'lists', l.code);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const page = readJson(path.join(dir, f));
      for (const p of page.data || []) {
        let rec = products.get(p.no);
        if (!rec) {
          rec = { ...p, codes: [] };
          products.set(p.no, rec);
        }
        if (!rec.codes.includes(l.code)) rec.codes.push(l.code);
      }
    }
  }
  const out = { count: products.size, leafNames, products: [...products.values()] };
  writeJson(path.join(RAW, 'index', 'products.json'), out);
  console.log(`唯一商品 ${products.size} 个 → raw/index/products.json`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
