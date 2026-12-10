import { details, placesEnabled } from '@/lib/server/google';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  if (!placesEnabled()) return Response.json({ error: 'no-key' }, { status: 503 });
  const { id } = await params;
  try {
    const city = new URL(req.url).searchParams.get('city') || null;
    return Response.json(await details(id, city));
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'details-failed' }, { status: 502 });
  }
}
