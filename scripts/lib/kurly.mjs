/**
 * Kurly 抓取公共库：统一 UA / Referer、重试退避、并发池、断点续跑、缺口记录。
 * 只写本仓库目录（raw/ 与 data/），不碰其它路径。
 */
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const RAW = path.join(ROOT, 'raw');
export const DATA = path.join(ROOT, 'data');
export const REPORTS = path.join(ROOT, 'reports');

export const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const BROWSER_HEADERS = {
  'user-agent': UA,
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8',
  'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
};

export const API_HEADERS = {
  'user-agent': UA,
  accept: 'application/json, text/plain, */*',
  'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8',
  origin: 'https://www.kurly.com',
  referer: 'https://www.kurly.com/',
  'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'sec-fetch-dest': 'empty',
  'sec-fetch-mode': 'cors',
  'sec-fetch-site': 'same-site',
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

export function writeJson(file, obj) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(obj));
}

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

const gaps = [];
export function recordGap(item) {
  gaps.push({ ...item, at: new Date().toISOString() });
}
export function flushGaps(name = 'fetch-gaps') {
  if (!gaps.length) return;
  ensureDir(REPORTS);
  const file = path.join(REPORTS, `${name}.json`);
  const prev = readJson(file, []);
  fs.writeFileSync(file, JSON.stringify([...prev, ...gaps], null, 1));
  gaps.length = 0;
}

/** 单次请求，带 HTTP 状态返回 */
export async function request(url, { headers = API_HEADERS, method = 'GET', body, timeout = 30000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { method, headers, body, signal: ctrl.signal, redirect: 'follow' });
    const text = await res.text();
    return { status: res.status, text, headers: res.headers };
  } finally {
    clearTimeout(timer);
  }
}

/** 带重试的 JSON 请求：429/5xx/网络错误退避重试 */
export async function getJson(url, { headers = API_HEADERS, retries = 4, timeout = 30000 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const r = await request(url, { headers, timeout });
      if (r.status === 204 || (r.status === 200 && !r.text.trim())) return null;
      if (r.status === 200) {
        try {
          return JSON.parse(r.text);
        } catch (e) {
          lastErr = new Error('json parse: ' + e.message);
        }
      } else if (r.status === 404) {
        return { __status: 404 };
      } else {
        lastErr = new Error('HTTP ' + r.status);
      }
    } catch (e) {
      lastErr = e;
    }
    await sleep(400 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
  }
  throw lastErr || new Error('request failed: ' + url);
}

/** 带重试的文本请求 */
export async function getText(url, { headers = BROWSER_HEADERS, retries = 4, timeout = 40000 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const r = await request(url, { headers, timeout });
      if (r.status === 200) return r.text;
      if (r.status === 404) return null;
      lastErr = new Error('HTTP ' + r.status);
    } catch (e) {
      lastErr = e;
    }
    await sleep(400 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
  }
  throw lastErr || new Error('request failed: ' + url);
}

/** 并发池：items × worker，返回失败列表 */
export async function pool(items, concurrency, worker, { label = '', onProgress } = {}) {
  const queue = items.slice();
  const failures = [];
  let done = 0;
  const t0 = Date.now();
  async function run() {
    while (queue.length) {
      const item = queue.shift();
      try {
        await worker(item);
      } catch (e) {
        failures.push({ item, error: String(e && e.message ? e.message : e) });
        recordGap({ item, error: String(e && e.message ? e.message : e) });
      }
      done++;
      if (onProgress) onProgress(done, items.length, item);
      else if (label && done % 100 === 0) {
        const rate = done / ((Date.now() - t0) / 1000);
        console.log(`[${label}] ${done}/${items.length}  ${rate.toFixed(1)}/s  fail=${failures.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  if (label) console.log(`[${label}] done ${done}/${items.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s fail=${failures.length}`);
  return failures;
}

/** 从 HTML 里取 __NEXT_DATA__ */
export function nextData(html) {
  if (!html) return null;
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

export function buildId(html) {
  const d = nextData(html);
  return d && d.buildId ? d.buildId : null;
}
