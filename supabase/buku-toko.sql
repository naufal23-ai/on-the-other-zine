-- Buku toko: dashboard admin On The Other Zine, tahap 1.
-- Jalankan SESUDAH schema.sql, di SQL Editor Supabase. Aman dijalankan ulang.
--
-- Isi tahap 1: staf, akun, jurnal berpasangan, stok barang di rak toko, tabel ongkir,
-- dan pesanan web (keranjang, tahan stok, transfer ke rekening toko).
-- Spesifikasi: docs/dashboard-admin/README.md
--
-- Prinsip:
-- - Uang disimpan dalam rupiah bulat (bigint). Tidak ada pecahan sen.
-- - Jurnal dan kartu stok tidak pernah diubah atau dihapus. Koreksi memakai jurnal balik.
-- - Database menolak jurnal yang tidak seimbang dan jurnal di bulan yang sudah ditutup.
-- - Browser tidak menulis langsung ke tabel buku toko; semuanya lewat fungsi di bawah.
-- - Tabel buku toko tidak punya foreign key ke auth.users, supaya menghapus akun tidak
--   pernah menghapus atau memblokir catatan keuangan. Nama penulis disalin sebagai teks.
--
-- Staf pertama ditambahkan dari SQL Editor:
--   insert into public.staff (user_id, role, name) values ('<uuid>', 'pemilik', 'Nama');

-- 1. Staf -----------------------------------------------------------------------
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('pemilik', 'staf')),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create or replace function public.peran_saya()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.role from public.staff s where s.user_id = (select auth.uid());
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = (select auth.uid()));
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role = 'pemilik');
$$;

create or replace function public.bt_wajib_staf()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_nama text;
begin
  select s.name into v_nama from public.staff s where s.user_id = (select auth.uid());
  if v_nama is null then
    raise exception 'Hanya staf toko yang boleh melakukan ini.' using errcode = '42501';
  end if;
  return v_nama;
end;
$$;

create or replace function public.bt_wajib_pemilik()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_nama text;
begin
  select s.name into v_nama from public.staff s
   where s.user_id = (select auth.uid()) and s.role = 'pemilik';
  if v_nama is null then
    raise exception 'Hanya pemilik toko yang boleh melakukan ini.' using errcode = '42501';
  end if;
  return v_nama;
end;
$$;

-- 2. Akun dan jurnal -------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code ~ '^[0-9]-[0-9]{3}$'),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('aset', 'kewajiban', 'modal', 'pendapatan', 'beban')),
  -- Akun uang: muncul di pilihan "dibayar ke" dan di Kas & bank.
  money_type text check (money_type is null or money_type in ('kas', 'bank', 'e-wallet', 'gateway')),
  -- Akun yang dipakai fungsi otomatis. Tidak bisa dinonaktifkan.
  system_key text unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint akun_uang_selalu_aset check (money_type is null or kind = 'aset')
);

insert into public.accounts (code, name, kind, money_type, system_key) values
  ('1-100', 'Kas tunai', 'aset', 'kas', 'kas'),
  ('1-110', 'Rekening bank', 'aset', 'bank', 'bank'),
  ('1-200', 'Persediaan barang', 'aset', null, 'persediaan'),
  ('2-100', 'Utang ke kreator', 'kewajiban', null, 'utang-kreator'),
  ('3-100', 'Modal pemilik', 'modal', null, 'modal'),
  ('4-100', 'Penjualan barang sendiri', 'pendapatan', null, 'penjualan'),
  ('4-200', 'Komisi titipan', 'pendapatan', null, 'komisi'),
  ('4-300', 'Ongkir dari pembeli', 'pendapatan', null, 'ongkir-masuk'),
  ('5-100', 'Harga pokok penjualan', 'beban', null, 'hpp'),
  ('5-200', 'Biaya kirim', 'beban', null, 'ongkir-keluar'),
  ('5-300', 'Selisih stok', 'beban', null, 'selisih-stok')
on conflict (system_key) do nothing;

create or replace function public.bt_akun(p_key text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id from public.accounts a where a.system_key = p_key;
$$;

create table if not exists public.period_closings (
  month date primary key check (extract(day from month) = 1),
  closed_by_name text not null,
  closed_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  entry_date date not null,
  description text not null check (char_length(description) between 1 and 300),
  source text not null check (source in ('manual', 'pesanan', 'stok', 'pembalikan')),
  order_id uuid,
  reverses uuid unique references public.journal_entries(id),
  created_by uuid,
  created_by_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists journal_entries_date on public.journal_entries (entry_date desc, number desc);

create table if not exists public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.journal_entries(id),
  account_id uuid not null references public.accounts(id),
  debit bigint not null default 0 check (debit >= 0),
  credit bigint not null default 0 check (credit >= 0),
  -- Handle kreator untuk baris utang ke kreator, supaya saldo per kreator bisa dihitung.
  party text,
  memo text check (memo is null or char_length(memo) <= 200),
  constraint satu_sisi check ((debit > 0) <> (credit > 0))
);
create index if not exists journal_lines_entry on public.journal_lines (entry_id);
create index if not exists journal_lines_account on public.journal_lines (account_id);

-- Hari ini menurut jam toko (WIB).
create or replace function public.bt_hari_ini()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Jakarta')::date;
$$;

create or replace function public.bt_tolak_ubah()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Catatan di % tidak bisa diubah atau dihapus. Pakai jurnal balik.', tg_table_name
    using errcode = '42501';
end;
$$;

drop trigger if exists tolak_ubah on public.journal_entries;
create trigger tolak_ubah before update or delete on public.journal_entries
  for each row execute function public.bt_tolak_ubah();
drop trigger if exists tolak_kosongkan on public.journal_entries;
create trigger tolak_kosongkan before truncate on public.journal_entries
  for each statement execute function public.bt_tolak_ubah();
drop trigger if exists tolak_ubah on public.journal_lines;
create trigger tolak_ubah before update or delete on public.journal_lines
  for each row execute function public.bt_tolak_ubah();
drop trigger if exists tolak_kosongkan on public.journal_lines;
create trigger tolak_kosongkan before truncate on public.journal_lines
  for each statement execute function public.bt_tolak_ubah();

create or replace function public.bt_cek_bulan_terbuka()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.period_closings p where p.month = date_trunc('month', new.entry_date)::date) then
    raise exception 'Buku bulan % sudah ditutup. Catat di bulan berjalan.', to_char(new.entry_date, 'MM-YYYY')
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists cek_bulan_terbuka on public.journal_entries;
create trigger cek_bulan_terbuka before insert on public.journal_entries
  for each row execute function public.bt_cek_bulan_terbuka();

