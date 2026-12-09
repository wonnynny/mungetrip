// 앱이 켤 수 있는 기능과 로그인한 사람을 알려 줘요.
import { authEnabled, currentUser } from '@/auth';
import { dbEnabled } from '@/lib/server/db';
import { placesEnabled } from '@/lib/server/google';
import { env } from '@/lib/server/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser();
  return Response.json({
    auth: authEnabled(),
    user,
    db: dbEnabled(),
    places: placesEnabled(),
    mapsKey: env('GOOGLE_MAPS_BROWSER_KEY') || null,
  });
}
