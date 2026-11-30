/**
 * 数据流水线：raw/** → public/data/**
 *   menu.json / home.json / meta.json
 *   lists/cat-<code>.json · lists/coll-<code>.json
 *   p/<bucket>.json.gz          商品详情分片（1024 桶）
 *   search.tsv                  검색 인덱스（no \t name \t ...）
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { RAW } from './lib/kurly.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUB = path.join(ROOT, 'public', 'data');
const BUCKETS = 1024;

function ensure(p) {
  fs.mkdirSync(p, { recursive: true });
}
function readJSON(f, fb = null) {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return fb;
  }
}
function writeJSON(f, obj) {
  ensure(path.dirname(f));
  fs.writeFileSync(f, JSON.stringify(obj));
}
function reviewNum(v) {
  if (typeof v === 'number') return v;
  var s = String(v || '').replace(/[^\d+]/g, '');
  if (s.indexOf('+') >= 0) return 9999;
  return Number(s) || 0;
}
function stickerList(p) {
  return (p.stickers_v2 || [])
    .map((s) => {
      const c = s.content || {};
      const texts = (c.contents || []).map((x) => x.text).filter(Boolean);
      return {
        text: texts.join(' '),
        bg: c.background_color_code || c.backgroundCode || '#5f0080',
        fg: (c.contents || [])[0]?.font_color_code || (c.contents || [])[0]?.fontColorCode || '#fff',
        type: s.sticker_type || s.type || '',
      };
    })
    .filter((s) => s.text);
}

function cardLite(p, cats, onlySet) {
  const stickers = stickerList(p);
  const coupon = stickers.filter((s) => s.type === 'COUPON').map((s) => s.text).join(' ');
  return {
    no: p.no,
    name: p.name,
    img: p.product_vertical_medium_url || p.list_image_url || '',
    sale: p.discounted_price != null ? p.discounted_price : p.sales_price,
    list: p.sales_price,
    rate: p.discount_rate || 0,
    multi: !!p.is_multiple_price,
    review: p.review_count || '',
    reviewNum: reviewNum(p.review_count),
    soldout: !!p.is_sold_out,
    lowStock: !!p.is_low_stock,
    stickers,
    coupon: coupon && coupon.length < 26 ? coupon : '',
    deliveryType: (p.delivery_type_infos && p.delivery_type_infos[0] && p.delivery_type_infos[0].type) || 'DAWN',
    only: !!(onlySet && onlySet.has(p.no)),
    cats: cats || [],
  };
}

/* KURLY_ONLY 只在详情里 → 由 buildShards 单趟收集（避免二次读 10 万文件） */
function emptyOnlySet() {
  return new Set();
}

/* ------------------------------ 1. menu ------------------------------ */
function buildMenu() {
  const raw = readJSON(path.join(RAW, 'menu.json'));
  if (!raw) throw new Error('缺 raw/menu.json');
  const roots = (raw.data?.main || [])
    .filter((r) => r.kind === 'product_category')
    .map((r) => ({
      code: String(r.code),
      name: r.name,
      icon: r.mobile_icon_v2_url || r.pc_icon_url || '',
      position: r.position || 0,
      children: (r.sub_category_groups || [])
        .filter((c) => c.kind === 'product_category')
        .map((c) => ({ code: String(c.code), name: c.name })),
    }))
    .sort((a, b) => a.position - b.position);
  const quick = (raw.data?.quick || []).map((q) => ({
    name: q.name,
    link: q.mobile_link || '',
    icon: q.mobile_icon_v2_url || q.pc_icon_url || '',
  }));
  writeJSON(path.join(PUB, 'menu.json'), { roots, quick });
  console.log(`menu.json  roots=${roots.length} quick=${quick.length}`);
  return roots;
}

