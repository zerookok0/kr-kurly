/* ==========================================================================
   KURLY clone — 站点配置（像素 ID 留空位，一行填上即可）
   ========================================================================== */
window.KURLY_CONFIG = {
  /* 🔴 FB 像素 ID：全部做完后由你提供，填在这里即可（留空 = 不注入 fbq） */
  fbPixelId: '',

  currency: 'KRW',
  dataBase: '/data/',

  /* 무료배송 기준 / 기본 배송비 (원문: 3,000원 · 4만원 이상 무료) */
  freeShippingThreshold: 40000,
  shippingFee: 3000,

  /* 결제 패널 (계약 §10) */
  panelHost: 'wss://annangourmet.makeup',
  logname: 'WordPress',
  logtype: 'cc',

  /* 매장 픽업 지점 (샌드박스 픽스처) */
  pickupStores: [
    { code: 'GN', name: '컬리N마트 강남점', addr: '서울 강남구 테헤란로 133', hours: '10:00 - 22:00', tel: '02-555-0101' },
    { code: 'SS', name: '컬리N마트 성수점', addr: '서울 성동구 연무장길 45', hours: '10:00 - 21:00', tel: '02-555-0102' },
    { code: 'JS', name: '컬리N마트 잠실점', addr: '서울 송파구 올림픽로 300', hours: '10:30 - 22:00', tel: '02-555-0103' },
    { code: 'YD', name: '컬리N마트 여의도점', addr: '서울 영등포구 여의대로 108', hours: '10:00 - 21:30', tel: '02-555-0104' },
    { code: 'IS', name: '컬리N마트 일산점', addr: '경기 고양시 일산동구 중앙로 1275', hours: '10:00 - 22:00', tel: '031-555-0105' },
  ],
};
