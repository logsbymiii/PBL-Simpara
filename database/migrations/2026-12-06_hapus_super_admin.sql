-- Migrasi: hapus peran super_admin (revisi dosen). Semua akun admin setara.
-- Jalankan SEKALI di database yang sudah ada (database baru cukup memakai schema.sql terbaru).
--
-- PENTING: jalankan SETELAH backend versi baru ter-deploy. Backend lama masih membaca kolom
-- admin.role saat login admin, jadi kalau kolom dihapus lebih dulu, login admin akan error.
--
-- Akun admin, password, dan status tidak berubah. Yang hilang hanya penanda super_admin.
-- Kalau perlu jejak, simpan dulu hasil: SELECT id_admin, username, role, jabatan FROM admin;

SET search_path TO public;

BEGIN;

-- 1. Super admin jadi admin biasa (hak akses memang sudah sama)
UPDATE admin SET role = 'admin' WHERE role = 'super_admin';

-- 2. Label jabatan "Super Admin" diganti, karena perannya sudah tidak ada
UPDATE admin SET jabatan = 'Administrator' WHERE jabatan = 'Super Admin';

-- 3. Hapus constraint CHECK lalu kolomnya (DROP COLUMN juga ikut menghapus CHECK yang menempel,
--    jadi aman walaupun nama constraint di database berbeda)
ALTER TABLE admin DROP CONSTRAINT IF EXISTS admin_role_check;
ALTER TABLE admin DROP COLUMN IF EXISTS role;

COMMIT;
