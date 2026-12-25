-- ============================================================================
-- CAHAYA BARBER - SUPABASE POSTGRESQL SCHEMA & ROW LEVEL SECURITY (RLS)
-- Jalankan seluruh script ini pada SQL Editor di Dashboard Supabase Anda.
-- ============================================================================

-- Ekstensi UUID / Crypto (umumnya sudah aktif di Supabase)
create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABEL UTAMA
-- ============================================================================

-- 1.1 BRANCHES (Cabang fisik + toggle buka/tutup booking oleh Admin Cabang)
create table if not exists public.branches (
  id text primary key,
  name text not null,
  location text not null,
  description text not null default '',
  is_active boolean not null default true,
  booking_enabled boolean not null default true,
  closed_reason text,
  closed_updated_at timestamptz,
  created_at timestamptz not null default now()
);

-- 1.2 BARBERS (Data Kapster — 1 Kapster = 1 Cabang, dikelola hanya oleh Owner)
create table if not exists public.barbers (
  id text primary key default ('barber-' || gen_random_uuid()::text),
  name text not null,
  branch_id text not null references public.branches(id) on update cascade on delete restrict,
  phone text,
  photo_url text,
  description text,
  is_active boolean not null default true,
  is_archived boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

-- 1.3 BRANCH BARBER ASSIGNMENTS (Riwayat / Relasi penugasan cabang kapster)
create table if not exists public.branch_barber_assignments (
  id text primary key default ('asg-' || gen_random_uuid()::text),
  barber_id text not null references public.barbers(id) on delete cascade,
  branch_id text not null references public.branches(id) on update cascade on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (barber_id, branch_id)
);

-- 1.4 SERVICES (Katalog Layanan & Tarif — CRUD hanya oleh Owner)
create table if not exists public.services (
  id text primary key default ('service-' || gen_random_uuid()::text),
  name text not null,
  description text not null default '',
  time integer not null check (time >= 15),
  price integer not null check (price >= 0),
  is_active boolean not null default true,
  is_archived boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

-- 1.5 PROFILES (Terhubung ke Supabase Auth: owner, admin, kapster, customer)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null,
  phone text unique,
  role text not null default 'customer' check (role in ('owner', 'admin', 'kapster', 'customer')),
  branch_id text references public.branches(id) on update cascade on delete set null,
  barber_id text references public.barbers(id) on update cascade on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint profiles_admin_branch_required check (
    role <> 'admin' or branch_id is not null
  ),
  constraint profiles_kapster_barber_required check (
    role <> 'kapster' or barber_id is not null
  )
);

-- 1.6 BOOKINGS (Reservasi Pelanggan — status dikelola Kapster terkait)
create table if not exists public.bookings (
  id text primary key default ('book-' || gen_random_uuid()::text),
  booking_code text not null unique,
  customer_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_note text,
  branch_id text not null references public.branches(id) on update cascade on delete restrict,
  barber_id text not null references public.barbers(id) on update cascade on delete restrict,
  service_id text not null references public.services(id) on update cascade on delete restrict,
  service_ids text[] not null default '{}',
  starts_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  has_reviewed boolean not null default false,
  review_rating integer check (review_rating is null or (review_rating between 1 and 5)),
  review_shop_rating integer check (review_shop_rating is null or (review_shop_rating between 1 and 5)),
  review_comment text,
  review_shop_comment text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 1.7 REVIEWS (Rating & Ulasan Terverifikasi — Kapster hanya bisa melihat miliknya sendiri)
create table if not exists public.reviews (
  id text primary key default ('rev-' || gen_random_uuid()::text),
  booking_id text unique references public.bookings(id) on delete set null,
  booking_code text,
  customer_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  branch_id text not null references public.branches(id) on update cascade on delete restrict,
  barber_id text not null references public.barbers(id) on update cascade on delete cascade,
  barber_name text not null,
  service_name text not null,
  rating integer not null check (rating between 1 and 5),
  shop_rating integer not null default 5 check (shop_rating between 1 and 5),
  comment text default '',
  shop_comment text default '',
  created_at timestamptz not null default now()
);

-- Migrasi aman jika tabel reviews/bookings sudah dibuat sebelumnya:
alter table public.bookings
  add column if not exists review_shop_rating integer check (review_shop_rating is null or (review_shop_rating between 1 and 5));
alter table public.bookings
  add column if not exists review_shop_comment text;
alter table public.reviews
  add column if not exists shop_rating integer not null default 5 check (shop_rating between 1 and 5);
alter table public.reviews
  add column if not exists shop_comment text default '';

-- 1.8 CHAT MESSAGES (Chat Pelanggan <-> Admin Cabang & Admin <-> Owner; TIDAK untuk Kapster)
create table if not exists public.chat_messages (
  id text primary key default ('chat-' || gen_random_uuid()::text),
  channel_type text not null check (channel_type in ('customer_branch', 'admin_owner')),
  branch_id text not null references public.branches(id) on update cascade on delete cascade,
  customer_id uuid references auth.users(id) on delete cascade,
  sender_type text not null check (sender_type in ('customer', 'admin', 'owner')),
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null,
  sender_phone text,
  message text not null check (char_length(trim(message)) > 0),
  read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint chat_customer_channel_requires_customer check (
    channel_type <> 'customer_branch' or customer_id is not null
  )
);

-- ============================================================================
-- 2. INDEX PERFORMA
-- ============================================================================

create index if not exists idx_barbers_branch_active
  on public.barbers(branch_id, is_active, is_archived);

create index if not exists idx_bookings_branch_starts
  on public.bookings(branch_id, starts_at desc);

create index if not exists idx_bookings_barber_starts
  on public.bookings(barber_id, starts_at desc);

create index if not exists idx_bookings_customer
  on public.bookings(customer_id, created_at desc);

create index if not exists idx_reviews_barber
  on public.reviews(barber_id, created_at desc);

create index if not exists idx_reviews_branch
  on public.reviews(branch_id, created_at desc);

create index if not exists idx_chat_messages_lookup
  on public.chat_messages(channel_type, branch_id, customer_id, created_at asc);

-- ============================================================================
-- 3. FUNGSI HELPER ROLE & KEAMANAN (SECURITY DEFINER ANTI REKURSI RLS)
-- ============================================================================

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.get_my_branch_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select branch_id from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.get_my_barber_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select barber_id from public.profiles where id = auth.uid() and is_active = true;
$$;

-- RPC Publik/Pelanggan untuk mengecek slot terpakai milik kapster tanpa membocorkan data pelanggan lain
create or replace function public.get_booked_slots(p_barber_id text, p_date date)
returns table (
  starts_at timestamptz,
  duration_minutes integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.starts_at,
    coalesce((
      select sum(s.time)::integer
      from public.services s
      where s.id = any(coalesce(nullif(b.service_ids, '{}'), array[b.service_id]))
    ), 30) as duration_minutes
  from public.bookings b
  where b.barber_id = p_barber_id
    and b.status in ('pending', 'confirmed')
    and (b.starts_at at time zone 'Asia/Jakarta')::date = p_date;
$$;

-- ============================================================================
-- 4. TRIGGERS & VALIDASI BISNIS
-- ============================================================================

-- 4.1 Otomatis buat profil customer saat user baru mendaftar lewat Supabase Auth
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'Pelanggan'), '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- 4.2 Validasi sebelum INSERT booking (cabang buka, kapster aktif di cabang, multi-layanan, anti bentrok jam, generate kode CB-XX-YYMMDD-NN)
create or replace function public.validate_and_prepare_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_branch record;
  v_barber record;
  v_service_ids text[];
  v_valid_count integer;
  v_service_time integer;
  v_new_end timestamptz;
  v_overlap_exists boolean;
  v_branch_code text;
  v_date_code text;
  v_seq integer;
begin
  select * into v_branch from public.branches where id = new.branch_id;
  if not found or not v_branch.is_active or not v_branch.booking_enabled then
    raise exception 'Maaf, booking untuk cabang % sedang dinonaktifkan (%).',
      new.branch_id, coalesce(v_branch.closed_reason, 'Cabang sedang tutup sementara');
  end if;

  select * into v_barber from public.barbers where id = new.barber_id;
  if not found or not v_barber.is_active or v_barber.is_archived or v_barber.branch_id <> new.branch_id then
    raise exception 'Kapster tidak tersedia atau tidak bertugas di cabang tersebut.';
  end if;

  -- Normalisasi multi-layanan (service_ids) dan primary service_id
  if new.service_ids is not null and array_length(new.service_ids, 1) > 0 then
    select array_agg(distinct x) into v_service_ids from unnest(new.service_ids) as x;
    new.service_ids := v_service_ids;
    new.service_id := v_service_ids[1];
  elsif new.service_id is not null then
    v_service_ids := array[new.service_id];
    new.service_ids := v_service_ids;
  else
    raise exception 'Pilih minimal 1 layanan.';
  end if;

  select count(*), coalesce(sum(time), 0)::integer
    into v_valid_count, v_service_time
  from public.services
  where id = any(v_service_ids)
    and is_active = true
    and is_archived = false;

  if v_valid_count <> array_length(v_service_ids, 1) or v_service_time <= 0 then
    raise exception 'Satu atau lebih layanan yang dipilih tidak tersedia.';
  end if;

  v_new_end := new.starts_at + make_interval(mins => v_service_time);

  select exists (
    select 1
    from public.bookings b
    where b.barber_id = new.barber_id
      and b.status in ('pending', 'confirmed')
      and new.starts_at < (
        b.starts_at + make_interval(
          mins => coalesce((
            select sum(s.time)::integer
            from public.services s
            where s.id = any(coalesce(nullif(b.service_ids, '{}'), array[b.service_id]))
          ), 30)
        )
      )
      and v_new_end > b.starts_at
  ) into v_overlap_exists;

  if v_overlap_exists then
    raise exception 'Jadwal kapster pada jam tersebut sudah terisi. Silakan pilih waktu lain.';
  end if;

  if new.booking_code is null or trim(new.booking_code) = '' then
    v_branch_code := case lower(new.branch_id)
      when 'manislor' then 'MN'
      when 'jalaksana' then 'JL'
      when 'veteran' then 'VT'
      else 'CB'
    end;
    v_date_code := to_char(new.starts_at at time zone 'Asia/Jakarta', 'YYMMDD');

    select count(*) + 1 into v_seq
    from public.bookings
    where branch_id = new.branch_id
      and (starts_at at time zone 'Asia/Jakarta')::date = (new.starts_at at time zone 'Asia/Jakarta')::date;

    new.booking_code := format('CB-%s-%s-%s', v_branch_code, v_date_code, lpad(v_seq::text, 2, '0'));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_booking_insert on public.bookings;
create trigger trg_validate_booking_insert
  before insert on public.bookings
  for each row execute procedure public.validate_and_prepare_booking();

-- 4.3 Sinkronisasi otomatis saat ulasan dibuat (update flag has_reviewed di tabel bookings)
create or replace function public.sync_booking_after_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.booking_id is not null then
    update public.bookings
    set
      has_reviewed = true,
      review_rating = new.rating,
      review_shop_rating = coalesce(new.shop_rating, new.rating),
      review_comment = nullif(trim(coalesce(new.comment, '')), ''),
      review_shop_comment = nullif(trim(coalesce(new.shop_comment, '')), ''),
      reviewed_at = new.created_at
    where id = new.booking_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_booking_after_review on public.reviews;
create trigger trg_sync_booking_after_review
  after insert on public.reviews
  for each row execute procedure public.sync_booking_after_review();

-- 4.4 Kunci perubahan status booking agar hanya valid sesuai alur (pending -> confirmed/cancelled, confirmed -> completed)
create or replace function public.validate_booking_status_transition()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    if old.status in ('completed', 'cancelled') then
      raise exception 'Status booking yang sudah selesai atau dibatalkan tidak dapat diubah.';
    end if;
    if old.status = 'pending' and new.status not in ('confirmed', 'cancelled') then
      raise exception 'Booking pending hanya dapat diubah menjadi confirmed atau cancelled.';
    end if;
    if old.status = 'confirmed' and new.status not in ('completed', 'cancelled') then
      raise exception 'Booking confirmed hanya dapat diubah menjadi completed atau cancelled.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_booking_status on public.bookings;
create trigger trg_validate_booking_status
  before update on public.bookings
  for each row execute procedure public.validate_booking_status_transition();

-- ============================================================================
-- 5. AKTIFKAN ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.branches enable row level security;
alter table public.barbers enable row level security;
alter table public.branch_barber_assignments enable row level security;
alter table public.services enable row level security;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;
alter table public.chat_messages enable row level security;

-- ============================================================================
-- 6. KEBIJAKAN ROW LEVEL SECURITY (RLS POLICIES)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 6.1 BRANCHES
-- ----------------------------------------------------------------------------
drop policy if exists "Branches readable by everyone" on public.branches;
create policy "Branches readable by everyone"
  on public.branches for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner manages branches" on public.branches;
create policy "Owner manages branches"
  on public.branches for all
  to authenticated
  using (public.get_my_role() = 'owner')
  with check (public.get_my_role() = 'owner');

drop policy if exists "Admin updates own branch open/close status" on public.branches;
create policy "Admin updates own branch open/close status"
  on public.branches for update
  to authenticated
  using (
    public.get_my_role() = 'admin'
    and id = public.get_my_branch_id()
  )
  with check (
    public.get_my_role() = 'admin'
    and id = public.get_my_branch_id()
  );

-- ----------------------------------------------------------------------------
-- 6.2 BARBERS (HANYA OWNER yang boleh tambah, edit, nonaktifkan, arsip, hapus)
-- ----------------------------------------------------------------------------
drop policy if exists "Public & customers read active barbers" on public.barbers;
create policy "Public & customers read active barbers"
  on public.barbers for select
  to anon, authenticated
  using (
    (is_active = true and is_archived = false)
    or public.get_my_role() = 'owner'
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
    or (public.get_my_role() = 'kapster' and id = public.get_my_barber_id())
  );

drop policy if exists "Only owner inserts barbers" on public.barbers;
create policy "Only owner inserts barbers"
  on public.barbers for insert
  to authenticated
  with check (public.get_my_role() = 'owner');

drop policy if exists "Only owner updates barbers" on public.barbers;
create policy "Only owner updates barbers"
  on public.barbers for update
  to authenticated
  using (public.get_my_role() = 'owner')
  with check (public.get_my_role() = 'owner');

drop policy if exists "Only owner deletes barbers" on public.barbers;
create policy "Only owner deletes barbers"
  on public.barbers for delete
  to authenticated
  using (public.get_my_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 6.3 BRANCH BARBER ASSIGNMENTS (HANYA OWNER yang mengelola)
-- ----------------------------------------------------------------------------
drop policy if exists "Assignments readable" on public.branch_barber_assignments;
create policy "Assignments readable"
  on public.branch_barber_assignments for select
  to anon, authenticated
  using (
    is_active = true
    or public.get_my_role() = 'owner'
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
    or (public.get_my_role() = 'kapster' and barber_id = public.get_my_barber_id())
  );

drop policy if exists "Only owner manages assignments" on public.branch_barber_assignments;
create policy "Only owner manages assignments"
  on public.branch_barber_assignments for all
  to authenticated
  using (public.get_my_role() = 'owner')
  with check (public.get_my_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 6.4 SERVICES (HANYA OWNER yang CRUD; Admin Cabang & publik read-only)
-- ----------------------------------------------------------------------------
drop policy if exists "Services readable" on public.services;
create policy "Services readable"
  on public.services for select
  to anon, authenticated
  using (
    (is_active = true and is_archived = false)
    or public.get_my_role() in ('owner', 'admin')
  );

drop policy if exists "Only owner manages services" on public.services;
create policy "Only owner manages services"
  on public.services for all
  to authenticated
  using (public.get_my_role() = 'owner')
  with check (public.get_my_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 6.5 PROFILES
-- ----------------------------------------------------------------------------
drop policy if exists "Users read own profile or staff scope" on public.profiles;
create policy "Users read own profile or staff scope"
  on public.profiles for select
  to authenticated
  using (
    id = auth.uid()
    or public.get_my_role() = 'owner'
    or (
      public.get_my_role() = 'admin'
      and (branch_id = public.get_my_branch_id() or role = 'customer')
    )
  );

drop policy if exists "Users update own profile basic info" on public.profiles;
create policy "Users update own profile basic info"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.get_my_role() = 'owner')
  with check (
    public.get_my_role() = 'owner'
    or (
      id = auth.uid()
      and role = public.get_my_role()
      and branch_id is not distinct from public.get_my_branch_id()
      and barber_id is not distinct from public.get_my_barber_id()
    )
  );

drop policy if exists "Only owner inserts or deletes profiles manually" on public.profiles;
create policy "Only owner inserts or deletes profiles manually"
  on public.profiles for insert
  to authenticated
  with check (public.get_my_role() = 'owner' or (id = auth.uid() and role = 'customer'));

drop policy if exists "Only owner deletes profiles" on public.profiles;
create policy "Only owner deletes profiles"
  on public.profiles for delete
  to authenticated
  using (public.get_my_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 6.6 BOOKINGS (Owner HANYA pantau; Admin Cabang & Kapster KELOLA STATUS)
-- ----------------------------------------------------------------------------
drop policy if exists "Bookings read scope by role" on public.bookings;
create policy "Bookings read scope by role"
  on public.bookings for select
  to authenticated
  using (
    public.get_my_role() = 'owner'
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
    or (public.get_my_role() = 'kapster' and barber_id = public.get_my_barber_id())
    or (public.get_my_role() = 'customer' and customer_id = auth.uid())
  );

drop policy if exists "Customers create own bookings" on public.bookings;
create policy "Customers create own bookings"
  on public.bookings for insert
  to authenticated
  with check (
    public.get_my_role() = 'customer'
    and customer_id = auth.uid()
    and status = 'pending'
  );

-- Owner hanya memantau (tidak ada policy UPDATE untuk owner).
-- Admin Cabang mengelola booking di cabangnya, dan Kapster mengelola booking miliknya sendiri.
drop policy if exists "Kapster updates own bookings status" on public.bookings;
drop policy if exists "Admin and kapster update bookings status" on public.bookings;
create policy "Admin and kapster update bookings status"
  on public.bookings for update
  to authenticated
  using (
    (public.get_my_role() = 'kapster' and barber_id = public.get_my_barber_id())
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
  )
  with check (
    (public.get_my_role() = 'kapster' and barber_id = public.get_my_barber_id())
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
  );

drop policy if exists "Customer cancels own active booking or kapster cancels pending" on public.bookings;
drop policy if exists "Customer, admin, or kapster deletes pending booking" on public.bookings;
create policy "Customer, admin, or kapster deletes pending booking"
  on public.bookings for delete
  to authenticated
  using (
    (public.get_my_role() = 'customer' and customer_id = auth.uid() and status in ('pending', 'confirmed'))
    or (public.get_my_role() = 'kapster' and barber_id = public.get_my_barber_id() and status = 'pending')
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id() and status = 'pending')
  );

-- ----------------------------------------------------------------------------
-- 6.7 REVIEWS (Kapster HANYA bisa lihat ulasan & rating dirinya sendiri)
-- ----------------------------------------------------------------------------
drop policy if exists "Reviews read scope by role" on public.reviews;
create policy "Reviews read scope by role"
  on public.reviews for select
  to anon, authenticated
  using (
    auth.role() = 'anon'
    or public.get_my_role() in ('customer', 'owner')
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
    or (public.get_my_role() = 'kapster' and barber_id = public.get_my_barber_id())
  );

drop policy if exists "Customer inserts review for own completed booking" on public.reviews;
create policy "Customer inserts review for own completed booking"
  on public.reviews for insert
  to authenticated
  with check (
    public.get_my_role() = 'customer'
    and customer_id = auth.uid()
    and exists (
      select 1
      from public.bookings b
      where b.id = booking_id
        and b.customer_id = auth.uid()
        and b.status = 'completed'
        and b.has_reviewed = false
    )
  );

-- ----------------------------------------------------------------------------
-- 6.8 CHAT MESSAGES (Hanya Customer, Admin Cabang, & Owner; Kapster tidak punya akses)
-- ----------------------------------------------------------------------------
drop policy if exists "Chat read scope (no kapster access)" on public.chat_messages;
create policy "Chat read scope (no kapster access)"
  on public.chat_messages for select
  to authenticated
  using (
    public.get_my_role() = 'owner'
    or (
      public.get_my_role() = 'admin'
      and branch_id = public.get_my_branch_id()
    )
    or (
      public.get_my_role() = 'customer'
      and channel_type = 'customer_branch'
      and customer_id = auth.uid()
    )
  );

drop policy if exists "Chat insert scope (no kapster access)" on public.chat_messages;
create policy "Chat insert scope (no kapster access)"
  on public.chat_messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and (
      (public.get_my_role() = 'owner' and sender_type = 'owner')
      or (
        public.get_my_role() = 'admin'
        and sender_type = 'admin'
        and branch_id = public.get_my_branch_id()
      )
      or (
        public.get_my_role() = 'customer'
        and sender_type = 'customer'
        and channel_type = 'customer_branch'
        and customer_id = auth.uid()
      )
    )
  );

drop policy if exists "Chat mark read scope (no kapster access)" on public.chat_messages;
create policy "Chat mark read scope (no kapster access)"
  on public.chat_messages for update
  to authenticated
  using (
    public.get_my_role() = 'owner'
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
    or (
      public.get_my_role() = 'customer'
      and channel_type = 'customer_branch'
      and customer_id = auth.uid()
    )
  )
  with check (
    public.get_my_role() = 'owner'
    or (public.get_my_role() = 'admin' and branch_id = public.get_my_branch_id())
    or (
      public.get_my_role() = 'customer'
      and channel_type = 'customer_branch'
      and customer_id = auth.uid()
    )
  );

-- ============================================================================
-- 7. SEED DATA AWAL (CABANG, 6 KAPSTER, LAYANAN)
-- ============================================================================

insert into public.branches (id, name, location, description, is_active, booking_enabled)
values
  ('manislor', 'Manislor', 'Cabang Manislor, Kuningan', 'Pengalaman grooming terbaik di cabang Manislor.', true, true),
  ('jalaksana', 'Jalaksana', 'Cabang Jalaksana, Kuningan', 'Pelayanan profesional untuk penampilan terbaik.', true, true),
  ('veteran', 'Veteran', 'Cabang Veteran, Kuningan', 'Temukan gaya rambut sesuai karaktermu.', true, true)
on conflict (id) do nothing;

insert into public.barbers (id, name, branch_id, phone, description, is_active, is_archived)
values
  ('barber-1', 'Herdian Adit', 'veteran', '081314658152', 'Kapster Cabang Veteran', true, false),
  ('barber-2', 'Eri', 'jalaksana', '089657782842', 'Kapster Cabang Jalaksana', true, false),
  ('barber-3', 'Maman', 'jalaksana', '082130999854', 'Kapster Cabang Jalaksana', true, false),
  ('barber-4', 'Asep', 'manislor', '083827415848', 'Kapster Cabang Manislor', true, false),
  ('barber-5', 'Ilham', 'veteran', '085860235049', 'Kapster Cabang Veteran', true, false),
  ('barber-6', 'Hera', 'manislor', '082214375536', 'Kapster Cabang Manislor', true, false),
  ('barber-7', 'Yayat', 'jalaksana', '085221239852', 'Kapster Cahaya Barber', true, false)
on conflict (id) do update set
  name = excluded.name,
  branch_id = excluded.branch_id,
  phone = excluded.phone,
  description = excluded.description,
  is_active = excluded.is_active,
  is_archived = excluded.is_archived;

insert into public.branch_barber_assignments (id, barber_id, branch_id, is_active)
values
  ('asg-1', 'barber-1', 'veteran', true),
  ('asg-2', 'barber-2', 'jalaksana', true),
  ('asg-3', 'barber-3', 'jalaksana', true),
  ('asg-4', 'barber-4', 'manislor', true),
  ('asg-5', 'barber-5', 'veteran', true),
  ('asg-6', 'barber-6', 'manislor', true),
  ('asg-7', 'barber-7', 'jalaksana', true)
on conflict (barber_id, branch_id) do update set is_active = excluded.is_active;

insert into public.services (id, name, description, time, price, is_active, is_archived)
values
  ('cukur-saja', 'Cukur Saja', 'Potong rambut rapi sesuai gaya pilihanmu.', 30, 30000, true, false),
  ('cukur-cuci', 'Cukur & Cuci', 'Potong rambut rapi ditambah keramas segar.', 30, 35000, true, false),
  ('cukur-cuci-pijit', 'Cukur + Cuci + Pijit', 'Paket lengkap potong rambut, keramas, dan pijat relaksasi.', 45, 45000, true, false),
  ('cukur-by-yayat', 'Cukur By Yayat', 'Layanan potong rambut spesial langsung bersama Yayat.', 45, 50000, true, false),
  ('cukur-panggilan', 'Cukur Panggilan', 'Layanan cukur panggilan langsung ke lokasi pelanggan.', 45, 150000, true, false),
  ('hairdo-wedding', 'Hairdo Wedding dll', 'Penataan rambut profesional untuk acara wedding, wisuda, dan event spesial.', 45, 400000, true, false),
  ('fashion-colour', 'Fashion Hair Colour', 'Pewarnaan rambut fashion. Mulai harga Rp 200.000 – Rp 350.000.', 45, 200000, true, false),
  ('hairlight', 'Hairlight', 'Pewarnaan highlight rambut dimensi. Mulai harga Rp 200.000 – Rp 300.000.', 45, 200000, true, false),
  ('bleach', 'Bleach', 'Proses bleaching rambut profesional. Mulai harga Rp 200.000.', 45, 200000, true, false),
  ('basic-colour', 'Basic Hair Colour (Hitam, Coklat dll)', 'Pewarnaan rambut warna dasar (hitam, coklat, dll).', 45, 40000, true, false),
  ('korean-perm', 'Korean Perm', 'Ciptakan gelombang rambut alami ala Korean hairstyle.', 45, 250000, true, false),
  ('down-perm', 'Down Perm', 'Penataan rambut samping agar lebih rapi dan tidak mekar.', 45, 150000, true, false),
  ('perming', 'Perming', 'Layanan perming sesuai tekstur rambut. Mulai harga Rp 250.000 – Rp 350.000.', 45, 250000, true, false),
  ('root-lift', 'Root Lift', 'Perawatan pengangkatan akar rambut agar tampak lebih bervolume.', 45, 150000, true, false)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  time = excluded.time,
  price = excluded.price,
  is_active = excluded.is_active,
  is_archived = excluded.is_archived;

-- ============================================================================
-- 8. REALTIME PUBLICATION (Opsional untuk sinkronisasi langsung antar tab/perangkat)
-- ============================================================================

do $$
begin
  alter publication supabase_realtime add table public.branches;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.reviews;
exception when duplicate_object then null;
end $$;

-- ============================================================================
-- CATATAN PENDAFTARAN AKUN STAFF (OWNER, 3 ADMIN CABANG, 7 KAPSTER) DI SUPABASE:
-- 1. Buat / sesuaikan email & password user di Supabase Dashboard -> Authentication -> Users.
-- 2. Setelah user dibuat, jalankan INSERT/UPDATE ke public.profiles menggunakan UUID user tersebut:
--
--    -- Owner:
--    insert into public.profiles (id, email, full_name, role, branch_id, barber_id)
--    values ('<UUID_OWNER>', 'owner@cahayabarber.com', 'Yayat Nurhidayat (Owner)', 'owner', null, null)
--    on conflict (id) do update set role = 'owner', full_name = excluded.full_name, branch_id = null, barber_id = null;
--
--    -- Admin Cabang (Manislor / Jalaksana / Veteran):
--    insert into public.profiles (id, email, full_name, role, branch_id, barber_id)
--    values ('<UUID_ADMIN_MN>', 'admin.manislor@cahayabarber.com', 'Admin Manislor', 'admin', 'manislor', null)
--    on conflict (id) do update set role = 'admin', branch_id = 'manislor', barber_id = null;
--
--    -- 7 Akun Kapster (sesuaikan UUID dari Authentication -> Users & barber_id dari tabel public.barbers):
--    -- kapster.herdian@cahayabarber.com (Herdian Adit - veteran)
--    -- kapster.eri@cahayabarber.com     (Eri - jalaksana)
--    -- kapster.maman@cahayabarber.com   (Maman - jalaksana)
--    -- kapster.asep@cahayabarber.com    (Asep - manislor)
--    -- kapster.ilham@cahayabarber.com   (Ilham - veteran)
--    -- kapster.hera@cahayabarber.com    (Hera - manislor)
--    -- kapster.yayat@cahayabarber.com   (Yayat - jalaksana)
-- ============================================================================
