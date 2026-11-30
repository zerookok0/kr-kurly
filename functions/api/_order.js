/**
 * 订单号工具（契约 §6.1：单号由站点生成，提交后不换号；同号幂等）
 */
const COOKIE = 'kurly_order';
const MAX_AGE = 60 * 60 * 24;

export function parseCookies(request) {
  const raw = request.headers.get('Cookie') || '';
  const out = {};
  raw.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i < 0) return;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

export function newOrderNumber() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ORD-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${rnd}`;
}

export function ensureOrder(request) {
  const cookies = parseCookies(request);
  const existing = cookies[COOKIE];
  const number = existing || newOrderNumber();
  return {
    number,
    cookie: `${COOKIE}=${encodeURIComponent(number)}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`,
  };
}

export function won(n) {
  const v = Math.round(Number(n) || 0);
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
}
