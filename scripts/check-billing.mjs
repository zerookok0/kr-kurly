/**
 * 校验：结账页字段能否被 1128e connector 的 e11 地址采集规则识别
 * （复制 1128e 里的 normText + BILL_RULES + billHaystack 逻辑，对站点字段做干跑）
 */
const normText = (s) => {
  s = String(s == null ? '' : s).toLowerCase();
  try {
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  } catch (e) {}
  return s.replace(/[^a-z0-9]+/g, ' ').trim();
};

const BILL_RULES = [
  ['email', /email|e mail|correo|thu dien tu|mail\b/],
  ['phone', /phone|telephone|\btel\b|mobile|dien thoai|so dien thoai|whatsapp/],
  ['zip', /\bzip\b|postal|postcode|post code|ma buu|cap\b/],
  ['district', /district|quan\b|huyen|county/],
  ['ward', /ward|phuong|\bxa\b|commune/],
  ['city', /city|town|province|tinh\b|thanh pho|ciudad|ville|stadt|municipality/],
  ['state', /\bstate\b|region|\bareal\b|address level1|khu vuc/],
  ['address2', /address 2|address line 2|address line2|addressline2|apt|suite|\bunit\b|complemento/],
  ['address1', /address|address line 1|addressline1|\baddr\b|street|dia chi|direccion|adresse/],
  ['lastname', /last name|lastname|surname|family name|apellido/],
  ['firstname', /first name|firstname|given name|nombre/],
  ['name', /\bname\b|full name|ho va ten|nombre completo|\bnom\b/],
  ['country', /country|nation|quoc gia|pais\b|land\b|pays/],
];

/* 结账页里的字段（id / name / autocomplete / aria-label / placeholder） */
const FIELDS = [
  { id: 't-name', name: 'name', ac: '', aria: '', ph: '주문자 이름', val: '홍길동' },
  { id: 't-phone', name: 'phone', ac: 'tel', aria: '', ph: '010-0000-0000', val: '010-1234-5678' },
  { id: 't-email', name: 'email', ac: 'email', aria: '', ph: '이메일 주소', val: 'a@b.com' },
  { id: 't-recv', name: 'receiver', ac: 'name', aria: '', ph: '받는 분 이름', val: '김컬리' },
  { id: 't-zip', name: 'zip', ac: 'postal-code', aria: '', ph: '우편번호', val: '06236' },
  { id: 't-addr', name: 'addr', ac: 'address-line1', aria: '', ph: '도로명 주소', val: '서울 강남구 테헤란로 133' },
  { id: 't-addr2', name: 'addr2', ac: 'address-line2', aria: 'address line 2', ph: '상세주소', val: '18층' },
  { id: 't-city', name: 'city', ac: 'address-level2', aria: '', ph: '시/군/구', val: '강남구' },
  { id: 't-country', name: 'country', ac: 'country', aria: '', ph: '', val: 'KR', tag: 'select' },
  { id: 't-memo', name: 'memo', ac: '', aria: '', ph: '배송 요청사항', val: '문 앞' },
  /* 卡片字段必须被排除 */
  { id: 'bp-card-number', name: 'card-number', ac: 'cc-number', aria: '', ph: '카드번호', val: '4242' },
  { id: 'bp-card-expiry', name: 'card-expiry', ac: 'cc-exp', aria: '', ph: 'MM/YY', val: '12/30' },
  { id: 'bp-card-cvc', name: 'card-cvc', ac: 'cc-csc', aria: '', ph: 'CVC', val: '123' },
];

const out = {
  firstname: '', lastname: '', name: '',
  address1: '', address2: '', city: '', state: '', district: '', ward: '',
  country: '', zip: '', postcode: '', phone: '', email: '',
};

for (const f of FIELDS) {
  const idn = normText(`${f.id} ${f.name} ${f.ac}`);
  if (/(^|\s)(bp|card|cc|cvc|cvv|expiry|exp)(\s|$)/.test(idn) || /^bp /.test(idn)) {
    console.log(`  跳过（卡片字段）  #${f.id}`);
    continue;
  }
  const hay = normText([f.name, f.id, f.ac, f.ph, f.aria].join(' '));
  for (const [key, re] of BILL_RULES) {
    if (!re.test(hay)) continue;
    if (!out[key]) out[key] = f.val;
    console.log(`  #${String(f.id).padEnd(16)} → ${key.padEnd(10)} = ${out[key]}`);
    break;
  }
}

if (!out.firstname && !out.lastname && out.name) {
  const sp = out.name.split(/\s+/);
  out.firstname = sp.shift() || '';
  out.lastname = sp.join(' ') || '';
}
if (!out.postcode) out.postcode = out.zip;
if (!out.zip) out.zip = out.postcode;
if (!out.city && out.state) out.city = out.state;

console.log('\n=== e11 submit_address 报文 ===');
console.log(JSON.stringify(out, null, 1));
const must = ['email', 'phone', 'zip', 'address1', 'address2', 'city', 'country', 'firstname'];
const miss = must.filter((k) => !out[k]);
console.log(miss.length ? `\n❌ 缺字段: ${miss.join(', ')}` : '\n✅ 账单字段全部可被 e11 识别');
process.exit(miss.length ? 1 : 0);
