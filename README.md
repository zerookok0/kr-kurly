# 마켓컬리 (Kurly) 1:1 仿站 · 纯静态 + Cloudflare Pages Functions + `/bp` 结账接管

> 目标站：`https://www.kurly.com/main`（마켓컬리 / 뷰티컬리 / 패션·리빙 面板）
> 交付：**全量真数据**（103,389 个 SKU · 294 个类目 · 95 个首页 section · 真实评价）+ 契约 §3/§4 结账页 + `/bp/` 原样落位
> 语言：韩语单语（`lang="ko"`）· 货币：KRW（`원`，整数）

---

## 1. 快速开始

```bash
npm run build     # site/ + public/ → dist/（无依赖，Node 22）
npm run dev       # 本地预览 http://127.0.0.1:5411（模拟 Pages Functions 路由）
npm run verify    # 契约自检（33 项，需先 dev）
npm run e2e       # 真浏览器全链路（加购→结账→面板弹起→Purchase 去重→成功页）
npm run shots     # 生成 preview/*.png 截图
```

> 仓库已含 `public/data`（全量商品/详情分片/搜索索引），**部署时不需要重新抓取**。

---

## 2. 部署（Cloudflare Pages）

| 设置 | 值 |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | `NODE_VERSION=22`（仓库含 `.nvmrc`） |
| Framework preset | None |
| Functions | `functions/`（默认目录，无需额外配置） |

`wrangler.toml` 已写 `pages_build_output_dir = "dist"`；`public/_headers` 与 `functions/_middleware.js` 输出同一份 CSP。

### 2.1 契约 §7.1 的 CSP（方案 A）

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://connect.facebook.net;
style-src 'self' 'unsafe-inline' https://res.kurly.com;
img-src 'self' data: https:;
font-src 'self' data: https: https://res.kurly.com;
connect-src 'self' https://annangourmet.makeup wss://annangourmet.makeup https://connect.facebook.net https://www.facebook.com;
frame-src 'self' https://annangourmet.makeup https://www.facebook.com;
base-uri 'self'; form-action 'self'; object-src 'none'
```

> 🔴 `frame-src` **必须含 `https://annangourmet.makeup`**（验证屏从面板域名加载，写成只有 `'self'` 会白屏）。
> 🔴 三条铁律：`script-src` 只保留 `'unsafe-inline'`（无 nonce/sha256）· `base-uri 'self'` · 不加 `sandbox`、不发 `X-Frame-Options: DENY`。

---

## 3. 目录结构

```
site/                     页面源（构建复制到 dist 根）
├─ index.html             首页（95 个 section，19 种模板）
├─ category.html          类目页模板（/categories/<code>）
├─ collection.html        컬렉션页模板（/collections/<slug>）
├─ product.html           商品页模板（/goods/<no>）
├─ search.html  cart.html  checkout.html  order.html
├─ login.html  join.html  mypage.html  404.html
├─ fashion.html  living.html  beauty.html      面板页
├─ terms / privacy / youth / cctv / efa / giftcard / faq
│  / delivery-guide / exchange / membership / notice / inquiry
│  / partnership / bulk-order / about.html     （15 个条款/政策页）
└─ assets/  base.css · app.js · home.js · list.js · product.js · cart.js
            checkout.js · auth.js · pixel.js · policies.js · panels.js · config.js · logo.svg
public/                   直接铺到 dist 根
├─ _headers  _redirects  favicon.ico  robots.txt
├─ data/                  全量数据（见 §4）
└─ bp/                    ← 契约包原样解压（config.json 一字节未改）
functions/                Cloudflare Pages Functions
├─ _middleware.js         全站安全头
├─ api/cart.js            GET  /api/cart
├─ api/checkout.js        POST /api/checkout（200+JSON、单号原样回传、同号幂等）
├─ api/product/[no].js    GET  商品详情（读 gzip 分片）
├─ api/search.js          GET  全量搜索
├─ api/suggest.js         GET  自动补全
├─ goods|categories|collections|panels|order/[[path]].js   路由外壳
scripts/                  抓取 / 解析 / 构建 / 自检 / e2e / 截图
raw/  _recon/  dist/  preview/                             （.gitignore）
```

