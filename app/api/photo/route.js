// 장소 사진: 키를 숨기고 구글 사진 주소로 넘겨줘요.
import { photoUrl, placesEnabled } from '@/lib/server/google';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (!placesEnabled()) return new Response('no key', { status: 503 });
  const u = new URL(req.url);
  const name = u.searchParams.get('name') || '';
  if (!/^places\/[^/]+\/photos\/[^/]+$/.test(name)) return new Response('bad name', { status: 400 });
  const w = Math.min(Number(u.searchParams.get('w')) || 800, 1600);
  try {
    const url = await photoUrl(name, w);
    return new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'private, max-age=3000' } });
  } catch {
    return new Response('photo failed', { status: 502 });
  }
}
