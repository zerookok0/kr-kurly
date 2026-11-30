/**
 * 搜索索引分片加载（8 片 TSV，边缘缓存）
 * 行格式：no \t name \t sale \t list \t rate \t review \t img \t cat
 */
const SHARDS = 8;
let cache = { rows: null, at: 0 };
const TTL = 5 * 60 * 1000;

export async function loadRows(env, request) {
  if (cache.rows && Date.now() - cache.at < TTL) return cache.rows;
  const base = new URL(request.url).origin;
  const parts = await Promise.all(
    Array.from({ length: SHARDS }, (_, i) =>
      env.ASSETS.fetch(new URL(`/data/search/${i}.tsv`, base))
        .then((r) => (r.ok ? r.text() : ''))
        .catch(() => ''),
    ),
  );
  const rows = parts.join('\n').split('\n').filter(Boolean);
  cache = { rows, at: Date.now() };
  return rows;
}

export function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function toCard(line) {
  const [no, name, sale, list, rate, review, img, cat] = line.split('\t');
  const rv = Number(review) || 0;
  return {
    no: Number(no),
    name,
    img,
    sale: Number(sale),
    list: Number(list),
    rate: Number(rate) || 0,
    multi: false,
    review: rv >= 1000 ? '9,999+' : String(rv || ''),
    reviewNum: rv,
    soldout: false,
    lowStock: false,
    stickers: [],
    coupon: '',
    deliveryType: 'DAWN',
    cats: cat ? [cat] : [],
  };
}

export function nameOf(line) {
  const t1 = line.indexOf('\t');
  return line.slice(t1 + 1, line.indexOf('\t', t1 + 1));
}
