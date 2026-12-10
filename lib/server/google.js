import { env } from './env';
import { ALL_PLACES, cityById, cityCenter, countryOf } from '@/lib/data/catalog';
// Google Places API (New) — 서버에서만 호출해요.
const KEY = () => env('GOOGLE_PLACES_SERVER_KEY');
export const placesEnabled = () => !!KEY();

const BASE = 'https://places.googleapis.com/v1';

function kindOf(types = []) {
  const t = new Set(types);
  if (['supermarket', 'grocery_store', 'hypermarket', 'convenience_store', 'discount_store', 'warehouse_store', 'department_store', 'shopping_mall'].some((x) => t.has(x))) return '쇼핑';
  if (['restaurant', 'food', 'meal_takeaway', 'bar', 'seafood_restaurant', 'ramen_restaurant', 'chinese_restaurant', 'japanese_restaurant', 'market'].some((x) => t.has(x))) return '맛집';
  if (['cafe', 'coffee_shop', 'bakery', 'tea_house', 'dessert_shop'].some((x) => t.has(x))) return '카페';
  if (['shopping_mall', 'department_store', 'store', 'clothing_store', 'book_store', 'gift_shop'].some((x) => t.has(x))) return '쇼핑';
  if (['amusement_park', 'aquarium', 'zoo', 'water_park', 'theme_park', 'brewery', 'spa'].some((x) => t.has(x))) return '체험';
  if (['night_club', 'observation_deck'].some((x) => t.has(x))) return '야경';
  return '관광';
}
const TAGS = { 맛집: ['맛집'], 카페: ['카페'], 쇼핑: ['쇼핑'], 체험: ['액티비티'], 야경: ['야경', '사진 명소'], 관광: ['관광 명소', '사진 명소'] };
const MINS = { 맛집: 70, 카페: 50, 쇼핑: 80, 체험: 120, 야경: 60, 관광: 60 };

// 체인점을 구별할 수 있게: 구(區) + 길 이름
function areaOf(g) {
  const comps = g.addressComponents || [];
  const pick = (...types) => comps.find((c) => types.some((t) => (c.types || []).includes(t)))?.longText || '';
  const district = pick('sublocality_level_1', 'administrative_area_level_3', 'sublocality', 'administrative_area_level_2');
  const road = pick('route');
  const both = [district, road].filter(Boolean).join(' ');
  return both || (g.shortFormattedAddress || g.formattedAddress || '').split(',')[0];
}

export function toPlace(g, cityId) {
  const kind = kindOf(g.types);
  const photo = g.photos?.[0];
  return {
    id: `g:${g.id}`, googleId: g.id, cityId,
    name: g.displayName?.text || '이름 없음', en: g.displayName?.text || '',
    kind, area: areaOf(g),
    desc: g.editorialSummary?.text || g.primaryTypeDisplayName?.text || '',
    tags: TAGS[kind], famous: (g.userRatingCount || 0) > 3000, romantic: false, easy: true,
    vibe: (g.userRatingCount || 0) > 1000 ? 'lively' : 'quiet',
    mins: MINS[kind], slot: kind === '야경' ? 'evening' : 'any',
    lat: g.location?.latitude, lng: g.location?.longitude,
    rating: g.rating || null, ratingCount: g.userRatingCount || 0,
    photo: photo?.name || null, photoBy: photo?.authorAttributions?.[0]?.displayName || null,
    source: 'google',
  };
}

// 구글에 한국어 이름이 없는 곳(중국 등)은 뭉게트립에 있는 한국어 이름·설명으로 바꿔 보여 줘요.
const HANGUL = /[\uAC00-\uD7A3]/;
const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
function distM(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * R;
}
function matchLocal(p, cityId) {
  const pool = cityId ? ALL_PLACES.filter((x) => x.cityId === cityId) : ALL_PLACES;
  const n = norm(p.en || p.name);
  let best = null, bestD = Infinity;
  for (const x of pool) {
    if (p.lat == null || x.lat == null) continue;
    const d = distM(p, x);
    const en = norm(x.en);
    const nameHit = n && en && (n.includes(en) || en.includes(n) || n.slice(0, 6) === en.slice(0, 6));
    if (((nameHit && d < 3000) || d < 40) && d < bestD) { best = x; bestD = d; }
  }
  return best;
}
export function koreanize(p, cityId) {
  const local = matchLocal(p, cityId || p.cityId);
  if (local) {
    return { ...p, cityId: p.cityId || local.cityId, localId: local.id, name: local.name, en: local.en || p.en, area: local.area, desc: local.desc || p.desc, tags: local.tags || p.tags, kind: local.kind || p.kind, mins: local.mins || p.mins, slot: local.slot || p.slot };
  }
  return p;
}