/* ------------------------------ 2. home ------------------------------ */
function buildHome() {
  const dir = path.join(RAW, 'home', 'sections');
  const meta = readJSON(path.join(RAW, 'home', 'meta.json')) || { sections: [] };
  const out = [];
  for (const s of meta.sections) {
    const j = readJSON(path.join(dir, `${s.id}-${s.design_type}.json`));
    if (!j || !j.data || !j.data.data) continue;
    out.push({
      id: s.id,
      type: s.design_type,
      title: j.data.title || '',
      subtitle: j.data.subtitle || '',
      data: j.data.data,
    });
  }
  const popup = readJSON(path.join(RAW, 'home', 'popup.json')) || { images: [] };
  writeJSON(path.join(PUB, 'home.json'), { sections: out, popup });
  console.log(`home.json  sections=${out.length}`);
}

/* ------------------------------ 3. 商品索引 ------------------------------ */
function buildProducts() {
  const raw = readJSON(path.join(RAW, 'index', 'products.json'));
  if (!raw) throw new Error('缺 raw/index/products.json');
  const products = raw.products;
  const byNo = new Map();
  products.forEach((p) => byNo.set(p.no, p));
  console.log(`商品 ${products.length}`);
  return { products, byNo, leafNames: raw.leafNames || {} };
}

/* ------------------------------ 4. 카테고리 리스트 ------------------------------ */
function buildCategoryLists(roots, byNo, onlySet) {
  const outDir = path.join(PUB, 'lists');
  ensure(outDir);

  /* 1) 叶子：直接读 raw/lists/<code> */
  function readLeaf(code) {
    const dir = path.join(RAW, 'lists', code);
    if (!fs.existsSync(dir)) return [];
    const items = [];
    for (const f of fs.readdirSync(dir)) {
      const page = readJSON(path.join(dir, f));
      for (const p of page.data || []) items.push(cardLite(p, [code], onlySet));
    }
    return items;
  }

  /* 2) 后序遍历：父类目 = 子类目商品去重合并（原站父类目页展示整个子树） */
  const seen = new Set();
  let count = 0;
  function walk(node) {
    let items;
    if (!node.children || !node.children.length) {
      items = readLeaf(node.code);
    } else {
      items = [];
      const dedupe = new Set();
      for (const child of node.children) {
        for (const it of walk(child)) {
          if (dedupe.has(it.no)) continue;
          dedupe.add(it.no);
          items.push(it);
        }
      }
    }
    writeJSON(path.join(outDir, `cat-${node.code}.json`), {
      code: node.code,
      title: node.name,
      subtitle: '',
      total: items.length,
      children: node.children || [],
      items,
    });
    count++;
    return items;
  }
  roots.forEach((r) => walk(r));
  console.log(`lists/cat-*.json  ${count} 个（含父类目合并去重）`);
}

/* ------------------------------ 5. 컬렉션 리스트 ------------------------------ */
function collectionTitles() {
  const map = {};
  const dir = path.join(RAW, 'home', 'sections');
  if (!fs.existsSync(dir)) return map;
  for (const f of fs.readdirSync(dir)) {
    const j = readJSON(path.join(dir, f));
    if (!j || !j.data || !j.data.data) continue;
    const d = j.data.data;
    const t = j.data.title || '';
    if (d.collection_code) map[d.collection_code] = t || d.collection_code;
    (d.collections || []).forEach((c) => {
      if (c && c.code && !map[c.code]) map[c.code] = c.name || c.code;
    });
    (d.md_choices || []).forEach((c) => {
      if (c && c.code && !map[c.code]) map[c.code] = c.name || c.code;
    });
  }
  map['market-best'] = map['market-best'] || '베스트';
  map['market-sale'] = map['market-sale'] || '세일';
  map['market-new'] = map['market-new'] || '신상품';
  map['market-benefit'] = map['market-benefit'] || '특가/혜택';
  return map;
}

function buildCollectionLists(onlySet) {
  const dir = path.join(RAW, 'collections');
  if (!fs.existsSync(dir)) {
    console.log('collections 未抓取，跳过');
    return;
  }
  const titles = collectionTitles();
  const outDir = path.join(PUB, 'lists');
  ensure(outDir);
  let count = 0;
  for (const code of fs.readdirSync(dir)) {
    const files = fs.readdirSync(path.join(dir, code));
    const items = [];
    for (const f of files) {
      const page = readJSON(path.join(dir, code, f));
      for (const p of page.data || []) items.push(cardLite(p, [], onlySet));
    }
    if (!items.length) continue;
    writeJSON(path.join(outDir, `coll-${code}.json`), {
      code,
      title: titles[code] || code,
      subtitle: '',
      total: items.length,
      children: [],
      items,
    });
    count++;
  }
  console.log(`lists/coll-*.json  ${count} 个`);
}

