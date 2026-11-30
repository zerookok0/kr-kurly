/**
 * GET /api/search?keyword=&page=&sort=
 */
import { loadRows, norm, toCard, nameOf } from './_index.js';

const json = (body) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
  });

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const keyword = (url.searchParams.get('keyword') || '').trim();
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const sort = url.searchParams.get('sort') || '4';
  if (!keyword) return json({ items: [], total: 0, page, keyword });

  let rows;
  try {
    rows = await loadRows(env, request);
  } catch {
    return json({ items: [], total: 0, error: 'index_missing' });
  }

  const q = norm(keyword);
  const items = [];
  for (let i = 0; i < rows.length; i++) {
    const name = nameOf(rows[i]);
    if (name && norm(name).indexOf(q) >= 0) {
      items.push(toCard(rows[i]));
      if (items.length >= 600) break;
    }
  }

  if (sort === '2') items.sort((a, b) => a.sale - b.sale);
  else if (sort === '3') items.sort((a, b) => b.sale - a.sale);
  else if (sort === '1') items.sort((a, b) => b.reviewNum - a.reviewNum);
  else if (sort === '5') items.sort((a, b) => b.rate - a.rate);
  else if (sort === '0') items.sort((a, b) => b.no - a.no);

  const per = 96;
  return json({ items: items.slice((page - 1) * per, page * per), total: items.length, page, keyword });
}