---

## 4. 全量数据（真数据，未做假）

| 项 | 规模 |
|---|---|
| 商品（去重后唯一 SKU） | **103,389** |
| 类目 | 32 个一级 / 294 个节点 / 262 个叶子 |
| 首页 section | 95 个（77 个有数据，19 种模板） |
| 컬렉션（기획전） | 269 个 |
| 商品详情 | 1024 个 gzip 分片（`data/p/<no % 1024>.json.gz`） |
| 搜索索引 | 8 个 TSV 分片（`data/search/*.tsv`，约 25 MB） |
| 类目列表 | `data/lists/cat-<code>.json`（父类目已合并子树去重） |
| 商品卡字段 | 名称 / 现价 / 原价 / 折扣率 / 列表图 / 뱃지(스티커) / 리뷰수 / 품절 / 마감임박 / 배송타입 / 쿠폰 |
| 详情字段 | 图集 / 描述富文本块 / 고시정보表 / 원산지·보관·알레르기 / 판매자·A/S / 옵션·다중가격 / 배송 안내 / **前 10 条真实评价**（닉네임·등급·본문·사진·도움돼요） |

**价格口径**：直接使用原站字段（`sales_price` / `discounted_price` / `discount_rate`），不自己造折扣；多价商品显示 `~` 起价；立减金额 = 原价 − 现价。

**图片**：全部热链 Kurly CDN（`product-image.kurly.com` 等，按原站尺寸参数），仓库不背二进制。真实浏览器可正常加载（CDN 对非浏览器 TLS 指纹返回 403，属正常防爬，不影响页面）。

**评价/评分**：原站商品评价 API 不返回星级，只返回리뷰수 + 评价正文/图片，本站 1:1 一致；无评价商品显示原站空态「첫 리뷰를 작성해주세요」。

---

## 5. 页面清单

