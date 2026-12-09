import { env } from './env';
// Supabase REST (서버에서만 사용, secret 키는 브라우저로 나가지 않아요)
const URL_ = () => env('SUPABASE_URL').replace(/\/$/, '');
const KEY = () => env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');

export const dbEnabled = () => !!(URL_() && KEY());

export async function db(path, { method = 'GET', body, prefer } = {}) {
  const key = KEY();
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${URL_()}/rest/v1/${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`supabase ${method} ${path.split('?')[0]} ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

export const COLORS = ['#CFE4F2', '#F8D2BE', '#D3E3CC', '#E4D9F2', '#F6E2A8', '#F2C9CF'];

export async function snapshot(code, meEmail) {
  const rows = await db(`mt_shared?code=eq.${encodeURIComponent(code)}&select=code,doc,version,owner`);
  if (!rows?.length) return null;
  const members = await db(`mt_members?code=eq.${encodeURIComponent(code)}&select=email,name,color,last_seen&order=joined_at.asc`);
  const now = Date.now();
  return {
    code, doc: rows[0].doc, version: rows[0].version,
    members: (members || []).map((m) => ({ id: m.email, name: m.name, color: m.color, online: now - Date.parse(m.last_seen) < 30000, me: m.email === meEmail })),
  };
}
