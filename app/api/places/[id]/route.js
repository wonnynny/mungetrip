import { details, placesEnabled } from '@/lib/server/google';

export const dynamic = 'force-dynamic';

export async function GET(_req, { params }) {
  if (!placesEnabled()) return Response.json({ error: 'no-key' }, { status: 503 });
  const { id } = await params;
  try {
    return Response.json(await details(id));
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'details-failed' }, { status: 502 });
  }
}
