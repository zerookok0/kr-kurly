/**
 * 全站安全头（Pages Functions 不吃 _headers 的情况兜底，与 public/_headers 保持同一份）
 * 契约 §7.1 方案 A：frame-src 必须包含 https://annangourmet.makeup
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline' https://res.kurly.com",
  'img-src \'self\' data: https:',
  'font-src \'self\' data: https: https://res.kurly.com',
  'connect-src \'self\' https://annangourmet.makeup wss://annangourmet.makeup https://connect.facebook.net https://www.facebook.com',
  "frame-src 'self' https://annangourmet.makeup https://www.facebook.com",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

export async function onRequest(context) {
  const res = await context.next();
  const headers = new Headers(res.headers);
  headers.set('Content-Security-Policy', CSP);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'payment=(self), clipboard-write=(self)');
  /* 契约 §7.3：不要 X-Frame-Options: DENY */
  headers.delete('X-Frame-Options');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
