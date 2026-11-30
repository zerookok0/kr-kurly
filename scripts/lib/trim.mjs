/**
 * Kurly 商品详情裁剪：把 30–68 KB 的 SSR 负载压到 ~3–6 KB 的结构化记录。
 * 渲染端（product.js）按 blocks 还原详情页，样式由站点 CSS 提供。
 */

const CDN = 'https://product-image.kurly.com/';

/** 去掉富文本里 KTX 编辑器注入的内联样式/类名，保留语义标签 */
export function cleanHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/\sstyle="[^"]*"/gi, '')
    .replace(/\sdata-ktx-color="[^"]*"/gi, '')
    .replace(/\sclass="ktx-[^"]*"/gi, '')
    .replace(/\sdata-ktx-[a-z-]+="[^"]*"/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBlocks(pd) {
  try {
    const raw = pd?.contentDescription?.description?.description;
    if (!raw) return [];
    const obj = JSON.parse(raw);
    return obj.blocks || [];
  } catch {
    return [];
  }
}

function trimBlocks(blocks) {
  const out = [];
  for (const b of blocks || []) {
    if (b.isExposure === false) continue;
    const mods = [];
    for (const m of b.modules || []) {
      if (m.isExposure === false) continue;
      const t = m.type;
      if (t === 'IMAGE') {
        const src = m.data?.pc?.src || m.data?.mobile?.src || '';
        if (!src) continue;
        mods.push({ t: 'img', src, alt: m.data?.pc?.alt || '' });
      } else if (t === 'TEXT' || t === 'TITLE_1' || t === 'TITLE_2' || t === 'TITLE_3' || t === 'TITLE_4' || t === 'TITLE3_TEXT') {
        const html = cleanHtml(typeof m.data === 'string' ? m.data : '');
        if (!html) continue;
        mods.push({ t: 'html', html, style: t, align: m.format?.align || 'left', color: m.format?.color || null });
      } else if (t === 'CHECK_POINT_LIST') {
        const items = (m.data || []).map((x) => cleanHtml(typeof x === 'string' ? x : x?.data || '')).filter(Boolean);
        if (items.length) mods.push({ t: 'check', items });
      } else if (t === 'IMAGE_TITLE3_TEXT') {
        const html = cleanHtml(m.data?.text || m.data?.description || '');
        const img = m.data?.image?.pc?.src || m.data?.image?.src || '';
        if (html || img) mods.push({ t: 'imgtext', img, html, title: cleanHtml(m.data?.title || '') });
      } else if (t === 'REVIEW_LIST') {
        mods.push({ t: 'reviewList', items: (m.data || []).map((r) => ({ title: cleanHtml(r.title?.data || ''), html: cleanHtml(r.data?.data || '') })) });
      }
    }
    if (mods.length) out.push({ type: b.type, modules: mods });
  }
  return out;
}

function trimNotices(list) {
  return (list || []).map((n) => ({
    no: n.dealProductNo || null,
    name: n.dealProductName || '',
    items: (n.notices || []).map((i) => [i.title, i.description]),
  }));
}

function trimVariants(list) {
  return (list || []).map((d) => ({
    no: d.no,
    name: d.name,
    price: d.basePrice,
    sale: d.discountedPrice,
    rate: d.discountRate,
    soldout: !!d.isSoldOut,
    unitPrice: d.unitPriceText || '',
    maxEa: d.maxEa,
    minEa: d.minEa,
  }));
}

function trimReviews(list) {
  return (list || []).map((r) => ({
    id: r.no || r.id,
    author: r.ownerName || r.author || '',
    grade: r.ownerGrade || '',
    body: String(r.contents || '').replace(/\r/g, '').trim(),
    date: (r.registeredAt || '').slice(0, 10),
    like: r.likeCount || 0,
    images: (r.images || []).map((i) => i.reviewSquareSmallUrl || i.image).filter(Boolean),
    product: r.contentsProductName || '',
    type: r.type || '',
  }));
}

export function trimProduct(pageProps) {
  const p = pageProps.product || {};
  const cd = p.productDetail?.contentDescription || {};
  const blocks = trimBlocks(parseBlocks(p.productDetail));
  const images = [];
  const pushImg = (u) => {
    if (u && !images.includes(u)) images.push(u);
  };
  pushImg(p.originalImageUrl);
  pushImg(p.mainImageUrl);
  for (const u of p.thumbnails?.productVerticalLargeUrls || []) pushImg(u);
  for (const u of p.thumbnails?.productHorizontalLargeUrls || []) pushImg(u);
  for (const u of cd.productImages || []) pushImg(typeof u === 'string' ? u : u?.image || u?.url);

  const rec = {
    no: p.no,
    name: p.name || '',
    short: p.shortDescription || '',
    images,
    blocks,
    notices: trimNotices(p.productNotice),
    headerNotices: (cd.headerNotices || []).map((x) => [x.title, x.description]),
    footerNotices: (cd.footerNotices || []).map((x) => [x.title, x.description]),
    noticesPlain: (cd.notices || []).map((x) => [x.title, x.description]),
    ewg: (cd.ewgInfos || []).map((x) => [x.title, x.description]),
    brand: cd.brand ? { name: cd.brand.name || '', image: cd.brand.image || '', code: cd.brand.code || null } : null,
    option: p.option || null,
    variants: trimVariants(p.dealProducts),
    origin: p.productOrigin || '',
    storage: p.storageTypes || [],
    allergy: p.allergy || '',
    seller: p.sellerName || '',
    sellerNotice: (p.sellerNotice || []).map((x) => [x.title, x.description]),
    afterSale: p.afterSaleServiceInfo || '',
    volume: p.volume || '',
    salesUnit: p.salesUnit || '',
    expiration: p.expirationDate || '',
    unitPrice: p.unitPriceText || '',
    delivery: (p.deliveryTypeInfos || []).map((d) => ({
      type: d.type,
      label: d.shortDescription || d.description || '',
      guide: d.guide || '',
      fee: d.deliveryFeeDescription || '',
    })),
    categories: p.categoryIds || [],
    reviewCount: p.reviewCount || 0,
    reviews: trimReviews(pageProps.reviews),
    maxEa: p.maxEa,
    minEa: p.minEa,
    soldout: !!p.isSoldOut,
    lowStock: !!p.isLowStock,
    multi: !!p.isMultiplePrice,
    basePrice: p.basePrice,
    retailPrice: p.retailPrice,
    salePrice: p.discountedPrice,
    rate: p.discountRate,
    stickers: (p.stickers_v2 || []).map((s) => ({
      name: s.name || '',
      text: (s.content?.contents || []).map((c) => c.text).join(' '),
      bg: s.content?.backgroundColorCode || '',
      fg: (s.content?.contents || [])[0]?.fontColorCode || '',
      type: s.sticker_type || s.type || '',
    })),
    tags: p.tags || [],
  };
  return rec;
}

export { CDN };
