/**
 * /panels/<fashion|living|beauty> → 200 直出对应面板页
 */
export async function onRequest(context) {
  const { env, request, params } = context;
  const seg = Array.isArray(params.path) ? params.path[0] : params.path;
  const map = { fashion: 'fashion.html', living: 'living.html', beauty: 'beauty.html' };
  const file = map[String(seg || '').toLowerCase()] || 'fashion.html';
  const res = await env.ASSETS.fetch(new URL('/' + file, request.url));
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
