/**
 * 抓取商品详情（含前 10 条真实评价）：每次 1 个 SSR 请求。
 * 产物：raw/detail/<no % 256>/<no>.json（已裁剪）
 * 支持断点续跑；--limit N 抽样；--sample 只跑 60 个并打印体积统计。
 */
import fs from 'node:fs';
import path from 'node:path';
import { RAW, ensureDir, readJson, writeJson, getJson, pool, flushGaps, sleep } from './lib/kurly.mjs';
import { trimProduct } from './lib/trim.mjs';

const CONCURRENCY = Number(process.env.CONCURRENCY || 16);
const args = process.argv.slice(2);
const limitArg = args.indexOf('--limit');
const LIMIT = limitArg >= 0 ? Number(args[limitArg + 1]) : 0;
const SAMPLE = args.includes('--sample');
const FORCE = args.includes('--force');
const MISSING = args.includes('--missing'); /* 只补抓 trim<2 的旧记录 */

function detailPath(no) {
  return path.join(RAW, 'detail', String(no % 256), `${no}.json`);
}

async function fetchDetail(no, buildId) {
  const urls = [
    `https://www.kurly.com/_next/data/${buildId}/goods/${no}.json?goodsNo=${no}`,
    `https://www.kurly.com/goods/${no}`,
  ];
  let lastErr;
  for (const url of urls) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const j = await getJson(url, {
          headers: {
            'user-agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            accept: 'application/json, text/plain, */*',
            referer: 'https://www.kurly.com/',
            'x-nextjs-data': '1',
          },
        });
        const pp = j?.pageProps || j?.props?.pageProps;
        if (pp?.product) return pp;
        lastErr = new Error('no product in payload');
      } catch (e) {
        lastErr = e;
      }
      await sleep(300 + attempt * 500);
    }
  }
  throw lastErr || new Error('detail failed ' + no);
}

async function main() {
  const index = readJson(path.join(RAW, 'index', 'products.json'));
  if (!index) throw new Error('先跑 fetch-lists.mjs（缺 raw/index/products.json）');
  const meta = readJson(path.join(RAW, 'home', 'meta.json'));
  const buildId = meta?.buildId;
  if (!buildId) throw new Error('缺 buildId');

  let nos = index.products.map((p) => p.no);
  if (SAMPLE) nos = nos.slice(0, 60);
  if (LIMIT) nos = nos.slice(0, LIMIT);

  let todo = FORCE ? nos : nos.filter((no) => !fs.existsSync(detailPath(no)));
  if (MISSING) {
    todo = nos.filter((no) => {
      const f = detailPath(no);
      if (!fs.existsSync(f)) return true;
      try {
        const rec = JSON.parse(fs.readFileSync(f, 'utf8'));
        return !rec || rec.trim !== 2;
      } catch (e) {
        return true;
      }
    });
  }
  console.log(`商品 ${nos.length}，待抓 ${todo.length}（并发 ${CONCURRENCY}）`);

  let bytes = 0;
  let count = 0;
  await pool(
    todo,
    CONCURRENCY,
    async (no) => {
      const pp = await fetchDetail(no, buildId);
      const rec = trimProduct(pp);
      const file = detailPath(no);
      ensureDir(path.dirname(file));
      const s = JSON.stringify(rec);
      fs.writeFileSync(file, s);
      bytes += s.length;
      count++;
    },
    { label: 'detail' },
  );
  flushGaps('detail-gaps');

  if (count) {
    console.log(`平均 ${(bytes / count / 1024).toFixed(2)} KB/商品，总计 ${(bytes / 1024 / 1024).toFixed(1)} MB`);
    console.log(`按此推算 ${index.products.length} 个 ≈ ${((bytes / count) * index.products.length / 1024 / 1024 / 1024).toFixed(2)} GB（原始 JSON）`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
