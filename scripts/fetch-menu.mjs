/**
 * 抓取：首页骨架（95 section）、类目树、快捷菜单、进站弹窗、顶栏 banner、页脚条款链接。
 * 产物：raw/menu.json  raw/home/main.html  raw/home/sections/*.json  raw/home/meta.json
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  RAW, ensureDir, writeJson, readJson, getJson, getText, nextData, pool,
  API_HEADERS, BROWSER_HEADERS,
} from './lib/kurly.mjs';

const HOME = 'https://www.kurly.com/main';
const API = 'https://api.kurly.com';

async function main() {
  ensureDir(path.join(RAW, 'home', 'sections'));

  // ---------- 1. 首页 HTML ----------
  console.log('[1/5] 首页 HTML …');
  const html = await getText(HOME);
  fs.writeFileSync(path.join(RAW, 'home', 'main.html'), html);
  const nd = nextData(html);
  if (!nd) throw new Error('首页 __NEXT_DATA__ 未找到');
  const pp = nd.props.pageProps;
  const sections = (pp.panelSectionsData && pp.panelSectionsData.data) || [];
  console.log(`      95? 实际 section = ${sections.length}，buildId = ${nd.buildId}`);

  writeJson(path.join(RAW, 'home', 'meta.json'), {
    buildId: nd.buildId,
    panel: pp.panelSectionsData?.meta?.panel || null,
    device: pp.device || null,
    sectionCount: sections.length,
    sections: sections.map((s) => ({ id: s.id, design_type: s.design_type, url: s.url, position: s._position })),
    fetchedAt: new Date().toISOString(),
  });

  // ---------- 2. 类目树 / 快捷菜单 ----------
  console.log('[2/5] 类目树 + 快捷菜单 …');
  const groups = await getJson(`${API}/collection/v2/home/sites/market/category-groups`);
  writeJson(path.join(RAW, 'menu.json'), groups);

  // ---------- 3. 顶栏 banner ----------
  console.log('[3/5] 顶栏 banner …');
  try {
    const top = await getJson(
      `${API}/banner-cloud/da-banner/account?bannerAccount=TOP_BAR_BANNER_PC_LOGOUT`,
    );
    writeJson(path.join(RAW, 'home', 'top-banner.json'), top);
  } catch (e) {
    console.warn('      top banner 失败：', e.message);
  }

  // ---------- 4. 95 个 section 全量 ----------
  console.log(`[4/5] 抓取 ${sections.length} 个 section …`);
  const failures = await pool(
    sections,
    6,
    async (s) => {
      const file = path.join(RAW, 'home', 'sections', `${s.id}-${s.design_type}.json`);
      if (fs.existsSync(file)) return;
      const url = `${API}${s.url}?panel_code=market`;
      const j = await getJson(url);
      writeJson(file, j);
    },
    { label: 'sections' },
  );
  console.log(`      section 完成，失败 ${failures.length}`);

  // ---------- 5. 页脚链接 / 弹窗 / 其它 ----------
  console.log('[5/5] 页脚链接 + 弹窗素材 …');
  const anchors = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]{0,120}?)<\/a>/g)].map((m) => ({
    href: m[1],
    text: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
  }));
  const uniq = new Map();
  for (const a of anchors) {
    if (!a.href) continue;
    const key = a.href + '|' + a.text;
    if (!uniq.has(key)) uniq.set(key, a);
  }
  writeJson(path.join(RAW, 'home', 'anchors.json'), [...uniq.values()]);

  const popupImgs = [...new Set([...html.matchAll(/https:\/\/product-image\.kurly\.com\/main\/popup\/[^"'\\ )]+/g)].map((m) => m[0]))];
  writeJson(path.join(RAW, 'home', 'popup.json'), { images: popupImgs });

  const banners = [...new Set([...html.matchAll(/https:\/\/res\.kurly\.com[^\s"'<>)]+/g)].map((m) => m[0]))];
  writeJson(path.join(RAW, 'home', 'res-assets.json'), { assets: banners });

  const menu = readJson(path.join(RAW, 'menu.json'));
  const roots = (menu?.data?.main || []).length;
  const quick = (menu?.data?.quick || []).length;
  console.log(`\n完成：类目一级 ${roots} 个，快捷菜单 ${quick} 个，section ${sections.length} 个，弹窗图 ${popupImgs.length} 张`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
