import { env } from './env';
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
  return (j.places || []).filter((p) => p.location).map((p) => toPlace(p, cityId));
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
    place: toPlace(g, null),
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