// 현지어: 도시 나라의 말
const LOCAL_LANG = { CN: 'zh-CN', JP: 'ja', TW: 'zh-TW', VN: 'vi', TH: 'th', FR: 'fr', SG: 'en' };
export function localLangOf(cityId) {
  try { return LOCAL_LANG[countryOf(cityId)?.code] || null; } catch { return null; }
}
export const hasHangul = (t) => HANGUL.test(t || '');

// 구글 번역 (기본 번역, 서버 키). 같은 글은 다시 묻지 않게 기억해 둬요.
const tcache = new Map();
export async function translate(texts, target, source) {
  const list = [...new Set(texts.filter(Boolean))];
  const need = list.filter((t) => !tcache.has(`${target}|${t}`));
  if (need.length) {
    try {
      const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${KEY()}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: need, target, ...(source ? { source } : {}), format: 'text' }), cache: 'no-store',
      });
      if (res.ok) {
        const j = await res.json();
        (j.data?.translations || []).forEach((tr, i) => tcache.set(`${target}|${need[i]}`, tr.translatedText));
      }
    } catch { /* 번역이 안 되면 원래 글 그대로 */ }
  }
  return Object.fromEntries(list.map((t) => [t, tcache.get(`${target}|${t}`) || t]));
}

// 구글에 한국어 이름이 없는 곳은 번역해서 한국어로 보여 줘요 (원래 이름은 en에 남겨요).
export async function hangulNames(places) {
  const texts = [];
  places.forEach((p) => { if (!hasHangul(p.name)) texts.push(p.name); if (p.area && !hasHangul(p.area)) texts.push(p.area); });
  if (!texts.length) return places;
  const tr = await translate(texts, 'ko');
  return places.map((p) => ({
    ...p,
    ...(hasHangul(p.name) ? {} : { en: p.en || p.name, name: tr[p.name] || p.name }),
    ...(p.area && !hasHangul(p.area) ? { area: tr[p.area] || p.area } : {}),
  }));
}

// 한국어 검색어는 현지어로도 번역해서 함께 찾아요.
export async function smartSearch({ q, cityId, lat, lng, max = 12 }) {
  const city = cityId ? cityById(cityId) : null;
  const lang = cityId ? localLangOf(cityId) : null;
  const bare = city ? q.replace(new RegExp(`\\s*${city.nameEn}\\s*$`, 'i'), '').trim() : q;
  const jobs = [searchText({ q, lat, lng, cityId, max })];
  let alt = null;
  if (lang && hasHangul(bare)) {
    alt = (await translate([bare], lang, 'ko'))[bare];
    if (alt && alt !== bare) jobs.push(searchText({ q: `${alt} ${city.nameEn}`, lat, lng, cityId, max }));
    const en = (await translate([bare], 'en', 'ko'))[bare];
    if (en && en !== bare && en !== alt) jobs.push(searchText({ q: `${en} ${city.nameEn}`, lat, lng, cityId, max }));
  }
  // 중국어·일본어 지역은 현지어 지역 이름을 받아 한국어로 번역해요
  const areaLang = lang && /^(zh|ja)/.test(lang) ? lang : null;
  const areaJobs = areaLang ? [localAreas({ q, lat, lng, max, lang: areaLang })].concat(alt && alt !== bare ? [localAreas({ q: `${alt} ${city.nameEn}`, lat, lng, max, lang: areaLang })] : []) : [];
  const [lists, areaMaps] = await Promise.all([Promise.all(jobs.map((j) => j.catch(() => []))), Promise.all(areaJobs)]);
  const zh = new Map(); areaMaps.forEach((m) => m.forEach((v, k) => { if (v && !zh.has(k)) zh.set(k, v); }));
  // 원래 검색어 결과와 번역 검색 결과를 번갈아, 같은 곳은 한 번만
  const order = lists;
  const seen = new Set();
  const merged = [];
  const longest = Math.max(...order.map((l) => l.length));
  for (let i = 0; i < longest; i++) order.forEach((l) => { const p = l[i]; if (p && !seen.has(p.googleId)) { seen.add(p.googleId); merged.push(p); } });
  // 다른 도시 지점(60km 넘게 떨어진 곳)은 빼요
  const c = cityId ? cityCenter(cityId) : null;
  const near = c ? merged.filter((p) => p.lat == null || distM(c, p) < 60000) : merged;
  const top = near.slice(0, max);
  const texts = [];
  top.forEach((p) => {
    const z = zh.get(p.googleId);
    if (!z) return;
    if (!p.localId && z.area) texts.push(z.area);
    if (!hasHangul(p.name) && z.name) texts.push(z.name);
  });
  if (texts.length) {
    const tr = await translate(texts, 'ko', lang.startsWith('zh') ? 'zh-CN' : 'ja');
    top.forEach((p) => {
      const z = zh.get(p.googleId);
      if (!z) return;
      if (!p.localId && z.area && hasHangul(tr[z.area])) p.area = tr[z.area];
      if (!hasHangul(p.name) && z.name && hasHangul(tr[z.name])) { p.en = p.en || p.name; p.name = tr[z.name]; }
    });
  }
  return hangulNames(top);
}

