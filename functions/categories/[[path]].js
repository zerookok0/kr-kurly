/**
 * /categories/<code> 与 /categories/<code>/ → 200 直出 category.html
 */
export async function onRequest(context) {
  const { env, request } = context;
  const res = await env.ASSETS.fetch(new URL('/category.html', request.url));
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
