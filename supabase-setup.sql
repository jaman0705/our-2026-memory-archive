-- Supabase SQL Editor에서 전체를 한 번에 실행하세요.
create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  public_url text not null,
  mime_type text not null,
  caption text default '',
  category_id uuid references public.categories(id) on delete set null,
  category_name text default '기록',
  created_at timestamptz not null default now()
);

create table if not exists public.letters (
  position integer primary key check (position between 1 and 5),
  recipient_name text not null,
  body text not null default '',
  edit_pin_hash text,
  updated_at timestamptz not null default now()
);

insert into public.letters(position, recipient_name) values
(1,'첫 번째 친구'),(2,'두 번째 친구'),(3,'세 번째 친구'),(4,'네 번째 친구'),(5,'다섯 번째 친구')
on conflict (position) do nothing;

alter table public.categories enable row level security;
alter table public.memories enable row level security;
alter table public.letters enable row level security;

drop policy if exists "signed in can read categories" on public.categories;
create policy "signed in can read categories" on public.categories for select to authenticated using (true);
drop policy if exists "signed in can create categories" on public.categories;
create policy "signed in can create categories" on public.categories for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "creator can delete category" on public.categories;
create policy "creator can delete category" on public.categories for delete to authenticated using (created_by = auth.uid());

drop policy if exists "signed in can read memories" on public.memories;
create policy "signed in can read memories" on public.memories for select to authenticated using (true);
drop policy if exists "user can add own memories" on public.memories;
create policy "user can add own memories" on public.memories for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "user can delete own memories" on public.memories;
create policy "user can delete own memories" on public.memories for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "signed in can read letters" on public.letters;
create policy "signed in can read letters" on public.letters for select to authenticated using (true);

-- 편지 수정은 저장된 비밀번호가 일치할 때만 허용하는 RPC를 사용합니다.
create or replace function public.save_letter(p_position integer, p_recipient_name text, p_body text, p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare existing_hash text;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  if p_position < 1 or p_position > 5 then raise exception '잘못된 편지 번호입니다.'; end if;
  if length(trim(p_pin)) < 4 then raise exception '비밀번호는 4자 이상이어야 합니다.'; end if;
  select edit_pin_hash into existing_hash from public.letters where position = p_position for update;
  if existing_hash is not null and existing_hash <> crypt(p_pin, existing_hash) then
    raise exception '편지 수정 비밀번호가 일치하지 않습니다.';
  end if;
  insert into public.letters(position, recipient_name, body, edit_pin_hash, updated_at)
  values(p_position, left(trim(p_recipient_name),40), p_body, crypt(p_pin, gen_salt('bf')), now())
  on conflict(position) do update set recipient_name=excluded.recipient_name, body=excluded.body,
    edit_pin_hash=excluded.edit_pin_hash, updated_at=now();
end; $$;
grant execute on function public.save_letter(integer,text,text,text) to authenticated;

-- Storage > New bucket에서 memories라는 이름으로 Public bucket을 만든 뒤 실행하세요.
-- 버킷 정책: 모두 로그인(익명 로그인 포함) 상태에서 사진/영상 읽기 가능,
-- 본인이 올린 파일만 업로드/삭제 가능.
drop policy if exists "public can view memory files" on storage.objects;
create policy "public can view memory files" on storage.objects for select to authenticated using (bucket_id = 'memories');
drop policy if exists "users upload own folder" on storage.objects;
create policy "users upload own folder" on storage.objects for insert to authenticated with check (bucket_id = 'memories' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "users delete own files" on storage.objects;
create policy "users delete own files" on storage.objects for delete to authenticated using (bucket_id = 'memories' and (storage.foldername(name))[1] = auth.uid()::text);
