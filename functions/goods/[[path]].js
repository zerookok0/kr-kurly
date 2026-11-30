/**
 * /goods/<no> → 200 直出 product.html 外壳（不跳转，客户端按路径取数）
 */
export async function onRequest(context) {
  const { env, request } = context;
  const res = await env.ASSETS.fetch(new URL('/product.html', request.url));
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
  });
}