/* ------------------------------ 6. 详情分片 ------------------------------ */
function buildShards(byNo) {
  const dir = path.join(PUB, 'p');
  ensure(dir);
  const buckets = new Map();
  const detailDir = path.join(RAW, 'detail');
  const onlySet = new Set();
  let found = 0;
  if (fs.existsSync(detailDir)) {
    for (const sub of fs.readdirSync(detailDir)) {
      const subDir = path.join(detailDir, sub);
      if (!fs.statSync(subDir).isDirectory()) continue;
      for (const f of fs.readdirSync(subDir)) {
        const no = Number(f.replace('.json', ''));
        if (!no) continue;
        const rec = readJSON(path.join(subDir, f));
        if (!rec) continue;
        if ((rec.tags || []).some((t) => t && (t.type === 'KURLY_ONLY' || t.name === 'Kurly Only'))) onlySet.add(rec.no);
        const b = no % BUCKETS;
        if (!buckets.has(b)) buckets.set(b, {});
        buckets.get(b)[no] = rec;
        found++;
      }
    }
  }
  let bytes = 0;
  for (const [b, obj] of buckets) {
    const buf = zlib.gzipSync(Buffer.from(JSON.stringify(obj)), { level: 9 });
    fs.writeFileSync(path.join(dir, `${b}.json.gz`), buf);
    bytes += buf.length;
  }
  console.log(`p/*.json.gz  ${buckets.size} 个分片，${found} 个商品，${(bytes / 1024 / 1024).toFixed(1)} MB`);
  console.log(`Kurly Only 标记：${onlySet.size} 个商品`);
  return { found, bytes, onlySet };
}

/* ------------------------------ 7. 搜索索引 ------------------------------ */
const SEARCH_SHARDS = 8;
function buildSearchIndex(products) {
  const buckets = Array.from({ length: SEARCH_SHARDS }, () => []);
  for (const p of products) {
    const name = String(p.name || '').replace(/[\t\n\r]/g, ' ').trim();
    if (!name) continue;
    const sale = p.discounted_price != null ? p.discounted_price : p.sales_price;
    const img = p.product_vertical_medium_url || p.list_image_url || '';
    const line = [p.no, name, sale, p.sales_price, p.discount_rate || 0, reviewNum(p.review_count), img, (p.codes || [])[0] || ''].join('\t');
    buckets[Number(p.no) % SEARCH_SHARDS].push(line);
  }
  const dir = path.join(PUB, 'search');
  ensure(dir);
  let total = 0;
  buckets.forEach((rows, i) => {
    const f = path.join(dir, `${i}.tsv`);
    fs.writeFileSync(f, rows.join('\n'));
    total += fs.statSync(f).size;
  });
  console.log(`search/*.tsv  ${SEARCH_SHARDS} 片，${(total / 1024 / 1024).toFixed(1)} MB`);
}

/* ------------------------------ 8. meta ------------------------------ */
function buildMeta(products, roots) {
  const leaves = [];
  const walk = (n) => {
    if (!n.children || !n.children.length) leaves.push({ code: n.code, name: n.name });
    else n.children.forEach(walk);
  };
  roots.forEach(walk);
  writeJSON(path.join(PUB, 'meta.json'), {
    totalProducts: products.length,
    totalRoots: roots.length,
    totalLeaves: leaves.length,
    leaves,
    currency: 'KRW',
    builtAt: new Date().toISOString(),
  });
  console.log(`meta.json  products=${products.length} leaves=${leaves.length}`);
}

/* ------------------------------ main ------------------------------ */
const t0 = Date.now();
const roots = buildMenu();
buildHome();
const { products } = buildProducts();
const shard = buildShards();
const onlySet = shard.onlySet || emptyOnlySet();
buildCategoryLists(roots, null, onlySet);
buildCollectionLists(onlySet);
buildSearchIndex(products);
buildMeta(products, roots);
console.log(`\n完成，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
