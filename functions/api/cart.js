/**
 * /api/cart —— 契约 §5.2
 *
 * 站点购物车在 localStorage，服务端本不知情；但 connector（/bp）会在拿不到
 * __BP_CART__ 时兜底 GET 这个接口，并把返回值回写到 #bp-total。
 * 因此 GET 必须返回**真实**购物车，否则会把页面金额覆写成 0。
 *
 * 实现：结账页 boot 时 POST 一次购物车快照 → 存进 SameSite=Lax cookie →
 *       GET 直接回读。结构与 __BP_CART__ 完全一致。
 */
import { ensureOrder } from './_order.js';

const CART_COOKIE = 'kurly_cart';
const MAX_AGE = 60 * 60 * 6;

function readCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  const parts = raw.split(';');
  for (let i = 0; i < parts.length; i++) {
    const idx = parts[i].indexOf('=');
    if (idx < 0) continue;
    if (parts[i].slice(0, idx).trim() === name) {
      try {
        return JSON.parse(decodeURIComponent(parts[i].slice(idx + 1).trim()));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function compact(payload) {
  const items = Array.isArray(payload.items) ? payload.items : [];
  return {
    order_number: String(payload.order_number || ''),
    currency: String(payload.currency || 'KRW'),
    total: Math.round(Number(payload.total) || 0),
    total_amount: String(payload.total_amount || ''),
    locale: String(payload.locale || 'ko'),
    items: items.slice(0, 40).map((it) => ({
      name: String(it.name || '').slice(0, 60),
      qty: Math.max(1, Math.round(Number(it.qty) || 1)),
      price: Math.round(Number(it.price) || 0),
      no: it.no || null,
    })),
  };
}

function emptyCart(orderNumber) {
  return {
    order_number: orderNumber || '',
    currency: 'KRW',
    total: 0,
    total_amount: '0원',
    items: [],
    locale: 'ko',
  };
}

function json(body, extraHeaders) {
  return Response.json(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

export async function onRequestGet(context) {
  const { request } = context;
  const order = ensureOrder(request);
  const saved = readCookie(request, CART_COOKIE);
  let body = saved ? compact(saved) : null;

  if (!body) {
    /* 无快照时的降级：允许调用方用 ?total= 显式声明合计（connector 不带参 → 返回空车） */
    const url = new URL(request.url);
    const total = Math.round(Number(url.searchParams.get('total') || 0));
    body = emptyCart(order.number);
    if (total > 0) {
      body.total = total;
      body.total_amount = total.toLocaleString('ko-KR') + '원';
    }
  }
  if (!body.order_number) body.order_number = order.number;
  return json(body, { 'Set-Cookie': order.cookie });
}

export async function onRequestPost(context) {
  const { request } = context;
  const order = ensureOrder(request);
  let payload = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }
  const body = compact(payload);
  if (!body.order_number) body.order_number = order.number;
  const value = encodeURIComponent(JSON.stringify(body));
  return json(body, {
    'Set-Cookie': `${CART_COOKIE}=${value}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`,
  });
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'POST') return onRequestPost(context);
  return json(emptyCart(''));
}
