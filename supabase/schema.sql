-- 뭉게트립 (Vercel 버전) 데이터베이스
-- Supabase > SQL Editor > New query 에 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 표는 서버(Vercel)만 secret 키로 읽고 써요. 브라우저에서는 직접 접근할 수 없어요 (RLS 켬, 정책 없음).

create table if not exists mt_user_state (
  email text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists mt_shared (
  code text primary key,
  doc jsonb not null,
  version integer not null default 1,
  owner text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists mt_members (
  code text not null references mt_shared(code) on delete cascade,
  email text not null,
  name text not null,
  color text not null default '#CFE4F2',
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (code, email)
);

alter table mt_user_state enable row level security;
alter table mt_shared enable row level security;
alter table mt_members enable row level security;

revoke all on mt_user_state, mt_shared, mt_members from anon, authenticated;
