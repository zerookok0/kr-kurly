/**
 * /collections/<slug> 与 /collections/<slug>/ → 200 直出 collection.html
 */
export async function onRequest(context) {
  const { env, request } = context;
  const res = await env.ASSETS.fetch(new URL('/collection.html', request.url));
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
