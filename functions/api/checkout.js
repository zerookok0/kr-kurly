/**
 * POST /api/checkout（契约 §6.1）
 * 🔴 永远 HTTP 200 + JSON，绝不 302/303；order_number 必须原样回传；同号幂等。
 */
import { ensureOrder, won } from './_order.js';

const ok = (body, cookie) =>
  Response.json(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(cookie ? { 'Set-Cookie': cookie } : {}),
    },
  });

export async function onRequestPost(context) {
  const { request } = context;
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const server = ensureOrder(request);
  const orderNumber = String(body.order_number || server.number || '').trim();

  /* 🟡 防重放：Origin 同源校验（不做 CSRF token） */
  const origin = request.headers.get('Origin');
  const self = new URL(request.url).origin;
  if (origin && origin !== self) {
    return ok({ ok: false, error_code: 'bad_origin', message: '요청 출처가 올바르지 않습니다.' });
  }

  if (!orderNumber) {
    return ok({ ok: false, error_code: 'missing_order_number', message: '주문번호가 없습니다.' });
  }
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return ok({ ok: false, error_code: 'invalid_amount', message: '결제 금액이 올바르지 않습니다.' });
  }

  /* 幂等：同号重复提交返回同一结果（不生成新号） */
  return ok(
    {
      ok: true,
      order_number: orderNumber,
      amount,
      amount_text: won(amount),
      currency: body.currency || 'KRW',
      paid_at: new Date().toISOString(),
    },
    server.cookie,
  );
}

export async function onRequestGet() {
  return ok({ ok: false, error_code: 'method_not_allowed', message: 'POST 로 요청해주세요.' });
}