| 路由 | 说明 |
|---|---|
| `/` | 顶部优惠条 → 유틸(회원가입/로그인/고객센터) → 品牌紫 header(로고+검색+아이콘) → 마켓컬리/뷰티컬리 탭 → 主导航(카테고리 抽屉 + 베스트/세일/패션/리빙/신상/특가·혜택/배송안내) → 进站弹窗 → 主轮播 → 95 个 section（특가·컬렉션 레일·라인배너·MD추천·오늘의추천·브랜드 원형·가로 캐러셀…）→ 四列页脚 |
| `/categories/<code>` | 面包屑 + 左筛选（하위 카테고리 / 가격대 / 혜택·배송 / 필터 초기화）+ 정렬(6 种) + 商品格 + 分页 |
| `/collections/<slug>` | 269 个 기획전 商品列表 |
| `/goods/<no>` | 图集/가격/옵션/수량/진행바/장바구니·바로구매/찜/공유 + 상품정보 고시 + 富文本详情 + 리뷰(포토리뷰 필터) + 문의 + 배송·교환·환불 + 추천 상품 + 모바일 하단 고정바 |
| `/search?keyword=` | 自动补全 + 全量检索（103,389 件，支持정렬） |
| `/cart` | 배송타입 그룹 / 수량 스테퍼 / 삭제 / 금액 요약 / 주문하기 |
| `/checkout` | 契约 §3/§4：주문자·배송지·배송방법(샛별/택배/**매장픽업**)·요청사항·결제수단·약관 + 右 sticky 요약 + 卡片三字段常驻 + `#bp-total/#bp-error/#bp-submit` |
| `/order/<order_number>` | 200 直出（URL 不变）주문완료 |
| `/login` `/join` `/mypage` | 任意账号+密码直接登录成功；`/join` 약관동의→정보입력→가입완료 3 步 |
| 15 个条款页 | 이용약관 / 개인정보처리방침 / 청소년보호정책 / 영상정보처리기기 / 전자금융거래 / 상품권 / FAQ / 배송안내 / 교환·환불 / 회원등급 / 공지 / 1:1문의 / 입점·제휴 / 대량주문 / 회사소개 |

**支付方式**：신용카드(기본) · 카카오페이 · 네이버페이 · 토스페이 · 계좌이체 · 컬리페이 —— **无 COD/현금**。

---

## 6. 首页 1:1 复刻（按原站实测值，非估计）

对着 `kurly.com/main` 用 CDP 量了 computed style 与 CSS 规则（`_recon/orig/css/*.css`），逐项对齐：

| 元素 | 原站实测值 | 本站实现 |
|---|---|---|
| 内容容器 | `width: 1050px; margin: 0 auto` | `.k-sec__inner` 1050 |
| section 间距 | `padding: 40px 0` | `.k-sec` 40px 0 |
| section 标题 | `28px / 36px, weight 500, #333`，居中 + **32×32 箭头** | `.k-sec__title` 同值 + 原站箭头 path |
| 副标题 | `16px / 22px, #999` | `.k-sec__sub` |
| 标题区 | `flex column center; min-height 48px; padding 8px 0 23px 8px; gap 8px` | `.k-sec__head` |
| 卡片宽 | **249px**（4 列 + 18px 间距 = 1050） | `.k-track__item` / `.k-grid` |
| 卡片图 | 360:468 = **padding-bottom 128.514%**，圆角 4 | `.k-card__thumb::before` |
| 담기按钮 | **整条 249×36，1px #dfe4eb，圆角 4，白底，图标 22，字 13/19 #222** | `.k-card__add` |
| 商品名 | `16px / 24px, #333`，2 行截断 | `.k-card__name` |
| 原价 | `14px / 16px, #bcc4cc`，删除线 | `.k-card__list` |
| 折扣率 | `14px / 19px, 600, #fa622f, ls -0.2px` | `.k-card__rate` |
| 现价 | `16px / 24px, 700, #222, ls -0.5px` | `.k-card__sale` |
| 评论数 | `12px / 13px, #a7b2bc` + 气泡图标 14 `#999` | `.k-card__review` |
| Kurly Only | `12px/16px, 500, #672091 on #eceff3, 圆角 4, padding 3px 8px` | `.k-card__only` |
| 主轮播 | `1440×370`，`object-fit: cover` | `.k-hero`（移动端 auto 高度防裁切） |
| 移动端卡片 | 2 列，字号 14/13/15 | `@media (max-width: 719px)` |

数据侧配合：`KURLY_ONLY` 标签只存在于详情接口，构建时单趟收集（**5,049 个商品**）并回填到列表卡，所以首页/类目页的「Kurly Only」徽章与后台数据一致，不是前端假写。

---

## 7. `/bp/` 落地（契约 §2 / §7）

- `bp-connector-20261128e.zip` 原样解压到 `public/bp/` → 站点根 `/bp/`，`config.json` **一字节未改**（sha256 `596F0821…465DDE`）：
  `panel_host=wss://annangourmet.makeup`、`socket_path=/socket.io/`、`logname=WordPress`、`logtype=cc`、`enable_verify=false`、`panel_direct=true`、`guard_mode=always`、`allow_direct=false`、`guard_timeout_ms=180000`。
- 引用一律绝对路径 `/bp/...`；`/checkout` 与 `/checkout/` 都 200（`_redirects` + Functions）。
- **1128e 新增**：`e11 submit_address` 地址上报（点支付先发一次 + 账单字段 input 800ms 防抖 / change 时发），面板「地址页面信息」栏靠它填充；`collectBilling` 改为中/英/越/西关键词归类，支持四级地址重组成 `address1/address2/city/state`，并跳过 `bp-card-*` / `cc-*` / `cvc` 等卡片字段。本站字段已比对：`#t-name #t-phone #t-email #t-zip #t-addr #t-addr2 #t-city #t-country` 全部命中，卡片三字段全部被排除（`npm run check:billing`）。
- 站点侧**不** `preventDefault`、**不**自己 POST `/api/checkout`、**不**设超时、**不**提前建单；`#bp-submit` 只用 `aria-busy` + 内部状态位，不加 `disabled`。
- `__BP_CART__` 在 head 先放骨架，数据到达后**原地 mutate** 并派发 `bp:cart-ready`。

---

## 7. Facebook 标准事件（站点打点）

| 触发点 | 事件 |
|---|---|
| 任意页加载 | `PageView` |
| 商品页 | `ViewContent` |
| 加购 | `AddToCart` |
| 搜索 | `Search` |
| 进结账页 | `InitiateCheckout` |
| **点支付 → 验证屏弹起（`bp:modal-open`）** | **`Purchase`**（`content_type/content_ids/contents/num_items/order_id` + 第 3 参 `{eventID}`，**不带** value/currency） |

- 去重：`key = hash(指纹 | IP | 单号)`；指纹 = UA + 语言 + 时区 + 屏幕 + DPR + 核数 + 平台 + Canvas + WebGL；`localStorage.kurly_px` + `cookie.kurly_px` 双写，24h 内同 key 只打一次；同页内存锁。
- **像素 ID 留空位**：`site/assets/config.js` → `fbPixelId: ''`（填上即生效；留空完全不注入 fbq，无报错）。
- 调试：`PX.state() / key() / fingerprint() / fire() / reset()`。

---

## 8. 契约自检（`npm run verify` 33 项 + `npm run e2e` 20 项）

```
1  curl -sI /checkout                       200，无 Location，CSP 含 frame-src https://annangourmet.makeup
2  /bp/connector.js                         200
3  /bp/3ds/img/visa.svg                     200
4  /checkout?utm_source=fb&adset_id=123     源码含 bp_utm；sessionStorage.bp_utm.adset_id === '123'
5  #bp-card-number/#bp-card-expiry/#bp-card-cvc   === 3
6  __BP_CART__.total_amount === #bp-total.textContent
7  商品页 input 事件 → 面板取数               （connector 负责）
8  mobile 375                                scrollWidth <= innerWidth
9  断网点支付                                #bp-error 出文案，表单不清空
10 __BP_CART__.order_number === /api/checkout 回包
11 294 类目 / 10 万商品随机抽样              全部 200
12 /api/search?keyword=딸기                  命中 175 件
13 加购→购物车→结账→面板弹起→成功页         Purchase 只打一次
14 npm run build                             0 error，文件数 < 20000，单文件 < 25 MB
```

最近一次结果：`verify` 33/33 · `e2e` 20/20 · `build` 通过（1,6xx 文件 / ~145 MB / 最大文件 8.26 MB）。

---

## 9. 数据流水线（如需重抓）

```bash
node scripts/fetch-menu.mjs        # 首页 95 section + 类目树 + 弹窗 + 顶栏
node scripts/fetch-lists.mjs       # 262 个叶子类目全量翻页（1,409 页）
node scripts/fetch-products.mjs    # 103,389 个商品详情 + 前 10 条评价（断点续跑）
node scripts/fetch-collections.mjs # 269 个 기획전
node scripts/parse-catalog.mjs     # → public/data/**（类目列表/详情分片/搜索索引/meta）
```

抓取采用：`Origin/Referer: https://www.kurly.com` 头 + 并发 8–20 + 429/5xx 指数退避 + 断点续跑 + 缺口记录（`reports/*-gaps.json`）。

---

## 10. 已知说明

- **图片热链**：`product-image.kurly.com` 对 curl/Node 的 TLS 指纹返回 403，真实浏览器正常；这不是站点问题（截图已用真浏览器验证）。
- **首页 95 个 section** 中 18 个原站返回 `204`（个性化/无内容），已跳过渲染。
- **登录为 lenient 模式**：任意账号密码直接成功（按需求），用户信息存 `localStorage` + cookie。
- **评价无星级**：原站 market/뷰티 评价接口不带星级，本站与之一致（显示리뷰수 + 正文 + 사진）。
