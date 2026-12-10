import { env } from './env';
import { ALL_PLACES } from '@/lib/data/catalog';
// Google Places API (New) — 서버에서만 호출해요.
const KEY = () => env('GOOGLE_PLACES_SERVER_KEY');
export const placesEnabled = () => !!KEY();

const BASE = 'https://places.googleapis.com/v1';

function kindOf(types = []) {
  const t = new Set(types);
  if (['restaurant', 'food', 'meal_takeaway', 'bar', 'seafood_restaurant', 'ramen_restaurant', 'chinese_restaurant', 'japanese_restaurant', 'market'].some((x) => t.has(x))) return '맛집';
  if (['cafe', 'coffee_shop', 'bakery', 'tea_house', 'dessert_shop'].some((x) => t.has(x))) return '카페';
  if (['shopping_mall', 'department_store', 'store', 'clothing_store', 'book_store', 'gift_shop'].some((x) => t.has(x))) return '쇼핑';
  if (['amusement_park', 'aquarium', 'zoo', 'water_park', 'theme_park', 'brewery', 'spa'].some((x) => t.has(x))) return '체험';
  if (['night_club', 'observation_deck'].some((x) => t.has(x))) return '야경';
  return '관광';
}
const TAGS = { 맛집: ['맛집'], 카페: ['카페'], 쇼핑: ['쇼핑'], 체험: ['액티비티'], 야경: ['야경', '사진 명소'], 관광: ['관광 명소', '사진 명소'] };
const MINS = { 맛집: 70, 카페: 50, 쇼핑: 80, 체험: 120, 야경: 60, 관광: 60 };

export function toPlace(g, cityId) {
  const kind = kindOf(g.types);
  const photo = g.photos?.[0];
  return {
    id: `g:${g.id}`, googleId: g.id, cityId,
    name: g.displayName?.text || '이름 없음', en: g.displayName?.text || '',
    kind, area: (g.shortFormattedAddress || g.formattedAddress || '').split(',')[0],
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
    if ((d < 350 || (nameHit && d < 3000)) && d < bestD) { best = x; bestD = d; }
  }
  return best;
}
export function koreanize(p, cityId) {
  const local = matchLocal(p, cityId || p.cityId);
  if (local) {
    return { ...p, cityId: p.cityId || local.cityId, localId: local.id, name: local.name, en: local.en || p.en, area: local.area, desc: local.desc || p.desc, tags: local.tags || p.tags, kind: local.kind || p.kind, mins: local.mins || p.mins, slot: local.slot || p.slot };
  }
  return { ...p, area: HANGUL.test(p.area) ? p.area : '' };
}

export async function searchText({ q, lat, lng, cityId, max = 12 }) {
  const body = { textQuery: q, languageCode: 'ko', maxResultCount: max };
  if (lat && lng) body.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 25000 } };
  const res = await fetch(`${BASE}/places:searchText`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY(),
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.location,places.rating,places.userRatingCount,places.photos,places.types,places.primaryTypeDisplayName',
    },
    body: JSON.stringify(body), cache: 'no-store',
  });
  if (!res.ok) throw new Error(`places search ${res.status} ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  return (j.places || []).filter((p) => p.location).map((p) => koreanize(toPlace(p, cityId), cityId));
}

export async function details(id) {
  const res = await fetch(`${BASE}/places/${encodeURIComponent(id)}?languageCode=ko`, {
    headers: {
      'X-Goog-Api-Key': KEY(),
      'X-Goog-FieldMask': 'id,displayName,formattedAddress,shortFormattedAddress,location,rating,userRatingCount,photos,reviews,regularOpeningHours.weekdayDescriptions,currentOpeningHours.openNow,googleMapsUri,types,primaryTypeDisplayName,editorialSummary',
    },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`places details ${res.status}`);
  const g = await res.json();
  return {
    place: koreanize(toPlace(g, null), null),
    address: g.formattedAddress || '',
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
