-- Skema Supabase untuk On The Other Zine.
-- Jalankan seluruh berkas ini di Supabase SQL Editor. Aman dijalankan ulang.

-- 1. Profil kreator -----------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9-]{2,90}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  city text not null default '',
  bio text not null default '' check (char_length(bio) <= 600),
  specialty text not null default '',
  avatar_accent text not null default '#1d4fb8',
  instagram text,
  whatsapp text,
  store_url text check (store_url is null or store_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Draf Zine Maker ----------------------------------------------------------
create table if not exists public.zine_projects (
  id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  template_id text not null check (template_id in ('mini-8', 'saddle-stitch', 'poster-fold', 'square-twist', 'tulip-fold', 'folder-tabs', 'flexagon', 'tunnel-book', 'desk-calendar', 'ring-calendar', 'diorama-calendar', 'pocket-comic', 'stitch-card')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Lipat Kincir dan Lipat Tulip ditambahkan belakangan: basis data lama perlu batasan baru.
alter table public.zine_projects drop constraint if exists zine_projects_template_id_check;
alter table public.zine_projects add constraint zine_projects_template_id_check
  check (template_id in ('mini-8', 'saddle-stitch', 'poster-fold', 'square-twist', 'tulip-fold', 'folder-tabs', 'flexagon', 'tunnel-book', 'desk-calendar', 'ring-calendar', 'diorama-calendar', 'pocket-comic', 'stitch-card'));

-- 3. Arsip dan lapak ----------------------------------------------------------
create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  creator_handle text not null,
  creator_name text not null,
  city text not null default '',
  kind text not null check (kind in ('archive-zine', 'shop-zine-print', 'shop-zine-pdf', 'poster', 'preloved-book', 'merch')),
  title text not null check (char_length(title) between 1 and 140),
  tagline text not null default '',
  description text not null default '',
  price_idr integer check (price_idr is null or price_idr >= 0),
  stock_status text not null default 'tersedia' check (stock_status in ('tersedia', 'edisi-terbatas', 'habis', 'arsip')),
  stock_count integer check (stock_count is null or stock_count >= 0),
  book_condition text,
  template_id text,
  paper_spec text,
  edition_note text,
  allow_free_download boolean not null default false,
  preview_page_limit integer not null default 3 check (preview_page_limit >= 1),
  page_count integer not null default 1 check (page_count >= 1),
  cover_data jsonb not null default '{}'::jsonb,
  pages jsonb not null default '[]'::jsonb,
  contact jsonb not null default '{}'::jsonb,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  -- Tabel ini bisa dibaca siapa saja, jadi isi penuh karya berbayar tidak boleh masuk.
  constraint karya_berbayar_hanya_pratinjau check (
    kind = 'archive-zine' or jsonb_array_length(pages) <= preview_page_limit
  )
);

create index if not exists catalog_items_created_at on public.catalog_items (created_at desc);
create index if not exists catalog_items_creator on public.catalog_items (creator_id);

-- Identitas penjual selalu diambil dari profil, bukan dari kiriman browser.
create or replace function public.isi_identitas_kreator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.handle, p.display_name, p.city
    into new.creator_handle, new.creator_name, new.city
    from public.profiles p
   where p.id = new.creator_id;
  return new;
end;
$$;

drop trigger if exists isi_identitas_kreator on public.catalog_items;
create trigger isi_identitas_kreator
  before insert or update on public.catalog_items
  for each row execute function public.isi_identitas_kreator();

-- 4. Laporan konten -----------------------------------------------------------
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  item_id text not null check (char_length(item_id) <= 100),
  reporter_id uuid default auth.uid() references auth.users(id) on delete set null,
  reason text not null check (char_length(reason) <= 200),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

-- Ganti nama atau handle: karya yang sudah terpasang ikut berganti.
create or replace function public.sebarkan_identitas_kreator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.handle, new.display_name, new.city) is distinct from (old.handle, old.display_name, old.city) then
    update public.catalog_items
       set creator_handle = new.handle, creator_name = new.display_name, city = new.city
     where creator_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists sebarkan_identitas_kreator on public.profiles;
create trigger sebarkan_identitas_kreator
  after update on public.profiles
  for each row execute function public.sebarkan_identitas_kreator();

-- 4b. Moderasi -----------------------------------------------------------------
-- Moderator ditambahkan dari SQL Editor:
--   insert into public.moderators (user_id) values ('<uuid dari Authentication > Users>');
create table if not exists public.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references auth.users(id) on delete set null,
  item_id text,
  report_id uuid,
  action text not null check (action in ('sembunyikan', 'tampilkan', 'ditindak', 'diabaikan', 'dibuka-lagi')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.catalog_items add column if not exists hidden_at timestamptz;
alter table public.catalog_items add column if not exists hidden_reason text
  check (hidden_reason is null or char_length(hidden_reason) <= 300);

alter table public.content_reports add column if not exists status text not null default 'baru'
  check (status in ('baru', 'ditindak', 'diabaikan'));
alter table public.content_reports add column if not exists handled_by uuid references auth.users(id) on delete set null;
alter table public.content_reports add column if not exists handled_at timestamptz;
alter table public.content_reports add column if not exists handled_note text
  check (handled_note is null or char_length(handled_note) <= 1000);
create index if not exists content_reports_status on public.content_reports (status, created_at desc);

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.moderators m where m.user_id = (select auth.uid()));
$$;

-- Hanya moderator yang boleh mengubah status sembunyi, bahkan pemilik karya tidak.
create or replace function public.jaga_status_moderasi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    if tg_op = 'INSERT' then
      new.hidden_at := null;
      new.hidden_reason := null;
    else
      new.hidden_at := old.hidden_at;
      new.hidden_reason := old.hidden_reason;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists jaga_status_moderasi on public.catalog_items;
create trigger jaga_status_moderasi
  before insert or update on public.catalog_items
  for each row execute function public.jaga_status_moderasi();

create or replace function public.sembunyikan_karya(p_item uuid, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'Hanya moderator yang boleh menyembunyikan karya.' using errcode = '42501';
  end if;
  if coalesce(trim(p_alasan), '') = '' then
    raise exception 'Tulis alasannya; pemilik karya akan membacanya.' using errcode = '22023';
  end if;
  update public.catalog_items set hidden_at = now(), hidden_reason = left(trim(p_alasan), 300) where id = p_item;
  if not found then
    raise exception 'Karya tidak ditemukan.' using errcode = 'P0002';
  end if;
  update public.content_reports
     set status = 'ditindak', handled_by = auth.uid(), handled_at = now(),
         handled_note = coalesce(handled_note, left(trim(p_alasan), 1000))
   where item_id = p_item::text and status = 'baru';
  insert into public.moderation_log (moderator_id, item_id, action, note)
  values (auth.uid(), p_item::text, 'sembunyikan', left(trim(p_alasan), 1000));
end;
$$;

create or replace function public.tampilkan_karya(p_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'Hanya moderator yang boleh menampilkan karya.' using errcode = '42501';
  end if;
  update public.catalog_items set hidden_at = null, hidden_reason = null where id = p_item;
  if not found then
    raise exception 'Karya tidak ditemukan.' using errcode = 'P0002';
  end if;
  insert into public.moderation_log (moderator_id, item_id, action)
  values (auth.uid(), p_item::text, 'tampilkan');
end;
$$;

create or replace function public.tandai_laporan(p_laporan uuid, p_status text, p_catatan text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'Hanya moderator yang boleh menandai laporan.' using errcode = '42501';
  end if;
  if p_status not in ('baru', 'ditindak', 'diabaikan') then
    raise exception 'Status laporan tidak dikenal.' using errcode = '22023';
  end if;
  update public.content_reports
     set status = p_status,
         handled_by = case when p_status = 'baru' then null else auth.uid() end,
         handled_at = case when p_status = 'baru' then null else now() end,
         handled_note = nullif(left(trim(coalesce(p_catatan, '')), 1000), '')
   where id = p_laporan;
  if not found then
    raise exception 'Laporan tidak ditemukan.' using errcode = 'P0002';
  end if;
  insert into public.moderation_log (moderator_id, report_id, action, note)
  values (auth.uid(), p_laporan, case when p_status = 'baru' then 'dibuka-lagi' else p_status end,
          nullif(left(trim(coalesce(p_catatan, '')), 1000), ''));
end;
$$;

-- 4c. Hapus akun ----------------------------------------------------------------
-- Menghapus akun yang sedang masuk. Profil, karya, dan draf ikut terhapus lewat
-- "on delete cascade"; laporan dan catatan moderasi tersisa tanpa nama akun.
-- Gambarnya dihapus lebih dulu dari browser, karena Storage punya API sendiri.
create or replace function public.hapus_akun()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Masuk dulu untuk menghapus akun.' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- 5. Hak akses ----------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.zine_projects enable row level security;
alter table public.catalog_items enable row level security;
alter table public.content_reports enable row level security;
alter table public.moderators enable row level security;
alter table public.moderation_log enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.catalog_items to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.catalog_items to authenticated;
grant select, insert, update, delete on public.zine_projects to authenticated;
grant insert on public.content_reports to anon, authenticated;
grant select on public.content_reports, public.moderators, public.moderation_log to authenticated;
revoke execute on function public.sembunyikan_karya(uuid, text), public.tampilkan_karya(uuid),
  public.tandai_laporan(uuid, text, text) from public, anon;
revoke execute on function public.hapus_akun() from public, anon;
grant execute on function public.hapus_akun() to authenticated;
grant execute on function public.is_moderator() to anon, authenticated;
grant execute on function public.sembunyikan_karya(uuid, text), public.tampilkan_karya(uuid),
  public.tandai_laporan(uuid, text, text) to authenticated;

drop policy if exists "profil: dibaca semua" on public.profiles;
create policy "profil: dibaca semua" on public.profiles
  for select using (true);

drop policy if exists "profil: buat milik sendiri" on public.profiles;
create policy "profil: buat milik sendiri" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "profil: ubah milik sendiri" on public.profiles;
create policy "profil: ubah milik sendiri" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "draf: milik sendiri" on public.zine_projects;
create policy "draf: milik sendiri" on public.zine_projects
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "karya: dibaca semua" on public.catalog_items;
create policy "karya: dibaca semua" on public.catalog_items
  for select using (
    hidden_at is null or (select auth.uid()) = creator_id or (select public.is_moderator())
  );

drop policy if exists "karya: pasang milik sendiri" on public.catalog_items;
create policy "karya: pasang milik sendiri" on public.catalog_items
  for insert to authenticated with check ((select auth.uid()) = creator_id);

drop policy if exists "karya: ubah milik sendiri" on public.catalog_items;
create policy "karya: ubah milik sendiri" on public.catalog_items
  for update to authenticated
  using ((select auth.uid()) = creator_id) with check ((select auth.uid()) = creator_id);

drop policy if exists "karya: turunkan milik sendiri" on public.catalog_items;
create policy "karya: turunkan milik sendiri" on public.catalog_items
  for delete to authenticated using ((select auth.uid()) = creator_id);

-- Laporan dikirim siapa saja, dibaca dan ditandai moderator (lewat fungsi di 4b).
drop policy if exists "laporan: kirim" on public.content_reports;
create policy "laporan: kirim" on public.content_reports
  for insert with check (
    reporter_id is not distinct from (select auth.uid())
    and status = 'baru' and handled_by is null and handled_at is null and handled_note is null
  );

drop policy if exists "laporan: dibaca moderator" on public.content_reports;
create policy "laporan: dibaca moderator" on public.content_reports
  for select to authenticated using ((select public.is_moderator()));

drop policy if exists "moderator: lihat diri sendiri" on public.moderators;
create policy "moderator: lihat diri sendiri" on public.moderators
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "catatan moderasi: dibaca moderator" on public.moderation_log;
create policy "catatan moderasi: dibaca moderator" on public.moderation_log
  for select to authenticated using ((select public.is_moderator()));

-- 6. Berkas gambar halaman ----------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('karya', 'karya', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "karya: unggah ke folder sendiri" on storage.objects;
create policy "karya: unggah ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Menghapus lewat Storage API butuh izin melihat berkasnya juga.
drop policy if exists "karya: lihat folder sendiri" on storage.objects;
create policy "karya: lihat folder sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "karya: hapus dari folder sendiri" on storage.objects;
create policy "karya: hapus dari folder sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text);
