// 내장 여행지 데이터를 앱에서 쓰기 좋은 모양으로 바꿔요.
import { COUNTRIES, CITIES, PLACE_ROWS, PACK_ROWS, LOCAL_KIT, CONSULAR_CALL, CITY_SPOTS, VERIFIED_AT } from './seed';

export { COUNTRIES, CONSULAR_CALL, VERIFIED_AT };
export const CITY_LIST = [...CITIES].sort((a, b) => a.sort - b.sort);
export const KINDS = ['관광', '맛집', '카페', '쇼핑', '야경', '체험'];
export const SECTIONS = ['입국', '통신', '필수 앱', '짐'];

export const KIND_TINT = { 관광: '#E3EEF6', 맛집: '#FBF0D8', 카페: '#E7F0E4', 쇼핑: '#F8E4E2', 야경: '#E8E6F4', 체험: '#F6E7DA', '내 장소': '#EEE6E1' };

export const cityById = (id) => CITY_LIST.find((c) => c.id === id) || CITY_LIST[0];
export const countryOf = (cityId) => COUNTRIES.find((c) => c.code === cityById(cityId).countryCode);

function toPlace(cityId, r) {
  const [id, name, en, kind, area, desc, tags, flags, mins, slot, lat, lng, pay] = r;
  return {
    id: `${cityId}:${id}`, cityId, name, en, kind, area, desc,
    tags: tags ? tags.split(',') : [],
    famous: flags.includes('F'), romantic: flags.includes('R'), easy: flags.includes('E'),
    vibe: flags.includes('L') ? 'lively' : 'quiet',
    mins, slot, lat, lng, pay: pay || null, source: 'local',
  };
}

export const ALL_PLACES = Object.entries(PLACE_ROWS).flatMap(([cityId, rows]) => rows.map((r) => toPlace(cityId, r)));
export const placesOf = (cityId) => ALL_PLACES.filter((p) => p.cityId === cityId);

export const spotsOf = (cityId) => (CITY_SPOTS[cityId] || []).map(([id, name, kind, lat, lng, sub]) => ({ id: `${cityId}:${id}`, name, kind, lat, lng, sub }));

export const cityCenter = (cityId) => {
  const ps = placesOf(cityId).filter((p) => p.mins < 300);
  const lat = ps.reduce((a, p) => a + p.lat, 0) / ps.length;
  const lng = ps.reduce((a, p) => a + p.lng, 0) / ps.length;
  return { lat, lng };
};

const PACK = PACK_ROWS.map(([id, countryCode, section, title, sub, due, condition, url, app]) => ({ id, countryCode, section, title, sub, due, condition, url, app }));

function matches(condition, trip) {
  if (!condition) return true;
  return condition.split('|').some((c) => {
    const [k, v] = c.split(':');
    if (k === 'who') return trip.who === v || (v === '가족' && trip.who === '부모님과');
    if (k === 'style') return (trip.prefs?.likes || []).some((l) => (LIKE_TAGS[l] || [l]).includes(v));
    return false;
  });
}
// 추천 앱: 없어도 되지만 있으면 편한 앱 (준비 개수에는 넣지 않아요)
const REC = {
  ALL: [
    ['papago', '파파고', '사진으로 메뉴판 읽기 · 말로 하는 번역', 'Papago'],
    ['travelwallet', '트래블월렛', '외화 충전 카드 · 환전 수수료 아끼기', '트래블월렛'],
  ],
  CN: [
    ['tripcom', '트립닷컴', '고속철·호텔·관광지 예약 · 한국어 화면', 'Trip.com'],
    ['meituan', '메이퇀', '음식 배달·할인 쿠폰 · 화면이 중국어라 번역 앱과 함께', '美团 Meituan'],
    ['12306', '중국 철도 12306', '고속철 공식 예매 · 여권 실명 인증 필요', 'Railway 12306'],
  ],
  JP: [
    ['tabelog', '타베로그', '일본 맛집 평점의 기준', '食べログ Tabelog'],
    ['jorudan', '노리카에 안나이', '전철 환승·막차 시간', 'Japan Transit Planner'],
    ['klook', '클룩', '입장권·패스 미리 사기', 'Klook'],
  ],
  VN: [
    ['be', '베(Be)', '현지 택시·오토바이 호출', 'Be - Vietnamese ride hailing'],
    ['klook', '클룩', '투어·입장권 미리 사기', 'Klook'],
  ],
  TH: [
    ['bolt', '볼트', '그랩보다 싼 경우가 많은 택시 호출', 'Bolt'],
    ['lineman', '라인맨', '음식 배달', 'LINE MAN'],
    ['klook', '클룩', '투어·입장권 미리 사기', 'Klook'],
  ],
  TW: [
    ['busplus', 'Bus+', '버스 도착 시간', 'Bus+'],
    ['klook', '클룩', '근교 투어·입장권', 'Klook'],
  ],
  SG: [
    ['foodpanda', '푸드판다', '음식 배달', 'foodpanda'],
    ['klook', '클룩', '입장권 미리 사기', 'Klook'],
  ],
  FR: [
    ['ratp', '본쥬르 RATP', '파리 지하철·버스 공식 앱', 'Bonjour RATP'],
    ['thefork', '더포크', '레스토랑 예약·할인', 'TheFork'],
  ],
};
export const recAppsFor = (trip) => {
  const code = countryOf(trip.cityId).code;
  return [...(REC[code] || []), ...REC.ALL].map(([id, title, sub, app]) => ({ id: `rec-${code}-${id}`, section: '추천 앱', title, sub, app }));
};