-- Diperiksa saat transaksi selesai, supaya semua baris satu jurnal sudah masuk.
create or replace function public.bt_cek_seimbang()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  -- Lewat jsonb, karena PL/pgSQL menolak new.entry_id di tabel yang tidak punya kolom itu.
  v_entry uuid := coalesce(to_jsonb(new)->>'entry_id', to_jsonb(new)->>'id')::uuid;
  v_debit bigint;
  v_kredit bigint;
  v_baris integer;
begin
  select coalesce(sum(l.debit), 0), coalesce(sum(l.credit), 0), count(*)
    into v_debit, v_kredit, v_baris
    from public.journal_lines l where l.entry_id = v_entry;
  if v_baris < 2 then
    raise exception 'Jurnal butuh paling sedikit dua baris.' using errcode = '23514';
  end if;
  if v_debit <> v_kredit then
    raise exception 'Jurnal tidak seimbang: debit % dan kredit %.', v_debit, v_kredit using errcode = '23514';
  end if;
  return null;
end;
$$;

drop trigger if exists cek_seimbang on public.journal_entries;
create constraint trigger cek_seimbang after insert on public.journal_entries
  deferrable initially deferred for each row execute function public.bt_cek_seimbang();
drop trigger if exists cek_seimbang on public.journal_lines;
create constraint trigger cek_seimbang after insert on public.journal_lines
  deferrable initially deferred for each row execute function public.bt_cek_seimbang();

-- Membuat satu jurnal dari baris JSON: [{"account": uuid, "debit": n, "credit": n, "party": text, "memo": text}].
create or replace function public.bt_posting(
  p_tanggal date, p_keterangan text, p_sumber text, p_baris jsonb,
  p_order uuid default null, p_membalik uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_nama text;
begin
  select s.name into v_nama from public.staff s where s.user_id = (select auth.uid());
  insert into public.journal_entries (entry_date, description, source, order_id, reverses, created_by, created_by_name)
  values (p_tanggal, left(trim(p_keterangan), 300), p_sumber, p_order, p_membalik, (select auth.uid()),
          coalesce(v_nama, 'Pembeli di web'))
  returning id into v_id;
  insert into public.journal_lines (entry_id, account_id, debit, credit, party, memo)
  select v_id, (b->>'account')::uuid, coalesce((b->>'debit')::bigint, 0), coalesce((b->>'credit')::bigint, 0),
         nullif(b->>'party', ''), nullif(left(b->>'memo', 200), '')
    from jsonb_array_elements(p_baris) b
   where coalesce((b->>'debit')::bigint, 0) <> 0 or coalesce((b->>'credit')::bigint, 0) <> 0;
  return v_id;
end;
$$;

-- 3. Pengaturan toko dan ongkir ------------------------------------------------
create table if not exists public.store_settings (
  id boolean primary key default true check (id),
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  bank_label text not null default '' check (char_length(bank_label) <= 80),
  bank_account text not null default '' check (char_length(bank_account) <= 40),
  bank_holder text not null default '' check (char_length(bank_holder) <= 80),
  origin_city text not null default '' check (char_length(origin_city) <= 80),
  hold_hours integer not null default 24 check (hold_hours between 1 and 72),
  default_commission_pct numeric(5,2) check (default_commission_pct is null or default_commission_pct between 0 and 100),
  -- Akun tempat transfer pembeli masuk.
  receiving_account uuid references public.accounts(id)
);
insert into public.store_settings (id, receiving_account)
values (true, public.bt_akun('bank'))
on conflict (id) do nothing;

-- Tarif ongkir buatan admin: kilo pertama + tiap kilo berikutnya, per provinsi tujuan.
create table if not exists public.shipping_rates (
  province text primary key check (char_length(province) between 1 and 60),
  first_kg bigint not null check (first_kg >= 0),
  next_kg bigint not null check (next_kg >= 0),
  eta text not null default '' check (char_length(eta) <= 40),
  updated_at timestamptz not null default now()
);

create or replace function public.hitung_ongkir(p_provinsi text, p_gram integer)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select r.first_kg + r.next_kg * (greatest(1, ceil(greatest(p_gram, 1) / 1000.0)::integer) - 1)
    from public.shipping_rates r where r.province = p_provinsi;
$$;

-- Yang boleh dilihat pembeli: nomor WhatsApp, rekening tujuan, lama tahan stok.
create or replace function public.info_toko()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'whatsapp', s.whatsapp, 'bankLabel', s.bank_label, 'bankAccount', s.bank_account,
    'bankHolder', s.bank_holder, 'holdHours', s.hold_hours,
    'siap', s.whatsapp <> '' and s.bank_account <> '' and exists (select 1 from public.shipping_rates))
  from public.store_settings s where s.id;
$$;

-- 4. Stok barang di rak toko ---------------------------------------------------
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  -- Kalau karya diturunkan atau akun kreator dihapus, kartu stoknya tetap ada.
  catalog_item_id uuid unique references public.catalog_items(id) on delete set null,
  title text not null,
  creator_handle text not null,
  creator_name text not null,
  ownership text not null check (ownership in ('milik-toko', 'titipan')),
  on_hand integer not null default 0 check (on_hand >= 0),
  held integer not null default 0 check (held >= 0),
  -- Nilai persediaan (harga pokok total). Titipan bukan aset toko, jadi selalu 0.
  value bigint not null default 0 check (value >= 0),
  weight_grams integer not null check (weight_grams between 1 and 30000),
  commission_pct numeric(5,2) check (commission_pct is null or commission_pct between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint tahanan_tidak_melebihi_rak check (held <= on_hand),
  constraint titipan_tanpa_nilai check (ownership = 'milik-toko' or value = 0),
  constraint titipan_punya_komisi check (ownership = 'milik-toko' or commission_pct is not null),
  constraint stok_habis_tanpa_nilai check (on_hand > 0 or value = 0)
);

create table if not exists public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  inventory_item_id uuid not null references public.inventory_items(id),
  kind text not null check (kind in ('masuk', 'terjual', 'batal-jual', 'penyesuaian')),
  qty integer not null check (qty <> 0),
  value_change bigint not null default 0,
  on_hand_after integer not null,
  value_after bigint not null,
  order_id uuid,
  entry_id uuid,
  note text check (note is null or char_length(note) <= 200),
  created_by_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists stock_moves_item on public.stock_moves (inventory_item_id, created_at desc);

