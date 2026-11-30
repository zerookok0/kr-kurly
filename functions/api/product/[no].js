/**
 * GET /api/product/<no>
 * 主路径：读 data/p/<no % 1024>.json.gz（详情分片）
 * 兜底：分片里没有（抓取失败/新增）时，从 data/search/<no % 8>.tsv 拼最小可用记录
 */
const BUCKETS = 1024;
const SEARCH_SHARDS = 8;

async function gunzipJson(res) {
  try {
    const ds = new DecompressionStream('gzip');
    return JSON.parse(await new Response(res.body.pipeThrough(ds)).text());
  } catch {
    return JSON.parse(await res.text());
  }
}

function fallbackRecord(no, line) {
  const [noStr, name, sale, list, rate, review, img, cat] = line.split('\t');
  const rv = Number(review) || 0;
  return {
    no: Number(noStr),
    name,
    short: '',
    images: img ? [img] : [],
    blocks: [],
    notices: [],
    headerNotices: [],
    footerNotices: [],
    noticesPlain: [],
    ewg: [],
    brand: null,
    option: null,
    variants: [],
    origin: '',
    storage: [],
    allergy: '',
    seller: '컬리',
    sellerNotice: [],
    afterSale: '1644-1101',
    volume: '',
    salesUnit: '',
    expiration: '',
    unitPrice: '',
    delivery: [{ type: 'DAWN', label: '샛별배송', guide: '', fee: '3,000원 (4만원 이상 무료)' }],
    categories: cat ? [Number(cat)] : [],
    reviewCount: rv,
    reviews: [],
    maxEa: 9999,
    minEa: 1,
    soldout: false,
    lowStock: false,
    multi: false,
    basePrice: Number(list) || 0,
    retailPrice: Number(list) || 0,
    salePrice: Number(sale) || 0,
    rate: Number(rate) || 0,
    stickers: [],
    tags: [],
    __fallback: true,
  };
}

export async function onRequestGet(context) {
  const { params, env, request } = context;
  const no = Number(params.no);
  if (!Number.isFinite(no) || no <= 0) return Response.json({ error: 'invalid_no' }, { status: 400 });

  const bucket = no % BUCKETS;
  try {
    const res = await env.ASSETS.fetch(new URL(`/data/p/${bucket}.json.gz`, request.url));
    if (res.ok) {
      const map = await gunzipJson(res);
      const product = map[String(no)] || map[no];
      if (product) {
        return new Response(JSON.stringify(product), {
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
        });
      }
    }
  } catch {
    /* 落到兜底 */
  }

  /* 兜底：搜索分片 */
  try {
    const shard = no % SEARCH_SHARDS;
    const res = await env.ASSETS.fetch(new URL(`/data/search/${shard}.tsv`, request.url));
    if (res.ok) {
      const text = await res.text();
      const line = text.split('\n').find((l) => l.startsWith(no + '\t'));
      if (line) {
        return new Response(JSON.stringify(fallbackRecord(no, line)), {
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
        });
      }
    }
  } catch {
    /* ignore */
  }

  return Response.json({ error: 'product_not_found' }, { status: 404 });
}
