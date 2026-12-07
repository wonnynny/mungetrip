// 함께 쓰는 여행: 불러오기(GET) · 참여(POST) · 저장(PUT) · 나가기(DELETE)
import { currentUser } from '@/auth';
import { COLORS, db, dbEnabled, snapshot } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

const clean = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

async function guard(params) {
  const me = await currentUser();
  if (!me) return { error: Response.json({ error: 'login' }, { status: 401 }) };
  if (!dbEnabled()) return { error: Response.json({ error: 'no-db' }, { status: 503 }) };
  const { code } = await params;
  return { me, code: clean(code) };
}
async function isMember(code, email) {
  const r = await db(`mt_members?code=eq.${code}&email=eq.${encodeURIComponent(email)}&select=email`);
  return !!r?.length;
}
const touch = (code, email) => db(`mt_members?code=eq.${code}&email=eq.${encodeURIComponent(email)}`, { method: 'PATCH', body: { last_seen: new Date().toISOString() } });

export async function GET(_req, { params }) {
  const g = await guard(params); if (g.error) return g.error;
  try {
    if (!(await isMember(g.code, g.me.email))) return Response.json({ error: 'not-member' }, { status: 403 });
    await touch(g.code, g.me.email);
    return Response.json(await snapshot(g.code, g.me.email));
  } catch (e) { console.error(e); return Response.json({ error: 'load-failed' }, { status: 502 }); }
}

export async function POST(_req, { params }) {
  const g = await guard(params); if (g.error) return g.error;
  try {
    const snap = await snapshot(g.code, g.me.email);
    if (!snap) return Response.json({ error: 'not-found' }, { status: 404 });
    if (!snap.members.some((m) => m.id === g.me.email)) {
      if (snap.members.length >= 12) return Response.json({ error: 'full' }, { status: 409 });
      await db('mt_members', { method: 'POST', body: { code: g.code, email: g.me.email, name: g.me.name, color: COLORS[snap.members.length % COLORS.length] } });
    }
    return Response.json(await snapshot(g.code, g.me.email));
  } catch (e) { console.error(e); return Response.json({ error: 'join-failed' }, { status: 502 }); }
}

export async function PUT(req, { params }) {
  const g = await guard(params); if (g.error) return g.error;
  const { doc, baseVersion } = await req.json();
  if (JSON.stringify(doc || {}).length > 900_000) return Response.json({ error: 'too-big' }, { status: 413 });
  try {
    if (!(await isMember(g.code, g.me.email))) return Response.json({ error: 'not-member' }, { status: 403 });
    const rows = await db(`mt_shared?code=eq.${g.code}&version=eq.${Number(baseVersion) || 0}`, {
      method: 'PATCH', prefer: 'return=representation',
      body: { doc, version: (Number(baseVersion) || 0) + 1, updated_at: new Date().toISOString() },
    });
    await touch(g.code, g.me.email);
    const snap = await snapshot(g.code, g.me.email);
    if (!rows?.length) return Response.json({ conflict: true, ...snap }, { status: 409 });
    return Response.json(snap);
  } catch (e) { console.error(e); return Response.json({ error: 'save-failed' }, { status: 502 }); }
}

export async function DELETE(_req, { params }) {
  const g = await guard(params); if (g.error) return g.error;
  try {
    await db(`mt_members?code=eq.${g.code}&email=eq.${encodeURIComponent(g.me.email)}`, { method: 'DELETE' });
    return Response.json({ ok: true });
  } catch (e) { console.error(e); return Response.json({ error: 'leave-failed' }, { status: 502 }); }
}
