// 로그인한 사람의 여행 데이터를 저장하고 불러와요 (다른 기기에서도 이어서).
import { currentUser } from '@/auth';
import { db, dbEnabled } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

// 이 버전보다 오래된 화면이 보낸 데이터는 받지 않아요 (예전 테스트 여행이 되살아나지 않게).
const MIN_V = 4;

export async function GET() {
  const me = await currentUser();
  if (!me || !dbEnabled()) return Response.json({ state: null });
  try {
    const rows = await db(`mt_user_state?email=eq.${encodeURIComponent(me.email)}&select=state,updated_at`);
    const st = rows?.[0]?.state;
    return Response.json({ state: st && (st.v || 0) >= MIN_V ? st : null, updatedAt: rows?.[0]?.updated_at || null });
  } catch (e) {
    console.error(e);
    return Response.json({ state: null, error: 'load-failed' }, { status: 502 });
  }
}

export async function PUT(req) {
  const me = await currentUser();
  if (!me || !dbEnabled()) return Response.json({ ok: false }, { status: 401 });
  const { state } = await req.json();
  if (!state || (state.v || 0) < MIN_V) return Response.json({ ok: false, error: 'old-version' }, { status: 409 });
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