drop trigger if exists tolak_ubah on public.stock_moves;
create trigger tolak_ubah before update or delete on public.stock_moves
  for each row execute function public.bt_tolak_ubah();
drop trigger if exists tolak_kosongkan on public.stock_moves;
create trigger tolak_kosongkan before truncate on public.stock_moves
  for each statement execute function public.bt_tolak_ubah();

-- Stok di web = di rak dikurangi yang ditahan. Hanya fungsi ini yang menulisnya
-- untuk barang di rak toko; kreator tidak bisa mengubahnya dari halaman karya.
create or replace function public.bt_segarkan_stok_web(p_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.inventory_items;
  v_sisa integer;
begin
  select * into v_inv from public.inventory_items i where i.id = p_item;
  if v_inv.catalog_item_id is null or not v_inv.active then
    return;
  end if;
  v_sisa := v_inv.on_hand - v_inv.held;
  perform set_config('buku_toko.sinkron', '1', true);
  update public.catalog_items c
     set stock_count = v_sisa,
         stock_status = case
           when v_sisa = 0 then 'habis'
           when c.stock_status in ('tersedia', 'edisi-terbatas') then c.stock_status
           else 'tersedia' end
   where c.id = v_inv.catalog_item_id;
  perform set_config('buku_toko.sinkron', '', true);
end;
$$;

create or replace function public.bt_jaga_stok_rak()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('buku_toko.sinkron', true), '') = '1' then
    return new;
  end if;
  if (new.stock_count is distinct from old.stock_count or new.stock_status is distinct from old.stock_status)
     and exists (select 1 from public.inventory_items i where i.catalog_item_id = old.id and i.active) then
    raise exception 'Stok barang ini dipegang toko. Hubungi admin toko untuk mengubahnya.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists jaga_stok_rak on public.catalog_items;
create trigger jaga_stok_rak before update on public.catalog_items
  for each row execute function public.bt_jaga_stok_rak();

-- 5. Pesanan ---------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  -- Pembeli melihat pesanannya lewat tautan berisi token ini, tanpa harus punya akun.
  access_token uuid not null default gen_random_uuid(),
  channel text not null check (channel in ('web', 'pameran')),
  status text not null check (status in ('menunggu-bayar', 'kedaluwarsa', 'lunas', 'dikirim', 'batal')),
  buyer_user_id uuid,
  buyer_name text not null check (char_length(buyer_name) between 1 and 80),
  buyer_phone text not null default '' check (buyer_phone ~ '^[0-9]{0,15}$'),
  address text not null default '' check (char_length(address) <= 500),
  province text,
  postal_code text not null default '' check (postal_code ~ '^[0-9]{0,5}$'),
  note text not null default '' check (char_length(note) <= 300),
  weight_grams integer not null default 0,
  subtotal bigint not null check (subtotal >= 0),
  shipping bigint not null default 0 check (shipping >= 0),
  total bigint not null check (total = subtotal + shipping),
  hold_until timestamptz,
  paid_at timestamptz,
  paid_account uuid references public.accounts(id),
  paid_entry uuid references public.journal_entries(id),
  shipped_at timestamptz,
  tracking_no text check (tracking_no is null or char_length(tracking_no) <= 60),
  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 300),
  cancel_entry uuid references public.journal_entries(id),
  created_at timestamptz not null default now()
);
create index if not exists orders_status on public.orders (status, created_at desc);
create index if not exists orders_phone_open on public.orders (buyer_phone) where status = 'menunggu-bayar';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  inventory_item_id uuid not null references public.inventory_items(id),
  title text not null,
  creator_handle text not null,
  ownership text not null check (ownership in ('milik-toko', 'titipan')),
  qty integer not null check (qty between 1 and 10),
  unit_price bigint not null check (unit_price >= 0),
  weight_grams integer not null,
  commission_pct numeric(5,2),
  -- Harga pokok yang keluar saat lunas (rata-rata bergerak). Null sampai lunas.
  cost_out bigint
);
create index if not exists order_items_order on public.order_items (order_id);

