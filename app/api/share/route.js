// 함께 쓰기 시작: 여행을 공유 공간에 올리고 초대 코드를 만들어요.
import { currentUser } from '@/auth';
import { COLORS, db, dbEnabled, snapshot } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

export async function POST(req) {
  const me = await currentUser();
  if (!me) return Response.json({ error: 'login' }, { status: 401 });
  if (!dbEnabled()) return Response.json({ error: 'no-db' }, { status: 503 });
  const { doc } = await req.json();
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    try {
      await db('mt_shared', { method: 'POST', body: { code, doc, version: 1, owner: me.email } });
      await db('mt_members', { method: 'POST', body: { code, email: me.email, name: me.name, color: COLORS[0] } });
      return Response.json(await snapshot(code, me.email));
    } catch (e) {
      if (!String(e.message).includes('409')) { console.error(e); return Response.json({ error: 'create-failed' }, { status: 502 }); }
    }
  }
  return Response.json({ error: 'create-failed' }, { status: 502 });
}
