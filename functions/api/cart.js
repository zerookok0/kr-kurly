/**
 * GET /api/cart —— 返回与 __BP_CART__ 完全一致的结构（契约 §5.2）
 * 单号由服务端 cookie 维持，保证 /api/checkout 回包与页面单号一致。
 */
import { readOrder, ensureOrder } from './_order.js';

export async function onRequestGet(context) {
  const { request } = context;
  const order = ensureOrder(request);
  const url = new URL(request.url);
  const total = Number(url.searchParams.get('total') || 0);

  return Response.json(
    {
      order_number: order.number,
      currency: 'KRW',
      total,
      total_amount: total ? total.toLocaleString('ko-KR') + '원' : '0원',
      items: [],
      locale: 'ko',
    },
    { headers: { 'Set-Cookie': order.cookie, 'Cache-Control': 'no-store' } },
  );
}

export async function onRequest(context) {
  if (context.request.method === 'GET') return onRequestGet(context);
  return Response.json({ ok: false, error_code: 'method_not_allowed' }, { status: 200 });
}
