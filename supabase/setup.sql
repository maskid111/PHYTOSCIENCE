-- Phytoscience: run once in Supabase > SQL Editor.
-- First create the admin login under Authentication > Users > Add user (tick Auto Confirm User).

do $$ begin
  if not exists (select 1 from auth.users) then
    raise exception 'No login found yet. Go to Authentication > Users > Add user, create the admin login, then run this again.';
  end if;
end $$;

-- Everything the admin panel edits: products, packages, levels, reviews, questions, pages and settings.
create table if not exists public.entries (
  collection text not null check (collection in ('products', 'packages', 'levels', 'reviews', 'faqs', 'pages', 'settings')),
  id text not null check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  position integer not null default 0,
  visible boolean not null default true,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

-- Who may edit. A login that is not listed here can change nothing.
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade
);
insert into public.admins (user_id)
  select id from auth.users where not exists (select 1 from public.admins);

create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.entries enable row level security;
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
revoke all on public.entries from anon, authenticated;
grant select on public.entries to anon, authenticated;
grant insert, update, delete on public.entries to authenticated;

drop policy if exists "Anyone reads what is shown" on public.entries;
create policy "Anyone reads what is shown" on public.entries for select to anon, authenticated
  using (visible or collection in ('products', 'levels') or (select public.is_admin()));
drop policy if exists "Admins add" on public.entries;
create policy "Admins add" on public.entries for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins edit" on public.entries;
create policy "Admins edit" on public.entries for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins delete" on public.entries;
create policy "Admins delete" on public.entries for delete to authenticated using ((select public.is_admin()));

-- Pictures uploaded in the panel.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('pictures', 'pictures', true, 10485760, array['image/webp', 'image/jpeg', 'image/png'])
  on conflict (id) do nothing;
drop policy if exists "Admins see pictures" on storage.objects;
create policy "Admins see pictures" on storage.objects for select to authenticated
  using (bucket_id = 'pictures' and (select public.is_admin()));
drop policy if exists "Admins add pictures" on storage.objects;
create policy "Admins add pictures" on storage.objects for insert to authenticated
  with check (bucket_id = 'pictures' and (select public.is_admin()));
drop policy if exists "Admins delete pictures" on storage.objects;
create policy "Admins delete pictures" on storage.objects for delete to authenticated
  using (bucket_id = 'pictures' and (select public.is_admin()));
