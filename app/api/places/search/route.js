import { placesEnabled, smartSearch } from '@/lib/server/google';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (!placesEnabled()) return Response.json({ error: 'no-key', places: [] }, { status: 503 });
  const u = new URL(req.url);
  const q = (u.searchParams.get('q') || '').slice(0, 120);
  if (!q) return Response.json({ places: [] });
  try {
    const places = await smartSearch({
      q, cityId: u.searchParams.get('city') || null,
      lat: Number(u.searchParams.get('lat')) || null, lng: Number(u.searchParams.get('lng')) || null,
      max: Math.min(Number(u.searchParams.get('max')) || 12, 20),
    });
    return Response.json({ places });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'search-failed', places: [] }, { status: 502 });
  }
}
