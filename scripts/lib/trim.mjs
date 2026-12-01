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
  /* CHECK_POINT 的 titleType → 原站展示文案 */
  const CP_TITLES = {
    PRODUCTION_DISTRIBUTION_PROCESS: '생산 유통 과정',
    USAGE: '활용법',
    BRAND_WINNING: '브랜드 생산자',
    STORAGE: '보관 방법',
    PACKAGING: '포장',
    ORIGIN: '원산지',
  };
  for (const b of blocks || []) {
    /* 原站会渲染 PICK/CHECK_POINT/TIP（即便 block.isExposure=false），只丢 REVIEW 模板 */
    if (b.type === 'REVIEW') continue;
    const mods = [];
    for (const m of b.modules || []) {
      if (m.isExposure === false && m.type !== 'IMAGE_TITLE3_TEXT' && m.type !== 'TITLE3_TEXT') continue;
      const t = m.type;
      if (t === 'IMAGE') {
        const src = m.data?.pc?.src || m.data?.mobile?.src || '';
        if (!src) continue;
        mods.push({ t: 'img', src, alt: m.data?.pc?.alt || '' });
      } else if (t === 'TEXT' || t === 'TITLE_1' || t === 'TITLE_2' || t === 'TITLE_3' || t === 'TITLE_4') {
        const html = cleanHtml(typeof m.data === 'string' ? m.data : '');
        if (!html) continue;
        mods.push({ t: 'html', html, style: t, align: m.format?.align || 'left', color: m.format?.color || null });
      } else if (t === 'CHECK_POINT_LIST') {
        const items = (m.items || []).map((it) => ({
          title: it.customTitleText ? cleanHtml(it.customTitleText) : CP_TITLES[it.titleType] || 'Check Point',
          html: cleanHtml(it.main?.data || ''),
        })).filter((x) => x.html);
        if (items.length) mods.push({ t: 'check', items });
      } else if (t === 'IMAGE_TITLE3_TEXT') {
        const d = m.data || {};
        mods.push({
          t: 'pick',
          img: d.image?.data?.pc?.src || d.image?.data?.mobile?.src || '',
          title: cleanHtml(d.title?.data || ''),
          html: cleanHtml(d.text?.data || ''),
          variant: m.variant || 'COLUMN',
        });
      } else if (t === 'TITLE3_TEXT') {
        const d = m.data || {};
        mods.push({ t: 'tip', title: cleanHtml(d.title?.data || ''), html: cleanHtml(d.text?.data || '') });
      } else if (t === 'REVIEW_LIST') {
        /* 占位模板，跳过 */
      }
    }
    if (mods.length) out.push({ type: b.type, modules: mods });
  }
  /* 占位模板过滤 + 同标题块去重（原站同一 section 可能下发多份草稿） */
  const cleaned = out.filter((b) => {
    const content = b.modules.filter((m) => m.t !== 'html' || m.style !== 'TITLE_2');
    if (!content.length) return false;
    return !b.modules.some((m) => /텍스트를 입력하세요|타이틀[34]/.test(m.html || m.title || ''));
  });
  const byKey = new Map();
  const result = [];
  for (const b of cleaned) {
    if (b.type !== 'PICK' && b.type !== 'CHECK_POINT' && b.type !== 'TIP') {
      result.push(b);
      continue;
    }
    const key = b.type;
    const weight = b.modules.length + b.modules.filter((m) => m.img).length * 3;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { b, weight });
      result.push(b);
    } else if (weight > prev.weight) {
      const idx = result.indexOf(prev.b);
      if (idx >= 0) result[idx] = b;
      byKey.set(key, { b, weight });
    }
  }
  return result;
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
    trim: 2,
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