/** 준비 체크리스트 전체: 기본 항목 + 내가 추가한 항목 */
export const MY_SECTIONS = [...SECTIONS, '기타'];
export const checklistOf = (trip) => [
  ...packFor(trip),
  ...(trip.myChecks || []).map((c) => ({ id: `my-${c.id}`, myId: c.id, section: MY_SECTIONS.includes(c.sec) ? c.sec : '기타', title: c.title, sub: '', mine: true })),
];

export const packFor = (trip) => {
  const country = countryOf(trip.cityId);
  return PACK.filter((i) => (i.countryCode === null || i.countryCode === country.code) && matches(i.condition, trip))
    .filter((i) => !(i.id === 'cn-qd-airport' && trip.cityId !== 'qingdao'));
};

// 취향 칩 → 장소 태그
export const LIKES = ['맛집', '카페', '사진 명소', '쇼핑', '야경', '역사 · 문화', '자연', '체험'];
export const LIKE_TAGS = {
  맛집: ['맛집', '가성비'], 카페: ['카페'], '사진 명소': ['사진 명소'], 쇼핑: ['쇼핑'], 야경: ['야경'],
  '역사 · 문화': ['관광 명소'], 자연: ['휴양', '산책'], 체험: ['액티비티'],
};
export const AVOIDS = ['긴 줄', '많이 걷기', '이른 아침', '비싼 곳'];
export const PACES = ['느긋하게', '보통', '빡빡하게'];
export const PER_DAY = { 느긋하게: 3, 보통: 4, 빡빡하게: 6 };
export const PACE_NOTE = { 느긋하게: '하루 3곳 정도, 쉬는 시간을 넉넉히 넣어요.', 보통: '하루 4~5곳, 점심과 카페 시간을 챙겨요.', 빡빡하게: '하루 6곳 이상, 이동을 최대한 줄여서 많이 봐요.' };
export const MOVES = ['대중교통', '걷기', '택시'];
export const WHOS = ['혼자', '친구', '연인', '가족'];
export const DEFAULT_PREFS = { likes: ['맛집', '야경'], pace: '보통', move: '대중교통', avoids: ['긴 줄'] };

// 상황별 회화 (일본어·중국어는 상황별, 나머지는 기본 문장)
const PHRASES = {
  JP: {
    식당: [['두 명이에요', '二人です', '후타리데스'], ['이거 주세요', 'これをください', '코레오 쿠다사이'], ['계산해 주세요', 'お会計お願いします', '오카이케- 오네가이시마스'], ['카드 되나요?', 'カードは使えますか', '카-도와 츠카에마스카']],
    교통: [['이 역에 가나요?', 'この駅に行きますか', '코노 에키니 이키마스카'], ['여기서 내려 주세요', 'ここで降ろしてください', '코코데 오로시테 쿠다사이'], ['표는 어디서 사요?', '切符はどこで買えますか', '킵푸와 도코데 카에마스카']],
    쇼핑: [['얼마예요?', 'いくらですか', '이쿠라데스카'], ['면세 되나요?', '免税できますか', '멘제- 데키마스카'], ['입어 봐도 돼요?', '試着してもいいですか', '시차쿠 시테모 이-데스카']],
    숙소: [['체크인할게요', 'チェックインお願いします', '첵쿠인 오네가이시마스'], ['짐 맡길 수 있나요?', '荷物を預けられますか', '니모츠오 아즈케라레마스카']],
    긴급: [['도와주세요', '助けてください', '타스케테 쿠다사이'], ['병원에 데려가 주세요', '病院に連れて行ってください', '뵤-인니 츠레테 잇테 쿠다사이'], ['길을 잃었어요', '道に迷いました', '미치니 마요이마시타']],
  },
  CN: {
    식당: [['두 명이에요', '两位', '량 웨이'], ['이거 주세요', '我要这个', '워 야오 쩌거'], ['고수 빼 주세요', '不要香菜', '부야오 샹차이'], ['계산해 주세요', '买单', '마이단'], ['알리페이 되나요?', '可以用支付宝吗？', '커이 융 즈푸바오 마']],
    교통: [['이 주소로 가 주세요', '请去这个地址', '칭 취 쩌거 디즈'], ['여기서 세워 주세요', '在这里停', '짜이 쩌리 팅'], ['지하철역 어디예요?', '地铁站在哪里？', '디톄잔 짜이 나리']],
    쇼핑: [['얼마예요?', '多少钱？', '뚜어샤오 첸'], ['조금 깎아 주세요', '便宜一点吧', '피엔이 이디엔 바'], ['이거 있어요?', '有这个吗？', '여우 쩌거 마']],
    숙소: [['체크인할게요', '我要办理入住', '워 야오 빤리 루주'], ['짐 맡길 수 있나요?', '可以寄存行李吗？', '커이 지춘 싱리 마']],
    긴급: [['도와주세요', '请帮帮我', '칭 빵빵 워'], ['병원에 데려가 주세요', '请带我去医院', '칭 다이 워 취 이위엔'], ['길을 잃었어요', '我迷路了', '워 미루 러']],
  },
};
export const phrasesOf = (code) => PHRASES[code] || { 기본: (LOCAL_KIT[code]?.phrases || []).map(([ko, local]) => [ko, local, '']) };
export const localKit = (code) => LOCAL_KIT[code];