create or replace function public.bt_nomor_pesanan(p_number bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'OZ-' || p_number::text;
$$;

-- Melepas tahanan pesanan yang lewat batas waktu. Aman dipanggil kapan saja dan oleh siapa saja.
-- Untuk pelepasan tepat waktu tanpa menunggu kunjungan berikutnya, jadwalkan dengan pg_cron:
--   select cron.schedule('lepas-tahanan', '*/10 * * * *', 'select public.lepas_tahanan_kedaluwarsa()');
create or replace function public.lepas_tahanan_kedaluwarsa()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order uuid;
  v_baris record;
  v_jumlah integer := 0;
begin
  for v_order in
    select o.id from public.orders o
     where o.status = 'menunggu-bayar' and o.hold_until < now()
     order by o.id
     for update skip locked
  loop
    for v_baris in
      select oi.inventory_item_id, sum(oi.qty)::integer as qty
        from public.order_items oi where oi.order_id = v_order
       group by oi.inventory_item_id order by oi.inventory_item_id
    loop
      update public.inventory_items set held = held - v_baris.qty where id = v_baris.inventory_item_id;
      perform public.bt_segarkan_stok_web(v_baris.inventory_item_id);
    end loop;
    update public.orders set status = 'kedaluwarsa' where id = v_order;
    v_jumlah := v_jumlah + 1;
  end loop;
  return v_jumlah;
end;
$$;

-- Pesanan dari keranjang web. Dipanggil pembeli (boleh tanpa akun).
-- p_items: [{"catalogItemId": uuid, "qty": n}]
-- p_pembeli: {"name", "phone", "address", "province", "postalCode", "note"}
-- Harga, berat, dan ongkir selalu dihitung di sini, tidak pernah dari browser.
create or replace function public.buat_pesanan(p_items jsonb, p_pembeli jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_toko public.store_settings;
  v_nama text := trim(coalesce(p_pembeli->>'name', ''));
  v_hp text := regexp_replace(coalesce(p_pembeli->>'phone', ''), '\D', '', 'g');
  v_alamat text := trim(coalesce(p_pembeli->>'address', ''));
  v_provinsi text := trim(coalesce(p_pembeli->>'province', ''));
  v_kodepos text := regexp_replace(coalesce(p_pembeli->>'postalCode', ''), '\D', '', 'g');
  v_catatan text := left(trim(coalesce(p_pembeli->>'note', '')), 300);
  v_minta record;
  v_inv public.inventory_items;
  v_karya public.catalog_items;
  v_order public.orders;
  v_subtotal bigint := 0;
  v_gram integer := 0;
  v_ongkir bigint;
begin
  perform public.lepas_tahanan_kedaluwarsa();
  select * into v_toko from public.store_settings where id;

  if v_hp like '0%' then v_hp := '62' || substr(v_hp, 2);
  elsif v_hp like '8%' then v_hp := '62' || v_hp; end if;

  if v_nama = '' or char_length(v_nama) > 80 then
    raise exception 'Tulis nama penerima.' using errcode = '22023';
  end if;
  if char_length(v_hp) not between 10 and 15 then
    raise exception 'Nomor WhatsApp belum benar.' using errcode = '22023';
  end if;
  if char_length(v_alamat) not between 10 and 500 then
    raise exception 'Tulis alamat lengkap: jalan, nomor, kecamatan, kota.' using errcode = '22023';
  end if;
  if char_length(v_kodepos) not in (0, 5) then
    raise exception 'Kode pos terdiri dari 5 angka.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjangnya kosong.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 10 then
    raise exception 'Paling banyak 10 macam barang dalam satu pesanan.' using errcode = '22023';
  end if;
  if (select count(*) from public.orders o where o.buyer_phone = v_hp and o.status = 'menunggu-bayar') >= 3 then
    raise exception 'Nomor ini masih punya 3 pesanan yang belum dibayar. Selesaikan atau tunggu tahanannya lepas.'
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.shipping_rates r where r.province = v_provinsi) then
    raise exception 'Ongkir ke provinsi ini belum diatur. Tanyakan ke toko lewat WhatsApp.' using errcode = '22023';
  end if;

  insert into public.orders (channel, status, buyer_user_id, buyer_name, buyer_phone, address, province,
                             postal_code, note, subtotal, shipping, total, hold_until)
  values ('web', 'menunggu-bayar', (select auth.uid()), v_nama, v_hp, v_alamat, v_provinsi,
          v_kodepos, v_catatan, 0, 0, 0, now() + make_interval(hours => v_toko.hold_hours))
  returning * into v_order;

  -- Dikunci berurutan menurut id supaya dua pesanan bersamaan tidak saling menunggu.
  for v_minta in
    select (x->>'catalogItemId')::uuid as karya, sum((x->>'qty')::integer)::integer as qty
      from jsonb_array_elements(p_items) x
     group by 1 order by 1
  loop
    if v_minta.karya is null or v_minta.qty is null or v_minta.qty not between 1 and 10 then
      raise exception 'Jumlah tiap barang 1 sampai 10.' using errcode = '22023';
    end if;
    select * into v_inv from public.inventory_items i
     where i.catalog_item_id = v_minta.karya and i.active for update;
    select * into v_karya from public.catalog_items c where c.id = v_minta.karya;
    if v_inv.id is null or v_karya.id is null or v_karya.hidden_at is not null or v_karya.price_idr is null then
      raise exception 'Ada barang yang tidak bisa dipesan lewat toko. Hapus dari keranjang, lalu coba lagi.'
        using errcode = '22023';
    end if;
    if v_inv.on_hand - v_inv.held < v_minta.qty then
      raise exception '"%" tinggal %.', v_inv.title, v_inv.on_hand - v_inv.held using errcode = '22023';
    end if;
    update public.inventory_items set held = held + v_minta.qty where id = v_inv.id;
    insert into public.order_items (order_id, inventory_item_id, title, creator_handle, ownership, qty,
                                    unit_price, weight_grams, commission_pct)
    values (v_order.id, v_inv.id, v_karya.title, v_karya.creator_handle, v_inv.ownership, v_minta.qty,
            v_karya.price_idr, v_inv.weight_grams, v_inv.commission_pct);
    v_subtotal := v_subtotal + v_karya.price_idr * v_minta.qty;
    v_gram := v_gram + v_inv.weight_grams * v_minta.qty;
    perform public.bt_segarkan_stok_web(v_inv.id);
  end loop;

  v_ongkir := public.hitung_ongkir(v_provinsi, v_gram);
  update public.orders
     set subtotal = v_subtotal, shipping = v_ongkir, total = v_subtotal + v_ongkir, weight_grams = v_gram
   where id = v_order.id;

  return jsonb_build_object('id', v_order.id, 'token', v_order.access_token,
                            'number', public.bt_nomor_pesanan(v_order.number));
end;
$$;

-- Halaman "Stoknya kami tahan untukmu". Butuh id dan token dari tautan pesanan.
create or replace function public.lihat_pesanan(p_id uuid, p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'number', public.bt_nomor_pesanan(o.number), 'status', o.status, 'holdUntil', o.hold_until,
    'buyerName', o.buyer_name, 'province', o.province, 'subtotal', o.subtotal, 'shipping', o.shipping,
    'total', o.total, 'weightGrams', o.weight_grams, 'trackingNo', o.tracking_no,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('title', oi.title, 'qty', oi.qty,
                'unitPrice', oi.unit_price) order by oi.title), '[]'::jsonb)
                from public.order_items oi where oi.order_id = o.id),
    'toko', public.info_toko())
  from public.orders o where o.id = p_id and o.access_token = p_token;
$$;

