/**
 * 生成站点 HTML 外壳（一次性；产物进 site/ 作为源文件）
 * 说明：所有页面 head 顺序遵守契约 §3（① UTM 捕获 → ② 购物车骨架（仅结账页）→ ③ /bp/ 资源）。
 */
import fs from 'node:fs';
import path from 'node:path';

const SITE = path.resolve(import.meta.dirname, '..', 'site');

const UTM = `<script>
    (function(){
      var K=['utm_source','utm_medium','utm_campaign','utm_term','utm_content',
             'utm_id','fbclid','ttclid','gclid','adset_id','campaign_id',
             'sub1','sub2','sub3','sub4','sub5'];
      function grab(q){var o={},p=(q||'').replace(/^\\?/,'').split('&');for(var i=0;i<p.length;i++){
        var kv=p[i].split('=');if(kv.length<2)continue;try{var k=decodeURIComponent(kv[0]);
        if(K.indexOf(k)!==-1)o[k]=decodeURIComponent(kv.slice(1).join('='));}catch(e){}}return o;}
      function load(){try{return JSON.parse(sessionStorage.getItem('bp_utm')||'{}')}catch(e){return {}}}
      function save(o){try{sessionStorage.setItem('bp_utm',JSON.stringify(o))}catch(e){}
        try{var d=new Date();d.setTime(d.getTime()+7*864e5);
        document.cookie='bp_utm='+encodeURIComponent(JSON.stringify(o))+'; expires='+d.toUTCString()+'; path=/; SameSite=Lax';}catch(e){}}
      var cur=load(),add=false;
      var m=grab(location.search); for(var a in m){cur[a]=m[a];add=true}
      try{var n=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];
        if(n&&n.name){var mm=grab(n.name.split('?')[1]||'');for(var b in mm){cur[b]=mm[b];add=true}}}catch(e){}
      try{if(document.referrer){var mm2=grab((document.referrer.split('?')[1])||'');
        for(var c in mm2){if(!cur[c]){cur[c]=mm2[c];add=true}}}}catch(e){}
      if(add)save(cur);
      window.__BP_UTM__=cur;
    })();
    </script>`;

const BP_SKELETON = `<!-- ② 购物车骨架：必须在 connector.js 之前就存在 -->
    <script>
      window.__BP_CART__ = {
        order_number: "", currency: "", total: 0, total_amount: "",
        items: [], locale: document.documentElement.lang || "ko"
      };
    </script>`;

const BP_RESOURCES = `<!-- ③ connector 资源（绝对路径，契约 §2） -->
    <link rel="stylesheet" href="/bp/connector.css" />
    <script defer src="/bp/connector.js"></script>`;