export const LOCAL_LINE = {
  JP: { take: 'このホテルまでお願いします。', place: 'ここまでお願いします。', lang: 'ja' },
  CN: { take: '请带我去这家酒店。', place: '请带我去这里。', lang: 'zh' },
  TW: { take: '請帶我去這家飯店。', place: '請帶我去這裡。', lang: 'zh-TW' },
  VN: { take: 'Cho tôi đến khách sạn này.', place: 'Cho tôi đến đây.', lang: 'vi' },
  TH: { take: 'ไปโรงแรมนี้ครับ/ค่ะ', place: 'ไปที่นี่ครับ/ค่ะ', lang: 'th' },
  SG: { take: 'Please take me to this hotel.', place: 'Please take me here.', lang: 'en' },
  FR: { take: "À cet hôtel, s'il vous plaît.", place: "Ici, s'il vous plaît.", lang: 'fr' },
};

// 설치·등록 가이드
export const GUIDES = {
  'jp-vjw': {
    title: 'Visit Japan Web 등록', chips: ['약 15분', '출발 전에 미리', '여권 준비'],
    intro: '일본 입국 심사와 세관 신고를 미리 해 두는 일본 정부 서비스예요. 공항에서 QR 코드만 보여 주면 돼서 줄이 짧아져요.',
    steps: [['계정 만들기', '이메일 주소로 가입해요. 인증 메일이 오면 링크를 눌러 마무리해요.'], ['본인 정보 등록', '여권 사진 면을 찍으면 이름, 여권 번호가 자동으로 채워져요. 함께 가는 가족도 여기서 추가해요.'], ['입국 예정 등록', '도착 날짜, 항공편 번호, 일본에서 머무는 숙소 주소를 적어요.'], ['입국 심사 · 세관 신고', '질문에 답하고 저장해요. 면세 범위를 넘는 물건이 없으면 모두 "아니요"예요.'], ['QR 코드 저장', '완료하면 QR 코드가 나와요. 공항에서 인터넷이 안 될 수 있으니 스크린샷으로 저장해 두세요.']],
    url: 'https://www.vjw.digital.go.jp/',
  },
  'cn-alipay-setup': {
    title: '알리페이 설정', chips: ['약 10분', '출발 1주 전', '여권 · 해외 카드'],
    intro: '중국은 식당, 택시, 편의점까지 대부분 QR 결제예요. 알리페이에 한국 카드를 연결해 두면 현금 없이 다닐 수 있어요.',
    steps: [['앱 설치', '앱스토어에서 Alipay를 받아요. 국제 버전 화면이 나오면 그대로 써요.'], ['휴대폰 번호로 가입', '+82 한국 번호로 인증 문자를 받아요.'], ['여권 인증', '여권 사진 면을 찍어 실명 인증을 해요. 하루 정도 걸릴 수 있어 미리 해 두세요.'], ['해외 카드 연결', 'Visa·Mastercard 같은 해외 결제 카드를 등록해요. 소액 결제는 수수료가 거의 없어요.'], ['결제해 보기', '가게 QR을 찍거나 내 결제 코드를 보여 주면 끝이에요. 디디 택시도 알리페이 안에서 부를 수 있어요.']],
    url: null,
  },
};
export const guideFor = (id) => GUIDES[id] || null;

export const km = (a, b) => {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};

export function storeUrl(query) {
  const q = encodeURIComponent(query);
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/.test(ua)) return `https://apps.apple.com/kr/search?term=${q}`;
  }
  return `https://play.google.com/store/search?q=${q}&c=apps`;
}

export function directionsUrl(p, country) {
  if (country?.mapApp === 'amap') return `https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${encodeURIComponent(p.name)}&coordinate=wgs84&callnative=1`;
  if (p.googleId) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}&query_place_id=${p.googleId}`;
  return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
}
