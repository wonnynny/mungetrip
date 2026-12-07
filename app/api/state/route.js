// 로그인한 사람의 여행 데이터를 저장하고 불러와요 (다른 기기에서도 이어서).
import { currentUser } from '@/auth';
import { db, dbEnabled } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await currentUser();
  if (!me || !dbEnabled()) return Response.json({ state: null });
  try {
    const rows = await db(`mt_user_state?email=eq.${encodeURIComponent(me.email)}&select=state,updated_at`);
    return Response.json({ state: rows?.[0]?.state || null, updatedAt: rows?.[0]?.updated_at || null });
  } catch (e) {
    console.error(e);
    return Response.json({ state: null, error: 'load-failed' }, { status: 502 });
  }
}

export async function PUT(req) {
  const me = await currentUser();
  if (!me || !dbEnabled()) return Response.json({ ok: false }, { status: 401 });
  const { state } = await req.json();
  const size = JSON.stringify(state || {}).length;
  if (size > 900_000) return Response.json({ ok: false, error: 'too-big' }, { status: 413 });
  try {
    await db('mt_user_state?on_conflict=email', {
      method: 'POST', prefer: 'resolution=merge-duplicates',
      body: { email: me.email, state, updated_at: new Date().toISOString() },
    });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false }, { status: 502 });
  }
}
