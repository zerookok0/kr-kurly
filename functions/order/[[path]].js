/**
 * /order/<order_number> → 200 直出成功页（契约 R3：URL 不变，不 302/303）
 */
export async function onRequest(context) {
  const { env, request } = context;
  const res = await env.ASSETS.fetch(new URL('/order.html', request.url));
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