-- Membukukan pesanan yang sudah dibayar: jurnal penjualan, harga pokok, dan stok keluar.
create or replace function public.bt_bukukan_lunas(p_order uuid, p_akun uuid, p_nama text, p_ditahan boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_baris record;
  v_inv public.inventory_items;
  v_pokok bigint;
  v_komisi bigint;
  v_lines jsonb := '[]'::jsonb;
  v_entry uuid;
  v_gerak jsonb := '[]'::jsonb;
  v_g jsonb;
begin
  select * into v_order from public.orders where id = p_order;

  if not exists (select 1 from public.accounts a where a.id = p_akun and a.money_type is not null and a.active) then
    raise exception 'Pilih akun uang tempat pembayaran masuk.' using errcode = '22023';
  end if;

  v_lines := v_lines || jsonb_build_object('account', p_akun, 'debit', v_order.total);
  v_lines := v_lines || jsonb_build_object('account', public.bt_akun('ongkir-masuk'), 'credit', v_order.shipping);

  for v_baris in
    select * from public.order_items oi where oi.order_id = p_order order by oi.inventory_item_id, oi.id
  loop
    select * into v_inv from public.inventory_items i where i.id = v_baris.inventory_item_id for update;
    if not p_ditahan and v_inv.on_hand - v_inv.held < v_baris.qty then
      raise exception 'Tahanan pesanan ini sudah lepas dan "%" tinggal %.', v_inv.title, v_inv.on_hand - v_inv.held
        using errcode = '22023';
    end if;

    if v_baris.ownership = 'milik-toko' then
      -- Rata-rata bergerak: barang terakhir membawa sisa nilai, jadi tidak ada sisa pembulatan.
      v_pokok := case when v_inv.on_hand = v_baris.qty then v_inv.value
                      else round(v_inv.value::numeric * v_baris.qty / v_inv.on_hand)::bigint end;
      v_lines := v_lines
        || jsonb_build_object('account', public.bt_akun('penjualan'), 'credit', v_baris.unit_price * v_baris.qty,
                              'memo', v_baris.title)
        || jsonb_build_object('account', public.bt_akun('hpp'), 'debit', v_pokok, 'memo', v_baris.title)
        || jsonb_build_object('account', public.bt_akun('persediaan'), 'credit', v_pokok, 'memo', v_baris.title);
    else
      v_pokok := 0;
      v_komisi := round(v_baris.unit_price * v_baris.qty * v_baris.commission_pct / 100)::bigint;
      v_lines := v_lines
        || jsonb_build_object('account', public.bt_akun('komisi'), 'credit', v_komisi, 'memo', v_baris.title)
        || jsonb_build_object('account', public.bt_akun('utang-kreator'),
                              'credit', v_baris.unit_price * v_baris.qty - v_komisi,
                              'party', v_baris.creator_handle, 'memo', v_baris.title);
    end if;

    update public.order_items set cost_out = v_pokok where id = v_baris.id;
    update public.inventory_items
       set on_hand = on_hand - v_baris.qty,
           held = held - case when p_ditahan then v_baris.qty else 0 end,
           value = value - v_pokok
     where id = v_inv.id
     returning * into v_inv;
    v_gerak := v_gerak || jsonb_build_object('item', v_inv.id, 'qty', -v_baris.qty, 'value', -v_pokok,
                                             'onHand', v_inv.on_hand, 'valueAfter', v_inv.value);
    perform public.bt_segarkan_stok_web(v_inv.id);
  end loop;

  v_entry := public.bt_posting(public.bt_hari_ini(), 'Pesanan ' || public.bt_nomor_pesanan(v_order.number) ||
                               ', ' || v_order.buyer_name, 'pesanan', v_lines, p_order);
  for v_g in select * from jsonb_array_elements(v_gerak) loop
    insert into public.stock_moves (inventory_item_id, kind, qty, value_change, on_hand_after, value_after,
                                    order_id, entry_id, created_by_name)
    values ((v_g->>'item')::uuid, 'terjual', (v_g->>'qty')::integer, (v_g->>'value')::bigint,
            (v_g->>'onHand')::integer, (v_g->>'valueAfter')::bigint, p_order, v_entry, p_nama);
  end loop;
  update public.orders
     set status = 'lunas', paid_at = now(), paid_account = p_akun, paid_entry = v_entry, hold_until = null
   where id = p_order;
  return v_entry;
end;
$$;

create or replace function public.tandai_lunas(p_order uuid, p_akun uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := public.bt_wajib_staf();
  v_status text;
begin
  select status into v_status from public.orders where id = p_order for update;
  if v_status is null then
    raise exception 'Pesanan tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_status not in ('menunggu-bayar', 'kedaluwarsa') then
    raise exception 'Pesanan ini sudah %.', v_status using errcode = '22023';
  end if;
  return public.bt_bukukan_lunas(p_order,
    coalesce(p_akun, (select s.receiving_account from public.store_settings s where s.id)), v_nama,
    v_status = 'menunggu-bayar');
end;
$$;

create or replace function public.tandai_dikirim(p_order uuid, p_resi text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.bt_wajib_staf();
  update public.orders
     set status = 'dikirim', shipped_at = now(), tracking_no = nullif(left(trim(coalesce(p_resi, '')), 60), '')
   where id = p_order and status = 'lunas';
  if not found then
    raise exception 'Hanya pesanan lunas yang bisa ditandai dikirim.' using errcode = '22023';
  end if;
end;
$$;

-- Batal sebelum lunas: tahanan dilepas. Batal sesudah lunas: jurnal balik (uang kembali ke
-- pembeli dari akun yang sama) dan, kalau barangnya kembali, stok masuk lagi dengan harga pokok semula.
create or replace function public.batalkan_pesanan(p_order uuid, p_alasan text, p_stok_kembali boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := public.bt_wajib_staf();
  v_order public.orders;
  v_baris record;
  v_inv public.inventory_items;
  v_balik uuid;
begin
  if coalesce(trim(p_alasan), '') = '' then
    raise exception 'Tulis alasan pembatalan.' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null then
    raise exception 'Pesanan tidak ditemukan.' using errcode = 'P0002';
  end if;

  if v_order.status = 'menunggu-bayar' then
    for v_baris in
      select oi.inventory_item_id, sum(oi.qty)::integer as qty from public.order_items oi
       where oi.order_id = p_order group by 1 order by 1
    loop
      update public.inventory_items set held = held - v_baris.qty where id = v_baris.inventory_item_id;
      perform public.bt_segarkan_stok_web(v_baris.inventory_item_id);
    end loop;
  elsif v_order.status in ('lunas', 'dikirim') then
    v_balik := public.bt_posting(
      public.bt_hari_ini(),
      'Batal ' || public.bt_nomor_pesanan(v_order.number) || ': ' || left(trim(p_alasan), 200),
      'pembalikan',
      (select jsonb_agg(jsonb_build_object('account', l.account_id, 'debit', l.credit, 'credit', l.debit,
                                           'party', l.party, 'memo', l.memo))
         from public.journal_lines l where l.entry_id = v_order.paid_entry),
      p_order, v_order.paid_entry);
    for v_baris in
      select * from public.order_items oi where oi.order_id = p_order order by oi.inventory_item_id, oi.id
    loop
      if p_stok_kembali then
        update public.inventory_items
           set on_hand = on_hand + v_baris.qty, value = value + coalesce(v_baris.cost_out, 0)
         where id = v_baris.inventory_item_id
         returning * into v_inv;
        insert into public.stock_moves (inventory_item_id, kind, qty, value_change, on_hand_after, value_after,
                                        order_id, entry_id, note, created_by_name)
        values (v_inv.id, 'batal-jual', v_baris.qty, coalesce(v_baris.cost_out, 0), v_inv.on_hand, v_inv.value,
                p_order, v_balik, left(trim(p_alasan), 200), v_nama);
        perform public.bt_segarkan_stok_web(v_inv.id);
      elsif v_baris.ownership = 'milik-toko' and coalesce(v_baris.cost_out, 0) > 0 then
        -- Uang kembali tapi barang tidak: jurnal balik sudah mengembalikan nilai ke persediaan,
        -- jadi nilainya dibebankan lagi sebagai selisih stok.
        perform public.bt_posting(public.bt_hari_ini(),
          'Barang ' || public.bt_nomor_pesanan(v_order.number) || ' tidak kembali', 'stok',
          jsonb_build_array(
            jsonb_build_object('account', public.bt_akun('selisih-stok'), 'debit', v_baris.cost_out, 'memo', v_baris.title),
            jsonb_build_object('account', public.bt_akun('persediaan'), 'credit', v_baris.cost_out, 'memo', v_baris.title)),
          p_order);
      end if;
    end loop;
  else
    raise exception 'Pesanan ini sudah %.', v_order.status using errcode = '22023';
  end if;

  update public.orders
     set status = 'batal', cancelled_at = now(), cancel_reason = left(trim(p_alasan), 300),
         cancel_entry = v_balik, hold_until = null
   where id = p_order;
end;
$$;

-- Penjualan langsung di pameran atau toko: dibayar saat itu, tanpa ongkir dan tanpa tahanan.
-- p_items: [{"inventoryItemId": uuid, "qty": n, "unitPrice": n}]; harga boleh beda dari harga web.
create or replace function public.catat_penjualan_langsung(p_items jsonb, p_akun uuid, p_pembeli text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := public.bt_wajib_staf();
  v_order public.orders;
  v_minta record;
  v_inv public.inventory_items;
  v_subtotal bigint := 0;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Belum ada barang yang dijual.' using errcode = '22023';
  end if;
  insert into public.orders (channel, status, buyer_name, subtotal, shipping, total)
  values ('pameran', 'menunggu-bayar', coalesce(nullif(left(trim(coalesce(p_pembeli, '')), 80), ''), 'Pembeli langsung'),
          0, 0, 0)
  returning * into v_order;
  for v_minta in
    select (x->>'inventoryItemId')::uuid as barang, (x->>'qty')::integer as qty, (x->>'unitPrice')::bigint as harga
      from jsonb_array_elements(p_items) x order by 1
  loop
    if v_minta.qty is null or v_minta.qty not between 1 and 10 or v_minta.harga is null or v_minta.harga < 0 then
      raise exception 'Jumlah tiap barang 1 sampai 10, dan harganya diisi.' using errcode = '22023';
    end if;
    select * into v_inv from public.inventory_items i where i.id = v_minta.barang;
    if v_inv.id is null then
      raise exception 'Barang tidak ditemukan.' using errcode = 'P0002';
    end if;
    insert into public.order_items (order_id, inventory_item_id, title, creator_handle, ownership, qty,
                                    unit_price, weight_grams, commission_pct)
    values (v_order.id, v_inv.id, v_inv.title, v_inv.creator_handle, v_inv.ownership, v_minta.qty,
            v_minta.harga, v_inv.weight_grams, v_inv.commission_pct);
    v_subtotal := v_subtotal + v_minta.harga * v_minta.qty;
  end loop;
  update public.orders set subtotal = v_subtotal, total = v_subtotal where id = v_order.id;
  perform public.bt_bukukan_lunas(v_order.id, p_akun, v_nama, false);
  return jsonb_build_object('id', v_order.id, 'number', public.bt_nomor_pesanan(v_order.number));
end;
$$;

-- 6. Kartu stok: daftar, masuk, dan hitung ulang ---------------------------------
-- Menaruh karya dari lapak ke rak toko. Mulai dengan 0 di rak; isi lewat catat_stok_masuk.
create or replace function public.daftarkan_barang(
  p_karya uuid, p_kepemilikan text, p_berat_gram integer, p_komisi numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_karya public.catalog_items;
  v_id uuid;
begin
  perform public.bt_wajib_staf();
  select * into v_karya from public.catalog_items where id = p_karya;
  if v_karya.id is null then
    raise exception 'Karya tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_karya.kind not in ('shop-zine-print', 'poster', 'preloved-book', 'merch') then
    raise exception 'Hanya barang fisik yang bisa ditaruh di rak toko.' using errcode = '22023';
  end if;
  if p_kepemilikan = 'titipan' and p_komisi is null then
    raise exception 'Isi persen komisi untuk barang titipan.' using errcode = '22023';
  end if;
  insert into public.inventory_items (catalog_item_id, title, creator_handle, creator_name, ownership,
                                      weight_grams, commission_pct)
  values (v_karya.id, v_karya.title, v_karya.creator_handle, v_karya.creator_name, p_kepemilikan,
          p_berat_gram, case when p_kepemilikan = 'titipan' then p_komisi end)
  on conflict (catalog_item_id) do update
     set active = true, ownership = excluded.ownership, weight_grams = excluded.weight_grams,
         commission_pct = excluded.commission_pct
   where public.inventory_items.on_hand = 0 or public.inventory_items.ownership = excluded.ownership
  returning id into v_id;
  if v_id is null then
    raise exception 'Kepemilikan tidak bisa diganti selama barangnya masih ada di rak.' using errcode = '22023';
  end if;
  perform public.bt_segarkan_stok_web(v_id);
  return v_id;
end;
$$;

-- Barang masuk rak. Milik toko: nilai persediaan bertambah, dibayar dari p_akun
-- (akun uang, atau modal kalau dibawa pemilik). Titipan: hanya jumlahnya.
create or replace function public.catat_stok_masuk(
  p_barang uuid, p_jumlah integer, p_harga_total bigint default 0, p_akun uuid default null, p_catatan text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := public.bt_wajib_staf();
  v_inv public.inventory_items;
  v_entry uuid;
begin
  if p_jumlah is null or p_jumlah not between 1 and 100000 then
    raise exception 'Jumlah masuk 1 sampai 100.000.' using errcode = '22023';
  end if;
  select * into v_inv from public.inventory_items where id = p_barang for update;
  if v_inv.id is null then
    raise exception 'Barang tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_inv.ownership = 'milik-toko' then
    if coalesce(p_harga_total, 0) <= 0 then
      raise exception 'Isi harga beli totalnya.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.accounts a where a.id = p_akun and a.active
                    and (a.money_type is not null or a.system_key = 'modal')) then
      raise exception 'Pilih akun uang yang dipakai membayar, atau modal pemilik.' using errcode = '22023';
    end if;
    v_entry := public.bt_posting(public.bt_hari_ini(), 'Stok masuk: ' || v_inv.title, 'stok',
      jsonb_build_array(
        jsonb_build_object('account', public.bt_akun('persediaan'), 'debit', p_harga_total, 'memo', v_inv.title),
        jsonb_build_object('account', p_akun, 'credit', p_harga_total, 'memo', v_inv.title)));
  end if;
  update public.inventory_items
     set on_hand = on_hand + p_jumlah,
         value = value + case when ownership = 'milik-toko' then p_harga_total else 0 end
   where id = p_barang
   returning * into v_inv;
  insert into public.stock_moves (inventory_item_id, kind, qty, value_change, on_hand_after, value_after,
                                  entry_id, note, created_by_name)
  values (v_inv.id, 'masuk', p_jumlah, case when v_inv.ownership = 'milik-toko' then p_harga_total else 0 end,
          v_inv.on_hand, v_inv.value, v_entry, nullif(left(trim(coalesce(p_catatan, '')), 200), ''), v_nama);
  perform public.bt_segarkan_stok_web(v_inv.id);
end;
$$;

-- Hitung ulang rak (stok opname). Selisih barang milik toko dibukukan dengan harga pokok rata-rata.
create or replace function public.sesuaikan_stok(p_barang uuid, p_hasil_hitung integer, p_catatan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := public.bt_wajib_staf();
  v_inv public.inventory_items;
  v_selisih integer;
  v_nilai bigint := 0;
  v_entry uuid;
begin
  if coalesce(trim(p_catatan), '') = '' then
    raise exception 'Tulis sebab selisihnya.' using errcode = '22023';
  end if;
  select * into v_inv from public.inventory_items where id = p_barang for update;
  if v_inv.id is null then
    raise exception 'Barang tidak ditemukan.' using errcode = 'P0002';
  end if;
  if p_hasil_hitung is null or p_hasil_hitung < v_inv.held then
    raise exception 'Hasil hitung tidak boleh kurang dari yang sedang ditahan pesanan (%).', v_inv.held
      using errcode = '22023';
  end if;
  v_selisih := p_hasil_hitung - v_inv.on_hand;
  if v_selisih = 0 then
    return;
  end if;
  if v_inv.ownership = 'milik-toko' then
    if v_selisih < 0 then
      v_nilai := -(case when p_hasil_hitung = 0 then v_inv.value
                        else round(v_inv.value::numeric * (-v_selisih) / v_inv.on_hand)::bigint end);
    elsif v_inv.on_hand > 0 then
      v_nilai := round(v_inv.value::numeric * v_selisih / v_inv.on_hand)::bigint;
    else
      raise exception 'Rak kosong, jadi harga pokoknya tidak diketahui. Catat lewat stok masuk.' using errcode = '22023';
    end if;
    if v_nilai <> 0 then
      v_entry := public.bt_posting(public.bt_hari_ini(), 'Hitung ulang: ' || v_inv.title, 'stok',
        jsonb_build_array(
          jsonb_build_object('account', public.bt_akun('persediaan'),
                             'debit', greatest(v_nilai, 0), 'credit', greatest(-v_nilai, 0), 'memo', v_inv.title),
          jsonb_build_object('account', public.bt_akun('selisih-stok'),
                             'debit', greatest(-v_nilai, 0), 'credit', greatest(v_nilai, 0), 'memo', v_inv.title)));
    end if;
  end if;
  update public.inventory_items set on_hand = p_hasil_hitung, value = value + v_nilai
   where id = p_barang returning * into v_inv;
  insert into public.stock_moves (inventory_item_id, kind, qty, value_change, on_hand_after, value_after,
                                  entry_id, note, created_by_name)
  values (v_inv.id, 'penyesuaian', v_selisih, v_nilai, v_inv.on_hand, v_inv.value, v_entry,
          left(trim(p_catatan), 200), v_nama);
  perform public.bt_segarkan_stok_web(v_inv.id);
end;
$$;

-- 7. Catat transaksi dan jurnal balik ---------------------------------------------
-- Uang keluar, uang masuk, pindah uang, setor ke kreator. Persediaan hanya berubah lewat kartu stok.
create or replace function public.catat_jurnal(p_tanggal date, p_keterangan text, p_baris jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.bt_wajib_staf();
  if coalesce(trim(p_keterangan), '') = '' then
    raise exception 'Tulis keterangannya.' using errcode = '22023';
  end if;
  if p_tanggal is null or p_tanggal > public.bt_hari_ini() then
    raise exception 'Tanggal tidak boleh di masa depan.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_baris) <> 'array' then
    raise exception 'Baris jurnal tidak terbaca.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_baris) b
              where (b->>'account')::uuid = public.bt_akun('persediaan')) then
    raise exception 'Persediaan hanya berubah lewat stok masuk atau hitung ulang.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_baris) b
              left join public.accounts a on a.id = (b->>'account')::uuid
              where a.id is null or not a.active) then
    raise exception 'Ada akun yang tidak dikenal atau sudah nonaktif.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_baris) b
              where (b->>'account')::uuid = public.bt_akun('utang-kreator') and coalesce(b->>'party', '') = '') then
    raise exception 'Baris utang ke kreator harus menyebut kreatornya.' using errcode = '22023';
  end if;
  return public.bt_posting(p_tanggal, p_keterangan, 'manual', p_baris);
end;
$$;

create or replace function public.balik_jurnal(p_entry uuid, p_alasan text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.journal_entries;
begin
  perform public.bt_wajib_staf();
  if coalesce(trim(p_alasan), '') = '' then
    raise exception 'Tulis alasan pembalikan.' using errcode = '22023';
  end if;
  select * into v_entry from public.journal_entries where id = p_entry;
  if v_entry.id is null then
    raise exception 'Jurnal tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_entry.source <> 'manual' then
    raise exception 'Jurnal ini dibuat dari pesanan atau stok. Batalkan pesanannya atau hitung ulang stoknya.'
      using errcode = '22023';
  end if;
  if exists (select 1 from public.journal_entries j where j.reverses = p_entry) then
    raise exception 'Jurnal ini sudah dibalik.' using errcode = '22023';
  end if;
  return public.bt_posting(public.bt_hari_ini(), 'Balik #' || v_entry.number || ': ' || left(trim(p_alasan), 200),
    'pembalikan',
    (select jsonb_agg(jsonb_build_object('account', l.account_id, 'debit', l.credit, 'credit', l.debit,
                                         'party', l.party, 'memo', l.memo))
       from public.journal_lines l where l.entry_id = p_entry),
    null, p_entry);
end;
$$;

-- 8. Pengaturan (pemilik) -------------------------------------------------------
create or replace function public.atur_toko(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.bt_wajib_pemilik();
  update public.store_settings s set
    whatsapp = coalesce(regexp_replace(p->>'whatsapp', '\D', '', 'g'), s.whatsapp),
    bank_label = coalesce(trim(p->>'bankLabel'), s.bank_label),
    bank_account = coalesce(trim(p->>'bankAccount'), s.bank_account),
    bank_holder = coalesce(trim(p->>'bankHolder'), s.bank_holder),
    origin_city = coalesce(trim(p->>'originCity'), s.origin_city),
    hold_hours = coalesce((p->>'holdHours')::integer, s.hold_hours),
    default_commission_pct = case when p ? 'defaultCommissionPct'
      then (p->>'defaultCommissionPct')::numeric else s.default_commission_pct end,
    receiving_account = coalesce((p->>'receivingAccount')::uuid, s.receiving_account)
  where s.id;
end;
$$;

create or replace function public.atur_ongkir(p_provinsi text, p_kilo_pertama bigint, p_kilo_berikut bigint, p_estimasi text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.bt_wajib_pemilik();
  insert into public.shipping_rates (province, first_kg, next_kg, eta)
  values (trim(p_provinsi), p_kilo_pertama, p_kilo_berikut, left(trim(coalesce(p_estimasi, '')), 40))
  on conflict (province) do update
     set first_kg = excluded.first_kg, next_kg = excluded.next_kg, eta = excluded.eta, updated_at = now();
end;
$$;

create or replace function public.hapus_ongkir(p_provinsi text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.bt_wajib_pemilik();
  delete from public.shipping_rates where province = p_provinsi;
end;
$$;

create or replace function public.tambah_akun_uang(p_kode text, p_nama text, p_jenis text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.bt_wajib_pemilik();
  insert into public.accounts (code, name, kind, money_type)
  values (trim(p_kode), trim(p_nama), 'aset', p_jenis)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.tutup_buku(p_bulan date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := public.bt_wajib_pemilik();
begin
  if date_trunc('month', p_bulan)::date >= date_trunc('month', public.bt_hari_ini())::date then
    raise exception 'Hanya bulan yang sudah lewat yang bisa ditutup.' using errcode = '22023';
  end if;
  insert into public.period_closings (month, closed_by_name)
  values (date_trunc('month', p_bulan)::date, v_nama)
  on conflict (month) do nothing;
end;
$$;

-- 9. Hak akses -------------------------------------------------------------------
alter table public.staff enable row level security;
alter table public.accounts enable row level security;
alter table public.period_closings enable row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_lines enable row level security;
alter table public.store_settings enable row level security;
alter table public.shipping_rates enable row level security;
alter table public.inventory_items enable row level security;
alter table public.stock_moves enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Tidak ada tulis langsung dari browser; semua lewat fungsi di atas.
revoke all on public.staff, public.accounts, public.period_closings, public.journal_entries,
  public.journal_lines, public.store_settings, public.shipping_rates, public.inventory_items,
  public.stock_moves, public.orders, public.order_items from anon, authenticated;
grant select on public.staff, public.accounts, public.period_closings, public.journal_entries,
  public.journal_lines, public.store_settings, public.inventory_items, public.stock_moves,
  public.orders, public.order_items to authenticated;
grant select on public.shipping_rates to anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['staff', 'accounts', 'period_closings', 'journal_entries', 'journal_lines',
                           'store_settings', 'inventory_items', 'stock_moves', 'orders', 'order_items']
  loop
    execute format('drop policy if exists "buku toko: dibaca staf" on public.%I', t);
    execute format('create policy "buku toko: dibaca staf" on public.%I for select to authenticated
                    using ((select public.is_staff()))', t);
  end loop;
end $$;

drop policy if exists "staf: lihat diri sendiri" on public.staff;
create policy "staf: lihat diri sendiri" on public.staff
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "ongkir: dibaca semua" on public.shipping_rates;
create policy "ongkir: dibaca semua" on public.shipping_rates for select using (true);

-- Fungsi pembantu internal tidak boleh dipanggil dari browser.
revoke execute on function public.bt_wajib_staf(), public.bt_wajib_pemilik(), public.bt_akun(text),
  public.bt_posting(date, text, text, jsonb, uuid, uuid), public.bt_segarkan_stok_web(uuid),
  public.bt_bukukan_lunas(uuid, uuid, text, boolean)
  from public, anon, authenticated;

revoke execute on function public.tandai_lunas(uuid, uuid), public.tandai_dikirim(uuid, text),
  public.catat_penjualan_langsung(jsonb, uuid, text),
  public.batalkan_pesanan(uuid, text, boolean), public.daftarkan_barang(uuid, text, integer, numeric),
  public.catat_stok_masuk(uuid, integer, bigint, uuid, text), public.sesuaikan_stok(uuid, integer, text),
  public.catat_jurnal(date, text, jsonb), public.balik_jurnal(uuid, text), public.atur_toko(jsonb),
  public.atur_ongkir(text, bigint, bigint, text), public.hapus_ongkir(text),
  public.tambah_akun_uang(text, text, text), public.tutup_buku(date)
  from public, anon;
grant execute on function public.tandai_lunas(uuid, uuid), public.tandai_dikirim(uuid, text),
  public.catat_penjualan_langsung(jsonb, uuid, text),
  public.batalkan_pesanan(uuid, text, boolean), public.daftarkan_barang(uuid, text, integer, numeric),
  public.catat_stok_masuk(uuid, integer, bigint, uuid, text), public.sesuaikan_stok(uuid, integer, text),
  public.catat_jurnal(date, text, jsonb), public.balik_jurnal(uuid, text), public.atur_toko(jsonb),
  public.atur_ongkir(text, bigint, bigint, text), public.hapus_ongkir(text),
  public.tambah_akun_uang(text, text, text), public.tutup_buku(date)
  to authenticated;

grant execute on function public.peran_saya(), public.is_staff(), public.is_owner(), public.info_toko(),
  public.hitung_ongkir(text, integer), public.buat_pesanan(jsonb, jsonb), public.lihat_pesanan(uuid, uuid),
  public.lepas_tahanan_kedaluwarsa()
  to anon, authenticated;
