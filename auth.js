// 구글 로그인 (Auth.js v5)
// 환경 변수 AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET 를 Vercel에 넣으면 켜져요.
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { env } from '@/lib/server/env';

export const authEnabled = () => !!(env('AUTH_SECRET') && env('AUTH_GOOGLE_ID') && env('AUTH_GOOGLE_SECRET'));

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google({ clientId: env('AUTH_GOOGLE_ID'), clientSecret: env('AUTH_GOOGLE_SECRET') })],
  secret: env('AUTH_SECRET') || undefined,
  trustHost: true,
  session: { strategy: 'jwt' },
});

/** 로그인한 사람 (없거나 로그인 기능이 꺼져 있으면 null) */
export async function currentUser() {
  if (!authEnabled()) return null;
  try {
    const s = await auth();
    if (!s?.user?.email) return null;
    return { email: s.user.email, name: s.user.name || s.user.email.split('@')[0], image: s.user.image || null };
  } catch {
    return null;
  }
}