// 지역(구·길)을 현지어로 받아요. 한국어로 받으면 병음(로마자)으로 와서 읽기 어렵기 때문이에요.
async function localAreas({ q, lat, lng, max, lang }) {
  const body = { textQuery: q, languageCode: lang, maxResultCount: max };
  if (lat && lng) body.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 25000 } };
  try {
    const res = await fetch(`${BASE}/places:searchText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': 'places.id,places.displayName,places.addressComponents,places.shortFormattedAddress,places.formattedAddress' },
      body: JSON.stringify(body), cache: 'no-store',
    });
    if (!res.ok) return new Map();
    const j = await res.json();
    return new Map((j.places || []).map((p) => [p.id, { area: areaOf(p), name: p.displayName?.text || '' }]));
  } catch { return new Map(); }
}

export async function searchText({ q, lat, lng, cityId, max = 12 }) {
  const body = { textQuery: q, languageCode: 'ko', maxResultCount: max };
  if (lat && lng) body.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 25000 } };
  const res = await fetch(`${BASE}/places:searchText`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY(),
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.addressComponents,places.location,places.rating,places.userRatingCount,places.photos,places.types,places.primaryTypeDisplayName',
    },
    body: JSON.stringify(body), cache: 'no-store',
  });
  if (!res.ok) throw new Error(`places search ${res.status} ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  return (j.places || []).filter((p) => p.location).map((p) => koreanize(toPlace(p, cityId), cityId));
}

const noPostal = (a) => String(a || '').replace(/\s*(邮政编码|郵遞區號|우편번호)\s*[:：]?\s*\d+\s*$/, '').trim();

export async function details(id, cityId = null) {
  const res = await fetch(`${BASE}/places/${encodeURIComponent(id)}?languageCode=ko`, {
    headers: {
      'X-Goog-Api-Key': KEY(),
      'X-Goog-FieldMask': 'id,displayName,formattedAddress,shortFormattedAddress,addressComponents,location,rating,userRatingCount,photos,reviews,regularOpeningHours.weekdayDescriptions,currentOpeningHours.openNow,googleMapsUri,types,primaryTypeDisplayName,editorialSummary',
    },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`places details ${res.status}`);
  const g = await res.json();
  const lang = cityId ? localLangOf(cityId) : null;
  let local = null;
  if (lang && lang !== 'ko') {
    try {
      const r2 = await fetch(`${BASE}/places/${encodeURIComponent(id)}?languageCode=${lang}`, {
        headers: { 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': 'displayName,formattedAddress' }, cache: 'no-store',
      });
      if (r2.ok) { const l = await r2.json(); local = { lang, name: l.displayName?.text || '', address: noPostal(l.formattedAddress) }; }
    } catch { /* 현지어 없이 */ }
  }
  const [place] = await hangulNames([koreanize(toPlace(g, cityId), cityId)]);
  return {
    local,
    place,
    address: noPostal(g.formattedAddress),
    openNow: g.currentOpeningHours?.openNow ?? null,
    hours: g.regularOpeningHours?.weekdayDescriptions || [],
    mapsUrl: g.googleMapsUri || null,
    photos: (g.photos || []).slice(0, 8).map((p) => ({ name: p.name, by: p.authorAttributions?.[0]?.displayName || null, byUrl: p.authorAttributions?.[0]?.uri || null })),
    reviews: (g.reviews || []).slice(0, 5).map((r) => ({
      author: r.authorAttribution?.displayName || '익명', authorUrl: r.authorAttribution?.uri || null,
      authorPhoto: r.authorAttribution?.photoUri || null, rating: r.rating || null,
      when: r.relativePublishTimeDescription || '', text: r.text?.text || r.originalText?.text || '',
      translated: !!r.text && r.text.languageCode !== r.originalText?.languageCode,
    })),
  };
}

export async function photoUrl(name, w = 800) {
  const res = await fetch(`${BASE}/${name}/media?maxWidthPx=${w}&skipHttpRedirect=true&key=${KEY()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`photo ${res.status}`);
  const j = await res.json();
  return j.photoUri;
}
