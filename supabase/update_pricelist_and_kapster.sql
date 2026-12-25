-- ============================================================================
-- CAHAYA BARBER - MIGRASI PRICE LIST LAYANAN RESMI & SINKRONISASI AKUN KAPSTER
-- Jalankan script ini di Supabase Dashboard -> SQL Editor (aman dijalankan ulang)
-- ============================================================================

-- 1. Nonaktifkan/arsipkan layanan seed awal yang lama agar riwayat booking lama tetap aman (tidak melanggar FK)
update public.services
set is_active = false,
    is_archived = true,
    archived_at = coalesce(archived_at, now())
where id in ('haircut', 'coloring', 'perm', 'massage', 'hair-spa');

-- 2. Tambah & perbarui 14 layanan resmi sesuai Price List Cahaya Barbershop
insert into public.services (id, name, description, time, price, is_active, is_archived, archived_at)
values
  -- HAIRCUT
  ('cukur-saja', 'Cukur Saja', 'Potong rambut rapi sesuai gaya pilihanmu.', 30, 30000, true, false, null),
  ('cukur-cuci', 'Cukur & Cuci', 'Potong rambut rapi ditambah keramas segar.', 30, 35000, true, false, null),
  ('cukur-cuci-pijit', 'Cukur + Cuci + Pijit', 'Paket lengkap potong rambut, keramas, dan pijat relaksasi.', 45, 45000, true, false, null),
  ('cukur-by-yayat', 'Cukur By Yayat', 'Layanan potong rambut spesial langsung bersama Yayat.', 45, 50000, true, false, null),
  ('cukur-panggilan', 'Cukur Panggilan', 'Layanan cukur panggilan langsung ke lokasi pelanggan.', 45, 150000, true, false, null),
  ('hairdo-wedding', 'Hairdo Wedding dll', 'Penataan rambut profesional untuk acara wedding, wisuda, dan event spesial.', 45, 400000, true, false, null),

  -- HAIRCOLOUR (Layanan Tambahan · Estimasi ± 45 menit)
  ('fashion-colour', 'Fashion Hair Colour', 'Pewarnaan rambut fashion. Mulai harga Rp 200.000 – Rp 350.000.', 45, 200000, true, false, null),
  ('hairlight', 'Hairlight', 'Pewarnaan highlight rambut dimensi. Mulai harga Rp 200.000 – Rp 300.000.', 45, 200000, true, false, null),
  ('bleach', 'Bleach', 'Proses bleaching rambut profesional. Mulai harga Rp 200.000.', 45, 200000, true, false, null),
  ('basic-colour', 'Basic Hair Colour (Hitam, Coklat dll)', 'Pewarnaan rambut warna dasar (hitam, coklat, dll).', 45, 40000, true, false, null),

  -- OTHERS (Layanan Tambahan · Estimasi ± 45 menit)
  ('korean-perm', 'Korean Perm', 'Ciptakan gelombang rambut alami ala Korean hairstyle.', 45, 250000, true, false, null),
  ('down-perm', 'Down Perm', 'Penataan rambut samping agar lebih rapi dan tidak mekar.', 45, 150000, true, false, null),
  ('perming', 'Perming', 'Layanan perming sesuai tekstur rambut. Mulai harga Rp 250.000 – Rp 350.000.', 45, 250000, true, false, null),
  ('root-lift', 'Root Lift', 'Perawatan pengangkatan akar rambut agar tampak lebih bervolume.', 45, 150000, true, false, null)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  time = excluded.time,
  price = excluded.price,
  is_active = excluded.is_active,
  is_archived = excluded.is_archived,
  archived_at = excluded.archived_at;

-- 3. Cek ID kapster aktif & akun profiles saat ini (untuk menyesuaikan email akun login kapster)
-- Setelah Anda mengubah/membuat email & password di Authentication -> Users,
-- hubungkan setiap user ke barber_id aslinya dengan perintah UPDATE/INSERT di bawah.
select id as barber_id, name, branch_id, phone, description
from public.barbers
where is_archived = false
order by branch_id, name;

select id as auth_user_id, email, full_name, role, branch_id, barber_id
from public.profiles
where role = 'kapster'
order by branch_id, full_name;

-- ============================================================================
-- 4. CONTOH LINK AKUN KAPSTER BARU / YANG EMAILNYA DISESUAIKAN (ISI UUID & barber_id DARI QUERY DI ATAS)
-- Hapus tanda '-- ' jika sudah mengganti <UUID_AUTH_...> dan <ID_BARBER_...> sesuai hasil query no. 3:
-- ============================================================================
-- insert into public.profiles (id, email, full_name, role, branch_id, barber_id, is_active)
-- values
--   ('<UUID_AUTH_HERDIAN>', 'kapster.herdian@cahayabarber.com', 'Herdian Adit', 'kapster', 'veteran', '<ID_BARBER_HERDIAN>', true),
--   ('<UUID_AUTH_ERI>',     'kapster.eri@cahayabarber.com',     'Eri',          'kapster', 'jalaksana', '<ID_BARBER_ERI>', true),
--   ('<UUID_AUTH_MAMAN>',   'kapster.maman@cahayabarber.com',   'Maman',        'kapster', 'jalaksana', '<ID_BARBER_MAMAN>', true),
--   ('<UUID_AUTH_ASEP>',    'kapster.asep@cahayabarber.com',    'Asep',         'kapster', 'manislor', '<ID_BARBER_ASEP>', true),
--   ('<UUID_AUTH_ILHAM>',   'kapster.ilham@cahayabarber.com',   'Ilham',        'kapster', 'veteran', '<ID_BARBER_ILHAM>', true),
--   ('<UUID_AUTH_HERA>',    'kapster.hera@cahayabarber.com',    'Hera',         'kapster', 'manislor', '<ID_BARBER_HERA>', true),
--   ('<UUID_AUTH_YAYAT>',   'kapster.yayat@cahayabarber.com',   'Yayat',        'kapster', 'jalaksana', '<ID_BARBER_YAYAT>', true)
-- on conflict (id) do update set
--   email = excluded.email,
--   full_name = excluded.full_name,
--   role = 'kapster',
--   branch_id = excluded.branch_id,
--   barber_id = excluded.barber_id,
--   is_active = true;