function head({ title, desc = '', extraHead = '', scripts = [], withBP = false }) {
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${title}</title>
    <meta name="description" content="${desc || 'Better Life for All. 건강한 식재료부터 믿을 수 있는 뷰티, 라이프스타일 상품까지.'}" />
    <meta name="theme-color" content="#ffffff" />
    <link rel="shortcut icon" href="/favicon.ico" />
    <link rel="preconnect" href="https://product-image.kurly.com" />
    <link rel="preconnect" href="https://res.kurly.com" crossorigin />
    <link rel="stylesheet" href="https://res.kurly.com/fonts/pretendard-variable/1.3.9/pretendardvariable-dynamic-subset.min.css" />
    ${UTM}
${withBP ? '    ' + BP_SKELETON + '\n    ' + BP_RESOURCES + '\n    ' : ''}    <link rel="stylesheet" href="/assets/base.css" />
${extraHead}
  </head>
  <body>
    <div data-layout="header"></div>
${''}
    <main>
{{BODY}}
    </main>

    <div data-layout="footer"></div>

    <script src="/assets/config.js"></script>
    <script src="/assets/pixel.js"></script>
    <script src="/assets/app.js"></script>
${scripts.map((s) => `    <script src="${s}"></script>`).join('\n')}
  </body>
</html>
`;
}

function write(file, html) {
  fs.writeFileSync(path.join(SITE, file), html);
  console.log('wrote', file);
}

function page(file, body, opts) {
  write(file, head(opts).replace('{{BODY}}', body));
}

/* ------------------------------ 列表页 ------------------------------ */
const listBody = (src, code, nav, title) => `      <div class="k-container">
        <nav class="k-breadcrumb" style="padding-top:20px">
          <a href="/">홈</a>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round" /></svg>
          <span data-list-crumb>${title}</span>
        </nav>
        <div class="k-page-head">
          <h1 class="k-page-title" data-list-title>${title}</h1>
          <p class="k-page-desc" data-list-desc></p>
        </div>
        <div class="k-list-layout">
          <aside class="k-filter" data-list-filters></aside>
          <div>
            <div class="k-list-toolbar">
              <p class="k-list-count" data-list-count></p>
              <div class="k-sort">
                <button type="button" class="k-sort-btn" data-sort-btn>
                  <span data-sort-label>추천순</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l7 7 7-7" stroke-linecap="round" stroke-linejoin="round" /></svg>
                </button>
                <div class="k-sort-list" data-sort-list></div>
              </div>
            </div>
            <div class="k-grid" data-list-grid></div>
            <div class="k-paging" data-list-paging></div>
          </div>
        </div>
      </div>`;

write(
  'collection.html',
  head({ title: '컬렉션 - 마켓컬리', scripts: ['/assets/list.js'] }).replace(
    '{{BODY}}',
    `      <div data-list data-src="coll" data-code="" data-nav="">
${listBody('coll', '', '', '컬렉션')}
      </div>`,
  ),
);
console.log('wrote collection.html');

write(
  'search.html',
  head({ title: '검색 - 마켓컬리', scripts: ['/assets/list.js'] }).replace(
    '{{BODY}}',
    `      <div data-list data-src="search">
${listBody('search', '', '', '검색결과')}
      </div>`,
  ),
);
console.log('wrote search.html');

/* ------------------------------ 상품 ------------------------------ */
page('product.html', '      <div data-product></div>', {
  title: '상품 - 마켓컬리',
  scripts: ['/assets/product.js'],
});

/* ------------------------------ 장바구니 ------------------------------ */
page('cart.html', '      <div data-cart></div>', { title: '장바구니 - 마켓컬리', scripts: ['/assets/cart.js'] });

/* ------------------------------ 주문서(결제) ------------------------------ */
page(
  'checkout.html',
  `      <div data-checkout>
        <div class="k-container" style="padding:60px 0">
          <div class="k-skel" style="height:420px"></div>
        </div>
      </div>`,
  { title: '주문서 - 마켓컬리', scripts: ['/assets/checkout.js'], withBP: true },
);

/* ------------------------------ 주문완료 ------------------------------ */
page('order.html', '      <div data-order></div>', { title: '주문완료 - 마켓컬리', scripts: ['/assets/auth.js'] });

/* ------------------------------ 인증 ------------------------------ */
page('login.html', '      <div data-login></div>', { title: '로그인 - 마켓컬리', scripts: ['/assets/auth.js'] });
page('join.html', '      <div data-join></div>', { title: '회원가입 - 마켓컬리', scripts: ['/assets/auth.js'] });
page('mypage.html', '      <div data-mypage></div>', { title: '마이컬리 - 마켓컬리', scripts: ['/assets/auth.js'] });

/* ------------------------------ 404 ------------------------------ */
write(
  '404.html',
  head({ title: '페이지를 찾을 수 없습니다 - 마켓컬리' }).replace(
    '{{BODY}}',
    `      <div class="k-container">
        <div class="k-empty" style="padding:120px 0">
          <b style="font-size:22px">페이지를 찾을 수 없습니다</b>
          <p style="margin-top:10px">주소가 정확한지 확인해주세요.</p>
          <a class="k-btn k-btn--purple" style="margin-top:22px" href="/">메인으로 가기</a>
        </div>
      </div>`,
  ),
);
console.log('wrote 404.html');

/* ------------------------------ 약관/정책 ------------------------------ */
const policies = [
  ['terms', '이용약관'],
  ['privacy', '개인정보처리방침'],
  ['youth', '청소년보호정책'],
  ['cctv', '영상정보처리기기 운영방침'],
  ['efa', '전자금융거래 약관'],
  ['giftcard', '컬리상품권 이용약관'],
  ['faq', '자주하는 질문'],
  ['delivery-guide', '배송안내'],
  ['exchange', '교환·환불 안내'],
  ['membership', '회원등급 안내'],
  ['notice', '공지사항'],
  ['inquiry', '1:1 문의'],
  ['partnership', '입점·제휴문의'],
  ['bulk-order', '대량주문 문의'],
  ['about', '회사소개'],
];
for (const [key, label] of policies) {
  page(`${key}.html`, `      <div class="k-container"><article class="k-doc" data-policy="${key}"></article></div>`, {
    title: `${label} - 마켓컬리`,
    scripts: ['/assets/policies.js'],
  });
}

/* ------------------------------ 패널(패션/리빙/뷰티) ------------------------------ */
for (const [key, label, code] of [
  ['fashion', '패션', '165'],
  ['living', '리빙', '019'],
  ['beauty', '뷰티', '233'],
]) {
  write(
    `${key}.html`,
    head({ title: `${label} - 마켓컬리`, scripts: ['/assets/list.js', '/assets/panels.js'] }).replace(
      '{{BODY}}',
      `      <div data-panel="${key}" data-panel-code="${code}">
        <div class="k-container">
          <div class="k-page-head"><h1 class="k-page-title">${label}</h1><p class="k-page-desc">${label} 카테고리 전체보기</p></div>
          <div class="k-grid" data-panel-grid></div>
        </div>
      </div>`,
    ),
  );
  console.log('wrote', `${key}.html`);
}

console.log('\n全部外壳生成完成');
