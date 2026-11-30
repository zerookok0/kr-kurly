/**
 * GET /api/suggest?keyword= —— 商品名自动补全（最多 10 条）
 */
import { loadRows, norm, nameOf } from './_index.js';

const json = (body) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
  });

export async function onRequestGet(context) {
  const { request, env } = context;
  const keyword = (new URL(request.url).searchParams.get('keyword') || '').trim();
  if (!keyword) return json({ suggestions: [] });
  let rows;
  try {
    rows = await loadRows(env, request);
  } catch {
    return json({ suggestions: [] });
  }
  const q = norm(keyword);
  const out = [];
  const seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    const name = nameOf(rows[i]);
    if (!name || seen.has(name)) continue;
    if (norm(name).indexOf(q) >= 0) {
      seen.add(name);
      out.push(name);
      if (out.length >= 10) break;
    }
  }
  return json({ suggestions: out });
}
