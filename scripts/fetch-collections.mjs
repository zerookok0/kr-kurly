/**
 * 抓取 컬렉션(기획전) 商品列表：首页 section 里出现的 collection_code + 导航默认 컬렉션。
 * 产物：raw/collections/<code>/p<page>.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { RAW, ensureDir, readJson, writeJson, getJson, pool } from './lib/kurly.mjs';

const API = 'https://api.kurly.com';
const PER = 96;
const CONCURRENCY = Number(process.env.CONCURRENCY || 8);

function collectCodes() {
  const codes = new Set(['market-best', 'market-sale', 'market-new', 'market-benefit']);
  const dir = path.join(RAW, 'home', 'sections');
  for (const f of fs.readdirSync(dir)) {
    const j = readJson(path.join(dir, f));
    if (!j || !j.data || !j.data.data) continue;
    const d = j.data.data;
    if (d.collection_code) codes.add(d.collection_code);
    for (const key of ['collections', 'md_choices']) {
      (d[key] || []).forEach((c) => {
        if (c && c.code) codes.add(c.code);
      });
    }
  }
  return [...codes].filter(Boolean);
}

async function totalOf(code) {
  const j = await getJson(
    `${API}/collection/v2/home/sites/market/product-collections/${code}/products?sort_type=4&page=1&per_page=1&filters=`,
    { retries: 1 },
  );
  if (j && j.__status === 404) return -1;
  return j?.meta?.pagination?.total ?? 0;
}

async function main() {
  const codes = collectCodes();
  console.log(`컬렉션 ${codes.length}개`);

  const totalsFile = path.join(RAW, 'index', 'collection-totals.json');
  let totals = readJson(totalsFile, null);
  if (!totals) {
    totals = {};
    await pool(
      codes,
      8,
      async (code) => {
        try {
          totals[code] = await totalOf(code);
        } catch {
          totals[code] = -1;
        }
      },
      { label: 'coll-totals' },
    );
    writeJson(totalsFile, totals);
  }

  const tasks = [];
  for (const code of codes) {
    const total = totals[code];
    if (!total || total < 0) continue;
    const pages = Math.min(20, Math.max(1, Math.ceil(total / PER)));
    for (let p = 1; p <= pages; p++) tasks.push({ code, page: p });
  }
  console.log(`分页任务 ${tasks.length}`);

  await pool(
    tasks,
    CONCURRENCY,
    async (t) => {
      const file = path.join(RAW, 'collections', t.code, `p${t.page}.json`);
      if (fs.existsSync(file)) return;
      const j = await getJson(
        `${API}/collection/v2/home/sites/market/product-collections/${t.code}/products?sort_type=4&page=${t.page}&per_page=${PER}&filters=`,
      );
      if (!j || !Array.isArray(j.data)) throw new Error('bad payload ' + t.code);
      writeJson(file, { code: t.code, page: t.page, total: j.meta?.pagination?.total ?? 0, data: j.data });
    },
    { label: 'collections' },
  );

  console.log('완료');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
